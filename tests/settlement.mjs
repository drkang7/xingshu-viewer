import test from 'node:test'
import assert from 'node:assert/strict'
import {gradeName,workFacts,burst,unsuccessful} from '../src/static/settlement.js'
import {compose,classify} from '../src/static/theatreEvents.js'
import {record,outcome} from '../src/static/playModel.js'

test('a failed craft remains a blast across desk, stage and judged status',()=>{
  for(const key of ['furnace_blast','furnace_exploded','misfire','exploded','blast','explosion']){
    const d={[key]:true,tool_destroyed:true}
    assert.equal(burst(d),true)
    const ev={kind:'make_brew',body:{mode:'brew'},path:'make',result:d}
    assert.equal(classify(ev).key,'smoke_burst')
    assert.equal(unsuccessful(d),true)
    const role={logs:[]}
    assert.equal(record(role,'make',ev.body,d).ok,false)
    assert.equal(outcome(role,'make',d).ok,false)
    assert.deepEqual(workFacts('make',d),[['炉况','炸炉'],['器具','已毁']])
  }
})
test('work facts preserve zeroes and real fractional costs without inferring success',()=>{
  const d={item:{quality:'masterwork',val:0},tool_destroyed:true,work_progress:0,work_needed:21,xp_gained:1,xp_after:35,digest_sec:64,load:3.25}
  assert.equal(unsuccessful(d),false)
  assert.deepEqual(workFacts('make',d),[['品质','杰作'],['灵值','0'],['负荷','3.25'],['器具','已毁'],['消化','2 分钟'],['技艺','+1 · 现 35'],['工量','0/21']])
  assert.deepEqual(workFacts('make',{chaotic:true,tool_condition:0}),[['成色','混乱'],['器具完好','0%']])
  assert.deepEqual(workFacts('take',{stock_left:0}),[['余量','0']])
  assert.equal(gradeName('__proto__'),'')
  for(const d of [{succeeded:false},{success:false},{won:false},{botched:true}]){
    assert.equal(unsuccessful(d),true)
    assert.equal(classify({kind:'train_breakthrough',result:d}).failed,true)
  }
  const shot=compose({kind:'make_brew',actor_id:'self',path:'make',result:d},{self:'self'})
  assert.ok(shot.beats[0].details.includes('工量 0/21'))
})
test('a terse receipt must not invent a manual, trade or forging mode',()=>{
  for(const [path,expected] of Object.entries({train:'train_general',make:'entry_make',trade:'entry_trade',contract:'entry_contract'}))
    assert.equal(classify({source:'journal',path,kind:path,abstract:true}).key,expected)
  assert.equal(classify({source:'journal',path:'fight',kind:'death'}).key,'soul_death')
  assert.equal(classify({source:'journal',path:'move',kind:'leave',body:{mode:'out'}}).key,'soul_leave')
})
