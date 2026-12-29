// Synthetic spectator receipts only. Compare live captions, battle book and replay.
import assert from 'node:assert/strict'
import test from 'node:test'
import {battleSnapshot,ticketLines} from '../src/static/battleBook.js'
import {readCombat,playback,verdict,mergeRounds,nameFor,strikeLines,rewards} from '../src/static/battleReport.js'
import {EventLedger,completeActions,receiptRound} from '../src/static/eventLedger.js'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
import {actionWords} from '../src/static/theatreWords.js'

const self='one',ally='two',wolf='wolf',tiger='tiger'
const members=[{id:self,name:'甲'},{id:wolf,name:'灰狼',beast:true},{id:ally,name:'乙'}]
const event=(id,actions,extra={},report={})=>({id,kind:'combat_round',actor_id:self,
  ref:{round_report:{combat_id:'fight',round:1,actions,...report},...extra}})
const read=e=>readCombat(e,self)
const who=row=>(k,fallback)=>nameFor(row,k,self,()=>'',fallback)
const words=(e,get)=>{
  const live=compose(e,{self,get}),lookup=who(read(e))
  return live.beats.map(b=>actionWords(live,b,self,lookup))
}
const both=e=>[e,playback(read(e),self)]
const blow=(target,impact,extra={})=>({id:self,mode:'hunt',targets:[target],hits:[{target,impact}],...extra})

test('a late detail about the second strike never creates a third hit or changes its target',()=>{
  const full=event(1,[blow(wolf,.2),blow(tiger,.34)])
  const note=event(2,[{actor_id:self,manuals:['finish'],hits:[{target_id:tiger,blocked:true}]}])
  for(const order of [[full,note],[note,full]]){
    const stream=new EventLedger().ingest(order,true,()=>0).rows[0]
    const book=mergeRounds([],order.map(read))[0]
    for(const e of [stream,playback(book,self)]){
      const a=receiptRound(e).actions
      assert.deepEqual(a.map(v=>v.hits.length),[1,1])
      assert.deepEqual(a.map(v=>v.hits[0].blocked),[undefined,true])
      assert.deepEqual(a.map(v=>v.manuals),[undefined,['finish']])
      assert.deepEqual(compose(e,{self}).beats.map(b=>b.target),[wolf,tiger])
    }
  }
})

test('duplicate moves and repeated hits survive, with the most specific detail assigned first',()=>{
  const plain=blow(wolf,.2)
  const pair=[plain,blow(tiger,.3)]
  const note=[{id:self,ward:.4},{id:self,targets:[wolf],ward:.7}]
  assert.deepEqual(completeActions(pair,note).map(a=>a.ward),[.7,.4])
  const repeated={...plain,hits:[...plain.hits,...plain.hits,{target:wolf,impact:.3}]}
  const late={id:self,hits:[{target:wolf,impact:.3,blocked:true}]}
  for(const [a,b] of [[repeated,late],[late,repeated]]){
    assert.deepEqual(completeActions([a],[b])[0].hits.map(h=>h.blocked),[undefined,undefined,true])
  }
  assert.equal(completeActions([plain,plain],[plain,plain,plain]).length,3)
  const spells=['one','two'].map(manual=>({...plain,manuals:[manual]}))
  assert.deepEqual(completeActions(spells,[{id:self,manuals:['two'],ward:.1}]).map(a=>a.ward),[undefined,.1])
  const combo=[false,true].map(pursuit=>({...plain,hits:[{target:wolf,pursuit}]}))
  assert.deepEqual(completeActions(combo,[{...combo[1],ward:.1}]).map(a=>a.ward),[undefined,.1])
  const first=event(1,[plain,plain,plain]),second=event(2,[plain,plain])
  for(const order of [[first,second],[second,first]]){
    const ledger=new EventLedger().ingest(order,true,()=>0).rows[0]
    const book=mergeRounds([],order.map(read))[0]
    for(const e of [ledger,playback(book,self)])assert.equal(compose(e,{self}).beats.length,3)
  }
})

test('a quiet third member prevents a false duel verdict, including after combat closes',()=>{
  const last_round={combat_id:'field',round:2,finished:true,
    actions:[blow(wolf,.1),{id:wolf,mode:'pounce',defeated_by:self,ward:0}]}
  const combat={id:'field',zone_id:'field-zone',members,last_round}
  const previous={me:{id:self},world_epoch:'A',combat}
  const now={last_round,world_epoch:'A',zone:{id:'new-zone'}}
  for(const ev of [battleSnapshot({combat},self),battleSnapshot(now,self,previous)]){
    assert.equal(ev.zone_id,'field-zone')
    assert.equal(read(ev).manyParticipants,true)
    for(const e of both(ev)){
      assert.equal(verdict(read(e),self).won,undefined)
      assert.equal(words(e).at(-1).what,'交锋结束')
    }
  }
  for(const old of [undefined,{...previous,me:{id:ally}},{...previous,world_epoch:'B'},
    {...previous,combat:{...combat,id:'unrelated'}}]){
    const ev=battleSnapshot(now,self,old)
    assert.equal(ev.result.combat,undefined)
    assert.equal(ev.zone_id,'new-zone')
    assert.equal(verdict(read(ev),self).won,true)
  }
  const unresolved={last_round:{...last_round,actions:[blow(wolf,.1),{id:wolf,mode:'pounce',ward:0}]}}
  assert.equal(verdict(read(battleSnapshot(unresolved,self)),self).won,undefined)
  assert.equal(battleSnapshot({combat:{...combat,submitted:true}},self),undefined)
})

test('an individual creature name never renames the pack',()=>{
  const pair=[wolf,tiger].map(id=>({id,mode:'pounce',targets:[self]}))
  const pack=[...members,{id:tiger,name:'白虎',beast:true}]
  for(const [e,expected] of [
    [event(1,pair,{beast_name:'白虎',beast_id:tiger},{members:pack}),['灰狼','白虎']],
    [event(2,pair,{beast_name:'白虎',beast_id:tiger}),['','白虎']],
    [event(3,pair,{beast_name:'白虎'}),['','']],
    [event(4,[pair[0]],{beast_name:'灰狼'}),['灰狼','']]
  ]){
    for(const v of both(e)){
      const live=compose(v,{self}),names=new Map(read(v).names)
      assert.deepEqual([wolf,tiger].map(k=>live.known.get(k)?.name||''),expected)
      assert.deepEqual([wolf,tiger].map(k=>names.get(k)||''),expected)
    }
  }
})

test('the guard, the recipient and the attacker remain distinct in a third-party result',()=>{
  const cover={id:self,mode:'guard',targets:[ally]}
  const pounce=h=>({id:wolf,mode:'pounce',targets:[ally],hits:[{target:ally,blocked:true,impact:0,...h}]})
  const attack=pounce({intercepted:{[self]:.09}})
  const result={winner:ally,loser:wolf}
  const ev=event(1,[cover,attack],result,{members,finished:true})
  for(const e of both(ev)){
    const row=read(e),notes=words(e)
    assert.equal(verdict(row,self).won,undefined)
    assert.equal(verdict(row,self).title,'乙胜，灰狼败')
    assert.deepEqual(ticketLines(row,self),['我  援护  乙','灰狼  扑击  乙，我代挡 9%'])
    assert.deepEqual(strikeLines(row.actions[0],who(row)),['援护 乙'])
    assert.equal(notes[0].subject,'乙')
    assert.equal(notes[1].field.word,'我代挡')
    assert.equal(notes.at(-1).what,'乙胜，灰狼败')
  }
  const unknown=event(2,[cover,attack],result,{finished:true})
  assert.equal(verdict(read(unknown),self).title,'交锋结束')
  for(const h of [{intercepted:{[self]:0}},{intercepted:{[self]:.2},evaded:true}]){
    const ignored=event(3,[cover,pounce(h)],{},{members})
    const row=read(ignored)
    assert.equal(ticketLines(row,self).length,1)
    assert.notEqual(words(ignored)[1].field.role,'guard')
    assert.doesNotMatch(strikeLines(row.actions[1],who(row)).join(' '),/代挡/)
  }
  const earlier=blow(wolf,0,{hits:[{target:wolf,evaded:true}]})
  assert.equal(ticketLines(read(event(4,[earlier,cover],{},{members})),self)[0],'我  援护  乙')
  const implicit=pounce({target:undefined,intercepted:{[self]:.09}})
  assert.equal(ticketLines(read(event(5,[cover,implicit],{},{members})),self)[1],'灰狼  扑击  乙，我代挡 9%')
})

test('a separately named winner retracts a provisional duel without restarting the moves',()=>{
  const actions=[blow(wolf,.2),{id:wolf,mode:'pounce',defeated_by:self}]
  const open=event(1,actions,{},{finished:true})
  const final=event(2,actions,{winner:{id:ally,name:'乙'},loser:{id:wolf,name:'灰狼'}},{finished:true})
  const q=new CutQueue()
  q.push(compose(open,{self}),0)
  const initial=q.step(100)
  assert.equal(initial.shot.beats.at(-1).won,true)
  q.push(compose(final,{self}),100)
  const next=q.step(100)
  assert.equal(next.run,initial.run)
  assert.equal(next.shot.beats.at(-1).label,'乙胜，灰狼败')
  assert.equal(next.shot.beats.at(-1).won,undefined)
  for(const e of both(final))assert.equal(verdict(read(e),self).title,'乙胜，灰狼败')
})

test('a dodge belongs to the target, an attack with no hit row still shows a reported miss',()=>{
  for(const [actor,target,label] of [[self,wolf,'灰狼闪避'],[wolf,self,'我闪避']]){
    const a={id:actor,mode:actor===self?'hunt':'pounce',hits:[{target,evaded:true}]}
    for(const e of both(event(1,[a],{},{members}))){
      const row=read(e)
      assert.ok(ticketLines(row,self)[0].endsWith(label))
      assert.deepEqual(strikeLines(row.actions[0],who(row)),[label])
      assert.equal(words(e)[0].field.word,'闪避')
    }
  }
  const miss={id:self,mode:'hunt',targets:[wolf],missed:true,dice:[true,false]}
  for(const e of both(event(2,[miss]))){
    assert.match(ticketLines(read(e),self)[0],/未中/)
    assert.equal(words(e)[0].field.word,'未中')
  }
  assert.doesNotMatch(ticketLines(read(event(3,[{...miss,timeout:true}])),self)[0],/未中/)
})

test('an existing inventory stack can name a prize but cannot supply its quantity',()=>{
  const id='sample_item',get=k=>k===id?{id,name:'青石',qty:88,gained_qty:75}:undefined
  for(const [x,label] of [[id,'青石'],[{id},'青石'],[{id,qty:4},'青石 ×4'],[{id,qty:88,gained_qty:2},'青石 ×2']]){
    const ev={id:1,kind:'combat_round',actor_id:self,source:'action',result:{won:true,drops:[x],
      round_report:{finished:true,actions:[{id:self,mode:'hunt'},{id:wolf,mode:'pounce'}]}}}
    const row=readCombat(ev,self,k=>get(k)?.name)
    assert.deepEqual(rewards(row.facts),[label])
    for(const e of [ev,playback(row,self)])assert.equal(words(e,get).at(-1).field.word,label)
  }
})
