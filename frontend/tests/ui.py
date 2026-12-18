"""Run against isolated TEST bundle, not production. Requires playwright and Chromium."""

from pathlib import Path
import sys, os
from playwright.sync_api import sync_playwright, expect

root, out = map(Path, sys.argv[1:3])
out.mkdir(exist_ok=True, parents=True)
pw = sync_playwright().start()
browser = pw.chromium.launch(
    executable_path=os.getenv("CHROMIUM") or None,
    args=["--no-sandbox", "--single-process", "--no-zygote"],
)
p = browser.new_page()
errors = []
p.on("pageerror", lambda e: errors.append(str(e)))
p.set_default_timeout(3800)


def size(width):
    p.set_viewport_size({"width": width, "height": 844 if width < 600 else 910})


def start(mode="Mobile"):
    size(1350 if mode == "Desktop" else 390)
    p.goto("about:blank")
    p.goto((root / (mode + "_4UC.html")).resolve().as_uri())


def btn(txt):
    return p.get_by_role("button", name=txt, exact=True)


def click(txt):
    btn(txt).click()


def read(txt):
    p.get_by_text(txt, exact=False).first.wait_for()


def table(n):
    return p.locator("[data-table=B%02d]" % n)


def check():
    assert not errors, errors
    overflow = p.evaluate("document.documentElement.scrollWidth-window.innerWidth")
    assert overflow <= 0, (p.url, overflow)


def shot(name, full=False):
    check()
    p.screenshot(path=str(out / (name + ".png")), full_page=full)


def done(desc):
    check()
    print("PASS", desc, flush=True)


def fault(name):
    p.evaluate("(f)=>window.fault=f", name)


def requests(end):
    return p.evaluate('(s)=>window.calls.filter(c=>c.method==="POST"&&c.path.endsWith(s))', end)


def role(manager):
    p.get_by_role("link", name="Đổi tài khoản").click()
    btn("Vào").nth(2 if manager else 0).click()
    size(1350 if manager else 390)
    table(1).wait_for()


def both(name):
    btn(name).evaluate("(b)=>{b.click();b.click()}")


def confirm():
    p.locator("dialog").get_by_role("button", name="Xác nhận", exact=True).click()


def menu():
    p.locator("nav").get_by_text("Gọi món").click()
    read("Bia hơi Hà Nội")


def wait():
    p.wait_for_timeout(300)


start()
read("Đang tải dữ liệu")
shot("Loading")
table(1).wait_for()
shot("M01")
assert len(p.locator(".table.AVAILABLE").all()) == 4
for w in (320, 360, 390, 430):
    size(w)
    check()
size(390)
table(4).click()
for n in ["0", "51", "1.5", "abc", ""]:
    p.get_by_label("Số khách").fill(n)
    assert btn("Xác nhận mở bàn").is_disabled()
p.get_by_label("Số khách").fill("50")
assert btn("Xác nhận mở bàn").is_enabled()
p.get_by_label("Số khách").fill("3")
shot("M01_open")
fault("race")
click("Xác nhận mở bàn")
read("vừa được người khác mở")
read("Xem phiên #7")
shot("M01_conflict")
click("Xem phiên #7 · 4 khách")
read("B04 · Phiên #7")
done("UC01 | 3 states, guest boundaries, 409 reload existing session")
start()
table(4).click()
fault("lost")
click("Xác nhận mở bàn")
read("Bàn đã có phiên sau khi kiểm tra")
assert len(requests("dining-sessions")) == 1
done("UC01 | missing response -> reload table, no second open")
start()
table(4).click()
p.get_by_label("Số khách").fill("3")
both("Xác nhận mở bàn")
read("B04 · Phiên #7")
assert len(requests("dining-sessions")) == 1
assert btn("Đóng phiên không thanh toán").is_enabled()
done("UC01 | double open -> one request, empty session")
menu()
shot("M03_menu")
assert btn("Thêm Khoai tây chiên").is_disabled()
click("Thêm Lạc luộc")
p.locator(".sticky button").click()
click("Xác nhận gọi món")
click("Gửi đến bếp")
read("Đã gửi lượt 1")
menu()
click("Thêm Nước lọc")
p.locator(".sticky button").click()
click("Xác nhận gọi món")
click("Gửi đến bếp")
read("Đã gửi lượt 2")
assert len(requests("orders")) == 2
assert (
    requests("orders")[0]["headers"]["Idempotency-Key"]
    != requests("orders")[1]["headers"]["Idempotency-Key"]
)
done("UC02 | unavailable disabled, two rounds two keys")
start("Gio_hang")
read("105.000")
wait()
shot("M03_cart")
click("Tăng Bia hơi Hà Nội")
read("120.000")
click("Giảm Bia hơi Hà Nội")
p.get_by_label("Ghi chú món 1").fill("x" * 201)
assert btn("Xác nhận gọi món").is_disabled()
p.get_by_label("Ghi chú món 1").fill("  Ít bọt  ")
click("Xác nhận gọi món")
shot("M03_confirm")
fault("lost")
both("Gửi đến bếp")
read("Giỏ đã khóa")
shot("M03_retry", True)
assert p.get_by_label("Ghi chú món 1").is_disabled()
r = requests("orders")
assert len(r) == 1 and r[0]["body"]["items"][0] == {
    "menuItemId": 1,
    "quantity": 3,
    "note": "Ít bọt",
}
assert r[0]["body"]["note"] == "Mang bia ra trước"
p.reload()
click("Gửi lại đúng lượt này")
read("Đã gửi lượt 2")
read("2 lượt · 4 dòng")
assert requests("orders") == r
done(
    "UC02 | quantity, notes, total, double click, lost response + reload -> same key/body, one order"
)
for f in ["invalid", "server"]:
    start("Gio_hang")
    wait()
    click("Xác nhận gọi món")
    fault(f)
    click("Gửi đến bếp")
    click("Gửi lại đúng lượt này")
    read("Đã gửi lượt 2")
    rs = requests("orders")
    assert len(rs) == 2 and rs[0] == rs[1]
    done("UC02 | retry after " + f + " response")
start()
table(2).click()
read("Đậu phụ rán")
assert btn("Yêu cầu thanh toán").is_disabled() and btn("Đóng phiên không thanh toán").is_disabled()
shot("M02_pending", True)
click("Xem phiếu tính tiền")
read("Tổng phải trả")
shot("M02_bill")
assert p.evaluate('window.calls.some(c=>c.path.endsWith("/bill"))')
click("Đóng")
click("Xác nhận đã phục vụ")
confirm()
read("Đã xác nhận phục vụ.")
wait()
assert btn("Yêu cầu thanh toán").is_enabled()
fault("deny")
click("Làm mới")
click("Tải lại dữ liệu")
wait()
assert btn("Yêu cầu thanh toán").is_disabled()
fault("")
click("Làm mới")
click("Tải lại dữ liệu")
wait()
click("Yêu cầu thanh toán")
confirm()
read("Chờ quản lý xác nhận")
assert not p.get_by_text("＋ Gọi thêm").count()
done("M02 | API09, pending blocks, READY -> SERVED, backend flag override, request locks ordering")
role(True)
table(2).click()
read("Xác nhận thanh toán")
wait()
click("Xác nhận thanh toán")
click("Đã thu tiền")
read("Đã thu 85.000")
read("Chỉ xem")
done("UC07 | same-session role handoff, CASH 85000, CLOSED")
start("Desktop")
table(1).wait_for()
shot("D01")
assert table(4).is_disabled()
p.get_by_text("Bảng chế biến", exact=True).first.click()
read("Lạc luộc")
shot("D02")


def ticket(n):
    return p.locator('[data-item="%s"]' % n)


ticket(1).get_by_text("Bắt đầu").click()
ticket(1).get_by_text("Hoàn tất").click()
ticket(1).get_by_text("Sẵn sàng").wait_for()
assert not ticket(1).locator("button").count()
ticket(2).get_by_text("Báo hết").click()
for x in ["   ", "a" * 201]:
    p.locator("textarea").fill(x)
    assert btn("Xác nhận báo hết").is_disabled()
p.locator("textarea").fill("  Đã hết nem chua  ")
shot("D02_reject")
click("Xác nhận báo hết")
ticket(2).wait_for(state="hidden")
assert (
    p.evaluate('window.calls.filter(r=>r.method==="PATCH").at(-1).body.rejectReason')
    == "Đã hết nem chua"
)
p.locator("nav").get_by_text("Sơ đồ bàn").click()
table(1).click()
read("Đã hết nem chua")
shot("D03_pending", True)
done("UC04 | role, NEW -> PREPARING -> READY, reject PREPARING, trimmed reason 1..200, no charge")
start("Desktop")
table(3).click()
read("Tổng phải trả")
shot("D03")
p.locator("select").select_option("TRANSFER")
click("Xác nhận thanh toán")
shot("D03_pay")
fault("lost")
both("Đã thu tiền")
read("Chưa xác minh")
rs = requests("payments")
assert len(rs) == 1 and rs[0]["body"] == {"method": "TRANSFER"}
if btn("Thử lại giao dịch cũ").is_visible():
    click("Thử lại giao dịch cũ")
read("Chỉ xem")
read("Đã thu 45.000")
wait()
assert all(r == rs[0] for r in requests("payments"))
assert not btn("Xác nhận thanh toán").count()
shot("D03_closed")
p.locator("nav").get_by_text("Sơ đồ bàn").click()
expect(table(3)).to_be_disabled()
done(
    "UC07 | TRANSFER 45000 excludes rejected/cancelled, lost response, closed read-only and table available"
)
start("Desktop")
table(3).click()
read("Tổng phải trả")
click("Xác nhận thanh toán")
fault("before")
both("Đã thu tiền")
read("Thử lại giao dịch cũ")
assert p.locator("select").is_disabled()
rs = requests("payments")
assert len(rs) == 1
click("Thử lại giao dịch cũ")
read("Chỉ xem")
assert requests("payments") == rs + rs
done("UC07 | lost before write, method locked, identical payment retry")
start("Desktop")
table(5).click()
read("Tổng phải trả")
assert btn("Đóng phiên không thanh toán").is_disabled()
shot("D03_zero")
click("Yêu cầu thanh toán")
confirm()
click("Xác nhận thanh toán")
click("Đã thu tiền")
read("Đã thu 0")
read("Chỉ xem")
shot("D03_zero_paid")
done("UC07 | SERVED 0 -> request, Payment 0")
start("Desktop")
table(6).click()
read("Tổng phải trả")
assert btn("Yêu cầu thanh toán").is_disabled()
click("Đóng phiên không thanh toán")
shot("D03_close_empty")
confirm()
read("Không phát sinh thanh toán")
assert not requests("payments")
shot("D03_no_payment")
done("D03 | rejected only -> close without Payment")
start()
table(1).wait_for()
fault("offline")
click("Làm mới")
click("Tải lại dữ liệu")
read("Mất kết nối")
shot("Error")
fault("")
click("Thử lại")
p.get_by_role("alert").wait_for(state="hidden")
done("Loading, error, retry recovery, mobile widths 320/360/390/430")
browser.close()
pw.stop()
