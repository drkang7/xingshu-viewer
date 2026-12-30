"""Offline browser test for isolated scrubbing, interruption and the equipment shelf."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from scene_ui import ROOT,app,browser,open_page,dismiss_style,shot,emit

def check(b,origin,w,h,out):
    p,errors=open_page(b,origin,w,h)
    p.set_default_timeout(26000)
    try:
        p.locator('#intro').wait_for(state='hidden')
        dismiss_style(p)
        p.locator('#actor-entry').click()
        p.get_by_text('试试离线演练',exact=True).click()
        p.locator('.passportRole .passportBtn').first.click()
        p.wait_for_function("document.body.classList.contains('practising')")
        p.wait_for_timeout(750)
        dismiss_style(p)
        p.evaluate("""async()=>{
          window.qa=await import('/static/core.js')
          const {S}=qa
          window.accents=[]
          qa.on('foley',cue=>{if(typeof cue==='string')accents.push(cue)})
          window.before=[S.me.id,S.zone,S.away,S.d.bag?.length]
          const {events}=await import('/static/data.js')
          events(['make','train','move','make','move','train','make'].map((path,i)=>({
            id:'history-'+i,kind:path,actor_id:S.me.id,zone_id:S.zone,path,
            source:'practice',summary:'回放复核 <button id="intruder">文字</button>',
            at:new Date(Date.now()-(9-i)*15000).toISOString(),body:{mode:path==='make'?'brew':'study'}
          })))
        }""")
        if w>900:
            p.keyboard.press('v')
            p.wait_for_function("document.getElementById('audio').getAttribute('aria-pressed')==='true'")
            # Real incoming mail and opening a message must not sound alike.
            p.evaluate("""()=>{accents.length=0;qa.emit('openChat');qa.emit('openChat');
              qa.emit('mail',{ch:'room'});qa.emit('closeAll');qa.emit('toggleMap');qa.emit('toggleMap')}""")
            assert p.evaluate("accents") == ['open','close','open','map','close'],p.evaluate("accents")
        emit(p,'panel',dict(key='events',query='回放复核'))
        p.locator('#shelf .memory-tools button').first.click()
        dialog=p.locator('.memory-film[open]')
        wait=p.locator('.memory-film[open] input:enabled')
        wait.wait_for()
        p.locator('.memory-scene').click()
        assert p.evaluate("qa.S.reviewing")
        assert not p.locator('#intruder').count()
        p.locator('.memory-progress').evaluate("el=>{el.value=el.max*.48;el.dispatchEvent(new Event('input'))}")
        value=int(p.locator('.memory-progress').input_value())
        p.keyboard.press('ArrowRight')
        assert 30<=int(p.locator('.memory-progress').input_value())-value<=36
        p.keyboard.press('ArrowLeft')
        assert abs(int(p.locator('.memory-progress').input_value())-value)<=1
        sound=p.locator('.memory-audio')
        assert sound.is_visible() and sound.get_attribute('aria-keyshortcuts')=='V'
        initial=sound.get_attribute('aria-pressed')
        def changed(state):
            p.wait_for_function("""state=>['.memory-audio','#audio'].every(k=>
              document.querySelector(k).getAttribute('aria-pressed')===state)""",arg=state)
        p.keyboard.press('v')
        changed('false' if initial=='true' else 'true')
        assert abs(int(p.locator('.memory-progress').input_value())-value)<=1
        sound.click()
        changed(initial)
        p.get_by_role('button',name='暂停或播放',exact=True).click()
        p.evaluate("dispatchEvent(new Event('blur'))")
        paused=p.locator('.memory-progress').input_value()
        p.wait_for_timeout(220)
        assert p.locator('.memory-progress').input_value()==paused
        assert p.get_by_role('button',name='暂停或播放',exact=True).inner_text()=='播放'
        shot(p,out,str(w)+'-film',150)
        assert p.locator('.memory-caption b').inner_text().find('/ 6')>=0
        p.get_by_role('button',name='下一幕',exact=True).click()
        wait.wait_for()
        assert '2 / 6' in p.locator('.memory-caption b').inner_text()
        p.get_by_role('button',name='播放速度',exact=True).click()
        p.keyboard.press('Escape')
        dialog.wait_for(state='hidden')
        assert p.evaluate("""()=>{const {S}=qa;return !S.reviewing&&JSON.stringify(before)===JSON.stringify([S.me.id,S.zone,S.away,S.d.bag?.length])}""")
        p.locator('.memory-jump').first.click()
        wait.wait_for()
        p.evaluate("""()=>{const {S,emit}=qa;S.demo=false;emit('event',{kind:'ambush',target_id:S.me.id,id:'offline-alarm',zone_id:S.zone,actor_id:'beast'});S.demo=true}""")
        dialog.wait_for(state='hidden')
        assert not p.evaluate("qa.S.reviewing")
        assert not errors,errors
        # A secondary target and an interceptor can be absent from the
        # envelope. All three bodies are visible, only two are personal.
        p.evaluate("""async()=>{
          const {S,emit}=qa
          const {events}=await import('/static/data.js')
          const encounter=(id,hit)=>({id:'team-'+id,kind:'combat_round',
            actor_id:'archer',target_id:'friend',zone_id:S.zone,summary:'联手回看 '+id,
            at:new Date().toISOString(),ref:{round_report:{round:3,combat_id:'shared-'+id,
              actions:[{id:'archer',mode:'attack',hits:[{target:'friend',impact:.14},hit]}]}}})
          events([encounter('流矢',{target:S.me.id,impact:.2}),
            encounter('援护',{target:'friend',intercepted:{[S.me.id]:.15}}),
            encounter('旁观',{target:'other',impact:.3})])
          emit('panel',{key:'events',query:'联手回看'})
        }""")
        rows=p.locator('#shelf .timeline .scene-take')
        assert rows.count()==3,rows.count()
        personal=p.locator('#shelf .memory-tools button').first
        assert personal.is_visible()
        personal.click()
        wait.wait_for()
        assert '1 / 2' in p.locator('.memory-caption b').inner_text()
        p.keyboard.press('Escape')
        dialog.wait_for(state='hidden')
        p.locator('#shelf .toolbar select').first.select_option('me')
        assert rows.count()==2,rows.all_inner_texts()
        assert all(word in ' '.join(rows.all_inner_texts()) for word in ['流矢','援护'])
        assert '旁观' not in ' '.join(rows.all_inner_texts())
        # A fresh receipt during reading must not throw away the user's
        # position, search selection, original action button or open tray.
        p.evaluate('''async()=>{
          const {S,emit}=qa
          const {events}=await import('/static/data.js')
          window.insertRow=(index,when)=>events([{
            id:'pin-test-'+index,kind:'train',actor_id:S.me.id,zone_id:S.zone,
            source:'practice',summary:'记行 · '+index,at:new Date(Date.now()+when).toISOString()
          }])
          for(let i=0;i<32;++i)insertRow(i,-(i+1)*30000)
          emit('panel',{key:'events',query:'记行'})
        }''')
        p.wait_for_timeout(420)
        panel=p.locator('#shelf .panelBody')
        assert panel.evaluate('''el=>{
          const head=el.querySelector('.scene-take')
          return el.scrollWidth<=el.clientWidth+1&&!!head&&head.getBoundingClientRect().top<el.getBoundingClientRect().bottom-48
        }''')
        p.locator('#shelf .journal-tools').click()
        p.evaluate('''()=>{
          const panel=document.querySelector('#shelf .panelBody')
          const field=panel.querySelector('input')
          field.focus({preventScroll:true})
          field.setSelectionRange(1,2)
          const node=panel.querySelectorAll('.scene-take')[7]
          panel.scrollTop+=node.getBoundingClientRect().top-panel.getBoundingClientRect().top+11
          window.pinned={node,field,y:node.getBoundingClientRect().top}
          insertRow('new',20000)
          insertRow('old',-1800000)
        }''')
        button=p.locator('#shelf .journal-new')
        button.wait_for()
        assert '1 条' in button.inner_text()
        assert p.evaluate('''()=>{
          const {node,field,y}=pinned
          return node.isConnected&&Math.abs(node.getBoundingClientRect().top-y)<2&&
            document.activeElement===field&&field.selectionStart===1&&field.selectionEnd===2&&
            !document.querySelector('#journal-desk').hidden
        }''')
        button.click()
        assert button.is_hidden() and panel.evaluate('el=>el.scrollTop===0')
        assert '记行 · new' in rows.first.inner_text()
        print('Reading anchor, one fresh and one delayed receipt, search selection, journal tray OK',w,flush=True)
        assert not errors,errors
        print('personal timeline + two-shot reel include defender and second target OK',w,flush=True)
        print('scrub, step, synchronized mute, blur, six scenes, identity, markup, threat interrupt OK',w,flush=True)
    except Exception:
        print('page errors',errors[:4])
        if out:shot(p,out,'failed-scrub-'+str(w))
        raise
    finally:p.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    with app(ROOT/'src') as (origin,ops),sync_playwright() as pw:
        b=browser(pw)
        try:
            for w,h in [(1280,760),(390,844),(844,390)]:check(b,origin,w,h,args.out)
        finally:b.close()
        assert not any(v[0]=='POST' or v[1].startswith('/manual/') for v in ops)
