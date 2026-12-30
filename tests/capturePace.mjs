import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StageOutput} from '../src/static/theatreStage.js'

function withCanvas(run){
  const missing=Symbol('missing')
  const before=new Map()
  let allocations=0,copies=0
  const set=(key,value)=>{
    before.set(key,Object.hasOwn(globalThis,key)?globalThis[key]:missing)
    globalThis[key]=value
  }
  const blank=()=>{}
  const shape=()=>({addColorStop:blank})
  const paint={save:blank,restore:blank,clearRect:blank,fillRect:blank,drawImage:()=>copies++,
    scale:blank,createLinearGradient:shape,createRadialGradient:shape}
  try{
    set('document',{body:{dataset:{}},createElement(){
      allocations++
      return {getContext(){return {canvas:this,...paint}},setAttribute:blank,remove:blank}
    }})
    set('getComputedStyle',()=>({opacity:'1'}))
    const stage={clientWidth:480,append:blank,classList:{add:blank,remove:blank},
      querySelector:k=>k==='#painting'?{getBoundingClientRect:()=>({}),children:[]}:null}
    const canvas={width:480,height:270}
    const feed=new StageOutput()
    const draw=(software=false)=>feed.draw(1,stage,canvas,canvas,canvas,software)
    run(feed,draw,()=>({allocations,copies}))
  }finally{
    for(const [key,v] of before)if(v===missing)delete globalThis[key];else globalThis[key]=v
  }
}
test('a saturated or not-yet-ready encoder skips the GPU composite, never the software display',()=>{
  withCanvas((feed,draw,count)=>{
    let samples=0
    const unsubscribe=feed.subscribe(()=>samples++,()=>false)
    for(let i=0;i<80;i++)draw()
    assert.deepEqual(count(),{allocations:0,copies:0})
    draw(true)
    assert.equal(samples,0)
    assert.equal(count().copies,4)
    assert.ok(feed.screen)
    unsubscribe()
    assert.equal(feed.screen,null)
    assert.equal(feed.ctx,null)
  })
})
test('one timestamp and one composite per accepted frame, independent stills and detaches',()=>{
  withCanvas((feed,draw,count)=>{
    let first=null,stamp=null,full=0,lite=0,ready=false
    const remove=feed.subscribe((frame,t,at)=>{
      assert.ok(Number.isFinite(at))
      assert.equal(stamp,at)
      first=frame
      lite++
    },at=>{stamp=at;return ready})
    const all=feed.subscribe((frame,t,at)=>{
      assert.ok(!ready||frame===first)
      assert.equal(stamp,at)
      full++
    })
    for(let i=0;i<80;i++){ready=i%3===0;draw()}
    assert.deepEqual([lite,full,count().copies],[27,80,320])
    all()
    ready=false
    draw()
    assert.equal(count().copies,320)
    ready=true
    draw()
    assert.equal(lite,28)
    remove()
    const stop=feed.subscribe(()=>late())
    const late=feed.subscribe(()=>full++)
    draw()
    assert.equal(full,80)
    stop()
    assert.equal(feed.listeners.size,0)
  })
})
