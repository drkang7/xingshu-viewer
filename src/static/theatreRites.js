// Everyday stage business. Work and effects share the same contact points.
// Stationary props use the floor as their origin. Carried props use the palms.
// All timings are sampled from the beat, including debris and held results.
import {mix,unit,phase,env} from './theatrePoses.js'
import {itemInfo} from './itemArt.js'
import {drawMounted} from './theatreDancer.js'
import {drawObject,drawArt,point,vec,arc,gust,sweep,sparks,haze,ring,linear,line,dot,shine,seed,shadow,palette} from './theatreLight.js'
const {PI,sin,cos}=Math
const inks=new Set(['talisman','copy','inscribe','erase','create_manual','stele'])
const hammer=new Set(['forge','refine'])
const tools={stele:'props0',portal:'props1',cave:'props2',room:'props2',garden:'props3',hall:'props8',venue:'town3',org:'props8'}
const pt=(x,y)=>({x,y})
const surface=344
const blow=[.478,.756]
const mine=pt(500,-390),rim=pt(473,-311)
// The request may name a proposed ingredient, buyer or reward. Show the
// work, but only deliver a result on an affirmative receipt.
const finished=b=>b.confirmed===true&&!b.failed&&!b.pending&&!b.rejected
const emptyQty=n=>Number.isFinite(n)&&n<=0
const emptyItem=x=>x&&(emptyQty(x.qty)||emptyQty(x.gained_qty))
const received=b=>finished(b)&&!emptyQty(b.quantity)
const product=b=>received(b)&&b.prizes?.find(x=>x&&!emptyItem(x))
const atPalm=(a,dy=0)=>vec(a.hand,0,-dy)
function shape(c,d,color,edge,width=3){
  const p=new Path2D(d)
  if(color){c.fillStyle=color;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
}
function path(c,list,color,width,alpha=1){
  line(c,list.map(([x,y])=>pt(x,y)),color,width,alpha)
}
function plank(c,x,y,w,h,fill){
  c.fillStyle=fill;c.fillRect(x,y,w,h)
}
// Draw the local scene in the rig's own units (1000 per standing height).
// Project both actors into that same space so a hand-off also mirrors cleanly.
function stage(c,f,paint){
  const {beat,u,light,stage:v,calm}=f
  let {home,h,sign}=f
  const wrist=v?.first&&!!f.handLayer
  const near=wrist&&f.actor.hidden&&!f.target
  if(near){
    // The first-person hand enters from the right edge. Set the station at
    // reach once, independent of the current swing or the camera aspect.
    const hand=f.sample?.(.49)?.hand||f.actor.hand
    const low=beat.family==='harvest'&&beat.mode!=='mine'||beat.mode==='breed'||beat.family==='use'&&!paperWork(beat)
    h=Math.min(1.43*h,.558*v.span)
    sign=-1
    home=pt(hand.x+(low?.161:.063)*h,Math.min((f.wristFloor||v.floor)-.029*h,hand.y+(low?.138:.415)*h))
  }
  const scale=h/1000
  if(!(scale>0))return
  const local=p=>pt((p.x-home.x)*sign/scale,(p.y-home.y)/scale)
  const palmAt=t=>local(f.sample?.(t)?.hand||f.actor.hand)
  const hands=p=>{
    if(!p)return
    const hand=local(p.hand),viewer=wrist&&p.hidden
    return {hand,viewer,other:viewer?hand:local(p.other||p.hand),chest:viewer?hand:local(p.chest),
      face:local(p.face),foot:local(p),action:p.p?.action,cross:p.p?.cross}
  }
  c.save()
  c.translate(home.x,home.y);c.scale(scale*sign,scale)
  c.lineCap=c.lineJoin='round'
  paint(c,{u,beat,light,actor:hands(f.actor),target:hands(f.target),palmAt,near,calm})
  c.restore()
}
function ironThickness(u){
  return 46-17*phase(u,blow[0],.501)-13*phase(u,blow[1],.779)
}
const documentWork=b=>b.family==='build'&&['plot','manage','access'].includes(b.mode)||
  ['market','sect'].includes(b.family)&&['offer','bid','accept','approve','grant','transfer'].includes(b.mode)
const paperWork=b=>inks.has(b.mode)||documentWork(b)
const build=b=>b.family==='build'||b.mode==='complete'
export function workContact(f){
  const {beat:b,h,u,sign,home}=f
  let p
  if(b.mode==='mine')p=mine
  else if(b.family==='forge'&&hammer.has(b.mode))p=pt(mine.x,-surface-ironThickness(u))
  else if(paperWork(b))p=brushPoint(b,u)
  else if(build(b))p=mine
  if(p)return vec(home,sign*h*p.x/1000,h*p.y/1000)
}
// Contact sends short chips outwards. Linear time keeps gravity independent
// of the easing used to stop the hand. The second blow has a different fan.
function debris(c,p,t,colors,amount,span,salt=0){
  if(t<0||t>=1)return
  const matrix=c.getTransform()
  const minSize=.95/Math.max(.113,Math.hypot(matrix.a,matrix.b))
  for(let i=0;i<amount;i++){
    const j=i+salt,age=unit((t-seed(j)*.078)*1.17)
    if(age>=1)continue
    const vx=(i%4===0?-1:1)*(.31+.84*seed(j+11))
    const vy=-.26-.82*seed(j+24)
    const q=vec(p,vx*age*span,span*age*(vy+1.12*age))
    const angle=Math.atan2(vy+age*2.24,vx)
    const size=Math.max(minSize,2.45+3.31*seed(j+97))
    dot(c,q,size*(1.37+1.68*(1-age)),size*.59,colors[i%3],1-age*age,angle)
  }
}
function smoke(c,p,t,strong=false){
  if(t<=0||t>=1)return
  for(let i=0;i<(strong?8:4);i++){
    const k=unit((t-.043*i)*1.43)
    const q=vec(p,(seed(i+31)-.5)*(80+126*k)+29*sin(k*4+i),-k*(188+93*seed(i)))
    const r=22+k*(strong?85:46)
    haze(c,q,r*1.21,r,strong?'#322936':'#fff4d6',sin(PI*k)*(strong?.75:.47),k,'source-over')
  }
}
function impact(c,p,u,ore=false,cool=false){
  const color=ore||cool?['#effbff','#57d6ff','#008ab9']:['#fffbd7','#ffcc4c','#ff7041']
  for(const [i,time] of blow.entries()){
    const t=(u-time)/(i?.169:.153)
    if(t<0||t>=1)continue
    const flash=1-phase(t,.032,.36)
    haze(c,p,ore?96:121,48,color[1],.96*flash)
    shine(c,p,54,color[0],flash,.21)
    if(!ore){
      const reach=(i?124:91)*phase(t,0,.39)
      line(c,[vec(p,-reach,4),vec(p,reach,4)],color[0],8,1-phase(t,.151,.626))
    }
    debris(c,p,t,color,ore?7:11,ore?144:193,17*i)
  }
}

// A clear striking face, with a forged horn, iron straps and a wooden block.
// The billet physically shortens in height and lengthens along the anvil.
function anvil(c,{u,beat:b}){
  const broken=b.family==='smoke'
  const k=env(u,.018,.126,.932,.995)
  if(k<=0)return
  const heat=env(u,.086,.294,broken?.46:.744,broken?.55:.864)
  const made=product(b)
  const fine=b.tool&&itemInfo(b.tool).key==='silver_table'
  const finish=made&&!broken?phase(u,.807,.847):0
  shadow(c,pt(513,0),549,k)
  c.save();c.globalAlpha*=k;c.translate(500,-surface)
  const wood=linear(c,-124,0,136,0,['#3a1b1c','#884332','#a96038','#793827','#44201e','#220f18'])
  shape(c,'M-111 158 Q-114 144 9 139 Q124 137 132 152 L135 325 Q27 351 -118 327 Z',wood,'#36191c',5)
  for(let j=0;j<14;j++){
    const x=-109+j*17.9
    path(c,[[x,164],[x+5*seed(j),261],[x-3,329]],j%3?'#32151c':'#f8bc73',2+j%4,.39)
  }
  const brass=linear(c,-127,0,136,0,fine?['#605565','#d1d4e1','#feffd9','#d8dbea','#6d6e83']:['#59332b','#b37747','#f3c986','#93603e','#553027'])
  const steel=linear(c,-153,0,167,0,['#222432','#717483','#383845','#22212b','#434252','#1b1821'])
  for(const y of [171,291]){
    shape(c,`M-119 ${y} q114 23 255 -1 v23 q-123 25 -255 0 Z`,steel,'#231920',4)
    shape(c,`M-117 ${y+2} q114 22 252 -1`,null,brass,3)
    for(const x of [-91,-27,57,117])dot(c,pt(x,y+21-x*x*.00062),5,5,brass)
  }
  const edge=linear(c,0,-8,0,62,['#c0c4d2','#8e9ba8','#49515f','#242334'])
  shape(c,'M-107 4 L159 4 L148 48 Q75 61 74 100 Q73 117 115 132 L122 155 Q5 174 -102 155 L-92 134 Q-47 117 -51 84 Q-57 60 -105 54 Q-173 44 -199 15 L-108 23 Z',steel,'#1f1a26',5)
  shape(c,'M-111 4 L158 4 L150 44 Q21 56 -109 44 Q-164 43 -199 15 L-114 23 Z',edge)
  shape(c,'M-111 4 L-90 -7 L139 -7 L158 4 Z','#c4c2bb','#514850',2)
  shape(c,'M-99 142 Q-4 157 112 139 M-84 131 Q4 143 103 128',null,brass,5)
  shape(c,'M-35 79 L8 65 L51 79 L8 116 Z M-16 82 L8 74 L32 82 L8 100 Z',null,brass,4)
  shape(c,'M-63 67 Q-35 72 -38 106 Q-46 122 -68 125 M95 68 Q67 80 82 112 Q88 121 96 121',null,brass,3)
  shape(c,'M-90 9 L150 9 M-191 20 Q-123 41 -95 39',null,'#e0dfce',3)
  if(fine)dot(c,pt(8,86),16,15,linear(c,0,71,0,100,['#c2fbff','#488ce8','#182376']))
  haze(c,pt(0,9),169,57,fine?'#379aff':'#ff5125',heat*.78)
  c.save();c.globalAlpha*=1-finish
  const d=ironThickness(u),r=68+2.37*(46-d)
  const metal=linear(c,0,-d,0,3,fine?['#f4ffff','#70deff','#4081fd','#302c8a']:['#fff7b6','#ffbb41','#f95820','#932920'])
  const cold=linear(c,0,-d,0,3,['#d5c2ac','#67697b','#282530'])
  const body=`M${-r} -4 L${-r+10} ${-d+6} L${-r+24} ${-d} H${r-8} L${r+7} ${-d+11} L${r-5} 0 H${-r+4} Z`
  shape(c,body,cold,'#352736',3)
  c.globalAlpha*=heat
  shape(c,body,metal,fine?'#332864':'#9e411b',3)
  path(c,[[-r+13,-d+6],[r-11,-d+5]],'#fffed4',4)
  c.restore()
  if(finish>0){
    const key=itemInfo(made).key
    const blade=/sword|saber|spear|knife|halberd|dagger/.test(key)
    const lift=phase(u,.817,.901)
    const y=blade?-29-104*lift:-76-53*lift
    const x=7+lift*22
    dot(c,pt(10,0),blade?169:76,7,'#1e1519',finish*(.83-lift*.43))
    haze(c,pt(x,y),blade?228:105,78,'#ffc865',.64*lift,-.255)
    drawObject(c,made,pt(x,y),blade?307+161*lift:163+59*lift,blade?.702-.28*lift:-.09,finish)
    const slope=phase(u,.839,.932)
    if(blade)shine(c,pt(x-116+252*slope,y+41-93*slope),38,'#ffefc2',sin(PI*slope),.23)
  }
  c.restore()
}

// The vessel sits on three feet. A clipped band hides the fixed flame in the
// inventory illustration so heat, charge and smoke can move independently.
function furnace(c,{u,beat:b}){
  const burst=b.family==='smoke'
  const k=env(u,.016,.137,burst?.752:.864,burst?.957:.986)
  if(k<=0)return
  const covered=b.tool&&itemInfo(b.tool).key==='jade_furnace'
  const kick=burst?env(u,.45,.485,.506,.59):0
  const lid=covered?env(u,.112,.262,.425,.586)+(product(b)?env(u,.618,.741,.823,.965):0)+kick*.21:1
  const heat=env(u,.145,.363,burst?.453:.697,burst?.491:.842)*lid
  const flare=env(u,.396,.436,.455,.516)
  shadow(c,pt(rim.x,2),563,k)
  c.save();c.translate(rim.x,rim.y);c.globalAlpha*=k
  c.save()
  c.beginPath();c.rect(-265,-224,146,577);c.rect(119,-224,146,577);c.rect(-119,-9,238,354);c.clip()
  if(covered)drawObject(c,b.tool,pt(0,73),495,0,1,'tools1')
  else drawObject(c,'pill_furnace',pt(0,96),469,.024*kick,1,'tools1')
  c.restore()
  const aperture=pt(0,0)
  dot(c,aperture,137,26,'#422526')
  dot(c,aperture,124,21,linear(c,0,-19,0,18,['#1d1219','#673126','#a86837']))
  dot(c,aperture,124,18,'#ff9726',heat*.91)
  haze(c,aperture,223,124,'#fd6524',heat*.82)
  const fire=b.fire==='high'?1.19:b.fire==='low'?.66:.96
  for(let i=-2;i<=2;i++){
    const x=i*34,w=27+9*cos(i*1.6),wind=24*cos(23*u+i*1.7)-10
    const y=-(108-21*Math.abs(i)+19*sin(u*36+i*1.75)+37*flare)*heat*fire
    if(y>-1)continue
    const gradient=linear(c,0,11,0,y,covered?['#fffcd7','#7afae7','#28caab','#56e7c166']:['#fff4a9','#ffaf22','#fe5d14','#ff752461'])
    shape(c,`M${x-w} 3 C${x-w*1.26} ${y*.44} ${x+wind} ${y*.33} ${x+wind} ${y*.67}
      Q${x+wind*1.46} ${y*.79} ${x+wind*.56} ${y} C${x+w*1.2} ${y*.67} ${x} ${y*.58} ${x+w*.83} ${y*.43}
      Q${x+w*.53} ${y*.66} ${x+w*1.29} ${y*.69} Q${x+w*.72} ${y*.49} ${x+w} 4 Z`,gradient)
  }
  for(let j=0;j<6;j++){
    const t=(u*3.7+seed(j))%1
    dot(c,pt((seed(j+6)-.5)*143+11*sin(t*5+j),-51*heat-t*113),2.8,5.1,'#fff4a9',heat*sin(PI*t),.23)
  }
  haze(c,pt(0,-25),148,66,covered?'#65ffd8':'#ffbf42',heat*.81)
  shape(c,'M-138 2 Q0 50 138 2',null,'#5c281b',10)
  shape(c,'M-138 -1 Q0 44 138 -1',null,linear(c,-138,0,138,0,['#894516','#ffce70','#fff8c5','#b46228']),6)
  if(covered){
    // The lid pivots on a fixed brass hinge at the far edge of the rim.
    haze(c,pt(0,102),94,95,'#67ffda',.34+.27*heat)
    dot(c,pt(116,-11),14,12,'#926136')
    c.save()
    c.translate(116,-11);c.rotate(1.18*lid);c.translate(-116,11)
    c.beginPath();c.rect(-119,-183,238,174);c.clip()
    drawObject(c,b.tool,pt(0,73),495,0,1,'tools1')
    c.restore()
  }
  c.restore()
}
const jade={
  recovery_pill:'#51b467',herb_pill:'#429450',ice_pill:'#53bada',fire_pill:'#e44727',lotus_pill:'#db79aa',
  qi_pill:'#6fbcc2',calm_pill:'#8c92d8',gate_pill:'#9953c9',gold_pill:'#e58a15',root_pill:'#c06b2e',blood_pill:'#bc2c23'
}
// Generic pill artwork also includes its display bottle. Only the bead is in
// the palm during a catch or a swallow. Unrelated products keep their art.
function bead(c,item,p,size,k){
  if(k<=0||!item)return
  const key=itemInfo(item).key
  if(!Object.hasOwn(jade,key))return drawObject(c,item,p,size*2.85,0,k)
  const r=size/2
  const paint=c.createRadialGradient(p.x-r*.33,p.y-r*.43,r*.041,p.x,p.y,r)
  paint.addColorStop(0,'#fffde4');paint.addColorStop(.34,jade[key])
  paint.addColorStop(.69,jade[key]);paint.addColorStop(.89,'#263737');paint.addColorStop(1,'#9b7645')
  dot(c,p,r+1.6,r+1.6,'#473526',k)
  dot(c,p,r,r,paint,k)
  dot(c,vec(p,-r*.26,-r*.39),r*.26,r*.144,'#fffde8',k*.91,-.51)
}
function stoke(c,{actor:a,beat:b,u,palmAt,near}){
  const burst=b.family==='smoke'
  const heat=env(u,.185,.371,burst?.45:.712,burst?.499:.815)
  const ingredient=b.matter?.[0]
  if(ingredient&&u<.429){
    // Resolve the release hand once in beat space. A wrist already moving
    // back from the furnace cannot pull the falling ingredient after it.
    const t=unit((u-.295)/.131)
    const palm=vec(t?palmAt(.295):a.hand,0,-33)
    const p=near?arc(palm,vec(rim,-26,0),t,113):pt(mix(palm.x,rim.x-26,t),mix(palm.y,rim.y,t*t)-12*sin(t*PI))
    c.save();c.beginPath();c.rect(-400,-1684,1200,1684+rim.y+13);c.clip()
    drawObject(c,ingredient,p,126,.28+.66*t,env(u,.078,.169,.404,.429))
    c.restore()
  }
  haze(c,vec(a.hand,0,6),90,73,'#ff8935',heat*.48)
  haze(c,vec(a.chest,82,107),136,183,'#ff9435',heat*.211)
  const rush=env(u,.38,.432,.459,.561)
  if(rush){
    haze(c,rim,177,106,'#ffae36',rush*.79)
    debris(c,vec(rim,0,-14),(u-.414)/.152,['#ffae33','#ffe989','#fffda4'],5,105)
  }
  if(burst)return
  if(b.failed){
    smoke(c,rim,(u-.49)/.43,true)
    return
  }
  smoke(c,vec(rim,0,-52),(u-.661)/.26)
  const made=product(b)
  if(!made)return
  const t=unit((u-.731)/.124),land=env(u,.817,.854,.865,.925)
  const palm=vec(t>0&&t<1?palmAt(.855):a.hand,0,-25)
  const p=arc(vec(rim,0,-14),palm,t,137)
  const k=env(u,.724,.748,.939,.994)
  dot(c,atPalm(a,7),32,8,'#47201c',phase(t,.744,1)*k*.45)
  haze(c,p,54,48,'#ffc04c',k*.57)
  bead(c,made,p,48,k)
  shine(c,vec(p,-8,-10),27,'#fffddc',land,.28)
}
function failure(c,{u,beat:b,actor:a}){
  const broken=b.mode==='broken'
  const p=broken?pt(397,-157):hammer.has(b.craftMode)?mine:rim
  const t=(u-.464)/.445
  if(broken){
    const k=env(u,.012,.176,.682,.913)
    shadow(c,pt(p.x,0),420,k)
    if(b.tool||b.item)drawObject(c,b.tool||b.item,p,292,.31*phase(u,.463,.588),k)
  }
  const strike=env(u,.438,.471,.486,.567)
  if(t>=0){
    haze(c,p,176,123,'#ff7e24',strike*.95)
    haze(c,a.hand,127,98,'#ff8640',strike*.48)
    debris(c,p,t*1.52,['#fff1b0','#e38426','#663630'],11,216)
    smoke(c,p,t,true)
  }
}

function leaf(c,p,length,width,angle,tip,base){
  c.save();c.translate(p.x,p.y);c.rotate(angle)
  const fill=linear(c,0,0,0,-length,[base,tip])
  shape(c,`M0 0 Q${-width} ${-length*.58} 0 ${-length} Q${width} ${-length*.71} 0 0`,fill,'#254735',1.53)
  path(c,[[0,0],[-1,-length*.79]],'#ffeaa4',1.84,.57)
  c.restore()
}
const freshSprigs=new Set(['spirit_herb','moon_lotus','hush_orchid','edge_flower','tea_leaf','lotus','ginseng',
  'reishi','twin_berry','snow_orchid','frost_flower','needle_grass','mint','blossom','snow_lotus','reed','fire_bloom'])
const sprig=(b,p)=>p&&freshSprigs.has(itemInfo(p).key)&&!['vault','ground','breed','empty','started','interrupted'].includes(b.mode)
function pickedStem(c,item,a,u,k){
  const bend=phase(u,.386,.493)
  const start=pt(345-25*bend,-124-13*bend)
  const end=vec(a.hand,36,-19)
  const pull=phase(u,.452,.524)
  const p=point(start,end,pull)
  drawObject(c,item,p,199,-.085-.21*bend+.57*phase(u,.505,.718),k)
}
function garden(c,{beat:b,u,actor:a}){
  const k=env(u,.028,.151,.853,.98)
  if(!k)return
  c.save();c.globalAlpha*=k
  if(b.mode==='mine'){
    shadow(c,pt(479,2),653)
    drawArt(c,'props6',pt(459,-194),470,470)
    const split=phase(u,.478,.524)
    const seam=[[500,-390],[504,-363],[474,-346],[491,-325],[452,-283]]
    path(c,seam,'#143750',5,split)
    path(c,seam.slice(1),'#ccf4ff',2.5,split)
    path(c,[[491,-325],[506,-292],[520,-271],[499,-233]],'#153b58',6,phase(u,.756,.792))
  }else if(b.mode==='vault'){
    shadow(c,pt(352,0),436)
    drawObject(c,'coffer',pt(355,-136),351,0)
  }else if(b.mode!=='ground'){
    const grow=b.mode==='breed'
    const made=product(b)
    const picked=!!made&&!grow&&!['empty','started','interrupted'].includes(b.mode)
    const growsHere=sprig(b,made)
    const bend=env(u,.381,.475,.501,.62)
    const root=pt(314,-28)
    shadow(c,pt(321,0),541)
    const soil=linear(c,0,-76,0,7,['#896344','#55382d','#362b26'])
    shape(c,'M141 -12 Q154 -24 182 -26 L223 -50 L251 -41 Q315 -86 353 -55 Q398 -62 426 -37 L462 -31 L490 -11 Q339 23 141 -12',soil)
    for(let i=0;i<12;i++){
      const x=180+259*seed(i)
      dot(c,pt(x,-7-25*seed(i+44)),3+10*seed(i+75),4+i%3,i%2?'#a87348':'#2b2823',.7,seed(i))
    }
    const growth=grow?.21+.79*(finished(b)?phase(u,.488,.768):.16):1
    const pull=picked?phase(u,.501,.557):0
    for(let i=0;i<9;i++){
      const side=i%2?1:-1
      const p=vec(root,side*(12+seed(i+55)*47),-9*seed(i))
      const length=(64+105*seed(i+19))*growth*(1-.53*pull*(i%2))
      const theta=(.42+i*.098)*side-.19*bend+.16*pull*sin((u-.525)*39)*env(u,.49,.55,.56,.71)
      leaf(c,p,length,38,theta,i%2?'#bed15f':'#8eb757','#1c5b3d')
    }
    if(growsHere){
      if(u<.439)pickedStem(c,made,a,u,1)
    }else if(!picked||pull<1){
      c.save();c.globalAlpha*=1-pull
      const stem=vec(root,-14-25*bend,-171*growth+8*bend)
      const mid=point(root,stem,.71)
      shape(c,`M${root.x} ${root.y} Q332 ${-124*growth} ${stem.x} ${stem.y}`,null,'#395931',6)
      if(growth>.28){
        leaf(c,mid,68*growth,24,-1.13,'#b9dd5c','#336735')
        leaf(c,mid,83*growth,26,.81,'#d6eb82','#397441')
        for(let i=-1;i<=1;i++)dot(c,vec(stem,i*13,2+Math.abs(i)*6),12,23,i===0?'#f6dd8b':'#eeb189',1,i*.74)
      }
      c.restore()
    }
  }
  c.restore()
}
function harvest(c,{beat:b,u,actor:a}){
  const made=product(b)
  const ore=b.mode==='mine'
  if(ore){
    impact(c,mine,u,true)
    if(!made)return
    const t=unit((u-.758)/.149)
    const p=arc(mine,pt(282,-56),t,131)
    const bounce=unit((u-.907)/.066)
    p.y-=18*sin(PI*bounce);p.x-=bounce*18
    const opacity=env(u,.759,.793,.934,.996)
    shadow(c,pt(p.x,0),208,opacity*t*t)
    drawObject(c,made,p,143,-1.14+1.17*t+.19*sin(PI*bounce),opacity)
    return
  }
  if(b.mode==='breed'){
    for(let i=0;i<4;i++){
      const t=unit((u-.261-.038*i)/.127)
      const q=point(a.hand,pt(279+20*i,-72),t)
      q.y-=57*sin(t*PI)
      dot(c,q,5.7,10.8,'#9cecff',sin(t*PI),.33)
      dot(c,vec(q,-1,-3),2,4,'#ffffff',sin(t*PI))
    }
    return
  }
  if(!made||['started','empty','interrupted'].includes(b.mode))return
  if(sprig(b,made)){
    if(u>=.439)pickedStem(c,made,a,u,1-phase(u,.878,.967))
    debris(c,pt(287,-91),(u-.503)/.188,['#88a759','#587132','#a47d3c'],5,103)
    return
  }
  const ground=b.mode==='ground',vault=b.mode==='vault'
  const take=phase(u,.398,vault?.532:.5)
  const palm=vec(a.hand,12,ground||vault?0:-27)
  const p=arc(vault?pt(329,-87):ground?pt(256,-65):pt(268,-194),palm,take,vault?42:0)
  const k=env(u,ground?.043:vault?.397:.451,ground?.159:vault?.441:.513,.847,.965)
  if(ground)shadow(c,pt(256,0),223,(1-take)*k)
  if(vault){
    c.save();c.beginPath()
    c.rect(-390,-1235,1130,1235-166+105*phase(take,.24,.74))
    c.clip()
  }
  drawObject(c,made,p,ground||vault?148:167,-.22+.49*phase(u,.529,.73),k)
  if(vault)c.restore()
  if(!ground&&!vault)debris(c,pt(284,-101),(u-.508)/.194,['#8dad4c','#4a7936','#cebf5f'],4,91)
}

// A single path drives the brush target and the wet edge of the painting.
// The roll is mounted on a sloping writing stand, behind the brush and hand.
const mountain=[[305,-414],[323,-453],[336,-442],[361,-496],[373,-474],[397,-536],[411,-499],[425,-511],[449,-444],[461,-433]]
// Short quadratic turns keep the wrist travelling around a knot. Sampling
// the same curve for the trace avoids a second trajectory for the brush.
function cursive(x,y,...bends){
  const points=[[x,y]]
  for(const [cx,cy,X,Y] of bends){
    for(let i=1;i<=4;i++){
      const t=i*.25
      points.push([mix(mix(x,cx,t),mix(cx,X,t),t),mix(mix(y,cy,t),mix(cy,Y,t),t)])
    }
    x=X;y=Y
  }
  return points
}
const glyph=cursive(345,-527,[355,-539,380,-532],[402,-526,414,-538],[401,-518,375,-503],
  [327,-477,354,-462],[374,-451,384,-485],[398,-514,412,-488],[426,-469,388,-455],
  [339,-441,355,-425],[372,-412,381,-464],[386,-425,410,-408])
const plan=[[305,-464],[378,-529],[457,-464],[436,-471],[436,-416],[323,-416],[323,-469],[378,-502],[436,-469]]
const signature=cursive(310,-431,[352,-485,348,-438],[354,-423,378,-473],[391,-487,371,-430],[363,-417,387,-435],[404,-423,449,-451])
function brushStroke(b,u){
  const paper=documentWork(b)||b.mode==='copy'||b.mode==='create_manual'
  const list=documentWork(b)?b.family==='build'?plan:signature:paper?mountain:glyph
  const t=phase(u,.266,.672)*(finished(b)?1:b.failed?.58:.76)
  const d=(b.mode==='erase'?1-t:t)*(list.length-1)
  const i=Math.min(list.length-2,Math.floor(d))
  const tip=point(pt(...list[i]),pt(...list[i+1]),d-i)
  return {list,i,tip,paper,t}
}
const brushPoint=(b,u)=>brushStroke(b,u).tip
function bench(c,p,w){
  c.save();c.translate(p.x,p.y)
  const leg=linear(c,0,0,w,0,['#522f26','#904b28','#613127','#482121'])
  shadow(c,pt(0,-p.y),w*1.41)
  for(const dir of [-1,1]){
    c.save();c.scale(dir,1);c.translate(w*.346,0)
    shape(c,`M-18 0 H18 L28 ${-p.y-7} L8 ${-p.y-2} Z`,leg,'#341e1a')
    path(c,[[4,22],[17,-p.y-22]],'#bf7b44',2)
    plank(c,-5,-p.y-35,29,9,'#d2a35b')
    c.restore()
  }
  plank(c,-w*.421,8,w*.842,35,leg)
  plank(c,-w*.399,19,w*.798,4,'#c79055')
  shape(c,`M${-w*.494} 0 l20 -15 h${w-41} l20 15 Z`,'#b07847','#452521')
  plank(c,-w*.5,0,w,17,linear(c,0,0,0,17,['#c6975d','#7b4228','#3d2123']))
  c.restore()
}
function writing(c,{beat:b,u}){
  const alpha=env(u,.035,.161,.861,.983)
  if(!alpha)return
  c.save();c.globalAlpha*=alpha
  const {list,i,tip,paper,t}=brushStroke(b,u)
  const stone=b.mode==='stele',w=paper?111:66
  let ink='#ab3624'
  if(stone){
    shadow(c,pt(383,3),561)
    drawArt(c,'props0',pt(383,-312),639,639)
    ink='#d1ae69'
  }else{
    bench(c,pt(385,-324),334)
    shape(c,'M266 -314 L273 -580 L489 -580 L506 -314 Z','#6b3a28','#402220',6)
    const x=381-w
    const stock=linear(c,x,0,x+2*w,0,paper?
      ['#ad7943','#eed29b','#f6e5b8','#e5c286','#aa7542']:['#b97831','#ffcd62','#ffe995','#ffd567','#b67b35'])
    plank(c,x,-577,w*2,249,stock)
    c.strokeStyle=paper?'#997151':'#b85728';c.lineWidth=2
    c.strokeRect(x+9,-561,w*2-18,219)
    for(const dir of [-1,1]){
      c.save();c.translate(381,-561);c.scale(dir,1)
      const far=w-10
      path(c,[[far-21,0],[far-21,13],[far-13,13],[far-13,7],[far-27,7]],paper?'#8b613b':'#bb5b28',2)
      path(c,[[far-22,219],[far-22,206],[far-13,206],[far-13,212],[far-28,212]],paper?'#8b613b':'#bb5b28',2)
      c.restore()
    }
    for(const y of [-578,-337]){
      plank(c,x-16,y-7,w*2+32,14,linear(c,0,y-7,0,y+7,['#61311f','#f5d38b','#a36935','#48261e']))
      for(const side of [-1,1])dot(c,pt(381+side*(w+17),y),5,10,'#6a402d')
    }
    if(paper){
      ink='#48362e'
      if(list===mountain){
        shape(c,'M290 -408 L332 -466 L347 -454 L389 -507 L427 -459 L468 -488 V-390 H291 Z','#77624931')
        dot(c,pt(330,-519),14,14,'#b34328',.74)
        // A light ink wash follows the moving bristles, cut to the ridge.
        c.save();c.beginPath();c.rect(298,-548,tip.x-298,154);c.clip()
        shape(c,'M305 -414 L323 -453 L336 -442 L361 -496 L373 -474 L397 -536 L411 -499 L425 -511 L449 -444 L461 -433 L462 -391 H304 Z',
          linear(c,0,-531,0,-391,['#39443b','#677158b5','#79512600']))
        for(const [j,[x,y]] of mountain.entries()){
          path(c,[[x,y],[x+4,y+23],[x+13,y+47+24*seed(j)]],'#352c26',3,.37)
          path(c,[[x,y],[x,y+13],[x+5,y+26]],'#fff1bb',2,.48)
        }
        for(const [x,y] of [[314,-411],[325,-423],[427,-417],[435,-429],[446,-409]]){
          shape(c,`M${x} ${y} l5 14 h-3 l6 10 h-15 l5 -10 h-3 Z`,'#344136b0')
        }
        c.restore()
      }else if(list===signature){
        for(let j=0;j<3;j++)plank(c,314,-528+j*14,j===2?103:128,3,'#8e673c')
      }
      path(c,[[301,-388],[333,-391],[375,-386],[434,-393]],'#947249',3,.67)
    }
  }
  for(let j=0;j<=i;j++){
    const p=pt(...list[j])
    const q=j===i?tip:pt(...list[j+1])
    const width=paper?3.2+3.4*seed(j):3.6+5.2*sin(j*.34+.2)**2
    line(c,[p,q],ink,width,.94)
  }
  if(t>0&&t<1)dot(c,tip,4.3,3.9,ink)
  if(!stone&&finished(b)&&b.mode!=='erase'){
    const stamp=phase(u,.68,.72)
    if(stamp){
      c.globalAlpha*=stamp
      const x=paper?438:410
      plank(c,x,-385,16,19,'#a7371e')
      plank(c,x+4,-381,6,9,'#ffd278')
    }
  }
  c.restore()
}
function structure(c,{beat:b,u}){
  const k=env(u,.022,.156,.891,.988)
  if(!k)return
  const demo=b.mode==='demolish'
  const key=Object.hasOwn(tools,b.mode)?tools[b.mode]:'props2'
  const first=phase(u,.477,.574)
  const second=finished(b)?phase(u,.756,.839):0
  const level=demo?(finished(b)?1-.47*first-.53*second:1):.293*phase(u,.065,.286)+.343*first+.364*second
  const size=653,origin=pt(617,-293)
  shadow(c,pt(origin.x,1),864,k)
  c.save()
  const top=-size*level
  c.beginPath();c.rect(origin.x-size*.51,top,size*1.02,-top+39);c.clip()
  drawArt(c,key,origin,size,size,0,k)
  c.restore()
  const scaffold=env(u,.062,.216,.757,.847)
  if(scaffold){
    const y=mine.y
    const beams=linear(c,0,y,0,y+20,['#e0b774','#965132','#45241e'])
    c.save();c.globalAlpha*=k*scaffold
    for(const x of [461,507,794]){
      plank(c,x,y,13,-y,beams)
      plank(c,x-2,y+18,17,8,'#dbc18a')
    }
    plank(c,424,y,403,18,beams)
    c.restore()
  }
}

const bank=b=>['withdraw','deposit'].includes(b.mode)||b.family==='gift'&&b.mode==='vault'
const counter=b=>bank(b)||['npc_buy','npc_sell'].includes(b.mode)
// The shopkeeper's balance tips as the hands meet. It marks a purchase
// without inventing a price or sending a second item across the screen.
function stall(c,{actor:a,target:z,beat:b,u}){
  const k=env(u,.034,.172,.83,.98)
  if(!k)return
  const shop=!!z&&!bank(b)
  const center=pt(431,-425)
  if(shop){
    center.x=a.viewer?z.foot.x-446:z.viewer?a.foot.x+446:(a.foot.x+z.foot.x)/2
    center.y=-335
  }
  c.save();c.globalAlpha*=k
  bench(c,center,shop?317:349)
  if(bank(b))drawObject(c,'coffer',pt(428,-527),256,0)
  else{
    c.translate(center.x,center.y)
    const silk=linear(c,-76,0,76,0,['#1f3e41','#427573','#265855','#143036'])
    shape(c,'M-68 -5 H68 L71 96 Q0 126 -71 96 Z',silk,'#262f2c',4)
    shape(c,'M-60 4 V88 Q0 110 60 88 V4 M-30 45 L0 18 L30 45 L0 72 Z',null,'#d9bc7c',4)
    if(shop){
      const tilt=(b.mode==='npc_sell'?1:-1)*(.22*env(u,.251,.412,.47,.576)-.11*env(u,.51,.595,.609,.746))
      const gold=linear(c,0,-156,0,1,['#71401b','#ebc795','#cd8c38','#583823'])
      shape(c,'M-46 -8 L-8 -27 L-4 -145 L4 -145 L8 -27 L46 -8 Z',gold,'#462514',4)
      dot(c,pt(0,-141),13,14,gold)
      const y=-131
      for(const dir of [-1,1]){
        const x=91*dir,dy=tilt*x
        path(c,[[0,y],[x,y+dy]],'#412c1d',11)
        path(c,[[0,y],[x,y+dy]],'#ffde91',5)
        shape(c,`M${x-35} ${y+dy+64} L${x} ${y+dy} L${x+35} ${y+dy+64}`,null,'#583521',4)
        shape(c,`M${x-41} ${y+dy+61} h82 q-5 28 -41 28 q-36 0 -41 -28`,gold,'#4e2b1b',3)
      }
    }
  }
  c.restore()
}
// One parcel stays on one palm until both characters meet. Offers, refusals
// and interrupted exchanges must never look like a successful delivery.
function handover(c,{actor:a,target:z,beat:b,u,calm}){
  const incoming=['receive','withdraw','npc_buy'].includes(b.mode)
  const whole=received(b)&&!emptyItem(b.item)&&!['offer','cancel'].includes(b.mode)
  const stock=b.item||(bank(b)?'stones':b.family==='gift'?'gift':'jade_slip')
  const coffer=bank(b)&&!z
  const solo=!z&&!counter(b)
  if((coffer||solo)&&incoming&&!whole)return
  const close=z&&(a.viewer||z.viewer)
  const base=coffer?99:157
  const held=close&&a.viewer?289:base
  const offered=close&&z.viewer?289:base
  const from=atPalm(a,held*.384)
  const to=z?atPalm(z,offered*.384):coffer?pt(399,-485):counter(b)?pt(369,-490):from
  const t=!whole?0:calm?1:close?phase(u,.379,.704):phase(u,.469,.596)
  const travel=incoming?1-t:t
  const size=mix(held,offered,travel)
  const rise=coffer?57+Math.max(0,from.y+530)*.72:close?95:0
  const p=arc(from,to,travel,rise)
  // A missing partner is off screen, never a second copy of the sender.
  const k=env(u,.065,.206,.837,.974)*(solo&&whole?1-travel:1)
  const settle=whole&&(!solo||k>0)?env(u,.489,.555,.568,.644):0
  if(coffer){
    // Slide through the gap under the lid. The near wall hides the parcel.
    c.save();c.beginPath()
    const edge=mix(Math.max(-415,from.y+size*.61),-537,phase(travel,.17,.6))
    c.rect(-566,-1701,1731,1701+edge)
    c.clip()
  }else p.y+=settle*6
  dot(c,vec(p,0,size*.368),size*.33,9,'#402527',k*.41)
  drawObject(c,stock,p,size,.059*(1-2*t),k,'tools7')
  if(coffer)c.restore()
  if(settle)shine(c,coffer?pt(417,-561):vec(p,37,-21),22,'#fff4be',settle,.31)
}
function share(c,{u,actor:a,target:z,light:l,beat:b,calm}){
  const close=a.viewer||z?.viewer
  const hands=z&&!close?point(a.hand,z.hand,.5):a.hand
  const k=env(u,.303,.493,.565,.72)
  const p=point(a.hand,hands,phase(u,.396,.541))
  haze(c,p,79,69,l[1],k*.71)
  shine(c,p,31,l[2],k,.09)
  if(!z||!finished(b))return
  const accept=calm?.79:env(u,.542,.666,.733,.946)
  const to=b.mode==='heal'&&!z.viewer?vec(z.chest,-17,93):z.hand
  haze(c,to,113,123,l[1],accept*.56)
  for(let j=0;j<3;j++){
    const q=vec(to,j*17-31,13*sin(j*17)-phase(u,.57,.918)*69)
    dot(c,q,3,9,l[2],accept,.21)
  }
}
function ledger(c,{actor:a,beat:b,u}){
  const closing=['cancel','retract','reject','leave','dismiss','unelect','kick','unguard'].includes(b.mode)
  const k=env(u,.069,.201,closing?.392:.779,closing?.691:.951)
  const money=b.mode==='pay'||b.mode==='bid'
  const p=atPalm(a,money?38:60)
  const claimed=['claim','settle'].includes(b.mode)?product(b):b.item
  drawObject(c,money?'stones':claimed||'jade_slip',p,money?94:139,-.14,k,'tools7')
}
// Read across a book that opens on its spine. The fore edge travels through
// a high arc while a ribbon hangs from the lower cover, then both leaves close.
function pageTurn(c,{actor:a,beat:b,u}){
  const forget=b.mode==='forget'
  const k=env(u,.061,.189,forget?.605:.821,forget?.882:.989)
  if(!k)return
  const spread=env(u,.105,.299,forget?.531:.739,forget?.727:.945)
  const p=vec(point(a.hand,a.other,.46),12,-28)
  c.save();c.translate(p.x,p.y);c.rotate(-.109+.054*spread);c.globalAlpha*=k
  const width=33+68*spread
  path(c,[[0,12],[8,51],[5,83]],'#69252a',9)
  path(c,[[0,12],[8,51],[5,83]],'#c4513b',5)
  for(const dir of [-1,1]){
    c.save();c.scale(dir,1)
    const cover=linear(c,0,-65,width,50,['#263339','#4a6363','#122532'])
    const leaf=linear(c,0,0,width,0,['#95603e','#dbb982','#ffe3b3','#ffecc9','#c39c66'])
    const w=width
    const block=`M0 -47 Q${w*.37} -69 ${w} -62 L${w+4} 37 Q${w*.47} 29 0 53 Z`
    shape(c,`M-1 -46 L${w+8} -70 L${w+13} 46 Q${w*.47} 41 1 61 Z`,cover,'#362826',3)
    shape(c,`M1 13 L${w} 6 V40 Q${w*.57} 39 0 56 Z`,'#c2975b','#6b442d',3)
    shape(c,block,leaf,'#66432d',2)
    path(c,[[6,49],[w*.45,37],[w,34]],'#fff3c0',2.5,.68)
    for(let j=1;j<=5;j++){
      const x=w*(.084+.15*j)
      const y=-42-8*sin(j*.54)
      const end=y+46+16*seed(j+dir*6)
      path(c,[[x,y],[x+1,y+12]],'#774527',3.1,.71*spread)
      path(c,[[x+1,y+17],[x+1.9,end]],'#774527',2.9,.59*spread)
      if(j===2||j===3)path(c,[[x+2,end+5],[x+2,end+17]],'#886438',2,.61*spread)
    }
    if(dir>0)plank(c,w*.81,14,7,8,'#aa4531')
    c.restore()
  }
  const turn=u<.519?phase(u,.299,.496):phase(u,.541,.723)
  if(turn>0&&turn<1&&!forget){
    const x=width*cos(PI*turn),lift=sin(PI*turn)
    const y=-63-55*lift
    shape(c,`M0 -46 Q${x*.53+20*lift} ${y-18} ${x} ${y} L${x} ${y+102} Q${x*.53+32*lift} 14 0 53 Z`,
      linear(c,0,-45,x,y,['#ac835b','#fff4d7','#f8dfae']),'#9d7049',1.7)
  }
  c.restore()
}
function sight(c,{actor:a,target:z,beat:b,u,light:l}){
  const q=atPalm(a,62)
  const k=env(u,.045,.238,.671,.919)
  if(b.item)drawObject(c,b.item,q,176,-.19+.31*phase(u,.261,.611),k)
  const p=b.item?vec(q,18,-28):z?vec(z.chest,-69,-47):a.hand
  const flash=env(u,.338,.462,.476,.641)
  haze(c,p,67,47,l[1],flash*.56)
  shine(c,p,41,l[2],flash,.17)
}
function anchor(c,p,trap,k){
  c.save();c.translate(p.x,p.y);c.globalAlpha*=k
  const brass=linear(c,-67,0,68,0,['#51311c','#c48437','#ffe2a0','#a9642b','#44231d'])
  const stone=linear(c,0,-58,0,43,trap?['#ffb34f','#cd4528','#601d23']:['#abffdf','#27979d','#173551'])
  shape(c,'M-67 38 L-45 16 L-21 9 L0 -35 L23 11 L46 15 L67 38 L54 51 H-54 Z',brass,'#381d1b',4)
  shape(c,'M-56 32 H56 M-61 42 H61 M-40 21 H40',null,'#603421',4)
  shape(c,'M0 -64 L25 -17 L18 6 L0 21 L-20 2 L-25 -16 Z',stone,'#50301b',4)
  shape(c,'M0 -59 L-6 -13 L17 -15 L-4 -7 L0 15 L-17 -3 L-19 -16 Z','#ffeab673')
  shape(c,'M-28 -12 L-15 7 L0 5 L14 8 L27 -14 L22 19 H-22 Z',brass,'#61331d',3)
  dot(c,pt(-9,-22),4,10,'#fffbdf',.84,.34)
  c.restore()
}
function wearing(c,{actor:a,u,beat:b,light:l}){
  const ok=finished(b),equip=b.mode==='equip',undo=b.mode==='unequip'
  const set=['array','trap','refuel'].includes(b.mode)
  if(b.mode==='eat'){
    const k=env(u,.072,.196,ok?.474:.719,ok?.553:.934)
    if(b.item)bead(c,b.item,atPalm(a,9),34,k)
    if(ok)haze(c,vec(a.chest,13,55),86,112,l[1],env(u,.47,.582,.614,.829)*.42)
  }else if(set){
    const recharge=b.mode==='refuel'
    const t=recharge?1:ok?phase(u,.43,.551):0
    const bottom=b.item&&b.mode!=='array'?65:51
    const p=point(vec(a.hand,12,29),pt(312,-bottom),t)
    const k=env(u,.082,.208,.828,.963)
    shadow(c,pt(p.x,0),283,k*t)
    if(b.item)drawObject(c,b.item,p,151,.17*(1-t),k)
    else anchor(c,p,b.mode==='trap',k)
    if(ok&&recharge){
      const charge=phase(u,.428,.563),bright=env(u,.237,.395,.552,.621)
      const q=arc(a.hand,vec(p,0,-29),charge,11)
      haze(c,q,51,51,l[1],bright*.78)
      dot(c,q,8,11,l[2],bright)
    }
    if(ok&&t>.89)haze(c,p,105,71,l[1],env(u,.535,.602,.686,.836)*.58)
  }else if(b.item){
    const t=ok&&(equip||undo)?phase(u,.35,.571):0
    const p=point(atPalm(a,49),vec(a.chest,16,112),undo?1-t:t)
    const k=env(u,.066,.193,equip&&ok?.571:.749,equip&&ok?.695:.951)
    drawObject(c,b.item,p,192,-.16*(1-t),k)
  }
}

function guard(c,{beat:b,u,light:l,actor:a,target:z}){
  const active=finished(b)&&b.mode==='guard'
  const k=env(u,.069,.233,active?.81:.391,active?.965:.717)
  const q=finished(b)?vec((z||a).chest,z?-161:161,89):a.hand
  haze(c,q,87,129,l[1],k*.45)
  c.save();c.globalAlpha*=k;c.translate(q.x,q.y)
  shape(c,'M-58 -72 L0 -92 L58 -72 Q69 36 0 87 Q-69 36 -58 -72','#42647294',l[2],5)
  shape(c,'M-33 -34 L0 -51 L33 -34 L0 40 Z',null,l[1],6)
  c.restore()
}
function bodywork(c,{actor:a,light:l,u}){
  for(const [i,t] of [.318,.571].entries()){
    const k=env(u,t-.074,t-.012,t+.009,t+.121)
    if(!k)continue
    const p=i?a.other:a.hand
    haze(c,p,82,53,l[1],k*.67)
    for(let j=-1;j<2;j++){
      const q=vec(p,32,24*j)
      path(c,[[q.x-28,q.y],[q.x+53-11*Math.abs(j),q.y+j*19]],l[2],3,k*.87)
    }
  }
}
function roots(c,{actor:a,u}){
  const k=env(u,.108,.241,.744,.948)
  if(!k)return
  const p=atPalm(a,6)
  for(const [i,key] of ['wood','water','metal','fire','earth'].entries()){
    const col=palette(key),grow=phase(u,.172+.043*i,.421+.038*i)
    const angle=(i-2)*.422
    const length=(i===2?124:102)*grow
    const q=vec(p,length*sin(angle),-length*cos(angle))
    c.save();c.globalAlpha*=k;c.translate(p.x,p.y);c.rotate(angle)
    shape(c,`M0 0 L-17 ${-length*.76} L0 ${-length} L17 ${-length*.76} Z`,
      linear(c,0,0,0,-Math.max(1,length),col),'#393b45',1.8)
    c.restore()
    haze(c,q,42,43,col[1],k*grow*.41)
  }
}
// A woven rush mat supports the folded legs and flattens under the weight.
function mat(c,{actor:a,beat:b,u}){
  const cross=a.cross??(b.mode==='stop'?1-phase(u,.36,1):phase(u,.31,.79))
  const k=phase(cross,0,.32)
  if(!k)return
  const load=phase(cross,.34,.91)
  c.save();c.translate(a.foot.x+13,0);c.globalAlpha*=k
  shadow(c,pt(0,3),639)
  c.scale(1+.037*load,1.36-.114*load)
  const fibre=linear(c,-195,0,195,0,['#52311e','#9d5b2b','#d99843','#c08440','#733d29'])
  const top=linear(c,-177,0,164,0,['#b58047','#ecc476','#bd8641','#91602f'])
  shape(c,'M-188 -65 Q-211 -14 -160 -3 Q0 31 160 -3 Q211 -14 188 -65Z',fibre,'#352021',5)
  dot(c,pt(0,-64),189,53,top)
  for(let i=-11;i<=11;i++){
    const x=16*i,y=-62+48*Math.sqrt(1-(x/195)**2)
    path(c,[[x-5,y],[x+4,y+21]],'#683423',3,.68)
    path(c,[[x-2,y],[x+8,y+21]],'#ffd083',2,.7)
  }
  for(let r=187;r>=52;r-=19){
    ring(c,pt(0,-64),r,.28,'#613320',.68,3)
    ring(c,pt(0,-67),r-2,.28,'#ffe29c',.63,2)
  }
  dot(c,pt(0,-62),116,36,'#543120',.59)
  dot(c,pt(0,-73),127,18,'#341d1c',.54*load)
  c.restore()
}
function breath(c,{actor:a,beat:b,u,light:l}){
  const stop=b.mode==='stop',sitting=stop||b.mode==='meditate'
  const k=stop?1-phase(u,.161,.762):env(u,.138,.459,.784,.977)
  if(k<=0)return
  const center=sitting?vec(point(a.hand,a.other,.45),-13,-28):vec(a.chest,108,47)
  const inhale=sin(PI*phase(u,.236,.862))
  haze(c,center,101+32*inhale,86+32*inhale,l[1],k*(.31+.29*inhale))
  if(sitting){
    for(let i=-2;i<=2;i++){
      const angle=i*(.31+.26*k)
      const size=(i===0?62:53)*k
      const p=vec(center,sin(angle)*size*.51,-cos(angle)*size*.51)
      dot(c,p,12,size*.53,l[2],k*.67,angle)
      dot(c,p,7,size*.42,l[1],k*.63,angle)
    }
  }
  for(let i=0;i<7;i++){
    const t=unit((u-.052*i)/.674)
    const j=stop?1-t:t
    const side=i%2?1:-1
    const q=vec(center,side*(74+146*seed(i))*(1-j),114-167*j+12*sin(i+5*j))
    dot(c,q,4,8,l[2],k*sin(PI*t),side*.57)
  }
}
// A brief fork converges on the raised hand. No medallion or full-frame
// flash. The failure path gutters out before it can discharge.
const forks=[
  [[0,0],[21,-59],[63,-93],[48,-131],[121,-201],[104,-232],[192,-318],[217,-399],[172,-495],[208,-521],[236,-716],[422,-899],[365,-1047],[911,-3032]],
  [[121,-201],[87,-237],[60,-281],[-40,-319],[-94,-415],[-137,-461]],
  [[192,-318],[287,-426],[321,-449],[366,-563]],
  [[48,-131],[11,-171],[-18,-247]]
]
function lightning(c,{light:l,u,actor:a,beat:b,calm}){
  if(!finished(b)||b.mode==='bottleneck')return
  const flash=calm?0:env(u,.421,.461,.479,.546)+.74*env(u,.498,.533,.548,.621)
  if(!flash)return
  c.save();c.translate(a.other.x,a.other.y);c.globalAlpha*=unit(flash)
  for(const [j,branch] of forks.entries()){
    const points=[branch[0]],width=j===0?1:j===1?.47:.32
    for(let i=1;i<branch.length;i++){
      const [x,y]=branch[i-1],[X,Y]=branch[i]
      const n=3+Math.ceil((y-Y)/65)
      for(let step=1;step<n;step++){
        const salt=151*i+j*19+step+(u>.51?1191:0)
        points.push([mix(x,X,step/n)+(seed(salt)-.5)*23,mix(y,Y,step/n)+(seed(salt+55)-.5)*14])
      }
      points.push(branch[i])
    }
    path(c,points,l[0],52*width,.15)
    path(c,points,l[1],21*width,.42)
    path(c,points,l[2],7*width,.97)
  }
  haze(c,pt(0,1),205,182,l[1],.89)
  c.restore()
}
function ascension(c,{beat:b,actor:a,u,light:l}){
  const loss=b.mode==='death'
  const k=env(u,.119,.307,.694,.931)
  if(!k)return
  const chest=vec(a.chest,16,78)
  if(b.family==='soul'){
    const exit=b.mode==='leave'||b.mode==='expel'
    const hand=atPalm(a,59)
    if(!loss&&b.item)drawObject(c,b.item,hand,152,.13,k)
    const t=phase(u,.24,.732)
    const p=arc(exit?hand:chest,loss?vec(a.face,31,-264):exit?chest:hand,t,loss?17:73)
    haze(c,p,69,83,l[1],k*.84)
    dot(c,p,11,18,l[2],k*.91,.27)
    return
  }
  const rise=finished(b)&&b.mode!=='bottleneck'
  const t=phase(u,.411,.847)
  const focus=point(chest,a.other,env(u,.215,.453,.536,.748))
  haze(c,focus,118,133,l[1],k*.68)
  shine(c,focus,65,l[2],k*env(u,.398,.49,.546,.713),.11)
  if(!rise)return
  for(let j=0;j<12;j++){
    const d=unit((t-.143*seed(j))*1.16)
    const q=vec(chest,(seed(j+5)-.5)*(175+468*d),167-(330+493*seed(j+17))*d)
    dot(c,q,3+2*seed(j),13,l[2],sin(PI*d)*k,.29*cos(j))
  }
}

function comet(c,o,end,h,u,size,lift,light,thing,alpha=1,fallback=''){
  if(alpha<=0)return
  const q=arc(o,end,u,lift)
  sweep(c,o,end,u,lift,light[1],h*.021,.29,alpha*.54)
  sweep(c,o,end,u,lift,light[2],h*.007,.26,alpha)
  haze(c,q,size*.96,size*.77,light[1],alpha*.63)
  drawObject(c,thing,q,size,sin(PI*u)*-.49,alpha,fallback)
  shine(c,vec(q,size*.3,-size*.25),size*.162,light[2],alpha,u*2)
}
function passage(c,f,back){
  const {beat:b,h,actor:a,u,light:l,sign,stage:v}=f
  const travel=b.family==='move'
  const gate=b.mode==='portal'||b.family==='rift'
  const fade=env(u,.035,.267,.712,.988)
  if(back){
    if(travel)for(const [i,t] of [.159,.358,.551,.74].entries()){
      const q=vec(f.home,(t-.48)*h*sign,h*.016)
      gust(c,q,h*.47,phase(u,t,t+.236),sign,'#fff2ca')
      const wave=phase(u,t,t+.284)
      if(wave>0&&wave<1)ring(c,q,h*.145*wave,.29,l[1],1-wave,1.52)
    }
    if(gate){
      const o=vec(f.home,h*sign*.398,-h*.45)
      drawArt(c,'props1',o,h*.927,h*.927,0,fade)
      const r=h*(.4+.053*sin(u*3))
      haze(c,o,r*.78,r*1.23,l[0],fade*.68)
      drawArt(c,'daoSeal',o,r*1.44,r*1.44,u*2,fade*.78,'screen')
      for(let i=0;i<4;i++){
        const t=PI*.5*i+u*3
        ring(c,o,r*.59,1.43,l[2],fade*.85,1.73,t,t+.98)
      }
    }
    return
  }
  if(travel){
    const opacity=env(u,.118,.357,.719,.889)
    for(let i=0;i<10;i++){
      const x=((i*.469+u*1.24)%1)*h,y=(.41+seed(i+4)*.46)*h
      const q=vec(a,-sign*x,-y+sin(i*3+u*9)*h*.026)
      line(c,[q,vec(q,-h*(.068+.148*seed(i))*sign,h*.014)],l[i%2+1],h*.0027,opacity*.68*(1-x/h))
    }
    if(gate)sparks(c,a.chest,h*.69,phase(u,.487,.935),l,{n:51,gravity:-.174})
  }
}

function letter(c,f){
  const {beat:b,h,u,sign,actor:a,target:other,light:l}=f
  const o=vec(a.hand,sign*h*.486,-h*.138)
  const from=b.sender?a.hand:vec(o,sign*h*.445,-h*.42)
  const to=b.sender?other?.hand||o:a.hand
  const progress=phase(u,.182,.722),alpha=env(u,.083,.247,.817,.975)
  comet(c,from,to,h,progress,h*.138,h*.168,l,'jade_slip',alpha,'tools7')
  for(let i=0;i<5;i++){
    const t=unit(progress-.041*i),p=arc(from,to,t,h*.168)
    shine(c,vec(p,0,sin(i+u*14)*h*.021),h*.019,l[2],alpha,t)
  }
}

// A camera arm has no dancer skeleton. Use the identical grip-to-tip
// calibration and draw the handle behind the real foreground fingers.
function handTool(c,{actor:a,beat:b,u,calm}){
  const pen=paperWork(b)
  if(!b.grip||!(pen||hammer.has(b.mode)||b.mode==='mine'||build(b)))return
  const alpha=env(u,.041,.181,.869,.981)
  if(!alpha)return
  const p=pen?brushPoint(b,u):b.family==='forge'?pt(mine.x,-surface-ironThickness(u)):mine
  const grip=a.hand
  const dx=p.x-grip.x,dy=p.y-grip.y
  const swing=calm?0:pen?1-env(u,.166,.257,.68,.871):
    env(u,.13,.335,.342,.476)+.82*env(u,.491,.633,.659,.753)+.42*phase(u,.771,.849)
  const angle=Math.atan2(dy,dx)-(pen?.41:1.24)*swing
  const reach=mix(Math.hypot(dx,dy),pen?331:399,swing)
  c.save();c.globalAlpha*=alpha;c.translate(grip.x,grip.y);c.rotate(angle)
  drawMounted(c,b.grip,reach)
  c.restore()
}
function behind(c,f){
  const {beat:b,target,actor:a}=f
  if(paperWork(b))writing(c,f)
  else if(b.family==='break')lightning(c,f)
  else if(!a.viewer&&b.family==='train'&&['meditate','stop'].includes(b.mode))mat(c,f)
  else if(b.family==='harvest'||b.mode==='breed')garden(c,f)
  else if(b.family==='forge'||b.family==='smoke'&&b.mode!=='broken'){
    if(hammer.has(b.mode)||hammer.has(b.craftMode))anvil(c,f)
    else furnace(c,f)
  }
  else if(build(b))structure(c,f)
  else if(counter(b)&&(!target||!bank(b)))stall(c,f)
  else if(a.action==='engrave')writing(c,f)
  if(f.near)handTool(c,f)
}
function inFront(c,f){
  const {beat:b,u,actor:a}=f
  if(paperWork(b)||a.action==='engrave')return
  if(b.mode==='impart'||b.mode==='heal')share(c,f)
  else if(b.family==='break'||b.family==='soul')ascension(c,f)
  else if(b.family==='sight')sight(c,f)
  else if(b.family==='train'){
    if(['study','equip','forget'].includes(b.mode))pageTurn(c,f)
    else if(b.mode==='test_root')roots(c,f)
    else if(b.mode==='temper')bodywork(c,f)
    else breath(c,f)
  }else if(b.family==='harvest'||b.mode==='breed')harvest(c,f)
  else if(b.family==='forge'||b.family==='smoke'){
    if(b.mode!=='broken'){
      if(hammer.has(b.mode))impact(c,pt(mine.x,-surface-ironThickness(u)),u,false,b.tool&&itemInfo(b.tool).key==='silver_table')
      else if(!hammer.has(b.craftMode))stoke(c,f)
    }
    if(b.family==='smoke')failure(c,f)
  }else if(build(b)){
    if(a.action==='hammer')for(const t of blow)debris(c,mine,(u-t)/.163,['#b87447','#f3c37b','#643425'],6,129)
  }else if(b.family==='use')wearing(c,f)
  else if(b.family==='gift'||b.family==='trade'||bank(b))handover(c,f)
  else if(['guard','unguard'].includes(b.mode))guard(c,f)
  else ledger(c,f)
}
export function paintGround(c,f){
  const b=f.beat
  if(b.family==='move'||b.family==='rift')passage(c,f,true)
  else if(b.family!=='letter')stage(c,f,behind)
}
export function paintAction(c,f){
  const b=f.beat
  if(b.family==='move'||b.family==='rift')passage(c,f,false)
  else if(b.family==='letter')letter(c,f)
  else stage(c,f,inFront)
}
