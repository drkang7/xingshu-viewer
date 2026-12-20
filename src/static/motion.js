// Time is in seconds. This module knows nothing about the DOM, credentials or game commands.
// A performer remembers whom she is watching, how much an interruption surprised her,
// and the velocity of each independent joint. No repeated pose clip or clock-wide phase.
const PI=Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const mix=(a,b,k)=>a+(b-a)*k
const env=(t,rise,hold,fall)=>ease(t/rise)*(1-ease((t-rise-hold)/fall))
const lead=(t,offset=.0)=>1-Math.exp(-Math.max(0,t-offset)*7)
const TURN={cat:1,sit:1,whale:-1,fox:-1,human:1,beast:-1}
const priority={wander:0,partner:1,look:2,focus:3,listen:4,touch:5,ear:5,tail:5,
  greeting:5,letter:6,gift:6,reply:6,battle:8,forge:7,break:8,smoke:9,rift:7}
const life={wander:[.65,2.8],partner:[1.25,3.42],look:[.77,1.48],focus:[1.34,2.47],
  listen:[1,2.5],touch:[1.25,2.28],ear:[1.15,1.8],tail:[1.05,2.01],greeting:[1.45,2.32],
  letter:[1.44,2.33],gift:[1.72,2.68],reply:[1.27,2.9],battle:[.95,1.79],
  forge:[1.26,2.38],break:[1.9,2.86],smoke:[1.12,2.27],rift:[1.42,2.24]}
export const seeded=seed=>()=>{
  seed=(1664525*seed+1013904223)>>>0
  return seed/4294967296
}
export const rest=()=>({neck:0,lean:0,rise:0,drift:0,listenL:0,listenR:0,tail:0,
  middle:0,tip:0,hair:0,locks:0,lace:0,cloth:0,jewel:0,paws:0,gazeX:0,gazeY:0,
  lids:0,voice:0,warm:0,reach:0,relax:0})
export class Performer{
  constructor(species='human',random=Math.random){
    this.kind=species;this.rand=random
    this.p=rest();this.v=rest();this.age=0
    this.side=TURN[species]||1
    this.calm=species==='sit'
    this.curiosity=this.range(.78,1.14)
    this.cycle=this.range(.065,.98)
    this.tempo=this.range(3.4,5.3)*(this.calm?1.65:1)
    this.arc=this.range(.315,.448);this.intake=this.range(.74,1.03)
    this.blinkAt=this.range(1.15,5.6);this.blink=null
    this.nextEar=this.range(.8,4.4);this.flick=null
    this.nextIdle=this.range(.25,2.6);this.tailAt=this.range(.2,1.3)
    this.tailRest=this.range(-.27,.45);this.leanAt=0
    this.sway=0;this.stretch=0
    this.move=null;this.waiting=null
    this.tapTime=-10;this.taps=0;this.hearTime=-5;this.whisperUntil=-1
    this.hasFocus=false;this.hover=false;this.pairAt=this.range(1.7,5.6)
    this.interestUntil=0;this.goal=null;this.pendingLook=null
    this.wind=0;this.gustAt=0;this.gust=0
    this.contactUntil=-1;this.hand=0;this.pressure=0;this.sootheAt=0;this.held=null
    this.avoid=0;this.flitAt=0;this.sweep=0
    this.alertness=this.range(.76,1.14);this.startledAt=-5
    this.nextRest=this.range(9,26);this.restingUntil=0
    this.lookKey=0;this.glanceAt=0;this.gx=this.gy=0
  }
  range(a,b){return mix(a,b,this.rand())}
  blinkNow(soft=false){
    if(this.calm)return
    this.blink={at:this.age,shut:this.range(.049,.086),pause:soft?this.range(.23,.54):this.range(.024,.072),
      open:soft?this.range(.147,.25):this.range(.093,.164)}
    this.blinkAt=this.age+this.range(2.25,6.4)
    if(!soft&&this.rand()<.11)this.blinkAt=this.age+this.range(.34,.51)
  }
  perk(side=0,scale=1,twice=false){
    this.flick={at:this.age,side:side|| (this.rand()<.5?-1:1),scale,twice}
    this.nextEar=this.age+this.range(2.4,7.8)
  }
  cue(action,x=0,y=0,wait=0,intensity=1){
    if(!(action in priority))return false
    const time=this.age
    const key=priority[action]
    if(wait>0){
      if(!this.waiting||this.waiting.key<=key)this.waiting={key,action,x,y,at:time+wait,intensity}
      return true
    }
    if(key>=3)this.restingUntil=0
    if(action==='reply'){
      if(time-this.hearTime<.15)return false
      this.hearTime=time
      this.whisperUntil=time+this.range(.92,2.27)
      this.syllableAt=time
    }
    const old=this.move
    if(old&&old.level>key&&time<old.until-.21)return false
    if(['ear','tail','touch','greeting'].includes(action)){
      const gap=time-this.tapTime
      if(gap<.17)return false
      this.taps=gap>3.5?1:Math.min(5,this.taps+1)
      this.tapTime=time
      intensity*=gap<1.1?(.91-.065*this.taps):1
    }
    const [a,b]=life[action]||[.9,1.3],until=time+this.range(a,b)
    const startle=['battle','smoke','break'].includes(action)
    const soft=['ear','touch','gift','greeting','partner'].includes(action)
    const glance=soft&&this.rand()<.55
    this.move={action,level:key,at:time,until,x:clamp(x,-1,1),y:clamp(y,-1,1),
      strength:intensity*this.range(.83,1.08),side:this.rand()>.5?1:-1,soft,startle,glance}
    this.nextIdle=until+this.range(.55,3.5)
    this.glanceAt=time
    if(key>=3&&action!=='focus'||key===2&&this.rand()<.21){
      this.perk(Math.sign(x),startle?1.17:soft?.83:.67,action==='ear'||this.rand()<.28)
      this.tailAt=time+.16
    }
    if(startle){this.held=null;this.pressure=0;this.startledAt=time}
    if(startle||action==='ear'||action==='touch'&&this.rand()<.75)this.blinkNow(soft&&!startle)
    else if(glance||action==='letter'||action==='focus')this.blinkAt=Math.min(this.blinkAt,time+this.range(.19,.43))
    return true
  }
  hold(part,x,y,side){
    this.held={at:this.age,part,x,y,side,received:false}
  }
  release(){
    const active=!!this.held?.received
    this.held=null
    return active
  }
  // Speed and distance are measured in fractions of a body, irrespective of camera zoom.
  stroke(where,x,y,dx,dy,elapsed,held=false){
    const t=this.age
    if((this.move?.level||0)>5||elapsed<=0||elapsed>.23)return
    const length=Math.hypot(dx,dy)
    if(length<.0004||length>.174)return
    const speed=length/Math.max(.009,elapsed)
    const tail=where==='tail',ear=where==='ear'
    const part=ear?'ear':tail?'tail':'touch'
    this.contactUntil=t+.22
    if(tail){
      const sense=this.kind==='whale'?1:-1
      const sweep=clamp((dy*sense+.5*dx)/Math.max(.012,elapsed),-1,1)
      this.sweep=clamp(this.sweep+sweep*length*10,-1,1)
      if(speed>.94&&t>=this.flitAt){
        this.cue('tail',x,y,0,.72)
        this.flitAt=t+this.range(.72,1.3)
      }
      return
    }
    if(speed>1.32){
      if(t>=this.flitAt){
        this.avoid=clamp(Math.sign(-dx||x)*(speed-.74),-1,1)
        this.flitAt=t+this.range(.48,.94)
        this.perk(Math.sign(x),1.12)
        if(ear||this.rand()<.65)this.blinkNow()
      }
      return
    }
    const gain=length*(held?9.1:5.33)*(ear?1.27:.91)*(1-.59*ease((speed-.49)/.86))
    this.pressure=clamp(this.pressure+gain,0,1)
    this.hand=clamp(x*6.1+dx*8,-1,1)
    if(this.pressure>.29&&t>=this.sootheAt){
      if(this.cue(part,x*.48,y*.61,0,.8)){
        this.sootheAt=t+this.range(1.42,2.68)
        this.blinkNow(true)
      }
    }
  }
  see(x,y,dist,pressed=false,part='touch'){
    const t=this.age
    this.hover=dist<.66
    if(pressed)return this.cue(part,x,y)
    if(dist>1.42){
      this.pendingLook=null;this.interestUntil=Math.min(this.interestUntil,t+.32)
      if(this.move?.action==='look')this.move.until=Math.min(this.move.until,t+.43)
      return
    }
    if(!this.pendingLook)this.pendingLook={since:t,delay:this.range(.055,.192)}
    this.goal={x:clamp(x,-1,1),y:clamp(y,-1,1)}
    this.interestUntil=t+this.range(1.48,2.72)
  }
  advance(seconds,weather=0,focus=false){
    if(focus&&!this.hasFocus)this.cue('focus',0,-.15)
    this.hasFocus=focus
    const dt=clamp(seconds,0,.12)
    const n=Math.max(1,Math.ceil(dt*100))
    for(let i=0;i<n;i++)this.step(dt/n,weather)
    return this.p
  }
  follow(name,target,w,z,h){
    // Fixed-size substeps integrate acceleration; retained velocity lets actions interrupt one another.
    const p=this.p,v=this.v
    const a=(target-p[name])*w*w-v[name]*(2*z*w)
    v[name]+=a*h;p[name]+=v[name]*h
  }
  step(h,wind){
    const t=this.age+=h, k=this.kind, whale=k==='whale',fox=k==='fox',cat=k==='cat'||k==='sit'
    const small=k==='human'||k==='beast'
    const calm=this.calm, sign=this.side
    const p=this.p,v=this.v
    if(this.move&&t>this.move.until)this.move=null
    if(this.held&&(this.move?.level||0)<=5){
      const f=this.held,held=t-f.at
      if(held>=.18){
        if(!f.received){
          f.received=true
          this.cue(f.part,f.x,f.y,0,.81)
          if(f.part==='ear')this.perk(f.side,.72,true)
        }
        this.contactUntil=t+.15
        if(f.part==='tail'){
          this.sweep+=(.43*f.side-this.sweep)*(1-Math.exp(-3.2*h))
        }else{
          const lean=clamp(f.x*4+.36*f.side,-1,1)
          this.hand+=(lean-this.hand)*(1-Math.exp(-h*5.3))
          this.pressure+=(.88-this.pressure)*(1-Math.exp(-h*2.9))
        }
      }
      if(held>11)this.release()
    }
    if(this.waiting&&t>=this.waiting.at){
      const q=this.waiting;this.waiting=null
      this.cue(q.action,q.x,q.y,0,q.intensity)
    }
    if(this.pendingLook&&this.goal&&this.interestUntil>t&&t-this.pendingLook.since>=this.pendingLook.delay){
      if(!this.move||this.move.level<=2){
        if(this.move?.action!=='look')this.cue('look',this.goal.x,this.goal.y)
        if(this.move){
          this.move.x=this.goal.x;this.move.y=this.goal.y
          this.move.until=clamp(this.interestUntil,t+.12,this.move.at+4.9)
        }
      }
    }else if(this.interestUntil<t)this.pendingLook=null
    if(!small&&!calm&&t>=this.nextRest&&!this.move&&!this.pendingLook){
      // A short, irregular rest scatters quiet moments between points of interest.
      this.nextRest=t+this.range(12,34)
      this.restingUntil=t+this.range(.82,1.93)
      this.blinkNow(true)
      this.nextIdle=this.restingUntil+.12
    }
    if(t>=this.nextIdle&&!this.move){
      this.cue('wander',this.range(-.72,.86),this.range(-.5,.51),0,this.range(.35,.8))
    }
    if(t>=this.gustAt){
      this.gustAt=t+this.range(.74,2.98)
      this.gust=this.range(-.8,.72)
    }
    this.wind+=(clamp(.5*wind+this.gust,-1,1)-this.wind)*(1-Math.exp(-1.75*h))
    if(t>=this.leanAt){
      this.leanAt=t+this.range(2.38,7.17)
      this.sway=this.range(-1,1)
      this.stretch=this.range(-.52,.47)
    }
    const m=this.move, what=m?.action||'',u=m?t-m.at:0
    const level=m?.level||0
    const a=m?m.strength*ease((m.until-t)/.39):0
    const event=level>=4
    const quiet=(level<3?ease((this.restingUntil-t)/.6):0)
    this.avoid*=Math.exp(-5.6*h)
    this.pressure*=Math.exp(-(t>this.contactUntil?1.86:.27)*h)
    this.sweep*=Math.exp(-(t>this.contactUntil?3.27:1.12)*h)
    this.follow('relax',clamp(this.pressure+.33*quiet,0,1),8.8,.98,h)
    const soft=p.relax,spook=this.avoid
    const recovery=Math.exp(-Math.max(0,t-this.startledAt)*.9)
    const reflex=m?.startle?env(u,.065,.047,.53)*a:0
    const touch=what==='ear'||what==='touch'
    const kin=what==='partner'||what==='greeting'
    const bow=m?.soft?(m.glance||kin?.91:.48)*env(u,.43,.18,.63)*a:0
    const raised=what==='gift'||what==='letter'||what==='forge'||what==='break'
    const lift=raised?env(u,.35,.5,.66)*a:0
    if(t>this.glanceAt){
      this.glanceAt=t+this.range(.28,.91)
      this.gx=this.range(-.119,.119);this.gy=this.range(-.1,.1)
    }
    const aimX=(m?.x||0)*a,aimY=(m?.y||0)*a
    const look=lead(u,event?.065:.098)*this.curiosity*this.alertness
    const pace=calm?.73:1
    this.follow('gazeX',clamp(aimX*1.12+this.gx,-1,1),43,.935,h)
    this.follow('gazeY',clamp(aimY+.44*bow+this.gy,-1,1),45,.96,h)
    if(t>=this.blinkAt&&!calm)this.blinkNow()
    if(this.blink){
      const {at,shut,pause,open}=this.blink
      p.lids=env(t-at,shut,pause,open)
      if(t>at+shut+pause+open)this.blink=null
    }else p.lids=0
    if(!calm)p.lids=Math.max(p.lids,ease((soft-.33)/.57))
    if(t<this.whisperUntil&&!calm&&t>=this.syllableAt){
      this.syllableAt=t+this.range(.068,.158);this.syllable=this.rand()>.23?this.range(.25,1):0
    }
    this.follow('voice',t<this.whisperUntil&&!calm?this.syllable||0:0,31,.88,h)
    this.follow('warm',Math.max(soft,m?.soft?a:0),6,1,h)
    this.cycle+=h/this.tempo*(1+reflex*.88+.15*lift-.23*soft+.18*recovery)
    if(this.cycle>=1){
      this.cycle-=1;this.tempo=this.range(3.15,5.58)*(calm?1.53:1)*(fox?.69:1)
      this.arc=this.range(.311,.457);this.intake=this.range(.74,1.1)
    }
    const breath=(this.cycle<this.arc?ease(this.cycle/this.arc):1-ease((this.cycle-this.arc)/(1-this.arc)))-.48
    const inhale=this.intake*breath
    const nod=sign*(.059*bow-.076*reflex-.018*lift)
    const lookDown=(.046*aimY+.019*sign*aimX)*sign*look
    const nodSide=touch?m.side*env(u,.23,.18,.52)*.041*a:0
    const listening=what==='listen'?m.side*.034*env(u,.3,.35,.6)*a:0
    const stroked=soft*this.hand
    const head=(lookDown+nodSide+nod+listening+.039*stroked+.046*spook+.032*quiet*sign)*pace+this.stretch*.023+sign*inhale*.014
    this.follow('neck',clamp(head*(fox?2.5:k==='beast'?1.42:small?.59:1),fox?-.18:-.084,fox?.18:.084),calm?7.8:10.4,.87,h)
    // The pelvic anchor never moves. The torso pivots above it, the forearms follow later.
    this.follow('lean',clamp((.006*this.sway+.008*stroked+.011*spook+(.012*aimX+.008*sign*bow)*lead(u,.185)-.021*sign*reflex)*pace,-.018,.018),5.37,.93,h)
    this.follow('rise',clamp(7.4*inhale+2.6*lift-4*bow+5.2*reflex+1.45*soft-2.6*quiet,-6,7),7,.96,h)
    this.follow('drift',1.67*this.sway+aimX*2.1,4.52,.92,h)
    this.follow('reach',clamp(14.6*lift+(touch?4.2*a:0)+2*bow-2.8*reflex,0,17),7.1,.94,h)
    this.follow('paws',clamp(.027*lift-.011*bow-.019*reflex+inhale*.01,-.035,.034),7.3,.87,h)
    if(t>this.nextEar){
      this.perk(0,this.range(.37,.84),this.rand()<.19)
    }
    const flatL=.097*soft*(this.hand<0?1:.49),flatR=.097*soft*(this.hand>0?1:.49)
    if(this.flick){
      const f=this.flick,d=t-f.at
      const ear=(l)=>{
        const j=d-(f.side===l?0:.082)
        const flick=env(j,.075,.026,.16)-.23*env(j-.146,.087,.017,.147)+(f.twice?.61:0)*env(j-.285,.065,.015,.1)
        return (.188*flick*f.scale*(f.side===l?1:.46))
      }
      this.follow('listenL',-ear(-1)-flatL,29,.72,h)
      this.follow('listenR',ear(1)+flatR,30,.76,h)
      if(d>.75)this.flick=null
    }else{
      this.follow('listenL',-.024*aimX-flatL,15,.78,h);this.follow('listenR',-.021*aimX+flatR,16,.75,h)
    }
    if(t>this.tailAt){
      this.tailAt=t+this.range(.72,2.23)*(whale?1.36:1)*(calm?1.3:1)
      let x=this.range(-.98,.98)
      if(Math.abs(x-this.tailRest)<.4)x=-this.tailRest*.8
      this.tailRest=x
    }
    const flick=what==='tail'?env(u,.19,.095,.46)*(whale?1.22:-1.28)*a:0
    const impulse=reflex*(whale?.96:-1.17)+flick+(m?.soft?.45*bow:0)+this.sweep*.82+soft*.43+spook*.72
    const strength=whale?.121:fox?.159:calm?.073:.102
    const root=clamp(this.tailRest*.83+impulse+this.wind*.12,-1.15,1.15)
    this.follow('tail',root*strength,whale?3.48:fox?6.4:4.8,.79,h)
    this.follow('middle',clamp(p.tail*.76-.25*v.tail+.032*impulse,-.131,.131),whale?4.22:6.15,.72,h)
    this.follow('tip',clamp(p.middle*1.1-.32*v.middle+.033*this.wind+.077*this.sweep,-.155,.155),whale?4.9:7,.68,h)
    this.follow('hair',clamp(this.wind*.036-.12*v.neck-.07*v.lean+.008*inhale,-.055,.055),5.23,.79,h)
    this.follow('locks',clamp(.44*p.hair-.12*v.hair+.024*this.wind,-.039,.039),6.2,.84,h)
    this.follow('lace',clamp(this.wind*.056-.09*v.neck-.18*v.hair,-.075,.075),5.9,.69,h)
    this.follow('cloth',clamp(this.wind*.017-.087*v.lean+v.reach*.00038-.009*v.tail,-.018,.018),4.52,.83,h)
    this.follow('jewel',clamp(-p.neck-p.lean-.095*v.neck+.021*this.wind,-.103,.103),9.95,.52,h)
  }
}
