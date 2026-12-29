import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stockChanges,newHarvest} from '../src/static/traces.js'
const first={world_epoch:'one',me:{id:'a',stones:15},bag:[{id:'a',qty:9,key:'herb',name:'草'},
  {id:'b',name:'木'}],me_detail:{manuals:[{id:'f',name:'一',comprehension:99}]}}
const second={...first,me:{id:'a',stones:12},bag:[{id:'a',qty:5,name:'草'},{id:'c',name:'石'}],
   me_detail:{manuals:[{id:'f',name:'一',comprehension:100}]}}
test('actual inventory, stones and manual differences, no inferred reason',()=>{
  const d=stockChanges(first,second)
  assert.deepEqual(d.map(x=>[x.id,x.metric]),[['stones','-3'],['a','-4'],['c','+1'],['b','-1'],['f','+1%']])
  assert.deepEqual(stockChanges(first,first),[])
  assert.equal(first.bag[0].qty,9)
})
test('different world, identity and incomplete pages',()=>{
  assert.deepEqual(stockChanges(first,{...second,world_epoch:'two'}),[])
  assert.deepEqual(stockChanges(first,{...second,me:{id:'b'}}),[])
  assert.deepEqual(stockChanges(first,{...second,bag:undefined}).map(x=>x.id),['stones','f'])
  assert.deepEqual(stockChanges({...first,page:3},{...second,page:3}).map(x=>x.id),['stones','a','f'])
})
test('unchanged receipt with changing status is not another harvest',()=>{
  assert.equal(newHarvest({job_id:'a'},{job_id:'a',seconds_left:0}),false)
  assert.equal(newHarvest({job_id:'a',pending:true},{job_id:'a',ended_at:'y'}),true)
  assert.equal(newHarvest({receipt_event_id:0},{receipt_event_id:1}),true)
  assert.equal(newHarvest(null,{pending:true}),false)
  assert.equal(newHarvest(null,{failed:true}),false)
})
