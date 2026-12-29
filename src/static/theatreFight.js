import {phase,env,unit} from './theatrePoses.js'
import {drawArrow,drawBow} from './theatreDancer.js'
import {leadingPaw} from './theatreWild.js'
import {spell,vec,arc,point,drawObject,haze,ring,dot,line,shine,sparks,seed,linear,palette,tau,seal} from './theatreLight.js'
const {sin,cos,hypot,PI,atan2,min,max}=Math
const attacks=new Set(['attack','hunt','kill','pounce','counter','strike','spar','rob','siphon','chase','seize','array','trap'])
const guards=new Set(['guard','defend'])
const drains=new Set(['siphon','seize'])
const traps=new Set(['trap','array'])
export const offensive=b=>attacks.has(b.mode)&&!b.aim&&!b.timeout&&!b.rejected&&(!b.pending||b.hit===true)
export const useResolved=b=>b.confirmed===true&&!b.failed&&!b.rejected&&!b.pending&&!b.aim
const distance=(a,b)=>hypot(b.x-a.x,b.y-a.y)
const far=b=>b.range==='far'||drains.has(b.mode)||b.grip?.key==='bow'||b.weapon?.key==='bow'
const steel=palette('metal')
function edgeColor(b,light){
  if(b.element&&b.element!=='none')return light
  const tint=b.grip?.key?.match(/^(fire|ice|wood|metal|earth|thunder)_/)?.[1]
  return palette(tint||'mist')
}

// q is the OUTSIDE edge of the guard, exactly where the incoming weapon
// stops. A shallow bow leaves the face, raised arm and allied guard visible.
function ward(c,q,h,sign,strength,shock){
  if(strength<.002)return
  c.save();c.translate(q.x,q.y);c.scale(sign*h,h)
  c.globalAlpha*=strength
  const r=.185+.024*strength+.018*shock
  const ink=linear(c,-.123,0,.012,0,[steel[0]+'00',steel[1]+'24',steel[2]+'a4'])
  c.beginPath();c.moveTo(-.088,-r)
  c.quadraticCurveTo(.088,0,-.088,r);c.quadraticCurveTo(-.018,0,-.088,-r)
  c.fillStyle=ink;c.fill()
  c.beginPath();c.moveTo(-.088,-r);c.quadraticCurveTo(.088,0,-.088,r)
  c.strokeStyle=linear(c,0,-r,0,r,['#76412300','#76412388','#76412300'])
  c.lineWidth=.019+.008*shock;c.stroke()
  c.strokeStyle=linear(c,0,-r,0,r,[steel[0]+'22',steel[1],steel[2],steel[1],steel[0]+'22'])
  c.lineWidth=.008+.006*shock;c.stroke()
  for(const side of [-1,1]){
    line(c,[{x:-.067,y:side*r*.77},{x:-.037,y:side*r*.47},{x:-.024,y:side*r*.21}],steel[1],.004,.85)
    dot(c,{x:-.058,y:side*r*.803},.009,.014,steel[2],.95,side*.43)
  }
  c.restore()
}

// Sample the real tip and cut off the tail by distance as well as time.
// A fast stroke must not draw a ribbon across both fighters and the sky.
function blade(c,f){
  const {actor:a,h,beat:b,u,sample}=f
  if(a.hidden&&!a.cameraBlade||a.kind!=='blade')return
  const l=edgeColor(b,f.light)
  const load=env(u,.12,.275,.328,.403)
  if(load>.001){
    const p=point(a.hand,a.tip,.34+.585*phase(u,.115,.34))
    shine(c,p,h*.036,l[2],load*.89,-.35)
    line(c,[point(a.hand,a.tip,.34),p],l[1],h*.006,load*.61)
  }
  const thrust=a.p?.action==='spear'
  const alpha=env(u,.366,.441,.489,.568)
  if(!sample||alpha<.003||f.calm)return
  const length=h*(thrust?.255:.412),span=thrust?.058:.071
  const outer=[a.tip],inner=[point(a.hand,a.tip,thrust?.904:.69)]
  let d=0
  for(let i=1;i<=9;i++){
    const p=sample(u-span*i/9)
    if(!p?.tip||!p.hand)break
    const last=outer.at(-1),step=distance(last,p.tip)
    if(step<h*.002)continue
    const k=min(1,(length-d)/step)
    const tip=point(last,p.tip,k)
    d+=step*k
    const width=(thrust?.095:.31)*(1-i/9)*(1-d/length)
    outer.push(tip);inner.push(point(tip,p.hand,width))
    if(d>=length-.001)break
  }
  if(outer.length<2||d<h*.006)return
  const v=outer.at(-1),brightness=alpha*unit(d/(.091*h))
  c.save();c.globalAlpha*=brightness
  c.beginPath()
  for(const p of [...outer,...inner.reverse()])c.lineTo(p.x,p.y)
  c.closePath()
  c.fillStyle=linear(c,v.x,v.y,a.tip.x,a.tip.y,[l[0]+'00',l[1]+'58',l[2]+'af'])
  c.fill()
  line(c,outer,linear(c,v.x,v.y,a.tip.x,a.tip.y,[l[1]+'00',l[1],l[2]]),max(.7,h*.009),.86)
  haze(c,a.tip,h*.072,h*.028,l[2],.56,a.sign*a.p.angle)
  c.restore()
}

function talons(c,f){
  const {actor:a,beat:b,h,u,light:l,sign}=f
  const k=env(u,.387,.483,.503,b.hit?.564:.604)
  if(k<.003||f.calm||!a.wild)return
  const toe=!a.paw&&leadingPaw(a.wild,a.h,sign,f.clock,env(u,.25,.476,.544,.734),env(u,.055,.18,.28,.372),1)
  const paw=toe?vec(a,toe.x,toe.y):a.paw
  if(!paw)return
  const slash=['paw','claw'].includes(a.wild.striking?.type)
  if(!slash){
    haze(c,paw,h*.063,h*.026,l[1],k*.58,.16)
    return
  }
  // On a miss the short cuts stay with the claw as it passes through air.
  c.save();c.translate(paw.x,paw.y);c.scale(sign*h,h);c.globalAlpha*=k
  for(let i=-1;i<=1;i++){
    const y=i*.023,x=-.012*Math.abs(i)
    c.beginPath();c.moveTo(x-.148,y+.067);c.quadraticCurveTo(x-.066,y-.015,x+.019,y)
    c.quadraticCurveTo(x-.051,y+.013,x-.148,y+.067)
    c.fillStyle=linear(c,-.148,0,.02,0,[l[0]+'00',l[1]+'bd',l[2]])
    c.fill()
  }
  c.restore()
}

// The missile leaves the releasing hand. Its tail occupies only the last
// part of a ballistic arc, and there is no line left tethered to the caster.
function shot(c,from,to,h,k,l,key,strength){
  if(strength<.003)return
  const span=distance(from,to)
  if(span<1)return
  const lift=min(h*.082,span*.116)
  const head=arc(from,to,k,lift)
  const back=arc(from,to,max(0,k-.024),lift)
  const angle=atan2(head.y-back.y,head.x-back.x)
  const tail=min(.52,h*.32/span)
  if(key&&span>h*.21&&k>.03){
    // Brush the wake along the same parabola as the spell. Fire curls
    // upward, water falls away and ice sheds a handful of hard fragments.
    const fire=key==='fire',ice=key==='ice',spark=key==='thunder'
    const dir=to.x>from.x?1:-1
    const radius=min(h*.042,span*.059)*phase(k,0,.23)
    const length=min(k,min(.78,h*.655/span))
    const ends=arc(from,to,k-length,lift)
    const color=linear(c,ends.x,ends.y,head.x,head.y,[l[0]+'00',l[0]+'c6',l[1],l[2]])
    c.save();c.globalAlpha*=strength
    for(const side of [-1,1]){
      const outer=[],inner=[]
      for(let j=0;j<=11;j++){
        const d=j/11,pos=k-d*length
        const sample=arc(from,to,pos,lift)
        const flutter=spark?(seed(j+3*side)-.5)*1.2:sin(11*pos+side*1.68-k*2.3)
        const curl=(fire?-1.1:key==='water'?.88:-.3)*d*d
        const axis=(.369+flutter*.53)*sin(d*PI)
        const bend=radius*(curl+side*axis)
        const wide=radius*(side===1?.79:.51)*sin(PI*d**.58)*(ice?.56:1)
        outer.push(vec(sample,0,bend+side*wide))
        inner.push(vec(sample,0,bend))
      }
      c.beginPath()
      for(const pt of [...outer,...inner.reverse()])c.lineTo(pt.x,pt.y)
      c.closePath();c.fillStyle=color;c.fill()
    }
    const particles=ice||fire?7:4
    for(let i=0;i<particles;i++){
      const d=unit((k-seed(i+3)*.47)/.78)
      const m=arc(from,to,k-length*(.15+.81*d),lift)
      const y=(seed(i+4)-.5)*radius*(1+4*d)
      const p=vec(m,0,y+(fire?-2:1)*radius*d*d)
      dot(c,p,radius*(ice?.46:.3),radius*.109,l[1+i%2],sin(PI*d),angle+dir*(seed(i+6)-.5)*d)
    }
    c.restore()
  }
  for(let j=0;j<5;j++){
    const a=arc(from,to,max(0,k-tail*(1-j/5)),lift)
    const b=arc(from,to,max(0,k-tail*(.8-j/5)),lift)
    const v=(j+1)/5
    line(c,[a,b],l[1],max(.71,h*.018*v),strength*.81*v)
  }
  haze(c,head,h*.113,h*.048,l[0],strength*.88,angle)
  if(key){
    // The nose reaches the mark. Keep the painted tail visible on the
    // approach side at the exact instant of interception.
    const inset=min(span*max(0,k)*.46,h*.108)
    const eye=vec(head,-inset*cos(angle),-inset*sin(angle))
    spell(c,key,eye,h*(.285+.036*sin(PI*unit(k))),angle,1,strength)
  }
  dot(c,head,h*.052,h*.016,l[2],strength*.92,angle)
  shine(c,head,h*.042,l[2],strength*.88,angle)
}
// A shot fired from the bottom of the frame has to pass beside the
// silhouette. Simply aiming higher would send it through the target.
function wideShot(f,q){
  if(f.actor.cameraHand)return vec(q,-f.sign*.493*f.h,-.318*f.h)
  return vec(q,0,-.385*f.h)
}
// From the viewer's hand the bow is closer than the opposing figure.
// The grip stays inside the palm. Use the same shaft and string geometry
// as a full-length archer, including the exact pose at release.
function handBow(f,q,u){
  const {h,sign}=f
  const p=u===f.u?f.actor:f.sample(u)
  const scale=min(h*2.45,f.stage.span*1.16)/1000
  const hand=p.hand
  const pitch=atan2(q.y-hand.y-.084*h,sign*(q.x-hand.x))
  const arm=env(u,.026,.32,.436,.793)
  const bowAngle=.049+(pitch-.049)*arm-.067*env(u,.372,.411,.434,.517)
  const draw=68+137*env(u,.069,.33,.37,.442)
  const shaft=(387-draw)*scale
  const tip=vec(hand,sign*shaft*cos(bowAngle),shaft*sin(bowAngle))
  return {hand,tip,bowAngle,draw,scale,arrow:387*scale}
}
function bowGrip(c,f){
  const {u,beat:b,sign}=f
  const q=f.impactPoint||f.contact||vec(f.actor.chest,sign*f.h*.71,f.h*.036)
  const p=handBow(f,b.hit?q:wideShot(f,q),u)
  c.save();c.translate(p.hand.x,p.hand.y);c.scale(sign*p.scale,p.scale)
  c.globalAlpha*=env(u,.004,.119,.821,.986)
  drawBow(c,{grasp:[0,0],angle:p.bowAngle,draw:p.draw,arrow:387,nocked:u<.37,mount:b.grip})
  c.restore()
}
// Match the initial tangent to the nocked arrow, then let gravity turn it.
function arrow(c,f,q){
  const {u,sign,beat:b,actor:a,h}=f
  if(u<.37||u>.58)return
  const to=b.hit?q:wideShot(f,q)
  const start=a.cameraHand?handBow(f,to,.37):f.sample?.(.37)||a
  const from=start.tip
  const dx=to.x-from.x,dy=to.y-from.y
  const pitch=start.bowAngle??0
  const lift=max(0,min(.091*h,(dy-sign*dx*Math.tan(pitch))*.25))
  // A miss passes over the defender and keeps its momentum past the mark.
  const progress=(u-.37)/.13
  const k=b.hit?unit(progress):progress
  const p=arc(from,to,k,lift)
  const checked=b.hit&&(b.blocked||f.guards.length)
  const bounce=checked?phase(u,.505,.579):0
  const angle=atan2(dy+4*lift*(2*k-1),dx)
  c.save();c.translate(p.x-sign*bounce*.081*h,p.y+bounce*.047*h)
  c.rotate(angle-sign*bounce*.52)
  c.globalAlpha*=1-phase(u,b.hit?.5:.521,!b.hit||checked?.579:.54)
  // Perspective changes only on the flight between the near hand and
  // the stage. The side-on flight keeps the shaft at its original length.
  const depth=a.cameraHand?start.scale*1000/h:(f.target?.hidden ? .69 : 1)
  drawArrow(c,(start.arrow||a.arrow)/(1+(depth-1)*unit(k)))
  c.restore()
}
function projectile(c,f,q){
  const {actor:a,h,u,light:l,beat:b}=f
  const draining=drains.has(b.mode)
  const source=p=>p.wild?p.face:p.kind==='blade'?p.tip:p.hand
  const start=source(a),release=.351
  const power=env(u,.09,.285,.34,.379)
  if(power>.002){
    haze(c,start,h*.103,h*.085,l[1],power*.72)
    for(let i=0;i<4;i++){
      const angle=tau*i/4+u*5
      const r=(1.19-power)*h*.117
      const v=vec(start,cos(angle)*r,sin(angle)*r*.84)
      dot(c,v,h*.016,h*.006,l[1+i%2],power,angle+.56)
    }
    shine(c,start,h*.052,l[2],power,u*2.3)
  }
  if(u<release||u>.84)return
  if(u<.579){
    const from=source(f.sample?.(release)||a)
    const to=b.hit?q:wideShot(f,q)
    const progress=(u-release)/(.5-release)
    const k=b.hit?unit(progress):progress
    const key=['fire','water','wood','earth','metal','ice','thunder','wind'].includes(b.element)?b.element:draining?'thunder':'wind'
    shot(c,from,to,h,k,l,key,env(u,release,.378,b.hit?.501:.509,b.hit?.564:.579))
  }
  if(draining&&b.hit&&!b.blocked&&(!f.guards.length||b.impact>0)&&u>.539){
    const sink=a.cameraHand?a.hand:a.chest
    shot(c,q,sink,h*.76,phase(u,.541,.796),l,'',env(u,.541,.583,.764,.814))
    haze(c,sink,h*.121,h*.167,l[0],env(u,.709,.777,.798,.84)*.42)
  }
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

// Local, directional marks. Hard stops shed sparks back along the blade.
// Body hits send two or three short flecks along the direction of travel.
function impact(c,q,h,u,sign,l,blocked,amount){
  const t=unit((u-.497)/(blocked?.167:.192))
  if(t<=0||t>=1||!q)return
  const power=unit((amount??.18)/.48)
  const r=(blocked?.187:.147+.088*power)*h
  const flash=env(t,0,.019,.093,.527)
  const color=blocked?steel:l
  const angle=blocked?-PI*.49:sign===1?0:PI
  haze(c,q,r*.52,r*.34,color[0],flash*.79,0,'source-over')
  haze(c,q,r*.64,r*.38,color[1],flash*.72)
  shine(c,q,r*.468,color[2],flash,-sign*.49)
  sparks(c,q,r,t,color,{n:blocked?8:6,angle,spread:blocked?2.32:2.74,gravity:.55,thin:1.55})
  if(blocked){
    const dir=sign===1?PI:0
    ring(c,q,r*(.14+.55*t),1.15,color[2],.85*(1-t),max(.8,h*.007),dir-1.035,dir+1.035)
  }else{
    for(const side of [-1,1]){
      const a=angle+side*.65
      const d=r*(.351+.68*t)
      line(c,[vec(q,d*t*cos(a),d*t*sin(a)),vec(q,d*cos(a),d*sin(a))],color[2],max(.72,h*.009)*(1-t),.79*(1-t))
    }
  }
}
function bind(c,f){
  const {actor:a,beat:b,h,u,light:l,target:t,sign}=f
  const k=env(u,.149,.387,.661,.887)
  if(k<=0)return
  if(guards.has(b.mode)){
    if(a.cameraHand)ward(c,vec(a.hand,-h*.155,-h*.091),h*1.35,-1,k,0)
    else ward(c,vec(a.chest,sign*h*.259,.037*h),h,sign,k,0)
    if(t&&b.mode==='guard'&&!t.hidden)ward(c,vec(t.chest,sign*h*.211,.048*h),h*.82,sign,k*.54,0)
  }else if(b.mode==='tame'&&t){
    const q=vec(t.face||t.chest,0,-.098*h)
    const take=env(u,.331,.55,.663,.876)
    const lift=env(u,.149,.257,.346,.546)
    const hand=a.cameraHand?point(a.hand,a.tip,.37):a.hand
    haze(c,hand,h*.095,h*.087,l[1],lift*.64)
    shine(c,hand,.046*h,l[2],lift)
    for(let i=0;i<3;i++){
      const t0=phase(u,.205+i*.058,.519+i*.046)
      const p=arc(hand,q,t0,h*(.193-.046*i))
      const glow=sin(PI*t0)*k
      haze(c,p,h*.057,h*.042,l[0],glow*.84)
      shine(c,p,h*.036,l[2],glow)
      const v=tau*i/3+u*2,r=h*(.12+.036*(1-take))
      ring(c,q,r,.48,'#624334',take*.49,max(1.6,h*.017),v,v+1.43,.21)
      ring(c,q,r,.48,l[1+i%2],take*.92,max(.85,h*.009),v,v+1.43,.21)
    }
    if(b.failed)sparks(c,q,h*.117,phase(u,.56,.826),palette('red'),{n:5})
  }
}
function dust(c,q,h,t,sign){
  if(!q||t<=0||t>=1)return
  const k=sin(PI*t)
  for(let i=0;i<5;i++){
    const x=sign*h*(.019+(seed(i+5)-.18)*.193*t)
    const y=-h*(.006+.052*k*seed(i+29))
    dot(c,vec(q,-x,y),h*(.017+.025*t),h*.013,'#eddcc1',.19*k,-.19*sign)
  }
}
export function battleGround(c,f){
  const {actor:a,target:t,h,u,beat:b,light:l,sign}=f
  if(traps.has(b.mode)){
    if(b.pending)return
    const q=t||a
    const strength=env(u,.081,.288,.582,.781)*(b.failed?.47:1)
    seal(c,q,h*(.29-.067*phase(u,.24,.496)),u*.52,l,strength*.69)
    const rise=b.failed?0:env(u,.365,.493,.524,.647)
    if(rise>0)for(let i=0;i<6;i++){
      const angle=i*tau/6
      const at=vec(q,cos(angle)*h*.186,sin(angle)*h*.06)
      const end=vec(at,-cos(angle)*h*.076,-h*.183*rise)
      line(c,[at,end],l[1],h*.014,rise*.86)
      shine(c,end,h*.033,l[2],rise)
    }
  }
  if(b.mode==='sacrifice'){
    const source=a.cameraHand?a.hand:a
    seal(c,source,h*.253,u,palette('red'),env(u,.08,.32,.69,.92)*.77)
    haze(c,a.cameraHand?a.hand:a.chest,h*.166,h*.289,'#e32a14',sin(u*PI)*.43)
  }
  if(a.cameraHand&&b.grip?.key==='bow'&&offensive(b))bowGrip(c,f)
  if(f.calm||a.hidden||!f.sample)return
  const escape=b.mode==='escape'||b.mode==='move'
  const melee=offensive(b)&&!traps.has(b.mode)&&!far(b)
  if(!escape&&!melee)return
  if(a.wild?.flying)return
  const leaving=escape&&(b.escape??b.escapable)
  const plant=escape?(leaving?.788:.488):a.beast?.887:.469
  const elapsed=unit((u-plant)/min(.162,.995-plant))
  if(elapsed>0&&elapsed<1){
    const p=f.sample(plant)
    if(!a.beast&&Math.abs(p.x-f.home.x)<h*.052)return
    const q=p.foot?vec(p.foot,0,.042*p.h):{x:p.x+sign*.152*h,y:f.home.y}
    dust(c,q,h,elapsed,escape||a.beast?-sign:sign)
  }
}
export function battleStrike(c,f){
  const {actor:a,target:t,guards:g,h,u,beat:b,light:l,sign}=f
  if(b.mode==='end'){prizes(c,f);return}
  if(guards.has(b.mode)||b.mode==='tame'){bind(c,f);return}
  if(b.mode==='use'){
    const lift=env(u,.19,.425,.573,.751)
    const power=env(u,.321,.499,.571,.812)
    const hand=a.cameraHand?vec(a.hand,0,-h*(.048+.071*lift)):a.hand
    const size=a.cameraHand?.211:.116
    const k=env(u,.057,.246,.514,.689)
    haze(c,hand,h*size,h*size,l[1],k*.59)
    if(!drawObject(c,b.item,hand,h*size,-sign*.61*lift,k))shine(c,hand,h*.041,l[2],k*.87)
    if(useResolved(b)){
      const at=a.cameraHand?hand:a.chest
      haze(c,at,.143*h,.19*h,l[1],power*.58)
      for(let i=0;i<3;i++){
        const rise=phase(u,.369+i*.047,.702+i*.051)
        shine(c,vec(at,(i-1)*.057*h,-rise*.132*h),h*.026,l[2],power*sin(PI*rise))
      }
    }
    return
  }
  if(b.mode==='death'){
    const palm=a.cameraHand&&f.sample?.(min(u,.414)).hand
    const fall=phase(u,.387,.939)
    const q=palm?vec(palm,-h*.041,-h*(.047+.163*fall)):vec(a,-h*.018,-h*(.18+u*.31))
    haze(c,q,h*.104,h*.221,l[0],sin(u*PI)*.47)
    sparks(c,q,h*.3,phase(u,.447,.96),l,{gravity:-.57,n:11,thin:1.36})
    return
  }
  if(!offensive(b))return
  const trap=traps.has(b.mode)
  const q=f.impactPoint||f.contact
  const fixed=q||vec(a.chest,h*.71*sign,h*.036)
  if(!trap){
    if(a.kind==='bow'||a.cameraHand&&b.grip?.key==='bow')arrow(c,f,fixed)
    else if(far(b)||a.hidden&&!a.cameraBlade)projectile(c,f,fixed)
    else if(a.wild||b.actorBeast||b.mode==='pounce')talons(c,f)
    else blade(c,f)
  }
  if(!q||!b.hit&&!(trap&&b.dead))return
  const blocked=!!(b.blocked||g.length)
  if(blocked){
    const armed=!g.length&&!far(b)&&!b.actorBeast&&t?.kind==='blade'&&b.replyWeapon
    if(!armed){
      const k=env(u,.286,.447,.554,.714)
      const hand=(g[0]||t)?.hand
      const shield=u<.447&&hand?point(hand,q,phase(u,.272,.447)):q
      ward(c,shield,h,-sign,k,env(u,.491,.51,.528,.615))
    }
  }
  const color=a.kind==='blade'&&!far(b)?edgeColor(b,l):l
  impact(c,q,h,u,sign,color,blocked,b.impact)
  if(!b.blocked&&b.impact>0&&g.length&&t){
    const k=env(u,.537,.562,.576,.659)
    haze(c,t.chest,h*.079,h*.048,l[1],k*.63)
  }
}
