// Incoming action tables are fictional. Run with node --test tests/theatreSupplements.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
import {EventLedger} from '../src/static/eventLedger.js'
import {actionWords} from '../src/static/theatreWords.js'
import {prepareHands} from '../src/static/theatreDancer.js'
import {offensive} from '../src/static/theatreFight.js'
import {pose} from '../src/static/theatrePoses.js'

// Use the real per-strike sound score without starting a canvas or playing audio.
const theatre=readFileSync(new URL('../src/static/theatre.js',import.meta.url),'utf8')
const cues=vm.runInNewContext(theatre.slice(theatre.indexOf('function cues(b)'),theatre.indexOf('function combatRole'))+'\ncues',{offensive,pose})
const names={a:'林师兄',b:'杜若',c:'青梧'}
const get=id=>names[id]&&{id,name:names[id]}
const view=e=>compose(e,{self:'c',get})
const report=(actions,id='evt',extra={})=>({id,kind:'combat_round',actor_id:'a',target_id:'b',
  ref:{round_report:{combat_id:'arena',round:1,actions,...extra}}})
const first={id:'c',mode:'attack',hits:[{target:'a',impact:.12}]}
const second={...first,hits:[...first.hits,{target:'b',impact:.40,blocked:true}]}
const reply={id:'a',mode:'strike',hits:[{target:'c',impact:.24}],body_dead:true}
const partial=report([first,reply]),full=report([second,reply])
const banner={id:'banner',kind:'combat_end',actor_id:'c',ref:{combat_id:'arena',round:1,won:true}}
const final=(id='detail',facts={},extra={})=>{
  const e=report([second,reply],id,{finished:true,...extra})
  e.actor_id='c'
  Object.assign(e.ref,facts)
  return e
}
function read(b,s){
  prepareHands(b)
  const word=actionWords(s,b,'c',id=>names[id]).field?.word
  return [b.actor,b.target,b.mode,word,Array.from(cues(b),line=>line[1])]
}
const next=q=>q.step(q.begin+q.duration+1)
function remaining(q,now){
  const out=[]
  for(let f=q.step(now);f;f=next(q)){
    assert.ok(out.length<25,'the queue must drain')
    out.push(f.beat)
  }
  return out
}
function enrich(a,b){
  const book=new EventLedger(),q=new CutQueue()
  const add=e=>book.ingest([e],true,()=>0).notices
  assert.ok(q.push(view(add(a)[0][1]),0))
  const f=q.step(10),updates=add(b)
  assert.deepEqual(updates.map(x=>x[0]),['eventDetail'])
  const update=updates[0][1]
  assert.ok(q.push(view(update),120))
  assert.deepEqual(add(b),[])
  assert.equal(q.push(view(update),125),false)
  const after=q.step(130)
  assert.equal(after.run,f.run)
  assert.equal(after.duration,f.duration)
  assert.equal(after.u,130/f.duration)
  return {q,f,after,book:view(update)}
}

test('a second target enters before the counter and collapse, preserving the first clock',()=>{
  const {q,f,after,book}=enrich(partial,full)
  assert.equal(f.beat,after.beat)
  const live=remaining(q,140).map(b=>read(b,after.shot))
  assert.deepEqual(live,book.beats.map(b=>read(b,book)))
  assert.deepEqual(live,[
    ['c','a','attack','命中',['step','sword','hit']],
    ['c','b','attack','格挡',['step','sword','shield']],
    ['a','c','strike','命中',['step','sword','hit']],
    ['a','','death',undefined,['break','wind']]
  ])
})

test('an explicit hit without impact figures still supplies hit text and sound exactly once',()=>{
  const target={id:'a',mode:'attack',targets:['c']}
  const sparse=report([target]),hit=report([{...target,hits:[{target:'c'}]}])
  const {q,f,after}=enrich(sparse,hit)
  assert.deepEqual(read(f.beat,f.shot).slice(3),[undefined,['step','sword']])
  assert.deepEqual(read(after.beat,after.shot).slice(3),['命中',['step','sword','hit']])
  assert.equal(after.beat.impact,undefined)
  assert.equal(q.push(view(sparse),150),false)
  assert.equal(next(q),undefined)
})

test('later than the counter, collapse or exit: never backfill an earlier attack on stage',()=>{
  for(const reached of [1,2,3]){
    const q=new CutQueue()
    q.push(view(partial),0)
    q.step(10)
    for(let n=0;n<reached;n++)next(q)
    const now=q.last+10
    assert.equal(q.push(view(full),now),false)
    assert.deepEqual(remaining(q,now).map(b=>b.mode),['attack','strike','death'].slice(reached))
    assert.ok(q.push(view(full),q.last+20,true))
    assert.deepEqual(remaining(q,q.last+30).map(b=>b.target),['a','b','c',''])
  }
})

test('multiple strikes against one target retain the identified impact and only future strikes',()=>{
  const blows=(...v)=>view(report([{...first,hits:v.map(impact=>({target:'a',impact}))}]))
  for(const started of [true,false]){
    const q=new CutQueue()
    q.push(blows(.3),0)
    if(started)q.step(5)
    assert.ok(q.push(blows(.1,.3,.5),10))
    assert.equal(q.duration,blows(...(started?[.3]:[.1,.3,.5])).beats[0].duration)
    assert.deepEqual(remaining(q,15).map(b=>b.impact),started?[.3,.5]:[.1,.3,.5])
  }
})

test('an overlapping fragment cannot invent the position of its unmatched strikes',()=>{
  const q=new CutQueue()
  q.push(view(partial),0)
  q.step(5)
  const fragment=report([second,{...first,hits:[{target:'b'},{target:'a'}]}])
  assert.equal(q.push(view(fragment),20),false)
  assert.deepEqual(remaining(q,30).map(b=>b.target),['a','c',''])
})

test('public verdict followed by private full report cannot produce a second duel',()=>{
  for(const held of [true,false])for(const sameId of [true,false]){
    const q=new CutQueue(),id=sameId?banner.id:'private'
    q.push(view(banner),0)
    const f=q.step(5)
    assert.equal(f.beat.label,'交锋胜利')
    if(held)next(q)
    const now=q.last+20
    assert.equal(q.push(view(final(id)),now),false)
    assert.ok(q.push(view(final(id,{won:true,loot_stones:14})),now+5))
    assert.equal(q.push(view(final(id,{won:true,loot_stones:14})),now+6),false)
    const out=remaining(q,now+10)
    assert.deepEqual(out.map(b=>[b.key,b.label,b.details]),[['combat_end','交锋胜利',['灵石+14']]])
    assert.equal(q.push(view(full),q.last+10),false)
    assert.ok(q.push(view(full),q.last+20,true))
    assert.equal(remaining(q,q.last+30).length,4)
  }
})

test('a final verdict closes earlier rounds and unknown-round supplements only in its own fight',()=>{
  const q=new CutQueue()
  q.push(view({...banner,ref:{...banner.ref,round:2}}),0)
  q.step(10)
  assert.equal(q.push(view(final('older',{won:true,loot_stones:2})),20),false)
  assert.equal(q.push(view(report([first],'unmarked',{round:undefined})),25),false)
  assert.ok(q.push(view(report([first],banner.id,{round:3})),30))
  assert.equal(next(q).shot.round,3)
  assert.ok(q.push(view(report([first],banner.id,{combat_id:'other'})),q.last+10))
  assert.equal(next(q).shot.combatId,'other')
  q.reset()
  assert.ok(q.push(view(full),0))
  assert.equal(q.step(10).beat.mode,'attack')
})

test('a same-packet verdict with no encounter id still suppresses its own delayed motions',()=>{
  const q=new CutQueue()
  q.push(view({...banner,ref:{won:true}}),0)
  q.step(10)
  assert.equal(q.push(view(final(banner.id,{}, {combat_id:undefined})),100),false)
  assert.equal(next(q),undefined)
  assert.ok(q.push(view(report([first],'other',{combat_id:undefined})),q.last+10))
  assert.equal(q.step(q.last+10).beat.mode,'attack')
})

test('two messages within one frame agree in either order and keep exactly one closing beat',()=>{
  for(const rows of [[banner,full],[full,banner],[banner,final('other',{won:true,loot_stones:14})],
    [final('other',{won:true,loot_stones:14}),banner]]){
    const q=new CutQueue()
    q.push(view(rows[0]),0)
    q.push(view(rows[1]),3)
    const out=remaining(q,10)
    assert.deepEqual(out.map(b=>b.key),['fight_attack','fight_attack','fight_strike','combat_death','combat_end'])
    assert.equal(out.at(-1).label,'交锋胜利')
    assert.deepEqual(out.at(-1).details,rows.includes(full)?[]:['灵石+14'])
    assert.equal(q.push(view(banner),q.last+5),false)
  }
})

test('a supplement to a waiting round keeps the full order and does not rewind its predecessor',()=>{
  const q=new CutQueue()
  q.push(view(report([first],'open',{round:0})),0)
  const opening=q.step(5)
  q.push(view(partial),10)
  assert.ok(q.push(view(full),20))
  assert.equal(q.step(25).beat,opening.beat)
  assert.deepEqual(remaining(q,30).map(b=>b.target),['a','a','b','c',''])
})

test('late unshown verdicts expose rewards but cannot bring back a finished attack',()=>{
  const q=new CutQueue()
  q.push(view(partial),0)
  remaining(q,5)
  const at=q.last
  assert.ok(q.push(view(banner),at+5))
  assert.ok(q.push(view(final('more',{won:true,loot_stones:14})),at+10))
  assert.deepEqual(remaining(q,at+15).map(b=>[b.key,b.details]),[['combat_end',['灵石+14']]])
  assert.equal(q.push(view(final('later',{won:true,loot_stones:14})),q.last+50),false)
})

test('an identifying receipt links a bare public banner to a later snapshot without replays',()=>{
  const q=new CutQueue()
  q.push(view({...banner,ref:{won:true}}),0)
  q.step(5)
  const identified=final('order',{receipt_event_id:banner.id,won:true})
  assert.equal(q.push(view(identified),10),false)
  assert.equal(q.push(view({...final('snapshot',{won:true}),source:'snapshot'}),15),false)
  assert.deepEqual(remaining(q,20).map(b=>b.key),['combat_end'])
  assert.ok(q.push(view(report([first],'new',{round:2})),q.last+10))
})
