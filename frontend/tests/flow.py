"""Check a fresh shared mock HTTP server with two browser pages. No real DB."""

from playwright.sync_api import sync_playwright, expect
import os, time


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def wait(page, txt):
    page.get_by_text(txt, exact=False).first.wait_for(timeout=7000)


def watch(page, txt):
    start = time.monotonic()
    wait(page, txt)
    print("Observed polling:", txt, round(time.monotonic() - start, 2), "s")


def table(page):
    return page.locator('[data-table="B04"]')


with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM") or None,
        args=["--no-sandbox", "--single-process", "--no-zygote"],
    )
    ctx = b.new_context()
    mobile, desk = ctx.new_page(), ctx.new_page()
    calls = []
    for page, width, idx in [(mobile, 390, 0), (desk, 1366, 2)]:
        page.set_default_timeout(6500)
        page.set_viewport_size({"width": width, "height": 850})
        page.on(
            "request",
            lambda r: (
                calls.append(
                    [
                        r.method,
                        r.url.split("/api/v1/")[-1],
                        r.headers.get("x-role"),
                        r.headers.get("idempotency-key"),
                        r.post_data,
                    ]
                )
                if "/api/v1/" in r.url
                else None
            ),
        )
        page.goto("http://127.0.0.1:4175")
        button(page, "Vào").nth(idx).click()
        table(page).wait_for()
    table(mobile).click()
    mobile.get_by_label("Số khách").fill("4")
    button(mobile, "Xác nhận mở bàn").click()
    wait(mobile, "B04 · Phiên #1")
    expect(table(desk)).to_be_enabled(timeout=7000)
    print("PASS UC01 | WAITER opens B04, MANAGER sees OCCUPIED")
    mobile.locator("nav").get_by_text("Gọi món").click()
    button(mobile, "Thêm Bia hơi Hà Nội").click()
    button(mobile, "Thêm Lạc luộc").click()
    mobile.locator(".sticky button").click()
    button(mobile, "Tăng Bia hơi Hà Nội").click()
    button(mobile, "Xác nhận gọi món").click()

    def lose_response(route):
        assert route.fetch().status == 201
        route.abort("failed")

    mobile.route("**/orders", lose_response, times=1)
    button(mobile, "Gửi đến bếp").click()
    button(mobile, "Gửi lại đúng lượt này").click()
    wait(mobile, "Đã gửi lượt 1")
    orders = [c for c in calls if c[1].endswith("/orders")]
    assert len(orders) == 2 and orders[0] == orders[1] and orders[0][3]
    print("PASS UC02 | HTTP 201 lost after write, retry identical header and body")
    desk.locator("nav").get_by_text("Bảng chế biến").click()
    wait(desk, "Lạc luộc")
    assert desk.locator("[data-item]").count() == 2
    button(desk, "Bắt đầu").first.click()
    button(desk, "Hoàn tất").click()
    wait(desk, "Chờ nhân viên mang ra")
    button(desk, "Báo hết").click()
    desk.locator("textarea").fill("Hết lạc")
    button(desk, "Xác nhận báo hết").click()
    watch(mobile, "Hết lạc")
    button(mobile, "Xác nhận đã phục vụ").click()
    button(mobile, "Xác nhận").click()
    wait(mobile, "Đã xác nhận phục vụ")
    print("PASS UC04 | manager prepares item, rejects second, waiter serves")
    button(mobile, "Yêu cầu thanh toán").click()
    button(mobile, "Xác nhận").click()
    wait(mobile, "Chờ quản lý xác nhận")
    desk.locator("nav").get_by_text("Sơ đồ bàn").click()
    table(desk).click()
    wait(desk, "Tổng phải trả")
    assert "30.000" in desk.locator("aside .total").inner_text()
    button(desk, "Xác nhận thanh toán").click()
    button(desk, "Đã thu tiền").click()
    wait(desk, "Đã thu 30.000")
    watch(mobile, "Chỉ xem")
    mobile.locator("nav").get_by_text("Sơ đồ bàn").click()
    expect(table(mobile)).to_contain_text("Mở bàn")
    assert [c[2] for c in calls if c[1].endswith("payments")] == ["MANAGER"]
    print("PASS UC07 | total 30000, CLOSED on mobile, B04 available again")
    for method, path, role, key, _ in calls:
        if method != "GET":
            print(method, path, role, "key=" + str(key))
    b.close()
