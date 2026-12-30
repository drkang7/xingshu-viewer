"""Offline, in-memory capture. No game account, web service, microphone or screen input."""
from playwright.sync_api import sync_playwright
from scene_ui import ROOT,app,browser,open_page,dismiss_style

def check(b,origin):
    p,errors=open_page(b,origin,960,600)
    p.set_default_timeout(30000)
    dialog=p.locator('.reel-sheet[open]')
    film=dialog.locator('video')
    def toggle(enabled):
        p.keyboard.press('v')
        p.wait_for_function("on=>document.getElementById('audio').getAttribute('aria-pressed')===String(on)",arg=enabled)
    def record(has_audio):
        p.keyboard.press('Shift+z')
        p.locator('.reel-stop[data-running]').wait_for()
        p.wait_for_timeout(1700)
        p.keyboard.press('Shift+z')
        cover=dialog.get_by_role('button',name='播放这段留影')
        cover.wait_for(timeout=60000)
        assert film.is_hidden()
        assert cover.locator('canvas').evaluate("c=>c.width>300&&c.height>200")
        assert dialog.locator('a[download]').evaluate("a=>a.href.startsWith('blob:')")
        if has_audio:cover.click()
        else:
            cover.focus()
            p.keyboard.press('Enter')
        film.wait_for()
        assert not cover.count() and not film.evaluate('v=>v.paused')
        p.wait_for_function("document.querySelector('.reel-sheet video').currentTime>.14")
        p.wait_for_function("document.querySelector('.reel-sheet video')?.readyState>0")
        assert ('游戏音景' if has_audio else '静音') in dialog.locator('small').inner_text()
        # Check the actual locally encoded media tracks, not only the label.
        tracks=film.evaluate("""async video=>{
            await video.play()
            const stream=video.captureStream()
            await new Promise(resolve=>setTimeout(resolve,260))
            const counts=[stream.getVideoTracks().length,stream.getAudioTracks().length]
            for(const track of stream.getTracks())track.stop()
            return counts
        }""")
        assert tracks==[1,int(has_audio)],tracks
        assert film.evaluate("v=>Number.isFinite(v.duration)&&v.duration>1")
        film.evaluate("v=>{v.pause();v.currentTime=.61}")
        p.wait_for_function("()=>{const v=document.querySelector('.reel-sheet video');return !v.seeking&&Math.abs(v.currentTime-.61)<.05}")
        film.evaluate("v=>v.play()")
    def close():
        dialog.get_by_role('button',name='关闭留影预览').click()
        dialog.wait_for(state='hidden')
        p.wait_for_function("level.value>.70")
    try:
        p.locator('#intro').wait_for(state='hidden')
        dismiss_style(p)
        p.evaluate("""async()=>{
            const core=await import('/static/core.js')
            window.issue=core.emit
            window.oneShots=0
            const Native=AudioContext
            window.AudioContext=class extends Native{
                createGain(){
                    const gain=super.createGain(),connect=gain.connect
                    gain.connect=function(node,...args){
                        if(node instanceof DynamicsCompressorNode)window.level=this.gain
                        return connect.call(this,node,...args)
                    }
                    return gain
                }
                createBufferSource(){
                    const source=super.createBufferSource(),start=source.start
                    source.start=function(...args){
                        if(!source.loop&&args.length>=3)oneShots++
                        return start.apply(source,args)
                    }
                    return source
                }
            }
            navigator.mediaDevices && Object.assign(navigator.mediaDevices,{
                getUserMedia(){throw Error('unexpected microphone')},
                getDisplayMedia(){throw Error('unexpected display capture')}
            })
        }""")
        record(False)
        assert not p.evaluate('!!window.level')
        toggle(True)
        p.wait_for_function("level.value<.004")
        film.evaluate("el=>el.pause()")
        p.wait_for_function("level.value>.70")
        film.evaluate("el=>el.play()")
        p.wait_for_function("level.value<.004")
        p.evaluate("dispatchEvent(new Event('blur'))")
        p.wait_for_function("document.querySelector('.reel-sheet video').paused&&level.value>.70")
        close()
        record(True)
        p.wait_for_function("level.value<.004")
        toggle(False)
        assert film.evaluate('el=>el.muted')
        toggle(True)
        assert film.evaluate('el=>!el.muted')
        film.evaluate("el=>el.play()")
        p.wait_for_function("level.value<.004")
        close()
        count=p.evaluate("oneShots")
        p.evaluate("issue('foley','confirm')")
        p.wait_for_function("prior=>oneShots>prior&&level.value>.70",arg=count)
        assert not errors,errors
        print('PASS · silent video only, one soundtrack when enabled, preview duck, V, blur, close and new event recovery',flush=True)
    finally:p.close()

if __name__=='__main__':
    with app(ROOT/'src') as (origin,ops),sync_playwright() as pw:
        b=browser(pw)
        try:check(b,origin)
        finally:b.close()
        assert not any(v[0]=='POST' or v[1].startswith('/manual/') for v in ops)
