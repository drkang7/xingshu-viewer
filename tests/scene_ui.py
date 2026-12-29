"""Exercise the real static game without touching any player or official endpoints."""
from __future__ import annotations
import argparse
import contextlib
import functools
import json
import threading
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
class ConcurrentTestServer(ThreadingHTTPServer):
    request_queue_size=128

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def obj(self,code,data):
        body=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path=='/api/health':
            return self.obj(200,dict(ok=True,readonly=True,guest=True))
        if self.path=='/api/world':
            return self.obj(200,dict(ok=True,observed_at=1798523371,data={"world_epoch":"qa_epoch","zones":{"spirit_market":{"id":"spirit_market","name":"坊市","safety":"safe"}},"actors":[],"places":[],"pools":[],"events":[]}))
        if self.path.startswith(('/api/','/manual/','/soul/')):
            self.server.observed.append(('GET',self.path.split('?')[0]))
            return self.obj(404,dict(ok=False))
        if self.path=='/':self.path='/static/index.html'
        super().do_GET()
    def do_POST(self):
        self.server.observed.append(('POST',self.path.split('?')[0]))
        self.obj(405,dict(ok=False))

@contextlib.contextmanager
def app(folder):
    httpd=ConcurrentTestServer(('127.0.0.1',0),functools.partial(Handler,directory=str(folder)))
    httpd.observed=[]
    worker=threading.Thread(target=httpd.serve_forever,daemon=True)
    worker.start()
    try:yield 'http://127.0.0.1:'+str(httpd.server_port),httpd.observed
    finally:
        httpd.shutdown()
        httpd.server_close()
        worker.join(4)

def browser(p,hardware=False):
    paths=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
    return p.chromium.launch(headless=True,executable_path=next((str(q) for q in map(Path,paths) if q.is_file()),None),args=['--no-first-run','--disable-background-networking','--disable-default-apps','--disable-dev-shm-usage']+(['--enable-gpu','--enable-gpu-rasterization','--use-angle=d3d11'] if hardware and sys.platform=='win32' else ['--enable-gpu'] if hardware else ['--disable-gpu']))

def open_page(browser,origin,width,height):
    page=browser.new_page(viewport={'width':width,'height':height},locale='zh-CN',timezone_id='Asia/Shanghai',device_scale_factor=1)
    page.set_default_timeout(23000)
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error).splitlines()[0][:160]))
    page.on('requestfailed',lambda r:errors.append(['request',r.url.split('/static/')[-1].partition('?')[0],r.failure]) if '/static/art/' in r.url and 'ERR_ABORTED' not in (r.failure or '') else None)
    page.on('response',lambda r:errors.append([r.status,r.url.split('/static/')[-1].split('?')[0]]) if r.status>=400 and '/static/' in r.url and 'favicon' not in r.url else None)
    page.goto(origin+'/',wait_until='domcontentloaded')
    return page,errors

def shot(page,out,name,delay=450):
    page.wait_for_timeout(delay)
    if out:
        out.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=88,timeout=20000)

def check(page):
    page.evaluate("""() => Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming?.().iterations===1 && a.effect.getTiming().duration<=850).map(a=>a.finished.catch(()=>{})))""")
    issue=page.evaluate("""() => Array.from(document.querySelectorAll('#mode-dock,#mode-dock button,.passport[open],.paperDraft[open],#playDesk:not([hidden]),#mail:not([hidden]),#shelf:not([hidden])')).filter(e=>e.getClientRects().length).map(e=>[e.id||e.className,e.getBoundingClientRect()]).filter(([,r])=>r.left < -1 || r.right>innerWidth+2 || r.top < -2 || r.bottom>innerHeight+2).map(([id,r])=>[id,[r.x,r.y,r.width,r.height]])""")
    assert not issue,issue

def emit(page,name,params=None):page.evaluate("async ([n,p])=>(await import('/static/core.js')).emit(n,p)",[name,params])
def dismiss_style(page):
    if page.locator('.wardrobe[open] .lookCancel').count(): page.locator('.wardrobe[open] .lookCancel').click()

def run(b,origin,w,h,out):
    p,errors=open_page(b,origin,w,h)
    def save(k,d=450):shot(p,out,str(w)+'-'+k,d)
    try:
        p.wait_for_selector('#actor-entry')
        p.locator('#intro').wait_for(state='hidden',timeout=12000)
        dismiss_style(p)
        save('guest');check(p)
        p.locator('#actor-entry').click()
        p.get_by_text('试试离线演练',exact=True).click()
        save('actors');check(p)
        p.locator('.passportRole .passportBtn').first.click()
        p.wait_for_function("document.body.classList.contains('practising') && document.querySelector('#name').textContent!='星枢仙界'")
        p.wait_for_timeout(850)
        dismiss_style(p)
        p.wait_for_function("[...document.querySelectorAll('#nav img')].every(n=>n.naturalWidth>0)")
        save('welcome',900)
        assert not p.locator('iframe').count()
        assert p.locator('#souls').is_visible()
        check(p)
        p.locator('#action-entry').click()
        p.wait_for_selector('#playDesk')
        save('operate');check(p)
        emit(p,'closeAll')
        for tab in ['vitals','bag','skills','market','events','near','roster','book','orgs']:
            emit(p,'panel',dict(key=tab))
            p.wait_for_selector('#shelf[data-panel='+tab+']')
            if tab in {'bag','market','events'}:save(tab)
            check(p)
            emit(p,'closeAll')
        emit(p,'mail',dict(ch='dm'))
        p.wait_for_selector('#mail')
        save('letters');check(p)
        p.locator('.mailLaunch').click()
        p.wait_for_selector('.paperDraft[open]')
        save('compose');check(p)
        p.keyboard.press('Escape')
        assert not p.locator('.paperDraft[open]').count()
        emit(p,'closeAll')
        emit(p,'mail',dict(ch='board'))
        p.locator('.mailLaunch').click()
        p.locator('.paperDraft textarea').fill('一条仅存在于本机演练的留言 <i id="untrusted">不执行</i>')
        p.locator('.paperDraft textarea').press('Enter')
        p.locator('dialog.paperDraft:not(.atlas-search)').wait_for(state='hidden')
        assert not p.locator('#untrusted').count()
        emit(p,'closeAll')
        p.keyboard.press('m')
        p.wait_for_selector('#atlas')
        save('map',560);check(p)
        emit(p,'closeAll')
        p.keyboard.press('a')
        p.get_by_text('回到只读观战',exact=True).click()
        p.wait_for_function("document.body.classList.contains('visitor')")
        assert not p.locator('#playDesk').is_visible()
        save('returned')
        assert not errors,errors
        print(w,'desktop' if w>890 else 'compact','passed',flush=True)
    except Exception as exc:
        print('FAIL',w,errors[:6],str(exc)[:300],flush=True)
        with contextlib.suppress(Exception):save('failure',0)
        raise
    finally:p.close()

def main():
    a=argparse.ArgumentParser()
    a.add_argument('--shots',type=Path)
    a.add_argument('--sizes',nargs='*',default=['1366x820','390x844','320x716','844x390'])
    args=a.parse_args()
    with app(ROOT/'src') as (origin,observed),sync_playwright() as p:
        b=browser(p)
        try:
            for size in args.sizes:
                w,h=map(int,size.split('x'))
                run(b,origin,w,h,args.shots)
            assert not any(m=='POST' or u.startswith('/manual/') for m,u in observed),observed
        finally:b.close()
if __name__=='__main__':main()
