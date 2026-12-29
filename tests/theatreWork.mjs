import {involves} from '../src/static/eventLedger.js'
// Run the actual snapshot listener, pose solver and painters on fictional
// requests. No browser, filesystem writes, profile, service or network.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {compose} from '../src/static/theatreEvents.js'
import {actionWords} from '../src/static/theatreWords.js'
import {pose} from '../src/static/theatrePoses.js'
import {dancerPosition,prepareHands,actorScale} from '../src/static/theatreDancer.js'
import {workContact,paintGround,paintAction} from '../src/static/theatreRites.js'
import {occupation,Activity} from '../src/static/theatreRest.js'
import {lightOf} from '../src/static/theatreLight.js'
import {harvestStacks,inProgress,unsuccessful as isFailure,workFacts,workIntent,workLots,lotTitle} from '../src/static/settlement.js'
import {newHarvest} from '../src/static/traces.js'

const self='reader',me={id:self},zone={id:'square',name:'坊市'}
const room={id:'pl_court',name:'栖霞居'},vein={id:'vein',name:'溪畔',resource:'spirit_ore'}
const cast=[room,vein,{id:'sutra',name:'观水诀',element:'water'},{id:'raw',name:'灵矿',key:'spirit_ore'}]
const find=id=>cast.find(x=>x.id===id)
function stage(ev,get=find){
  const shot=compose({actor_id:self,...ev},{self,get})
  const b=shot.beats[0],c=actionWords(shot,b,self,id=>get(id)?.name)
  prepareHands(b)
  return {b,c,action:pose(b,.5).action}
}
const order=(path,body,result={})=>stage({path,body,result,source:'action',kind:path+'_'+(body.action||body.mode)})
const train=(action,body={},result)=>order('train',{action,...body},result)
const make=(mode,body={},result)=>order('make',{mode,mats:{raw:1},...body},result)
const noop=()=>{}
const witness=new vm.Script(readFileSync(new URL('../src/static/witness.js',import.meta.url),'utf8')
  .replace(/^\s*import [^\n]+$/gm,'').replace(/^export /gm,''),{filename:'witness.js'})
function observer(start){
  const seen=[],listeners={},on=(k,fn)=>listeners[k]=fn
  const S={me,world:{},initial:true,playing:true,d:start,zone:zone.id,events:[],names:new Map()}
  const node=()=>({dataset:{},replaceChildren:noop,setAttribute:noop})
  function events(rows){for(const e of rows){seen.push(e);S.events.unshift(e)}listeners.history()}
  witness.runInNewContext({S,on,events,emit:noop,btn:node,h:node,setInterval:noop,plain:String,limit:s=>s,
    document:{hidden:false,addEventListener:noop},pilot:{current:noop},stockChanges:()=>[],
    newHarvest,harvestStacks,isFailure,inProgress,workFacts,workIntent,workLots,lotTitle,receiptRound:noop,eventRound:noop,involves})
  return {seen,
    receipt:(path,body,data)=>listeners.receipt({id:self,path,body,data}),
    snapshot(d){const previous=S.d;S.d=d;listeners.me({previous,before:me})}}
}
test('a spectator can read which doorway was crossed, even after unloading the original scene',()=>{
  const indoors={zone:{...zone,inside:room.id},here:{places:[room]}}
  const o=observer({zone})
  o.snapshot(indoors);o.snapshot({zone});o.snapshot({zone:{...zone,inside:null}})
  o.snapshot({zone:{id:'forest',name:'山林'}})
  assert.equal(o.seen.length,3)
  const [enter,leave,trip]=o.seen.map(e=>stage(e,noop))
  assert.deepEqual([enter.c.what,enter.c.subject,enter.b.mode],['入室',room.name,'in'])
  assert.deepEqual([leave.c.what,leave.c.subject,leave.b.mode],['离开',room.name,'out'])
  assert.deepEqual([trip.c.what,trip.c.subject],['赶路','山林'])
  assert.equal(o.seen[0].inside,room.id)
  assert.equal(o.seen[1].inside,'')
  const direct=observer(indoors)
  direct.receipt('move',{dest:'out'},{zone_name:zone.name})
  direct.snapshot({zone})
  assert.equal(direct.seen.length,1)
  assert.equal(stage(direct.seen[0],noop).c.subject,room.name)
  assert.equal(order('move',{dest:room.id},{zone_name:zone.name}).c.subject,room.name)
  const street={zone,here:{places:[room]}}
  const hidden=observer(street)
  hidden.snapshot({zone:{...zone,inside:room.id,inside_kind:'hall'}})
  hidden.snapshot(street)
  assert.equal(hidden.seen[0].inside_kind,'hall')
  assert.deepEqual(hidden.seen.map(e=>stage(e,noop).c.subject),[room.name,room.name])
})
test('same pickaxe from first observation to last blow, with no reward on start or failure',()=>{
  const o=observer({zone}),gathering={pool_id:vein.id,remaining:74,job_id:'job'}
  const d={zone,gathering,here:{pools:[vein]}}
  o.snapshot(d)
  const start=stage(o.seen[0],noop)
  assert.deepEqual([start.b.mode,start.b.grip.key,start.c.subject,start.c.detail],['mine','pickaxe',vein.name,'采集中'])
  assert.ok(start.b.pending&&!start.b.confirmed&&!start.c.field)
  assert.equal(occupation(d,me),'ore')
  assert.equal(occupation(d,me,74),'')
  assert.equal(occupation({...d,gathering:{...gathering,resource:'herb',pool_name:'矿区药圃'}},me),'gather')
  o.snapshot({zone,last_harvest:{job_id:'job',stones_minted:7,qty:1}})
  const done=stage(o.seen[1],noop)
  assert.equal(done.b.grip.key,'pickaxe')
  assert.ok(done.b.minted)
  assert.equal(done.c.field.word,'灵石+7')
  const next=observer(d)
  next.snapshot({zone,last_harvest:{job_id:'other',item:{name:'鲜草',gained_qty:1}}})
  assert.equal(stage(next.seen[0],noop).action,'gather')
  for(const type of ['empty','interrupted']){
    const {b,c}=stage({kind:'harvest_'+type,ref:{pool_id:vein.id}})
    assert.equal(b.grip.key,'pickaxe')
    assert.ok(!b.confirmed&&!b.minted)
    assert.match(c.what,/扑空|受阻/)
  }
  const plant=order('take',{target_id:vein.id},{gathering:{resource:'herb',pool_name:'矿区药圃'}})
  assert.equal(plant.action,'gather')
  assert.equal(plant.b.grip,undefined)
  assert.equal(order('take',{target_id:vein.id},{picked:true,item:{name:'灵矿'}}).b.mode,'ground')
})
function distinct(a,b){
  let count=0
  for(let j=0;j<=60;j++){
    const l=pose(a,j/60),r=pose(b,j/60)
    if(Math.hypot(l.near[2][0]-r.near[2][0],l.near[2][1]-r.near[2][1])>15)count++
  }
  assert.ok(count>45,'wrist trajectories do not differ enough: '+count)
}
test('study has three distinct gestures, equipment circulates qi, sparse events remain sparse',()=>{
  const sky=train('study'),inspect=train('study',{mats:{raw:1}})
  const read=stage({kind:'manual_studied',ref:{manual_id:'sutra'}})
  const equip=stage({kind:'manual_equipped',ref:{manual_id:'sutra'}})
  const all=[sky,inspect,read,equip]
  assert.deepEqual(all.map(x=>x.action),['sky','inspect','pages','circulate'])
  assert.deepEqual(all.map(x=>x.c.subject),['','灵矿','观水诀','观水诀'])
  assert.equal(equip.b.element,'water')
  for(const [i,x] of all.entries())for(const y of all.slice(i+1))distinct(x.b,y.b)
  const sparse=stage({kind:'manual_studied',ref:{}})
  assert.equal(sparse.c.what,'参悟')
  assert.equal(sparse.b.studyForm,'')
  assert.equal(train('study',{manual_id:'sutra',mats:{raw:1}}).action,'pages')
  assert.equal(order('use',{mode:'equip',item_id:'hat'}).action,'open')
})
const made={item:{key:'fine_iron',name:'精铁',qty:1},success:true}
test('separation uses only explicit elements, never weapon or tool affinity',()=>{
  const normal=make('forge'),neutral=make('refine',{element:'water'},made)
  assert.deepEqual([normal.action,neutral.action,neutral.b.element,neutral.b.grip],['hammer','separate','',undefined])
  distinct(normal.b,neutral.b)
  for(const separate of ['wood','water','earth','fire','metal']){
    const {b,c}=make('refine',{separate},made)
    assert.equal(b.element,separate)
    assert.ok(c.field.at>.76&&c.field.word==='精铁')
  }
  assert.equal(make('refine',{separate:'thunder'},made).b.separate,'')
  assert.equal(make('refine',{separate:'__proto__'},made).b.element,'')
})
test('a work receipt retains the room and the known title when both disappear later',()=>{
  const chamber={...room,kind:'room'}
  const o=observer({zone:{...zone,inside:room.id},here:{places:[chamber]},me_detail:{manuals:[find('sutra')]}})
  o.receipt('train',{action:'equip',manual_id:'sutra'},{success:true})
  o.snapshot({zone})
  const ev=o.seen[0]
  assert.equal(ev.inside,room.id)
  assert.equal(ev.inside_kind,'room')
  assert.equal(stage(ev,noop).c.subject,'观水诀')
  assert.match(ev.summary,/观水诀/)
})

// Record draw calls without loading any image file.
function canvas(){
  const frames=[],gradient={addColorStop:noop}
  const pad={complete:true,naturalWidth:1200,naturalHeight:2000,append:noop}
  let depth=0
  const valid=(...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))}
  const c=new Proxy({globalAlpha:1,getTransform:()=>({a:1,b:0}),
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    drawImage(img,...args){valid(...args);frames.push(img.src);pad.src=img.src},
    save(){depth++},restore(){depth--;assert.ok(depth>=0)}
  },{get:(obj,key)=>obj[key]??valid})
  pad.getContext=()=>c
  return {c,pad,frames,balanced:()=>assert.equal(depth,0)}
}
test('both strikes hit the rock in both directions, confirmed product only, wrist and full views',t=>{
  const stubs={document:{createElement:()=>canvas().pad},Path2D:class{constructor(d){assert.doesNotMatch(d,/NaN|Infinity/)}},
    Image:class{complete=true;naturalWidth=1024;decode(){return Promise.resolve()}}}
  for(const [k,v] of Object.entries(stubs)){
    const old=globalThis[k];globalThis[k]=v
    t.after(()=>{if(old===undefined)delete globalThis[k];else globalThis[k]=old})
  }
  const activity=new Activity()
  activity.set('ore',self,[])
  const miner=activity.beat
  assert.equal(miner.grip.key,'pickaxe')
  const h=296,home={x:510,y:620}
  const frame=(beat,u,sign=1,art='maple')=>{
    const f={beat,u,home,h,sign,light:lightOf(beat)}
    f.contact=workContact(f)
    f.actor=dancerPosition(art,home.x,home.y,h*actorScale(art),sign,beat,u,'actor',0,f.contact)
    return f
  }
  for(const u of [.478,.756])for(const art of ['maple','pine'])for(const sign of [1,-1]){
    const {contact,actor}=frame(miner,u,sign,art)
    assert.ok(Math.hypot(contact.x-actor.tip.x,contact.y-actor.tip.y)<.01)
  }
  const refined=make('refine',{separate:'water'},made).b
  const failed=make('refine',{separate:'water'},{...made,success:false}).b
  const pending=make('refine',{separate:'fire'},{...made,pending:true}).b
  for(const b of [miner,refined,failed,pending,train('study').b,train('study',{mats:{raw:1}}).b,
    train('study',{manual_id:'sutra'}).b,train('equip',{manual_id:'sutra'}).b]){
    for(const first of [false,true])for(const u of [.16,.32,.478,.62,.756,.862,.91]){
      const f=frame(b,u),{c,balanced,frames}=canvas()
      if(first){f.stage={first,span:720,floor:660};f.handLayer=true;f.actor.hidden=true}
      f.sample=t=>frame(b,t).actor
      paintGround(c,f);balanced();frames.length=0
      paintAction(c,f);balanced()
      if(u===.862&&[refined,failed,pending].includes(b)){
        assert.equal(frames.some(s=>s?.includes('/items/')),b===refined,'unconfirmed product in hand')
      }
    }
  }
})
