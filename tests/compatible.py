"""Choose the renderer before drawing, without reloading a live tab implicitly."""
from pathlib import Path
import os
import subprocess
import sys

from playwright.sync_api import sync_playwright
from reviewRotate import virtual
from scene_ui import dismiss_style


def check(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(15000)
    page.goto('https://stage.invalid/', wait_until='domcontentloaded')
    page.locator('#intro').wait_for(state='hidden')
    dismiss_style(page)
    press = page.keyboard.press

    def status():
        return page.evaluate("""async () => {
          const {compatible,S} = await import('/static/core.js')
          return [compatible,S.calm,S.actionPace]
        }""")

    def settings():
        press('Shift+Slash')
        control = page.locator('#shelf').get_by_role('button', name='兼容绘制')
        control.wait_for()
        return control

    def restart():
        page.reload(wait_until='domcontentloaded')
        page.locator('#intro').wait_for(state='hidden')
        dismiss_style(page)

    assert status() == [False, False, 'natural']
    button = settings()
    button.tap()
    assert button.get_attribute('aria-pressed') == 'true'
    page.locator('#shelf [data-pace=linger]').tap()
    assert page.evaluate("JSON.parse(localStorage.getItem('viewer.appearance.3')).compatible")
    assert status() == [False, False, 'linger']
    out = os.getenv('THEATRE_SHOTS')
    if out:
        Path(out).mkdir(exist_ok=True, parents=True)
        page.screenshot(path=str(Path(out) / 'render-toggle.png'))

    restart()
    assert status() == [True, False, 'linger']
    press('r')
    page.get_by_role('button', name='百艺演练 · 离线演练').tap()
    page.locator('.memory-film[open] .memory-progress:enabled').wait_for()
    sources = ['#light', '#effects', '#souls', '.memory-scene']
    assert page.evaluate("""selectors=>selectors.every(s=>{
        const canvas=document.querySelector(s)
        return canvas.width>1 && canvas.getContext('2d')?.getContextAttributes().willReadFrequently===true
    })""", sources)
    press('Space')
    step = page.locator('.memory-film[open] .memory-progress')
    t = step.input_value()
    press('ArrowRight')
    assert step.input_value() != t
    press('f')
    press('Escape')
    page.locator('.memory-film[open]').wait_for(state='hidden')
    press('Escape')
    button = settings()
    assert button.get_attribute('aria-pressed') == 'true'
    button.tap()
    assert status() == [True, False, 'linger']
    restart()
    assert status() == [False, False, 'linger']
    assert not errors, errors
    print('Mobile rendering fallback, saved pace, manual reload, four surfaces, full replay and return OK')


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
            args=['--mute-audio', '--disable-background-networking',
                  '--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            context = browser.new_context(viewport=dict(width=390, height=844), service_workers='block',
                                          has_touch=True, is_mobile=True)
            context.route('**/*', virtual)
            check(context.new_page())
        finally:
            browser.close()
