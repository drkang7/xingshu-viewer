"""Test seven scenes and the workshop, without login, startup or game I/O. Optional THEATRE_SHOTS."""
import os
from urllib.parse import urlsplit
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
from theatre_ui import STATIC,virtual,snap

titles=['双剑问道','白虎截道','送火收丹','开炉锻器','丹凤朝阳','引雷破境','一莲相赠']
def crafts(page,w,wait,glass,audio):
    titles='引弓试射 枪剑相逢 凿取灵矿 察材参悟 水法提纯 旧剑修补 退火开匣 剑上落纹 药圃改种 连接阵路 断开阵路 收回阵眼 存入真元 取出真元 开卷研读 夜观星河'.split()
    page.evaluate("rig.emit('roles',{tab:'demo'})")
    page.get_by_role('button',name='百艺演练',exact=True).click()
    wait.wait_for()
    start=len(audio)
    assert page.locator('.film-jump option').count()==len(titles)+1
    steps=range(len(titles)) if w!=844 else [0,1,7,11,15]
    populated=0
    for i in steps:
        if i:page.get_by_label('选择观摩场景').select_option(index=i+1)
        wait.wait_for()
        assert titles[i] in glass.locator('.memory-caption b').inner_text()
        assert '离线示例' in glass.inner_text() and 'OFFSTAGE' not in glass.inner_text()
        glass.locator('.film-key').first.evaluate("x=>x.click()")
        v=wait.input_value()
        assert int(v)>100
        if w!=844:snap(page,'skill-'+str(w)+'-'+str(i))
        camera=glass.locator('.film-camera')
        if camera.is_visible():
            camera.click()
            assert wait.input_value()==v
            populated+=1
            if w!=844:snap(page,'skill-'+str(w)+'-'+str(i)+'-eye')
            camera.click()
        assert page.evaluate('rig.own()===rig.prev && !rig.events.length')
    assert populated==len(steps),(w,populated,len(steps))
    assert len(audio)==start
    page.keyboard.press('Escape')
    glass.wait_for(state='hidden')
    assert page.evaluate('!rig.S.reviewing && rig.own()===rig.prev && !rig.events.length')
    print('ATELIER',w,len(steps),'wide / first, view switch, isolation OK',flush=True)

def check(browser,w,h):
    page=browser.new_page(viewport=dict(width=w,height=h),service_workers='block',has_touch=w<900)
    page.set_default_timeout(14500)
    errors=[];seen=[];audio=[]
    def route(r):
        u=urlsplit(r.request.url)
        if not(u.hostname=='stage.invalid' and r.request.method=='GET' and (u.path=='/' or u.path.startswith('/static/'))):
            errors.append('unexpected I/O');return r.abort()
        if re.fullmatch(r'/static/audio/[A-Za-z0-9_-]+\.mp3',u.path):
            f=STATIC/u.path[8:]
            if not f.is_file():
                errors.append('missing '+f.name);return r.abort()
            audio.append(f.name)
            return r.fulfill(path=f,content_type='audio/mpeg')
        if u.path.endswith('.webp'):seen.append(u.path)
        return virtual(r)
    page.route('**/*',route)
    page.on('pageerror',lambda e:errors.append(str(e)[:180]))
    page.on('response',lambda r:errors.append([r.status,urlsplit(r.url).path]) if r.status>=400 else None)
    try:
        page.goto('https://stage.invalid/')
        page.evaluate("""async()=>{
          await import('/static/review.js')
          const {S,emit,on}=await import('/static/core.js')
          await import('/static/roles.js')
          const {pilot}=await import('/static/pilot.js')
          const {sevenScenes}=await import('/static/showcase.js')
          Object.assign(S,{guest:false,playing:true,initial:true,zone:'other',phase:'day',d:{bag:[]},
            me:{id:'qa_viewer',name:'OFFSTAGE'},world:{actors:[],zones:{other:{name:'OFFSTAGE'}}},
            events:[{id:9,kind:'qa'}],first:true})
          window.rig={S,emit,voices:[],events:[],own:()=>JSON.stringify([
            S.me,S.d,S.zone,S.phase,S.events,S.first,S.playing,S.guest,S.world,S.demo,pilot.current()?.id,
            pilot.roles().map(r=>[r.id,r.look]),localStorage,sessionStorage])}
          const orig=AudioBufferSourceNode.prototype.start
          AudioBufferSourceNode.prototype.start=function(...args){
            const ms=Number(document.querySelector('.memory-progress').max)
            if(this.context instanceof AudioContext && this.buffer?.numberOfChannels===2 && this.buffer.length===ms*48){
              let peak=0
              for(const n of this.buffer.getChannelData(0))peak=Math.max(peak,Math.abs(n))
              rig.voices.push(peak)
            }
            return orig.apply(this,args)
          }
          const used=sevenScenes().map(e=>e.id)
          if(used.join(' ')!=='clash guard brew hammer fireDuel rise gift')throw Error('order')
          for(const t of ['event','receipt','pilot','changeView','manualRefresh','stageStart','history'])on(t,()=>rig.events.push(t))
          emit('roles',{tab:'demo'})
          rig.prev=rig.own()
        }""")
        page.get_by_role('button',name='观摩七幕',exact=True).click()
        wait=page.locator('.memory-film[open] input:enabled')
        glass=page.locator('.memory-film[open]')
        wait.wait_for()
        def btn(name):return page.get_by_role('button',name=name,exact=True)
        def seek(v):
            wait.evaluate('(x,v)=>{x.value=String(v);x.dispatchEvent(new Event("input"))}',v)
        def jump(n):
            page.get_by_label('选择观摩场景').select_option(index=n+1)
            wait.wait_for()
        seek(1217)
        assert not audio and page.locator('.memory-audio').get_attribute('aria-pressed')=='false'
        assert '离线示例' in glass.inner_text() and 'OFFSTAGE' not in glass.inner_text()
        assert page.evaluate("rig.own()===rig.prev")
        btn('下一帧').click();assert 32<=int(wait.input_value())-1217<=35
        btn('上一帧').click();assert abs(int(wait.input_value())-1217)<2
        snap(page,'showcase-'+str(w)+'-opening')
        if w>900:
            page.locator('.memory-audio').click()
            page.wait_for_function("document.querySelector('.memory-audio').getAttribute('aria-pressed')==='true'")
            page.wait_for_timeout(500)
            assert audio and abs(int(wait.input_value())-1217)<2
            btn('暂停或播放').click()
            page.wait_for_function("rig.voices.some(v=>v>.001)")
            btn('暂停或播放').click()
            page.keyboard.press('v')
            page.wait_for_function("document.querySelector('.memory-audio').getAttribute('aria-pressed')==='false'")
        def brightness():
            return page.evaluate('''()=>{
              const el=document.querySelector('.memory-scene'),tile=document.createElement('canvas')
              tile.width=30;tile.height=18
              const c=tile.getContext('2d')
              c.drawImage(el,0,0,30,18)
              const d=c.getImageData(0,0,30,18).data
              let total=0
              for(let i=0;i<d.length;i+=4)total+=.213*d[i]+.715*d[i+1]+.072*d[i+2]
              return Math.round(total/540)
            }''')
        edges=[]
        for i,(title,ms) in enumerate(zip(titles,[1217,1258,3032,2142,1165,2318,1615])):
            if i:jump(i)
            # A change of shot must not fade the entire screen to black.
            seek(0);first=brightness()
            if not i:snap(page,'entry-'+str(w))
            seek(int(wait.get_attribute('max')));last=brightness()
            if not i:snap(page,'exit-'+str(w))
            seek(ms)
            level=brightness()
            edges.append((first,level,last))
            assert min(first,last)>max(25,level*.35),edges
            assert title in page.locator('.memory-caption b').inner_text()
            assert page.evaluate("""()=>{
              const c=document.querySelector('.memory-scene'),g=c.getContext('2d')
              const colors=new Set()
              for(let x=10;x<c.width;x+=57)for(let y=10;y<c.height;y+=55)colors.add(g.getImageData(x,y,1,1).data.join(','))
              return colors.size>100 && rig.own()===rig.prev && !rig.events.length
            }""")
            if i in (1,4,6):snap(page,'showcase-'+str(w)+'-'+str(i))
        print('frame luma',w,edges,flush=True)
        assert '三回合' in page.locator('.memory-caption p').text_content()
        btn('上一幕').click();wait.wait_for()
        wait.evaluate('x=>{x.value=String(Number(x.max)-170);x.dispatchEvent(new Event("input"))}')
        btn('暂停或播放').click()
        page.wait_for_function("document.querySelector('.memory-caption b').textContent.includes('7 / 7')")
        wait.wait_for()
        page.evaluate('dispatchEvent(new Event("blur"))')
        value=wait.input_value();page.wait_for_timeout(180);assert value==wait.input_value()
        btn('退出复看').click();glass.wait_for(state='hidden')
        assert page.evaluate('!rig.S.reviewing && rig.own()===rig.prev && !rig.events.length')
        crafts(page,w,wait,glass,audio)
        page.evaluate("rig.S.d.combat={round:1,submitted:false};rig.emit('showcase')")
        assert not glass.count()
        page.evaluate("delete rig.S.d.combat;rig.S.d.beast_ambush={combat:{round:1}};rig.emit('showcase')")
        assert not glass.count()
        page.evaluate("delete rig.S.d.beast_ambush;rig.emit('showcase');rig.emit('eventDetail',{kind:'move',actor_id:rig.S.me.id,result:{beast_ambush:{combat:{round:1}}}})")
        assert not glass.count()
        page.evaluate("delete rig.S.d.combat;rig.emit('showcase')")
        wait.wait_for()
        page.evaluate("rig.emit('event',{kind:'pk_robbery',target_id:rig.S.me.id})")
        glass.wait_for(state='hidden')
        page.evaluate("rig.emit('showcase');rig.S.d.combat={round:1};rig.emit('me',{previous:{}})")
        assert not glass.count() and page.evaluate('!rig.S.reviewing')
        assert not errors,errors
        print('SHOWCASE',w,h,'all seven, silence and step, isolation, battle interrupt OK',len(seen),'art requests',flush=True)
    except Exception:
        print('errors',errors[:8]);snap(page,'showcase-'+str(w)+'-error');raise
    finally:page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        exe=Path(os.environ.get('CHROME_BIN','C:/Program Files/Google/Chrome/Application/chrome.exe'))
        b=p.chromium.launch(headless=True,executable_path=str(exe) if exe.is_file() else None,
          args=['--no-first-run','--disable-background-networking','--disable-gpu','--mute-audio'])
        try:
            for w,h in [(1360,800),(390,844),(844,390)]:check(b,w,h)
        finally:b.close()
