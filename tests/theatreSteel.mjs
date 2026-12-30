// The actual pose solver and the workshop painters run against recorded
// canvas commands. No browser, user inventory or network is required.
import test from 'node:test'
import assert from 'node:assert/strict'
import {bladeStroke} from '../src/static/theatreWorkshop.js'
import {dancerFrame,prepareHands} from '../src/static/theatreDancer.js'
import {workContact,paintGround,paintAction} from '../src/static/theatreRites.js'
import {wardrobe} from '../src/static/theatreWardrobe.js'
import {lightOf} from '../src/static/theatreLight.js'

const keys=['ice_sword','fire_sword','wood_sword','earth_sword','metal_sword','thunder_sword',
  'blood_sword','saber','iron_knife','spear','ice_spear','halberd','sky_halberd']
const mocks={
  document:{createElement:()=>({complete:true,naturalWidth:1254,naturalHeight:1254,append(){},
    getContext(){return {drawImage:img=>{this.src=img.src}}}})},
  Image:class{complete=true;naturalWidth=1254;async decode(){}},
  Path2D:class{},createImageBitmap:undefined,fetch:()=>assert.fail('Unexpected network request')
}
const old=new Map()
test.before(()=>{
  for(const [key,v] of Object.entries(mocks)){old.set(key,globalThis[key]);globalThis[key]=v}
})
test.after(()=>{
  for(const [key,v] of old)if(v===undefined)delete globalThis[key];else globalThis[key]=v
})
const beat=key=>({family:'use',mode:'inscribe',intent:'item',host:{key},confirmed:true,prizes:[],duration:1720})
const home={x:432,y:412}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function frame(b,u,h=275,sign=1,first=false){
  const contact=workContact({beat:b,u,h,sign,home})
  const actor=dancerFrame(wardrobe.maple,home.x,home.y,h,sign,b,u,'actor',u*1.72,contact)
  if(first)Object.assign(actor,{hidden:true,hand:{x:678,y:318}})
  return {beat:b,actor,u,h,contact,home,sign,light:lightOf(b),handLayer:first,stage:{first,span:860,floor:484}}
}
function record(f,paint=paintGround){
  const trace=[],stack=[],gradient={addColorStop(){}}
  const c=new Proxy({globalAlpha:1,getTransform:()=>({a:1,b:0}),
    save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    drawImage(img,...args){trace.push(['image',img.src,...args])}
  },{get(c,key){return c[key]??((...args)=>trace.push([key,...args]))}})
  paint(c,f)
  assert.equal(stack.length,0)
  return trace
}

test('the stylus engraves the actual blade in both directions and under a moving wrist',()=>{
  for(const key of keys){
    const b=beat(key)
    prepareHands(b)
    const path=bladeStroke(b)
    assert.ok(path.length>=10)
    for(const sign of [-1,1]){
      const h=sign<0?81:287
      let previous
      for(let i=0;i<=240;i++){
        const u=i/240,{actor,contact}=frame(b,u,h,sign)
        if(previous)assert.ok(gap(actor.hand,previous.hand)<h*.025,key+' wrist jump')
        previous=actor
        if(u>=.266&&u<=.672)assert.ok(gap(actor.tip,contact)<1e-5,key+' detached nib')
      }
    }
    for(const u of [.271,.323,.418,.576,.65,.672]){
      const target=workContact({beat:b,u,h:1000,home:{x:0,y:0},sign:1})
      const trace=record(frame(b,u,275,-1,true))
      const [,x,y]=trace.findLast(([op])=>op==='lineTo')
      assert.ok(gap(target,{x,y})<1e-5)
      const [,gx,gy]=trace.findLast(([op])=>op==='translate')
      const [,angle]=trace.filter(([op])=>op==='rotate').at(-2)
      const [,scale]=trace.findLast(([op])=>op==='scale')
      const r=scale*b.grip.d
      assert.ok(gap(target,{x:gx+Math.cos(angle)*r,y:gy+Math.sin(angle)*r})<1e-5)
    }
  }
})
test('the long mark only persists on a confirmed blade, with ordinary mounts unchanged',()=>{
  for(const key of ['armor','dagger','sword_talisman','lesson_sword','sword_flight','unknown']){
    const b=beat(key)
    assert.equal(bladeStroke(b),undefined)
  }
  for(const intent of ['self','beast',''])assert.equal(bladeStroke({...beat('fire_sword'),intent}),undefined)
  const plated=extra=>record(frame({...beat('ice_sword'),...extra},.9)).filter(([op])=>op==='lineTo').length
  const pending=plated({pending:true})
  assert.ok(plated({})>pending)
  for(const extra of [{confirmed:false},{failed:true},{rejected:true}])assert.equal(plated(extra),pending)
})
test('the steel stays seated after the second stroke and a closed box conceals its contents',()=>{
  const base={family:'forge',mode:'forge',confirmed:true,prizes:[{key:'ice_sword'}]}
  const steel=trace=>trace.filter(([op,src])=>op==='image'&&src?.endsWith('/blades.webp'))
  const samples=u=>steel(record(frame(base,u)))
  assert.equal(samples(.79).length,0)
  assert.equal(samples(.86).length,1)
  assert.deepEqual(samples(.86),samples(.918))
  assert.equal(steel(record(frame({...base,pending:true},.91))).length,0)
  const box=(key,pending)=>record(frame({...base,mode:'ready',item:{key},pending,prizes:[]},.73),paintAction)
  assert.deepEqual(box('ice_sword',true),box('armor',true))
  assert.equal(steel(box('ice_sword',false)).length,1)
})
