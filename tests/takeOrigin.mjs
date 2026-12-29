import test from 'node:test'
import assert from 'node:assert/strict'
import {takeOrigin,vaultChoice} from '../src/static/playModel.js'
import {normalizeScene} from '../src/static/playEnvelope.js'

const role=()=>({look:normalizeScene({here:{
  pools:[{pool_id:'ore',name:'铁矿',resource:'fine_iron'}],
  places:[{place_id:'hall',name:'草堂'}],
  arrays:[{item_id:'it_coil',name:'定风阵',item_key:'array',owner_id:'sample',qty:132}],
  ground:[{item_id:'it_bundle',name:'干草',item_key:'grass',qty:25}]
}})})
test('take captures which collection was used before the pickup, independent of id spelling and later mutation',()=>{
  const r=role()
  for(const [target_id,kind] of [['ore','pool'],['hall','place'],['it_coil','array'],['it_bundle','ground'],['it_unknown',undefined]]){
    const body=Object.freeze({target_id,qty:1}),origin=takeOrigin(r,body)
    assert.equal(origin?.kind,kind)
    assert.deepEqual(Object.keys(body),['target_id','qty'])
  }
  const body={target_id:'it_coil',qty:1},a=takeOrigin(r,body)
  r.look.here.arrays[0].name='换名'
  r.look.here.arrays.splice(0)
  assert.deepEqual(a.item,{id:'it_coil',name:'定风阵',key:'array'})
  assert.equal(takeOrigin(r,body),undefined)
  r.look.here.ground.push({id:'ore'})
  assert.equal(takeOrigin(r,{target_id:'ore'}),undefined)
})
test('a vault, its silver and the garden on its premises remain separate sources',()=>{
  const r=role()
  const data={vault_stones:200,vault_items:[{item_id:'it_box',item_key:'chest',name:'木匣',qty:50}],garden_pool:{id:'garden',name:'薄荷',resource:'mint'}}
  const hint=id=>vaultChoice(id,'hall',data)
  const take=(id,h=hint(id))=>takeOrigin(r,{target_id:id},h)
  assert.deepEqual(take('it_box'),{id:'it_box',kind:'vault',name:'木匣',place_id:'hall',item:{id:'it_box',name:'木匣',key:'chest'}})
  assert.deepEqual(take('hall'),{id:'hall',kind:'vault',place_id:'hall'})
  assert.equal(take('garden').kind,'pool')
  assert.equal(take('it_bundle',hint('it_box')).kind,'ground')
  assert.equal(hint('it_absent'),undefined)
  assert.equal(vaultChoice('it_box','hall',{...data,vault_hidden:true}),undefined)
  const old=hint('it_box')
  r.look.here.ground.push({id:'it_box'})
  assert.equal(take('it_box',old),undefined)
  r.look.here.ground.splice(1);r.look.here.places.length=0
  assert.equal(take('it_box',old),undefined)
})
