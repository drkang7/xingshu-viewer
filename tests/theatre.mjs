// Offline. Local protocol table plus invented, short receipts only.
import assert from 'node:assert/strict'
import {verbs} from '../src/static/playRules.js'
import {classify,compose,CutQueue} from '../src/static/theatreEvents.js'
import {pose,chain} from '../src/static/theatrePoses.js'
import {BOOK} from '../src/static/bestiaryData.js'
import {wildIndex} from '../src/static/theatreWild.js'
import {wardrobe} from '../src/static/theatreWardrobe.js'

const me='sample_me',beast='sample_beast',ally='sample_ally',other='sample_friend'
const cast=new Map([[me,{id:me,name:'试演'}],[beast,{id:beast,name:'啸风白虎',beast:true}],
  [ally,{id:ally,name:'道友'}],['sample_ore',{id:'sample_ore',type:'resource',name:'一方矿脉'}]])
const ctx={self:me,get:id=>cast.get(id)}
const prepare=x=>compose({id:'receipt',source:'action',actor_id:me,...x},ctx)
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function kinematics(dancer){
  for(const [j,a,b] of [[dancer.lf,252,250],[dancer.tr,249,255],[dancer.near,177,155],[dancer.far,174,155]]){
    assert.ok(Math.abs(d(j[0],j[1])-a)<.01)
    assert.ok(Math.abs(d(j[1],j[2])-b)<.01)
    assert.ok(j.flat().every(Number.isFinite))
  }
}
let verbsCount=0
const gestures=new Set()
for(const [path,[label,key,modes]] of Object.entries(verbs)){
  for(const mode of modes.length?modes:['']){
    const b=prepare({path,body:{[key]:mode,target_id:other},kind:mode?path+'_'+mode:path})
    const act=b.beats[0]
    assert.ok(act?.label&&act.key!=='world_event','missing '+label+' '+mode)
    assert.ok(act.duration>600&&Number.isFinite(act.duration))
    for(let i=0;i<=32;i++){
      const p=pose(act,i/32,'actor',i*.053)
      kinematics(p);gestures.add(p.action)
    }
    verbsCount++
  }
}
assert.ok(verbsCount>71)
assert.ok(gestures.size>=16)
assert.ok(Object.keys(wardrobe).length>=27)
assert.equal(new Set(BOOK.species.map(o=>wildIndex(o.name))).size,BOOK.species.length)
for(const x of BOOK.species)assert.ok(wildIndex(x.name)>=0&&wildIndex(x.name)<77)
assert.equal(wildIndex('unassigned'),-1)
const targets=[[0,0],[.0002,.0001],[320,123],[1000,42]]
for(const pt of targets){
  const p=chain([0,0],pt,177,155,1)
  assert.ok(p.flat().every(Number.isFinite))
  assert.ok(Math.abs(d(p[0],p[1])-177)<.01&&Math.abs(d(p[1],p[2])-155)<.01)
  if(pt[0]>.1)assert.ok(d(p[0],p[2])<=332.001)
}
for(const [event,expected] of [
  [{path:'move',body:{dest:'out'}},'move_out'],
  [{path:'move',body:{dest:'pl_room'}},'move_in'],
  [{path:'move',body:{dest:'far',plan:true}},'look_plan'],
  [{path:'move',result:{portal_id:'gate'}},'move_portal'],
  [{path:'take',body:{target_id:'it_ground'}},'take_retrieve'],
  [{path:'take',result:{stock_left:0}},'take_finished'],
  [{path:'take',result:{empty:true}},'take_empty'],
  [{path:'build',body:{kind:'manage',allow_clear:true}},'build_access'],
  [{path:'build',body:{kind:'manage',demolish:true}},'build_demolish'],
  [{path:'give',body:{to:'org_library'}},'give_vault'],
  [{path:'train',body:{action:'breakthrough'}},'break_through'],
  [{path:'trade',body:{action:'offer',heal:true,my_qi:50,partner_id:other}},'trade_offer'],
  [{path:'trade',body:{action:'offer',soul:true,item_id:'sword',partner_id:other}},'trade_offer'],
  [{path:'fight',body:{mode:'guard',target_id:'stop'}},'world_unguard'],
  [{kind:'battle_round'},'combat_round'],
  [{kind:'say_dm',summary:'炸炉 · 斩杀 · 获胜',body:{text:'<button>'}},'say_dm'],
  [{kind:'make_brew',result:{exploded:true}},'smoke_burst'],
  [{kind:'manual_equipped'},'train_equip'],[{kind:'realm_change'},'world_realm'],
  [{kind:'face_give'},'give_gift'],[{kind:'harvest_started'},'take_started'],
  [{kind:'harvest_finished',path:'take',body:{mode:'harvest'}},'take_finished'],
  [{kind:'soul_probe'},'look_probe'],[{kind:'secret_realm_opened'},'rift_open'],
  [{kind:'__proto__'},'world_event'],[{kind:'constructor'},'world_event'],[{kind:0},'world_event']
])assert.equal(classify(event).key,expected,JSON.stringify(event))
assert.equal(prepare({kind:'take',body:{target_id:'sample_ore'}}).beats[0].mode,'mine')
const pending=prepare({kind:'fight_hunt',result:{combat:{id:'round'}},body:{mode:'hunt',target_id:beast}})
assert.equal(pending.beats[0].aim,true)
assert.equal(pending.beats[0].hit,false)
assert.equal(pending.beats[0].won,undefined)
assert.equal(pending.finished,false)
assert.equal(prepare({kind:'fight_hunt',failed:true}).beats[0].rejected,true)
assert.equal(prepare({kind:'make_brew',failed:true,result:{botched:true}}).beats[0].rejected,false)
assert.equal(prepare({kind:'battle_round',source:'practice'}).drill,true)

const sender={id:me,mode:'hunt',manuals:['炎刃'],targets:[beast,other],hits:[{target:beast,impact:.31,blocked:false},
  {target:other,blocked:true,impact:0,intercepted:{[ally]:.11}}],successes:2,dice:[true,false,true],ward:.78}
const enemy={id:beast,mode:'pounce',targets:[me],hits:[{target:me,pursuit:true,impact:.13,blocked:false}],ward:.53}
const report={round:2,combat_id:'sample_combat',range:'near',actions:[sender,enemy]}
const act={id:'receipt1',kind:'fight_hunt',result:{round_report:report,combat:{members:[...cast.values()],manuals:[{id:'sample_m',name:'炎刃',element:'fire'}]}}}
const round=prepare(act)
assert.equal(round.isBattle,true)
assert.equal(round.beats.length,3)
assert.equal(round.beats[0].element,'fire')
assert.equal(round.beats[0].impact,.31)
assert.equal(round.beats[0].target,beast)
assert.equal(round.beats[0].targetWard,.53)
assert.equal(round.beats[1].target,other)
assert.equal(round.beats[1].impact,0)
assert.equal(round.beats[1].blocked,true)
assert.deepEqual(round.beats[1].defenders,[{id:ally,amount:.11}])
assert.equal(round.beats[2].pursuit,true)
assert.equal(round.beats[2].actorBeast,true)
assert.equal(round.beats[2].target,me)
for(const b of round.beats)for(const role of ['actor','recipient','defender'])for(let i=0;i<37;i++)kinematics(pose(b,i/36,role,i*.033))
const full=prepare({...act,id:'receipt2',source:'observation',result:{round_report:{...report,finished:true},won:true,loot_stones:9,drops:[{display_name:'狼皮'}]}})
assert.equal(full.beats.at(-1).mode,'end')
assert.equal(full.beats.at(-1).won,true)
assert.deepEqual(full.beats.at(-1).details,['灵石+9'])
assert.equal(full.beats.at(-1).prizes[0].display_name,'狼皮')
const lost=prepare({...act,failed:true,result:{last_round:{...report,actions:[{...sender,body_dead:true},enemy],finished:true},won:false}})
assert.equal(lost.beats.at(-1).won,false)
assert.equal(lost.beats.at(-1).rejected,false)
assert.equal(lost.beats.at(-2).mode,'death')
assert.equal(lost.beats.at(-2).actor,me)
const ambush=prepare({kind:'move',result:{beast_ambush:{beast_id:beast,beast_name:'啸风白虎',intercept:{kind:'trap',killed:true}}}})
assert.equal(ambush.beats.filter(x=>x.key==='combat_trap').length,1)
assert.ok(ambush.beats.some(x=>x.dead))
assert.equal(prepare({kind:'array_triggered',result:{dud:true}}).beats[0].failed,true)
const attack=prepare({kind:'beast_ambush',ref:{beast_id:beast,beast_name:'啸风白虎'}})
assert.equal(attack.beats[0].actor,beast)
assert.equal(attack.beats[0].target,me)
assert.equal(attack.beats[0].actorBeast,true)
assert.equal(prepare({kind:'fight_hunt',target_id:'mystery',result:{won:true,loot_stones:8}}).beats.at(-1).mode,'end')
assert.equal(prepare({kind:'fight_hunt',target_id:'mystery'}).known.get('mystery').beast,true)
assert.equal(prepare({kind:'contract_bid',body:{action:'bid',stones:6}}).beats[0].details[0],'出价 6 灵石')

const q=new CutQueue()
assert.equal(q.push(round,0),true)
assert.equal(q.push(prepare({...act,id:'status',source:'snapshot'}),55),false)
assert.equal(q.push(prepare({...act,id:'notice',source:'stream'}),220),false)
assert.equal(q.push(full,360),true)
assert.equal(q.queue.length,0)
assert.equal(q.step(760).beat.target,beast)
assert.equal(q.step(1800).beat.target,other)
assert.equal(q.step(3600).beat.actorBeast,true)
assert.equal(q.step(5400).beat.key,'combat_end')
assert.equal(q.step(8620),undefined)
assert.equal(q.push(full,9920,true),true)
assert.equal(q.step(10000).shot.replay,true)
q.reset()
const grant=k=>prepare({kind:'give',id:k,target_id:ally,source:'action'})
const gift=k=>prepare({kind:'face_give',id:k,target_id:ally,source:'stream'})
assert.equal(q.push(gift('a'),0),true)
assert.equal(q.push(grant('b'),64),true)
assert.equal(q.current.id,'b')
assert.equal(q.queue.length,0)
assert.equal(q.push(grant('c'),91),true)
assert.equal(q.push(gift('d'),145),false)
assert.equal(q.queue.length,1)
assert.equal(q.push(full,244),true)
assert.equal(q.current.isBattle,true)
q.reset()
const m=id=>prepare({kind:'say_dm',id:'letter'+String(id),ref:{message_id:id}})
assert.equal(q.push(m(5),0),true)
assert.equal(q.push(m(5),1000),false)
assert.equal(q.push(m(6),1500),true)
q.reset()
assert.equal(q.push(pending,0),true)
assert.equal(q.push(prepare(act),500),true)
assert.equal(q.current.signature||q.queue[0].signature,round.signature)
console.log('Theatre OK:',verbsCount,'protocol choices,',gestures.size,'motion families,',BOOK.species.length,'beast plates, ordered hits, outcomes, replay and source pairing.')
