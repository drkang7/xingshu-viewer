"""Check frame-exact stops and continuation against the public film UI, offline."""
from pathlib import Path
import os
import subprocess
import sys
from playwright.sync_api import sync_playwright
from reviewRotate import virtual, dismiss_style

def check(page,folder=None):
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.set_default_timeout(18500)
    page.goto('https://stage.invalid/',wait_until='domcontentloaded')
    page.locator('#intro').wait_for(state='hidden')
    dismiss_style(page)
    page.locator('#actor-entry').click()
    page.get_by_text('试试离线演练',exact=True).click()
    page.get_by_text('观摩七幕',exact=True).click()
    film=page.locator('.memory-film[open]')
    ready=film.locator('.memory-progress:enabled')
    ready.wait_for()
    page.evaluate("""()=>{
      window.musicStarts=[]
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.context instanceof AudioContext&&
           this.buffer?.length===+document.querySelector('.memory-progress').max*48)
          musicStarts.push([args[1],this.playbackRate.value])
        return start.apply(this,args)
      }
    }""")
    press=page.keyboard.press
    menu=film.locator('.film-pick')
    toggle=film.get_by_role('button',name='暂停或播放',exact=True)
    def verify_layout(name):
        if folder:
            folder.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=str(folder/(name+'.jpg')),quality=94)
        issue=film.evaluate("""f=>{
          const controls=f.querySelectorAll('.memory-controls :is(select,button,.memory-progress),.film-jump,.memory-time')
          return [...controls].filter(c=>{
            const r=c.getBoundingClientRect()
            return r.width&&r.height&&(r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)
          }).map(c=>c.className)
        }""")
        assert not issue,issue
    def stop():
        page.wait_for_function("""()=>document.querySelector('.memory-film [aria-label="暂停或播放"]').textContent==='继续'""")
        t=ready.input_value()
        page.wait_for_timeout(280)
        assert t==ready.input_value()
        return int(t)
    def position(n):
        menu.select_option(index=n)
        return int(ready.input_value())
    press('Space')
    a=position(1)
    b=position(2)
    assert 0<a<b
    film.locator('.memory-audio').click()
    page.wait_for_function("()=>document.querySelector('.memory-audio').getAttribute('aria-pressed')==='true'")
    menu.select_option(value='each')
    first=stop()
    assert first==a,(first,a)
    page.wait_for_function('musicStarts.length>0')
    assert menu.locator('option:checked').inner_text().startswith('停 ')
    assert '恢复连播' in menu.inner_text()
    verify_layout('stop-wide')
    press('f')
    assert int(ready.input_value())==a
    page.set_viewport_size(dict(width=390,height=844))
    page.wait_for_function("document.querySelector('.memory-scene').width===720")
    assert stop()==a
    verify_layout('stop-touch')
    press('Space')
    page.wait_for_function('musicStarts.length>1')
    assert stop()==b
    starts=page.evaluate("musicStarts")
    assert starts[-1][0]*1000>a,starts
    press('ArrowUp')
    assert int(ready.input_value())==a
    press('ArrowRight')
    assert int(ready.input_value())>a
    press('j')
    assert toggle.inner_text()=='暂停'
    press('Space')
    assert toggle.inner_text()=='播放'
    # Suspend exactly one film frame, without stalling Web Audio or other
    # tasks. The held display must not jump by the length of the interruption.
    def hold():
        result=page.evaluate("""async()=>{
          const bar=document.querySelector('.memory-progress')
          bar.value='110'
          bar.dispatchEvent(new Event('input',{bubbles:true}))
          const t=+bar.value
          const play=document.querySelector('.memory-film [aria-label="暂停或播放"]')
          const schedule=window.requestAnimationFrame
          musicStarts.length=0
          return new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error("film frame missing")),5000)
            window.requestAnimationFrame=function(cb){
              if(cb.name!=='tick')return schedule.call(window,cb)
              window.requestAnimationFrame=schedule
              const first=performance.now()
              return setTimeout(()=>schedule.call(window,now=>{
                cb(now)
                clearTimeout(timeout)
                resolve([+bar.value-t,now-first,musicStarts.length])
              }),410)
            }
            play.click()
          })
        }""")
        assert result[1]>340 and result[2]>0 and 0<result[0]<180,result
        page.wait_for_function("()=>musicStarts.length>1",timeout=6500)
        # Playback must not re-trigger the same section of the mix.
        starts=page.evaluate("musicStarts.splice(0)")
        assert starts[-1][0]-starts[-2][0]>.26,starts
        page.evaluate("()=>document.querySelector('.memory-film [aria-label=暂停或播放]').click()")
    hold()
    press('j')
    assert stop()==a
    press('PageDown')
    ready.wait_for()
    assert stop()>0
    page.set_viewport_size(dict(width=320,height=568))
    page.wait_for_timeout(300)
    verify_layout('stop-small')
    press('PageDown')
    ready.wait_for()
    assert stop()>0
    assert menu.is_visible()
    verify_layout('stop-single')
    menu.select_option(value='each')
    assert toggle.inner_text()=='暂停'
    press('j')
    assert stop()>0
    press('Escape')
    film.wait_for(state='hidden')
    assert not page.locator('.memory-film option').count()
    assert not errors,errors
    print('OK film, frame-accurate stops, audio restart, touch, next shot, rotation, seek, clean exit')

if __name__=='__main__':
    if sys.platform=='win32':
        class Hidden(subprocess.Popen):
            def __init__(self,*args,**kwargs):
                kwargs['creationflags']=kwargs.get('creationflags',0)|subprocess.CREATE_NO_WINDOW
                super().__init__(*args,**kwargs)
        subprocess.Popen=Hidden
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=os.getenv('CHROME_BIN','C:/Program Files/Google/Chrome/Application/chrome.exe'),
            args=['--mute-audio','--no-first-run','--disable-background-networking','--disable-webgl','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx=browser.new_context(viewport=dict(width=1360,height=816),has_touch=True,service_workers='block')
            ctx.route('**/*',virtual)
            check(ctx.new_page(), Path(os.environ['THEATRE_SHOTS']) if os.getenv('THEATRE_SHOTS') else None)
        finally:browser.close()
