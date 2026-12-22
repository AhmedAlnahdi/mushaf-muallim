"""Run with a fresh node tools/test-shared-server.mjs --serve."""
import os
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:3174/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors=[]
    def teacher(name):
        p=browser.new_page(is_mobile=True,has_touch=True,viewport={'width':390,'height':844})
        p.set_default_timeout(9500)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.context.add_cookies([dict(name='teacher',value=name,url=url)])
        p.goto(url+'?pupil=4')
        p.wait_for_selector('.hit')
        p.tap('#tools [data-t="0"]')
        return p
    a,b=teacher('a'),teacher('b')
    def expect(p,n):
        p.wait_for_function("n=>document.querySelector('#total').textContent===n",arg=n)
    a.tap('.hit >> nth=0')
    b.tap('.hit >> nth=1')
    for p in (a,b):expect(p,'٢')
    b.tap('#mobileLog')
    assert 'Teacher a' in b.inner_text('#content') and 'Teacher b' in b.inner_text('#content')
    assert b.locator('#content .change').count()==1
    b.tap('#close')
    a.tap('#undo')
    expect(b,'١')
    a.tap('#redo')
    expect(b,'٢')
    a.context.set_offline(True)
    a.tap('.hit >> nth=2')
    b.tap('.hit >> nth=3')
    a.wait_for_timeout(650)
    a.context.set_offline(False)
    for p in (a,b):expect(p,'٤')
    a.tap('#next')
    a.wait_for_function("document.querySelector('#pageNo').textContent==='٢'")
    assert b.inner_text('#pageNo')=='١'
    b.reload()
    expect(b,'٤')
    b.goto(url+'?pupil=3')
    b.wait_for_selector('.hit')
    expect(b,'٠')
    assert not errors,errors
    print('Concurrent edits, attribution, undo/redo, reconnect, independent pages and isolation passed')
    browser.close()
