// Synthetic, intentionally incomplete receipts. No service calls, private art or credentials.
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventLedger,receiptRound} from '../src/static/eventLedger.js'
import {readCombat,verdict} from '../src/static/battleReport.js'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
import {pairPlans,stations,impactTime} from '../src/static/theatreBlocking.js'
import {passingStep} from '../src/static/theatrePoses.js'
import {actionWords,chapterFor,chapterAt} from '../src/static/theatreWords.js'

const self='hero',other='partner',guard='helper'
const a={id:self,mode:'spar',hits:[{target:other,impact:.23}]}
const b={id:other,mode:'counter',hits:[{target:self,blocked:true,impact:0}]}
const actors=(...ids)=>ids.map(id=>({id}))
function card(round,actions,more={},id='turn-'+round,source='action'){
  const {data,...report}=more
  return {source,kind:'combat_round',id,actor_id:self,
    result:{...data,round_report:{round,combat_id:'court',actions,...report}}}
}
const view=e=>compose(e,{self})
const push=(ledger,e)=>ledger.ingest([e],true,()=>0)
const read=e=>verdict(readCombat(e,self),self)
const final=e=>view(e).beats.at(-1)
const allOrders=events=>!events.length?[[]]:
  events.flatMap((e,i)=>allOrders(events.filter((_,j)=>i!==j)).map(rest=>[e,...rest]))

test('an enlarged roster alone retracts a provisional duel, not a confirmed result',()=>{
  for(const stated of [true,false]){
    const ledger=new EventLedger(),q=new CutQueue()
    const hits=[a,{...b,defeated_by:self}]
    const body={finished:true,...(stated?{won:true}:{})}
    const opening=card(1,hits,{...body,members:actors(self,other)})
    const notice=push(ledger,opening).notices[0]
    assert.equal(read(notice[1]).won,true)
    q.push(view(notice[1]),0)
    const before=q.step(231)
    const late=card(1,hits,{finished:true,data:{combat:{id:'court',members:actors(self,other,guard)}}},'seen','observation')
    const refresh=push(ledger,late)
    assert.equal(refresh.notices[0]?.[0],'eventDetail')
    const row=refresh.notices[0][1]
    assert.equal(read(row).party,true)
    assert.equal(read(row).won,stated?true:undefined)
    q.push(view(row),231)
    const next=q.step(231)
    assert.equal(next.shot.beats.at(-1).label,read(row).title)
    assert.equal(next.run,before.run)
    assert.equal(next.u,before.u)
    assert.equal(push(ledger,late).notices.length,0)
  }
})

test('partial views in all six orders fill in missing hits and distinct members',()=>{
  const fragments=[
    card(1,[a,{...b,defeated_by:self}],{finished:true,members:actors(self,other)},'a'),
    card(1,[a],{members:actors(self,guard)},'b','observation'),
    card(1,[{...b,hits:[{target:self,intercepted:{[guard]:.18}}]}],{},'c','journal')
  ]
  for(const route of allOrders(fragments)){
    const ledger=new EventLedger()
    for(const f of route)push(ledger,f)
    assert.equal(ledger.records.size,1)
    const row=[...ledger.records][0].row
    assert.deepEqual(receiptRound(row).actions.map(t=>t.id),[self,other])
    assert.deepEqual(new Set(receiptRound(row).members.map(t=>t.id)),new Set([self,other,guard]))
    assert.equal(read(row).won,undefined)
    assert.equal(final(row).label,'交锋结束')
    const guardNote=actionWords({},view(row).beats[1],self,k=>k===guard?'青衣':'')
    assert.equal(guardNote.field.word,'青衣代挡')
    assert.equal(guardNote.field.value,'18%')
  }
})

test('a known miss, timeout, pending or denied command never paints a hit',()=>{
  const miss=card(1,[{...a,hits:[{target:other,blocked:false,missed:true,impact:.18}]}])
  const tries=[
    [miss,'未中'],[card(2,[{...a,timeout:true}]),undefined],
    [{...miss,result:{pending:true},kind:'fight_hunt',body:{mode:'hunt',target_id:other}},undefined],
    [{...miss,ok:false,kind:'fight_hunt',body:{mode:'hunt',target_id:other}},undefined]
  ]
  for(const [event,label] of tries){
    const shot=view(event),beat=shot.beats[0]
    assert.equal(actionWords(shot,beat,self).field?.word,label)
    assert.equal(impactTime(beat,.514,1230),.514)
  }
})

test('only the blow briefly holds at contact, the timeline is monotone at any pace',()=>{
  for(const duration of [670,1120,1880]){
    for(const beat of [view(card(1,[a])).beats[0],{family:'battle',actorBeast:true,hit:true},{family:'battle',hit:true,range:'far'}]){
      assert.equal(impactTime(beat,.51,duration),.5)
      assert.equal(impactTime(beat,.79,duration),.79)
      let p=0
      for(let i=0;i<=1000;i++){
        const now=impactTime(beat,i/1000,duration)
        assert.ok(now>=p&&now<=1)
        p=now
      }
    }
  }
})

test('reversing initiative does not change the location of the duel',()=>{
  const [one,two]=view(card(1,[a,b])).beats
  one.plan={};two.plan={}
  two.grip={key:'bow'}
  pairPlans([one,two])
  assert.equal(one.plan.pair,two.plan.pair)
  for(const width of [320,667,1280,2100]){
    const h=Math.min(width*.44,340)
    const v={duo:true,h,x:width/2,y:460,left:0,right:width,span:width}
    const f=stations(one,{...v,sign:1},self,one.plan.pair)
    const r=stations(two,{...v,sign:-1},self,two.plan.pair)
    assert.ok(f.x>0&&f.tx<width)
    assert.equal(f.x,r.tx)
    assert.equal(f.tx,r.x)
  }
})

test('scrolling backward conceals the next outcome and its caption',()=>{
  const shot=view(card(3,[a,b],{finished:true,won:true}))
  const chapters=shot.beats.map((beat,i)=>chapterFor({shot,beat,start:i*1000,duration:1000,end:(i+1)*1000},self,()=>'' ))
  assert.equal(chapterAt(chapters,2300).current.label,'切磋获胜')
  assert.equal(chapterAt(chapters,1500).field.word,'格挡')
  assert.equal(chapterAt(chapters,1499).field,null)
  assert.equal(chapterAt(chapters,500).field.value,'冲击 23%')
  assert.equal(chapterAt(chapters,0).field,null)
  assert.equal(chapterAt([],0),null)
})


function flurry(round,n=12,finished=false){
  return view(card(round,Array.from({length:n},(_,i)=>i%2?b:a),{finished}))
}
function roll(q,arrivals,start=0){
  const list=[]
  let last=''
  for(let ms=start;ms<start+90000;ms+=20){
    while(arrivals.length&&arrivals[0][0]<=ms){
      const [,shot]=arrivals.shift()
      q.push(shot,ms)
    }
    const frame=q.step(ms)
    if(!frame){
      if(!arrivals.length)return list
      continue
    }
    assert.ok(frame.beat&&frame.u>=0&&frame.u<=1)
    const k=frame.run+'/'+frame.index
    if(last!==k)list.push({ms,round:frame.shot.round,key:frame.beat.key})
    last=k
  }
  throw Error('live queue failed to drain')
}
for(const pace of ['natural','linger','swift']){
  test(pace+' · a sudden fight preempts work, preserves the latest blows and ends exactly once',()=>{
    const q=new CutQueue()
    q.pace=pace
    const work=n=>view({actor_id:self,source:'action',id:'work/'+n,kind:'make_brew',
      body:{mode:'brew',fire:'low'},result:{item:{name:'灵丹'}}})
    const crafts=[0,1,2,3].map(i=>[i*50,work(i)])
    const storm=Array.from({length:7},(_,i)=>[200+i*100,flurry(i+1,12,i===6)])
    const log=roll(q,[...crafts,...storm])
    assert.ok(log.find(t=>t.round===7).ms<3700)
    assert.equal(log.filter(t=>t.round===7).length,13)
    assert.equal(log.filter(t=>t.key==='combat_end').length,1)
    assert.equal(log.at(-1).key,'combat_end')
    assert.ok(log.slice(1).every(t=>t.round>0))
  })
  test(pace+' · keep a full slow review on tab switch, skip stale live hits when returning',()=>{
    const q=new CutQueue()
    q.pace=pace
    q.push(flurry(1,24,true),10,true)
    const playing=q.step(334),resume=q.step(65334)
    assert.equal(playing.u,resume.u)
    assert.equal(roll(q,[],65354).length,25)
    for(let i=1;i<=4;i++)q.push(flurry(i,4,i===4),91000+i*20)
    q.step(91120)
    const back=roll(q,[],170000)
    assert.deepEqual(back.map(o=>[o.round,o.key]),[[4,'combat_end']])
  })
}

test('a report from a different encounter cannot retract the current victory',()=>{
  const row=card(7,[a,{...b,defeated_by:self}],{finished:true,
    data:{combat:{id:'another-fight',members:actors(self,other,guard)}}})
  assert.equal(read(row).won,true)
  assert.equal(final(row).label,'切磋获胜')
})


function duel(which,more={},actions=[a,b]){
  return view(card(1,actions,{finished:true,won:true,combat_id:which,data:more},which))
}
test('a late reward enriches the verdict while active, pending or already held, without rewinding the duel',()=>{
  for(const point of ['exchange','settling','held']){
    const q=new CutQueue()
    q.push(duel('court'),0)
    q.step(40)
    let ms=35
    if(point!=='exchange')while(q.step(ms+=40).beat.key!=='combat_end'){}
    if(point==='held')while(q.step(ms+=40)){}
    const run=q.run
    const update=duel('court',{loot_stones:14})
    assert.ok(q.push(update,ms+5))
    const f=q.step(ms+5)
    assert.deepEqual(f.shot.beats.at(-1).details,['灵石+14'])
    assert.equal(q.push(duel('court',{loot_stones:14}),ms+6),false)
    if(point==='exchange')assert.equal(f.index,0)
    else assert.equal(f.beat.key,'combat_end')
    if(point!=='held')assert.equal(q.run,run)
    else assert.equal(f.shot.beats.length,1)
  }
})
test('when a separate personal fight arrives, finish one movement, then catch up at the contact boundary',()=>{
  const q=new CutQueue()
  q.push(duel('field',{},[a,b,a,b,a,b]),0)
  const one=q.step(230)
  q.push(duel('road',{},[a,b]),235)
  q.push(duel('field',{loot_stones:18}),280)
  assert.equal(q.step(330).shot.combatId,'field')
  const cut=q.step(one.duration+1)
  assert.equal(cut.shot.combatId,'road')
  assert.equal(cut.index,0)
  assert.equal(q.push(duel('field',{loot_stones:18,drops:[{display_name:'灵草',gained_qty:2}]}),one.duration+30),false)
  assert.equal(roll(q,[],one.duration+40).length,3)
})
test('a wake after a long absence discards old activity text, but keeps an unseen verdict',()=>{
  const q=new CutQueue()
  q.push(view({id:'work',kind:'make_brew',actor_id:self,source:'action',result:{item:{name:'清心丹'}}}),0)
  q.step(42)
  assert.equal(q.step(17100),undefined)
  assert.equal(q.discarded,true)
  q.push(duel('field'),17600)
  q.step(17810)
  const f=q.step(63000)
  assert.equal(f.beat.key,'combat_end')
  assert.equal(q.discarded,false)
  assert.equal(q.step(120000),undefined)
  assert.equal(q.discarded,true)
})

test('an ally filing behind the striker plants the supporting foot in world space',()=>{
  for(const d of [-1.03,-.58,-.1,0,.21,.708]){
    const n=Math.max(1,Math.ceil(Math.abs(d)/.346))
    for(let j=0;j<=201;j++){
      const t=j/201,s=passingStep(t,d)
      const index=Math.min(n-1,Math.floor(t*n))
      const start=d*index/n,end=d*(index+1)/n
      for(const [x,lift] of [[s.dx+(s.front-146)/1000,s.fLift],[s.dx+(s.rear+142)/1000,s.rLift]]){
        if(lift<1e-7)assert.ok(Math.min(Math.abs(x-start),Math.abs(x-end))<1e-7)
        assert.ok(lift>=0&&lift<=65)
      }
      assert.ok(Math.min(s.fLift,s.rLift)<4)
    }
    assert.ok(Math.abs(passingStep(1,d).dx-d)<1e-8)
  }
})

test('a late interception enriches one alarm and a chat edit never starts a scene',()=>{
  const ledger=new EventLedger(),q=new CutQueue()
  const brief={id:55,kind:'beast_siege_repelled',actor_id:self}
  const alarm={...brief,ref:{place_id:'yard',beast_id:'wolf',intercept:{kind:'array',load:1.13}}}
  const supplement={...brief,ref:{loot_stones:22,intercept:{charges_left:0,killed:true}}}
  const show=(ev,kind,ms)=>{
    const {notices}=push(ledger,ev)
    assert.equal(notices.length,1)
    assert.equal(notices[0][0],kind)
    const shot=view(notices[0][1])
    assert.ok(q.push(shot,ms))
    return q.step(ms+10)
  }
  const start=show(brief,'event',0)
  const half=show(alarm,'eventDetail',50)
  const finalFrame=show(supplement,'eventDetail',100)
  assert.equal(start.run,finalFrame.run)
  assert.ok(start.u<half.u&&half.u<finalFrame.u)
  assert.equal(finalFrame.beat.mode,'array')
  assert.equal(finalFrame.beat.dead,true)
  assert.ok(finalFrame.beat.details.some(x=>x.includes('22')))
  assert.ok(finalFrame.beat.details.some(x=>x.includes('1.13')))
  assert.equal(push(ledger,alarm).notices.length,0)
  const dm={id:56,kind:'say_dm',target_id:self}
  assert.equal(push(ledger,dm).notices[0][0],'event')
  assert.equal(push(ledger,{...dm,actor_id:other,summary:'炸炉'}).notices.length,0)
})

test('a harvest count arriving after the first signal completes the existing parcel',()=>{
  const ledger=new EventLedger(),q=new CutQueue()
  const e={id:332,actor_id:self,kind:'harvest_finished'}
  const stages=[e,{...e,ref:{item:{name:'灵草'}}},{...e,ref:{item:{gained_qty:3},stock_left:0}}]
  let run
  for(const [i,record] of stages.entries()){
    const {notices}=push(ledger,record)
    assert.equal(notices.length,1)
    const [[type,row]]=notices
    assert.equal(type,i?'eventDetail':'event')
    assert.ok(q.push(view(row),i*200))
    const f=q.step(i*200+12)
    run??=f.run
    assert.equal(f.run,run)
    if(i===2){
      assert.equal(f.beat.prizes[0].gained_qty,3)
      assert.equal(f.beat.prizes[0].name,'灵草')
      assert.equal(row.ref.stock_left,0)
      assert.ok(f.u>.1)
    }
    assert.equal(q.queue.length,0)
    assert.equal(push(ledger,{...record,summary:'一条新的描述'}).notices.length,0)
  }
  assert.equal(push(ledger,{...e,ref:{item:{key:'other',name:'另一种',gained_qty:9}}}).notices.length,0)
})
test('a late result only enriches the credited material, never a neighbouring stack',()=>{
  const ledger=new EventLedger()
  const e={id:333,actor_id:self,kind:'make_brew',path:'make',source:'action'}
  const stamp=result=>push(ledger,{...e,result:{data:{result}}})
  stamp({item:{key:'first',name:'首炉'}})
  assert.equal(stamp({item:{key:'later',gained_qty:7}}).notices.length,0)
  const result=stamp({item:{key:'first',gained_qty:2}})
  assert.deepEqual(result.notices[0][1].result.data.result.item,{key:'first',name:'首炉',gained_qty:2})
})


test('escape resolves once and can be rewound before the roll',()=>{
  for(const escape of [true,false]){
    const beat={family:'battle',mode:'escape',actor:self,dice:[1,1,1],perfect:true,escape}
    const c=chapterFor({shot:{},beat,start:0,end:1000,duration:1000},self,()=>'')
    for(const t of [0,500,702,499]){
      const row=chapterAt([c],t)
      assert.equal(row.what,t<500?'突围':escape?'突围成功':'突围受阻')
      assert.equal(row.detail,t<500?'':'完美 3/3')
      assert.equal(row.field,null)
    }
  }
})

test('stopping at an action marker also reveals its late outcome',()=>{
  const shot={known:new Map()}
  const cases=[
    {family:'battle',mode:'array',key:'combat_array',charges:0,killed:true,broken:true,details:['地上遗落 9 灵石']},
    {family:'harvest',mode:'harvest',confirmed:true,prizes:[{name:'草叶',gained_qty:4}]},
    {family:'battle',mode:'spar',actor:self,won:true,ward:.16}
  ]
  for(const beat of cases){
    const c=chapterFor({shot,beat,start:1171.25,end:3215.75,duration:2044.5},self,()=>'')
    assert.ok(c.copy.field.word)
    assert.ok(c.at<c.end)
    assert.deepEqual(chapterAt([c],c.at).field,c.copy.field)
    assert.equal(chapterAt([c],c.resultAt-1).field,null)
  }
})
