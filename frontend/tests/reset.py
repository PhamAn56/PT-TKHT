"""Test the real standalone HTML files, without fault injection."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1]).resolve()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
        args=['--no-sandbox', '--single-process', '--no-zygote'])
    page = browser.new_page()
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def start(name, width):
        page.set_viewport_size(dict(width=width, height=800))
        page.goto((root / (name + '_4UC.html')).as_uri())
        page.evaluate("sessionStorage.setItem('other-app', 'keep')")

    def click(label):
        page.get_by_role('button', name=label, exact=True).click()

    def reset():
        click('Làm mới')
        expect(page.get_by_role('dialog')).to_be_visible()
        assert page.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth")
        with page.expect_navigation(wait_until='load'):
            click('Khôi phục ban đầu')
        expect(page.get_by_text('Đã khôi phục dữ liệu ban đầu.')).to_be_visible()
        assert page.evaluate("sessionStorage.getItem('other-app')") == 'keep'
        assert not errors, errors

    start('Mobile', 320)
    t4 = page.locator('[data-table=B04]')
    t4.click()
    click('Xác nhận mở bàn')
    expect(page.locator('h1')).to_contain_text('B04')
    click('Làm mới')
    click('Đóng')
    expect(page.locator('h1')).to_contain_text('B04')
    click('Làm mới')
    click('Tải lại dữ liệu')
    expect(page.locator('h1')).to_contain_text('B04')
    page.evaluate("sessionStorage.setItem('bh.cart.120', 'test')")
    reset()
    expect(t4).to_contain_text('Mở bàn')
    assert not page.evaluate("sessionStorage.getItem('bh.cart.120')")
    page.reload()
    expect(t4).to_contain_text('Mở bàn')
    print('PASS Mobile: dismiss and refresh keep B04 open, reset returns it to available after reload')

    start('Desktop', 1366)
    t3 = page.locator('[data-table=B03]')
    t3.click()
    click('Xác nhận thanh toán')
    click('Đã thu tiền')
    page.get_by_text('Chỉ xem', exact=False).wait_for()
    reset()
    expect(t3).to_contain_text('Chờ thanh toán')
    t3.click()
    expect(page.locator('aside .total')).to_contain_text('45.000')
    print('PASS Desktop: B03 restored to waiting for payment with a total of 45000')

    start('Gio_hang', 390)
    click('Tăng Bia hơi Hà Nội')
    page.get_by_label('Ghi chú món 1').fill('Khác')
    expect(page.locator('.total')).to_contain_text('120.000')
    reset()
    expect(page.locator('.total')).to_contain_text('105.000')
    expect(page.get_by_label('Ghi chú món 1')).to_have_value('Ít bọt')
    print('PASS Cart: total restored to 105000 with original quantity and notes')
    browser.close()
