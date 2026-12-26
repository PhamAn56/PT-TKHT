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
            click('Đưa tất cả bàn về trống')
        expect(page.get_by_text('Tất cả bàn đã trống.')).to_be_visible()
        assert page.evaluate("sessionStorage.getItem('other-app')") == 'keep'
        assert not errors, errors
        expect(page.locator('button.table.AVAILABLE')).to_have_count(10)
        expect(page.locator('button.table.OCCUPIED,button.table.BILLING')).to_have_count(0)
        assert page.locator('.stats b').all_text_contents() == ['10','10','0','0']
        assert page.evaluate("JSON.parse(sessionStorage.getItem('bh.review.'+document.body.dataset.mode)).length") == 0
        assert page.evaluate("Object.keys(sessionStorage).every(k=>!k.startsWith('bh.cart.')&&!k.startsWith('bh.intent.'))")
        page.reload()
        expect(page.locator('button.table.AVAILABLE')).to_have_count(10)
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
    expect(t3).to_contain_text('Trống')
    page.locator('nav').get_by_text('Bảng chế biến').click()
    page.get_by_text('Không có món trong nhóm này.').wait_for()
    expect(page.locator('[data-item]')).to_have_count(0)
    page.locator('nav').get_by_text('Phiên & thanh toán').click()
    page.get_by_text('Chưa có bàn phù hợp.').wait_for()
    print('PASS Desktop: paid session cleared, 10 empty tables, no kitchen items and no active bills')


    start('Gio_hang', 390)
    click('Tăng Bia hơi Hà Nội')
    page.get_by_label('Ghi chú món 1').fill('Khác')
    expect(page.locator('.total')).to_contain_text('120.000')
    reset()
    page.locator('[data-table=B02]').click()
    click('Xác nhận mở bàn')
    page.get_by_text('Chưa gọi món.').wait_for()
    page.locator('nav').get_by_text('Gọi món').click()
    expect(page.get_by_role('button', name='Thêm Bia hơi Hà Nội')).to_be_enabled()
    expect(page.locator('.sticky button')).to_contain_text('0 món')
    page.locator('.sticky button').click()
    page.get_by_text('Giỏ hàng đang trống.').wait_for()
    expect(page.locator('.total')).to_contain_text('0 ₫')
    reset()
    print('PASS Cart: clean board, preserved menu, new B02 has zero cart, repeat reset works')
    browser.close()
