"""Public first-use paths in a touch-enabled, offline browser."""
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright
from battle_ui import FIXTURE
from reviewRotate import virtual
from scene_ui import dismiss_style


def check(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    page.goto('https://stage.invalid/', wait_until='domcontentloaded')
    page.locator('#intro').wait_for(state='hidden')
    dismiss_style(page)
    page.locator('#nav button[title*="剧场"]').tap()
    pace = page.locator('#shelf .film-pace')
    assert pace.locator('button').all_inner_texts() == ['慢看', '自然', '利落']
    for mode in ['swift', 'natural', 'linger']:
        choice = pace.locator(f'[data-pace="{mode}"]')
        choice.tap()
        assert choice.get_attribute('aria-pressed') == 'true'
        assert page.evaluate("JSON.parse(localStorage.getItem('viewer.appearance.3')).pace") == mode

    film = page.locator('.memory-film[open]')
    ready = film.locator('.memory-progress:enabled')
    caption = film.locator('.memory-caption b')
    toggle = film.get_by_role('button', name='暂停或播放', exact=True)
    press = page.keyboard.press

    def no_receipt():
        film.wait_for(state='hidden')
        assert page.locator('.memory-film').evaluate("""root=>{
          const range=root.querySelector('.memory-progress')
          const frame=root.querySelector('.memory-scene')
          return !root.querySelector('.film-pick[title], option, .film-key, .film-notes [data-tone]') &&
            !range.hasAttribute('aria-valuetext') && !range.max && range.value==='0' &&
            frame.width===1 && frame.height===1 &&
            [...root.querySelectorAll('.memory-caption,.memory-time,.film-notes')].every(n=>!n.textContent)
        }""")

    page.get_by_role('button', name='观摩七幕 · 离线演练').tap()
    ready.wait_for()
    press('Space')
    assert toggle.inner_text() == '播放'

    # A native select really has keyboard focus. Repeated Down should not
    # re-select the first option forever or leave Space scrolling the page.
    beat = film.locator('.film-pick')
    assert '逐招' in beat.locator('option').first.text_content()
    assert beat.get_attribute('title') and ready.get_attribute('aria-valuetext')
    beat.focus()
    press('ArrowDown')
    first = int(ready.input_value())
    press('ArrowDown')
    assert int(ready.input_value()) > first
    press('ArrowUp')
    assert int(ready.input_value()) == first
    picker = film.locator('.film-jump')
    picker.focus()
    picker.select_option(index=2)
    ready.wait_for()
    press('Space')
    assert toggle.inner_text() == '播放' and '2 / 7' in caption.inner_text()
    film.get_by_role('button', name='下一幕', exact=True).click()
    ready.wait_for()
    press('Space')
    assert toggle.inner_text() == '播放' and '3 / 7' in caption.inner_text()
    film.locator('.film-key').first.tap()
    press('Space')
    assert toggle.inner_text() == '暂停'
    press('Space')
    press('PageUp')
    ready.wait_for()
    assert '2 / 7' in caption.inner_text()
    press('PageDown')
    ready.wait_for()
    assert '3 / 7' in caption.inner_text()
    press('Space')
    camera = film.locator('.film-camera')
    paused = ready.input_value()
    camera.tap()
    assert camera.get_attribute('aria-label') == '回到全景'
    assert ready.input_value() == paused and toggle.inner_text() == '播放'
    # An unsuitable shot is wide. It does not reset the next shot's lens.
    picker.select_option(index=6)
    ready.wait_for()
    assert camera.is_hidden()
    press('f')
    picker.select_option(index=7)
    ready.wait_for()
    press('Space')
    assert camera.get_attribute('aria-label') == '回到全景'
    # Keyboard focus still activates the intended control.
    film.get_by_role('button', name='收起画面文字', exact=True).press('Space')
    assert caption.is_hidden() and toggle.inner_text() == '播放'
    press('Escape')
    no_receipt()
    press('Escape')
    page.locator('#shelf').wait_for(state='hidden')

    page.evaluate(FIXTURE.replace("updateRole(id,'qa')", "updateRole(id,'replay_test')"))
    dismiss_style(page)
    page.evaluate("goBattle({key:'one',stamp:1723800000,live:false})")
    press('r')
    field = page.locator('#shelf .toolbar input')
    field.focus()
    page.keyboard.type('wr vf')
    assert field.input_value() == 'wr vf' and not film.count()
    assert page.locator('#battle-book').is_hidden()
    field.fill('')
    # The offline stage stays accessible even when personal records exist.
    # Trying a scene cannot replace the underlying list or disable its pace.
    studio=page.locator('#shelf .film-studies')
    launch=studio.get_by_role('button', name='百艺演练 · 离线演练')
    rows=page.locator('#shelf .memory-jump')
    size=rows.count()
    assert size and studio.get_by_text('观摩七幕',exact=True).is_visible()
    assert studio.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    launch.tap()
    ready.wait_for()
    assert '1 / 16' in caption.inner_text() and picker.locator('option').count()==17
    press('Escape')
    no_receipt()
    assert rows.count()==size and page.locator('#shelf .film-pace').is_visible()
    page.locator('#shelf .memory-jump').first.tap()
    ready.wait_for()
    assert film.locator('.film-return').is_hidden()
    assert camera.is_visible() and camera.get_attribute('aria-label') == '第一视角'
    # An incoming bubble lives on the stage below the film. It must not
    # take keyboard focus, open mail or turn a tap into a chat action.
    page.evaluate("""async()=>{
      const {emit,on}=await import('/static/core.js')
      window.mailOpened=0
      on('mail',()=>++mailOpened)
      emit('message',{ch:'room',msg:{from_id:'paper',from_name:'试演路人',
        id:'bubble-1',ugc:{text:'纸上论剑'},zone_id:'spirit_market'}})
    }""")
    assert page.locator('#bubbles .bubble').count() == 1
    assert page.evaluate("document.activeElement.closest('.memory-film')!==null")
    film.locator('.memory-scene').tap()
    assert toggle.inner_text() == '播放' and page.evaluate('mailOpened') == 0
    page.evaluate("goBattle({key:'two',stamp:1723800010,live:false})")
    page.locator('#shelf .memory-jump').nth(1).wait_for(state='attached')
    press('Escape')
    film.wait_for(state='hidden')
    page.wait_for_function("document.activeElement===document.querySelectorAll('#shelf .memory-jump')[1]")

    page.locator('#shelf .clash-link').tap()
    page.get_by_role('button', name='上一战', exact=True).tap()
    for touch in [True, False]:
        page.locator('.clash-slow').tap()
        ready.wait_for()
        camera.tap()
        assert camera.get_attribute('aria-label') == '回到全景'
        if touch:
            film.locator('.film-return').tap()
        else:
            press('w')
        no_receipt()
        assert page.locator('.clash-select').input_value() == '1'
        assert page.evaluate("document.activeElement.matches('.clash-content')")
    press('w')
    # The camera belongs to the actual participant, even when the live
    # stage uses a different view and the counterparty is not in the cast.
    page.evaluate("""async()=>{
      const {S,emit}=await import('/static/core.js')
      S.first=true
      const me=S.me.id,peer='other'
      const gift={kind:'face_give',actor_id:me,target_id:peer,
        result:{item:{name:'月莲',key:'moon_lotus'}}}
      const cases={
        receive:{...gift,actor_id:peer,target_id:me},watch:{...gift,actor_id:'onlooker'},
        masked:gift,anonymous:{...gift,anonymous:true},move:{kind:'move',target_id:'central_plaza'},
        rest:{kind:'train',body:{mode:'meditate'}},rise:{kind:'breakthrough',result:{succeeded:true}}
      }
      window.launchMovie=id=>{
        S.look=id==='masked'?'veil':'maple'
        emit('roundReview',[{id,actor_id:me,zone_id:'spirit_market',source:'practice',...cases[id]}])
      }
      window.liveFirst=()=>S.first
    }""")
    for name in ['receive', 'watch', 'masked', 'anonymous', 'move', 'rest', 'rise']:
        page.evaluate('name=>launchMovie(name)', name)
        ready.wait_for()
        assert camera.is_visible() == (name == 'receive'), name
        press('f')
        assert page.evaluate('liveFirst()'), name
        if name == 'receive':
            assert camera.get_attribute('aria-label') == '回到全景'
        press('Escape')
        no_receipt()
    page.evaluate("launchMovie('receive')")
    ready.wait_for()
    assert ready.get_attribute('aria-valuetext')
    page.evaluate("async()=> (await import('/static/core.js')).emit('reset')")
    no_receipt()
    assert not errors, errors
    print('First use, touch, three paces, selection, keyboard, history, typing, battle return and camera OK')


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
            context = browser.new_context(viewport=dict(width=390, height=844), service_workers='block',
                                          has_touch=True, is_mobile=True)
            context.route('**/*', virtual)
            check(context.new_page())
        finally:
            browser.close()
