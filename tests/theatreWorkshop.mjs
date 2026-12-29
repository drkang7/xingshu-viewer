// Exercise the public painters and the pose solver with fictional receipts.
// Canvas records numerical commands only. No browser or files are opened.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compose} from '../src/static/theatreEvents.js'
import {prepareHands,actorScale,dancerPosition} from '../src/static/theatreDancer.js'
import {lightOf} from '../src/static/theatreLight.js'
import {paintGround,paintAction,workContact} from '../src/static/theatreRites.js'
import {workshopBehind,workshopFront} from '../src/static/theatreWorkshop.js'

function recorder(){
  const trace=[],images=[],stack=[]
  function record(...args){
    for(const value of args)if(typeof value==='number')assert.ok(Number.isFinite(value))
    trace.push(args)
  }
  const gradient={addColorStop:(n,s)=>record('stop',n,s)}
  const pad={complete:true,naturalWidth:1200,naturalHeight:2000,append(){}}
  const c=new Proxy({globalAlpha:1,getTransform:()=>({a:1,b:0}),
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    save(){stack.push(this.globalAlpha)},
    restore(){assert.ok(stack.length);this.globalAlpha=stack.pop()},
    drawImage(img,...args){pad.src=img.src;images.push(img.src);record('image',img.src,...args)},
    fillText(){assert.fail('workshop artwork must not print a label')}
  },{
    set(obj,key,value){
      if(key==='globalAlpha')assert.ok(value>=0&&value<=1)
      obj[key]=value
      return true
    },
    get(obj,key){return obj[key]??((...args)=>record(key,...args))}
  })
  pad.getContext=()=>c
  return {c,pad,images,trace,balanced(){
    assert.equal(stack.length,0);assert.equal(c.globalAlpha,1)
  }}
}
const globals={
  document:{createElement:()=>recorder().pad},
  Image:class{complete=true;naturalWidth=1024;decode(){return Promise.resolve()}},
  Path2D:class{constructor(path){assert.doesNotMatch(path,/NaN|Infinity|undefined/);this.path=path}},
  fetch:()=>assert.fail('unexpected network request'),createImageBitmap:undefined
}
test.beforeEach(t=>{
  for(const [key,value] of Object.entries(globals)){
    const old=globalThis[key]
    globalThis[key]=value
    t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old})
  }
})
const blade={key:'ice_sword'},coat={key:'armor'},disk={key:'qi_array'}
const request=(family,mode,intent,extra={})=>({family,mode,intent,confirmed:true,prizes:[],...extra})
const gate=intent=>request('build','access',intent,{site:{kind:'room'}})
const link=intent=>request('build','link',intent,{site:{kind:'portal'},destination:{kind:'garden'}})
const plant=request('build','manage','plant',{seed:{key:'spirit_seed'}})
const array=request('harvest','array','array',{item:disk,origin:{kind:'array',item:disk}})
const forge=intent=>request('forge','forge',intent,{baseItem:coat,prizes:[blade]})
const ready=request('forge','ready','recast',{item:blade,forming:[{id:'work',remaining:0}]})
const ink=intent=>request('use','inscribe',intent,{host:intent==='item'?blade:{kind:intent}})
const jobs=[link('link'),link('unlink'),gate('allow'),gate('deny'),gate('clear'),plant,
  forge('repair'),forge('recast'),ready,ink('self'),ink('beast'),ink('item'),array]
function frame(beat,u,{first=false,sign=1,h=236,calm=false}={}){
  const b={...beat}
  prepareHands(b)
  const home={x:481,y:532}
  const actorAt=t=>{
    const contact=workContact({beat:b,u:t,home,sign,h})
    return dancerPosition('maple',home.x,home.y,h*actorScale('maple'),sign,b,t,'actor',0,contact)
  }
  const f={beat:b,u,home,h,sign,calm,actor:actorAt(u),sample:actorAt,light:lightOf(b)}
  f.contact=workContact(f)
  if(first){f.actor.hidden=true;f.handLayer=true;f.stage={first,span:563,floor:581}}
  return f
}
function render(b,u,options){
  const f=frame(b,u,options),back=recorder(),front=recorder()
  paintGround(back.c,f);back.balanced()
  paintAction(front.c,f);front.balanced()
  return {back,front,f}
}
const has=(layer,name)=>layer.images.some(s=>s?.includes('/items/'+name+'.webp'))
test('unrelated verbs and missing host evidence retain the normal painter',()=>{
  for(const b of [ink(''),gate(''),request('forge','forge',''),request('harvest','retrieve',''),
    request('use','array',''),request('build','manage',''),request('letter','send','')]){
    assert.equal(workshopBehind(null,{beat:b}),false)
    assert.equal(workshopFront(null,{beat:b}),false)
  }
})
test('both views preserve drawing state at entry, contact, settlement and exit',()=>{
  for(const b of jobs)for(const first of [false,true])for(const sign of [-1,1]){
    for(const u of [0,.126,.268,.437,.478,.55,.672,.756,.855,.964,1]){
      render(b,u,{sign,first,h:sign>0?284:81})
    }
    const a=render(b,.82,{first,sign,calm:true})
    const z=render(b,.82,{first,sign,calm:true})
    assert.deepEqual(a.back.trace,z.back.trace)
    assert.deepEqual(a.front.trace,z.front.trace)
  }
})

test('both blows and the moving wet edge coincide with tool tips on either side',()=>{
  for(const b of [link('link'),link('unlink'),forge('repair'),forge('recast'),gate('allow'),ink('item')]){
    const pen=b.mode==='access'||b.mode==='inscribe'
    for(const u of pen?[.271,.312,.439,.561,.651,.672]:[.478,.756])for(const sign of [-1,1]){
      const {f,back}=render(b,u,{sign})
      const {actor,contact,home,h}=f
      assert.ok(Math.hypot(actor.tip.x-contact.x,actor.tip.y-contact.y)<.01)
      const x=(contact.x-home.x)*1000*sign/h,y=(contact.y-home.y)*1000/h
      if(pen){
        const edge=back.trace.findLast(([op])=>op==='lineTo')
        assert.ok(Math.hypot(edge[1]-x,edge[2]-y)<.01)
      }else{
        assert.ok(Math.abs(x-500)<.01)
        assert.ok(Math.abs(y+(b.family==='forge'&&u===.756?373:390))<.01)
      }
      const eye=render(b,u,{first:true,sign})
      assert.equal(has(eye.back,'workshop'),true)
      const [,gx,gy]=eye.back.trace.findLast(([op])=>op==='translate')
      const [,angle]=eye.back.trace.filter(([op])=>op==='rotate').at(-2)
      const [,scale]=eye.back.trace.findLast(([op])=>op==='scale')
      const reach=scale*eye.f.beat.grip.d
      assert.ok(Math.hypot(gx+reach*Math.cos(angle)-x,gy+reach*Math.sin(angle)-y)<.01)
    }
  }
})
test('only confirmed work can change the gate, latch, seed bed or personal mark',()=>{
  for(const b of [gate('allow'),gate('deny'),gate('clear'),link('link'),link('unlink'),plant,ink('self')]){
    const still=extra=>{
      const {back,front}=render({...b,...extra},.849)
      return [back.trace,front.trace]
    }
    const wait=still({confirmed:false})
    assert.deepEqual(still({pending:true}),wait)
    assert.deepEqual(still({rejected:true}),wait)
    assert.notDeepEqual(still({}),wait)
  }
  assert.equal(has(render(ink('item'),.55).back,'blades'),true)
  const base=render(ink('beast'),.55)
  assert.equal(has(base.back,'wild'),false,'unknown species must not be replaced by an egg')
  const handSeed=render(plant,.433).front.trace.find(([op])=>op==='ellipse')
  assert.ok(handSeed)
  assert.equal(render(plant,.631).front.trace.some(([op])=>op==='ellipse'),false)
  assert.equal(render({...plant,pending:true},.631).front.trace.some(([op])=>op==='ellipse'),true)
})

const self='artisan',get=id=>id==='old'?coat:undefined
const receipt=(path,body,result={},extra={})=>compose({source:'action',actor_id:self,path,kind:path+'_'+(body.mode||body.kind||''),body,result,...extra},{self,get}).beats[0]
const mold={id:'old',item_key:'ice_sword',role:'recast',remaining:12}
const take=r=>receipt('take',{target_id:'ring'},r,{origin:{id:'ring',kind:'array',item:disk}})
const smith=r=>receipt('make',{mode:'forge',base:'old',recast:true},r)
const lot=remaining=>receipt('make',{mode:'ready'},{lot:{...mold,remaining}})

test('repair retains the old item, a recast cannot preview the finished sword',()=>{
  const recast=forge('recast')
  for(const first of [false,true]){
    for(const u of [.289,.478,.756,.89]){
      const {back}=render(forge('repair'),u,{first})
      assert.equal(has(back,'vestments'),true)
      assert.equal(has(back,'blades'),false)
      assert.equal(has(render(recast,u,{first}).back,'blades'),u>.855)
    }
    for(const extra of [{pending:true},{confirmed:false},{failed:true},{rejected:true},{quantity:0},
      {prizes:[]},{prizes:[{...blade,gained_qty:0}]},{forming:[mold]}]){
      assert.equal(has(render({...recast,...extra},.879,{first}).back,'blades'),false)
    }
    assert.equal(has(render(smith({forming:[mold],item:blade}),.867,{first}).back,'blades'),false)
    assert.equal(has(render(smith({success:true,item:blade}),.867,{first}).back,'blades'),true)
  }
})
test('a zero timer displays the piece in the case without manufacturing a reward',()=>{
  const done=lot(0),waiting=lot(12)
  assert.ok(done.confirmed&&!waiting.confirmed)
  assert.deepEqual(done.prizes,[])
  assert.equal(has(render(done,.242).front,'blades'),false)
  for(const first of [false,true]){
    assert.equal(has(render(done,.68,{first}).front,'blades'),true)
    assert.equal(has(render(waiting,.68,{first}).front,'blades'),false)
    assert.equal(has(render({...done,rejected:true},.68,{first}).front,'blades'),false)
  }
})
test('a packed array leaves an empty socket, only the actual reward reaches the palm',()=>{
  for(const first of [false,true]){
    for(const b of [take({}),take({success:false}),take({pending:true}),take({qty:0,item:blade})]){
      const {back,front}=render(b,.773,{first})
      assert.equal(has(back,'arrays'),true)
      assert.deepEqual(front.images,[])
    }
    const empty=render(take({success:true}),.773,{first})
    assert.equal(has(empty.back,'arrays'),false)
    assert.deepEqual(empty.front.images,[])
    const paid=take({item:{...blade,qty:1}})
    const source=render(paid,.34,{first})
    assert.equal(has(source.back,'arrays'),true)
    assert.equal(has(source.back,'blades'),false)
    const {back,front}=render(paid,.773,{first})
    assert.equal(has(back,'arrays'),false)
    assert.equal(has(front,'arrays'),false)
    assert.equal(has(front,'blades'),true)
  }
})
test('a returned array travels from socket to palm as a single object',()=>{
  const returned=take({item:{...disk,qty:1}})
  for(const first of [false,true])for(let step=38;step<=72;step++){
    const {back,front}=render(returned,step/100,{first})
    const sprites=[...back.images,...front.images].filter(path=>path?.includes('/items/arrays.webp'))
    assert.equal(sprites.length,1)
  }
})
test('unknown objects use the neutral mount or wrap only with a receipt',()=>{
  const unknown={id:'missing'}
  for(const b of [{...ink('item'),host:unknown},{...forge('repair'),baseItem:unknown},
    {...array,origin:undefined,item:unknown},{...link('link'),site:unknown,destination:undefined}]){
    const {back}=render(b,.316)
    assert.ok(back.trace.some(([op])=>op==='fill'))
    assert.equal(has(back,'medicine'),false)
  }
  const parcel={...array,prizes:[unknown]}
  const received=render(parcel,.725).front
  assert.equal(has(received,'medicine'),false)
  assert.ok(received.trace.some(([op])=>op==='fill'))
  assert.equal(render({...parcel,pending:true},.725).front.trace.some(([op])=>op==='fill'),false)
  const closed=render({...ready,item:unknown,pending:true},.68).front
  assert.deepEqual(closed.trace,render({...ready,pending:true},.68).front.trace)
  assert.notDeepEqual(closed.trace,render({...ready,item:unknown},.68).front.trace)
})
