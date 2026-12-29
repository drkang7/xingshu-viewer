"""Optional headless smoke on the actual two HTTP origins. Uses only synthetic actors."""
import os,sys,json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from test_journey import fixture, KEY, WORLD, ME

def run(browser, srv, upstream, width):
    srv.guest = width == 390
    url = 'http://127.0.0.1:'+str(srv.server_port)
    errors=[]
    ctx=browser.new_context(viewport=dict(width=width,height=850), locale="zh-CN",
                            reduced_motion="reduce",service_workers="block")
    p=ctx.new_page()
    p.set_default_timeout(16000)
    p.on('pageerror',lambda e:errors.append(str(e)[:180]))
    p.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' and 'Content Security Policy' in m.text else None)
    def local(route):
        u=urlsplit(route.request.url)
        if u.hostname=='127.0.0.1' and u.port in {srv.server_port,getattr(srv.journey.http,'server_port',None)} and KEY not in route.request.url:
            return route.continue_()
        errors.append('nonlocal request')
        return route.abort()
    ctx.route('**/*',local)
    def shot(name):
        if os.getenv('SNAPS'):
            p.screenshot(path=os.environ['SNAPS']+'/'+str(width)+'-'+name+'.jpg',quality=85,timeout=26000)
    try:
        p.goto(url,wait_until='domcontentloaded')
        p.locator('#intro').wait_for(state='hidden')
        if p.locator('.wardrobe[open] .lookCancel').count():p.locator('.wardrobe .lookCancel').click()
        assert p.locator('#soul-switch').count()==1
        a,b=p.locator('#soul-switch').bounding_box(),p.locator('#open-journey').bounding_box()
        assert a['x']+a['width']<=b['x']+1 and b['x']+b['width']<=width
        for n in ['#location','#clock','#lens']:
            rect=p.locator(n).bounding_box()
            if rect:
                for item in (a,b):
                    assert (rect['x']>=item['x']+item['width'] or rect['x']+rect['width']<=item['x']
                        or rect['y']>=item['y']+item['height'] or rect['y']+rect['height']<=item['y']), (n,rect,item)
        shot('start')
        p.locator('#open-journey').click()
        f=p.frame_locator('#journey iframe')
        f.locator('.app[data-page=home]').wait_for()
        p.locator('.journey-state').get_by_text('离线演练').wait_for()
        assert p.locator('.journey-head').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert not p.locator('#journey iframe').evaluate('e=>!!e.contentDocument')
        f.locator('.publicMetrics b').wait_for()
        shot('home')
        # Simulate clicking the shortcuts used by the viewer, not commands.
        for page in ('map','train','bag','make','market','org','combat','chat','team','feed','home'):
            p.locator('.journey-back').click()
            p.evaluate("async page=>(await import('/static/core.js')).emit('journey',page)",page)
            f.locator('.app[data-page='+page+']').wait_for()
            assert not f.get_by_text('这部分数据暂时无法显示。').count(),page
            if page in ['org','combat','team'] and width==1360:shot(page)
        p.locator('.journey-back').click()
        if width==1360:
            p.locator('#nav [data-panel=bag]').click()
            p.locator('#shelf .journey-link').click()
            f.locator('.app[data-page=bag]').wait_for()
        else:
            p.keyboard.press('a')
        p.locator('.journey-head .primary').click()
        password=f.locator('input[type=password]').first
        password.fill(KEY)
        p.locator('.journey-back').click()
        if width==1360:p.locator('#shelf .close').click()
        p.locator('#open-journey').click()
        assert password.input_value()==KEY
        assert KEY not in p.locator('body').inner_text()
        assert all(req.get_method()=='GET' for req in upstream.requests)
        f.get_by_role('dialog').locator('button[type=submit]').click()
        p.locator('.journey-state.real').wait_for()
        f.locator('.connectBtn.online').first.wait_for(state='attached')
        assert any(r.get_header('Authorization')=='Bearer '+KEY for r in upstream.requests)
        assert all(r.get_method()=='GET' for r in upstream.requests)
        p.locator('.journey-back').click()
        p.wait_for_timeout(350)
        assert f.locator('html').get_attribute('data-suspended') is not None
        assert not errors,errors
        print('PASS',width,'11 screens, draft, isolated login, return, pause',flush=True)
    except Exception:
        print('FAIL',width,errors[:5],p.locator('.journey-state').all_text_contents(),flush=True)
        shot('failure')
        raise
    finally:
        ctx.close()

if __name__=='__main__':
    with fixture() as (srv,upstream), sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),headless=True,
            args=['--no-first-run','--disable-sync','--disable-extensions','--disable-background-networking',
                  '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        try:
            for w in [int(k) for k in sys.argv[1:]] or [1360,390,320]:
                run(browser,srv,upstream,w)
        finally:
            browser.close()
