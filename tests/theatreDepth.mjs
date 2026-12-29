// Offline camera, placement, shading and joint geometry. Only the test loader
// exposes the two private frame functions. No live renderer or artwork.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const src=new URL('../src/static/',import.meta.url)
const scene=new URL('theatre.js',src)
const text=readFileSync(scene,'utf8').replace(/(from )'\.\/([\w.]+)'/g,(_,from,name)=>from+JSON.stringify(new URL(name,src).href))
const extra='\nexport {sampleFrame,paintFrame}'
const {sampleFrame,paintFrame}=await import('data:text/javascript;base64,'+Buffer.from(text+extra).toString('base64'))
const {paintAction}=await import(new URL('theatreRites.js',src))
const {compose}=await import(new URL('theatreEvents.js',src))
const actor='giver',target='receiver'
const care={family:'gift',mode:'heal',confirmed:true,actor,target}
const shotClock=1370
const ab=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' differs from '+y)
const same=(a,b)=>{ab(a.x,b.x);ab(a.y,b.y)}
function frame(b,u,{self='observer',first=false,project,calm=false,width=1320}={}){
  const height=800,h=width>600?311:167
  const beat={...b,plan:{active:new Set([actor,target]),art:new Map()}}
  const shot={known:new Map(),beats:[beat],replay:!project}
  const view={left:0,right:width,floor:720,x:width*.5,y:586,span:width,size:h,compact:width<600}
  return sampleFrame({shot,beat,index:0,u,duration:shotClock},view,width,height,calm,self,first,project)
}
function recorded(f,draw=paintAction){
  const strokes=[],fills=[],dots=[],stack=[]
  let pen={x:0,y:0,k:1,h:1},alpha=1,mode='source-over'
  let pts=[]
  const project=(x,y)=>({x:pen.x+x*pen.k,y:pen.y+y*pen.h})
  const c=new Proxy({
    get globalAlpha(){return alpha},set globalAlpha(v){alpha=v},
    get globalCompositeOperation(){return mode},set globalCompositeOperation(v){mode=v},
    save(){stack.push([{...pen},alpha,mode])},restore(){[pen,alpha,mode]=stack.pop()},
    translate(x,y){Object.assign(pen,project(x,y))},
    scale(k,h){pen.k*=k;pen.h*=h},
    createRadialGradient(){return {addColorStop(){}}},
    fillRect(){fills.push({...pen,alpha,mode})},
    beginPath(){pts=[]},lineTo(x,y){pts.push(project(x,y))},
    stroke(){strokes.push(pts)},ellipse(x,y){dots.push(project(x,y))}
  },{get:(o,k)=>o[k]??(()=>{})})
  draw(c,f)
  assert.equal(stack.length,0)
  return {fills,strokes,dots}
}

test('both stations use their own ground, during entrance and exit too',()=>{
  for(const width of [390,1320]){
    for(const self of [actor,target]){
      const f=frame(care,.68,{self,first:true,width})
      const other=self===actor?f.target:f.actor
      ab(other.floor,f.stage.y-f.h*.063)
      ab(other.floor,other.y)
      const {fills}=recorded({...f,inWorld:true},paintFrame)
      assert.equal(fills.length,2)
      same(fills[0],other)
    }
    const project=id=>({id,kind:'actor',x:width*.5+(id===actor?-65:65),y:id===actor?607:560,h:208})
    for(const u of [.034,.058,.105,.14,.58,.924,.958,.984]){
      const f=frame(care,u,{width,project})
      for(const p of f.cast)ab(p.floor,p.y)
      if(u===.58){
        ab(f.target.floor,f.stage.y-.043*f.h)
        const {fills}=recorded(f,paintFrame)
        const shadows=fills.filter(p=>p.mode==='source-over')
        assert.equal(shadows.length,4)
        same(shadows[0],f.target);same(shadows[2],f.actor)
      }
    }
  }
})
test('a jumping animal, portal and breakthrough keep their takeoff surface',()=>{
  for(const [b,u,amount] of [
    [{actor,target,family:'battle',mode:'pounce',actorBeast:true},.3845,.086],
    [{actor,family:'break',mode:'through'},.61,.041],
    [{actor,family:'rift',mode:'enter'},.6,.057]]){
    const f=frame(b,u),p=f.actor
    ab(p.floor,f.stage.places.y)
    ab(p.floor-p.y,amount*f.h)
    const {fills}=recorded({...f,inWorld:true,notice:true,cast:[{...p,wild:null}]},paintFrame)
    same(fills[0],{x:p.x,y:p.floor})
    assert.ok(fills[0].k<p.h*.38&&fills[0].alpha<.73)
  }
  const guards=frame({actor,target,family:'battle',mode:'attack',defenders:[{id:'g1'},{id:'g2'}]},.44).guards
  for(const p of guards)ab(p.y,p.floor)
  assert.notEqual(guards[0].floor,guards[1].floor)
})
test('light meets the actual two palms before settling, with either wrist in view',()=>{
  let routes=0
  for(const width of [390,1320])for(const mode of ['heal','impart']){
    for(const first of [true,false])for(const self of [actor,target]){
      const visit=u=>{
        const f=frame({...care,mode},u,{self,width,first})
        if(first){
          const current=self===actor?f.actor:f.target
          current.hand={x:.81*width,y:659}
          f.handLayer=()=>{}
        }
        return [f,recorded(f)]
      }
      let [f,out]=visit(.396)
      same(out.fills[0],f.actor.hand)
      ;[f,out]=visit(.519)
      const start=f.actor.hand,end=f.target.hand
      const lift=Math.min(.112*f.h,.16*Math.hypot(end.x-start.x,end.y-start.y))
      same(out.fills[0],{x:(start.x+end.x)/2,y:(start.y+end.y)/2-lift})
      same(out.strokes.at(-1).at(-1),out.fills[0])
      ;[f,out]=visit(.642)
      same(out.fills[0],f.target.hand)
      ;[f,out]=visit(.81)
      same(out.fills[0],mode==='heal'&&!f.target.hidden?
        {x:f.target.chest.x-.017*f.sign*f.h,y:f.target.chest.y+.093*f.h}:f.target.hand)
      assert.equal(out.strokes.length,0)
      assert.deepEqual(visit(.519)[1],visit(.519)[1])
      routes++
    }
  }
  assert.equal(routes,16)
})
test('no phantom success, invented recipient or invisible camera limb',()=>{
  const empty=f=>assert.deepEqual(recorded(f),{strokes:[],fills:[],dots:[]})
  for(const change of [{confirmed:false},{pending:true},{failed:true},{rejected:true},{interrupted:true},
    {quantity:0},{timeout:true},{target:''},{actor:''},{target:actor}]){
    for(const t of [.399,.54,.67,.795])empty(frame({...care,...change},t))
  }
  for(const self of [actor,target])empty(frame(care,.519,{first:true,self}))
  const f=frame(care,.519)
  empty({...f,target:null})
  empty({...f,target:{...f.target,id:'other'}})
  const quiet=recorded(frame(care,.519,{calm:true}))
  assert.equal(quiet.strokes.length,0)
  assert.equal(quiet.fills.length,1)
  const ctx={self:target,get:id=>({id,kind:'player'})}
  const ev={kind:'qi_infusion_received',actor_id:target,ref:{from_id:actor,to_id:target,qi_gained:120}}
  const receipt=compose(ev,ctx).beats[0]
  assert.deepEqual([receipt.actor,receipt.target,receipt.confirmed],[actor,target,true])
  assert.ok(recorded(frame(receipt,.519)).strokes.length)
  for(const change of [{pending:true},{anonymous:true},{ref:{from_id:actor}},{ref:{...ev.ref,success:false}}]){
    empty(frame(compose({...ev,...change},ctx).beats[0],.519))
  }
})
test('the settling cue follows reception and skips unresolved participants',async()=>{
  const {dancerFrame,attentionPose}=await import(new URL('theatreDancer.js',src))
  const {wardrobe}=await import(new URL('theatreWardrobe.js',src))
  for(const first of [true,false])for(const u of [.43,.58,.642,.777])for(const pending of [false,true]){
    const f=frame({...care,pending},u,{first,self:actor})
    const z=f.target
    const pose=dancerFrame(wardrobe.maple,z.x,z.y,z.h,z.sign,f.beat,u,'recipient')
    Object.assign(z,pose)
    // Inspect exactly the look set immediately before drawing. A second
    // paint is unnecessary and would require art assets.
    if(first)f.handLayer=()=>{}
    f.inWorld=true
    f.cast=[]
    recorded(f,paintFrame)
    if(pending){assert.equal(z.attention,undefined);continue}
    assert.equal(z.attention.cue,'receive')
    const p=attentionPose(z.p,z.attention)
    assert.ok(z.attention.lid>0&&z.attention.pitch<.094)
    for(const side of ['near','far'])for(const k of [0,1])ab(p[side][2][k],z.p[side][2][k])
    if(u===.43)ab(z.attention.pitch,0)
    if(u===.777)assert.ok(z.attention.near<0)
  }
})
