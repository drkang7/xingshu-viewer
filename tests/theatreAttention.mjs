// The two views share the same contacts. The attention pass may turn a
// neck and shift the line of the shoulders, never the wrist or the blade.
import {strict as assert} from 'node:assert'
import test from 'node:test'
import * as trial from '../src/static/theatreDancer.js'
import {wardrobe} from '../src/static/theatreWardrobe.js'
import {stations,stance,impactTime} from '../src/static/theatreBlocking.js'
import {battleStep} from '../src/static/theatrePoses.js'

const {hypot,abs,sin,cos,PI,max,min}=Math
const deg=180/PI
const arc=p=>(p.lean+p.head)*deg
const norm=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const eq=(a,b,tolerance=1e-7,context='')=>{
  if(!(abs(a-b)<=tolerance))assert.fail(context+' '+a+' != '+b+' +/- '+tolerance)
}
const entries=Object.entries(wardrobe)
const battle=(key='fire_sword',mods={})=>({actor:'actor',target:'recipient',family:'battle',mode:'attack',grip:{key},weapon:{key},hit:false,...mods})
const gift={actor:'actor',target:'recipient',family:'gift',mode:'give',confirmed:true}
const brew={family:'forge',mode:'brew',confirmed:true,prizes:[{key:'jade'}]}
const book={family:'train',mode:'study',studyForm:'book'}
const cases={
  book,forget:{family:'train',mode:'forget'},brew,failed:{...brew,failed:true},
  refine:{family:'forge',mode:'refine'},circulate:{family:'train',mode:'equip'},
  gift,swap:{...gift,family:'trade',mode:'receive'},miss:battle(),evade:battle('fire_sword',{evaded:true}),
  hit:battle('fire_sword',{hit:true,impact:5}),spear:battle('spear',{hit:true}),
  block:battle('wood_sword',{hit:true,blocked:true,replyGrip:{key:'ice_sword'},replyWeapon:{key:'ice_sword'}}),
  guard:battle('warhammer',{hit:true,blocked:true,defenders:[{id:'guard'}]}),
  cover:battle('fire_sword',{hit:true,impact:5,defenders:[{id:'guard'}]}),
  bow:battle('bow',{hit:true,range:'far'}),retreat:battle('iron_knife',{mode:'escape',escape:true}),
  back:battle('spear',{mode:'move',escape:false})
}

// Resolve feet, gap, delay, impact and guard poses through the real blocking
// and choreography. A fixed hit is latched to the recipient at contact.
function sample(b,u,{sign=1,h=255,span=4.25,s=wardrobe.maple,r=wardrobe.pine,duration=1450,
                     off=.31,resting=0,render=trial,remap=false}={}){
  const dual=!!b.target,combat=b.family==='battle'
  const strike=combat&&b.mode==='attack'
  if(remap)u=impactTime(b,u,duration)
  const at=t=>off+t*duration/1000
  const v={duo:dual,first:false,x:700,y:549,sign,h,span:h*span,left:700-h*span/2,right:700+h*span/2}
  v.places=stations(b,v,'actor')
  const place=t=>stance({beat:b,u:t},v,strike)
  const make=(s,x,y,scale,t,role,d,contact=null)=>{
    const sh=h*scale*(s.height||1)
    return {...render.dancerFrame(s,x,y,sh,role==='actor'?sign:-sign,b,t,role,at(t),contact,d*h/sh,resting),role}
  }
  const partners=t=>{
    if(!dual)return {guards:[]}
    const q=place(t)
    const z=make(r,q.tx,q.ty,b.defenders?.length?.91:1,t,'recipient',q.receive)
    const guards=[]
    if(b.defenders?.length){
      const {dx}=battleStep(b,t,'defender',.186)
      guards.push(make(s,q.adverse.x-sign*h*(.267+dx),q.adverse.y+.044*h,.91,t,'defender',.186))
    }
    const front=guards[0]||z
    const parry=!guards.length&&b.blocked&&front.kind==='blade'&&b.range!=='far'
    const contact=parry?{x:front.hand.x*.714+front.tip.x*.286,y:front.hand.y*.714+front.tip.y*.286}:
      {x:front.chest.x-sign*h*(guards.length||b.blocked?.159:.024),y:front.chest.y+h*.047}
    return {target:z,guards,contact}
  }
  const q=place(u),actors=partners(u)
  const contact=b.hit&&strike?partners(.5).contact:actors.contact
  const actorAt=t=>{
    const p=place(t)
    return make(s,p.x,p.y,1,t,'actor',p.travel,contact)
  }
  const actor=actorAt(u),cast=[actors.target,actor,...actors.guards].filter(Boolean)
  return {...actors,actor,cast,beat:b,u,h,duration,sample:actorAt,home:q.home,away:q.adverse,contact,sign}
}
const paint=a=>trial.attentionPose(a.p,a.attention)
function frame(b,u,opts){
  const f=sample(b,u,opts)
  trial.directAttention(f)
  return f
}
const slope=(x,y)=>Math.atan2(y[1]-x[1],y[0]-x[0])
const bend=(arm,palm)=>{
  const d=slope(arm[2],palm)-slope(arm[1],arm[2])
  return abs(Math.atan2(sin(d),cos(d)))
}
test('public pose, hands, feet and held contacts survive 27 costumes and every active cue',()=>{
  assert.ok(entries.length>=27)
  let total=0,peakElbow=0,peakNeck=0,peakWrist=0,peakBend=0,peakTilt=0
  for(const [i,[,s]] of entries.entries()){
    const r=entries[(i+1)%entries.length][1]
    for(const [name,b] of Object.entries(cases))for(const u of [.025,.192,.379,.47,.5,.545,.61,.79,.855,.89,.946]){
      let mirror
      for(const sign of [1,-1]){
        const opts={sign,s,r,h:109+i*8,span:i%2?1.62:4.25,resting:u<.13?.43:u>.91?.6:0}
        const old=sample(b,u,{...opts,render:trial}),f=sample(b,u,opts)
        trial.directAttention(f)
        const group=[]
        for(const [j,a] of f.cast.entries()){
          const p=paint(a),q=old.cast[j].p
          assert.deepEqual(a.p,q)
          assert.ok(a.attention?.cue,name+' has no cue')
          assert.deepEqual([p.hip,p.lf,p.tr,p.heel,p.grasp,p.other,p.angle,p.reach],[q.hip,q.lf,q.tr,q.heel,q.grasp,q.other,q.angle,q.reach])
          for(const key of ['tip','hand','other','foot','chest'])assert.deepEqual(a[key],old.cast[j][key])
          for(const arm of ['near','far']){
            const palm=arm==='near'?p.grasp:p.other
            eq(norm(p[arm][0],p[arm][1]),arm==='near'?177:174)
            eq(norm(p[arm][1],p[arm][2]),155)
            peakElbow=max(peakElbow,norm(p[arm][1],q[arm][1]))
            peakWrist=max(peakWrist,norm(p[arm][2],q[arm][2]))
            peakBend=max(peakBend,bend(p[arm],palm))
          }
          eq(norm(p.hip,p.neck),296)
          eq(norm(p.hip,p.shoulders),259)
          peakNeck=max(peakNeck,norm(p.neck,q.neck))
          peakTilt=max(peakTilt,abs(arc(p)))
          eq(arc(p)-arc(q),a.attention.pitch*deg)
          const eye=trial.eyeLine(a)
          group.push([arc(p),a.attention.lid,sign*(eye.x-700),eye.y])
          total++
        }
        if(mirror)for(const [j,row] of group.entries())for(const [k,x] of row.entries())eq(x,mirror[j][k])
        mirror=group
      }
    }
  }
  console.log({total,peakElbow,peakNeck,peakWrist,peakBend,peakTilt})
  assert.ok(peakElbow<16)
  assert.ok(peakNeck<6.1)
  assert.ok(peakWrist<1e-7)
  assert.ok(peakBend<.6900001)
  assert.ok(peakTilt<20)
})
test('an actor cannot anticipate a missed blade, double up on a held frame, or move on a reverse seek',()=>{
  const f=sample(cases.miss,.52),taps=[]
  const original=f.sample
  f.sample=t=>{taps.push(t);return original(t)}
  trial.directAttention(f)
  assert.ok(taps.length>0&&taps.length<=3)
  assert.ok(taps.every(t=>t>0&&t<f.u))
  const first=structuredClone(f.target.attention)
  for(const t of [.79,.94,.08,.315,.86,.52])frame(cases.miss,t)
  trial.directAttention(f)
  assert.deepEqual(f.target.attention,first)
  const hold=frame(cases.hit,.5,{remap:true}),later=frame(cases.hit,.521,{remap:true})
  assert.equal(hold.u,later.u)
  assert.deepEqual(hold.actor.attention,later.actor.attention)
  assert.deepEqual(hold.target.attention,later.target.attention)
  assert.deepEqual(paint(hold.target),paint(later.target))
  assert.ok(hold.target.attention.blink===0)
  assert.ok(frame(cases.hit,.555).target.attention.blink>.99)
  assert.ok(frame(cases.hit,.667).target.attention.blink===0)
  assert.ok(frame(cases.cover,.52).target.attention.blink===0)
  assert.equal(frame(cases.block,.545).target.attention.cue,'guard')
  assert.ok(frame(cases.block,.545).target.attention.squeeze>0)
})
test('the turning page, returning bead, and parcel have different leads',()=>{
  const look=(b,t,who='actor')=>frame(b,t)[who].attention
  const head=(b,t,who='actor')=>arc(paint(frame(b,t)[who]))
  assert.ok(look(book,.12).lid>.1&&look(book,.12).lean===0)
  assert.ok(head(book,.42)<head(book,.325)-.8&&head(book,.42)<head(book,.528)-.8)
  assert.ok(head(book,.65)<head(book,.54)-.8&&head(book,.65)<head(book,.73)-.8)
  assert.ok(look(book,.38).near>look(book,.43).near)
  assert.ok(look(cases.forget,.41).lid>look(book,.41).lid)
  assert.ok(head(brew,.816)<head(brew,.73)-4)
  assert.ok(head(brew,.816)<head(brew,.887)-3)
  assert.ok(head(brew,.887)>head(cases.failed,.887)+4)
  for(const partial of [{failed:true},{quantity:0},{confirmed:false},{prizes:[{gained_qty:0}]},{prizes:[]}]){
    assert.equal(look({...brew,...partial},.855).cue,'furnace')
  }
  for(const b of [gift,cases.swap,{...gift,tradeRecipient:'actor'}]){
    const who=b===gift?'actor':'target',other=b===gift?'target':'actor'
    assert.equal(look(b,.401,who).cue,'give')
    assert.equal(look(b,.401,other).cue,'receive')
    assert.ok(look(b,.577,who).near<0&&look(b,.577,other).near>0)
    assert.ok(look(b,.64,who).pitch<look(b,.64,other).pitch)
    for(const partial of [{confirmed:false},{quantity:0},{item:{qty:0}},{tradeRecipient:''}]){
      eq(look({...b,...partial},.577,who).near,0)
    }
  }
  assert.ok(look(cases.miss,.455,'target').pitch<-.014)
  assert.ok(look(cases.miss,.579,'target').pitch>.051)
  assert.ok(abs(look(cases.miss,.87,'target').pitch)<.02)
  const moving=frame(cases.retreat,.42).actor
  assert.ok(abs(arc(paint(moving)))<abs(arc(moving.p)))
})
test('still, travelling, letters, seated, drinking and passive figures retain the public pose',()=>{
  for(const b of [{family:'letter'},{family:'letter',sender:true},{family:'move'},
      {family:'train',mode:'meditate'},{family:'use',mode:'eat'},{family:'forge',mode:'forge'},
      {...cases.hit,pending:true},{...cases.hit,rejected:true},{...book,timeout:true}]) {
    const f=frame(b,.51)
    for(const a of f.cast)assert.equal(paint(a),a.p)
  }
  const f=sample(book,.402),a=f.actor
  for(const flags of [{notice:true},{calm:true}])assert.equal(trial.attentionFor({...f,...flags},a),undefined)
  for(const flags of [{role:'reserve'},{hidden:true},{p:null},{s:null}])assert.equal(trial.attentionFor(f,{...a,...flags}),undefined)
  const idle=sample(cases.bow,.5)
  trial.directAttention(idle,false)
  assert.ok(idle.cast.every(a=>!a.attention))
  const exchange=sample(cases.hit,.53)
  const bystander={...exchange.target,id:'unrelated'}
  exchange.cast.push(bystander)
  trial.directAttention(exchange)
  assert.equal(bystander.attention,undefined)
  const rest=frame(book,.44,{resting:1}).actor
  eq(arc(paint(rest)),arc(rest.p))
})
test('camera-hand data drives the visible watcher, no phantom self or camera rotation',()=>{
  for(const sign of [1,-1]){
    const f=sample(cases.miss,.445,{sign})
    const x=f.actor,z=f.target
    const eye=trial.eyeLine(z)
    delete x.s
    x.hidden=true;x.cameraBlade=true
    x.p={action:'sword',angle:-.1}
    f.sample=()=>({tip:x.tip,hand:x.hand})
    const poses=[]
    for(const [dx,dy] of [[.36,-.42],[.36,.42],[-.42,.87]]){
      x.tip={x:eye.x+dx*z.h*z.sign,y:eye.y+dy*z.h}
      trial.directAttention(f)
      assert.equal(x.attention,undefined)
      poses.push(z.attention.pitch)
      assert.equal(z.attention.cue,'point')
    }
    assert.ok(poses[0]<-.062&&poses[1]>.062&&abs(poses[2])<1e-6)
    const first=sample(gift,.578,{sign})
    first.target.hidden=true
    delete first.target.s
    delete first.target.p
    trial.directAttention(first)
    assert.equal(first.target.attention,undefined)
    assert.equal(first.actor.attention.cue,'give')
    assert.ok(Number.isFinite(first.actor.attention.pitch))
  }
})

// No rasterizer. Record affine transforms of the visible head and eyelids
// only, using synthetic blank canvases and no image file, URL or process.
function trace(){
  let m=[1,0,0,1,0,0]
  const stack=[],masks=[],paths=[]
  const valid=(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v))}
  const gradient={addColorStop:valid}
  const c=new Proxy({
    globalAlpha:1,
    save(){stack.push([m.slice(),this.globalAlpha])},
    restore(){assert.ok(stack.length);[m,this.globalAlpha]=stack.pop()},
    scale(x,y){valid(x,y);m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y},
    translate(x,y){valid(x,y);m[4]+=m[0]*x+m[2]*y;m[5]+=m[1]*x+m[3]*y},
    rotate(t){
      valid(t)
      const [a,b,c,d,x,y]=m
      m=[a*cos(t)+c*sin(t),b*cos(t)+d*sin(t),c*cos(t)-a*sin(t),d*cos(t)-b*sin(t),x,y]
    },
    setTransform(...v){valid(...v);m=v},
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    createPattern:()=>({}),
    drawImage(image,...v){valid(...v);masks.push({image,v,m:m.slice()})},
    fill(shape){if(shape?.d)paths.push({d:shape.d,m:m.slice(),alpha:this.globalAlpha})}
  },{get:(o,k)=>o[k]??valid})
  const pad={naturalHeight:2000,naturalWidth:1200,complete:true,append(){},getContext:()=>c}
  return {c,pad,masks,paths,done:()=>assert.equal(stack.length,0)}
}
test('drawing never distorts the face or adds an extra pupil and small faces omit the accent',async t=>{
  const stubs={
    document:{createElement:()=>trace().pad},
    Path2D:class{constructor(d){this.d=d;assert.doesNotMatch(d||'',/NaN|Infinity|undefined/)}},
    Image:class{complete=true;naturalWidth=1024;decode(){return Promise.resolve()}},
    createImageBitmap:undefined,
    fetch:()=>assert.fail('no traffic allowed')
  }
  for(const [key,value] of Object.entries(stubs)){
    const old=globalThis[key]
    globalThis[key]=value
    t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old})
  }
  await trial.dressRoom()
  let heads=0,shown=0,muted=0
  for(const [art,w] of entries)for(const sign of [1,-1])for(const h of [52,120,245,400]){
    const u=.342
    const a=trial.dancerPosition(art,420,514,h,sign,book,u,'actor',0)
    assert.ok(a?.s?.mask,art)
    a.role='actor'
    const f={u,actor:a,cast:[a],h,sign,beat:book}
    trial.directAttention(f)
    const pose=paint(a)
    const out=trace()
    trial.drawDancer(out.c,a)
    out.done()
    const head=out.masks.filter(d=>d.image===a.s.mask.q)
    assert.equal(head.length,1)
    heads++
    const {v,m:[xx,xy,yx,yy,px,py]}=head[0]
    const expected=a.project(pose.neck)
    eq(px,expected.x);eq(py,expected.y)
    eq(hypot(xx,xy),h/1000);eq(hypot(yx,yy),h/1000)
    eq(xx*yx+xy*yy,0);eq(xx*yy-xy*yx,sign*(h/1000)**2)
    eq(v[2]/a.s.mask.w,a.s.headSize);eq(v[3]/a.s.mask.h,a.s.headSize)
    eq(Math.atan2(xy,sign*xx),pose.lean+pose.head)
    const eyes=w.eyes||[]
    const detail=out.paths.filter(({d})=>/^M-\d+(?:\.\d+)? 0Q0 [\d.-]+ [\d.]+ 0Q0 -[\d.]+ -[\d.]+ 0Z$/.test(d))
    const expectedEyes=eyes.filter(([,,r])=>r*2*a.s.headSize*h/1000>1.85)
    assert.equal(detail.length,expectedEyes.length,art+' '+h)
    for(const [i,{m,alpha}] of detail.entries()){
      const [ex,ey]=expectedEyes[i]
      const [cx,cy]=a.s.faceAt,k=a.s.headSize
      assert.ok(alpha>0&&alpha<=1)
      eq(m[4],px+(xx*(ex-cx)+yx*(ey-cy))*k)
      eq(m[5],py+(xy*(ex-cx)+yy*(ey-cy))*k)
    }
    shown+=detail.length
    muted+=eyes.length-detail.length
    if(!w.eyes||h===52)assert.equal(detail.length,0)
  }

  assert.equal(heads,entries.length*8)
  assert.ok(shown>88&&muted>=88)
})
test('a shoulder takes the impact before the neck, and the post-contact head swing is gentler',()=>{
  const rows=[]
  for(const duration of [720,900,1310,1450,2200]){
    let before=0,after=0,miss=0,quiet=0,total=0
    for(const span of [1.4,4.25])for(const [s,r] of [[wardrobe.maple,wardrobe.pine],[wardrobe.npc1,wardrobe.crowd2]]){
      for(const [name,b] of Object.entries(cases)){
        const prev=new Map()
        for(let i=0;i<=Math.ceil(duration*.06);i++){
          const u=min(1,i/(duration*.06))
          const f=frame(b,u,{span,s,r,duration,remap:true})
          for(const a of f.cast){
            const p=paint(a)
            total++
            if(prev.has(a.role)){
              const [original,now]=prev.get(a.role)
              const jump=abs(arc(p)-now)
              const old=abs(arc(a.p)-original)
              if(a.attention.cue==='hit'){
                before=max(before,old)
                after=max(after,jump)
              }else if(a.attention.cue==='point')miss=max(miss,jump)
              else if(!p.combat)quiet=max(quiet,jump)
            }
            prev.set(a.role,[arc(a.p),arc(p)])
            for(const arm of ['near','far']){
              assert.ok(bend(p[arm],arm==='near'?p.grasp:p.other)<.6900001,name)
              assert.ok(norm(p[arm][2],a.p[arm][2])<1e-7,name)
              assert.ok(norm(p[arm][1],a.p[arm][1])<16,name)
            }
          }
        }
      }
    }
    rows.push({duration,total,before:+before.toFixed(2),after:+after.toFixed(2),miss:+miss.toFixed(2),quiet:+quiet.toFixed(2)})
    assert.ok(after<before)
    assert.ok(miss<4)
    assert.ok(quiet<4)
  }

})

test('public first-person wrist sampling preserves contact and sets the watcher, in wide and compact views',async t=>{
  const stubs={
    document:{createElement(tag){
      const {pad}=trace()
      if(tag==='img'){pad.naturalWidth=1254;pad.naturalHeight=836}
      return pad
    }},
    Path2D:class{constructor(d){assert.doesNotMatch(d||'',/NaN|Infinity/)}},
    createImageBitmap:undefined,
    fetch:()=>assert.fail('no traffic allowed')
  }
  for(const [key,value] of Object.entries(stubs)){
    const old=globalThis[key]
    globalThis[key]=value
    t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old})
  }
  const {drawEye}=await import('../src/static/theatreEye.js')
  const self='actor'
  let samples=0,missError=0,hitError=0
  for(const [width,height,h] of [[1360,816,281],[375,740,169],[510,375,141]]){
    const small=width<650,floor=.83*height
    for(const b of [{...cases.miss,missed:true},cases.hit,cases.spear,battle('warhammer',{missed:true}),gift]){
      const stage={first:true,duo:true,h,sign:-1,x:width*.5,y:floor-.062*h,left:0,right:width,span:width,floor}
      stage.places=stations(b,stage,self)
      for(const u of [.32,.418,.473,.495,.5,.546,.621,.755]){
        const clock=u*1.31
        const q=stance({beat:b,u,self},stage,b.family==='battle')
        const target={...trial.dancerFrame(wardrobe.pine,q.tx,q.ty,h,1,b,u,'recipient',clock),role:'recipient',id:'recipient'}
        const actor={x:q.x,y:q.y,h,hidden:true,id:self,role:'actor',sign:-1,face:{x:q.x-h*.23,y:q.y-h*.704}}
        const contact={x:target.chest.x+.024*h,y:target.chest.y+.047*h}
        const f={beat:b,actor,target,cast:[actor,target],home:q.home,contact,u,h,sign:-1,clock,stage,duration:1310,guards:[]}
        f.handLayer=drawEye(trace().c,f,{self,width,height,small,floor})
        assert.ok(actor.cameraHand)
        assert.equal(typeof f.handLayer,'function')
        const before=structuredClone([actor.hand,actor.tip,f.sample(.421).tip,contact,target.hand])
        trial.directAttention(f)
        assert.deepEqual([actor.hand,actor.tip,f.sample(.421).tip,contact,target.hand],before)
        assert.equal(actor.attention,undefined)
        assert.equal(target.attention.cue,b===gift?'receive':b.hit?'hit':'point')
        assert.ok(Number.isFinite(target.attention.pitch))
        if(u===.5&&b.missed){
          missError=max(missError,hypot(actor.tip.x-target.x-.332*h,actor.tip.y-target.face.y+.073*h))
        }
        if(u===.5&&b.hit){
          hitError=max(hitError,hypot(actor.tip.x-contact.x,actor.tip.y-contact.y))
        }
        samples++
      }
    }
  }
  console.log({firstPersonSamples:samples,missError,hitError})
  assert.ok(missError<.2&&hitError<.06)
})
