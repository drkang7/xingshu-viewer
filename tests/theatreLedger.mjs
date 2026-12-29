// A disk-free simulation of both event routes. Only local source files are
// read. Network, clocks, the two displays and the stream all live in memory.
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {EventLedger,eventRound,receiptRound,involves} from '../src/static/eventLedger.js'
import {unsuccessful as isFailure,inProgress,workFacts,workIntent,workLots,lotTitle} from '../src/static/settlement.js'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
const load=name=>readFileSync(new URL('../src/static/'+name+'.js',import.meta.url),'utf8')
  .replace(/^\s*import [^\n]+$/gm,'').replace(/^export /gm,'')
const dataScript=new vm.Script('(()=>{'+load('data')+'\nreturn {events,connect,resetEpoch}})()',{filename:'data.js'})
const watchScript=new vm.Script('(()=>{'+load('witness')+'\n})()',{filename:'witness.js'})
const world=(id=9)=>({id,kind:'face_give',actor_id:'p_a',target_id:'p_b',zone_id:'z',summary:'交付物品'})
function rig(){
  const S={me:{id:'p_a'},world:{},zone:'z',epoch:'one',d:{},names:new Map(),self:{},
    events:[],bad:new Set(),seen:new Set(),messages:new Map(),unread:new Set(),initial:true,
    detail:new Map(),detailsAt:new Map(),playing:true,identitySerial:0}
  const listeners=new Map(),events=[],details=[],queue=new CutQueue(),streams=[]
  const on=(k,fn)=>listeners.set(k,[...(listeners.get(k)||[]),fn])
  const emit=(k,v)=>{for(const f of listeners.get(k)||[])f(v)}
  const noop=()=>{},node=()=>({append:noop,dataset:{},setAttribute:noop,replaceChildren:noop})
  class EventSource {
    handlers={}
    constructor(){streams.push(this)}
    addEventListener(k,f){this.handlers[k]=f}
    close(){this.closed=true}
    deliver(obj){this.handlers.world_event({data:JSON.stringify(obj)})}
  }
  const ctx=vm.createContext({S,EventLedger,eventRound,receiptRound,involves,isFailure,inProgress,workFacts,workIntent,workLots,lotTitle,emit,on,EventSource,AbortController,
    setInterval:noop,setTimeout:noop,clearTimeout:noop,document:{hidden:false,addEventListener:noop},
    fetch:()=>new Promise(()=>{}),h:node,btn:node,plain:String,limit:x=>x,parseTime:()=>0,identity:x=>x,
    indexManualArt:noop,stockChanges:()=>[],newHarvest:()=>false,here:()=>({}),
    pilot:{current:noop,resource:()=>new Promise(()=>{}),auto:false}})
  Object.assign(ctx,dataScript.runInContext(ctx))
  watchScript.runInContext(ctx)
  const add=(e,history)=>{
    history.push(e)
    queue.push(compose(e,{self:S.me.id}),100*(events.length+details.length))
  }
  on('event',e=>add(e,events))
  on('eventDetail',e=>add(e,details))
  return {S,emit,ctx,events,details,queue,streams,
    feed:(v,live=true)=>ctx.events([v],live),
    receipt:(data,path='give',body={target_id:'p_b'},id='p_a')=>emit('receipt',{id,path,body,data}),
    snapshot:(d,previous={})=>{
      S.d={zone:{id:S.zone},...d}
      emit('me',{before:S.me,previous:{zone:{id:S.zone},...previous}})
    }}
}

for(const reverse of [false,true]){
  const a=rig()
  const give=()=>a.receipt({receipt_event_id:9,item:{key:'tea',name:'灵茶'}})
  const incoming=()=>a.feed(world())
  for(const f of reverse?[give,incoming]:[incoming,give])f()
  a.feed(world('9'));a.feed(world(),false)
  assert.equal(a.S.events.length,1)
  assert.equal(a.events.length,1)
  assert.equal(a.queue.queue.length,0)
  const [row]=a.S.events
  assert.equal(row.kind,'face_give')
  assert.equal(String(row.id),'9')
  assert.equal(row.result.item.key,'tea')
  assert.equal(row.source,'action')
  assert.equal(row.path,'give')
  a.receipt({receipt_event_id:11})
  assert.equal(a.S.events.length,2,'same target and contents do not identify a receipt')
  const b=rig()
  const say=()=>b.receipt({message_id:23},'say',{channel:'dm',text:'此处不进纪事'})
  const dm=()=>b.feed({...world(12),kind:'say_dm',ref:{message_id:'23'}})
  for(const f of reverse?[dm,say]:[say,dm])f()
  assert.equal(b.S.events.length,1)
  assert.equal(b.events.length,1)
  assert.equal(b.S.events[0].body.text,undefined)
  b.receipt({message_id:81},'say',{channel:'anonymous_board',text:'不可复制'})
  b.feed({id:91,kind:'say_board',anonymous:true,ref:{message_id:81}})
  const hidden=b.S.events.find(e=>e.id===91)
  assert.equal(hidden.actor_id,undefined)
  assert.equal(hidden.target_id,undefined)
  assert.ok(!JSON.stringify(hidden).includes('不可复制'))
}
{
  const h=rig()
  h.feed(world(),false)
  assert.equal(h.events.length,0,'history is silent')
  h.feed(world());h.feed(world())
  assert.equal(h.events.length,1,'a pre-existing snapshot cannot swallow the live notice')
  assert.equal(h.S.events.length,1)
  h.feed(world(13),false)
  h.receipt({receipt_event_id:13})
  assert.equal(h.S.events.length,2)
  assert.equal(h.events.length,2)
}
const round={round:3,combat_id:'arena',actions:[
  {id:'p_a',mode:'hunt',targets:['wolf'],hits:[{target:'wolf',impact:.3}]},
  {id:'wolf',mode:'pounce',hits:[{target:'p_a',blocked:true,impact:0}]}],finished:true}
const report=shape=>shape==='combat'?{combat:{id:'arena',last_round:round}}:{[shape]:round}
for(const shape of ['round_report','last_round','combat'])for(const reverse of [false,true]){
  const a=rig()
  const snap=()=>a.snapshot({last_round:round})
  const receipt=()=>a.receipt({...report(shape),won:true,loot_stones:30},'fight',{mode:'hunt',target_id:'wolf'})
  for(const f of reverse?[snap,receipt]:[receipt,snap])f()
  assert.equal(a.events.length,1)
  assert.equal(a.details.length,reverse?1:0)
  assert.equal(a.S.events.length,1)
  const [row]=a.S.events
  assert.equal(row.source,'action');assert.equal(row.result.won,true)
  assert.equal(row.result.loot_stones,30)
  assert.equal(a.queue.queue.length,0)
  const cuts=a.queue.current.beats
  assert.equal(cuts.filter(b=>b.hit).length,2,'do not repeat attacks on receipt enrichment')
  assert.equal(cuts.at(-1).won,true)
  assert.ok(cuts.at(-1).details.some(t=>t.includes('30')))
}
{
  const a=rig()
  a.snapshot({last_round:round})
  for(let t=3000;t<15000;t+=3000)a.queue.step(t)
  assert.ok(!a.queue.current)
  a.receipt({round_report:round,won:false},'fight',{mode:'hunt'})
  assert.equal(a.queue.current.beats.length,1)
  assert.equal(a.queue.current.beats[0].key,'combat_end')
  assert.equal(a.queue.current.beats[0].won,false)
}
{
  const a=rig()
  a.snapshot({combat:{id:'arena',last_round:round}})
  a.feed({...world(83),kind:'combat_ended'},false)
  a.receipt({round_report:round,won:true,receipt_event_id:83},'fight',{mode:'hunt'})
  assert.equal(a.S.events.length,1,'late receipt joins an observation with a public event')
  a.snapshot({last_round:{...round,combat_id:'other'}},{last_round:round})
  assert.equal(a.S.events.length,2,'different fights may have identical actions')
}
{
  const a=rig()
  a.S.playing=false
  a.ctx.connect();const old=a.streams[0]
  old.deliver(world(200))
  a.receipt({receipt_event_id:11})
  assert.equal(a.S.events.length,1,'spectator ignores manual receipts')
  a.emit('changeView')
  assert.ok(old.closed)
  a.S.me={id:'p_b'};a.S.playing=true;a.S.epoch='one'
  old.deliver(world(201))
  a.receipt({receipt_event_id:202})
  assert.equal(a.S.events.length,0,'a disconnected stream and previous actor cannot deliver')
  a.receipt({receipt_event_id:200},'take',{},'p_b')
  assert.equal(a.events.length,2)
  assert.equal(a.S.events[0].actor_id,'p_b')
  a.ctx.resetEpoch();a.S.epoch='two'
  a.receipt({receipt_event_id:200},'take',{},'p_b')
  assert.equal(a.S.events.length,1)
  assert.equal(a.events.length,3,'server IDs can recur in another world')
}
console.log('Ledger OK: both feed orders, live after history, three report shapes, late settlement, role and epoch isolation')
