// Screen positions come from the world. A combat pair uses the same two
// places even when the initiative changes hands. Distances here are expressed
// in standing heights, with positive travel along the character's own facing.
import {phase,env,unit,mix,battleStep} from './theatrePoses.js'

const {abs,max,min,sin,PI}=Math
const clip=(x,a,b)=>max(a,min(b,x))
const ranged=b=>b.range==='far'||b.grip?.key==='bow'||b.weapon?.key==='bow'||['siphon','seize','trap','array'].includes(b.mode)
export const handover=b=>b.family==='gift'||b.family==='trade'||b.mode==='impart'
export const stillBeat=b=>b.rejected||b.family==='battle'&&['end','timeout'].includes(b.mode)||
  b.family==='world'&&!['guard','unguard'].includes(b.mode)||b.family==='sight'&&b.mode==='plan'

// Plan once per pair. A reply by bow, guard or spell is part of the
// same exchange and must not silently move either actor between beats.
export function pairPlans(beats){
  const links=new Map()
  for(const b of beats){
    if(b.family!=='battle'||!b.actor||!b.target||b.target===b.actor)continue
    const key=JSON.stringify([b.actor,b.target].sort())
    let pair=links.get(key)
    if(!pair){pair={far:true,shield:false,bow:false};links.set(key,pair)}
    if(b.defenders?.length)pair.shield=true
    if(b.grip?.key==='bow'||b.weapon?.key==='bow'||b.replyGrip?.key==='bow')pair.bow=true
    if(!ranged(b))pair.far=false
    b.plan.pair=pair
  }
  // A solo defence, loss or closing caption should not pull a duellist
  // from their station to the centre of a replay. Remember only pairs
  // that have actually been seen. A departed partner cannot reappear.
  const last=new Map(),gone=new Set()
  for(const b of beats){
    if(b.family!=='battle')continue
    if(b.plan.pair){
      last.set(b.actor,{target:b.target,pair:b.plan.pair,grip:b.replyGrip})
      last.set(b.target,{target:b.actor,pair:b.plan.pair,grip:b.grip})
    }else if(!b.hit&&(!b.target||b.target===b.actor)&&last.has(b.actor)){
      const near=last.get(b.actor)
      b.plan.station={...near,keep:!gone.has(near.target)&&b.mode!=='end'}
    }
    if(b.mode==='death'||b.escape===true||b.escapable===true)gone.add(b.actor)
    if(b.dead&&['array','trap'].includes(b.mode))gone.add(b.target)
  }
}

function partnerAtLens(v,fight,shield,far){
  const h=v.h,side=shield&&fight?.49:far&&fight?.427:.237
  let x=v.x-side*h
  const left=v.left+h*.48,right=v.right-h*.48
  for(const p of v.lookouts||[]){
    if(p.h<h*.66||!Number.isFinite(p.x))continue
    const gap=h*(fight?.496:.33)+p.h*.221
    if(abs(p.x-x)>=gap)continue
    const candidate=p.x+(p.x>=x?-gap:gap)
    if(candidate>=left&&candidate<=right)x=candidate
  }
  return {x:clip(x,left,right),y:v.y-h*.063}
}

export function stations(b,v,self,pair){
  const {duo,sign,h,from:a,to:z}=v
  const fight=b.family==='battle',far=pair?.far??ranged(b),shield=pair?.shield??!!b.defenders?.length
  const meet=duo&&handover(b)
  const partner=b.actor===self?a:b.target===self?z:undefined
  const floor=v.y
  if(v.first&&duo){
    // A viewer is looking over the right wrist. The other person has a
    // fixed eyeline throughout the exchange, including the counterattack.
    if(b.actor!==self&&b.target!==self&&b.defenders?.some(p=>p.id===self)){
      // Looking between the threat and the person we are protecting.
      return {x:v.x-.553*h,y:floor-.064*h,tx:v.x+.538*h,ty:floor-.061*h,gap:1.091}
    }
    const see=partnerAtLens(v,fight,shield,far)
    const eye={x:v.x+.19*h,y:v.floor*.743+.36*h}
    const [a,z]=b.actor===self?[eye,see]:[see,eye]
    const home=b.actor===self?{x:v.x+.8*h,y:floor}:see
    const adverse=b.actor===self?see:{x:v.x+.846*h,y:floor}
    return {x:a.x,y:a.y,tx:z.x,ty:z.y,gap:abs(eye.x-see.x)/h,home,adverse}
  }
  if(!duo){
    // Work, reading and meditation happen on the same patch of ground.
    const bias=b.family==='build'?.29:fight?.145:b.family==='train'||b.family==='break'||b.family==='soul'?.03:.195
    const wanted=a?.x??v.x-sign*h*bias
    const edge=h*min(.37,v.span/h*.25)
    const x=clip(wanted,v.left+edge,v.right-edge)
    return {x,y:floor,tx:x+sign*h*.57,ty:floor,gap:.57}
  }
  const span=v.span/h
  const original=a&&z?abs(z.x-a.x)/h:0
  const margin=min(.435,span*.208)
  // Never run up to a target at bow range. Do shorten a very wide gap
  // for a hand-to-hand exchange, keeping the camera's subject stationary.
  const near=meet?.82:!fight?.97:far?1.68:shield?1.425:1.215
  const lo=meet?.805:!fight?.84:far?1.23:shield?1.22:.94
  const hi=meet?.845:!fight?1.05:far?1.91:shield?1.445:1.34
  const band=!fight?1.14:shield?1.185:far?1.026:.997
  const ceiling=mix(band,hi,phase(span,1.89,3.56))
  let gap=min(max(.62,span-2*margin),clip(original||near,lo,hi),ceiling)
  if(partner&&fight&&!far){
    // If a tall companion stands between the player and a wild target,
    // keep the point of impact clear of the companion's body. Let the
    // attacker step through, with the original spectator still in place.
    const direction=(partner===a?1:-1)*sign
    for(const p of v.foreground||[]){
      if(p.id===b.actor||p.id===b.target)continue
      const ahead=(p.x-partner.x)*direction/h
      if(p.h>.66*h&&ahead>.35&&ahead<gap+.14){
        const room=span-2*margin
        const wide=clip(ahead+.634,shield?1.208:1.13,1.418)
        gap=min(room,max(gap,wide))
      }
    }
  }
  // Leave space for both a fully drawn bow and a defender stepping
  // between the pair. Never push the defender past the archer.
  if(shield&&pair?.bow)gap=max(gap,min(span-2*margin,1.32))
  const mid=a&&z?(a.x+z.x)*.5:(a?.x??z?.x??v.x)
  const fixed=partner||a||z
  let centre=fixed?fixed.x+(fixed===a?1:-1)*sign*h*gap*.5:v.x
  if(a&&z&&original<min(gap+.2,hi+.08))centre=mix(centre,mid,meet?.75:original<=gap+.06?.34:.14)
  const pad=h*(gap*.5+margin)
  centre=clip(centre,v.left+pad,v.right-pad)
  const x=centre-sign*h*gap*.5,tx=centre+sign*h*gap*.5
  // Preserve the tiny depth difference of nearby actors. An icon for a
  // resource pool is not the fighting beast's footprint.
  const depth=p=>p&&p.kind!=='beast'&&p.h>h*.79?clip(p.y-floor,-.043*h,.037*h):0
  return {x,y:floor+depth(a),tx,ty:floor+depth(z),gap}
}

export function stance(f,v,attacks){
  const {beat:b,u}=f,{sign,h,duo,first}=v
  const {x:ax,y:ay,tx:zx,ty:zy,gap}=v.places
  const fight=b.family==='battle'
  let travel=0,receive=0
  if(fight&&!b.rejected&&!f.calm){
    if(b.mode==='escape'||b.mode==='move'){
      const escape=b.escape??b.escapable
      travel=escape===true?-.354:escape===false?-.213:-.142
    }else if(attacks&&!ranged(b)){
      const short=!b.hit?.172:0
      const extension=b.actorBeast?(b.defenders?.length?1.085:b.blocked?.62:.49)
        :.767+(b.defenders?.length?.423:b.blocked?.115:0)
      travel=duo?clip(gap-extension-short,b.hit?.025:0,b.actorBeast?.81:.68):.172
    }
    if(b.hit&&!b.defenders?.length){
      receive=b.blocked?-.025:-clip(.062+Math.sqrt(max(0,b.impact||0))*.104,.062,.171)
    }
  }
  if(first)travel=receive=0
  const shift=fight?battleStep(b,u,'actor',travel):{dx:0,lift:0}
  const reply=fight?battleStep(b,u,'recipient',receive):{dx:0}
  let x=ax+sign*shift.dx*h,y=ay-shift.lift*h
  let tx=zx-sign*reply.dx*h,ty=zy
  if(!b.rejected&&!f.calm){
    if(duo&&handover(b)){
      const meet=env(u,.116,.434,.623,.921)*.045*h
      x+=sign*meet;tx-=sign*meet
    }
    if(b.family==='move'){
      x+=sign*(phase(u,.02,.982)-.5)*.87*h
      y-=env(u,.01,.14,.84,.976)*abs(sin(PI*u*4.8))*h*.025
    }
    if(b.family==='break'&&!b.failed&&b.mode==='through')y-=h*.041*env(u,.275,.559,.689,.936)
    if(b.family==='rift'&&b.mode==='enter')y-=h*.057*env(u,.29,.56,.68,.996)
  }
  const stab=fight&&attacks&&!ranged(b)?env(u,.293,.501,.556,.87):0
  if(first&&duo&&b.target===f.self)x+=sign*stab*(b.actorBeast?.201:.115)*h
  const recoil=receive?unit(-reply.dx/.155):0
  const home=v.places.home||{x:ax,y:ay},adverse=v.places.adverse||{x:zx,y:zy}
  return {x,y,tx,ty,travel,receive,recoil,home,adverse}
}

// A measured hold at the point of contact. Keep the wall clock, input,
// sky, sound timeline and bystanders running, only remap this exchange.
export function impactTime(b,t,duration){
  if(b.family!=='battle'||!b.hit||b.rejected||b.aim||b.timeout||t<=.50||t>=.79)return t
  const hold=(ranged(b)?29:b.blocked||b.defenders?.length?47:b.actorBeast?61:54)/max(650,duration)
  const stop=.50+hold
  if(t<=stop)return .5
  const u=(t-stop)/(.79-stop)
  return mix(.50,.79,u*(1+(hold/.29)*u*(1-u)))
}
