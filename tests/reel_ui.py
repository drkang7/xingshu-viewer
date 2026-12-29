"""Play the local drills in the native scene; capture only the rendered scene and game mix."""
from __future__ import annotations
import argparse
import re
from contextlib import suppress
from pathlib import Path
from playwright.sync_api import sync_playwright
from scene_ui import ROOT,app,browser,open_page,shot,emit,dismiss_style

def rehearse(b,origin,out,all_clips=False,width=1280,height=720):
    p,errors=open_page(b,origin,width,height)
    p.set_default_timeout(20000)
    p.add_init_script("navigator.mediaDevices && Object.assign(navigator.mediaDevices,{getUserMedia:()=>{throw Error('media requested')},getDisplayMedia:()=>{throw Error('screen requested')}})")
    desk=p.locator('#playDesk')
    def click(title,role=None):
        (role or desk).get_by_role('button',name=title,exact=True).click()
    def wait(kind):
        p.locator('#playDesk[data-view='+kind+']').wait_for()
    def save(key,photo=False,audio=True,first=False):
        dialog=p.locator('.reel-sheet[open]')
        dialog.wait_for(timeout=165000)
        if photo:
            p.wait_for_function("document.querySelector('.reel-sheet img')?.naturalWidth>0")
        else:
            p.wait_for_function("document.querySelector('.reel-sheet video')?.readyState>0")
            width2,height2=p.locator('.reel-sheet video').evaluate("v=>[v.videoWidth,v.videoHeight]")
            assert width2>=min(width,640) and height2>=min(height,360),(width2,height2)
            label=dialog.locator('small').inner_text()
            assert ('游戏音景' if audio else '静音') in label,label
            if first and '帧/秒' in label:assert '第一视角' in label,label
            print('metadata',label,flush=True)
        with p.expect_download() as down:
            dialog.locator('a[download]').click()
        file=down.value
        dest=out/(key+Path(file.suggested_filename).suffix)
        file.save_as(dest)
        assert dest.stat().st_size>12000,(key,dest.stat().st_size)
        print('OK',dest.name,dest.stat().st_size,flush=True)
        click('关闭留影预览',dialog)
        dialog.wait_for(state='hidden')
        p.wait_for_timeout(300)
    try:
        p.evaluate("""async()=>{
          const {S,on,emit}=await import('/static/core.js')
          window.qa={S,on,emit,stages:[]}
          on('stageStart',({replay,beats})=>qa.stages.push([replay,beats]))
          navigator.mediaDevices && Object.assign(navigator.mediaDevices,{
           getUserMedia(){throw Error('mic requested')},getDisplayMedia(){throw Error('screen requested')}})
        }""")
        p.locator('#intro').wait_for(state='hidden')
        dismiss_style(p)
        p.locator('#actor-entry').click()
        click('离线演练',p)
        click('三回合斗法演练',p)
        p.wait_for_function('qa.S.demo&&qa.S.playing&&qa.S.d.combat')
        wait('battle')
        click('退出演练交锋')
        p.wait_for_function('!qa.S.d.combat')
        click('收起行动')
        p.wait_for_timeout(1000)
        print('renderer',p.evaluate("()=>{const gl=document.querySelector('#souls').getContext('webgl2');if(!gl)return 'CPU';const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2'}"),flush=True)
        p.keyboard.press('z')
        save('still',True)
        p.evaluate("""()=>{
          const Native=window.MediaRecorder
          window.recordTrace=[]
          window.MediaRecorder=class extends Native{
            constructor(s,options){
              super(s,options)
              for(const type of ['dataavailable','stop','start','error'])this.addEventListener(type,e=>recordTrace.push([type,this.mimeType,e.data?.size,e.error?.message]))
            }
          }
        }""")
        p.keyboard.press('Shift+z')
        p.locator('.reel-stop[data-running]').wait_for()
        p.wait_for_timeout(2200)
        p.keyboard.press('Shift+z')
        save('silent',audio=False)
        p.keyboard.press('v')
        p.wait_for_function("document.querySelector('#audio').getAttribute('aria-pressed')==='true'")
        p.wait_for_timeout(850)
        p.locator('#action-entry').click()
        emit(p,'play',dict(tab='battle'))
        wait('battle')
        drills=[('双剑问道','切磋','duel'),('丹凤朝阳','切磋','fire'),('白虎截道','猎妖','tiger')]
        for i,(title,mode,key) in enumerate(drills if all_clips else drills[:1]):
            click(title)
            p.wait_for_function('!!qa.S.d.combat?.showcase')
            click(mode);wait('review')
            click('确认演练');wait('result')
            p.wait_for_timeout(780)
            shot(p,out,key+'-live',0)
            p.wait_for_timeout(3000)
            emit(p,'closeAll')
            if i==1:
                p.keyboard.press('f')
                p.wait_for_function('qa.S.first')
            p.keyboard.press('r')
            p.wait_for_selector('#shelf[data-panel=events] .scene-take')
            shot(p,out,key+'-log',520)
            episode=p.locator('.scene-take').filter(has_text=re.compile('演练回执')).first
            episode.wait_for()
            before=p.evaluate("qa.stages.length")
            episode.locator('.reel-action').click()
            save(key,first=i==1)
            if i==1:p.keyboard.press('f')
            if p.evaluate("i=>qa.stages.slice(i).some(([replay])=>replay)",before):
                print('Browser used realtime capture fallback.',flush=True)
            else:
                print('Isolated timeline used, no change to the stage.',flush=True)
            assert p.evaluate("qa.S.d.combat?.round") in (2,3)
            emit(p,'play',dict(tab='battle'));wait('battle')
            click('退出演练交锋')
            p.wait_for_function('!qa.S.d.combat')
        assert not errors,errors
        print('Passed: native photo, mute, playback, local recording, role isolation.',flush=True)
    except Exception as exc:
        print('FAIL',str(exc)[:320],errors[:8],flush=True)
        with suppress(Exception):
            print('inspection',p.evaluate("()=>[window.recordTrace,document.activeElement?.tagName,document.querySelector('.reel-stop').hidden,document.querySelector('.reel-stop').textContent, document.querySelector('#scene').dataset.fps,window.qa?.stages?.slice(-4),document.querySelector('.reel-content video')?.error?.message]"))
            shot(p,out,'failed-reel',0)
        raise
    finally:
        p.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--all',action='store_true')
    ap.add_argument('--cpu',action='store_true')
    ap.add_argument('--size',default='1280x720')
    opt=ap.parse_args()
    opt.out.mkdir(parents=True,exist_ok=True)
    with app(ROOT/'src') as (origin,log),sync_playwright() as pw:
        b=browser(pw,not opt.cpu)
        try:rehearse(b,origin,opt.out,opt.all,*map(int,opt.size.split('x')))
        finally:b.close()
        assert not [v for v in log if v[0]=='POST' or v[1].startswith('/manual/')]
