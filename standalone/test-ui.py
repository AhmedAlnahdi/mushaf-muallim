from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    def login(code):
        p=browser.new_page(has_touch=True,is_mobile=True,viewport=dict(width=390,height=844))
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.set_default_timeout(5000)
        p.goto('http://127.0.0.1:8793/')
        p.fill('input[name="code"]',code)
        p.tap('form button')
        p.wait_for_selector('#roster .copy')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        return p
    p=login(Path('.build/dev.local').read_text())
    p.tap('#teachers')
    p.fill('#staffName','معلّم التجربة')
    p.tap('#staffBody button')
    code=p.locator('#staffBody input[readonly]').input_value()
    p.tap('#closeStaff')
    other=login(code)
    assert other.is_hidden('#teachers') and other.is_hidden('#backups')
    other.tap('a[href="?pupil=22"]')
    other.wait_for_selector('.hit')
    p.on('dialog',lambda d:d.accept())
    p.tap('#teachers')
    p.fill('#staffName','معلّم آخر')
    p.tap('#addTeacher')
    p.wait_for_selector('#staffBody input[readonly]')
    p.get_by_text('العودة للقائمة').tap()
    p.wait_for_selector('.staffRow:nth-last-child(2)')
    p.locator('.staffRow').filter(has_text='معلّم التجربة').locator('[data-danger]').tap()
    p.wait_for_selector('.staffRow:nth-last-child(2)',state='detached')
    assert p.locator('.staffRow strong').inner_text()=='معلّم آخر'
    other.wait_for_selector('input[name="code"]',timeout=10000)
    p.tap('#closeStaff')
    p.tap('#signout')
    p.wait_for_selector('input[name="code"]')
    assert not errors, errors
    print('PASS owner & teacher mobile login, roster, Mushaf page, revocation, sign out')
    browser.close()
