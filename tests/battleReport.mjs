// Invented events only. No account data, timeouts or upstream traffic.
import assert from 'node:assert/strict'
import {judgeRound,readCombat,mergeRounds,groupBattles,shortReport,verdict,playback,rewards} from '../src/static/battleReport.js'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
import {EventLedger} from '../src/static/eventLedger.js'
const me='self',foe='enemy'
const strike={id:me,mode:'hunt',dice:[true,false],ward:.8,manuals:['one'],hits:[{target:foe,blocked:false,impact:.55}]}
const riposte={id:foe,mode:'pounce',ward:0,beast:true,out:true,defeated_by:me}
const now=1752222111
const round={id:'match-A',round:1,actions:[strike,riposte],finished:true,at:now}
const stream={id:1,kind:'combat_round',visibility:'private',actor_id:'system',target_id:me,ref:{round_report:round}}
const act={id:'action',kind:'fight_hunt',actor_id:me,target_id:foe,source:'action',path:'fight',result:{
  round_report:round,won:true,loot_stones:3,drops:[{display_name:'灵草',gained_qty:2}],private:'do not keep'}}
const snap={id:'look',actor_id:me,kind:'battle_round',source:'observation',result:{last_round:round}}
const judge=(a,b,d={},end=true)=>judgeRound({actions:[a,b],finished:end},me,d)
assert.equal(judge(strike,riposte).won,true)
assert.equal(judge(strike,{...riposte,defeated_by:undefined}).won,undefined)
assert.equal(judge(strike,{...riposte,defeated_by:undefined},{won:false}).won,false)
assert.equal(judge(strike,riposte,{},false).won,undefined)
assert.equal(judge(strike,{...riposte,escape:true}).won,undefined)
assert.equal(judge({...strike,defeated_by:foe},{id:foe}).won,false)
assert.equal(judge({...strike,escape:true,out:true},riposte).title,'突围成功')
assert.equal(judge({...strike,body_dead:true},riposte).title,'肉身陨落')
assert.equal(judge({...strike,escape:false},riposte,{},false).title,'突围受阻')
assert.equal(judge({...strike,mode:'tame'},riposte).won,undefined)
assert.equal(judge(strike,riposte,{winner:foe,loser:me}).won,false)
assert.equal(judgeRound({...round,actions:[strike,riposte,{id:'ally'}]},me).won,undefined)
const read=e=>readCombat(e,me)
const r=read(stream)
assert.equal(r.combat,round.id)
assert.equal(r.at,now*1000)
assert.match(shortReport(r,me),/^猎妖获胜.*80%/)
assert.equal(readCombat(stream,'stranger'),undefined)
assert.equal(read({kind:'fight',actor_id:me,path:'fight',id:56,summary:'赢了'}),undefined)
assert.equal(read({...act,result:{pending:true,combat:{last_round:round}}}),undefined)
assert.equal(read({...act,result:{ok:true,combat:{id:'battle'}}}),undefined)
assert.equal(read({...stream,anonymous:true}),undefined)
assert.equal(mergeRounds([r],[{...r,combat:'match-B'}]).length,2)
for(const batch of [[act,stream,snap],[stream,snap,act],[snap,act,stream]]){
  const all=mergeRounds([],batch.map(read))
  assert.equal(all.length,1)
  const row=all[0]
  assert(!JSON.stringify(all).includes('do not keep'))
  assert.deepEqual(rewards(row.facts),['灵石 +3','灵草 ×2'])
  assert.equal(groupBattles(all).length,1)
  const shot=compose(playback(row,me),{self:me})
  assert.equal(shot.combatId,round.id)
  assert.equal(shot.beats.at(-1).won,true)
  const feed=new EventLedger()
  const {rows}=feed.ingest(batch,true,()=>0)
  assert.equal(rows.length,1)
  assert.equal(rows[0].result.loot_stones,3)
}
const trip={id:'match-B',round:1,at:now+50,finished:false,actions:[{id:me,mode:'move',escape:false,ward:.92},{id:foe}]}
const retreat={...trip,round:2,at:now+100,finished:true,actions:[{id:me,mode:'move',escape:true,out:true,zone_id:'home',ward:.92},{id:foe}]}
const rounds=[retreat,round,trip,trip].map(z=>read({...stream,id:z.at,ref:{round_report:z}}))
const groups=groupBattles(mergeRounds([],rounds))
assert.equal(groups.length,2)
assert.deepEqual(groups[0].rounds.map(x=>x.round),[1,2])
assert.equal(verdict(groups[0].last,me).title,'突围成功')
assert.equal(verdict(groups[0].rounds[0],me).end,false)
const fight=compose(stream,{self:me})
const q=new CutQueue()
q.push(fight,0)
q.push(compose({...stream,id:4,ref:{round_report:trip}},{self:me}),200)
q.push(compose({...stream,id:5,ref:{round_report:retreat}},{self:me}),400)
assert.equal(q.duration,fight.beats[0].duration)
assert.equal(q.length(fight.beats[1]),fight.beats[1].duration)
assert.equal(mergeRounds([],Array.from({length:260},(_,i)=>({...r,combat:'match-'+i,at:now+i}))).length,240)
// Ground loot at a place is not an award, even when a personal receipt is
// part of the very same fight. Replaying must preserve the two amounts.
{
  const ground={beast_id:foe,place_id:'field',loot_stones:19}
  const dual={...act,result:{...ground,round_report:{...round,actions:[
    {...strike,receipt:{loot_stones:4}},riposte
  ]}}}
  for(const e of [dual,playback(read(dual),me)]){
    assert.deepEqual(rewards(read(e).facts),['地上遗落 19 灵石','灵石 +4'])
    const label=compose(e,{self:me}).beats.at(-1).details.join(' · ')
    assert.match(label,/地上遗落 19 灵石/)
    assert.match(label,/灵石\+4/)
    assert.doesNotMatch(label,/灵石\+19/)
  }
}
// Each layer can have its own source. A private warning addressed to a
// defender is not the same as the defender having won the attacker's loot.
{
  const a={id:me,mode:'defend'},b={id:foe,mode:'attack'}
  const report={...round,actions:[a,b]}
  const foreign={actor_id:foe,won:true,loot_stones:87,drops:[{name:'对方掉落'}]}
  const guard={...report,actions:[{...b,hits:[{target:'ally',intercepted:{[me]:.14}}]},{id:'ally',body_dead:true}]}
  const cases=[
    {...stream,actor_id:foe,ref:{round_report:guard,...foreign}},
    {...act,result:{round_report:report,...foreign}},
    {...act,result:{round_report:{...report,...foreign}}},
    {...act,result:{round_report:report,receipt:foreign}},
    {...act,result:{round_report:{...report,actions:[{...a,receipt:foreign},b]}}}
  ]
  for(const e of cases){
    const row=read(e)
    assert.equal(verdict(row,me).won,undefined)
    assert.deepEqual(rewards(row.facts),[])
    assert.doesNotMatch(JSON.stringify(row),/对方掉落/)
    for(const v of [e,playback(row,me)]){
      const end=compose(v,{self:me}).beats.at(-1)
      assert.equal(end.won,undefined)
      assert.equal(end.prizes.length,0)
      assert.doesNotMatch(end.details.join('·'),/87/)
    }
  }
  const system={...stream,ref:{round_report:report,won:true,loot_stones:5}}
  assert.equal(read(system).facts.loot_stones,5)
  const late={id:'standalone',kind:'fight_hunt',result:{actor_id:me,drop:{name:'试炼材料',qty:1}}}
  assert.deepEqual(rewards(read(late).facts),['试炼材料 ×1'])
  assert.equal(read({...late,result:{...late.result,actor_id:foe}}),undefined)
  assert.equal(playback(read(late),me).title,'交锋回执')
  const personal={...stream,actor_id:foe,ref:{...foreign,round_report:{...report,actions:[
    {...a,receipt:{won:false,injured_min:2}},b
  ]}}}
  assert.equal(verdict(read(personal),me).won,false)
  assert.deepEqual(rewards(read(personal).facts),['负伤 2 分钟'])
}
// A second action can carry terminal evidence and must not be discarded.
{
  const more={id:me,mode:'guard',receipt:{injured_min:7},body_dead:true}
  const ongoing={...round,finished:false,actions:[{...strike,receipt:{body_gained:1}},{id:foe},more]}
  const receipt={...act,result:{round_report:ongoing}}
  const row=read(receipt)
  assert.equal(row.actions.length,3)
  assert.equal(verdict(row,me).title,'肉身陨落')
  assert.deepEqual(rewards(row.facts),['炼体历练 +1','负伤 7 分钟'])
  for(const e of [receipt,playback(row,me)])assert.equal(compose(e,{self:me}).beats.at(-1).label,'肉身陨落')
}
// One foe was defeated, yet a third participant is on the field. Do not
// infer the whole fight from the two action rows available to this role.
{
  const members=[{id:me},{id:foe},{id:'third'}]
  for(const payload of [
    {round_report:{...round,members}},
    {round_report:round,combat:{members}},
    {round_report:{...round,actions:[{...strike,hits:[{target:foe,intercepted:{third:.19}}]},riposte]}}
  ]){
    const ev={...act,result:payload},row=read(ev)
    assert.equal(verdict(row,me).won,undefined)
    for(const e of [ev,playback(row,me)])assert.equal(compose(e,{self:me}).beats.at(-1).won,undefined)
  }
}
console.log('PASS battle results, deduplication in both directions, detail retention, attribution and timing')
