import {phase,env,mix,unit,ease} from './theatrePoses.js'
import {spell} from './theatreLight.js'
import {vec,arc,point,drawArt,drawObject,haze,ring,dot,line,shine,sparks,gust,seed,linear,palette,tau,seal,sweep} from './theatreLight.js'
const {sin,cos,hypot,PI,atan2}=Math
const attacks=new Set(['attack','hunt','kill','pounce','counter','strike','spar','rob','siphon','chase','seize','array','trap'])
const guards=new Set(['guard','defend'])
const drains=new Set(['siphon','seize'])
const traps=new Set(['trap','array'])
export const offensive=b=>attacks.has(b.mode)&&!b.aim&&!b.timeout&&!b.rejected

function wall(c,q,h,sign,alpha,u,strike,light){
  if(alpha<.005)return
  const k=unit(alpha),w=h*.278
  c.save();c.translate(q.x,q.y)
  c.scale(sign*.48,1)
  c.globalAlpha*=k
  const o={x:0,y:0}
  const grad=c.createRadialGradient(0,0,1,0,0,w)
  grad.addColorStop(0,light[0]+'0d');grad.addColorStop(.7,light[1]+'23');grad.addColorStop(.965,light[1]+'80');grad.addColorStop(1,light[2]+'f9')
  dot(c,o,w,w,grad,.7)
  drawArt(c,'daoSeal',o,w*2.25,w*2.25,.36-u*.57,.7,'screen')
  for(let j=1;j<=2;j++)ring(c,o,(1+j*.036)*w,1,light[j],.74,j*.81)
  // Tangential tabs of a jade disk tilt toward the attacker.
  for(let j=0;j<10;j++){
    const a=j*tau/10+u*.29
    c.save();c.rotate(a);c.translate(w,0);c.scale(w,w)
    c.fillStyle=linear(c,-.13,0,.08,0,[light[0]+'11',light[1]+'77',light[2]])
    c.strokeStyle=light[2];c.lineWidth=.007;c.beginPath()
    c.moveTo(-.22,0);c.quadraticCurveTo(-.045,-.078,.043,-.093);c.lineTo(.154,0);c.lineTo(.054,.089)
    c.quadraticCurveTo(-.08,.057,-.22,0);c.fill();c.stroke()
    c.restore()
  }
  haze(c,o,w*1.57,w*1.57,light[0],.21+.42*strike)
  c.restore()
  spell(c,'guard',vec(q,-sign*w*.42,0),w*2.26,0,sign,k*.71)
}
function drawBreath(c,f){
  const {actor:a,h,u,light:l,sign}=f
  const k=env(u,.056,.24,.33,.44)
  if(k<.003||a.hidden&&!a.cameraBlade)return
  // Inhale before the step. Threads drawn off the ground spiral inward
  // towards the blade's spine or the beast's forepaw, rather than a halo.
  const beast=a.wild||a.beast
  const goal=beast?vec(a,sign*.228*h,-.144*h):point(a.hand,a.tip,a.kind==='blade'?.66:.13)
  const source=vec(a,-sign*h*.27,-.056*h)
  const rise=unit((u-.052)/.297)
  for(let i=0;i<12;i++){
    const origin=vec(source,h*sign*(seed(i+4)-.42)*1.18,-h*seed(i+88)*.28)
    const t=unit(rise*1.26-seed(i+34)*.435)
    const lift=(.06+seed(i+92)*.25)*h
    const p=arc(origin,goal,t,lift),tail=arc(origin,goal,unit(t-.057),lift)
    const alpha=k*(.48+.4*seed(i))*sin(t*PI)
    line(c,[tail,p],l[1+i%2],h*.005,alpha)
    shine(c,p,h*(.011+.014*seed(i+16)),l[2],alpha,u*6+i)
  }
  if(!beast&&a.kind==='blade'){
    const glint=point(a.hand,a.tip,.276+rise*.704)
    line(c,[point(a.hand,a.tip,.26),a.tip],l[1],h*.012,k*.37)
    shine(c,glint,h*.078,l[2],k*.88,.3+rise*.69)
    haze(c,glint,h*.165,h*.039,l[0],k*.58,a.p.angle*a.sign)
  }
}
function tracer(c,f){
  const {actor:a,beat:b,h,light,u,sample}=f
  if(!sample||!a||a.hidden&&!a.cameraBlade||a.wild||a.kind!=='blade'||u<.31||u>.79)return
  const quick=a.p.action==='spear'
  const alpha=(quick?env(u,.32,.445,.54,.69):env(u,.33,.45,.57,.76))
  if(alpha<.002)return
  const path=[]
  const spread=quick?.104:.15
  for(let i=0;i<=22;i++)path.push(sample(Math.max(.305,u-(1-i/22)*spread)))
  const hilt=p=>p.hand
  const tip=p=>p.tip
  const ribbon=(start,end,col,brightness,noise=0)=>{
    c.save();c.globalAlpha*=alpha*brightness;c.globalCompositeOperation='lighter'
    const n=path.length
    const back=[],front=[]
    for(let j=0;j<n;j++){
      const w=j/(n-1),q=path[j],d=w*sin(w*PI*.93)
      const jitter=noise*seed(j)
      back.push(point(hilt(q),tip(q),start+(end-start)*(1-w)*.71+jitter))
      front.push(point(hilt(q),tip(q),end+jitter+.045*d))
    }
    const from=front[0],to=front.at(-1)
    const grad=linear(c,from.x,from.y,to.x,to.y,[col+'00',col+'94',col+'ff',col+'d6'])
    c.fillStyle=grad;c.beginPath()
    for(const edge of [back,front.reverse()]){
      c.lineTo(edge[0].x,edge[0].y)
      for(let i=1;i<edge.length-1;i++){
        const ahead=point(edge[i],edge[i+1],.5)
        c.quadraticCurveTo(edge[i].x,edge[i].y,ahead.x,ahead.y)
      }
      c.lineTo(edge.at(-1).x,edge.at(-1).y)
    }
    c.closePath();c.fill();c.restore()
  }
  ribbon(.42,1.08,light[0],.12,.013)
  ribbon(.71,1.02,light[1],.31)
  ribbon(.863,1.018,light[1],.24)
  ribbon(.965,1.007,light[2],.87)
  for(let i=0;i<4;i++){
    const v=1.08+i*.059
    line(c,path.slice(i*2).map(p=>point(p.hand,p.tip,v)),light[1+i%2],Math.max(.72,h*.005-i*.15),alpha*(.73-i*.16))
  }
  haze(c,a.tip,h*.248,h*.053,light[1],alpha*.67,a.sign*a.p.angle)
  if(!quick)spell(c,'crescent',point(a.hand,a.tip,.815),h*.46,a.p.angle*a.sign,a.sign,alpha*.72)
  shine(c,a.tip,h*.061,light[2],alpha,a.p.angle*.26)
}
function forestrike(c,f,contact){
  const {actor:a,beat:b,u,h,sign,light:l}=f
  const from=a.paw||a.face
  if(!from||!a.wild)return
  const reach=env(u,.335,.485,.551,.666)
  if(!reach)return
  const shielded=b.blocked||f.guards.length
  const color=shielded?palette('metal'):l
  for(let i=0;i<3;i++){
    const side=(i-1)*h*.027
    const p=vec(from,side,side)
    const back=vec(p,-sign*h*(.28+i*.032),h*(.059+i*.061))
    sweep(c,back,p,reach,h*.078,color[1],h*.008,.77,reach*.76)
    if(!b.hit)continue
    const end=vec(contact,side,-side)
    const progress=phase(u,.381+i*.016,.502+i*.007)
    sweep(c,p,end,progress,h*(.048+i*.019),color[i],h*(i===1?.014:.006),.97,reach*.85)
    const head=arc(p,end,progress,h*(.048+i*.019))
    shine(c,head,h*.024,color[2],reach*.83,u+i)
  }
  if(b.hit&&shielded){
    const echo=phase(u,.49,.704)
    ring(c,contact,h*(.054+echo*.373),.43,color[1],sin(PI*echo)*.9,h*.004,0,PI*2,1.18)
    haze(c,from,h*.129,h*.086,color[1],reach*.73)
  }
}
function claw(c,o,u,h,sign,light){
  const a=env(u,.385,.509,.563,.69)
  if(a<.001)return
  const v=phase(u,.39,.548)
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=a
  c.translate(o.x,o.y);c.scale(sign,1)
  for(let j=0;j<3;j++){
    const q=(j-1)*h*.051
    const tail=-h*(.33-.19*v)
    const end=h*(.26*v-.09)
    const y0=q-h*(.34-.098*v)
    const y1=q+h*(-.14+v*.298)
    c.beginPath();c.moveTo(tail+q,y0)
    c.bezierCurveTo(-h*.19+q,q-h*.104,h*.067+q,q+h*.117,end+q,y1)
    c.bezierCurveTo(h*.04+q,q+h*.052,-h*.12+q,q-h*.064,tail+q,y0)
    c.fillStyle=linear(c,tail,y0,end,y1,[light[0]+'00',light[1],light[2],light[0]])
    c.fill()
    haze(c,vec({x:end+q,y:y1},-h*.056,-h*.05),h*.18,h*.033,light[1],.54,.83)
  }
  c.restore()
}
function flux(c,f,o){
  const {actor:a,h,u,light:l,beat:b}=f
  const draining=drains.has(b.mode)
  const k=phase(u,.32,.511),charge=env(u,.053,.289,.34,.465)
  const reverse=draining&&b.hit&&!b.blocked
  const from=reverse?o:a.hand,to=reverse?a.chest:o
  const curve=(b.element==='earth'?.03:.132)*h
  const core=arc(from,to,k,curve)
  const theta=atan2(to.y-from.y,to.x-from.x)
  const normal=theta+PI/2
  if(charge>.02){
    haze(c,from,h*.315,h*.315,l[0],charge*.65)
    if(!reverse&&a.other){
      for(let i=0;i<4;i++){
        const t=(i*.25+u*4.8)%1
        sweep(c,a.other,from,t,h*(.15-i*.091),l[1],h*.007,.34,charge*.87)
        shine(c,arc(a.other,from,t,h*(.15-i*.091)),h*.024,l[2],charge*.83,u)
      }
    }
    for(let i=0;i<20;i++){
      const width=h*(.28+seed(i)*.135)*(1-charge+.14)
      const ang=2*PI*seed(i+29)-u*(1.6+3.6*seed(i))
      const q=vec(from,cos(ang)*width,sin(ang)*width*.66)
      line(c,[point(q,from,.19),q],i%3?l[1]:l[2],h*.004,charge*.65)
      shine(c,q,h*.018,l[2],charge*.96,u)
    }
    shine(c,from,h*.11*charge,l[2],charge,0)
  }
  const power=env(u,.32,.39,.545,.68)
  if(power<=0)return
  c.save();c.globalAlpha*=power
  const strands=b.element==='water'||b.element==='wind'||draining?8:4
  for(let i=0;i<strands;i++){
    const pts=[]
    for(let j=0;j<=26;j++){
      const v=j/26,t=k*v
      const at=arc(from,to,t,curve)
      const noise=b.element==='thunder'?(seed(7*j+Math.floor(u*27)+i)-.5)*h*.187:0
      const r=h*(.025+.05*seed(i+2))*sin(t*PI)*cos(11*t+i*2+u*24)+noise
      pts.push(vec(at,r*cos(normal),r*sin(normal)))
    }
    line(c,pts,l[0],h*.013,.51)
    line(c,pts,i%2?l[2]:l[1],h*.005,.89)
    shine(c,pts[Math.min(26,Math.floor(((i/strands+u*2.8)%1)*27))],h*.021,l[2],.89,theta)
  }
  haze(c,core,h*.37,h*.145,l[0],.82,theta)
  haze(c,core,h*.18,h*.076,l[2],.93,theta,'lighter')
  if(b.element==='ice'||b.element==='metal'){
    c.save();c.translate(core.x,core.y);c.rotate(theta)
    for(let i=0;i<3;i++){
      const q=(i-1)*.077*h
      c.save();c.translate(-Math.abs(q),q);c.scale(h,h)
      c.fillStyle=linear(c,-.23,0,.12,0,[l[0]+'00',l[1],l[2]])
      c.beginPath();c.moveTo(-.23,0);c.lineTo(-.05,-.032);c.lineTo(.12,0);c.lineTo(-.064,.031);c.fill()
      c.restore()
    }
    c.restore()
  }
  if(b.element==='fire'||b.element==='earth')drawArt(c,'embersFx2',core,h*.42,h*.42,u*7,.86,'screen')
  if(b.element==='wood'){
    for(let i=0;i<12;i++){
      const at=arc(from,to,k*seed(i+31),curve)
      dot(c,vec(at,h*.034*sin(i*2),h*.069*cos(i+u*16)),h*.035,h*.012,l[1],.92,i+u*7)
    }
  }
  c.restore()
  const key=['fire','water','wood','earth','metal','ice','thunder','wind'].includes(b.element)?b.element:draining?'thunder':'wind'
  const length=Math.min(h*.56,hypot(to.x-from.x,to.y-from.y)*.79)
  const pos=point(core,from,.187)
  spell(c,key,pos,length,theta,1,power*.96)
  spell(c,key,pos,length,theta,1,power*.21,'screen')
}
function bind(c,f){
  const {actor:a,beat:b,h,u,light:l,target:t,sign}=f
  const o=t?.chest||vec(a.hand,sign*h*.62,0)
  const k=env(u,.17,.39,.72,.94)
  if(k<=0)return
  if(b.mode==='guard'||b.mode==='tame'){
    for(let i=0;i<5;i++){
      const t=(i/5+u*3)%1
      const r=h*(i%2?.24:-.12)
      sweep(c,a.hand,o,t,r,l[1],h*.01,.22,k)
      shine(c,arc(a.hand,o,t,r),h*.019,l[2],k,t)
    }
  }
  if(guards.has(b.mode)){
    const q=vec(a.chest,sign*h*.27,h*.001)
    wall(c,q,h,sign,k,u,env(u,.42,.51,.53,.65),palette('metal'))
    seal(c,vec(a,0,h*.019),h*.33,u,palette('metal'),k*.6)
  }
  if(b.mode==='tame'&&t){
    const q=vec(t.face||o,0,-.096*h)
    const rad=h*(.15+.06*(1-k))
    for(let i=0;i<3;i++)ring(c,q,rad*(1-i*.13),.35,l[i],k*.8,1.4,.24+u*6+i,1.49+u*6+i,.21)
    if(b.failed)sparks(c,q,h*.23,phase(u,.56,1),palette('red'))
  }
}
function wash(c,o,h,u,sign,l,blocked,impact){
  const k=unit((u-.493)/.387)
  if(k<=0||k>=1)return
  const surge=env(k,0,.118,.145,.65)
  const strength=unit(impact||.16)
  const radius=h*(.39+strength*.34)
  c.save()
  const hit=blocked?palette('metal'):l
  haze(c,o,radius*.84,radius*.67,hit[0],surge*.68)
  haze(c,o,radius*1.14,radius*.046,hit[2],surge*.82,-sign*.187,'lighter')
  haze(c,o,radius*.19,radius*.22,hit[2],surge*.82,0,'lighter')
  for(let j=0;j<7;j++){
    const scale=.16+.84*seed(j+3)
    const t=j*tau/7-1.19
    const x=(.2+k)*radius*scale
    const end=vec(o,x*cos(t),x*sin(t))
    line(c,[point(o,end,.17+ease(k)*.63),end],hit[1+j%2],2.4,1-k)
    shine(c,end,radius*.026,hit[2],1-k,t)
  }
  shine(c,o,radius*.38,hit[2],surge*.91,-sign*.114)
  if(blocked){
    ring(c,o,radius*(.13+.59*ease(k)),1.7,hit[2],1-k,1.7,0,tau,sign*.07)
  }else{
    for(let j=0;j<4;j++){
      const theta=j*tau/4+1.1+k*.68
      ring(c,o,radius*(.2+.66*ease(k)),.83,hit[1],(1-k)*.78,1.5,theta,theta+.89)
    }
  }
  spell(c,blocked?'shard':'spark',vec(o,-sign*radius*.154,0),radius*(.46+1.14*ease(k)),.19,sign,sin(PI*k)*.89)
  sparks(c,o,radius*1.53,k,hit,{n:31,angle:sign===1?0:PI,spread:4.45,gravity:.46})
  sparks(c,o,radius,k,hit,{n:17,angle:sign===1?PI:0,spread:3.66,gravity:.83,thin:.72})
  c.restore()
}
function prizes(c,f){
  const {beat:b,actor:a,u,h,sign}=f
  if(!b.prizes.length||b.rejected)return
  const count=Math.min(4,b.prizes.length)
  for(let i=0;i<count;i++){
    const u0=phase(u,.11+i*.075,.71+i*.035)
    const q=arc(vec(a,sign*h*.81,-h*.225),vec(a.chest,sign*h*(.24+i*.176),h*.14),u0,h*.34)
    const alpha=env(u,.1+i*.075,.24+i*.079,.84,1)
    haze(c,q,h*.16,h*.16,'#fdb54b',.79*alpha)
    drawObject(c,b.prizes[i],q,h*(.16+.026*u0),-.44*(1-u0),alpha,'tools1')
    shine(c,vec(q,-.06*h,-.068*h),h*.037,'#fff6a7',alpha,u*3.4)
  }
}
export function battleGround(c,f){
  const {actor:a,target:t,guards:g,h,u,beat:b,light:l,sign}=f
  if(traps.has(b.mode)){
    const q=t||a
    seal(c,q,h*(.17+.41*phase(u,.03,.4)),u,l,env(u,.03,.23,.69,.97))
    const rise=env(u,.23,.48,.57,.97)
    if(rise>0)for(let i=0;i<10;i++){
      const z=i*tau/10+u
      const at=vec(q,cos(z)*h*.44,sin(z)*h*.127)
      haze(c,vec(at,0,-h*.29*rise),h*.041,h*.62*rise,l[i%2],rise*.94)
    }
  }
  if(offensive(b)&&!traps.has(b.mode)&&b.range!=='far'){
    gust(c,f.home,h,phase(u,.222,.651),sign)
    gust(c,vec(a,sign*h*.16,0),h*.7,phase(u,.553,.9),-sign)
  }
  if(b.mode==='escape'||b.mode==='move')gust(c,f.home,h,phase(u,.21,.91),-sign,l[2])
  if(b.mode==='sacrifice'){
    seal(c,a,h*.37,u,palette('red'),env(u,.08,.32,.69,.92))
    haze(c,a.chest,h*.276,h*.52,'#e32a14',sin(u*PI)*.6)
  }
  for(const member of g)gust(c,member,h*.62,phase(u,.19,.53),-sign)
}
export function battleStrike(c,f){
  const {actor:a,target:t,guards:g,h,u,beat:b,light:l,sign}=f
  if(b.mode==='end'){prizes(c,f);return}
  if(guards.has(b.mode)||b.mode==='tame'){bind(c,f);return}
  if(b.mode==='use'){
    if(b.item)drawObject(c,b.item,a.hand,.125*h,.35*u,sin(PI*u))
    haze(c,a.chest,.31*h,.35*h,l[1],env(u,.39,.56,.67,.843)*.45)
    return
  }
  if(b.mode==='death'||b.mode==='surrender'){
    const q=vec(a,-h*.018,-h*(.18+u*.49))
    haze(c,q,h*.147,h*.38,l[0],sin(PI*u)*.74)
    sparks(c,q,h*.54,u,l,{gravity:-.57,n:34})
    return
  }
  if(!offensive(b))return
  // The recipient's body or the intercepting line is the actual end point.
  const q=f.contact||vec(a.chest,h*.71*sign,h*.036)
  if(b.range==='far'||drains.has(b.mode))flux(c,f,q)
  else if(!traps.has(b.mode)){
    drawBreath(c,f)
    if(a.wild||b.actorBeast||b.mode==='pounce'){
      forestrike(c,f,q)
      claw(c,q,u,h,sign,l)
      spell(c,'claw',vec(q,-sign*h*.068,-h*.046),h*.52,.42*sign,sign,env(u,.37,.485,.54,.69)*.88)
    }
    else if(a.hidden&&!a.cameraBlade)flux(c,f,q)
    else tracer(c,f)
  }
  if(!b.hit&&!(traps.has(b.mode)&&b.dead))return
  const active=env(u,.24,.439,.594,.823)
  if(b.blocked||g.length){
    if(g.length)for(const v of g)wall(c,vec(v.chest,-sign*h*.19,.055*h),h,-sign,active,u,env(u,.436,.525,.55,.7),palette('metal'))
    else wall(c,q,h,-sign,active,u,env(u,.436,.525,.55,.7),palette('metal'))
    if(b.replyWeapon&&t?.kind==='blade'&&b.range!=='far'){
      const flash=env(u,.473,.52,.537,.694)
      const p=point(t.hand,t.tip,.359)
      haze(c,p,h*.191,h*.05,l[1],flash*.89,t.p.angle*t.sign)
      sparks(c,p,h*.31,phase(u,.501,.749),palette('metal'),{n:19,gravity:.67,angle:-PI*.5,spread:2.8})
    }
  }
  wash(c,q,h,u,sign,l,b.blocked||g.length>0,b.impact)
  if(b.hit&&!b.blocked&&b.impact>0&&g.length&&t)wash(c,t.chest,h*.65,u-.04,sign,l,false,b.impact)
}
