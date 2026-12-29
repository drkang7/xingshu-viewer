"""Battle log acceptance. Uses a throwaway browser and invented encounters only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from scene_ui import browser, app, open_page, dismiss_style
import os

FIXTURE="""async () => {
  const {S,emit} = await import('/static/core.js')
  const {events} = await import('/static/data.js')
  const area='spirit_market'
  const id='sample_fighter', beast='sample_wolf'
  const foe={id:beast,zone_id:area,type:'beast',name:'山狼'}
  const me={id,name:'试招人',zone_id:area,realm:'试演',stamina:18,power:22}
  window.goBattle=({key,round=1,done=true,escape,stamp,rich=false,live=true,aid,miss})=>{
    const a={id,dice:[true,false,true],successes:2,mode:escape==null?'hunt':'move',ward:.8,
      ...(escape==null?{hits:[{blocked:false,target:beast,impact:.52}]}:{escape,chance:.53,out:escape,zone_id:escape?'central_plaza':''})}
    const wolf={id:beast,beast:true,mode:'pounce',hits:[{blocked:true,target:id,impact:.2}],ward:.4,dice:[true,false]}
    if(done&&escape==null)Object.assign(wolf,{out:true,defeated_by:id})
    const guard={id:'helper',name:'同门',mode:'guard',targets:[id],ward:.9}
    const actions=aid==='only'?[guard,{id,mode:'defend'}]:aid?[guard,wolf,a]:[a,wolf]
    if(miss)a.hits=[{target:beast,hit:false,impact:0}]
    const r={id:key,round,range:'far',actions,finished:done,at:stamp}
    const e={kind:'combat_round',visibility:'private',actor_id:'system',target_id:id,ref:{round_report:r},id:key+round,zone_id:area,at:'12:01:02'}
    if(rich){e.id='receipt'+e.id;e.source='action';e.actor_id=id;e.result={round_report:r,won:true,loot_stones:7,
      drops:[{gained_qty:2,display_name:'<img src=x onerror=window.bad=1>'}],irrelevant:'private marker'}}
    events([e],live)
  }
  window.updateRole=(actor,epoch,demo=false)=>{
    emit('reset')
    localStorage.setItem('xingshu.style.v1.'+actor,JSON.stringify({self:'maple'}))
    S.epoch=epoch;S.demo=demo;S.guest=false;S.playing=false;S.live=true;S.initial=true
    document.body.classList.remove('visitor')
    S.away=''; S.zone=area; S.me={...me,id:actor}
    S.events=[]
    S.d={me:S.me,here:{people:[],pools:[foe],places:[]},zone:S.world.zones[area],manuals:[],bag:[]}
    S.world.zones.central_plaza={id:'central_plaza',name:'广场'}
    emit('ready')
    emit('me',{previous:{}})
  }
  updateRole(id,'qa')
}"""

def check_reading(p):
    # A guard can appear first and target us. Neither implies hostility.
    p.keyboard.press('Escape')
    p.evaluate("goBattle({key:'support',stamp:1723800700,aid:'only',done:false})")
    assert '同门' not in p.locator('#clash-ticket').inner_text()
    p.keyboard.press('w')
    assert '同门' in p.locator('.clash-actor').first.inner_text()
    assert '同门' not in p.locator('.clash-top').inner_text()
    p.keyboard.press('Escape')
    p.evaluate("""()=>{for(let i=1;i<=5;i++)goBattle({
      key:'party',round:i,stamp:1723800800+i,aid:true,done:false,miss:true,live:i===5
    })}""")
    ticket=p.locator('.clash-steps').text_content()
    assert '未中' in ticket and '山狼' in ticket and '同门' not in ticket,ticket
    p.keyboard.press('w')
    top=p.locator('.clash-top').inner_text()
    assert '山狼' in top and '同门' not in top,top
    # A repeat may arrive from a different source with a reordered roster.
    p.evaluate("goBattle({key:'party',round:5,stamp:1723800805,aid:true,done:false,miss:true})")
    assert not p.locator('.clash-new').is_visible()
    # Late settlement adds rows above the current paragraph.
    content=p.locator('.clash-content')
    content.evaluate('e=>e.scrollTop=e.scrollHeight')
    turn=p.locator('.clash-round').nth(4)
    y=turn.bounding_box()['y']
    p.evaluate("goBattle({key:'party',round:6,stamp:1723800806,aid:true,rich:true})")
    assert abs(turn.bounding_box()['y']-y)<2
    assert p.locator('.clash-new').is_visible()
    p.locator('.clash-new').click()
    assert content.evaluate('e=>e.scrollTop')==0
    assert '灵石 +7' in p.locator('.clash-prizes').inner_text()
    # Newer rounds must be discoverable while looking at a previous battle.
    p.evaluate("goBattle({key:'next',stamp:1723800900,done:false})")
    p.locator('.clash-new').click()
    p.get_by_role('button',name='上一战',exact=True).click()
    p.evaluate("goBattle({key:'next',round:2,stamp:1723800902})")
    assert p.locator('.clash-new').is_visible()
    assert p.locator('.clash-round').count()==6
    p.locator('.clash-new').click()
    assert p.locator('.clash-round').count()==2
    p.locator('.clash-select').select_option(index=1)
    turn=p.locator('.clash-round').nth(2)
    turn.evaluate('e=>e.scrollIntoView({block:"start"})')
    y=turn.bounding_box()['y']
    turn.get_by_role('button').click()
    p.wait_for_selector('.memory-film[open] .memory-progress:enabled')
    # Measure before the next browser paint can mask stale dialog focus.
    p.evaluate("""()=>{
      const film=document.querySelector('.memory-film')
      film.addEventListener('cancel',()=>{
        window.focusReleased=!film.open&&!film.contains(document.activeElement)
      },{once:true})
    }""")
    p.keyboard.press('Escape')
    p.wait_for_selector('.memory-film',state='hidden')
    p.keyboard.press('w')
    assert p.evaluate('window.focusReleased'), 'closed replay retained focus'
    assert p.locator('#battle-book').is_visible(), 'W after Escape did not reopen the book'
    assert p.locator('.clash-select').input_value()=='1'
    assert p.locator('.clash-round').count()==6
    assert abs(turn.bounding_box()['y']-y)<2
    # A live player with a pending choice cannot replay yet. Keep the book.
    p.evaluate("""async()=>{const {S}=await import('/static/core.js')
      S.playing=true;S.d.combat={id:'pending',round:2,submitted:false}}""")
    p.locator('.clash-slow').click()
    assert p.locator('#battle-book').is_visible() and not p.locator('.memory-film[open]').count()
    p.locator('.clash-select').focus()
    p.keyboard.press('w')
    assert not p.locator('#battle-book').is_visible()

def run(b,origin,w,h,out):
    p,errors=open_page(b,origin,w,h)
    def snap(label):
        if out:p.screenshot(path=str(out/f'book-{w}-{label}.jpg'),quality=89)
    def ready():
        p.wait_for_selector('#actor-entry')
        p.wait_for_selector('#intro',state='hidden')
        dismiss_style(p)
        p.evaluate(FIXTURE)
        dismiss_style(p)
    try:
        ready()
        p.evaluate("goBattle({key:'a',stamp:1723800000})")
        p.wait_for_selector('#scene[data-theatre=battle]',state='attached')
        assert p.locator('#clash-ticket.has-news').count()==1
        p.wait_for_timeout(400)
        assert '猎妖获胜' in p.locator('#clash-ticket').inner_text()
        assert p.locator('.clash-steps span').count()==2
        snap('attack')
        p.wait_for_selector('#interlude.t-held',state='attached',timeout=18000)
        p.wait_for_timeout(1250)
        assert '猎妖获胜' in p.locator('#interlude').inner_text()
        assert not p.locator('#scene').get_attribute('data-theatre')
        snap('settled')
        p.keyboard.press('w')
        p.wait_for_selector('#battle-book')
        assert '未收到战利品明细' in p.locator('.clash-core').inner_text()
        p.evaluate("goBattle({key:'a',stamp:1723800000,rich:true})")
        assert p.locator('.clash-select option').count()==1
        assert '灵石 +7' in p.locator('.clash-core').inner_text()
        assert p.locator('.clash-prizes img').count()==0
        assert not p.evaluate("window.bad||JSON.stringify(localStorage).includes('private marker')")
        p.evaluate("goBattle({key:'b',round:1,stamp:1723800600,done:false,escape:false})")
        p.evaluate("goBattle({key:'b',round:2,stamp:1723800660,escape:true})")
        assert p.locator('.clash-new').is_visible()
        assert '猎妖获胜' in p.locator('.clash-core').inner_text()
        p.locator('.clash-new').click()
        assert p.locator('.clash-round').count()==2
        for label in ['突围受阻','突围成功','广场','80%']:
            assert label in p.locator('.clash-core').inner_text(),label
        snap('book')
        assert p.evaluate("""()=>['#battle-book','.clash-content'].every(s=>{
          const el=document.querySelector(s),r=el.getBoundingClientRect()
          return r.x>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && el.scrollWidth<=el.clientWidth+1
        })""")
        p.keyboard.press('Escape')
        assert not p.locator('#battle-book').is_visible()
        p.evaluate("updateRole('sample_peer','qa')")
        assert not p.locator('#clash-ticket').is_visible()
        p.evaluate("updateRole('sample_fighter','other')")
        assert not p.locator('#clash-ticket').is_visible()
        p.evaluate("updateRole('sample_fighter','qa',true)")
        assert not p.locator('#clash-ticket').is_visible()
        if w==1360:
            p.reload(wait_until='domcontentloaded')
            ready()
        else:
            p.evaluate("updateRole('sample_fighter','qa')")
        p.locator('#clash-ticket').click()
        assert p.locator('.clash-select option').count()==2
        p.get_by_role('button',name='上一战',exact=True).click()
        assert '灵石 +7' in p.locator('.clash-core').inner_text()
        check_reading(p)
        assert not errors,errors[:3]
        print('PASS',w,h,'live, settlement, variants, scope, retention, allies, scroll, replay',flush=True)
    finally:
        if errors:print(w,errors[:4],flush=True)
        p.close()

if __name__=='__main__':
    out=Path(os.environ['THEATRE_SHOTS']) if 'THEATRE_SHOTS' in os.environ else None
    if out:out.mkdir(exist_ok=True,parents=True)
    with app(Path(__file__).resolve().parents[1]/'src') as (origin,seen), sync_playwright() as pw:
        b=browser(pw,True)
        try:
            for size in [(1360,800),(390,844),(844,390),(320,680)]:
                run(b,origin,*size,out)
            assert not any(method!='GET' for method,_ in seen)
        finally:b.close()
