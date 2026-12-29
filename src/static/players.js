import {anatomy,getLayers,paintLayers,solve,partAt} from './parts.js'
import {Performer,rest} from './motion.js'

const forward={cat:1,sit:1,whale:-1,fox:-1,human:1}
const idle=rest()
const flat=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
// The director is scoped to a single stage. A painted portrait never changes the live cast.
export class Players{
  constructor(){
    this.actors=new Map()
    this.clock=0
    this.weather=0
    this.paired=false
    this.nextMeeting=0
    this.pair=null
    this.lastTouch=-10
    this.reduced=false
  }
  clear(){
    this.actors.clear();this.paired=false;this.pair=null;this.nextMeeting=0;this.lastTouch=-10
  }
  begin(now,wind){
    this.clock=now;this.weather=wind;this.paintOrder=0
    this.reduced=!!flat?.matches||globalThis.document?.documentElement?.dataset.calm==='on'
    let cat=null,whale=null
    for(const [id,a] of this.actors){
      if(now-a.last>15){this.actors.delete(id);continue}
      if(now-a.last>.26)continue
      if(a.type==='whale')whale=a
      if(a.type==='cat'||a.type==='sit')cat=a
    }
    if(!cat||!whale){this.paired=false;this.pair=null;return}
    this.pair=[cat,whale]
    if(!this.paired){this.paired=true;this.nextMeeting=now+1.65+Math.random()*3.14}
    if(now>=this.nextMeeting&&!this.reduced){
      const speaker=cat.type==='sit'||Math.random()>.5?whale:cat
      const listener=speaker===cat?whale:cat
      const dx=Math.sign(listener.x-speaker.x)
      const dy=Math.max(-.54,Math.min(.54,(listener.head-speaker.head)/speaker.h))
      if(speaker.brain.cue('partner',dx*.68,dy)){
        listener.brain.cue('partner',-dx*.83,-dy,.37+Math.random()*.48,.85)
      }
      this.nextMeeting=now+6.65+Math.random()*10.55
    }
  }
  hit(x,y){
    let best=null
    for(const a of this.actors.values()){
      if(!a.sheet||this.clock-a.last>.24||best&&best.a.order>a.order)continue
      const u=(x-a.x)*a.flip/a.h+.5*a.aspect,v=(y-a.y)/a.h+.5
      if(v<-.13||v>1.15||u<-.2||u>a.aspect+.2)continue
      const part=partAt(a.sheet,a.bones,u*a.sheet.H,v*a.sheet.H)
      if(!part)continue
      const dx=(x-a.eye)*a.flip/a.h,dy=(y-a.head)/a.h
      const zone=part.endsWith('Ear')?'ear':['tip','middle','tail'].includes(part)?'tail':'touch'
      best={a,zone,dx,dy,part}
    }
    return best
  }
  pointer(x,y,press=false,held=false){
    if(this.reduced)return
    const hit=this.hit(x,y)
    if(!press){
      for(const a of this.actors.values()){
        if(this.clock-a.last>.24)continue
        const dx=(x-a.eye)*a.flip/a.h,dy=(y-a.head)/a.h
        const close=Math.hypot(dx,dy)
        const near=hit?.a===a
        const b=a.brain
        if(near&&hit.zone==='ear'&&a.where!=='ear'&&this.clock-(a.brushAt??-10)>1.14){
          b.perk(hit.part==='leftEar'?-1:1,.65);a.brushAt=this.clock
        }
        if(near&&['cat','sit','whale','fox'].includes(a.type)&&
           ['head','pin','jewel','hair','locks','tail','tip','middle','leftEar','rightEar'].includes(hit.part)){
          const was=a.track
          if(was&&this.clock>was.t){
            b.stroke(hit.zone,dx,dy,(x-was.x)*a.flip/a.h,(y-was.y)/a.h,this.clock-was.t,held)
          }
          if(!was||this.clock>was.t)a.track={x,y,t:this.clock}
        }else a.track=null
        a.where=near?hit.zone:''
        b.see(dx*3,dy*2.48,(near?close:close*(a.type==='human'||a.type==='beast'?4:1.44)))
      }
      return hit?.zone
    }
    if(!hit)return
    const {a,dx,dy,zone,part}=hit
    const fresh=a.brain.see(dx*3.27,dy*2.1,0,true,zone)
    if(fresh&&zone==='ear')a.brain.perk(part==='leftEar'?-1:1,1,true)
    if(fresh&&this.pair?.includes(a)&&this.clock-this.lastTouch>.72){
      const other=this.pair.find(o=>o!==a)
      other.brain.cue('listen',Math.sign(a.x-other.x)*.78,(a.head-other.head)/other.h,.31+Math.random()*.35,.82)
    }
    this.lastTouch=this.clock
    return zone
  }
  leave(){for(const a of this.actors.values()){a.track=null;a.where='';a.brain.see(0,0,10)}}
  cue(id,what,source,delay=0,amp=1){
    const a=this.actors.get(id),target=this.actors.get(source)
    if(!a||this.clock-a.last>.45||this.reduced)return
    if(what===a.recent&&this.clock-a.sentAt<.19)return
    a.recent=what;a.sentAt=this.clock
    const dx=target?Math.sign(target.x-a.x)*.89:a.facing*.47
    const dy=target?(target.head-a.head)/a.h:what==='gift'?.62:what==='letter'?.33:-.43
    a.brain.cue(what,dx,dy,delay,amp)
  }
  render(o,img,send){
    const type=anatomy(o.art)
    if(!type)return false
    const id=o.actorId||o.art
    let a=this.actors.get(id)
    if(!a||a.type!==type){
      a={type,brain:new Performer(type),last:this.clock,pose:rest()}
      this.actors.set(id,a)
    }
    const {x,y,h,flip=1,focus=false}=o
    const aspect=img.naturalWidth/img.naturalHeight
    const sheet=getLayers(o.art,img)
    const [tx,ty]=sheet.animal?[sheet.animal.eye[0]/sheet.W,sheet.animal.eye[1]/sheet.H]:type==='sit'?[.635,.167]:type==='cat'?[.683,.102]:type==='whale'?[.36,.11]:type==='fox'?[.15,.22]:[.5,.112]
    const dt=this.clock-a.last
    a.last=this.clock;a.order=++this.paintOrder
    a.facing=sheet.animal?(tx>.5?1:-1):forward[type]||1
    a.x=x;a.y=y;a.h=h;a.aspect=aspect;a.flip=flip
    a.head=y+h*(ty-.5);a.eye=x+flip*h*aspect*(tx-.5)
    if(dt>0&&!this.reduced)a.pose=a.brain.advance(dt,this.weather,focus)
    const scale=h/sheet.H
    const pose=this.reduced?idle:a.pose
    a.bones=solve(sheet,pose);a.sheet=sheet
    paintLayers(sheet,pose,(source,ox,oy,theta)=>{
      send(source,x+flip*scale*ox,y+scale*oy,scale*source.width,scale*source.height,theta*flip)
    },a.bones)
    return true
  }
}
