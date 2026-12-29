// Anonymous fixtures. No character, API, live reports or browser storage.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {activityContacts,classify,compose} from '../src/static/theatreEvents.js'
import {actionWords,nearbyAction} from '../src/static/theatreWords.js'
import {fieldLines} from '../src/static/playRules.js'
import {eventKind} from '../src/static/core.js'
import {inExchange} from '../src/static/eventLedger.js'

const self='viewer',alice='north',bob='south',wolf='wolf',hall='hall',area='tide'
const cast={viewer:{id:self,name:'本尊'},north:{id:alice,name:'行旅人'},south:{id:bob,name:'过客'},
  hall:{id:hall,name:'山门'},wolf:{id:wolf,name:'灰狼',type:'beast'}}
const get=id=>cast[id]
const shot=e=>compose(e,{self,get})
const intercept={kind:'array',load:1.13,ward:0,killed:true,charges_left:0}
const raid={place_id:hall,beast_id:wolf,intercept,loot_stones:22}
const siege={id:6,kind:'beast_siege_repelled',ref:raid}
const hit=(target,extra={})=>({id:7,kind:'combat_round',
  ref:{round_report:{round:1,actions:[{id:alice,mode:'attack',hits:[{target,impact:.24,...extra}]}]}}})

test('a visible siege interception is neither a second ambush nor personal winnings',()=>{
  assert.match(fieldLines(siege)[0],/杀阵.*击毙.*护体余 0%.*余 0 次.*地上遗落 22 灵石/)
  for(const e of [siege,{...siege,ref:{encounters:[raid]}},{...siege,ref:{...raid,encounters:[raid]}}]){
    const s=shot(e),b=s.beats[0]
    assert.equal(s.beats.length,1)
    assert.equal(s.focus,false)
    assert.equal(b.key,'combat_array')
    assert.equal(b.location,hall)
    assert.equal(b.target,wolf)
    assert.equal(b.dead,true)
    assert.equal(b.ward,0)
    assert.equal(b.charges,0)
    assert.equal(b.won,undefined)
    assert.deepEqual(b.prizes,[])
    const w=actionWords(s,b,self)
    assert.equal(w.actor,'山门')
    assert.equal(w.what,'杀阵击毙')
    assert.equal(w.subject,'灰狼')
    assert.equal(w.field.word,'地上遗落 22 灵石')
    assert.doesNotMatch(JSON.stringify(b.details),/灵石 \+/)
    assert.equal(nearbyAction(s,get).anchor,hall)
    assert.equal(nearbyAction(s,()=>null),undefined)
  }
})

test('dud, hidden charges, exhausted formation and inactive trap are distinct',()=>{
  const dud=shot({kind:'array_triggered',ref:{charges_left:0,dud:true,actor_id:alice}})
  const w=actionWords(dud,dud.beats[0],self)
  assert.equal(w.what,'杀阵未能发动')
  assert.match(w.detail,/余 0 次/)
  assert.equal(dud.beats[0].dead,false)
  const packet={kind:'move',source:'action',target_id:'destination',
    result:{trap:{triggered:true,kind:'array',stamina_loss:8.23,injured_min:12,kill_power:52,burned_out:true}}}
  const s=shot(packet),b=s.beats[0],v=actionWords(s,b,self)
  assert.equal(b.key,'combat_array')
  assert.equal(b.target,'')
  assert.equal(b.charges,undefined)
  assert.doesNotMatch(v.detail,/余 \d/)
  assert.match(v.detail,/负伤 12 分钟.*阵威 52/)
  assert.equal(v.field.word,'阵眼崩碎')
  assert.equal(v.field.value,'精力-8.23')
  assert.equal(shot({...packet,result:{trap:{triggered:false}}}).isBattle,false)
  assert.equal(shot({...packet,result:{ok:false,trap:packet.result.trap}}).isBattle,false)
})

test('a repelled siege without a kill and a broken formation keep their own meanings',()=>{
  const site=id=>id===hall?get(id):null
  const s=shot({...siege,ref:{place_id:hall,beast_id:wolf}})
  assert.equal(nearbyAction(s,site).what,'妖袭被阻')
  assert.equal(s.beats[0].won,undefined)
  assert.ok(!s.beats[0].dead)
  const broken=shot({kind:'array_broken',ref:{place_id:hall}})
  assert.equal(nearbyAction(broken,site).what,'阵眼崩碎')
  assert.equal(actionWords(broken,broken.beats[0],self).what,'阵眼崩碎')
})

test('nested ambush belongs to the visible traveller, never to an unrelated viewer',()=>{
  for(const kind of ['move','harvest_finished']){
    const e={kind,actor_id:alice,ref:{beast_ambush:{beast_id:wolf}}}
    const s=shot(e),b=s.beats.at(-1)
    assert.equal(b.actor,wolf)
    assert.equal(b.target,alice)
    assert.equal(s.focus,false)
    const x=nearbyAction(s,id=>id===alice?cast[alice]:null)
    assert.equal(x.anchor,alice)
    assert.equal(x.what,'遭妖袭')
    assert.equal(shot({...e,actor_id:undefined}).beats.at(-1).target,'')
    assert.equal(shot({...e,actor_id:undefined,source:'action'}).beats.at(-1).target,self)
  }
})

test('PK notices only make an identified casualty fall',()=>{
  const e={kind:'pk_killed',actor_id:self,target_id:alice}
  const mystery=shot(e),b=mystery.beats[0]
  assert.notEqual(b.mode,'death')
  assert.equal(b.actor,'')
  assert.equal(actionWords(mystery,b,self).what,'有人陨落')
  for(const [ref,id] of [[{victim_id:alice},alice],[{body_dead:true},self],[{victim_id:self},self]]){
    const fall=shot({...e,ref}).beats[0]
    assert.equal(fall.mode,'death')
    assert.equal(fall.actor,id)
    assert.equal(fall.target,'')
  }
})

test('combat captions identify the defender who blocked or dodged',()=>{
  for(const [extra,label] of [[{blocked:true},'格挡'],[{dodged:true},'闪避']]){
    const s=shot(hit(bob,extra))
    const all=nearbyAction(s,get)
    assert.equal(all.what,label)
    assert.equal(all.anchor,bob)
    const one=nearbyAction(s,id=>id===alice?get(id):null)
    assert.equal(one.anchor,alice)
    assert.equal(one.what,'被'+label)
  }
})

test('structured categories are immune to words in a public message or summary',()=>{
  assert.equal(eventKind({kind:'say_room',summary:'炸炉 猎妖'}),'letter')
  assert.equal(eventKind({kind:'unrelated',summary:'斗法 炸炉'}),'wind')
  assert.equal(eventKind({kind:'combat_round',summary:'赠礼'}),'battle')
  assert.equal(eventKind({kind:'array_triggered'}),'battle')
  assert.equal(eventKind({kind:'beast_siege_repelled'}),'battle')
})

// Run the actual scene receiver without canvas, credentials or any network.
const src=readFileSync(new URL('../src/static/scene.js',import.meta.url),'utf8')
const receiver=new vm.Script(src.slice(src.indexOf('function nearbyMark('),src.indexOf('let tapTimer,'))
  .replace(/^export /gm,''),{filename:'scene.js'})
function stage(away=false){
  const cues=[],tickets=[],letters=[],bubbles=[]
  const board=[...[self,alice,bob,wolf].map(id=>({kind:id===wolf?'beast':'actor',id,data:cast[id]})),
    {kind:'vista',id:'@vista/tide/1',data:{name:'剪影'}},
    {kind:'object',id:'group-room',items:[{id:'another',name:'别院'},cast[hall]]}]
  const pos=new Map(board.map(p=>[p.id,{x:128,y:120,h:60}]))
  const director={running:false,submit:e=>{tickets.push(e);return false}}
  const c=vm.createContext({activityContacts,classify,compose,nearbyAction,inExchange,board,pos,director,
    W:520,H:390,bubbles,rendering:true,rewatch:false,actorArt:()=>'',S:{me:{id:self},zone:away?'elsewhere':area},
    h:(tag,cls,...kids)=>({kids,dataset:{},style:{setProperty(){}},remove(){}}),
    $:()=>({append(){}}),rig:{players:{cue:(...a)=>cues.push(a)}},performance:{now:()=>10},
    spoken:(...a)=>letters.push(a),active:()=>area,local:()=>!away})
  receiver.runInContext(c)
  return {play:c.play,pos,board,director,bubbles,tickets,cues,letters}
}
test('local and remote spectators can see a real grouped structure, never a proxy silhouette',()=>{
  for(const away of [false,true]){
    const x=stage(away)
    x.play(siege)
    assert.equal(x.bubbles[0]?.cameo,hall)
    assert.equal(x.bubbles[0].id,'group-room')
    assert.equal(x.bubbles[0].node.kids[0].kids[0],'山门')
    assert.equal(x.bubbles[0].node.kids[1].kids[0],'杀阵击毙')
    assert.equal(x.bubbles[0].node.kids[2].kids[0],'落地 22石')
    assert.equal(x.tickets.length,0)
    const y=stage(away)
    y.pos.get(wolf).x=530
    y.pos.delete('group-room')
    y.play(siege)
    y.play({kind:'breakthrough',actor_id:'@vista/tide/1',zone_id:area})
    y.play({kind:'breakthrough',actor_id:alice,zone_id:'other'})
    y.play({kind:'breakthrough',actor_id:alice,anonymous:true})
    y.play({kind:'breakthrough',actor_id:alice,source:'chronicle'})
    assert.equal(y.bubbles.length+y.cues.length+y.tickets.length,0)
  }
})

test('personal deliveries, defenders, and direct letters always keep the original route',()=>{
  const s=stage()
  for(const kind of ['face_give','give_received','manual_imparted','trade_completed','qi_infusion_received'])
    s.play({kind,ref:{from_id:alice,to_id:self}})
  s.play({kind:'pk_killed',actor_id:alice,ref:{victim_id:self}})
  s.play({kind:'move',actor_id:bob,ref:{beast_ambush:{beast_id:wolf,victim_id:self}}})
  s.play(hit(bob,{intercepted:{[self]:.08}}))
  s.play({kind:'say_dm',ref:{from_id:alice,to_id:self,message_id:'letter'}})
  assert.deepEqual(s.letters,[['letter',alice,self,'dm']])
  assert.equal(s.tickets.length,8)
  assert.equal(s.bubbles.length,0)
})

test('small actions only gesture, richer details never replay, main action keeps priority',()=>{
  const x=stage(),e={id:3,kind:'meditation_started',actor_id:alice,zone_id:area}
  x.play(e)
  assert.equal(x.cues[0][0],alice)
  assert.equal(x.bubbles.length,0)
  x.play(hit(bob,{blocked:true}))
  const count=x.cues.length
  x.play(hit(bob,{blocked:true}),false,true)
  assert.equal(x.cues.length,count)
  assert.equal(x.bubbles.length,1)
  assert.equal(x.bubbles[0].cameo,bob)
  x.director.running=true
  x.play(siege)
  assert.equal(x.bubbles[0].cameo,bob)
  assert.equal(x.tickets.length,0)
})
