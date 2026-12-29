import {involves} from '../src/static/eventLedger.js'
// Structured, fictional receipts. No browser, profile, clock or server needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {compose} from '../src/static/theatreEvents.js'
import {actionWords} from '../src/static/theatreWords.js'
import {harvestStacks,inProgress,unsuccessful as isFailure,workFacts,workIntent,workLots,lotTitle} from '../src/static/settlement.js'
import {newHarvest} from '../src/static/traces.js'

const self='reader',other='visitor',pool='vein'
const names={reader:'行者',visitor:'道友',vein:'白石矿脉',tea:'灵茶',sutra:'观水诀'}
const get=id=>names[id]?{id,name:names[id]}:undefined
const item={name:'灵草'},plain_item={name:'普通灵草',gained_qty:3}
const crop={item:{...item,gained_qty:1},plain_item,qty:4,stock_left:0,pool_id:pool}
function stage(ev){
  const shot=compose({actor_id:self,...ev},{self,get})
  const b=shot.beats[0],c=actionWords(shot,b,self,id=>names[id])
  return {b,c,field:c.field}
}
const order=(path,body,result)=>stage({path,body,result,source:'action',kind:[path,body.action||body.mode||body.kind].filter(Boolean).join('_')})
const event=(kind,ref,extra)=>stage({kind,ref,source:'stream',...extra})
const take=d=>order('take',{target_id:pool,qty:11},d)
const trade=(action,r)=>order('trade',{action,goods:'tea',qty:11,partner_id:other},r)
const brew=r=>order('make',{mode:'brew',fire:'low'},r)
const quiet=({b,c})=>{
  assert.equal(b.confirmed,false,b.key)
  assert.notEqual(c.field?.tone,'gain',b.key)
}

test('mixed harvest totals never label either stack, even with missing or zero counts',()=>{
  const mixed=take(crop)
  assert.equal(mixed.b.quantity,1)
  assert.equal(mixed.field.word,'灵草 ×1')
  assert.equal(mixed.field.value,'普通灵草 ×3')
  assert.equal(take({...crop,item}).field.word,'灵草')
  assert.equal(take({...crop,item:{...item,gained_qty:0}}).field.word,'普通灵草 ×3')
  assert.equal(take({plain_item,qty:7}).field.word,'普通灵草 ×3')
  assert.equal(take({item:{...item,qty:40},qty:2}).field.word,'灵草 ×2')
  assert.equal(take({item,qty:11,gained_qty:2}).field.word,'灵草 ×2')
  quiet(take({item:{...item,gained_qty:0},qty:3}))
})

test('minted stones are not the number of times a vein was mined',()=>{
  const r={pool_id:pool,qty:3,action:'harvest',stock_left:5,stones_minted:12}
  for(const {field,b} of [take(r),event('harvest_finished',r)]){
    assert.equal(b.confirmed,true)
    assert.equal(field.word,'灵石+12')
    assert.equal(field.value,'余量 5')
  }
  const started=event('harvest_started',{pool_id:pool,item,qty:6})
  quiet(started)
  assert.equal(started.b.pending,true)
  assert.equal(started.c.detail,'采集中')
})

test('empty, interrupted and stopped harvests cannot inherit the requested quantity',()=>{
  for(const x of [event('harvest_empty'),event('harvest_interrupted'),take({busted:true,item,qty:3}),
    event('harvest_finished',{last_harvest:{item,qty:4,interrupted:true}})]){
    quiet(x)
    assert.equal(x.b.failed,true)
    assert.doesNotMatch(JSON.stringify(x.c),/完工|×/)
  }
  const partial=take({interrupted:true,item:{...item,gained_qty:2},qty:7})
  quiet(partial)
  assert.equal(partial.field.value,'灵草 ×2')
})

test('a last_harvest belongs to a completion or matching job, not the next order',()=>{
  const last_harvest={...crop,job_id:'before'}
  for(const x of [order('train',{action:'stop'},{last_harvest}),take({last_harvest}),
    take({last_harvest,job_id:'after',gathering:true}),order('take',{target_id:'it_stone'},{picked:true,last_harvest})]){
    assert.equal(x.b.prizes.length,0)
    assert.doesNotMatch(JSON.stringify(x.c),/灵草/)
  }
  assert.equal(take({last_harvest,job_id:'before'}).field.value,'普通灵草 ×3')
  assert.equal(event('harvest_finished',{last_harvest}).field.value,'普通灵草 ×3')
  assert.equal(event('harvest_finished',{last_harvest,job_id:'different'}).field,undefined)
  assert.equal(take({last_harvest,item:{name:'铜矿',gained_qty:2}}).field.word,'铜矿 ×2')
})

test('a bag entry can name a stack but cannot supply an award quantity',()=>{
  const pocket={self,get:id=>({id,name:'茶叶',gained_qty:99,qty:0})}
  const shot=compose({actor_id:self,kind:'face_give',target_id:other,ref:{item:{id:'tea'},qty:2}},pocket)
  assert.equal(shot.beats[0].confirmed,true)
  assert.equal(actionWords(shot,shot.beats[0],self).field.word,'茶叶 ×2')
})

test('an asking price, proposed transfer or bid is never credited as income',()=>{
  for(const action of ['npc_buy','npc_sell']){
    const quote=trade(action,{price:8,qty:3})
    quiet(quote)
    assert.equal(quote.c.detail,'价格 8 灵石')
    quiet(trade(action,{total_price:12,qty:3,pending:true,settled:false}))
    quiet(trade(action,{total_price:12,qty:3,success:false}))
  }
  const deposit=order('join',{action:'deposit',stones:8},{ok:true})
  assert.equal(deposit.c.detail,'拟存 8 灵石')
  const bid=order('contract',{action:'bid',amount:7},{ok:true})
  assert.equal(bid.c.detail,'7 灵石')
  const offer=order('trade',{action:'offer',my_stones:7,want_stones:12},{success:true,item})
  assert.equal(offer.c.detail,'拟付 7 灵石 · 求 12 灵石')
  for(const x of [deposit,bid,offer])assert.equal(x.field,undefined)
})

test('buy and sell totals have opposite directions, settlement is distinct from a new offer',()=>{
  const bought=trade('npc_buy',{bought:true,qty:11,gained_qty:2,price:8,total_price:16,item})
  assert.equal(bought.field.word,'实付 16 灵石')
  assert.equal(bought.field.value,'灵草 ×2')
  assert.equal(bought.field.tone,'silver')
  assert.equal(bought.c.actor,'向道友')
  assert.notEqual(bought.c.subject,names.visitor)
  const sold=trade('npc_sell',{sold:true,qty:3,total_price:24})
  assert.equal(sold.field.word,'实收 24 灵石')
  assert.equal(sold.field.tone,'gain')
  const done=event('trade_completed',{item,qty:2,price:15},{body:{action:'offer'}})
  assert.equal(done.c.what,'交割')
  assert.equal(done.c.detail,'价格 15 灵石')
  assert.notEqual(done.field?.tone,'gain')
})

test('the receiver gets the gift caption, never a counterfeit prize named after the player',()=>{
  const received=event('face_give',{item,qty:3},{actor_id:other,target_id:self})
  assert.equal(received.c.actor,names.visitor)
  assert.equal(received.field.role,'target')
  assert.equal(received.field.word,'灵草 ×3')
  const explicit=event('face_give',{item,from_id:other,to_id:self},{actor_id:undefined})
  assert.equal(explicit.b.actor,other)
  assert.equal(explicit.b.target,self)
  assert.equal(event('face_give',{},{actor_id:other,target_id:self}).field,undefined)
  const body={target_id:other,item_id:'tea',qty:10}
  quiet(order('give',body,{}))
  quiet(order('give',body,{ok:true,item}))
  assert.equal(order('give',body,{given:true}).field.word,'灵茶')
  assert.equal(order('give',body,{given:true,qty:10,gained_qty:2,item}).field.word,'灵草 ×2')
  quiet(order('train',{action:'impart',target_id:other,manual_id:'sutra'},{ok:true}))
  assert.equal(event('manual_imparted',{manual_id:'sutra'},{actor_id:other,target_id:self}).field.word,'观水诀')
})

test('craft refusals, zero output and a real blast are different outcomes',()=>{
  for(const r of [{item,forming:true},{ok:true,item,receipt:{success:false}},
    {pending:true,data:{item}},{item:{...item,gained_qty:0},quality:'fine'},{item,botched:true}]){
    quiet(brew(r))
  }
  assert.equal(brew({result:{exploded:true,item}}).c.what,'炸炉')
  assert.equal(stage({source:'action',path:'make',body:{mode:'brew'},result:{success:false},failed:true}).field.word,'未成')
  assert.equal(stage({source:'action',path:'make',body:{mode:'brew'},result:{item},failed:true,rejected:true}).c.detail,'未执行')
  assert.equal(event('make_brew_exploded',{item},{path:'make',body:{mode:'brew'}}).c.what,'炸炉')
  assert.notEqual(event('craft_failed',{failed:true}).c.what,'炸炉')
  assert.equal(event('make_brew_failed',{}).c.what,'炼丹')
  const damaged=brew({item,tool_broken:true,quality:'fine'})
  assert.equal(damaged.field.word,'灵草')
  assert.equal(damaged.c.detail,'器具损坏')
})

test('construction, placement, interrupted study and previews need their own results',()=>{
  const draft=order('build',{kind:'garden'},{under_construction:true,built:false})
  quiet(draft)
  assert.equal(draft.c.detail,'施工中')
  assert.equal(order('build',{kind:'garden'},{built:true}).field.word,'建成')
  assert.equal(event('building_finished',{kind:'garden'}).c.what,'竣工')
  quiet(order('use',{mode:'array'},{receipt:{placed:false}}))
  assert.equal(event('meditation_finished',{qi_gained:8}).field.word,'修为+8')
  assert.equal(event('meditation_interrupted',{qi_gained:8}).field.word,'中断')
  assert.equal(order('train',{action:'stop'},{qi_gained:-6}).field.tone,'warning')
  const breakthrough={action:'breakthrough'}
  quiet(order('train',breakthrough,{ok:true}))
  assert.equal(order('train',breakthrough,{breakthrough:true}).field.word,'突破成功')
  assert.equal(order('train',breakthrough,{result:{trial_interrupted:true}}).field.word,'中断')
  const preview=order('train',{...breakthrough,preview:true},{breakthrough:true,qi_gained:6})
  quiet(preview)
  assert.equal(preview.field,undefined)
  assert.deepEqual(preview.b.details,[])
})

// Run the real receipt and snapshot listeners with fictional state. Their
// event sink records whether a result was archived or animated live.
const witness=new vm.Script(readFileSync(new URL('../src/static/witness.js',import.meta.url),'utf8')
  .replace(/^\s*import [^\n]+$/gm,'').replace(/^export /gm,''),{filename:'witness.js'})
function observer(){
  const calls=[],listeners={},on=(key,f)=>listeners[key]=f,noop=()=>{}
  const S={me:{id:self},world:{},initial:true,playing:true,d:{},zone:'z',events:[],names:new Map()}
  const document={hidden:false,addEventListener:noop}
  const node=()=>({dataset:{},replaceChildren:noop,setAttribute:noop})
  function events(rows,live){
    for(const e of rows){calls.push({e,live});S.events.unshift(e)}
    listeners.history()
  }
  witness.runInNewContext({S,document,on,events,emit:noop,btn:node,h:node,setInterval:noop,plain:String,limit:s=>s,
    newHarvest,harvestStacks,isFailure,inProgress,workFacts,workIntent,workLots,lotTitle,stockChanges:()=>[],pilot:{current:noop},receiptRound:noop,eventRound:noop,involves})
  return {calls,document,
    order:(path,body,data)=>listeners.receipt({id:self,path,body,data}),
    world:d=>{
      const previous=S.d
      S.d=d
      listeners.me({previous,before:S.me})
    }}
}
test('delayed snapshot after unrelated work keeps a separate harvest and does not replay it',()=>{
  const o=observer(),last_harvest={...crop,job_id:'first'}
  o.order('train',{action:'stop'},{last_harvest})
  assert.equal(stage(o.calls[0].e).b.prizes.length,0)
  o.world({last_harvest})
  assert.equal(o.calls[1].e.kind,'harvest_finished')
  assert.match(o.calls[1].e.summary,/灵草 ×1 · 普通灵草 ×3/)
  assert.equal(o.calls[1].live,true)
  o.world({last_harvest:{...last_harvest,seconds_left:0}})
  o.world({})
  o.world({last_harvest})
  assert.equal(o.calls.length,2)
  o.world({last_harvest:{...last_harvest,job_id:'next'}})
  assert.equal(o.calls.length,3)
})
test('a direct completed receipt, a pending job and a later harvest are not interchangeable',()=>{
  const o=observer()
  const first={...crop,job_id:'one'}
  o.order('take',{target_id:pool,qty:10},first)
  assert.doesNotMatch(o.calls[0].e.summary,/灵草 ×4/)
  o.world({last_harvest:first})
  assert.equal(o.calls.length,1)
  o.order('take',{target_id:pool,qty:7},{job_id:'two',gathering:true,last_harvest:first})
  assert.equal(o.calls[1].e.pending,true)
  quiet(stage(o.calls[1].e))
  o.world({last_harvest:{...crop,job_id:'two'}})
  assert.equal(o.calls.length,3)
  assert.equal(o.calls[2].e.title,'采收完成')
})
test('an interrupted, empty or failed snapshot never announces a successful harvest',()=>{
  for(const state of [{empty:true},{interrupted:true},{busted:true},{failed:true}]){
    const o=observer(),last_harvest={job_id:'one',item,qty:9,...state}
    o.world({last_harvest})
    assert.equal(o.calls.length,1)
    assert.equal(o.calls[0].e.failed,true)
    assert.doesNotMatch(o.calls[0].e.summary,/采收完成|×9/)
    quiet(stage(o.calls[0].e))
    o.world({last_harvest})
    assert.equal(o.calls.length,1)
  }
  const unnamed=observer()
  unnamed.world({last_harvest:{failed:true}})
  assert.equal(unnamed.calls.length,0)
  unnamed.world({last_harvest:{failed:true,qty:4}})
  assert.equal(unnamed.calls[0].e.kind,'harvest_failed')
})
test('a hidden completion is archived exactly once, not reintroduced when returning',()=>{
  const o=observer(),last_harvest={job_id:'old',stones_minted:14,qty:3}
  o.document.hidden=true
  o.world({last_harvest})
  o.document.hidden=false
  o.world({last_harvest})
  assert.equal(o.calls.length,1)
  assert.equal(o.calls[0].live,false)
  assert.match(o.calls[0].e.summary,/灵石\+14/)
})
test('a previous pickup cannot cover the start of gathering, its own pending receipt can',()=>{
  const a=observer(),b=observer(),gathering={job_id:'flower'}
  a.order('take',{target_id:'it_tea'},{picked:true,item})
  a.world({gathering})
  assert.equal(a.calls[1].e.kind,'harvest_started')
  b.order('take',{target_id:pool},{gathering})
  b.world({gathering})
  assert.equal(b.calls.length,1)
  b.world({last_harvest:{...gathering,gathering:true}})
  b.world({last_harvest:{...gathering,...crop}})
  assert.equal(b.calls[1].e.kind,'harvest_finished')
})
