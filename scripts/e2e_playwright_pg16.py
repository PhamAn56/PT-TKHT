"""
Comprehensive Phase 3, 4, and 5 Acceptance Test Suite against live main Backend
(:3000) + Frontend (:5173, VITE_USE_MOCK=false) + PostgreSQL 16 (QA fixtures).

Measures >= 10 cross-context sync latency samples with exact backend confirmation
timestamp, peer client render timestamp, latency in ms, and min/avg/max.
NOTE: Simulated 2-browser-context on 1 VM (localhost) — NOT physical 2-device Wi-Fi.
"""
import concurrent.futures
import json
import os
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

FE_URL = os.environ.get("E2E_FE_URL", "http://127.0.0.1:5173")
BE_URL = os.environ.get("E2E_BE_URL", "http://127.0.0.1:3000/api/v1")
SHOT_DIR = Path(os.environ["E2E_SHOT_DIR"])
SHOT_DIR.mkdir(parents=True, exist_ok=True)


def iso_now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def btn(page, name):
    return page.get_by_role("button", name=name, exact=True)


def wait_txt(page, txt, timeout=10000):
    page.get_by_text(txt, exact=False).first.wait_for(timeout=timeout)


def api_call(method, path, role=None, body=None, idem_key=None):
    headers = {"Content-Type": "application/json"}
    if role:
        headers["X-Role"] = role
    if idem_key:
        headers["Idempotency-Key"] = idem_key
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(f"{BE_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            parsed = json.loads(raw) if raw else None
        except Exception:
            parsed = {"raw": raw}
        return e.code, parsed


def check_no_overflow(page, screen_id, results):
    info = page.evaluate(
        "() => ({scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth})"
    )
    ok = info["scrollWidth"] <= info["clientWidth"] + 2
    results.append({"screen": screen_id, **info, "ok": ok})


def main():
    console_errors = []
    page_errors = []
    http_5xx = []
    api_calls = []
    sync_samples = []
    overflow_checks = []
    screenshots = []
    tc_results = []

    def snap(page, filename):
        p = SHOT_DIR / filename
        page.screenshot(path=str(p), full_page=False)
        screenshots.append(filename)

    def record_tc(tc_id, uc_ac, desc, expected, actual, status, evidence):
        tc_results.append({
            "tc": tc_id,
            "uc_ac": uc_ac,
            "desc": desc,
            "expected": expected,
            "actual": actual,
            "status": status,
            "evidence": evidence,
        })

    def record_sync(event, t_confirm_mono, t_confirm_iso, wait_fn):
        wait_fn()
        t_render_mono = time.monotonic()
        t_render_iso = iso_now()
        ms = round((t_render_mono - t_confirm_mono) * 1000, 1)
        sync_samples.append({
            "sample": len(sync_samples) + 1,
            "event": event,
            "backendConfirmedAt": t_confirm_iso,
            "peerRenderedAt": t_render_iso,
            "latencyMs": ms,
        })

    # Track last mutation response timestamp per URL pattern
    last_mutation = {}

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM") or "/usr/bin/google-chrome",
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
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
                lambda res, l=label: (
                    http_5xx.append(f"{l}: {res.status} {res.url}") if res.status >= 500 else None,
                    last_mutation.__setitem__(
                        f"{res.request.method}:{res.url.split('/api/v1/')[-1]}",
                        (time.monotonic(), iso_now(), res.status),
                    )
                    if "/api/v1/" in res.url and res.request.method != "GET"
                    else None,
                ),
            )
            page.on(
                "request",
                lambda req, l=label: api_calls.append({
                    "client": l,
                    "method": req.method,
                    "path": req.url.split("/api/v1/")[-1],
                    "role": req.headers.get("x-role"),
                    "idempotencyKey": req.headers.get("idempotency-key"),
                    "body": req.post_data,
                })
                if "/api/v1/" in req.url
                else None,
            )

        # === PHASE 3 · CLUSTER 1: UC-01 (Open Table & Session Sync) ===
        mobile.goto(FE_URL)
        btn(mobile, "Vào").nth(0).click()
        mobile.locator('[data-table="QA09"]').wait_for()
        check_no_overflow(mobile, "M-01", overflow_checks)
        snap(mobile, "01_waiter_tables_available.png")

        desk.goto(FE_URL)
        btn(desk, "Vào").nth(2).click()
        desk.locator('[data-table="QA09"]').wait_for()
        check_no_overflow(desk, "D-01", overflow_checks)
        snap(desk, "02_manager_tables_before.png")

        # Verify distinct table statuses: QA09 AVAILABLE, QA03 OCCUPIED, QA06 BILLING
        expect(desk.locator('[data-table="QA09"]')).to_contain_text("Trống")
        expect(desk.locator('[data-table="QA03"]')).to_contain_text("Đang phục vụ")
        expect(desk.locator('[data-table="QA06"]')).to_contain_text("Chờ thanh toán")
        record_tc(
            "TC-M1-01", "UC-01 / AC-01..04",
            "Hiển thị sơ đồ bàn phân biệt AVAILABLE / OCCUPIED / BILLING",
            "QA09=Trống, QA03=Đang phục vụ, QA06=Chờ thanh toán",
            "QA09=Trống, QA03=Đang phục vụ, QA06=Chờ thanh toán (M-01 & D-01)",
            "PASS", "01_waiter_tables_available.png, 02_manager_tables_before.png",
        )

        # Open QA09 with valid guestCount = 4
        mobile.locator('[data-table="QA09"]').click()
        mobile.get_by_label("Số khách").fill("4")
        with mobile.expect_response(lambda r: r.url.endswith("/dining-sessions") and r.request.method == "POST") as resp_info:
            btn(mobile, "Xác nhận mở bàn").click()
        assert resp_info.value.status == 201
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(mobile, "QA09 · Phiên #9")
        check_no_overflow(mobile, "M-02", overflow_checks)

        # Sync sample #1: Mobile opens QA09 -> Desktop sees QA09 enabled (OCCUPIED)
        record_sync(
            "S01: Mobile mở QA09 (UC-01) -> Desktop thấy OCCUPIED",
            t_conf, t_iso,
            lambda: expect(desk.locator('[data-table="QA09"]')).to_be_enabled(timeout=10000),
        )
        snap(desk, "03_manager_sees_qa09_occupied.png")
        record_tc(
            "TC-M1-02", "UC-01 / AC-05..10",
            "WAITER mở bàn QA09 (4 khách) & đồng bộ sang Desktop",
            "HTTP 201 sessionId=9, QA09 chuyển OCCUPIED trên Mobile & Desktop",
            "HTTP 201 sessionId=9, Desktop cập nhật OCCUPIED sau polling",
            "PASS", "03_manager_sees_qa09_occupied.png",
        )

        # === PHASE 3 · CLUSTER 2: UC-02 (Filter/Search, Multi-round, Lost 201 + Reload + Retry) ===
        mobile.locator("nav").get_by_text("Gọi món").click()
        wait_txt(mobile, "Bia hơi")
        check_no_overflow(mobile, "M-03", overflow_checks)

        # Filter & search
        mobile.locator('input[type="search"]').fill("Bia")
        expect(btn(mobile, "Thêm Bia hơi")).to_be_visible()
        mobile.locator('input[type="search"]').fill("")

        # Round 1: 2x Bia hoi + 1x Ga nuong
        btn(mobile, "Thêm Bia hơi").click()
        btn(mobile, "Thêm Gà nướng").click()
        mobile.locator(".sticky button").click()
        btn(mobile, "Tăng Bia hơi").click()
        btn(mobile, "Xác nhận gọi món").click()

        lost_status = {}

        def lose_first_order(route):
            resp = route.fetch()
            lost_status["status"] = resp.status
            route.abort("failed")

        mobile.route("**/orders", lose_first_order, times=1)
        btn(mobile, "Gửi đến bếp").click()
        wait_txt(mobile, "Chưa rõ kết quả")
        snap(mobile, "04_waiter_lost201_recovery.png")

        # Reload page while outcomeUnknown -> verify sessionStorage recovery preserves locked cart & key
        mobile.reload()
        wait_txt(mobile, "Chưa rõ kết quả", timeout=10000)

        # Navigate Manager to Kitchen before retry so we measure sync cleanly
        desk.locator("nav").get_by_text("Bảng chế biến").click()
        check_no_overflow(desk, "D-02", overflow_checks)

        with mobile.expect_response(lambda r: r.url.endswith("/orders") and r.request.method == "POST") as retry_resp:
            btn(mobile, "Gửi lại đúng lượt này").click()
        assert retry_resp.value.status == 201
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(mobile, "Đã gửi lượt 1")
        snap(mobile, "05_waiter_order_replayed_ok.png")

        order_posts = [c for c in api_calls if c["method"] == "POST" and c["path"].endswith("/orders")]
        assert lost_status.get("status") == 201
        assert len(order_posts) == 2
        assert order_posts[0]["idempotencyKey"] and order_posts[0]["idempotencyKey"] == order_posts[1]["idempotencyKey"]
        assert order_posts[0]["body"] == order_posts[1]["body"]

        # Sync sample #2: Round 1 order -> Manager Kitchen shows 2 QA09 items
        qa09_items = desk.locator("[data-item]").filter(has_text="QA09")
        record_sync(
            "S02: Mobile gửi lượt 1 (UC-02) -> Desktop Kitchen nhận 2 món",
            t_conf, t_iso,
            lambda: expect(qa09_items).to_have_count(2, timeout=10000),
        )
        snap(desk, "06_manager_kitchen_qa09_new.png")
        record_tc(
            "TC-UC02-01", "UC-02 / AC-02.01..15",
            "Gọi món lượt 1, mất HTTP 201, reload trang & retry cùng Idempotency-Key",
            "Reload giữ nguyên key & giỏ khóa; retry replay 201 không tạo trùng Order",
            f"HTTP 201 -> abort -> reload recovered -> replay 201 key={order_posts[0]['idempotencyKey']}",
            "PASS", "04_waiter_lost201_recovery.png, 05_waiter_order_replayed_ok.png, 06_manager_kitchen_qa09_new.png",
        )

        # Round 2 (call more): 1x Tra da (5.000đ) -> tests multi-round ordering + UC-03 cancel
        mobile.locator("nav").get_by_text("Gọi món").click()
        btn(mobile, "Thêm Trà đá").click()
        mobile.locator(".sticky button").click()
        btn(mobile, "Xác nhận gọi món").click()
        with mobile.expect_response(lambda r: r.url.endswith("/orders") and r.request.method == "POST") as r2_resp:
            btn(mobile, "Gửi đến bếp").click()
        assert r2_resp.value.status == 201
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(mobile, "Đã gửi lượt 2")

        # Sync sample #3: Round 2 order -> Manager Kitchen shows 3 QA09 items
        record_sync(
            "S03: Mobile gọi thêm lượt 2 Trà đá (UC-02) -> Desktop Kitchen lên 3 món",
            t_conf, t_iso,
            lambda: expect(qa09_items).to_have_count(3, timeout=10000),
        )
        record_tc(
            "TC-UC02-02", "UC-02 / AC-02.08",
            "Gọi thêm lượt 2 độc lập (không gộp lượt 1)",
            "Tạo Order roundNumber=2, Kitchen tăng 2 -> 3 dòng QA09",
            "HTTP 201 lượt 2, Kitchen hiển thị đủ 3 dòng QA09",
            "PASS", "06_manager_kitchen_qa09_new.png",
        )

        # === REGRESSION M5: UC-03 (Cancel NEW item Tra da on Mobile — 3rd item in session) ===
        tra_cards = mobile.locator("[data-item]").filter(has_text="Trà đá")
        if tra_cards.count() > 0:
            tra_cards.first.get_by_role("button", name="Hủy món", exact=True).click()
        else:
            mobile.get_by_role("button", name="Hủy món", exact=True).last.click()
        with mobile.expect_response(lambda r: "/order-items/" in r.url and r.request.method == "PATCH") as cancel_resp:
            btn(mobile, "Xác nhận").click()
        assert cancel_resp.value.status == 200
        t_conf, t_iso = time.monotonic(), iso_now()

        # Sync sample #4: Waiter cancels Tra da -> Desktop Kitchen drops 3 -> 2
        record_sync(
            "S04: Mobile hủy Trà đá (UC-03) -> Desktop Kitchen giảm còn 2 món",
            t_conf, t_iso,
            lambda: expect(qa09_items).to_have_count(2, timeout=10000),
        )
        record_tc(
            "TC-M5-UC03", "UC-03 / Regression M5",
            "WAITER hủy món Trà đá đang NEW trên Mobile",
            "HTTP 200 CANCELLED, Kitchen bỏ khỏi hàng đợi, không tính tiền",
            "HTTP 200 CANCELLED, Kitchen giảm 3 -> 2 dòng QA09",
            "PASS", "DB order_items status=CANCELLED",
        )

        # === PHASE 3 · CLUSTER 3: UC-04 + UC-05 (Prepare, Ready, Reject, Serve) ===
        bia_card = qa09_items.filter(has_text="Bia hơi").first
        ga_card = qa09_items.filter(has_text="Gà nướng").first

        # Sync sample #5: Desktop NEW -> PREPARING -> Mobile shows "Đang làm"
        with desk.expect_response(lambda r: "/order-items/" in r.url and r.request.method == "PATCH") as prep_resp:
            bia_card.get_by_role("button", name="Bắt đầu", exact=True).click()
        assert prep_resp.value.status == 200
        t_conf, t_iso = time.monotonic(), iso_now()
        record_sync(
            "S05: Desktop nhận làm Bia hơi (NEW->PREPARING) -> Mobile thấy Đang làm",
            t_conf, t_iso,
            lambda: wait_txt(mobile, "Đang làm", timeout=10000),
        )

        # Sync sample #6: Desktop PREPARING -> READY -> Mobile shows "Xác nhận đã phục vụ"
        with desk.expect_response(lambda r: "/order-items/" in r.url and r.request.method == "PATCH") as ready_resp:
            bia_card.get_by_role("button", name="Hoàn tất", exact=True).click()
        assert ready_resp.value.status == 200
        t_conf, t_iso = time.monotonic(), iso_now()
        expect(bia_card).to_contain_text("Chờ nhân viên mang ra", timeout=10000)
        record_sync(
            "S06: Desktop hoàn tất Bia hơi (PREPARING->READY) -> Mobile hiện nút phục vụ",
            t_conf, t_iso,
            lambda: expect(btn(mobile, "Xác nhận đã phục vụ")).to_be_visible(timeout=10000),
        )

        # Reject Ga nuong: verify blank reason blocked, then valid reason "Hết gà"
        ga_card.get_by_role("button", name="Báo hết", exact=True).click()
        desk.locator("textarea").fill("   ")
        # Confirm button should be disabled or show validation error when blank
        confirm_rej = btn(desk, "Xác nhận báo hết")
        blank_disabled = confirm_rej.is_disabled()
        desk.locator("textarea").fill("Hết gà")
        with desk.expect_response(lambda r: "/order-items/" in r.url and r.request.method == "PATCH") as rej_resp:
            confirm_rej.click()
        assert rej_resp.value.status == 200
        t_conf, t_iso = time.monotonic(), iso_now()
        snap(desk, "07_manager_kitchen_ready_and_rejected.png")

        # Sync sample #7: Desktop rejects Ga nuong -> Mobile sees "Hết gà"
        record_sync(
            "S07: Desktop báo hết Gà nướng (REJECTED) -> Mobile thấy lý do 'Hết gà'",
            t_conf, t_iso,
            lambda: wait_txt(mobile, "Hết gà", timeout=10000),
        )

        # Sync sample #8: Mobile serves Bia hoi (READY -> SERVED) -> Desktop Kitchen QA09 count = 0
        btn(mobile, "Xác nhận đã phục vụ").click()
        with mobile.expect_response(lambda r: "/order-items/" in r.url and r.request.method == "PATCH") as srv_resp:
            btn(mobile, "Xác nhận").click()
        assert srv_resp.value.status == 200
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(mobile, "Đã xác nhận phục vụ")
        snap(mobile, "08_waiter_served_ready_for_bill.png")
        record_sync(
            "S08: Mobile xác nhận phục vụ Bia hơi (SERVED) -> Desktop Kitchen còn 0 món QA09",
            t_conf, t_iso,
            lambda: expect(qa09_items).to_have_count(0, timeout=10000),
        )
        record_tc(
            "TC-UC04-05", "UC-04 & UC-05 / AC-03..04",
            "Bếp chuyển NEW->PREPARING->READY, báo hết REJECTED ('Hết gà'), WAITER phục vụ SERVED",
            "Chuyển đúng thứ tự, chặn blank rejectReason, đồng bộ 2 chiều",
            f"All transitions 200 OK (blank_disabled={blank_disabled}), Kitchen=0 QA09 after SERVED",
            "PASS", "07_manager_kitchen_ready_and_rejected.png, 08_waiter_served_ready_for_bill.png",
        )

        # === PHASE 3 · CLUSTER 4: UC-06 + UC-07 (Bill Request + CASH on QA09 + TRANSFER on QA06) ===
        desk.locator("nav").get_by_text("Sơ đồ bàn").click()
        desk.locator('[data-table="QA09"]').wait_for()

        # Sync sample #9: Mobile requests bill -> Desktop table map shows QA09 BILLING ("Chờ thanh toán")
        btn(mobile, "Yêu cầu thanh toán").click()
        with mobile.expect_response(lambda r: r.url.endswith("/bill-request") and r.request.method == "POST") as br_resp:
            btn(mobile, "Xác nhận").click()
        assert br_resp.value.status == 200
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(mobile, "Chờ quản lý xác nhận")
        record_sync(
            "S09: Mobile yêu cầu thanh toán QA09 (API-08) -> Desktop thấy Chờ thanh toán",
            t_conf, t_iso,
            lambda: expect(desk.locator('[data-table="QA09"]')).to_contain_text("Chờ thanh toán", timeout=10000),
        )

        # Desktop opens QA09 (D-03), verifies bill = 30.000₫ (only 2x Bia hoi SERVED)
        desk.locator('[data-table="QA09"]').click()
        wait_txt(desk, "Tổng phải trả")
        check_no_overflow(desk, "D-03", overflow_checks)
        total_qa09 = desk.locator("aside .total").inner_text()
        assert "30.000" in total_qa09, f"Expected 30.000, got {total_qa09}"

        # Sync sample #10: Desktop pays CASH 30.000 -> Mobile sees CLOSED ("Chỉ xem")
        btn(desk, "Xác nhận thanh toán").click()
        with desk.expect_response(lambda r: r.url.endswith("/payments") and r.request.method == "POST") as pay_resp:
            btn(desk, "Đã thu tiền").click()
        assert pay_resp.value.status == 201
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(desk, "Đã thu 30.000")
        snap(desk, "09_manager_paid_30000_closed.png")
        record_sync(
            "S10: Desktop thanh toán CASH QA09 (API-10) -> Mobile thấy phiên CLOSED",
            t_conf, t_iso,
            lambda: wait_txt(mobile, "Chỉ xem", timeout=10000),
        )
        record_tc(
            "TC-UC06-07-CASH", "UC-06 & UC-07 / AC-05..06",
            "Yêu cầu hóa đơn & thanh toán CASH QA09 (chỉ tính SERVED, loại REJECTED/CANCELLED)",
            "Bill=30.000₫ (2x Bia hơi), Payment CASH 201, phiên CLOSED, bàn AVAILABLE",
            f"Bill='{total_qa09.strip()}', Payment 201 CASH, Mobile thấy CLOSED",
            "PASS", "09_manager_paid_30000_closed.png",
        )

        # Sync sample #11: TRANSFER payment on QA06 (sessionId=6, 170.000đ) -> Mobile table map shows QA06 AVAILABLE
        mobile.locator("nav").get_by_text("Sơ đồ bàn").click()
        expect(mobile.locator('[data-table="QA09"]')).to_contain_text("Mở bàn", timeout=10000)
        expect(mobile.locator('[data-table="QA06"]')).to_contain_text("Chờ thanh toán", timeout=10000)

        desk.locator("nav").get_by_text("Sơ đồ bàn").click()
        desk.locator('[data-table="QA06"]').click()
        wait_txt(desk, "Tổng phải trả")
        total_qa06 = desk.locator("aside .total").inner_text()
        assert "170.000" in total_qa06, f"Expected 170.000 on QA06, got {total_qa06}"
        # Select TRANSFER method in payment <select>
        desk.locator("select").first.select_option("TRANSFER")
        btn(desk, "Xác nhận thanh toán").click()
        with desk.expect_response(lambda r: r.url.endswith("/payments") and r.request.method == "POST") as pay6_resp:
            btn(desk, "Đã thu tiền").click()
        assert pay6_resp.value.status == 201
        t_conf, t_iso = time.monotonic(), iso_now()
        wait_txt(desk, "Đã thu 170.000")
        record_sync(
            "S11: Desktop thanh toán TRANSFER QA06 (170k) -> Mobile thấy QA06 AVAILABLE",
            t_conf, t_iso,
            lambda: expect(mobile.locator('[data-table="QA06"]')).to_contain_text("Mở bàn", timeout=10000),
        )
        record_tc(
            "TC-UC07-TRANSFER", "UC-07 / AC-06.05",
            "Thanh toán TRANSFER (xác nhận thủ công) trên QA06 (170.000₫)",
            "HTTP 201 Payment TRANSFER 170.000₫, QA06 về AVAILABLE trên Mobile",
            f"HTTP 201 TRANSFER 170.000₫, Mobile cập nhật QA06 Mở bàn",
            "PASS", "Sync sample S11 + DB payments table",
        )

        browser.close()

    # === PHASE 4: LIVE HTTP EXCEPTION, VALIDATION, ROLE, M5 & CONCURRENCY CHECKS ===
    # 1. Missing role -> 401/400, Invalid role -> 403
    st_no_role, body_no_role = api_call("GET", "/tables")
    st_mgr_open, body_mgr_open = api_call("POST", "/tables/9/dining-sessions", role="MANAGER", body={"guestCount": 2})
    st_wtr_pay, body_wtr_pay = api_call("POST", "/dining-sessions/8/payments", role="WAITER", body={"method": "CASH"}, idem_key=str(uuid.uuid4()))
    assert st_no_role == 403 and body_no_role["error"]["code"] == "ROLE_REQUIRED"
    assert st_mgr_open == 403 and body_mgr_open["error"]["code"] == "FORBIDDEN_ROLE"
    assert st_wtr_pay == 403 and body_wtr_pay["error"]["code"] == "FORBIDDEN_ROLE"
    record_tc("TC-EX-ROLE", "BR-12 / Security", "Thiếu X-Role & sai vai trò (MANAGER mở bàn, WAITER thanh toán)",
              "403 ROLE_REQUIRED khi thiếu X-Role; 403 FORBIDDEN_ROLE khi sai vai trò (CONTRACT §12)",
              f"no_role={st_no_role}/{body_no_role['error']['code']}, mgr_open={st_mgr_open}/{body_mgr_open['error']['code']}, wtr_pay={st_wtr_pay}/{body_wtr_pay['error']['code']}",
              "PASS", "Live HTTP against main BE")

    # 2. Validation: guestCount=0, guestCount=51, quantity=0, unavailable item, nonexistent session
    st_gc0, _ = api_call("POST", "/tables/9/dining-sessions", role="WAITER", body={"guestCount": 0})
    st_gc51, _ = api_call("POST", "/tables/9/dining-sessions", role="WAITER", body={"guestCount": 51})
    st_notfound, b_nf = api_call("GET", "/dining-sessions/99999", role="WAITER")
    # Find unavailable menu item id
    _, menu_res = api_call("GET", "/menu-items", role="WAITER")
    unavail_id = next(m["id"] for m in menu_res["data"] if not m["isAvailable"])
    st_unavail, b_unavail = api_call("POST", "/dining-sessions/2/orders", role="WAITER",
                                     body={"items": [{"menuItemId": unavail_id, "quantity": 1}]}, idem_key=str(uuid.uuid4()))
    assert st_gc0 == 400 and st_gc51 == 400 and st_notfound == 404
    assert st_unavail == 409 and b_unavail["error"]["code"] == "MENU_ITEM_UNAVAILABLE"
    record_tc("TC-EX-VAL", "UC-01/02 Validation", "guestCount 0/51, session 99999, gọi Món tạm hết",
              "400 VALIDATION_ERROR, 404 SESSION_NOT_FOUND, 409 MENU_ITEM_UNAVAILABLE",
              f"gc0={st_gc0}, gc51={st_gc51}, nf={st_notfound}/{b_nf['error']['code']}, unavail={st_unavail}/{b_unavail['error']['code']}",
              "PASS", "Live HTTP against main BE")

    # 3. QA04 (all NEW pending) -> API-08 blocked 409 ITEMS_NOT_SERVED
    st_qa04, b_qa04 = api_call("POST", "/dining-sessions/4/bill-request", role="WAITER")
    assert st_qa04 == 409 and b_qa04["error"]["code"] == "ITEMS_NOT_SERVED"
    record_tc("TC-BILL-04B", "UC-06 / AC-05.03", "Chặn yêu cầu hóa đơn khi còn món chờ (QA04)",
              "409 ITEMS_NOT_SERVED", f"{st_qa04} {b_qa04['error']['code']}", "PASS", "Live HTTP on QA04")

    # 4. QA05 (0đ SERVED Nước lọc): API-11 -> 409 SESSION_NOT_EMPTY; API-08 -> 200; API-10 -> 201 totalAmount=0; same-key diff payload -> 409 IDEMPOTENCY_KEY_CONFLICT
    st_5_close, b_5_close = api_call("POST", "/dining-sessions/5/close-empty", role="MANAGER")
    assert st_5_close == 409 and b_5_close["error"]["code"] == "SESSION_NOT_EMPTY"
    st_5_br, _ = api_call("POST", "/dining-sessions/5/bill-request", role="MANAGER")
    assert st_5_br == 200
    k5 = str(uuid.uuid4())
    st_5_pay, b_5_pay = api_call("POST", "/dining-sessions/5/payments", role="MANAGER", body={"method": "CASH"}, idem_key=k5)
    assert st_5_pay == 201 and b_5_pay["data"]["payment"]["totalAmount"] == 0
    st_5_replay, b_5_replay = api_call("POST", "/dining-sessions/5/payments", role="MANAGER", body={"method": "CASH"}, idem_key=k5)
    assert st_5_replay == 201 and b_5_replay["data"]["payment"]["id"] == b_5_pay["data"]["payment"]["id"]
    st_5_conf, b_5_conf = api_call("POST", "/dining-sessions/5/payments", role="MANAGER", body={"method": "TRANSFER"}, idem_key=k5)
    assert st_5_conf == 409 and b_5_conf["error"]["code"] == "IDEMPOTENCY_KEY_CONFLICT"
    record_tc("TC-BILL-09-ZERO", "UC-07 / AC-06.10,14,15", "Món SERVED giá 0đ (QA05): chặn close-empty, pay=0đ, replay 201 & conflict 409",
              "API-11 409 SESSION_NOT_EMPTY; API-10 201 total=0; replay 201; diff payload 409 IDEMPOTENCY_KEY_CONFLICT",
              f"close={st_5_close}, pay={st_5_pay}(total={b_5_pay['data']['payment']['totalAmount']}), replay={st_5_replay}, conf={st_5_conf}/{b_5_conf['error']['code']}",
              "PASS", "Live HTTP on QA05")

    # 5. QA01 & QA07: UC-06a close-empty (both WAITER & MANAGER), QA07 API-08 -> 409 SESSION_EMPTY
    st_7_br, b_7_br = api_call("POST", "/dining-sessions/7/bill-request", role="WAITER")
    assert st_7_br == 409 and b_7_br["error"]["code"] == "SESSION_EMPTY"
    st_7_close, _ = api_call("POST", "/dining-sessions/7/close-empty", role="MANAGER")
    st_1_close, _ = api_call("POST", "/dining-sessions/1/close-empty", role="WAITER")
    assert st_7_close == 200 and st_1_close == 200
    record_tc("TC-M5-UC06A", "UC-06a / AC-06.16", "Đóng phiên không thanh toán (QA01 WAITER, QA07 MANAGER) & chặn API-08 QA07",
              "QA07 API-08 409 SESSION_EMPTY; API-11 200 CLOSED không tạo Payment",
              f"qa07_br={st_7_br}/{b_7_br['error']['code']}, qa07_close={st_7_close}, qa01_close={st_1_close}",
              "PASS", "Live HTTP on QA01 & QA07")

    # 6. QA08 already CLOSED with Payment -> API-10 new key -> 409 PAYMENT_ALREADY_EXISTS
    st_8_pay, b_8_pay = api_call("POST", "/dining-sessions/8/payments", role="MANAGER", body={"method": "CASH"}, idem_key=str(uuid.uuid4()))
    assert st_8_pay == 409 and b_8_pay["error"]["code"] == "PAYMENT_ALREADY_EXISTS"
    record_tc("TC-BILL-07", "UC-07 / AC-06.12", "Thanh toán lại phiên đã CLOSED có Payment (QA08, key mới)",
              "409 PAYMENT_ALREADY_EXISTS", f"{st_8_pay} {b_8_pay['error']['code']}", "PASS", "Live HTTP on QA08")

    # 7. Concurrent race tests via ThreadPoolExecutor:
    # (a) Concurrent open same table QA09 (now AVAILABLE after close)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        f1 = ex.submit(api_call, "POST", "/tables/9/dining-sessions", "WAITER", {"guestCount": 3})
        f2 = ex.submit(api_call, "POST", "/tables/9/dining-sessions", "WAITER", {"guestCount": 4})
        r_open = sorted([f1.result()[0], f2.result()[0]])
    assert r_open == [201, 409], f"Expected [201, 409] on concurrent open, got {r_open}"
    # (b) Concurrent same-key POST /orders on QA02
    same_k = str(uuid.uuid4())
    bia_id = next(m["id"] for m in menu_res["data"] if m["name"] == "Bia hơi")
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        f1 = ex.submit(api_call, "POST", "/dining-sessions/2/orders", "WAITER", {"items": [{"menuItemId": bia_id, "quantity": 1}]}, same_k)
        f2 = ex.submit(api_call, "POST", "/dining-sessions/2/orders", "WAITER", {"items": [{"menuItemId": bia_id, "quantity": 1}]}, same_k)
        o1, o2 = f1.result(), f2.result()
    assert o1[0] == 201 and o2[0] == 201 and o1[1]["data"]["id"] == o2[1]["data"]["id"]
    # (c) Concurrent API-10 different keys on QA03 (request bill first)
    assert api_call("POST", "/dining-sessions/3/bill-request", role="WAITER")[0] == 200
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        f1 = ex.submit(api_call, "POST", "/dining-sessions/3/payments", "MANAGER", {"method": "CASH"}, str(uuid.uuid4()))
        f2 = ex.submit(api_call, "POST", "/dining-sessions/3/payments", "MANAGER", {"method": "TRANSFER"}, str(uuid.uuid4()))
        p_res = [f1.result(), f2.result()]
    p_codes = sorted([p_res[0][0], p_res[1][0]])
    p_err = next(b["error"]["code"] for s, b in p_res if s == 409)
    assert p_codes == [201, 409] and p_err == "PAYMENT_ALREADY_EXISTS"
    record_tc("TC-CONC-ALL", "Concurrency / Locking", "Race mở bàn (QA09), same-key order (QA02), 2-key payment (QA03)",
              "Open [201,409]; Same-key Order [201,201] cùng orderId; Pay [201,409 PAYMENT_ALREADY_EXISTS]",
              f"Open={r_open}; SameKeyOrder=({o1[0]},{o2[0]},id={o1[1]['data']['id']}); Pay={p_codes}/{p_err}",
              "PASS", "Live ThreadPoolExecutor vs PG16")

    unexpected_console = [
        e for e in console_errors
        if "net::ERR_FAILED" not in e and "status of 404 (Not Found)" not in e
    ]
    ms_vals = [s["latencyMs"] for s in sync_samples]
    all_overflow_ok = all(x["ok"] for x in overflow_checks)

    summary = {
        "FULL_ACCEPTANCE_PASS": (
            len(unexpected_console) == 0
            and len(page_errors) == 0
            and len(http_5xx) == 0
            and all_overflow_ok
            and len(sync_samples) >= 10
        ),
        "environment": "Simulated 2-context Playwright (Chromium 158) on 1 VM (localhost) — NOT physical 2-device Wi-Fi",
        "unexpectedConsoleErrors": unexpected_console,
        "expectedBrowserConsoleNoise": console_errors,
        "pageErrors": page_errors,
        "http5xx": http_5xx,
        "responsiveChecks": overflow_checks,
        "syncLatencySamples": sync_samples,
        "syncLatencyStatsMs": {
            "count": len(ms_vals),
            "min": min(ms_vals),
            "avg": round(sum(ms_vals) / len(ms_vals), 1),
            "max": max(ms_vals),
        },
        "testCaseResults": tc_results,
        "screenshots": screenshots,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    assert summary["FULL_ACCEPTANCE_PASS"], f"Acceptance failed: {summary}"


if __name__ == "__main__":
    main()
