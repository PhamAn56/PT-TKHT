"""
Reusable 2-context Playwright UI E2E against live PT-TKHT Backend + Frontend +
PostgreSQL 16 (QA fixtures via `npm --prefix backend run db:seed:qa`).

Usage:
  E2E_FE_URL=http://127.0.0.1:5173 E2E_SHOT_DIR=docs/acceptance/screenshots \
    python3 scripts/e2e_playwright_pg16.py

NOTE: Runs two independent browser contexts (Mobile WAITER 390x844 and Desktop
MANAGER 1280x800) on a single host — simulated multi-client E2E, NOT a physical
2-device Wi-Fi LAN test (INT-10).
"""
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

FE_URL = os.environ.get("E2E_FE_URL", "http://127.0.0.1:5179")
SHOT_DIR = Path(os.environ["E2E_SHOT_DIR"])
SHOT_DIR.mkdir(parents=True, exist_ok=True)


def btn(page, name):
    return page.get_by_role("button", name=name, exact=True)


def wait_txt(page, txt, timeout=10000):
    page.get_by_text(txt, exact=False).first.wait_for(timeout=timeout)


def main():
    console_errors = []
    page_errors = []
    http_5xx = []
    api_calls = []
    sync_samples_ms = []
    screenshots = []

    def snap(page, filename):
        p = SHOT_DIR / filename
        page.screenshot(path=str(p), full_page=False)
        screenshots.append(str(p))

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM") or "/usr/bin/google-chrome",
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )

        # Two completely independent browser contexts (separate sessionStorage/localStorage)
        waiter_ctx = browser.new_context(viewport={"width": 390, "height": 844})
        manager_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        mobile = waiter_ctx.new_page()
        desk = manager_ctx.new_page()

        for label, page in [("WAITER_MOBILE", mobile), ("MANAGER_DESKTOP", desk)]:
            page.set_default_timeout(12000)
            page.on(
                "console",
                lambda msg, l=label: console_errors.append(f"{l}: {msg.text}")
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err, l=label: page_errors.append(f"{l}: {err}"))
            page.on(
                "response",
                lambda res, l=label: http_5xx.append(f"{l}: {res.status} {res.url}")
                if res.status >= 500
                else None,
            )
            page.on(
                "request",
                lambda req, l=label: api_calls.append(
                    {
                        "client": l,
                        "method": req.method,
                        "path": req.url.split("/api/v1/")[-1],
                        "role": req.headers.get("x-role"),
                        "idempotencyKey": req.headers.get("idempotency-key"),
                        "body": req.post_data,
                    }
                )
                if "/api/v1/" in req.url
                else None,
            )

        # Login WAITER (index 0) on Mobile & MANAGER (index 2) on Desktop
        mobile.goto(FE_URL)
        btn(mobile, "Vào").nth(0).click()
        mobile.locator('[data-table="QA09"]').wait_for()
        snap(mobile, "01_waiter_tables_available.png")

        desk.goto(FE_URL)
        btn(desk, "Vào").nth(2).click()
        desk.locator('[data-table="QA09"]').wait_for()
        snap(desk, "02_manager_tables_before.png")

        # 1. UC-01: WAITER opens QA09 with 4 guests
        mobile.locator('[data-table="QA09"]').click()
        mobile.get_by_label("Số khách").fill("4")
        t0 = time.monotonic()
        btn(mobile, "Xác nhận mở bàn").click()
        wait_txt(mobile, "QA09 · Phiên #")
        # Wait for Manager Desktop polling to reflect QA09 OCCUPIED (button becomes enabled)
        expect(desk.locator('[data-table="QA09"]')).to_be_enabled(timeout=10000)
        sync_samples_ms.append(
            {"event": "UC01_open_table_to_manager", "ms": round((time.monotonic() - t0) * 1000, 1)}
        )
        snap(desk, "03_manager_sees_qa09_occupied.png")

        # 2. UC-02: WAITER orders 2x Bia hoi (15k) + 1x Ga nuong (80k) with lost HTTP 201 + safe retry
        mobile.locator("nav").get_by_text("Gọi món").click()
        btn(mobile, "Thêm Bia hơi").click()
        btn(mobile, "Thêm Gà nướng").click()
        mobile.locator(".sticky button").click()
        btn(mobile, "Tăng Bia hơi").click()
        btn(mobile, "Xác nhận gọi món").click()

        lost_status = {}

        def lose_first_order_response(route):
            resp = route.fetch()
            lost_status["status"] = resp.status
            route.abort("failed")

        mobile.route("**/orders", lose_first_order_response, times=1)
        btn(mobile, "Gửi đến bếp").click()
        wait_txt(mobile, "Chưa rõ kết quả")
        snap(mobile, "04_waiter_lost201_recovery.png")

        # Retry with identical Idempotency-Key & payload
        t0 = time.monotonic()
        btn(mobile, "Gửi lại đúng lượt này").click()
        wait_txt(mobile, "Đã gửi lượt 1")
        snap(mobile, "05_waiter_order_replayed_ok.png")

        order_posts = [c for c in api_calls if c["method"] == "POST" and c["path"].endswith("/orders")]
        assert lost_status.get("status") == 201, f"Expected first POST /orders to commit 201, got {lost_status}"
        assert len(order_posts) == 2, f"Expected 2 POST /orders (initial + replay), got {len(order_posts)}"
        assert order_posts[0]["idempotencyKey"] and order_posts[0]["idempotencyKey"] == order_posts[1]["idempotencyKey"], (
            f"Idempotency-Key mismatch: {order_posts}"
        )
        assert order_posts[0]["body"] == order_posts[1]["body"], "Payload mismatch on retry"

        # 3. UC-04: MANAGER prepares Bia hoi (NEW -> PREPARING -> READY) & rejects Ga nuong (REJECTED)
        desk.locator("nav").get_by_text("Bảng chế biến").click()
        qa09_items = desk.locator("[data-item]").filter(has_text="QA09")
        expect(qa09_items).to_have_count(2, timeout=10000)
        sync_samples_ms.append(
            {"event": "UC02_order_to_manager_kitchen", "ms": round((time.monotonic() - t0) * 1000, 1)}
        )
        snap(desk, "06_manager_kitchen_qa09_new.png")

        bia_card = qa09_items.filter(has_text="Bia hơi").first
        ga_card = qa09_items.filter(has_text="Gà nướng").first

        bia_card.get_by_role("button", name="Bắt đầu", exact=True).click()
        bia_card.get_by_role("button", name="Hoàn tất", exact=True).click()
        expect(bia_card).to_contain_text("Chờ nhân viên mang ra", timeout=10000)

        t0 = time.monotonic()
        ga_card.get_by_role("button", name="Báo hết", exact=True).click()
        desk.locator("textarea").fill("Hết gà")
        btn(desk, "Xác nhận báo hết").click()
        snap(desk, "07_manager_kitchen_ready_and_rejected.png")

        # 4. UC-05: WAITER sees rejection reason & serves Bia hoi (READY -> SERVED)
        wait_txt(mobile, "Hết gà", timeout=10000)
        sync_samples_ms.append(
            {"event": "UC04_kitchen_update_to_waiter", "ms": round((time.monotonic() - t0) * 1000, 1)}
        )
        btn(mobile, "Xác nhận đã phục vụ").click()
        btn(mobile, "Xác nhận").click()
        wait_txt(mobile, "Đã xác nhận phục vụ")
        snap(mobile, "08_waiter_served_ready_for_bill.png")

        # 5. UC-06 & UC-07: WAITER requests bill (API-08) -> MANAGER pays CASH 30.000 (API-10)
        t0 = time.monotonic()
        btn(mobile, "Yêu cầu thanh toán").click()
        btn(mobile, "Xác nhận").click()
        wait_txt(mobile, "Chờ quản lý xác nhận")

        desk.locator("nav").get_by_text("Sơ đồ bàn").click()
        expect(desk.locator('[data-table="QA09"]')).to_contain_text("Chờ thanh toán", timeout=10000)
        sync_samples_ms.append(
            {"event": "UC06_bill_request_to_manager", "ms": round((time.monotonic() - t0) * 1000, 1)}
        )
        desk.locator('[data-table="QA09"]').click()
        wait_txt(desk, "Tổng phải trả")
        total_txt = desk.locator("aside .total").inner_text()
        assert "30.000" in total_txt, f"Expected 30.000 in bill total, got: {total_txt}"

        t0 = time.monotonic()
        btn(desk, "Xác nhận thanh toán").click()
        btn(desk, "Đã thu tiền").click()
        wait_txt(desk, "Đã thu 30.000")
        snap(desk, "09_manager_paid_30000_closed.png")

        # Waiter sees session CLOSED -> table QA09 AVAILABLE again
        wait_txt(mobile, "Chỉ xem", timeout=10000)
        sync_samples_ms.append(
            {"event": "UC07_payment_closed_to_waiter", "ms": round((time.monotonic() - t0) * 1000, 1)}
        )
        mobile.locator("nav").get_by_text("Sơ đồ bàn").click()
        expect(mobile.locator('[data-table="QA09"]')).to_contain_text("Mở bàn", timeout=10000)

        payment_posts = [c for c in api_calls if c["method"] == "POST" and c["path"].endswith("/payments")]
        assert len(payment_posts) == 1 and payment_posts[0]["role"] == "MANAGER"

        browser.close()

    unexpected_console_errors = [
        e for e in console_errors
        if "net::ERR_FAILED" not in e and "status of 404 (Not Found)" not in e
    ]
    ms_vals = [s["ms"] for s in sync_samples_ms]
    result = {
        "UI_E2E_PASS": len(unexpected_console_errors) == 0 and len(page_errors) == 0 and len(http_5xx) == 0,
        "environment": "Simulated 2-context Playwright (Chromium) on 1 VM (localhost) — NOT physical 2-device Wi-Fi",
        "idempotencyReplayKey": order_posts[0]["idempotencyKey"],
        "firstOrderHttpStatus": lost_status["status"],
        "totalBillDisplayed": total_txt.strip(),
        "unexpectedConsoleErrors": unexpected_console_errors,
        "expectedBrowserConsoleNoise": console_errors,
        "pageErrors": page_errors,
        "http5xx": http_5xx,
        "syncLatencySamplesMs": sync_samples_ms,
        "syncLatencyStatsMs": {
            "count": len(ms_vals),
            "min": min(ms_vals),
            "avg": round(sum(ms_vals) / len(ms_vals), 1),
            "max": max(ms_vals),
        },
        "screenshots": screenshots,
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))
    assert result["UI_E2E_PASS"], f"Unexpected errors encountered: {result}"


if __name__ == "__main__":
    main()
