"""Headless, off-network stage checks. The only origin is intercepted by Playwright.
Usage: python tests/theatre_ui.py [poses|beasts|wardrobe|stage|capture|hud|perf|all] [W] [H].
Set THEATRE_SHOTS for optional JPG output. No profile, world or credentials.
"""
import os,base64,re,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

STATIC=Path(__file__).resolve().parents[1]/'src/static'
OVERLAY=Path(os.environ.get('THEATRE_ART',STATIC)).resolve()
def source(name):
    if not re.fullmatch(r'(?:art/(?:[\w-]+/)*)?[\w.-]+',name) or '..' in name:
        return
    if name in ['theatreWardrobe.js','turns.js'] or name.startswith('art/'):
        overlay=OVERLAY/name
        if overlay.is_file():
            return overlay
    return STATIC/name
def virtual(route):
    u=urlsplit(route.request.url)
    if u.hostname!='stage.invalid' or route.request.method!='GET':
        raise AssertionError('unwanted I/O')
    if u.path=='/':
        doc=(STATIC/'index.html').read_text(encoding='utf-8')
        doc=re.sub('<script.*?</script>', '',doc)
        return route.fulfill(body=doc,content_type='text/html;charset=utf-8')
    if u.path.startswith('/static/'):
        n=u.path[8:]
        f=source(n)
        if f and f.is_file():
            if n in ('scene.js','theatre.js','theatreStage.js','theatreDancer.js','effects.js'):
                code=f.read_text(encoding='utf-8')
                code=code.replace('requestAnimationFrame(frame)','window.__scheduleStage(frame)')
                code=code.replace('performance.now()','(window.__stageNow??performance.now())')
                code=code.replace('if(capture.listeners.size)capture.draw(', 'window.__positions=Object.fromEntries(pos);if(capture.listeners.size)capture.draw(')
                code=code.replace('this.frame=f\n','this.frame=f;window.__beat=f\n')
                code=code.replace('this.queue.present(now)', '(window.__continuous?this.queue.present(now):this.queue.step(now))')
                code=code.replace('if(capture.listeners.size)capture.draw(', 'window.__probe=pos.get(S.me.id);if(capture.listeners.size)capture.draw(')
                if 'perf' in sys.argv:
                    code=code.replace("if(layer.width&&layer.height)c.drawImage(layer,0,0,w,h)",
                                      "if(layer.width&&layer.height){c.drawImage(layer,0,0,w,h);window.__mark?.(layer.id)}")
                    marks={
                      'scene.js':{'profileFrame(now)\n  const dt':'frame','director.update(now':'setup','const backdrop=painting()':'cue',
                       'under.clearRect(0,0,W,H)':'backdrop','climate(under':'clear','rig.begin(t':'weather','const settled=':'cast',
                       'climate(over':'bond','director.draw(over':'particles','if(capture.listeners.size)capture.draw(':'stage',
                       'if(now-lastHtml>':'captured','lastHtml=now':'labels'},
                      'theatre.js':{'if(!f.inWorld)vignette(c,w,H':'start','const ground=battle':'rim','for(const p of f.cast){':'ground',
                       'for(const p of f.cast)fighter':'pets','f.handLayer?.()':'actors','else haze(c,a.hand':'','if(!b.rejected)front(c,f)':'hands'},
                      'theatreStage.js':{'const tint=tints':'plate','for(const layer of [sky,souls':'tint','const wings=stage':'copy',
                       'c.drawImage(this.foreground.image,0,0)':'trim','for(const fn of [...this.listeners])':'glass'},
                      'theatreDancer.js':{},'effects.js':{}
                    }
                    for anchor,k in marks[n].items():
                        if k:code=code.replace(anchor,"window.__mark?.('"+k+"');"+anchor)
                    if os.environ.get('THEATRE_SYNC'):
                        if n=='scene.js':
                            code=code.replace("window.__mark?.('cast')","under.getImageData(0,0,1,1);window.__mark?.('cast')")
                            code=code.replace("window.__mark?.('weather')","under.getImageData(0,0,1,1);window.__mark?.('weather')")
                        if n=='theatre.js':
                            for label in ['rim','ground','actors','hands']:
                                anchor="window.__mark?.('"+label+"')"
                                code=code.replace(anchor,'c.getImageData(0,0,1,1);'+anchor)
                        if n=='theatreDancer.js':
                            before,draw=code.split('export function drawDancer(c,actor){')
                            for anchor,k in [('appendage(c,s,p)','hair'),('robe(c,s,p,false)','feet'),
                                             ('torso(c,s,p)','farArm'),('skirt(c,s,p)','chest'),
                                             ('robe(c,s,p,true)','skirt'),('face(c,s,p)','arm'),('if(kind)tool(c,p,s,kind)','face')]:
                                draw=draw.replace(anchor,"c.getImageData(0,0,1,1);window.__mark?.('"+k+"');"+anchor)
                            code=before+'export function drawDancer(c,actor){'+draw
                return route.fulfill(body=code,content_type='text/javascript;charset=utf-8')
            if n=='core.js' and STATIC!=OVERLAY:
                extra="""import {turnInfo,turnTexture} from './turns.js'\n"""
                code=f.read_text(encoding='utf-8')
                code=code.replace('if(!known.has(k))return null','if(!known.has(k)&&!turnInfo(k))return null')
                code=code.replace('if(known.has(k))n.src=src(k)','if(turnInfo(k))n.src=turnTexture(k);else if(known.has(k))n.src=src(k)')
                return route.fulfill(body=extra+code,content_type='text/javascript;charset=utf-8')
            return route.fulfill(path=f,content_type={'js':'text/javascript;charset=utf-8','css':'text/css;charset=utf-8'}.get(n.rsplit('.',1)[-1]))
    return route.fulfill(status=404,body='')

def snap(p,name):
    folder=os.environ.get('THEATRE_SHOTS')
    if not folder:
        return
    raw=p.screenshot(type='jpeg',quality=85,timeout=14000)
    if folder=='stdout':
        print('SHOT '+name+' '+base64.b64encode(raw).decode('ascii'))
    else:
        d=Path(folder)
        d.mkdir(exist_ok=True,parents=True)
        (d/(name+'.jpg')).write_bytes(raw)

def poses(p):
    p.set_viewport_size({'width':1530,'height':962})
    keys=['maple','pine','people0','people1','adepts2','visitors3','veil','people2']
    if STATIC!=OVERLAY:keys[-2:]=os.environ.get('THEATRE_ROLES','maple,pine').split(',')
    p.evaluate("""async keys=>{
      const {S,artReady}=await import('/static/core.js')
      const {drawDancer,dancerPosition,dressRoom,costumeArt}=await import('/static/theatreDancer.js')
      if(!await dressRoom())throw Error('Missing stage fabrics')
      const {compose}=await import('/static/theatreEvents.js')
      const c=document.createElement('canvas');c.width=1530;c.height=962
      document.body.replaceChildren(c)
      const ctx=c.getContext('2d')
      ctx.fillStyle='#465d6b';ctx.fillRect(0,0,1530,962)
      const imgs=await Promise.all([...keys.flatMap(costumeArt),'things0'].map(artReady))
      if(!imgs.every(Boolean))throw Error('missing actor texture')
      const cases=['fight_hunt','fight_defend','make_brew','make_talisman','fight_spar','take_harvest','fight_hunt','fight_defend']
      for(let i=0;i<keys.length;i++){
        const beat=compose({actor_id:'m',kind:cases[i]},{self:'m'}).beats[0]
        const pos=dancerPosition(keys[i],(i%4)*380+155,Math.floor(i/4)*470+453,381,1,beat,[.52,.5,.59,.36,.55,.52,.49,.34][i],'actor',4)
        drawDancer(ctx,pos)
        ctx.font='16px sans-serif';ctx.fillStyle='white'
        ctx.fillText(keys[i]+' '+pos.p.action,(i%4)*380+6,Math.floor(i/4)*470+30)
      }
    }""",keys)
    snap(p,'actors')
    print('OK original costumes',len(keys))

def wardrobe(p):
    p.set_viewport_size({'width':1710,'height':1450})
    p.evaluate("""async ()=>{
      const {artReady}=await import('/static/core.js')
      const {wardrobe}=await import('/static/theatreWardrobe.js')
      const {drawDancer,dancerPosition,dressRoom}=await import('/static/theatreDancer.js')
      const {companion}=await import('/static/theatrePets.js')
      const {itemCatalog,warmItem}=await import('/static/itemArt.js')
      const keys=Object.keys(wardrobe).slice(0,27)
      const c=document.createElement('canvas');c.width=1710;c.height=1450
      document.body.replaceChildren(c)
      const ctx=c.getContext('2d')
      ctx.fillStyle='#485767';ctx.fillRect(0,0,c.width,c.height)
      const arts=await Promise.all(keys.map(artReady))
      await dressRoom();await warmItem({key:'wolf'})
      for(const [i,key] of keys.entries()){
        const img=arts[i],x=285*(i%6),y=242*Math.floor(i/6),w=202*img.naturalWidth/img.naturalHeight
        ctx.drawImage(img,x+72-w/2,y+21,w,202)
        const b={family:'battle',mode:'defend'}
        drawDancer(ctx,dancerPosition(key,x+205,y+226,197,1,b,.3,'actor',1))
        ctx.font='15px sans-serif';ctx.fillStyle='white';ctx.fillText(key,x+10,y+20)
      }
      for(const it of itemCatalog.filter(e=>e.sheet==='pets')){
        if(!companion(ctx,{kind:'pet',key:it.key,name:it.label},58+it.index*106,1401,90,1,1.3,{alert:.88}))throw Error('missing '+it.key)
      }
    }""")
    snap(p,'wardrobe')
    print('OK wardrobe and familiars')

def beasts(p):
    p.set_viewport_size({'width':1400,'height':1200})
    p.evaluate("""async ()=>{
      const {wildIndex,wildSprite,drawWild,warmWild}=await import('/static/theatreWild.js')
      const {BOOK}=await import('/static/bestiaryData.js')
      const names=BOOK.species.map(a=>a.name).sort((a,b)=>wildIndex(a)-wildIndex(b))
      if(new Set(names.map(wildIndex)).size!==77||names.some(n=>wildIndex(n)<0))throw Error('missing beast')
      if(await warmWild('unassigned')!==null)throw Error('unknown should be null')
      if(!await warmWild(names.at(-1)))throw Error('lazy load failed')
      for(const name of names)wildSprite(name)
      const c=document.createElement('canvas');c.width=1400;c.height=1200
      document.body.replaceChildren(c)
      const ctx=c.getContext('2d')
      ctx.fillStyle='#253449';ctx.fillRect(0,0,c.width,c.height)
      for(let i=0;i<names.length;i++){
        const wait=performance.now(),n=names[i]
        let sheet
        while(!(sheet=wildSprite(n))){
          if(performance.now()-wait>4000)throw Error('atlas unavailable')
          await new Promise(r=>setTimeout(r,25))
        }
        drawWild(ctx,sheet,(i%10)*140+70,Math.floor(i/10)*150+120,120,-1,1.3,{recoil:1,impact:.65})
        ctx.font='13px sans-serif';ctx.fillStyle='white'
        ctx.fillText(n,(i%10)*140+11,Math.floor(i/10)*150+140)
      }
    }""")
    snap(p,'bestiary')
    print('OK 77 / 77')

def stage(p,width,height):
    p.set_viewport_size({'width':width,'height':height})
    p.goto('http://stage.invalid/')
    profiles=os.environ.get('THEATRE_ROLES','maple,pine').split(',')
    p.evaluate("""async roles=>{
      const {S,emit,on,setLook,artReady}=await import('/static/core.js')
      const {dressRoom,costumeArt}=await import('/static/theatreDancer.js')
      const {wildSprite}=await import('/static/theatreWild.js')
      const {warmItem}=await import('/static/itemArt.js')
      const {warmSpells}=await import('/static/theatreLight.js')
      const {compose}=await import('/static/theatreEvents.js')
      const {startScene,scenery,play,perspective}=await import('/static/scene.js')
      const {verbs}=await import('/static/playRules.js')
      const z='spirit_market'
      const me={id:'sample_a',name:'试招人',kind:'player',zone_id:z,realm:'筑基',cult:false}
      const friend={id:'sample_f',name:'云间客',kind:'player',zone_id:z,realm:'筑基',in:'sample_room'}
      const outsider={id:'sample_out',name:'行旅人',kind:'player',zone_id:z,realm:'炼气'}
      const wolf={id:'sample_w',beast:true,name:'啸风白虎',type:'beast',stock:2,max:4}
      const garden={id:'sample_g',name:'药渠',place_id:'sample_room',stock:12,max:15}
      const room={id:'sample_room',zone_id:z,kind:'cave',name:'摘星居'}
      const people=[friend,outsider]
      S.world={zones:{[z]:{id:z,name:'星枢坊市'}},places:[room],actors:people}
      S.d={here:{pools:[wolf,garden],places:[room],people},me,zone:S.world.zones[z],bag:[],manuals:[]}
      S.me=me;S.zone=z;S.initial=true;S.live=true;S.first=false;S.phase='day'
      setLook(roles[0],roles[1],friend.id)
      const intro=document.getElementById('intro')
      intro.hidden=true
      document.getElementById('name').textContent=me.name
      const cb=[]
      let now=11000
      window.__stageNow=now
      const sounds=[],score=[],notices=[]
      on('stageStart',()=>notices.push('take'))
      on('sound',q=>notices.push(q))
      let warm=null
      on('foley',q=>{sounds.push(q.cue);score.push(q)})
      on('foleyWarm',q=>{warm=q})
      window.__scheduleStage=fn=>cb.push(fn)
      startScene()
      await scenery()
      await Promise.all([dressRoom(),warmSpells(),...roles.flatMap(costumeArt).map(artReady),...['things0','tools1','props1','props2','props3','props6','props8','daoSeal','palm','handblade','waveFx3','embersFx0','embersFx1','embersFx2','embersFx3'].map(artReady)])
      wildSprite(wolf.name)
      await Promise.all(['pill_furnace','forge_table','jade_slip','wood_log','spirit_herb','gift','ice_sword','stones'].map(key=>warmItem({key})))
      const frame=(dt=31)=>{now+=dt;window.__stageNow=now;for(const fn of cb.splice(0))fn(now)}
      const self={id:me.id,targets:[wolf.id],mode:'hunt',manuals:['清风剑诀'],dice:[true,false,true],successes:2,ward:.91,hits:[{target:wolf.id,blocked:false,impact:.34}]}
      const pounce={id:wolf.id,mode:'pounce',targets:[me.id],hits:[{target:me.id,blocked:true,impact:0,intercepted:{[friend.id]:.18}}],ward:.67}
      const right={id:friend.id,mode:'spar',weapon:{key:'ice_sword'},targets:[me.id],hits:[{target:me.id,blocked:false,impact:.23}]}
      const left={...self,mode:'spar',weapon:{key:'fire_sword'},targets:[friend.id],hits:[{target:friend.id,blocked:true,impact:0}]}
      const report=(actions,range='near',finished=false)=>({kind:'combat_round',result:{combat:{members:[me,friend,wolf]},round_report:{round:2,range,actions,finished,drill:true}}})
      const sample={
        fight:report([self,pounce]),fire:report([{...self,element:'fire'}],'far'),
        ice:report([{...self,element:'ice'}],'far'),guard:report([pounce]),
        block:report([{...self,mode:'defend',hits:[]}]),dead:report([{...self,body_dead:true}],'near',true),
        duel:report([{...self,mode:'spar',targets:[friend.id],hits:[{target:friend.id,blocked:false,impact:.14}]}]),
        brew:{kind:'make_brew',body:{mode:'brew',mats:{spirit_herb:2},fire:'high'},result:{item:{name:'灵丹'}}},
        hammer:{kind:'make_forge',body:{mode:'forge',mats:{fine_iron:2}},result:{item:{name:'铁剑'}}},
        gather:{kind:'take_harvest',body:{target_id:garden.id},result:{item:{name:'灵草'}}},
        talisman:{kind:'make_talisman'},smoke:{kind:'misfire'},meditate:{kind:'train_meditate'},
        build:{kind:'build_hall'},study:{kind:'train_study'},gift:{kind:'face_give',target_id:friend.id,result:{item:{name:'灵草'}}},
        rise:{kind:'breakthrough'},
        incoming:{kind:'say_dm',actor_id:friend.id,target_id:me.id,ref:{message_id:987}},
        outgoing:{kind:'say_dm',target_id:friend.id,ref:{message_id:988}},
        portal:{kind:'move_portal'},walk:{kind:'move'},defeat:{kind:'soul_death'},
        clash:report([left,right]),returnStrike:report([right,left]),fireDuel:report([{...left,element:'fire'},right],'far'),
        lance:report([{...self,weapon:{key:'spear'}}]),axe:report([{...self,weapon:{key:'axe'}}]),
        pick:{kind:'take_mine',body:{mode:'mine'}},
        sale:{kind:'trade_npc_sell',body:{action:'npc_sell',item_id:'spirit_herb',qty:1},result:{price:3,qty:1}},
        bid:{kind:'contract_bid',body:{action:'bid',stones:12}},copy:{kind:'make_copy',body:{mode:'copy'}},
        stop:{kind:'train_stop'},escort:{kind:'fight_guard',target_id:friend.id,result:{guarding:friend.id},body:{mode:'guard'}},
        denied:{kind:'make_brew',failed:true},look:{kind:'look_probe',target_id:friend.id}}
      window.tick=frame
      window.__movieCase=(key,data={})=>({id:key,source:'action',zone_id:z,actor_id:me.id,...sample[key],...data})
      window.show=(key,time,replay=false)=>{
        emit('reset')
        const e={id:key,source:'action',actor_id:me.id,...sample[key]}
        const beat=compose(e,{self:me.id}).beats[0]
        play(e,replay)
        frame(Math.round(beat.duration*time*(replay?1.24:1)))
        const d=document.getElementById('scene').dataset
        if(!replay&&['letter','move'].includes(beat.family)){
          if(d.theatre||document.querySelector('#interlude.visible'))throw Error('routine took stage '+key)
          return ['in-place',beat.family,0]
        }
        if(!d.theatre)throw Error('No stage for '+key)
        return [d.theatre,d.beat,d.progress]
      }
      window.stutter=()=>{
        // Run this segment on the real live clock. The rest of the harness
        // asks for exact poses, including single-tick seeks past an impact.
        window.__continuous=true
        const previous=S.actionPace
        try{
          for(const pace of ['swift','natural','linger']){
            S.actionPace=pace
            for(const key of ['fight','clash']){
              let reference
              for(const interruption of [0,150,445,940,1800,4200,8800]){
                emit('reset')
                score.length=0
                play(__movieCase(key),false)
                frame(42)
                const d=__beat.duration
                for(let t=42;t<d*.4;t+=22)frame(22)
                if(interruption)frame(interruption)
                let hit=false
                for(let tick=0;tick<64&&__beat.index===0;tick++){
                  if(__beat.u===.5)hit=true
                  frame(36)
                }
                const sequence=score.map(event=>event.cue).join('/')
                reference??=sequence
                if(!hit||sequence!==reference||sequence.split('/').filter(x=>x===(key==='fight'?'hit':'shield')).length!==1)
                  throw Error('missed or repeated contact '+[key,pace,interruption,hit,reference,sequence].join(' '))
              }
            }
          }
        }finally{
          emit('reset')
          S.actionPace=previous
          window.__continuous=false
        }
      }
      window.workshop=async()=>{
        const {occupation}=await import('/static/theatreRest.js')
        const d=S.d,flags=document.getElementById('scene').dataset
        const saved=[notices.length,score.length,S.readAt,S.first]
        const before=()=>{if(flags.beat)throw Error('task created a new event')}
        function check(key){
          frame(145)
          const expected=flags.occupation
          if(expected!==key)throw Error('pose '+expected+' instead of '+key)
          before()
        }
        S.readAt=Date.now()
        me.cult=true;await scenery(false);check('meditate')
        // A rebuilt label should never fly across the entire window from 0,0.
        for(const e of document.querySelectorAll('#sights .marker:not([hidden])')){
          const {x,y}=e.getBoundingClientRect()
          const m=new DOMMatrix(e.style.transform)
          if(Math.max(Math.abs(x-m.e),Math.abs(y-m.f))>1)throw Error('lost label anchor')
        }
        me.cult=false;await scenery(false);check('')
        d.gathering={remaining:25,pool_id:garden.id}
        check('gather')
        S.first=true;check('gather')
        d.gathering={remaining:25,resource:'iron_ore'}
        check('ore')
        d.combat={remaining:15,id:'pending'}
        check('ready')
        S.first=false;d.combat.submitted=true;check('waiting')
        d.combat.interrupted=true;check('ore')
        delete d.combat
        S.readAt-=26000;check('');delete d.gathering
        S.readAt=Date.now();d.dismantling={remaining:55};check('dismantle')
        delete d.dismantling;d.preparing_org={remaining:42};check('prepare')
        delete d.preparing_org;me.trial={remaining:22};check('trial')
        if(occupation(d,me,24)||occupation(d,friend)||occupation(d,{...me,body_dead:true})||
           occupation(d,{...me,spirit_vessel:true}))throw Error('leaked activity')
        delete me.trial;check('')
        S.readAt=saved[2];S.first=saved[3]
        if(notices.length!==saved[0]||score.length!==saved[1])throw Error('task caused a second receipt or sound')
      }
      window.suite=async()=>{
        S.first=true
        show('clash',.512)
        const contact=window.__beat.contact,blade=window.__beat.actor
        if(roles[0]!=='veil'&&(!blade.cameraBlade||Math.hypot(contact.x-blade.tip.x,contact.y-blade.tip.y)>5))throw Error('first-person sword contact')
        show('returnStrike',.516)
        const hit=window.__beat
        if(Math.hypot(hit.actor.tip.x-hit.contact.x,hit.actor.tip.y-hit.contact.y)>.16*hit.h)throw Error('first-person incoming contact')
        S.first=false
        S.d.bag=[{key:'sparrow',kind:'pet',id:'testPet',eq:true}]
        await warmItem(S.d.bag[0])
        score.length=0
        show('walk',.61)
        if(score.length)throw Error('unconfirmed journey sounded like an arrival')
        const origin={...S.d,zone:{id:'previous'}}
        emit('me',{prev:'previous',previous:origin})
        emit('me',{prev:z,previous:S.d})
        if(score.filter(q=>q.cue==='familiar'&&q.pet==='sparrow').length!==1||
           score.filter(q=>q.cue==='step'&&q.mode==='arrive').length!==1)throw Error('arrival was missed or repeated')
        const d0=document.getElementById('scene').dataset
        emit('reset')
        notices.length=0
        for(const [i,sender,receiver] of [[991,me.id,friend.id],[992,friend.id,me.id]]){
          const evt={id:i+2,kind:'say_dm',zone_id:z,actor_id:sender,target_id:receiver,ref:{message_id:i}}
          const mail=()=>emit('message',{ch:'dm',msg:{id:i,from_id:sender,target_id:receiver,ugc:{text:'hello'}}})
          if(i===991)mail()
          emit('event',evt)
          emit('eventDetail',evt)
          if(i!==991)mail()
        }
        emit('event',{kind:'messages_read',actor_id:me.id})
        emit('event',{kind:'say_dm',actor_id:me.id,failed:true})
        for(const kind of ['move','move_finished','move_in','move_out','move_portal','moved']){
          const e={kind,actor_id:me.id,zone_id:z}
          emit('event',e);emit('eventDetail',e)
        }
        frame(200);frame(660);frame(2100)
        if(notices.join(',')!=='letter,letter'||d0.theatre)throw Error('letter/move double played '+notices)
        const trip={id:2026,kind:'move',actor_id:me.id,source:'action',zone_id:z}
        emit('event',trip)
        emit('eventDetail',{...trip,result:{beast_ambush:{beast_id:wolf.id,beast_name:wolf.name}}})
        emit('moved',{prev:'previous',to:z})
        frame(141)
        if(d0.theatre!=='battle'||d0.beat!=='ambush')throw Error('journey hid ambush')
        emit('event',{kind:'say_dm',actor_id:friend.id,target_id:me.id,ref:{message_id:995}})
        frame(114)
        if(d0.beat!=='ambush'||notices.at(-1)!=='letter')throw Error('letter interfered with battle')
        frame(2100)
        if(d0.theatre)throw Error('journey backlog after ambush')
        emit('reset');frame(217)
        const pin=id=>{const a=window.__positions[id];return a&&[a.x,a.y,a.h].map(i=>i.toFixed(3)).join()}
        const hud=()=>['jade','sights','bubbles','place','lens'].map(id=>{
          const el=document.getElementById(id),style=getComputedStyle(el)
          return [style.visibility,style.opacity,style.scale,style.top]
        }).flat().join()
        const landscape=()=>document.getElementById('painting').style.transform
        const stable=[pin(outsider.id),pin(wolf.id),pin('group-cave'),hud(),landscape()]
        if(!stable[0]||!stable[1])throw Error('bystanders missing')
        for(const t of [.027,.227,.492,.819,.971]){
          show('brew',t)
          const now=[pin(outsider.id),pin(wolf.id),pin('group-cave'),hud(),landscape()]
          if(window.__beat.shade||window.__beat.lens||stable.join('|')!==now.join('|'))throw Error('stage changed world '+stable+' → '+now)
        }
        show('clash',.46)
        if(pin(wolf.id)!==stable[1]||pin(outsider.id)!==stable[0]||hud()!==stable[3]||landscape()!==stable[4])throw Error('combat displaced witnesses')
        score.length=0
        show('guard',.55)
        if(score.some(q=>q.cue==='claw'))throw Error('belated growl started over impact')
        score.length=0
        show('guard',.38)
        if(!score.some(q=>q.cue==='claw'&&q.beast==='beast')||warm?.beast!=='beast'||Object.keys(warm.tags[0]).length!==3)throw Error('beast mix missing '+JSON.stringify(warm))
        show('guard',.512)
        const {actor:tiger,contact:shield,h:scale}=window.__beat
        if(!tiger.paw||Math.hypot(tiger.paw.x-shield.x,tiger.paw.y-shield.y)>.224*scale)throw Error('tiger missed guard')
        score.length=0
        show('walk',.57,true)
        if(score.some(q=>q.pet||q.cue==='familiar')||warm?.pet)throw Error('present pet in historical replay')
        S.d.bag=[]
        for(const k of Object.keys(sample)){
          if(show(k,.557)[0]==='in-place')continue
          const a=window.__beat.actor
          if(!a||![a.x,a.y,a.hand.x,a.hand.y,a.tip.x,a.tip.y].every(Number.isFinite))throw Error('bad actor coordinates '+k)
        }
        for(const [path,[,field,modes]] of Object.entries(verbs)){
          for(const choice of modes.length?modes:['']){
            const kind=choice?path+'_'+choice:path
            sample.probe={kind,path,body:{[field]:choice}}
            show('probe',.545)
          }
        }
        for(const k of ['duel','fight','clash','returnStrike']){
          show(k,.512)
          const {actor:a,contact:q,h}=window.__beat
          const drift=Math.hypot(a.tip.x-q.x,a.tip.y-q.y)/h
          if(a.kind!=='blade'||!Number.isFinite(drift)||drift>.118)throw Error('missed '+k+' by '+drift)
        }
        document.documentElement.dataset.calm='on'
        frame(131);show('fight',.24);frame(187)
        const result=document.querySelector('.t-result')
        if(!window.__beat.calm||window.__beat.lens||!result?.classList.contains('is-shown'))throw Error('reduced motion lost result')
        delete document.documentElement.dataset.calm
        frame(141)
        sounds.length=0;show('fight',.54);for(let i=0;i<45&&!sounds.includes('shield');i++)frame(63)
        const d=document.getElementById('scene').dataset
        if(d.exchange!=='1'||!sounds.includes('hit')||!sounds.includes('shield'))throw Error('Bad strike score '+JSON.stringify(sounds)+d.exchange)
        frame(1100);frame(90)
        if(d.theatre)throw Error('not closed')
        show('fight',.21,true)
        if(!document.body.classList.contains('watching'))throw Error('No replay')
        emit('reset')
        if(document.body.classList.contains('watching'))throw Error('replay not closed')
        const snap={...S.d}
        S.d={...snap,combat:{last_round:sample.fight.result.round_report}}
        emit('me',{previous:snap,prev:S.zone});frame(900)
        if(d.beat!=='hunt')throw Error('snapshot missing')
        emit('me',{previous:S.d,prev:S.zone});frame(800);frame(1800);frame(1700)
        if(d.theatre)throw Error('repeated round')
      }
      window.indoor=async()=>{
        emit('reset')
        S.d.zone={id:z,inside:room.id}
        S.me.cult=true
        S.d.here.arrays=[{id:'a1',tags:['聚灵'],place_id:room.id},{id:'a2',tags:['守护']}]
        S.world.places.push({id:'chamber',kind:'room',name:'内室',zone_id:z,parent_id:room.id})
        S.d.here.places.push(S.world.places.at(-1))
        const {warmFurnishings}=await import('/static/theatreRoom.js')
        if(!await warmFurnishings())throw Error('furnishings not loaded')
        await artReady('daoSeal')
        await scenery(true)
        await artReady(roles[0]);frame(150)
        const stage=document.getElementById('scene')
        if(stage.dataset.interior!=='yes'||document.querySelector('#sights .beast')||!document.querySelector('#sights .love'))throw Error('indoor filter')
        if(!document.getElementById('sights').textContent.includes('大阵 · 2'))throw Error('indoor arrays')
        if(!document.querySelector('#painting .panorama:last-child')?.src)throw Error('blank room')
      }
      window.secret=async()=>{
        emit('reset')
        const place='sample_secret'
        S.world.zones[place]={id:place,name:'一座陌生秘境'}
        S.away=place
        await scenery(true);frame(126)
        if(!document.querySelector('#painting .panorama:last-child')?.src)throw Error('blank landscape')
      }
      window.first=()=>{S.first=true;show('fight',.532)}
      window.firstBlade=()=>{S.first=true;show('clash',.513)}
      window.firstGuard=()=>{S.first=true;show('returnStrike',.544)}
      window.firstFire=()=>{S.first=true;show('fireDuel',.487)}
      window.playDesk=()=>{
        const desk=document.createElement('section')
        desk.id='playDesk'
        desk.hidden=false;desk.dataset.view='result'
        if(innerWidth<740)desk.className='xp-compact'
        document.body.classList.add('play-open')
        document.body.append(desk)
        emit('playLayout',{open:true,compact:innerWidth<740})
        show('fight',.533)
      }
      frame(40);frame(190)
    }""",profiles)
    selected=os.environ.get('THEATRE_SELECT','fight guard brew gather rise').split()
    p.wait_for_timeout(310)
    if 'perf' in sys.argv:
        perf(p)
        return
    if 'movie' in sys.argv:
        movie(p,width,height)
        return
    if len(sys.argv)<2 or sys.argv[1] in ['all','capture']:
        capture(p)
    if 'all' in sys.argv or 'stutter' in sys.argv:
        p.evaluate('stutter()')
        print('OK dropped frames, 42 hit and sound sequences')
    p.evaluate('workshop()')
    for key in selected:
        if key=='indoor' or key=='secret':
            continue
        if key in ['first','firstBlade','firstGuard','firstFire','playDesk']:
            p.evaluate(key+'()')
        elif key=='idle':
            p.evaluate('tick(200)')
        else:
            name,_,t=key.partition(':')
            result=p.evaluate("([key,t])=>show(key,t)",[name,float(t or .532)])
            print(key,*result)
        p.wait_for_timeout(70)
        snap(p,re.sub(r'\W','-',key))
        if key.startswith('first'):
            p.evaluate("async()=>{const {S}=await import('/static/core.js');S.first=false}")
    p.evaluate('suite()')
    p.evaluate('indoor()')
    if 'indoor' in selected:
        p.wait_for_timeout(820)
        p.evaluate('tick(155)')
        snap(p,'inside')
    p.evaluate('secret()')
    if 'secret' in selected:
        p.wait_for_timeout(820)
        snap(p,'secret')
    print('OK actions, feedback, snapshots, replay, interior and new zones')

def movie(p,w,h):
    p.evaluate("""async ([w,h])=>{
      const {takeMovie,observeStage,play}=await import('/static/scene.js')
      const {S,on}=await import('/static/core.js')
      const canvas=document.createElement('canvas')
      canvas.width=w;canvas.height=h
      const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
      const hash=()=>{
        const data=new Uint32Array(c.getImageData(0,0,w,h).data.buffer)
        let result=1779033703
        for(const value of data)result=Math.imul(result^value,16777619)
        return result
      }
      const opts={width:w,height:h}
      show('brew',.31)
      const status=()=>JSON.stringify([window.__beat.raw,document.getElementById('interlude').innerHTML,document.getElementById('scene').dataset,S.first,S.away,S.phase,S.me.id])
      const before=status(),calls=[]
      for(const n of ['foley','foleyWarm','stageStart','stageEnd','sound'])on(n,()=>calls.push(n))
      const stop=observeStage(()=>calls.push('observe'))
      const ev=__movieCase('fight'),saved=JSON.stringify(ev)
      S.reviewing=true
      play(ev)
      tick(47)
      if(before!==status()||calls.length)throw Error('review failed to suspend live scene')
      S.reviewing=false
      const movie=await takeMovie(ev,opts)
      const q=movie.cues
      if(q.length<5||q[0].cue!=='step'||!q.some(s=>s.cue==='claw'&&s.beast==='beast')||!q.some(s=>s.cue==='shield'))throw Error('cue sheet '+JSON.stringify(q))
      if(q.some((s,i)=>!Number.isFinite(s.pan+s.gain+s.timeMs)||s.timeMs<0||s.timeMs>movie.durationMs||s.timeMs<(q[i-1]?.timeMs||0)))throw Error('cue time')
      const a=q.find(s=>s.cue==='hit').timeMs
      const b=q.find(s=>s.cue==='shield').timeMs
      c.globalAlpha=.7;c.translate(7,11)
      movie.draw(c,a);const first=hash()
      if(c.getTransform().e!==7||c.globalAlpha!==.7)throw Error('context state leaked')
      movie.draw(c,b);const second=hash()
      if(first===second)throw Error('movie frozen')
      const id=S.me.id
      S.me.id='other';S.first=true;S.phase='night';S.away='star_kiln'
      movie.draw(c,a)
      if(hash()!==first)throw Error('movie mutable or inconsistent on seek')
      S.first=false;S.away='';S.phase='day';S.me.id=id
      movie.draw(c,b)
      if(hash()!==second)throw Error('camera drift')
      movie.dispose();movie.dispose()
      if(movie.draw(c,a)!==false)throw Error('disposed movie still drawing')
      if(before!==status()||JSON.stringify(ev)!==saved||calls.length)throw Error('live event leakage '+JSON.stringify(calls))
      stop()
      tick(50)
      if(before===status())throw Error('live rendering did not resume')
      const visible=[]
      for(const more of [{},{zone_id:'star_kiln'},{inside:'sample_room'},{sky_phase:'night'}]){
        const film=await takeMovie(__movieCase('guard',more),opts)
        film.draw(c,film.cues.find(s=>s.cue==='shield').timeMs)
        visible.push(hash())
        film.dispose()
      }
      if(new Set(visible).size!==4)throw Error('background collision')
      const {takeSample,sevenScenes}=await import('/static/showcase.js')
      const cuesAt=v=>JSON.stringify(v.cues.map(q=>[q.cue,q.timeMs]))
      const keysAt=v=>JSON.stringify(v.chapters.map(q=>[q.start,q.at,q.end]))
      const pixels=()=>c.getImageData(0,0,w,h).data
      function compare(expected,shot){
        const current=pixels()
        let n=0,peak=0,x=w,y=h,right=0,bottom=0,sum=0
        for(let i=0;i<expected.length;i+=4){
          const diff=Math.max(Math.abs(current[i]-expected[i]),Math.abs(current[i+1]-expected[i+1]),
            Math.abs(current[i+2]-expected[i+2]),Math.abs(current[i+3]-expected[i+3]))
          if(!diff)continue
          n++;sum+=diff;peak=Math.max(peak,diff)
          const u=(i/4)%w,v=Math.floor(i/4/w)
          x=Math.min(x,u);y=Math.min(y,v);right=Math.max(right,u);bottom=Math.max(bottom,v)
        }
        // Skia's GPU blend can round an 8-bit channel by one at a few
        // antialiased edge pixels. Keep a tight area cap as well.
        if(peak<=1&&n<=Math.ceil(w*h*.0001))return
        throw Error('seek mismatch '+JSON.stringify({shot,n,peak,sum,x,y,right,bottom}))
      }
      for(const e of sevenScenes()){
        const film=await takeSample(e,{...opts,readings:true})
        const able=e.id!=='rise',marks=cuesAt(film),stops=keysAt(film),monitor=film.monitorCues
        if(film.canFirst!==able||film.first)throw Error('camera eligibility '+e.id)
        const at=film.chapters[0].at
        film.draw(c,at)
        const wide=hash(),beforeWide=pixels()
        if(film.setFirst(true)!==able||cuesAt(film)!==marks||keysAt(film)!==stops)
          throw Error('camera changed timing '+e.id)
        film.draw(c,at)
        const near=hash(),beforeNear=pixels()
        if(monitor!==film.monitorCues||monitor.some(q=>!Number.isFinite(q.pan)||Math.abs(q.pan)>.79))throw Error('review pan jumped')
        if((wide!==near)!==able)throw Error('camera mismatch '+e.id)
        film.draw(c,at,{floorRatio:.24})
        if((near!==hash())!==able)throw Error('wrist did not clear controls '+e.id)
        film.draw(c,film.durationMs)
        film.setFirst(false)
        film.draw(c,at)
        if(hash()!==wide)compare(beforeWide,'wide-'+e.id)
        film.setFirst(true);film.draw(c,at)
        if(hash()!==near)compare(beforeNear,'self-'+e.id)
        film.dispose()
        if(film.setFirst(true))throw Error('disposed camera still active')
      }
      for(const [data,enable] of [[{actor_id:'visitor',target_id:id},true],
          [{anonymous:true},false],[{actor_id:'visitor',target_id:'neighbour'},false]]){
        const film=await takeMovie(__movieCase('gift',data),{...opts,first:true})
        if(film.first!==enable||film.chapters)throw Error('a shared film changed perspective or exposed captions')
        film.dispose()
      }
      window.__moviePhoto=async (key,u,data)=>{
        const film=await takeMovie(__movieCase(key,data),opts)
        const time=285+(film.durationMs-695)*u
        film.draw(c,time)
        const url=canvas.toDataURL('image/jpeg',.93).split(',')[1]
        film.dispose()
        return url
      }
    }""",[w,h])
    print('OK movie',w,h,'isolated, silent, region, room, seek, cue timing, cleanup')
    folder=os.environ.get('THEATRE_SHOTS')
    if not folder:return
    shots=[('clash',.252,{}),('guard',.52,{'zone_id':'snow_pine_hollow'}),('fireDuel',.232,{'sky_phase':'dusk'}),
           ('brew',.71,{'inside':'sample_room'}),('brew',.897,{'inside':'sample_room'}),('rise',.535,{'zone_id':'star_kiln','sky_phase':'night'}),
           ('gift',.55,{'zone_id':'herb_garden','sky_phase':'dawn','result':{'item':{'key':'moon_lotus'}}})]
    for key,u,data in shots:
        raw=p.evaluate("([key,u,data])=>__moviePhoto(key,u,data)",[key,u,data])
        if key=='brew' and u>.8:key='catch'
        if folder=='stdout':print('SHOT movie-'+key+' '+raw)
        else:
            d=Path(folder)
            d.mkdir(exist_ok=True,parents=True)
            (d/('movie-'+key+'.jpg')).write_bytes(base64.b64decode(raw))

def perf(p):
    rows=p.evaluate("""async options=>{
      const {observeStage}=await import('/static/scene.js')
      const rows=[]
      const {emit}=await import('/static/core.js')
      for(const mode of options.split(' ')){
        const profile={}
        let stamp=0,count=0,stop=null,camera=null,write=null,writer
        emit('reset')
        const duel=mode!=='idle'
        if(!['idle','duel','watch','noshadow','noblur','nocolor','lite'].includes(mode))stop=observeStage(c=>camera=c)
        if(duel)show('clash',.18,true)
        tick(61)
        let style
        if(['noshadow','noblur','nocolor','lite'].includes(mode)){
          style=document.createElement('style')
          if(['noshadow','lite'].includes(mode))style.textContent+='#wings{filter:none!important;}'
          if(['noblur','lite'].includes(mode))style.textContent+='*{backdrop-filter:none!important;}'
          if(['nocolor','lite'].includes(mode))style.textContent+='.panorama{filter:none!important;}'
          document.head.append(style)
        }
        for(let i=0;i<5;i++)tick(33)
        if(mode==='stream'&&camera.captureStream&&globalThis.MediaRecorder){
          const channel=camera.captureStream(30)
          writer=new MediaRecorder(channel)
          writer.start()
          write=()=>{writer.stop();channel.getTracks().forEach(t=>t.stop())}
        }
        window.__mark=k=>{
          const now=performance.now()
          if(k==='frame'){stamp=now;count++;return}
          profile[k]=(profile[k]||0)+(now-stamp)
          stamp=now
        }
        const begin=performance.now()
        for(let i=0;i<17;i++){
          tick(35)
          if(mode==='camera-flush')camera.getContext('2d').getImageData(0,0,1,1)
          window.__mark('flush')
          if(mode==='stream'||mode==='watch'||style)await new Promise(requestAnimationFrame)
        }
        const total=performance.now()-begin
        window.__mark=null
        style?.remove()
        stop?.();write?.()
        const times=Object.entries(profile).map(([k,t])=>[k,+(t/count).toFixed(2)])
          .filter(([k,t])=>t>=.12).sort((a,b)=>b[1]-a[1])
        rows.push({mode,count,ms:+(total/count).toFixed(1),fps:+(count*1000/total).toFixed(1),times:Object.fromEntries(times)})
      }
      return rows
    }""",os.environ.get('THEATRE_PERF','idle duel camera camera-flush stream'))
    for row in rows:print(row,flush=True)

def capture(p):
    result=p.evaluate("""async()=>{
      const {observeStage}=await import('/static/scene.js')
      const {on,emit}=await import('/static/core.js')
      const {StageOutput}=await import('/static/theatreStage.js')
      const shots={},by=id=>document.getElementById(id)
      const souls=by('souls')
      const gl=souls.getContext('webgl2')
      if(gl?.getContextAttributes()?.preserveDrawingBuffer)throw Error('preserving buffer')
      const compare=new StageOutput()
      const blank=document.createElement('canvas')
      let reference,changed=0,live,count=0,starts=0,ends=0,last=-Infinity
      compare.subscribe(c=>{reference=c})
      const stop=observeStage((canvas,t)=>{
        count++
        live=canvas
        if(t<=last||!Number.isFinite(t))throw Error('invalid timestamp')
        last=t
        if(count===1){
          const hero=window.__probe
          const ratio=canvas.width/innerWidth
          const rect=[hero.x-.165*hero.h,hero.y-.89*hero.h,.33*hero.h,.79*hero.h].map(n=>Math.floor(n*ratio))
          const pixels=c=>c.getContext('2d').getImageData(...rect).data
          compare.draw(t,by('scene'),by('light'),blank,by('effects'))
          const a=pixels(canvas),b=pixels(reference)
          for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>32)changed++
          shots.idle=canvas.toDataURL('image/jpeg',.88).split(',')[1]
        }
      })
      const sub=observeStage(c=>{if(!live||c!==live)throw Error('double composite')})
      tick(120)
      sub()
      if(!live||changed<500)throw Error('No hero pixels: '+changed)
      stop();tick(96)
      if(document.querySelector('.theatre-feed,.theatre-preview'))throw Error('lingering capture layer')
      if(count!==1)throw Error('capture not detached')
      let done,frames=0,check=true
      on('stageStart',e=>{
        if(!check)return
        starts++
        if(!e.replay||e.beats!==2||!(e.durationMs>1600))throw Error('invalid capture start')
        done=observeStage(c=>{
          frames++
          if(frames===1)shots.replay=c.toDataURL('image/jpeg',.88).split(',')[1]
        })
      })
      on('stageEnd',e=>{
        if(!check)return
        if(!e.replay)throw Error('not replay')
        ends++;done()
      })
      show('clash',.527,true);tick(1560);tick(3260);tick(100)
      if(frames!==2||starts!==1||ends!==1)throw Error('frame sequence: '+[frames,starts,ends])
      check=false;emit('reset')
      return {shots,changed,engine:gl?'WebGL 2':'Canvas 2D'}
    }""")
    print('OK capture',result['engine'],'hero pixels',result['changed'])
    if os.environ.get('THEATRE_WEBGL'):
        assert result['engine']=='WebGL 2'
    if os.environ.get('THEATRE_CANVAS'):
        assert result['engine']=='Canvas 2D'
    folder=os.environ.get('THEATRE_SHOTS')
    if folder:
        for name,data in result['shots'].items():
            if folder=='stdout':print('SHOT capture_'+name+' '+data)
            else:
                d=Path(folder)
                d.mkdir(exist_ok=True,parents=True)
                (d/('capture_'+name+'.jpg')).write_bytes(base64.b64decode(data))

def hud(p):
    """Use the shipped CSS and a local layout fixture to exercise moving HUDs."""
    p.evaluate("""async()=>{
        const {S}=await import('/static/core.js')
        S.away='';S.d.zone=S.world.zones[S.zone]
        const {scenery}=await import('/static/scene.js')
        await scenery(true)
        const dock=document.createElement('nav')
        dock.id='mode-dock'
        document.body.append(dock)
        const add=(p,k,t)=>{
          const a=document.createElement('button');a.className=k;a.textContent=t;p.append(a);return a
        }
        add(dock,'pilotLaunch','切换身份')
        add(dock,'pilotLaunch','当前行令')
        add(dock,'watch-action','最近行动')
        const by=id=>document.getElementById(id)
        by('region').textContent='演练场'
        // A dock resize is allowed to reflow labels but never to erase an
        // already matching backing surface (including the active battle).
        for(const id of ['effects','souls','light']){
          const canvas=by(id)
          for(const dim of ['width','height']){
            const d=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,dim)
            Object.defineProperty(canvas,dim,{...d,set(value){
              if(Number(value)===d.get.call(this))throw Error('redundant canvas reset '+id+'.'+dim)
              d.set.call(this,value)
            }})
          }
        }
        for(let i=0;i<3;i++)add(by('letters'),'line','演练消息')
        window.checkHud=target=>{
          const panel=by('shelf'),desk=by('playDesk')
          if(desk)desk.remove()
          panel.hidden=target!=='shelf'
          document.body.classList.toggle('shelf-open',!panel.hidden)
          document.body.classList.remove('play-open')
          window.dispatchEvent(new Event('resize'))
          if(target==='play')playDesk()
          else show('fireDuel',.57)
        }
        window.checkFree=()=>{
          tick(401)
          const box=by('interlude').getBoundingClientRect()
          const clipped=box.left<0||box.right>innerWidth||box.top<0||box.bottom>innerHeight
          const cover=[]
          for(const id of ['shelf','vitals','mode-dock','playDesk','utility','place','lens']){
            const el=by(id)
            if(!el||el.hidden||getComputedStyle(el).visibility==='hidden')continue
            const r=el.getBoundingClientRect()
            if(!r.width||!r.height)continue
            if(box.left<r.right&&box.right>r.left&&box.top<r.bottom&&box.bottom>r.top)cover.push(id)
          }
          if(clipped||cover.length)throw Error('caption cover '+cover+' '+JSON.stringify(box.toJSON()))
          return Math.round(box.left)+','+Math.round(box.top)
        }
    }""")
    for w,h in [(390,844),(354,669),(820,414),(1018,604),(1360,800),(1760,990)]:
        p.set_viewport_size({'width':w,'height':h})
        for view in (['watch','play','shelf'] if w>=1018 else ['watch','play']):
            p.evaluate('v=>checkHud(v)',view)
            p.wait_for_timeout(330)
            print('HUD',w,h,view,p.evaluate('checkFree()'))
            snap(p,'hud-'+str(w)+'-'+view)

def run():
    which=sys.argv[1] if len(sys.argv)>1 else 'all'
    width=int(sys.argv[2]) if len(sys.argv)>2 else 1360
    height=int(sys.argv[3]) if len(sys.argv)>3 else 851
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','C:/Program Files/Google/Chrome/Application/chrome.exe'),headless=True,
            args=['--no-first-run','--disable-sync','--disable-extensions','--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND']+(['--disable-gpu','--disable-webgl'] if os.getenv('THEATRE_CANVAS') else []))
        try:
            ctx=browser.new_context(viewport=dict(width=width,height=height),locale="zh-CN",service_workers="block")
            ctx.route('**/*',virtual)
            p=ctx.new_page()
            if os.environ.get('THEATRE_DIRECT'):
                p.add_init_script("""{
                  const old=HTMLCanvasElement.prototype.getContext
                  HTMLCanvasElement.prototype.getContext=function(k,v){
                    return old.call(this,k,k==='2d'?{...v,willReadFrequently:true}:v)
                  }
                }""")
            p.on('pageerror',lambda e:errors.append(str(e)[:180]))
            p.goto('http://stage.invalid/')
            if which in ['poses','all']:poses(p)
            if which in ['wardrobe','all']:wardrobe(p)
            if which in ['beasts','all']:beasts(p)
            if which in ['stage','stutter','capture','hud','perf','movie','all']:stage(p,width,height)
            if which=='hud':hud(p)
            assert not errors,errors
        finally:browser.close()
if __name__=='__main__':run()
