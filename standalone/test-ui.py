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
    # Student 22 already has two equivalent marks on the same word from the API tests.
    other.tap('#analyze')
    other.wait_for_selector('.reportRow')
    assert other.locator('.reportStats b').all_text_contents()==['٢','١','١']
    assert other.locator('.reportGrid button').count()==30
    assert other.evaluate("document.querySelector('#analysis').scrollWidth<=document.querySelector('#analysis').clientWidth")
    other.tap('.reportRow input')
    other.tap('#examOnly')
    assert other.locator('#placesTitle').inner_text()=='مواضع الاختبار'
    other.tap('#examOnly')
    other.tap('.reportGrid [data-juz="1"]')
    assert other.locator('.reportGrid button').count()==21
    other.tap('#reportReset')
    other.select_option('#reportFilters [name=kind]','1')
    assert other.locator('#reportPrint').is_disabled()
    other.tap('#reportReset')
    import uuid
    def change(action,uid):
        status=p.evaluate("""async data=>(await fetch('/api/marks?pupil=22',{method:'POST',
            headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).status""",
            dict(action=action,uid=uid,page=22,mark=dict(id='2:142:1',t=5,p=0,note='private-note',topic='')))
        assert status==200,status
    uid=str(uuid.uuid4())
    change('add',uid)
    other.wait_for_selector('.reportRow:nth-child(2)',timeout=10000)
    other.select_option('#reportFilters [name=sura]','2')
    assert other.locator('.reportStats b').all_text_contents()==['١','١','٠']
    other.tap('.reportRow button')
    other.wait_for_selector('[data-key="2:142:1"].reportFocus')
    other.tap('#analyze')
    other.tap('#reportReset')
    other.wait_for_function("document.querySelector('#reportRows').textContent.includes('سَيَقُولُ')")
    other.screenshot(path='/tmp/mushaf-analysis.png')
    pdf=other.pdf(path='/tmp/mushaf-analysis.pdf',prefer_css_page_size=True,print_background=True)
    assert len(pdf)>10000,len(pdf)
    change('remove',uid)
    other.wait_for_selector('.reportRow:nth-child(2)',state='detached',timeout=10000)
    assert other.locator('.reportStats b').all_text_contents()==['٢','١','١']
    other.select_option('#reportFilters [name=page]','22')
    assert other.locator('#reportPrint').is_disabled()
    other.tap('#reportReset')
    other.fill('#reportFilters [name=from]','2099-01-01')
    other.locator('#reportFilters [name=from]').dispatch_event('change')
    assert other.locator('#reportPrint').is_disabled()
    other.tap('#reportReset')
    # Synthetic rows exercise pagination without adding student data to D1.
    other.evaluate('''() => {
        const original=copies.activeMarks;
        copies.activeMarks=()=>Array.from({length:96},(_,i)=>({...original()[0],page:i+1,id:'2:'+(i+1)+':1',t:i%6,note:'private-note'}));
        document.getElementById('reportReset').click();
        copies.activeMarks=original;
    }''')
    assert other.locator('.reportRow').count()==30
    other.tap('#moreRows')
    assert other.locator('.reportRow').count()==60
    other.pdf(path='/tmp/mushaf-long.pdf',prefer_css_page_size=True,print_background=True)
    other.tap('#reportClose')
    print('PASS dashboard, filters, exam selection, live sync, removed marks, navigation and print')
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
