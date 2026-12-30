// Local workshop coordinates share the actor rig's 1000 units per height.
// Rites supplies the contact curves and furniture. Nothing here advances
// simulation time or infers a receipt from an item shown on the bench.
import {env,mix,phase,unit} from './theatrePoses.js'
import {itemInfo} from './itemArt.js'
import {propMount,drawMounted} from './theatreDancer.js'
import {inProgress} from './settlement.js'
import {drawObject,point,vec,linear,line,dot,haze,shine,shadow,seed} from './theatreLight.js'

const pt=(x,y)=>({x,y})
const brass=['#583023','#ba7640','#ffe1a0','#bf7337','#63352a']
const jade=['#153740','#327278','#62a395','#2e7374','#173840']
const wood=['#321e21','#7c3923','#b96438','#672b21','#35171c']
const blue='#91ffea',gold='#ffe2a0'
// Dimensions are measured on the original weapon plate, in grip-to-tip
// coordinates. Pommel length and the edge resting on the anvil (negative
// turns the hilt right), writable interval, stroke radius, spine offsets.
// Keep both the quillons and free-hanging tassels out of the metal profile.
const blades={
  ice_sword:[65,16,.351,.843,6,1,2],
  fire_sword:[58,27,.365,.813,6,6,4,2,5,2],
  wood_sword:[62,38,.321,.837,6,3,4,6,11,20,28,33,34,32],
  earth_sword:[60,27,.32,.841,15,-5,-4,-3,-2,-2],
  metal_sword:[65,-15,.311,.84,6,-1,-2],
  thunder_sword:[65,21,.375,.799,6,0,2,-1,-3,-4],
  blood_sword:[56,11,.314,.824,6,-5,-5,-4,-3],
  saber:[55,-52,.322,.826,9,-25,-30,-32,-32,-29,-22,-22],
  iron_knife:[57,50,.316,.778,11,4,6,8,9,12,15],
  ice_spear:[114,11,.581,.787,5,-4,-4,-2,0],
  spear:[118,10,.603,.835,5,-5,-5,-4,-3],
  halberd:[89,19,.729,.879,5,10,14,16,17],
  sky_halberd:[94,22,.686,.866,5,16,21,23,20]
}
const seats=new Map()
const tilt=-1.424,axis=pt(Math.cos(tilt),Math.sin(tilt)),heel=pt(333,-319)
const scroll=[[0,0],[1,0],[2,-1],[3,0],[2,1],[1,0],[2,0],[3,0],[4,0],[5,-.95],[6,-.83],
  [7,0],[8,.83],[9,.95],[10,0],[11,-1],[12,0],[11,1],[10,0],[11,0],[12,0],[13,0]]
const pointMark=[[0,0],[1,0],[2,-1],[3,0],[2,1],[1,0],[2,0],[3,0],[4,0],[5,-.71],[6,0]]
function bladeSeat(item){
  if(!item)return
  const key=itemInfo(item).key
  if(!Object.hasOwn(blades,key))return
  if(seats.has(key))return seats.get(key)
  const mount=propMount({key})
  if(!mount)return
  const [back,edge,start,end,radius,...path]=blades[key]
  const reach=back>80?386:445,k=reach/mount.d
  const grip=vec(heel,k*back*axis.x,k*back*axis.y)
  const pattern=back>80?pointMark:scroll
  const spine=t=>{
    const q=unit(t)*(path.length-1)
    const i=Math.min(path.length-2,Math.floor(q))
    return mix(path[i],path[i+1],q-i)
  }
  const list=pattern.map(([t,side])=>{
    const along=1-t/pattern.at(-1)[0]
    const x=reach*mix(start,end,along),y=k*(spine(along)+side*radius)
    return [grip.x+axis.x*x-axis.y*y,grip.y+axis.y*x+axis.x*y]
  })
  const seat={mount,grip,reach,back,list,edge,start,end,spine}
  seats.set(key,seat)
  return seat
}
export const bladeStroke=b=>b.mode==='inscribe'&&b.intent==='item'?bladeSeat(b.host)?.list:undefined
const paired=item=>item&&itemInfo(item).key==='dagger'
const visible=item=>item&&itemInfo(item).source!=='unknown'
const strip=(c,x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)}
const gilt=(c,x,y,w,h)=>strip(c,x,y,w,h,linear(c,x,y,x+w,y,brass))
function stud(c,p,r,lit=false){
  dot(c,p,r+2,r+2,'#3e231f')
  dot(c,p,r,r,lit?'#40c4b3':'#bc713a')
  dot(c,vec(p,-.2*r,-.32*r),r*.62,r*.37,lit?'#d2fff3':gold)
}
// A wrapped piece conveys an explicit but unidentified object without
// guessing what was made or unpacking a generic inventory chest.
function wrapped(c,p,alpha,k){
  if(!(alpha>0))return
  c.save();c.translate(p.x,p.y);c.globalAlpha*=alpha
  k.shape(c,'M-55 15L-47 -23L-18 -36H28L46 -21L55 19L31 33H-38Z',
    linear(c,0,-36,0,33,['#fff1c4','#dfbd90','#9e664f']),'#4c2c26',4)
  k.shape(c,'M-49 -20L5 2L43 -22M-8 -34L-5 27M-48 10L3 4L51 11',null,'#934131',6)
  stud(c,pt(-3,3),8)
  c.restore()
}

// Two sockets and a captive copper tongue. An unconfirmed strike only
// depresses the pin. The last blow is what closes or breaks the circuit.
const pin=pt(500,-390)
function stations(c,{u,beat:b},k){
  const undo=b.intent==='unlink',done=k.finished(b)
  const slide=done?phase(u,undo?.756:.478,undo?.838:.661):0
  const bridge=undo?1-slide:slide
  const seat=done?phase(u,undo?.478:.756,undo?.568:.811):0
  const locked=undo?1-seat:seat
  const glow=undo?1-(done?phase(u,.478,.602):0):done?phase(u,.756,.84):0
  k.bench(c,pt(500,-234),357)
  k.shape(c,'M294 -243L326 -296H674L706 -243V-232H294Z',linear(c,0,-296,0,-232,jade),'#2b2023',6)
  gilt(c,294,-251,412,9)
  for(const side of [-1,1]){
    const site=side<0?b.site:b.destination,p=pt(500+side*163,-377)
    c.save();c.translate(p.x,p.y)
    k.shape(c,'M-63 118L-43 92V29H43V92L63 118Z',linear(c,-59,0,59,0,wood),'#351f1c',5)
    for(const y of [34,84,96,113])gilt(c,-49,y,98,y===84?5:9)
    k.shape(c,'M-64 9H64L49 36H-49Z',linear(c,0,9,0,36,brass),'#371c18',4)
    const art=site&&itemInfo(site)
    if(!art||!(art.sheet==='estates'||art.source==='place'||art.key==='portal')||
      !drawObject(c,site,pt(0,-54),137)){
      k.shape(c,'M-43 8V-76H43V8H21V-53H-21V8Z',linear(c,-43,0,43,0,wood),'#301e20',4)
      k.shape(c,'M-67 -86Q-31 -80 0 -118Q31 -80 67 -86L48 -66H-48Z',linear(c,0,-115,0,-66,jade),'#372521',5)
      gilt(c,-49,-73,98,7)
      stud(c,pt(0,-87),8)
    }
    c.scale(-side,1)
    strip(c,40,-4,32,24,'#431f1e')
    const span=40+bridge*74
    strip(c,49,-2,span,20,linear(c,0,-2,0,18,brass))
    strip(c,49,5,span,6,'#254348')
    const lit=Math.max(0,span-114*(1-glow))
    if(lit>0)strip(c,49+span-lit,5,lit,5,blue)
    stud(c,pt(0,58),12,glow>.64)
    haze(c,pt(0,58),39,36,blue,glow*.6)
    c.restore()
  }
  strip(c,477,-356,46,80,linear(c,477,0,523,0,wood))
  for(const y of [-351,-295,-280])gilt(c,468,y,64,10)
  const press=env(u,.478,.493,.509,.551)+env(u,.756,.77,.789,.836)
  c.save();c.translate(pin.x,pin.y+press*9)
  k.shape(c,'M-31 1H31L23 18V40H-23V18Z',linear(c,-30,0,30,0,brass),'#40251d',4)
  strip(c,-27,0,54,4,gold)
  stud(c,pt(0,24),12,locked>.79)
  haze(c,pt(0,24),42,30,blue,glow*.8)
  c.restore()
}
function pinStrike(c,f,k){
  if(!f.calm)k.impact(c,pin,f.u,true,true)
}

// A single sampled polyline drives both the nib and its wet trail.
function paintTrace(c,f,k,ink,alpha){
  const s=k.brushStroke(f.beat,f.u)
  if(!s.t||!alpha)return
  const path=s.list.slice(0,s.i+1).map(([x,y])=>pt(x,y))
  path.push(s.tip)
  line(c,path,'#321921',13,.85*alpha)
  line(c,path,ink,7,alpha)
  if(!f.calm)dot(c,s.tip,6,5,'#fff0bd',alpha*env(f.u,.26,.31,.658,.696))
}
function permission(c,f,k){
  const {beat:b,u}=f,open=b.intent==='allow',clear=b.intent==='clear'
  const change=k.finished(b)?phase(u,.675,.823):0
  const gap=clear?0:open?change:1-change
  k.bench(c,pt(380,-314),258)
  strip(c,266,-561,228,240,linear(c,0,-559,0,-321,['#112637','#5d8d90','#f1cf91','#537870']))
  k.shape(c,'M266 -348L319 -409L345 -380L396 -449L462 -361L494 -398V-316H266Z','#2c5455')
  k.shape(c,'M266 -379Q363 -316 494 -380V-316H266Z','#133239')
  if(b.site&&itemInfo(b.site).sheet==='estates')drawObject(c,b.site,pt(382,-407),150)
  for(const side of [-1,1]){
    c.save();c.translate(380,0);c.scale(side,1)
    // Sliding shutters disappear behind the uprights, not outside the model.
    c.save();c.beginPath();c.rect(0,-553,115,232);c.clip()
    c.translate(gap*102,0)
    strip(c,0,-551,113,232,linear(c,0,0,111,0,clear?jade:wood))
    for(const x of [3,102])gilt(c,x,-552,8,232)
    for(const y of [-542,-393,-343]){
      gilt(c,6,y,101,8)
      stud(c,pt(23,y+3),5);stud(c,pt(91,y+3),5)
    }
    stud(c,pt(21,-400),9)
    if(clear){
      c.translate(0,-205*change)
      k.shape(c,'M26 -554V-394L55 -410L83 -394V-554Z',side<0?'#355b52':'#8c3427','#d29a54',4)
      stud(c,pt(55,-435),11,side<0)
    }
    c.restore()
    strip(c,107,-567,31,244,linear(c,107,0,138,0,wood))
    for(const y of [-554,-530,-358,-339])gilt(c,101,y,43,9)
    c.restore()
  }
  k.shape(c,'M212 -590Q257 -574 380 -636Q503 -574 548 -590L519 -557H241Z',linear(c,0,-624,0,-551,jade),'#321d1c',5)
  gilt(c,229,-565,302,10);gilt(c,233,-330,294,13)
  stud(c,pt(380,-592),12,open&&change>.9)
  if(!open&&!clear){
    const bolt=phase(change,.58,1)
    const catchX=491-42*change,bar=135*bolt+4
    gilt(c,catchX-bar,-381,bar,18)
    stud(c,pt(catchX-bar+3,-372),9)
  }
  paintTrace(c,f,k,open?blue:clear?gold:'#ff926a',1-phase(change,0,.76))
  if(open)haze(c,pt(380,-427),112,137,blue,.26*change)
}

// A kernel drops from the pinched fingers. Its release point is sampled
// once in actor space, so the seed cannot follow the recovering wrist.
const furrow=pt(296,-97)
function planter(c,f,k){
  const {u,beat:b}=f,done=k.finished(b),covered=done?phase(u,.55,.657):0
  shadow(c,pt(319,0),416)
  const glaze=linear(c,168,0,461,0,['#3e2025','#a3432e','#d16d42','#a54c36','#422127'])
  k.shape(c,'M168 -103H461L430 -20Q420 -4 390 -4H240Q207 -4 201 -20Z',glaze,'#381f20',5)
  dot(c,pt(315,-101),154,29,'#db8b57')
  dot(c,pt(315,-101),142,21,'#452824')
  for(let i=0;i<18;i++){
    const x=193+seed(i)*245
    dot(c,pt(x,-103+seed(i+35)*13),seed(i+22)*7+3,4,i%3?'#78432b':'#b37a4c',.88)
  }
  // The crop marker is a label on the pot, never a harvest above the soil.
  strip(c,391,-205,14,104,linear(c,391,0,405,0,wood))
  k.shape(c,'M357 -216L413 -223L435 -206L438 -156L356 -149Z','#deb67e','#50271d',5)
  const crop=visible(b.seed)&&itemInfo(b.seed)
  if(!crop||!['garden','gems','first','bamboo','meals'].includes(crop.sheet)||
    !drawObject(c,b.seed,pt(397,-186),60,-.06)){
    dot(c,pt(397,-187),11,18,'#804324',1,.61)
    dot(c,pt(394,-191),5,12,gold,1,.52)
  }
  dot(c,furrow,24,8,'#1c1215',1-covered)
  dot(c,furrow,43,11,'#875133',covered)
  if(covered>0&&!f.calm){
    for(const d of [-1,1]){
      dot(c,vec(furrow,d*(42-29*covered),-3-18*Math.sin(covered*Math.PI)),6,4,'#ceb179',1-covered)
    }
  }
  const growth=done?phase(u,.631,.823):0
  if(growth>0){
    c.save();c.translate(furrow.x,furrow.y);c.scale(growth,growth)
    k.shape(c,'M-2 3Q13 -22 4 -51',null,'#c5dd74',8)
    k.leaf(c,pt(6,-34),56,19,-1.09,'#f1eb8c','#387853')
    k.leaf(c,pt(4,-44),46,15,.86,'#bef5a1','#318360')
    c.restore()
  }
  k.shape(c,'M158 -104Q306 -53 468 -104L463 -79Q306 -32 166 -79Z',glaze,'#50251c',4)
  k.shape(c,'M164 -99Q308 -49 462 -99M200 -37Q309 -11 430 -37',null,'#f1ba78',4)
  stud(c,pt(315,-59),9)
}
function sow(c,f,k){
  const {beat:b,u,actor:a}=f
  const drop=k.finished(b)?unit((u-.437)/.13):0
  if(drop===1)return
  const origin=drop>0&&f.palmAt?f.palmAt(.437):a.hand
  const p=pt(mix(origin.x+8,furrow.x,drop),mix(origin.y+14,furrow.y,drop*drop))
  c.save();c.globalAlpha*=env(u,.094,.255,.706,.877)*(1-phase(drop,.76,1))
  dot(c,p,13,19,'#512e24',1,.57+drop)
  dot(c,p,10,16,itemInfo(b.seed).key==='spirit_seed'?'#83ecc5':'#f8bb4f',1,.57+drop)
  dot(c,vec(p,-1,-4),4,9,'#fff6c1',.93,.57+drop)
  c.restore()
}

// Fold the deployed array into its base before showing a received object.
// A collapsed array can have no returned items at all.
const socket=pt(312,-64)
function arrayWork(b,k){
  const source=b.origin?.item
  const item=source&&itemInfo(source).sheet==='arrays'?source:b.item
  const prize=k.product(b)
  const same=!!(prize&&item&&itemInfo(item).sheet==='arrays'&&itemInfo(item).key===itemInfo(prize).key)
  return {item,prize,same}
}
function foldArray(c,f,k){
  const {u,beat:b}=f
  const folded=k.finished(b)&&!(Number.isFinite(b.quantity)&&b.quantity<=0)?phase(u,.448,.535):0
  const {item,same}=arrayWork(b,k)
  shadow(c,pt(socket.x,0),404)
  for(const d of [-1,1]){
    const foot=pt(socket.x+d*(139-102*folded),-13)
    const peg=vec(foot,0,-51*(1-folded)-3)
    line(c,[vec(socket,0,49),foot],'#512e28',13)
    line(c,[vec(socket,0,46),vec(foot,0,-3)],gold,5)
    line(c,[foot,peg],'#734025',11)
    stud(c,peg,9,folded<.31)
  }
  dot(c,pt(socket.x,-12),84,12,'#4b3030')
  dot(c,pt(socket.x,-16),76,10,'#ba8046')
  dot(c,pt(socket.x,-17),60,7,'#1c282b')
  // If the same array is returned, one continuous prop travels with the
  // hand. Only the side pegs fold under it. Do not draw a second copy.
  if(folded===1||same&&u>=.448)return
  c.save();c.translate(socket.x,-13);c.scale(1-.29*folded,1-folded)
  haze(c,pt(0,-41),134,65,blue,.37*(1-folded))
  const art=item&&itemInfo(item)
  if(art?.sheet!=='arrays'||!drawObject(c,item,pt(0,-51),151))k.anchor(c,pt(0,-51),false,1)
  c.restore()
}
function collected(c,f,k){
  const {prize,same}=arrayWork(f.beat,k)
  if(!prize)return
  const t=same?phase(f.u,.448,.548):phase(f.u,.535,.632)
  if(!t&&(!same||f.u<.448))return
  const p=point(socket,vec(f.actor.hand,12,29),t)
  const alpha=(same?1:t)*(1-phase(f.u,.836,.951))
  if(same)haze(c,vec(p,0,10),134,65,blue,.37*(1-t))
  if(visible(prize)&&drawObject(c,prize,p,mix(same?151:86,141,t),.17*t,alpha))return
  if(same)k.anchor(c,p,false,alpha)
  else wrapped(c,p,alpha,k)
}

// Keep the old tool visible on the same striking face as a normal billet.
// Repair closes a scored split and seats a brass staple. Recasting sinks
// the old stock into a mould. A job in the work queue isn't a new blade.
function laidBlade(c,seat,span,level=0){
  const {mount,back,edge,start,end,spine}=seat
  const s=span/(mount.d+back),hand=Math.sign(edge)
  const x=(back-mount.d)*s*hand/2,y=level-Math.abs(edge)*s
  c.save();c.translate(x,y);if(hand<0)c.rotate(Math.PI)
  const drawn=drawMounted(c,mount,mount.d*s)
  c.restore()
  if(drawn)return t=>pt(x+hand*s*mount.d*mix(start,end,t),y+hand*s*spine(t))
}
// Reveal the tempered steel at its full size on the striking face. The
// highlight travels along the same centre line the rune brush would use.
export function temperedBlade(c,item,alpha,slope,calm){
  const seat=bladeSeat(item)
  if(!seat)return false
  c.save();c.globalAlpha*=alpha
  dot(c,pt(0,0),185,8,'#1e1519',.69)
  const edge=laidBlade(c,seat,396)
  if(edge&&!calm){
    const q=edge(slope),k=Math.sin(Math.PI*slope)
    haze(c,q,88,41,'#ffc36c',.61*k)
    shine(c,q,31,'#fff8ce',k,.23)
  }
  c.restore()
  return true
}
function stock(c,item,k){
  const seat=bladeSeat(item)
  if(seat)return laidBlade(c,seat,368)
  const edge=paired(item)
  if(visible(item)&&drawObject(c,item,pt(0,edge?-22:-46),edge?259:128,edge?.76:.12))return
  k.shape(c,'M-123 -12L-94 -36H92L119 -14L108 -3H-106Z',
    linear(c,0,-38,0,0,['#ece7d4','#848ca2','#29364c']),'#302127',4)
  line(c,[pt(-93,-31),pt(88,-31)],'#fff0c7',4)
}
function metalwork(c,f,k){
  const {u,beat:b}=f,repair=b.intent==='repair',done=k.finished(b)&&!inProgress(b)
  const d=k.ironThickness(u)
  const strike=done?.44*phase(u,.478,.517)+.56*phase(u,.756,.812):0
  const made=done&&!repair&&k.product(b),replace=visible(made)?phase(u,.801,.855):0
  const forming=b.forming?.length&&!b.failed&&!b.rejected
  const mould=repair?0:done?strike:forming?.34*phase(u,.478,.612):0
  const cold=b.tool&&itemInfo(b.tool).key==='silver_table'
  const colour=cold?'#81ebff':'#ff8844'
  k.anvil(c,f,true)
  c.save();c.translate(500,-344)
  dot(c,pt(0,1),143,8,'#211a1f',.83)
  let scoreAt
  if(mould<1){
    c.save();c.globalAlpha*=1-mould
    c.scale(1-.26*mould,1-.45*mould)
    scoreAt=stock(c,b.baseItem,k)
    c.restore()
  }
  if(mould>0){
    c.save();c.globalAlpha*=mould*(1-replace)
    k.shape(c,'M-140 -8L-130 -40H130L140 -8L126 3H-126Z',linear(c,0,-44,0,0,['#232431','#776462','#3f323b']),'#2c1720',4)
    const pool=linear(c,0,-33,0,0,cold?['#dcffff','#49b6df','#434e91']:['#fff9ae','#ff9831','#a33623'])
    k.shape(c,'M-117 -13L-100 -29H100L117 -13L102 -4H-102Z',pool,'#321f28',3)
    for(const x of [-123,123])stud(c,pt(x,-19),6)
    c.restore()
  }
  if(replace<1){
    c.save();c.globalAlpha*=1-replace
    const heat=env(u,.26,.475,.778,.907)
    const width=repair?16+7*strike:33+.87*(46-d)
    const top=pt(0,-d)
    if(repair){
      const q=scoreAt?.(.29)
      const score=q?[vec(q,2,-7),vec(q,-4,-1),vec(q,3,1),vec(q,-2,7)]:
        [pt(-32,-38),pt(-42,-26),pt(-31,-24),pt(-39,-8)]
      line(c,score,'#211a22',q?5:9,1-strike)
      line(c,score,gold,q?3:5,strike)
    }
    strip(c,-width,-d,width*2,d,linear(c,-width,0,width,0,brass))
    line(c,[pt(-width,-d),pt(width,-d)],'#fff1bd',4)
    haze(c,top,width*2.3+31,40,colour,heat*.85)
    if(repair)for(const x of [-1,1])stud(c,pt(x*(width-6),-d*.5),4)
    c.restore()
  }
  if(replace>0){
    c.save();c.globalAlpha*=replace;scoreAt=stock(c,made,k);c.restore()
  }
  if(!f.calm&&(repair&&done||replace>0)){
    const v=phase(u,.817,.929)
    shine(c,scoreAt?scoreAt(v):pt(mix(-39,68,v),-23),25,'#fff5d2',Math.sin(v*Math.PI),.23)
  }
  c.restore()
}
function strikeMetal(c,{u,beat:b,calm},k){
  if(!calm)k.impact(c,pt(500,-344-k.ironThickness(u)),u,false,b.tool&&itemInfo(b.tool).key==='silver_table')
}

// A completed timer opens the inspection case in the palms. The object
// stays in its recess and never leaves the case as an inventory reward.
function inspect(c,f,k){
  const {beat:b,u,actor:a}=f
  const ready=k.finished(b)&&!inProgress(b)
  const seat=ready&&bladeSeat(b.item)
  const open=ready?phase(u,.277,.519):0
  const p=f.near?vec(a.hand,62,-4):point(a.hand,a.other,.5)
  const angle=f.near?.06:Math.max(-.18,Math.min(.18,(a.other.y-a.hand.y)/146))
  c.save();c.translate(p.x,p.y);c.rotate(angle)
  if(seat)c.scale(1.27,1.27)
  c.globalAlpha*=env(u,.148,.303,.764,.906)
  k.shape(c,'M-124 -65H124L139 -27L128 0H-128L-139 -27Z',linear(c,0,-65,0,0,wood),'#32181c',5)
  k.shape(c,'M-117 -61H117L126 -33H-126Z','#44262a','#cc9958',3)
  // The lid foreshortens to the hinge and reveals the lined recess.
  const rise=-Math.cos(open*Math.PI)*mix(35,73,open)
  c.save();c.translate(0,-66);c.scale(1,rise/73)
  k.shape(c,'M-131 0L-119 -74H119L131 0Z',linear(c,-129,0,129,0,wood),'#2f1920',6)
  const lining=b.intent==='recast'?['#502130','#a8472a','#652435']:jade
  strip(c,-108,-62,216,51,linear(c,0,-62,0,-11,lining))
  for(const x of [-99,90])gilt(c,x,-68,9,68)
  gilt(c,-121,-74,242,8)
  c.restore()
  const shown=phase(open,.42,1)
  if(shown>0&&b.item){
    const edge=seat||paired(b.item)
    const inset=pt(0,edge?-53:-73)
    dot(c,pt(0,-43),edge?109:42,10,'#1f1b21',.71*shown)
    let mark
    if(seat){
      // The recess holds the loose cord behind the lip of the case.
      c.save();c.globalAlpha*=shown
      c.beginPath();c.rect(-119,-127,238,95);c.clip()
      mark=laidBlade(c,seat,211,-38)
      c.restore()
    }
    const ok=mark||!seat&&visible(b.item)&&drawObject(c,b.item,inset,edge?173:104,edge?.74:0,shown)
    if(!ok)wrapped(c,pt(0,-69),shown,k)
    if(ok&&!f.calm)shine(c,mark?mark(.73):vec(inset,edge?63:20,-14),19,'#fff0cd',env(u,.61,.718,.723,.807),.28)
  }
  gilt(c,-136,-31,272,6)
  for(const x of [-103,0,103])stud(c,pt(x,-16),x?5:10,!x&&open>.91)
  c.restore()
}

// A pitched vise carries the pommel. Keep the cutting edge clear of the
// jaws so the artist can incise the length of the fuller in one movement.
function etchBlade(c,f,k,seat){
  const {beat:b,u}=f,{mount,grip,reach}=seat
  k.bench(c,pt(354,-298),317)
  dot(c,pt(347,-298),156,12,'#20151a',.73)
  c.save();c.translate(heel.x,heel.y)
  k.shape(c,'M-113 21V9L-79 -6H87L123 9V21Z',linear(c,0,-7,0,22,wood),'#281819',4)
  gilt(c,-113,11,236,5)
  c.rotate(tilt+Math.PI/2)
  const y=-reach*seat.back/mount.d
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    const leg=linear(c,19,0,65,0,wood)
    k.shape(c,`M14 4L20 ${y-20}H40L61 4Z`,leg,'#201416',4)
    gilt(c,17,y-17,26,7);gilt(c,13,-9,50,9)
    c.restore()
  }
  c.restore()
  c.save();c.translate(grip.x,grip.y);c.rotate(tilt)
  const visible=drawMounted(c,mount,reach)
  c.restore()
  c.save();c.translate(grip.x,grip.y);c.rotate(tilt+Math.PI/2)
  // Felt pads in the brass jaw leave a strip of the actual grip exposed.
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    strip(c,10,-9,13,23,'#481f1c')
    k.shape(c,'M14 -11H45L50 -5V11L44 16H14Z',linear(c,0,-11,0,16,brass),'#3b2422',3)
    stud(c,pt(33,2),7)
    c.restore()
  }
  c.restore()
  if(!visible)return
  const {list,i,tip,t}=k.brushStroke(b,u)
  if(!t)return
  const done=k.finished(b),set=done?phase(u,.673,.811):0
  const wet=done?1:1-phase(u,.677,.882)
  const path=list.slice(0,i+1).map(([x,y])=>pt(x,y))
  path.push(tip)
  line(c,path,'#30191a',10,wet)
  line(c,path,'#ffbd60',5.2,wet)
  if(set)line(c,path,'#fffacf',3.6,set)
  if(!f.calm){
    const v=set?(1-set)*(list.length-1):0
    const j=Math.min(Math.floor(v),list.length-2)
    const bright=set?Math.sin(set*Math.PI):env(u,.266,.31,.626,.673)
    const q=set?point(pt(...list[j]),pt(...list[j+1]),v-j):tip
    haze(c,q,29,44,'#ffa248',.68*bright,.146)
    shine(c,q,set?29:16,'#fffad9',bright,.15)
  }
}
// Short objects, a pendant, and the beast's harness use a broader mark.
const face=pt(381,-471)
function engrave(c,f,k){
  const {beat:b,u}=f
  const blade=b.intent==='item'&&bladeSeat(b.host)
  if(blade)return etchBlade(c,f,k,blade)
  const self=b.intent==='self',animal=b.intent==='beast'
  const set=k.finished(b)?phase(u,.668,.816):0
  const tint=self?'#ffbe6e':animal?'#8ff1bb':'#bcefff'
  k.bench(c,pt(382,-316),259)
  dot(c,pt(382,-315),125,10,'#24181e',.76)
  c.save();c.translate(face.x,face.y)
  // A trestle and two small pivot pins hold the support above the deck.
  for(const d of [-1,1]){
    c.save();c.scale(d,1)
    k.shape(c,'M76 139L99 -109H115L121 139Z',linear(c,79,0,121,0,wood),'#341c1b',4)
    gilt(c,88,-102,35,11);gilt(c,78,115,47,11)
    k.shape(c,'M54 -24H114V-4H54Z',linear(c,0,-24,0,-4,brass),'#431b18',3)
    stud(c,pt(105,-14),11)
    c.restore()
  }
  k.shape(c,'M-130 141L-113 130H113L130 141V154H-130Z',linear(c,-133,0,133,0,wood),'#341819',4)
  gilt(c,-126,141,252,6)
  if(self){
    k.shape(c,'M-55 -57L-105 -111Q-76 -158 0 -106Q76 -158 105 -111L55 -57',null,'#541b24',17)
    k.shape(c,'M-56 -60L-105 -114Q-76 -161 0 -109Q76 -161 105 -114L56 -60',null,'#e35637',8)
    k.shape(c,'M0 -105L65 -70V64L0 107L-65 64V-70Z',linear(c,-64,0,64,0,brass),'#452019',5)
    k.shape(c,'M0 -93L54 -65V57L0 90L-54 57V-65Z',linear(c,0,-97,0,83,['#762c27','#421825','#902928']),'#ffdf99',3)
    k.shape(c,'M-6 100L-14 136L1 130L15 135L6 99Z','#b8372e','#68211e',3)
    stud(c,pt(0,103),9)
  }else if(animal){
    k.shape(c,'M-105 -43Q-103 -125 0 -132Q103 -125 105 -43L100 5Q56 91 0 85Q-56 91 -100 5Z',
      linear(c,-111,0,111,0,['#3c191f','#b24324','#79301e','#b8502e','#37151a']),'#3c2021',5)
    k.shape(c,'M-82 -46Q-78 -107 0 -111Q78 -107 82 -46Z','#173038','#de995a',4)
    for(const d of [-1,1])for(const y of [-49,-16,17])stud(c,pt(d*(91-Math.max(0,y)*.55),y),6)
    k.shape(c,'M-64 -52L-66 -100L-27 -79H27L66 -100L64 -52L60 45Q49 86 0 98Q-49 86 -60 45Z',
      linear(c,-66,0,66,0,jade),'#e8bd70',6)
    dot(c,pt(0,96),15,16,'#e8a94d')
    line(c,[pt(-11,97),pt(10,97)],'#572c1e',5)
    line(c,[pt(0,104),pt(0,111)],'#572c1e',5)
    const art=b.host&&itemInfo(b.host)
    if(art?.sheet==='pets'&&art.key!=='egg')drawObject(c,b.host,pt(93,93),70)
  }else{
    k.shape(c,'M-82 -107H82V113H-82Z',linear(c,-80,0,80,0,jade),'#281d1e',7)
    gilt(c,-88,-113,176,11);gilt(c,-88,106,176,11)
    const edge=paired(b.host)
    if(!visible(b.host)||!drawObject(c,b.host,pt(0,0),edge?198:175,edge?-.798:0)){
      k.shape(c,'M-58 -89H58V89H-58Z',linear(c,-58,0,58,0,brass),'#442523',5)
    }
    for(const x of [-65,65])for(const y of [-87,87])stud(c,pt(x,y),6)
  }
  c.restore()
  paintTrace(c,f,k,tint,1-.52*set)
  if(set){
    haze(c,face,61,102,tint,.34*set)
    if(!f.calm)shine(c,vec(face,14,65-132*set),26,'#fff2c5',Math.sin(set*Math.PI),.21)
  }
}
function bodyMark(c,f,k){
  if(f.beat.intent!=='self'||!k.finished(f.beat))return
  const pulse=env(f.u,.699,.808,.852,.932)
  if(!pulse)return
  const p=f.near?vec(f.actor.hand,-27,29):vec(f.actor.chest,8,32)
  haze(c,p,67,48,'#ffa261',.61*pulse)
  shine(c,p,14,'#fff2c6',.85*pulse,.37)
}

// Dispatch both layers together so the generic recipe never paints a
// second tool or a second item on top of a station.
const link={ground:stations,front:pinStrike,tool:true}
const access={ground:permission,tool:true}
const plant={ground:planter,front:sow}
const array={ground:foldArray,front:collected}
const forge={ground:metalwork,front:strikeMetal,tool:true}
const ready={front:inspect}
const inscription={ground:engrave,front:bodyMark,tool:true}
function recipe(b){
  if(b.family==='use'&&b.mode==='inscribe'&&['self','beast','item'].includes(b.intent))return inscription
  if(b.family==='forge'){
    if(b.mode==='forge'&&['repair','recast'].includes(b.intent))return forge
    if(b.mode==='ready')return ready
  }
  if(b.family==='build'){
    if(b.mode==='link'&&['link','unlink'].includes(b.intent))return link
    if(b.mode==='access'&&['allow','deny','clear'].includes(b.intent))return access
    if(b.mode==='manage'&&b.intent==='plant')return plant
  }
  if(b.family==='harvest'&&b.mode==='array')return array
}
function layer(c,f,k,which){
  const job=recipe(f.beat)
  if(!job)return false
  const paint=job[which],alpha=env(f.u,.024,.139,.921,.994)
  if(paint&&alpha){
    c.save();c.globalAlpha*=alpha
    paint(c,f,k)
    c.restore()
  }
  if(f.near&&job.tool&&which==='ground')k.handTool(c,f)
  return true
}
export function workshopBehind(c,f,k){return layer(c,f,k,'ground')}
export function workshopFront(c,f,k){return layer(c,f,k,'front')}
