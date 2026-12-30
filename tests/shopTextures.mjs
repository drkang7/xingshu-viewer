import vm from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../src/static/rig.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
function fixture(){
  const img={naturalWidth:1536,naturalHeight:1024}
  const uploads=[],bakes=[],timers=[],events=[],draws=[]
  const flags={loaded:true}
  const globals={
    Players:class {clear(){}},clamp:v=>v,
    asset:k=>flags.loaded?img:null,
    createImageBitmap:(source,options)=>{
      assert.equal(source,img)
      assert.deepEqual(Object.keys(options),['premultiplyAlpha'])
      assert.equal(options.premultiplyAlpha,'premultiply')
      return new Promise((resolve,reject)=>{
        const bitmap={closed:0,close(){this.closed++;assert.equal(this.closed,1)}}
        bakes.push({bitmap,resolve:()=>resolve(bitmap),reject})
      })
    },
    setTimeout:(fn,n)=>{assert.equal(n,500);timers.push(fn)}
  }
  const Rig=vm.runInNewContext(source+'\n;Rig',globals)
  function make(flat=false){
    const handles={}
    events.push(handles)
    const gl=new Proxy({
      createTexture(){return {}},getProgramParameter(){return true},getShaderParameter(){return true},
      texImage2D(...args){uploads.push(args.at(-1))},
      drawImage(...args){draws.push(args[0])}
    },{get:(o,k)=>o[k]||(()=>{})})
    const canvas={addEventListener(k,f){handles[k]=f},getContext(){return gl}}
    const r=new Rig(canvas,{flat})
    r.resize(1280,720,1)
    r.tone=[1,1,1]
    return r
  }
  const paint=(r,x=142,art='counter')=>r.draw({art,h:96,x,y:240})
  return {img,globals,uploads,bakes,timers,events,draws,flags,make,paint}
}
test('unchanged CPU fallback and invisible, unloaded, unsupported or non-shop WebGL draws',()=>{
  const {make,img,uploads,globals,bakes,draws,paint,flags}=fixture()
  const a=make(),b=make(true)
  paint(b)
  assert.deepEqual(draws,[img])
  paint(a,-220);paint(a,1600)
  flags.loaded=false;paint(a)
  assert.equal(uploads.length,0)
  flags.loaded=true;paint(a,50,'notShop')
  delete globals.createImageBitmap
  paint(make())
  assert.deepEqual(uploads,[img,img])
  assert.equal(bakes.length,0)
})
test('one bitmap per rig, single texture key, immediate close, no work on revisit',async()=>{
  const {make,paint,uploads,bakes,img,timers}=fixture()
  const a=make(),b=make()
  for(let i=0;i<20;i++){paint(a);paint(b)}
  assert.equal(bakes.length,2)
  bakes.forEach(k=>k.resolve())
  await Promise.resolve()
  assert.equal(uploads.length,0)
  for(let i=0;i<10;i++)paint(a)
  assert.equal(bakes[0].bitmap.closed,1)
  assert.equal(bakes[1].bitmap.closed,0)
  assert.equal(a.map.size,1)
  assert.ok(a.map.has(img))
  paint(b)
  assert.deepEqual(uploads,[bakes[0].bitmap,bakes[1].bitmap])
  assert.equal(bakes[1].bitmap.closed,1)
  timers.forEach(fn=>fn())
  a.map.clear()
  paint(a)
  assert.equal(bakes.length,3)
  assert.equal(uploads.length,2)
  bakes[2].resolve();await Promise.resolve()
  paint(a)
  assert.equal(uploads.at(-1),bakes[2].bitmap)
  assert.equal(bakes[2].bitmap.closed,1)
  assert.ok(a.map.has(img))
  assert.equal(a.shop,null)
})
test('discard results after context loss and release, fresh start after restoration',async()=>{
  const {make,paint,uploads,bakes,events,timers}=fixture()
  const a=make(),event=events[0]
  paint(a)
  event.webglcontextlost({preventDefault(){}})
  paint(a)
  event.webglcontextrestored()
  paint(a)
  assert.equal(bakes.length,2)
  bakes[0].resolve();await Promise.resolve()
  assert.equal(bakes[0].bitmap.closed,1)
  bakes[1].resolve();await Promise.resolve()
  a.release()
  assert.equal(bakes[1].bitmap.closed,1)
  a.resize(1280,720,1)
  paint(a)
  a.release()
  assert.equal(bakes.length,3)
  bakes[2].resolve();await Promise.resolve()
  assert.equal(bakes[2].bitmap.closed,1)
  a.resize(1280,720,1)
  paint(a)
  bakes[3].resolve();await Promise.resolve()
  paint(a)
  assert.deepEqual(uploads,[bakes[3].bitmap])
  timers.forEach(fn=>fn())
})
test('lost focus and decode rejection leave no texture, direct upload remains available',async()=>{
  const {make,paint,bakes,uploads,timers,img}=fixture()
  const a=make(),b=make()
  paint(a);paint(b)
  bakes[0].resolve()
  bakes[1].reject(new Error('decode unavailable'))
  await Promise.resolve()
  paint(a,-400)
  timers.forEach(fn=>fn())
  assert.equal(bakes[0].bitmap.closed,1)
  assert.equal(uploads.length,0)
  paint(a);paint(b)
  assert.deepEqual(uploads,[img,img])
})
