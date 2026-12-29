// Synthetic desk receipts only. No server, pilot, account or storage.
import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRole,record,updateRole} from '../src/static/playModel.js'
import {battleName,latestReceipt} from '../src/static/playRules.js'
import {readCombat,verdict,missedHit} from '../src/static/battleReport.js'
import {eventRound} from '../src/static/eventLedger.js'
import {deskRound,replayFrame,roundFacts,roundResult} from '../src/static/playOutcome.js'
import {ownBurstSources,burstFacts} from '../src/static/playConduit.js'
import {beginShowcase,stepShowcase} from '../src/static/playPractice.js'

const self='demo_self',rival='demo_other'
const body={mode:'spar',target_id:rival}
const raw=look=>({id:self,snap:{world_epoch:'demo'},look:{zone:{id:'demo_field'},here:{},me:{id:self,name:'试剑者'},...look}})
const role=()=>makeRole(raw())
const round=(a={},b={},other={})=>({
  combat_id:'demo_match',round:1,finished:true,actions:[
    {id:self,mode:'spar',targets:[rival],...a},{id:rival,mode:'defend',name:'试剑对手',...b}
  ],...other
})
const play=(r,data)=>record(r,'fight',body,data)
const book=data=>verdict(readCombat({id:'demo_event',source:'action',path:'fight',actor_id:self,body,result:data},self),self)

test('the desk, book and replay agree on terminal evidence, including a missing won flag',()=>{
  for(const [report,extra,title,won] of [
    [round({body_dead:true}),{won:true},'肉身陨落',false],
    [round({escape:true}),{},'突围成功',undefined],
    [round({routed:'demo_field'}),{},'被迫退离',false],
    [round({defeated_by:rival},{defeated_by:self}),{},'双方退场',undefined],
    [round({defeated_by:rival}),{},'切磋落败',false],
    [round({},{defeated_by:self,out:true}),{},'切磋获胜',true],
    [round(),{winner:{id:self}},'切磋获胜',true],
    [round(),{loser:{actor_id:self}},'切磋落败',false],
    [round({ward:0},{out:true}),{loot_stones:4},'交锋结束',undefined],
    [round({mode:'tame'},{defeated_by:self}),{},'交锋结束',undefined],
    [round({receipt:{won:false,injured_min:7}}),{won:true},'切磋落败',false]
  ]){
    const r=role(),data={round_report:report,...extra}
    const original=structuredClone(data)
    const entry=play(r,data)
    for(const result of [entry.receipt,latestReceipt(r),book(data),roundResult(r.reports[0],self)]){
      assert.equal(result.title,title)
      assert.equal(result.won,won)
    }
    assert.equal(entry.title,title)
    assert.equal(entry.ok,won!==false)
    assert.equal(entry.pending,false)
    assert.deepEqual(data,original)
  }
})

test('an acknowledgement is not a new victory or a new burst, even if it echoes loot',()=>{
  const stale=round({receipt:{qi_overflow:2}},{},{won:true,loot_stones:8})
  for(const data of [
    {pending:true,last_round:stale},
    {pending:true,combat:{last_round:stale}},
    {combat:{submitted:true,last_round:stale}},
    {pending:true,beast_ambush:{combat:{last_round:stale}}},
    {pending:true,loot_stones:8,won:true,last_round:stale}
  ]){
    const r=role(),entry=play(r,data)
    assert.equal(entry.pending,true)
    assert.equal(entry.receipt,undefined)
    assert.equal(r.reports.length,0)
    assert.equal(latestReceipt(r),undefined)
    assert.equal(eventRound(entry.data,entry.pending),undefined)
    assert.deepEqual(ownBurstSources(entry.data,self,entry.pending),[])
    assert.doesNotMatch(entry.message,/获胜|灵石/)
  }
})

test('the player can be named by actor_id, hits by target_id, and personal results may be nested',()=>{
  const r=role()
  const own={actor_id:self,mode:'hunt',hits:[{target_id:rival,target_name:'试炼兽',evaded:true}],
    receipt:{won:true,loot_stones:5,drops:[{name:'兽皮',qty:2}],qi_overflow:3}}
  const enemy={actor_id:rival,mode:'pounce',qi_overflow:999,receipt:{won:false}}
  const report=round({},{},{actions:[own,enemy]})
  const d={beast_ambush:{round_report:report},receipt:{won:false,loot_stones:10}}
  const entry=play(r,d)
  assert.equal(entry.title,'猎妖获胜')
  assert.equal(entry.receipt.target,'试炼兽')
  assert.deepEqual(entry.receipt.rewards,[{label:'灵石',value:'+5'},{label:'兽皮',value:'× 2'}])
  assert.deepEqual(ownBurstSources(d,self).flatMap(x=>burstFacts(x).rows.map(v=>v.value)),['3'])
  assert.equal(missedHit(r.reports[0].actions[0].hits[0]),'闪避')
  assert.equal(battleName(r,rival,r.reports[0]),'试炼兽')
})

test('do not inherit another actor’s result or any unrelated snapshot fields',()=>{
  const r=role()
  const d={actor_id:rival,won:true,loot_stones:711,qi_overflow:201,
    bag:[{name:'unrelated'}],round_report:round({result:{injured_min:3}})}
  const e=play(r,d)
  assert.equal(e.receipt.won,undefined)
  assert.deepEqual(e.receipt.rewards,[{label:'受伤',value:'3 分钟'}])
  assert.equal(roundResult(r.reports[0],self).won,undefined)
  assert.deepEqual(ownBurstSources(d,self).flatMap(x=>burstFacts(x).rows),[])
  const f=roundFacts(d.round_report,self,d)
  assert.equal(f.loot_stones,undefined)
  assert.equal(f.bag,undefined)
  assert.doesNotMatch(JSON.stringify(r.reports),/unrelated|711|201/)
})

test('the same round can gain a richer set of hits without losing its original award',()=>{
  const r=role()
  const targets=[{target:rival},{target:rival}]
  const e=play(r,{won:true,loot_stones:4,round_report:round({hits:targets})})
  const later=round({hits:[{target:rival,dodged:true},{target:rival,hit:false}]})
  updateRole(r,raw({last_round:later}))
  updateRole(r,raw({last_round:later}))
  assert.equal(r.reports.length,1)
  assert.deepEqual(r.reports[0].actions[0].hits.map(h=>missedHit(h)),['闪避','未中'])
  assert.equal(latestReceipt(r).won,e.receipt.won)
  assert.deepEqual(latestReceipt(r).rewards,e.receipt.rewards)
  assert.equal(roundFacts(r.reports[0],self).loot_stones,4)
  assert.equal(roundResult(r.reports[0],self).title,e.title)
  assert.deepEqual(targets,[{target:rival},{target:rival}])
})

test('equal round numbers and actions in separate combats stay separate',()=>{
  const r=role()
  play(r,{round_report:round(),won:true,loot_stones:7})
  const next=round({},{},{combat_id:'demo_new'})
  updateRole(r,raw({last_round:next}))
  assert.equal(r.reports.length,2)
  assert.equal(latestReceipt(r).combat_id,'demo_new')
  assert.equal(latestReceipt(r).won,undefined)
  assert.deepEqual(latestReceipt(r).rewards,[])
  assert.equal(r.reports[1].loot_stones,7)
})

test('non-combat actions and guard orders never become a battle for loose awards',()=>{
  const r=role()
  for(const [path,cmd] of [['fight',{mode:'guard'}],['move',{dest:'demo_road'}],['use',{item_id:'demo_bag'}]]){
    const entry=record(r,path,cmd,{drops:[{name:'草药',qty:1}],loot_stones:2})
    assert.equal(entry.receipt,undefined)
  }
  assert.equal(latestReceipt(r),undefined)
  assert.equal(r.reports.length,0)
})

test('never offer the previous fight as a replay for a rejected order',()=>{
  const stale=round({},{},{won:true,loot_stones:40})
  for(const data of [
    {ok:false,round_report:stale},
    {rejected:true,last_round:stale},
    {failed:true,reason:'已过时',combat:{last_round:stale}},
    {error:'指令未执行',round_report:stale}
  ]){
    const r=role(),e=play(r,data)
    assert.equal(e.ok,false)
    assert.equal(e.pending,false)
    assert.equal(e.receipt,undefined)
    assert.equal(deskRound(e.data),undefined)
    assert.deepEqual(ownBurstSources(e.data,self),[])
    assert.equal(r.reports.length,0)
    assert.doesNotMatch(e.message,/获胜|灵石/)
  }
})

test('a completed exchange is distinct from a pending order and from a terminal personal result',()=>{
  const r=role(),first=round({ward:0},{},{finished:false})
  const e=play(r,{round_report:first,combat:{id:first.combat_id,round:2,submitted:false}})
  assert.equal(e.receipt,undefined)
  assert.equal(e.ok,true)
  assert.equal(e.pending,false)
  assert.equal(r.reports.length,1)
  assert.equal(roundResult(r.reports[0],self).end,false)
  updateRole(r,raw({round_report:round({body_dead:true},{},{round:2})}))
  assert.equal(latestReceipt(r).won,false)
  assert.equal(latestReceipt(r).title,'肉身陨落')
  assert.equal(r.reports.length,2)
  const end=play(role(),{pending:true,round_report:round({receipt:{won:true}})})
  assert.equal(end.pending,false)
  assert.equal(end.ok,true)
  assert.equal(end.title,'切磋获胜')
})

test('a zero award, a missing award and a reported expense have different meanings',()=>{
  const empty=play(role(),{round_report:round()})
  assert.deepEqual(empty.receipt.rewards,[])
  const d={round_report:round(),loot_stones:0,drops:[],stamina_cost:5,lifespan_gained:2,demon_taint_added:3}
  const e=play(role(),d)
  assert.deepEqual(e.receipt.rewards,[
    {label:'灵石',value:'0'},{label:'耗精',value:'5'},{label:'延寿',value:'+2'},
    {label:'魔障',value:'+3'},{label:'物品掉落',value:'0'}
  ])
  assert.equal(e.receipt.won,undefined)
})

test('a default rehearsal never claims the element’s technique without a selected manual',()=>{
  for(const scene of ['duel','phoenix','tiger']){
    const r={...raw({here:{people:[]}}),demo:true}
    beginShowcase(r,scene)
    const {source:mode,members,manuals}=r.look.combat
    const attack={mode,target_id:members[1].id}
    stepShowcase(r,'fight',{...attack,manual_id:manuals[0].id})
    const normal=stepShowcase(r,'fight',attack)
    assert.match(normal.note,mode==='hunt'?/猎妖常式/:/切磋常式/)
    assert.doesNotMatch(normal.last_round.summary,/诀/)
    const selected=stepShowcase(r,'fight',{...attack,manual_id:manuals[2].id})
    assert.ok(selected.note.includes(manuals[2].name))
  }
})

test('pending is not refusal, but an explicit rejection still wins',()=>{
  const r=role()
  for(const [path,data,ok,pending] of [
    ['contract',{pending:true,settled:false},true,true],
    ['build',{under_construction:true,built:false},true,true],
    ['give',{pending:true,given:false},true,true],
    ['contract',{pending:true,settled:false,ok:false},false,false],
    ['contract',{settled:false},false,false],
    ['give',{given:false},false,false],
    ['take',{ok:false},false,false],
    ['fight',{pending:true,won:false},false,false]
  ]){
    const e=record(r,path,{},data)
    assert.equal(e.ok,ok)
    assert.equal(e.pending,pending)
    if(pending)assert.doesNotMatch(e.message,/未成/)
  }
})

test('an unrelated action never replays a stale last_round, but a real ambush is still recorded',()=>{
  const r=role(),stale=round({},{},{won:true,loot_stones:14})
  for(const path of ['say','take','give','train']){
    const e=record(r,path,{},{combat:{last_round:stale}})
    assert.equal(e.receipt,undefined)
    assert.equal(deskRound(e.data,e.pending,e.path),undefined)
  }
  assert.equal(r.reports.length,0)
  const ambush=record(r,'take',{},{beast_ambush:{round_report:round({body_dead:true})}})
  assert.equal(ambush.ok,false)
  assert.equal(ambush.title,'肉身陨落')
})

test('a replay is local, but a rival’s nested receipt remains the rival’s',()=>{
  const other=round({receipt:{injured_min:4}},{},{actor_id:rival,receipt:{won:true,loot_stones:870}})
  const data={round_report:other,won:true,loot_stones:870}
  const frame=replayFrame(other,self,data)
  const r=role()
  const e=play(r,data)
  for(const projected of [frame,r.reports[0]]){
    assert.equal(book({round_report:projected}).won,undefined)
    assert.equal(projected.injured_min,4)
    assert.doesNotMatch(JSON.stringify(projected),/870/)
  }
  assert.equal(e.receipt.won,undefined)
  const direct={...round(),won:true,bag:[{name:'unrelated'}]}
  assert.equal(replayFrame(direct,self,direct).bag,undefined)
  assert.equal(replayFrame(direct,self,direct).won,true)
})

test('guard registration, walking, and using another item do not replay an old spar',()=>{
  const stale=round({},{},{won:true,loot_stones:23})
  for(const [path,cmd,last] of [
    ['fight',{mode:'guard',target_id:rival},stale],
    ['move',{dest:'demo_square'},stale],
    ['look',{target:rival},stale],
    ['use',{mode:'eat',item_id:'demo_new'},round({mode:'use',item_id:'demo_old'},{},{won:true})]
  ]){
    const r=role(),e=record(r,path,cmd,{last_round:last})
    assert.equal(e.receipt,undefined)
    assert.equal(deskRound(e.data,false,path,cmd),undefined)
    assert.equal(r.reports.length,0)
  }
  const r=role()
  const data={last_round:round({mode:'guard',targets:[rival]})}
  assert.ok(record(r,'fight',{mode:'guard',target_id:rival},data).receipt)
})

test('ground stones stay separate from personal income on immediate, saved and replayed receipts',()=>{
  const ground={place_id:'demo_plot',beast_id:'beast_test',loot_stones:19}
  for(const [data,mine] of [
    [{...ground,round_report:round()},undefined],
    [{round_report:round({},{},ground),loot_stones:4},4],
    [{...ground,round_report:round({receipt:{loot_stones:4}})},4],
    [{round_report:round({},{},{...ground,receipt:{loot_stones:4}})},4]
  ]){
    const r=role(),e=play(r,data)
    assert.ok(e.receipt.rewards.some(o=>o.label==='地上遗落'&&o.value==='19 灵石'))
    assert.equal(e.receipt.rewards.find(o=>o.label==='灵石')?.value,mine==null?undefined:'+4')
    for(const f of [roundFacts(r.reports[0],self),roundFacts(replayFrame(r.reports[0],self),self)]){
      assert.equal(f.loot_stones,mine)
      assert.equal(f.ground_stones,19)
    }
  }
})

test('the second action can carry the final status and the player’s own burst information',()=>{
  const own={id:self,mode:'guard',targets:[rival],receipt:{body_gained:1,qi_overflow:4}}
  const later={actor_id:self,mode:'spar',body_dead:true,receipt:{injured_min:7,qi_overflow:2}}
  const d={round_report:round({},{},{actions:[own,{id:rival,mode:'spar',qi_overflow:999},later]})}
  const r=role(),e=play(r,d)
  assert.equal(e.title,'肉身陨落')
  assert.equal(e.ok,false)
  assert.equal(r.reports[0].actions.length,3)
  assert.deepEqual(ownBurstSources(d,self).flatMap(x=>burstFacts(x).rows.map(o=>o.value)),['4','2'])
  assert.deepEqual(e.receipt.rewards,[{label:'炼体历练',value:'+1'},{label:'受伤',value:'7 分钟'}])
})

test('a different author within a round cannot override my distinct top-level receipt',()=>{
  const r=role(),enemyRound=round({},{},{actor_id:rival,won:true,loot_stones:91})
  const e=play(r,{actor_id:self,round_report:enemyRound,loot_stones:3})
  assert.equal(e.receipt.won,undefined)
  assert.deepEqual(e.receipt.rewards,[{label:'灵石',value:'+3'}])
  assert.equal(roundResult(r.reports[0],self).won,undefined)
  assert.equal(roundFacts(r.reports[0],self).loot_stones,3)
  assert.doesNotMatch(JSON.stringify(r.reports),/91/)
})

test('late evidence of a third combatant retracts only an inferred duel victory',()=>{
  for(const extras of [{},{won:true}]){
    const r=role(),first=round({},{defeated_by:self})
    assert.equal(play(r,{round_report:first,...extras}).receipt.won,true)
    updateRole(r,raw({last_round:round({},{id:'demo_third'})}))
    assert.equal(r.reports[0].actions.length,3)
    assert.equal(latestReceipt(r).won,extras.won)
    assert.equal(roundResult(r.reports[0],self).won,extras.won)
  }
})
