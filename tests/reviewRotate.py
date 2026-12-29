"""Exercise replay rotation in a muted, headless browser. No server or account."""
import mimetypes
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from scene_ui import ROOT, dismiss_style

STATIC = (ROOT / 'src/static').resolve()


def virtual(route):
    u = urlsplit(route.request.url)
    if u.hostname != 'stage.invalid' or route.request.method != 'GET':
        return route.abort()
    if u.path == '/api/health':
        return route.fulfill(json=dict(ok=True, readonly=True, guest=True))
    if u.path == '/api/world':
        zone = dict(id='spirit_market', name='坊市', safety='safe')
        return route.fulfill(json=dict(ok=True, observed_at=1798523371, data=dict(world_epoch='replay_test',
                             zones={zone['id']: zone}, actors=[], places=[], pools=[], events=[])))
    if u.path == '/' or u.path.startswith('/static/'):
        asset = (STATIC / ('index.html' if u.path == '/' else u.path[8:])).resolve()
        if asset.is_relative_to(STATIC) and asset.is_file():
            mime = 'text/javascript' if asset.suffix == '.js' else mimetypes.guess_type(asset)[0]
            return route.fulfill(path=asset, content_type=mime)
    return route.fulfill(status=404, json=dict(ok=False))


def check(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(14000)
    page.goto('https://stage.invalid/', wait_until='domcontentloaded')
    page.locator('#intro').wait_for(state='hidden')
    dismiss_style(page)
    page.locator('#actor-entry').click()
    page.get_by_text('试试离线演练', exact=True).click()
    page.get_by_text('观摩七幕', exact=True).click()
    film = page.locator('.memory-film[open]')
    ready = film.locator('.memory-progress:enabled')
    ready.wait_for()
    page.evaluate("""async () => {
      window.qa = await import('/static/core.js')
      window.picture = document.querySelector('.memory-scene')
      window.liveEye = qa.S.first
      window.pixels = () => {
        const sample = document.createElement('canvas')
        sample.width=64;sample.height=36
        const c = sample.getContext('2d')
        c.drawImage(picture,0,0,64,36)
        return c.getImageData(0,0,64,36).data
      }
      // Hold one backdrop decode, not a timer guessing how fast the device is.
      const decode = HTMLImageElement.prototype.decode
      window.hold = () => {
        window.unlock = null
        HTMLImageElement.prototype.decode = async function () {
          const result = decode.call(this)
          if (this.src.endsWith('/spirit_market.webp')) {
            HTMLImageElement.prototype.decode = decode
            await new Promise(resolve => { window.unlock = resolve })
          }
          return result
        }
      }
      window.starts = 0
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.context instanceof AudioContext &&
            this.buffer?.length === +document.querySelector('.memory-progress').max * 48)
          ++window.starts
        return start.apply(this, args)
      }
    }""")

    def rotate(w, h, wait=True):
        page.set_viewport_size(dict(width=w, height=h))
        if wait:
            page.wait_for_function("w => picture.width === w", arg=720 if h > w else 960)

    def delayed(w, h):
        page.evaluate("hold()")
        rotate(w, h, False)
        page.wait_for_function("() => !!window.unlock")

    def button(name):
        return film.get_by_role('button', name=name, exact=True)

    page.keyboard.press('Space')
    assert button('暂停或播放').inner_text() == '播放'
    film.locator('.film-pick').select_option(index=2)
    at = ready.input_value()
    camera = film.locator('.film-camera')
    assert camera.get_attribute('aria-keyshortcuts') == 'F'
    assert camera.get_attribute('aria-label') == '第一视角'
    clean = button('收起画面文字')
    clean.press('Space')
    assert film.locator('.film-notes').is_hidden() and ready.input_value() == at
    delayed(844, 390)
    assert page.evaluate("picture.width === 720 && picture.height === 1152")
    # The requested camera and playhead can both change while loading.
    page.evaluate('() => {window.wide=pixels()}')
    page.keyboard.press('f')
    assert page.evaluate('pixels().some((v,i)=>Math.abs(v-wide[i])>40)')
    assert ready.input_value() == at and camera.get_attribute('aria-label') == '回到全景'
    assert page.evaluate('qa.S.first===liveEye && starts===0')
    film.locator('.film-pick').select_option(index=1)
    earlier = ready.input_value()
    assert int(earlier) < int(at)
    page.evaluate("unlock()")
    page.wait_for_function("picture.width === 960 && picture.height === 540")
    assert ready.input_value() == earlier and film.locator('.film-notes').is_hidden()
    assert camera.get_attribute('aria-label') == '回到全景'
    clean.press('Enter')
    assert film.locator('.film-action').is_visible()
    assert film.locator('.film-key').first.get_attribute('aria-current') == 'step'

    # The same audio source and clock keep advancing through a reframe.
    button('播放速度').click()
    button('播放速度').click()
    film.locator('.memory-audio').click()
    button('暂停或播放').click()
    page.wait_for_function("starts > 0")
    page.keyboard.press('f')
    assert camera.get_attribute('aria-label') == '第一视角'
    page.keyboard.press('f')
    assert button('暂停或播放').inner_text() == '暂停'
    rotate(390, 844)
    page.wait_for_function("ms => +document.querySelector('.memory-progress').value > ms", arg=int(earlier))
    assert page.evaluate('starts') == 1 and button('播放速度').inner_text() == '0.25×'
    assert page.evaluate('qa.S.first===liveEye') and camera.get_attribute('aria-label') == '回到全景'
    page.evaluate("dispatchEvent(new Event('blur'))")
    film.locator('.memory-audio').click()

    # Reject stale images after a reverse turn, a chapter change or a threat.
    delayed(844, 390)
    rotate(390, 844, False)
    page.evaluate("unlock()")
    page.wait_for_timeout(260)
    assert page.evaluate('picture.width === 720')
    delayed(844, 390)
    button('下一幕').click()
    ready.wait_for()
    film.locator('.film-key').first.click()
    page.evaluate("unlock()")
    page.wait_for_timeout(260)
    assert '白虎' in film.locator('.film-action').inner_text()
    assert camera.get_attribute('aria-label') == '回到全景'
    button('上一幕').click()
    ready.wait_for()
    film.locator('.film-pick').select_option(index=1)
    delayed(390, 844)
    page.evaluate("""() => {
      qa.S.me = {id:'review_actor'}
      qa.emit('event', {kind:'ambush', id:'offline', target_id:qa.S.me.id, actor_id:'beast'})
      unlock()
    }""")
    film.wait_for(state='hidden')
    page.wait_for_timeout(260)
    assert page.evaluate("!qa.S.reviewing && picture.width === 1 && picture.height === 1")

    # The ordinary history path calls takeMovie instead of the sample renderer.
    page.evaluate("""() => qa.emit('roundReview', [{
      id:'test-gift', actor_id:qa.S.me.id, target_id:'friend', kind:'face_give',
      zone_id:'spirit_market', sky_phase:'day', source:'practice',
      result:{item:{key:'moon_lotus', name:'月莲'}}
    }])""")
    ready.wait_for()
    assert camera.is_visible() and camera.get_attribute('aria-label') == '第一视角'
    film.locator('.film-key').first.click()
    at = ready.input_value()
    page.keyboard.press('f')
    assert page.evaluate("document.activeElement.matches('.film-key')")
    rotate(844, 390)
    assert page.evaluate("document.activeElement.matches('.film-key')")
    assert ready.input_value() == at
    delayed(390, 844)
    page.keyboard.press('Escape')
    page.evaluate("unlock()")
    film.wait_for(state='hidden')
    page.wait_for_timeout(260)
    assert page.evaluate("!qa.S.reviewing && picture.width === 1 && picture.height === 1")
    # A later receipt with more loot is the same fight. Only a fresh
    # attack, new turn or different battle should pull us back out.
    page.evaluate("""() => {
      qa.S.demo=false
      const actor=qa.S.me.id
      const actions=[{id:actor,mode:'spar',hits:[{target:'other',impact:.24}]},
        {id:'other',mode:'defend',ward:.78}]
      window.eventFor=(round=2,fight='example')=>({
        id:'sample-'+fight+round,kind:'combat_round',actor_id:actor,
        result:{round_report:{combat_id:fight,round,actions,finished:true}}
      })
      qa.emit('roundReview',[eventFor()])
    }""")
    ready.wait_for()
    film.locator('.film-key').first.click()
    cursor = ready.input_value()
    page.evaluate("""() => {
      const richer=eventFor()
      richer.id='second-view'
      richer.result.loot_stones=7
      qa.emit('eventDetail',richer)
      qa.emit('event',richer)
    }""")
    assert page.evaluate("qa.S.reviewing")
    assert ready.input_value() == cursor
    page.evaluate("qa.emit('eventDetail',eventFor(3))")
    film.wait_for(state='hidden')
    page.evaluate("qa.emit('roundReview',[eventFor()])")
    ready.wait_for()
    page.evaluate("qa.emit('event',eventFor(2,'another'))")
    film.wait_for(state='hidden')
    page.evaluate("qa.emit('roundReview',[eventFor()])")
    ready.wait_for()
    page.evaluate('''() => {
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
      qa.emit('battleData',{live:false,events:[eventFor(7)]})
      qa.emit('battleData',{live:true,events:[eventFor()]})
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    }''')
    assert page.evaluate("qa.S.reviewing")
    page.evaluate('''() => {
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
      qa.emit('battleData',{live:true,events:[eventFor(3)]})
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    }''')
    film.wait_for(state='hidden')
    assert not errors, errors
    print('Sample and history rotation, Space, clean mode, seek, audio, rapid turns, chapter, interrupt and close OK')


if __name__ == '__main__':
    if sys.platform == 'win32':
        class Hidden(subprocess.Popen):
            def __init__(self, *args, **kwargs):
                kwargs['creationflags'] = kwargs.get('creationflags', 0) | subprocess.CREATE_NO_WINDOW
                super().__init__(*args, **kwargs)
        subprocess.Popen = Hidden
    paths = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
             'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=next((p for p in paths if Path(p).is_file()), None),
            args=['--mute-audio', '--disable-background-networking', '--disable-webgl', '--disable-gpu',
                  '--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx = browser.new_context(viewport=dict(width=390, height=844), service_workers='block')
            ctx.route('**/*', virtual)
            check(ctx.new_page())
        finally:
            browser.close()
