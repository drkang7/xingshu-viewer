// Acknowledgements, world updates and their replay all stay in memory.
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventLedger} from '../src/static/eventLedger.js'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
import {actionWords} from '../src/static/theatreWords.js'
import {paintAction} from '../src/static/theatreRites.js'

const body={action:'accept',soul:true,trade_id:'x'}
const local={id:'r',source:'action',kind:'trade_accept',path:'trade',body,pending:true,result:{receipt_event_id:10}}
const world={id:10,kind:'trade_accepted',ref:{settled:true,party_a:'b',party_b:'c',soul:true}}
const self='c',names={b:'乙',c:'丙'}
const stage=e=>compose(e,{self})
function read(shot){
  const b=shot.beats[0]
  return {b,words:actionWords(shot,b,self,k=>names[k])}
}
function play(...events){
  const ledger=new EventLedger(),queue=new CutQueue(),notices=[]
  let rows=[]
  const input=structuredClone(events)
  for(const [i,e] of input.entries()){
    const r=ledger.ingest([e],true,()=>0)
    if(r.rows)rows=r.rows
    for(const [name,row] of r.notices){
      notices.push(name)
      queue.push(stage(row),i*100)
    }
  }
  assert.deepEqual(input,events)
  return {rows,notices,queue,...read(stage(rows[0]))}
}

test('a matching settlement replaces waiting in both arrival orders and in the running cut',()=>{
  for(const [intent,key] of [['soul','soul_enter'],['heal','give_heal'],['inscribe','use_inscribe']]){
    const ack={...local,body:{action:'accept',trade_id:'x',[intent]:true}}
    const final={...world,ref:{party_a:'b',party_b:'c',settled:true,[intent]:true}}
    assert.equal(play(ack).words.detail,'待交割')
    for(const pair of [[ack,final],[final,ack]]){
      const {rows,queue,notices,b,words}=play(...pair,ack,final)
      assert.equal(rows.length,1)
      assert.deepEqual(notices,['event','eventDetail'])
      assert.equal(queue.queue.length,0)
      assert.equal(read(queue.current).b.key,key)
      assert.deepEqual([b.key,b.confirmed,b.pending,b.failed],[key,true,false,false])
      assert.equal(b.actor,intent==='soul'?'c':'b')
      assert.equal(b.target,intent==='soul'?'b':'c')
      assert.notEqual(words.detail,'待交割')
      assert.deepEqual(b.prizes,[])
      assert.equal(words.field,undefined)
    }
  }
})

test('unrelated IDs, different requests, open and untyped receipts keep the original wait',()=>{
  const unrelated=play(local,{...world,id:11})
  assert.equal(unrelated.rows.length,2)
  assert.equal(unrelated.b.pending,true)
  for(const e of [
    {...world,kind:'give_received'},{...world,ref:{settled:true,trade_id:'y'}},
    {...world,ref:{settled:true,heal:true}},{...world,ref:{settled:true,status:'open'}},
    {...world,ref:{pending:true,settled:true}},{...world,pending:true},
    {...world,ref:{}},{...world,kind:'trade_accept',ref:{success:true},summary:'已交割'}
  ]){
    const {b,words}=play(local,e)
    assert.equal(b.pending,true,JSON.stringify(e))
    assert.equal(words.detail,'待交割')
    assert.equal(words.field,undefined)
  }
})

test('an old open status and a proposed stack never overwrite settlement or become an award',()=>{
  const terms={receipt_event_id:'10',pending:true,status:'open',success:true,settled:false,
    trade:{id:'x',status:'pending'},item:{id:'tea',name:'灵茶',qty:30},qty:7}
  for(const result of [terms,{pending:true,data:terms}]){
    const ack={...local,result}
    const {b,words,queue,notices}=play(ack,world)
    assert.equal(b.key,'soul_enter')
    assert.equal(b.pending,false)
    assert.deepEqual(b.prizes,[])
    assert.equal(words.field,undefined)
    assert.deepEqual(notices,['event','eventDetail'])
    assert.equal(read(queue.current).b.key,'soul_enter')
    const plain={...ack,body:{action:'accept',trade_id:'x'}}
    const accepted=play(plain,{id:10,kind:'trade_accepted',ref:{}})
    assert.equal(accepted.words.field,undefined)
    assert.deepEqual(accepted.b.prizes,[])
  }
})

test('rejection, cancellation and stale proposal updates cannot claim a delivery or re-open a final trade',()=>{
  for(const notice of [
    {id:10,kind:'trade_cancelled'},{id:10,kind:'trade_accepted',ref:{status:'rejected'}},
    {id:10,kind:'trade_accepted',result:{ok:false,data:{settled:true,soul:true}}}
  ]){
    const {b,words,queue}=play(local,notice,local)
    assert.ok(b.failed&&!b.confirmed&&!b.pending)
    assert.ok(read(queue.current).b.failed)
    assert.notEqual(words.field?.tone,'gain')
  }
  const open={id:10,kind:'trade_accepted',ref:{pending:true,trade:{id:'x',status:'open'}}}
  for(const rows of [[local,open,world,open],[world,open,local,open]]){
    const x=play(...rows)
    assert.equal(x.b.key,'soul_enter')
    assert.ok(x.b.confirmed&&!x.b.pending)
  }
})

const cargo={key:'tea_leaf',name:'灵茶',qty:87}
test('a late delivery flag refreshes the visible cut but a different proposal cannot donate one',()=>{
  const ack={...local,body:{action:'accept',trade_id:'x'}}
  const quote={id:10,kind:'trade_accepted',ref:{trade_id:'x',settled:true,item:cargo,party_a:'b',party_b:'c'}}
  const paid={id:10,kind:'trade_accepted',ref:{trade_id:'x',received:true}}
  const wrong={id:10,kind:'trade_accepted',ref:{trade_id:'y',received:true,status:'rejected'}}
  const pending=play(ack,wrong)
  assert.ok(pending.b.pending&&!pending.b.failed)
  assert.equal(play(ack,quote,wrong).words.field,undefined)
  const got=play(ack,wrong,quote,paid,paid,wrong)
  assert.deepEqual(got.notices,['event','eventDetail','eventDetail'])
  assert.deepEqual([got.b.actor,got.b.target],['c','b'])
  assert.equal(got.words.field.item.key,'tea_leaf')
  assert.equal(read(got.queue.current).words.field.role,'actor')
  assert.equal(got.queue.queue.length,0)
})
test('party identifiers establish a counterpart without inventing a payment',()=>{
  const e={id:10,kind:'trade_accepted',ref:{trade:{party_a:'b',party_b:'c'},item:cargo}}
  const {b,words}=read(stage(e))
  assert.deepEqual([b.actor,b.target],['c','b'])
  assert.equal(words.field,undefined)
  const hidden=read(stage({...e,anonymous:true})).b
  assert.equal(hidden.actor+hidden.target,'')
  const unknown=read(stage({...e,actor_id:'other'})).b
  assert.equal(unknown.target,'')
  const incoming=read(stage({...e,actor_id:'c',ref:{from_id:'b',to_id:'c',item:cargo,received:true}}))
  assert.deepEqual([incoming.b.actor,incoming.b.target,incoming.words.field.role],['c','b','actor'])
})
const trade=(ref,extra={})=>({id:10,actor_id:'c',target_id:'b',kind:'trade_accepted',ref:{settled:true,...ref},...extra})
test('bare goods are props on peer and service receipts, never a receipt for the stack',()=>{
  for(const kind of ['trade_accepted','trade_completed','trade_settled'])for(const fields of [
    {},{soul:true},{heal:true},{inscribe:true}
  ]){
    const {b,words}=read(stage(trade({item:cargo,party_a:'b',party_b:'c',...fields},{kind})))
    assert.equal(b.item.key,cargo.key)
    assert.deepEqual(b.prizes,[])
    assert.equal(words.field,undefined)
    assert.equal(b.tradeRecipient,'')
  }
  for(const ref of [{price:5,qty:2},{stones:72},{total_price:7},{item:cargo,received:true,to_id:'other'},
    {received:true,item:cargo,gained_qty:0},{item:cargo,received:true,trade_id:'other'}]){
    const {words,b}=read(stage(trade(ref,{body:{action:'accept',trade_id:'x'}})))
    assert.equal(words.field,undefined)
    assert.deepEqual(b.prizes,[])
  }
  const contract=read(stage(trade({price:5,item:cargo},{kind:'contract_settled'})))
  assert.equal(contract.b.family,'market')
  assert.equal(contract.words.field,undefined)
  assert.equal(contract.words.detail,'价格 5 灵石')
})

test('the credited side, amount and unit match the receipt, never the listed inventory or bid',()=>{
  const ledger=ref=>read(stage(trade(ref)))
  const incoming=ledger({item:cargo,gained_qty:2,price:4})
  assert.equal(incoming.words.detail,'价格 4 灵石')
  assert.equal(incoming.words.field.word,'灵茶 ×2')
  assert.equal(incoming.words.field.role,'actor')
  assert.equal(incoming.words.field.item.key,'tea_leaf')
  const sent=ledger({item:cargo,qty:3,from_id:'c',to_id:'b'})
  assert.equal(sent.words.field.word,'灵茶 ×3')
  assert.equal(sent.words.field.role,'target')
  for(const [r,side] of [[{given:true},'target'],[{received:true},'actor']]){
    const cash=ledger({stones:9,...r})
    assert.deepEqual(cash.b.prizes,[])
    assert.equal(cash.words.field.role,side)
    assert.equal(cash.words.field.word,'实收 9 灵石')
  }
  for(const [action,word] of [['npc_buy','实付 8 灵石'],['npc_sell','实收 8 灵石']]){
    const x=read(stage({source:'action',path:'trade',kind:'trade_'+action,body:{action,partner_id:'b'},
      result:{success:true,item:cargo,total_price:8,qty:2}}))
    assert.equal(x.words.field.word,word)
    assert.equal(x.words.field.value,action==='npc_buy'?'灵茶 ×2':'')
    assert.equal(x.b.item.name,'灵茶')
  }
})

// Two fixed palm positions expose the actual trajectory in the painter.
// No image data or browser is required to observe which hand holds it.
test('the parcel reaches the named palm and a display prop never crosses the gap',t=>{
  const fake={document:{createElement:()=>({getContext:()=>({drawImage(){}})})},
    Image:class{complete=true;naturalWidth=512}}
  for(const [key,value] of Object.entries(fake)){
    const old=globalThis[key]
    globalThis[key]=value
    t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old})
  }
  const hand=x=>({x,y:0,hand:{x,y:-530},chest:{x,y:-751},face:{x,y:-857}})
  function xAt(b,u,sign){
    const moves=[]
    const ctx=new Proxy({globalAlpha:1,getTransform:()=>({a:1,b:0}),translate:x=>moves.push(x),
      createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
    paintAction(ctx,{beat:b,home:{x:0,y:0},h:1000,u,sign,actor:hand(sign*180),target:hand(sign*530)})
    return moves[1]
  }
  for(const sign of [-1,1])for(const [ref,from,to] of [
    [{item:cargo},180,180],[{item:cargo,gained_qty:1},530,180],
    [{item:cargo,from_id:'c',to_id:'b'},180,530],[{stones:3,received:true},530,180]
  ]){
    const {b}=read(stage(trade(ref)))
    assert.equal(xAt(b,.345,sign),from)
    assert.equal(xAt(b,.733,sign),to)
    if(from!==to)assert.ok(Math.abs(xAt(b,.5325,sign)-355)<.01)
  }
})
