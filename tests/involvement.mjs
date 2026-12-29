import test from 'node:test'
import assert from 'node:assert/strict'
import {involves} from '../src/static/eventLedger.js'

test('personal filters honour the actual encounter, not the title, team or message',()=>{
  const sample={actor_id:'a',target_id:'b',kind:'combat_round',
    summary:'the spectator',ref:{round_report:{members:['spectator'],actions:[
      {id:'a',targets:['b',{id:'extra'}],hits:[{target_id:'c',intercepted:{d:.15,e:0,f:null}}]},
      {actor_id:'g',mode:'guard',targets:'h'}]}}}
  for(const id of ['a','b','c','d','e','extra','g','h'])assert.equal(involves(sample,id),true,id)
  for(const id of ['f','spectator','other','',null,undefined])assert.equal(involves(sample,id),false,id)
  for(const x of [{source:'chronicle'},{rejected:true},{anonymous:true}]){
    assert.equal(involves({...sample,...x},'d'),false)
  }
  assert.equal(involves({...sample,anonymous:true},'a'),false)
  assert.equal(involves({kind:'say_dm',anonymous:true,target_id:'b'},'b'),true)
  assert.equal(involves({actor_id:'a',result:{round_report:sample.ref.round_report}},'c'),true)
  assert.equal(involves({},undefined),false)
  assert.equal(involves(null,'b'),false)
})

test('only parties to the named trade enter personal reels',()=>{
  const e={kind:'trade_accepted',actor_id:'merchant',body:{trade_id:'fresh'},
    ref:{trade:{party_a:'merchant',party_b:'artisan',id:'fresh',item:{owner_id:'outsider'}}}}
  assert.ok(involves(e,'artisan'))
  assert.ok(involves({...e,ref:{},result:{data:{receipt:e.ref}}},'artisan'))
  assert.ok(involves({...e,parties:{party_b:'buyer'}},'buyer'))
  assert.ok(involves({...e,ref:{to_id:'buyer'}},'buyer'))
  assert.ok(involves({...e,ref:{soul:true,carrier_id:'bearer'}},'bearer'))
  assert.ok(!involves({...e,ref:{carrier_id:'bearer'}},'bearer'))
  assert.ok(!involves(e,'outsider'))
  assert.ok(!involves({...e,kind:'contract_accepted'},'artisan'))
  assert.ok(!involves({...e,source:'chronicle'},'artisan'))
  assert.ok(!involves({...e,anonymous:true},'artisan'))
  assert.ok(!involves({...e,body:{trade_id:'other'}},'artisan'))
})
