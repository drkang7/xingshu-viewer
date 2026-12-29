// The same articulated wrist in the live scene and in an isolated film.
// Neither player state nor camera state is read from this module.
import {src,asset,artReady} from './core.js'
import {paintLayers,solve,getLayers} from './parts.js'
import {gleam} from './effects.js'
import {gripType,gripArc,paintGrip,clampPalm} from './theatreGrip.js'
import {env,phase,mix} from './theatrePoses.js'
import {rest} from './motion.js'

const {sin,cos}=Math
const hands=new Map(),jobs=new Map()
export function warmHand(art){
  if(hands.has(art))return Promise.resolve(hands.get(art))
  if(jobs.has(art))return jobs.get(art)
  const job=decodeHand(art).finally(()=>jobs.delete(art))
  jobs.set(art,job)
  return job
}
async function decodeHand(art){
  let sheet
  // A Blob can be rasterised off the first frame. Some browsers only
  // support the regular HTML image path. Keep both routes equivalent.
  if(globalThis.createImageBitmap)try{
    const r=await fetch(src(art),{credentials:'omit'})
    const bitmap=await createImageBitmap(await r.blob())
    try{sheet=getLayers(art,bitmap)}
    finally{bitmap.close()}
  }catch{}
  if(!sheet){
    const image=await artReady(art)
    if(image)sheet=getLayers(art,image)
  }
  if(sheet)hands.set(art,sheet)
  return sheet
}
function handSheet(art){
  if(hands.has(art))return hands.get(art)
  if(jobs.has(art))return
  const image=asset(art)
  return image&&getLayers(art,image)
}

// A seek computes its own breath, grip and hand tension from the same
// playhead as the actors. Scrubbing or rotating never advances a spring.
function filmMotion(action){
  const {clock:t,u,beat:b}=action
  const flex=env(u,.15,.435,.59,.845),resting=sin(t*1.83-.21*cos(t*.74))
  const open=b.family==='gift'||b.family==='trade'||b.family==='train'
  const carry=b.family==='battle'?.6:1
  return {enter:0,p:{...rest(),rise:resting*2.8,drift:sin(t*1.43)*1.28,
    reach:open?5.7*flex:1.78*flex,paws:(open?-.14:-.018)*flex,
    jewel:.04*sin(t*3.8)-.056*flex,lace:.06*sin(t*2.71+.231)-.026*flex,
    lean:.008*carry*resting,cloth:.019*sin(t*2.5+.4)+.052*flex,locks:.022*sin(t*1.85)}}
}
// The wrist sheet ends at a natural hem. When the controls lift the
// sleeve, carry the threads into shadow along their weave. This is a
// small static lining, sampled once per costume, behind the posed cuff.
const linings=new WeakMap()
function lining(sheet){
  if(linings.has(sheet))return linings.get(sheet)
  const w=sheet.W,h=sheet.H
  const x0=Math.floor(w*.09)
  const src=sheet.by.base.img.getContext('2d')
  const palette=src.getImageData(0,h-1,w,1).data
  const veil=document.createElement('canvas')
  veil.width=Math.ceil((w*1.32-x0)/2);veil.height=Math.ceil(h*.37)
  const c=veil.getContext('2d',{willReadFrequently:true})
  const tile=c.createImageData(veil.width,veil.height),ink=tile.data
  const blade=sheet.kind==='blade',slope=blade?.54:.79
  const edge=w-(blade?143:216)
  let q=0
  for(let i=0;i<veil.height;i++){
    const y=i*2+.5,down=i/veil.height
    const dx=(slope*(1-.46*down)+.065*sin(y*.019))*y
    const depth=(1-.75*down)*(.832+.168*Math.exp(-.023*y))
    for(let j=0;j<veil.width;j++){
      const t=x0+2*j+dx
      const s=t<w?t:edge+(w-edge-1)*cos((t-w)/(w-edge))
      const k=Math.min(w-1,Math.round(s))
      const a=4*k
      const light=depth*(1+Math.min(1,y*.028)*(.097*sin(.026*t+.005*y)+.041*cos(.054*t-.012*y)))
      ink[q++]=palette[a]*light+down*9
      ink[q++]=palette[a+1]*light+down*19
      ink[q++]=palette[a+2]*light+down*27
      ink[q++]=palette[a+3]
    }
  }
  c.putImageData(tile,0,0)
  const swatch={veil,x:x0-w}
  linings.set(sheet,swatch)
  return swatch
}
export function drawEye(over,action,{self,width:W,height:H,small,cam={mx:0,my:0},
  floor:B=H,gear='',night=false,cult=false,movement}){
  const beat=action?.beat,own=beat?.actor===self
  if(beat?.mode==='end'&&action.shot.beats.some(q=>q.actor===self&&q.mode==='death'))return
  const strike=own&&beat.family==='battle'&&!beat.aim&&!beat.timeout&&!beat.rejected&&
    ['attack','hunt','kill','counter','strike','spar','rob','chase'].includes(beat.mode)
  const parry=beat?.target===self&&beat.blocked&&beat.replyWeapon
  const bow=own&&(beat.grip?.key==='bow'||beat.weapon?.key==='bow')
  const blade=(!beat||strike||parry)&&!bow&&beat?.range!=='far'&&!cult&&
    (/镇世|剑|神兵|锋|刃|刀/.test(gear)||!!beat?.weapon||!!parry)
  const held=blade&&(own?beat.grip:parry?beat.replyGrip:null)
  const type=gripType(held)
  const tool=own&&!!beat.grip&&beat.family!=='battle'&&!beat.rejected&&!action.target
  const fist=blade||tool||bow
  const art=fist?'handblade':'palm'
  const bar=movement?0:Math.min(1,Math.max(0,(H-B)/(.137*H)))
  const compact=small&&bar&&action?.target&&!fist
  const h=Math.min(H*(blade?.42:tool||bow?.529:.35),W*(small?fist?.608:compact?.38:.456:fist?.396:.312))
  // Tuck the end of the cuff under the player rail, but leave the fingers
  // visible. On portrait screens an open palm can cover a nearby defender.
  const edgeY=B+bar*h*(fist?.054:compact?.165:.105)
  const edgeX=compact?h*(action?.guards?.length?.292:.054):0
  const sheet=handSheet(art)
  if(!sheet)return
  const {p,enter}=movement?movement(art):filmMotion(action)
  const bones=solve(sheet,p)
  const size=action?.stage,R=size?.right||W
  if(action)action.wristFloor=B
  const b=bones.grip,w=sheet.W,a=sheet.H
  const at=(x,y)=>[b.x+b.c*x-b.s*y-w,b.y+b.s*x+b.c*y-a]
  const end=fist?at(23,21):at(330,158),palm=fist?at(801,397):at(498,291)
  const melee=blade&&(own||parry)&&action.contact
  const restScale=Math.min(h,(size?.span||W)*(fist?.62:.48),B*(fist?.64:.55))/a
  // The cropped edge of a sleeve stays outside the frame. Rotate about
  // the wrist and solve the reach to the point struck in the live report.
  function sample(u){
    const acting=own&&!action.notice&&!beat.rejected&&!beat.timeout&&beat.mode!=='timeout'
    const retreat=acting&&beat.family==='battle'&&['escape','move'].includes(beat.mode)
    const lost=acting&&beat.mode==='death'
    const yieldHand=acting&&beat.mode==='surrender'
    const guard=action?.guards?.some(q=>q.id===self)
    const gesture=(acting&&!retreat&&!lost&&!yieldHand||parry||guard)
    const pole=type==='spear',maul=type==='hammer'
    const arc=type?gripArc(type,u,parry):null
    const tipAt=arc?at(arc.x,arc.y):end
    const thrust=gesture?env(u,pole?.301:maul?.313:.227,.492,.562,maul?.937:pole?.815:.91)*(beat?.aim?.26:1):0
    const wind=acting&&!retreat&&!lost&&!yieldHand?env(u,.044,.267,.325,.481):0
    const recoil=(guard||beat?.target===self&&beat.hit&&!action.guards.length)?env(u,.488,.566,.611,.818):0
    const fled=retreat&&(beat.escape??beat.escapable)
    const pull=retreat?(fled?phase(u,.17,.74):env(u,.11,.343,.459,.938)):0
    const shock=lost?env(u,.15,.318,.372,.527):retreat&&fled===false?env(u,.443,.493,.51,.623):0
    const drop=lost?.85*phase(u,.353,.951):yieldHand?.28*phase(u,.155,.794):0
    let angle=(blade?(pole?.045:maul?.119:.313)*wind-.076*thrust:.129*recoil+.117*wind-.116*thrust)+.127*shock-.181*drop
    let scale=restScale*(1+.17*thrust-.036*wind)
    const origin=(r,k)=>[R+edgeX+Math.max(4,5+k*(p.drift*2.35+cam.mx*15-343*sin(r)))+h*(pull*.244+shock*.073+(pole?.411*wind:0)),
      edgeY+Math.max(4,6+k*(cam.my*9-p.rise*2.33-p.reach*.9+Math.max(0,sin(r))*(blade?472:762)))+h*(.175*enter+recoil*.13+drop+pull*.093-.071*shock)]
    if(melee&&(beat.hit||beat.missed)&&thrust>.001){
      // A miss travels along the open edge of the silhouette. Retain
      // the same wrist and sleeve constraints as a successful thrust.
      const target=action.target
      const contact=beat.missed&&target?{
        x:target.x+(target.wild?.47:.332)*target.h,
        y:target.face.y-target.h*.073
      }:action.contact
      let r=angle,k=scale
      for(let n=0;n<5;n++){
        const [x,y]=origin(r,k)
        const dx=contact.x-x,dy=contact.y-y
        r=Math.atan2(dy,dx)-Math.atan2(tipAt[1],tipAt[0])
        k=Math.hypot(dx,dy)/Math.hypot(...tipAt)
      }
      angle+=Math.atan2(sin(r-angle),cos(r-angle))*thrust;scale=mix(scale,k,thrust)
    }
    const [x,y]=origin(angle,scale)
    const project=([rx,ry])=>({x:x+(cos(angle)*rx-sin(angle)*ry)*scale,y:y+(sin(angle)*rx+cos(angle)*ry)*scale})
    const tip=project(tipAt),hand=project(palm)
    return {x,y,hand,tip,scale,angle,arc,p:{action:type||'sword',angle:Math.atan2(tip.y-hand.y,tip.x-hand.x)}}
  }
  const pose=sample(action?.u||0)
  const {x,y,scale,angle,hand:{x:px,y:py}}=pose
  if(own&&action.actor.hidden){
    Object.assign(action.actor,{hand:pose.hand,tip:pose.tip})
    action.sample=sample
    action.actor.cameraHand=true
    if(melee)Object.assign(action.actor,{cameraBlade:true,kind:'blade',p:pose.p})
  }
  if(action?.target?.hidden&&beat.target===self){
    Object.assign(action.target,{hand:pose.hand,tip:pose.tip})
    if(parry)Object.assign(action.target,{kind:'blade',p:pose.p})
  }
  const defender=action?.guards?.find(q=>q.hidden&&q.id===self)
  if(defender)Object.assign(defender,{hand:pose.hand,tip:pose.tip})
  return ()=>{
    over.save()
    if(size||B<H){over.beginPath();over.rect(size?.left||0,0,size?.span||W,H);over.clip()}
    over.translate(x,y);over.rotate(angle)
    over.globalAlpha=night?.88:1
    if(B<H&&y<H+scale*w*.53){
      const {veil,x}=lining(sheet)
      over.save()
      if(tool||bow){
        // The work glove removes the knot of a sword hilt. Continue the
        // same oblique cut where the near cuff meets its lining.
        const hem=(b.x+b.c*858-b.s*a-w)*scale
        over.beginPath()
        over.moveTo(hem,-2)
        over.quadraticCurveTo(hem-h*.19,h*.27,hem-h*.28,h*.83)
        over.lineTo(h,h*.83);over.lineTo(h,-2);over.closePath();over.clip()
      }
      over.drawImage(veil,x*scale,-1,veil.width*2*scale,veil.height*2*scale)
      over.restore()
    }
    if(pose.arc)paintGrip(over,sheet,b,scale,held,pose.arc)
    else if(tool||bow)clampPalm(over,sheet,b,scale)
    paintLayers(sheet,p,(img,cx,cy,r)=>{
      over.save();over.translate((cx-w/2)*scale,(cy-a/2)*scale);over.rotate(r)
      over.drawImage(img,-img.width*scale*.5,-img.height*scale*.5,img.width*scale,img.height*scale)
      over.restore()
    },bones)
    over.restore()
    if(!blade&&!bow&&!own&&/照月灯|灯/.test(gear)){
      const lightY=py-h*.31
      gleam(over,px,lightY,h*.42,h*.46,'#ffcb73',.6)
      const lamp=asset('things1')
      if(lamp)over.drawImage(lamp,px-.225*h,lightY-.225*h,h*.45,h*.45)
    }
    if(!blade&&cult)gleam(over,px,py,.26*h,.18*h,'#ffed9c',.39+p.rise*.025)
  }
}
