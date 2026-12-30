import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Theatre} from '../src/static/theatre.js'
import {clamp} from '../src/static/core.js'

const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height})
const overlaps=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom

// Fixed CSS pixel boxes. Only the renderer decides when and where text appears.
class Element{
  dataset={}
  style={setProperty(k,v){this[k]=v}}
  flags=new Set()
  classList={
    add:(...xs)=>xs.forEach(x=>this.flags.add(x)),remove:(...xs)=>xs.forEach(x=>this.flags.delete(x)),
    contains:x=>this.flags.has(x),toggle:(x,on)=>on?this.flags.add(x):this.flags.delete(x)
  }
  setAttribute(k,v){this[k]=v}
  removeAttribute(k){delete this[k]}
  replaceChildren(){}
  append(node){this.last=node}
  remove(){this.removed=true}
  get offsetWidth(){return Math.min(132,parseFloat(this.style['--theatre-w'])||132)}
  get offsetHeight(){return this.flags.has('t-rail')?21:31}
  getBoundingClientRect(){
    return this.rect||box(parseFloat(this.style['--theatre-x'])-this.offsetWidth/2,
      parseFloat(this.style.top),this.offsetWidth,this.offsetHeight)
  }
}
function play(t,end=false){
  const scene=new Element(),title=new Element(),tick=new Element(),hud={scene,interlude:title}
  tick.rect=box(10,228,147,33);tick.flags.add('stock-tick')
  const document={createElement:()=>new Element(),createTextNode:String,getElementById:id=>hud[id],
    querySelector:s=>s.includes('.stock-tick')?tick:null}
  const env={Node:Element,document,getComputedStyle:()=>({visibility:'visible'})}
  for(const [key,value] of Object.entries(env)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>before?Object.defineProperty(globalThis,key,before):delete globalThis[key])
  }
  const theatre=new Theatre()
  const beat=end?{mode:'end',label:'取胜',details:['灵石 +7']}:{mode:'attack',target:'b',hit:true,blocked:false,impact:.34}
  Object.assign(beat,{actor:'a',family:'battle'})
  const stage={left:0,right:390,span:390,x:195,floor:844,compact:true}
  const f={stage,shot:{},beat,self:'a',cast:[],target:{},home:{x:90,y:540},away:{x:300,y:540},h:140,sign:1,raw:.49}
  theatre.ink.start(f,()=>'对手')
  theatre.ink.step(f,1000,true)
  const note=scene.last
  if(!end){
    assert.doesNotMatch(title['aria-label'],/破防/)
    assert.ok(!note.flags.has('is-live'))
  }
  theatre.clear(true,end?2450:1100)
  assert.match(title['aria-label'],end?/灵石 \+7/:/破防/)
  return {tick,hud,note,title,step:(ms,w=320,h=680)=>theatre.update(ms,w,h)}
}
test('a last-frame hit survives the drawer and rotation, with the original fade and expiry',t=>{
  const {hud,note,title,step,tick}=play(t)
  hud.playDesk=new Element();hud.playDesk.rect=box(0,172,320,508)
  step(1100)
  assert.ok(!note.removed&&note.flags.has('is-live')&&note.getBoundingClientRect().bottom<172)
  delete hud.playDesk
  for(const [now,w,h] of [[1600,320,680],[1800,844,390],[2000,390,844],[3109,320,680]]){
    step(now,w,h)
    const a=title.getBoundingClientRect(),b=note.getBoundingClientRect()
    assert.ok(!note.removed&&note.flags.has('is-live'))
    assert.ok(!overlaps(a,b))
    for(const r of [a,b])assert.ok(!overlaps(r,tick.rect)&&r.left>=0&&r.right<=w&&r.top>=0&&r.bottom<=h)
  }
  step(3110);assert.ok(!note.flags.has('is-live')&&!note.removed)
  step(3379);assert.ok(!note.removed)
  step(3380);assert.ok(note.removed)
})
test('a delayed control reflows the award without renewing it or erasing the verdict',t=>{
  const {tick,note,title,step}=play(t,true)
  tick.hidden=true;step(2450)
  assert.ok(overlaps(note.getBoundingClientRect(),tick.rect))
  tick.hidden=false;step(2950)
  assert.ok(!overlaps(note.getBoundingClientRect(),tick.rect)&&!note.removed)
  step(3280,390,844);assert.ok(note.removed)
  step(12849);assert.match(title['aria-label'],/取胜/)
  step(12850);assert.equal(title['aria-label'],undefined)
})
test('bubbles route around the control and both fading lines',t=>{
  const {tick,title,note,step}=play(t)
  step(1100);step(3100);step(3120)
  assert.ok(!title.flags.has('visible')&&!note.flags.has('is-live'))
  // Run just the layout functions without starting the scene, canvas or frame loop.
  const src=readFileSync(new URL('../src/static/scene.js',import.meta.url),'utf8')
  const layout=src.match(/^function (?:occupied|placeLabels)\([\s\S]*?^\}/gm).join('\n')
  // Isolate each obstacle so a neighbour cannot accidentally protect it.
  for(const obstacle of [tick,title,note]){
    assert.ok(!obstacle.removed)
    const document={querySelectorAll:s=>[...obstacle.flags].some(k=>s.includes('.'+k))?[obstacle]:[]}
    const r=obstacle.getBoundingClientRect(),node={style:{},offsetWidth:90,offsetHeight:31}
    const pos=new Map([['b',{x:r.left+r.width/2,y:r.top+146,h:100}]])
    runInNewContext(layout+'\nplaceLabels(3120)',{document,getComputedStyle,clamp,director:{},board:[],
      S:{},small:true,W:320,H:680,pos,bubbles:[{node,id:'b',end:5000}]})
    const [,x,y]=node.style.transform.match(/translate3d\((\d+)px,(\d+)px/)
    assert.equal(node.style.pointerEvents,'auto')
    assert.ok(!overlaps(box(+x,+y,90,31),r))
  }
})
