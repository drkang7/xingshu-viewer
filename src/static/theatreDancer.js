import {asset} from './core.js'
import {drawItem,itemInfo,warmItem} from './itemArt.js'
import {frames} from './itemArtFrames.js'
import {wardrobe} from './theatreWardrobe.js'
import {pose,mix,env,unit,chain,phase,battleStep} from './theatrePoses.js'

const {sin,cos,PI,hypot,atan2,abs,min,max,sqrt}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const delta=(a,b)=>atan2(sin(b-a),cos(b-a))
const point=(a,t,d)=>[a[0]+cos(t)*d,a[1]+sin(t)*d]
const slope=(a,b)=>atan2(b[1]-a[1],b[0]-a[0])
const along=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)]
const suits=new Map()
const longArms=['spear','ice_spear','halberd','sky_halberd']
const heavy=['axe','warhammer']
// Grip and working tip in the native atlas. For striking tools the last
// point is the *outside* of the head or the point of the pick, not its hub.
const equipment={
  sky_halberd:[98,1162,305,952],iron_knife:[84,239,282,29],ice_sword:[378,252,610,11],fire_sword:[688,250,923,9],
  wood_sword:[1011,249,1231,5],earth_sword:[76,568,298,319],metal_sword:[553,376,329,610],
  thunder_sword:[882,365,638,612],blood_sword:[1195,364,956,614],saber:[255,684,11,916],
  ice_spear:[401,844,611,631],spear:[721,845,927,632],halberd:[1020,865,1239,664],
  warhammer:[91,1175,297,976],axe:[389,1182,542,977],bow:[740,1060,921,1005],
  hammer:[729,1171,909,1048],pickaxe:[1170,546,1232,345],
  rune_brush:[790,158,658,296],plume_brush:[478,468,338,617]
}
const propAtlas=new Map()
export function propMount(thing,fallback=''){
  const x=thing&&itemInfo(thing)
  const key=x&&Object.hasOwn(equipment,x.key)?x.key:fallback
  if(!key)return null
  if(!propAtlas.has(key)){
    const {sheet,index}=itemInfo({key})
    const [a,b,w,h]=frames[sheet][2][index]
    const [x,y,X,Y]=equipment[key]
    propAtlas.set(key,{key,dx:a-x,dy:b-y,w,h,d:hypot(X-x,Y-y),angle:atan2(Y-y,X-x)})
  }
  warmItem({key})
  return propAtlas.get(key)
}
export function prepareHands(b){
  if(b.family==='battle'){
    b.grip=propMount(b.weapon)
    b.replyGrip=propMount(b.replyWeapon)
    if(longArms.includes(b.grip?.key)||b.grip?.key==='bow')b.variant=1
    if(heavy.includes(b.grip?.key))b.variant=0
  }else{
    const act=pose(b,.5).action
    if(act==='hammer')b.grip=propMount(null,b.mode==='mine'?'pickaxe':'hammer')
    if(act==='engrave')b.grip=propMount(b.tool,'rune_brush')
  }
}
export function drawMounted(c,m,reach){
  if(!m)return false
  const k=abs(reach)/m.d
  c.save();c.rotate((reach<0?PI:0)-m.angle);c.scale(k,k)
  const ok=drawItem(c,{key:m.key},m.dx,m.dy,m.w,m.h)
  c.restore()
  return ok
}

function grad(c,x,y,a,b,...stops){
  const g=c.createLinearGradient(x,y,a,b)
  stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v))
  return g
}
function path(c,p,fill,edge,w=1){
  const line=typeof p==='string'?new Path2D(p):p
  if(fill){c.fillStyle=fill;c.fill(line)}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(line)}
  return line
}
function dot(c,x,y,a,b,col,edge,stroke=1){
  c.beginPath();c.ellipse(x,y,a,b,0,0,2*PI)
  if(col){c.fillStyle=col;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=stroke;c.stroke()}
}
function gem(c,s,x,y,r){
  dot(c,x,y,r,r*1.25,s.ink,s.gold,r*.21)
  dot(c,x,y,r*.76,r*.94,grad(c,x-r,y-r,x+r,y+r,s.pearl,s.lit,s.mid,s.dim))
  dot(c,x-r*.33,y-r*.51,r*.19,r*.27,'#fff7cf')
}
const skin=(c,a,b,u,v)=>grad(c,a,b,u,v,'#b67865','#ebb096','#ffd1b3','#ffebda','#e1a088')
function canvas(w,h){
  const q=document.createElement('canvas')
  q.width=Math.ceil(w);q.height=Math.ceil(h)
  return q
}

// Register each source once. Artwork keeps its aspect ratio and fine ink.
// Crops, including the reverse side of a lapel, overlap at every joint.
// The registration table uses absolute M/L/Q/H/V coordinates. A curve
// stays inside the bounds of its ends and its control points. Allocate just
// that rectangle, with two pixels of clear space for filtered edges.
function bounds(outline,density){
  let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity
  for(const [,command,args] of outline.matchAll(/([MLQHV])([-.\d ]+)/g)){
    const values=args.trim().split(/ +/).map(Number)
    for(let i=0;i<values.length;i++){
      const n=values[i]
      if(command==='V'||command!=='H'&&i%2){y=min(y,n);v=max(v,n)}
      else{x=min(x,n);u=max(u,n)}
    }
  }
  const left=Math.floor(x*density)-2,top=Math.floor(y*density)-2
  return [left/density,top/density,Math.ceil(u*density)+2-left,Math.ceil(v*density)+2-top]
}
function layer(s,outline,pivot,im=s.im){
  if(!outline)return null
  const density=min(1.6,im.naturalHeight/1000)
  const [x,y,w,h]=bounds(outline,density)
  const q=canvas(w,h)
  // Stencils are cut once and read throughout the shot. Leave the
  // main stage accelerated without asking for a GPU target per fragment.
  const g=q.getContext('2d',{willReadFrequently:true})
  g.scale(density,density);g.translate(-x,-y)
  g.save();g.clip(new Path2D(outline))
  const ratio=im.naturalHeight/1000
  const start=s.face===1?x-300:300-x-w/density
  g.translate(300,0);g.scale(s.face,1)
  g.drawImage(im,im.naturalWidth*.5+start*ratio,y*ratio,w*ratio/density,h*ratio/density,
    start,y,w/density,h/density)
  g.restore()
  return {q,x:x-pivot[0],y:y-pivot[1],w:q.width/density,h:q.height/density}
}
function cel(c,p,x,y,turn=0,k=1){
  if(!p)return
  c.save();c.translate(x,y);c.rotate(turn)
  c.drawImage(p.q,p.x*k,p.y*k,p.w*k,p.h*k)
  c.restore()
}
function upper(s){
  const [x,y]=s.neck,[a,b,w]=s.waist
  const d=Math.min(w*.63,86)
  return s.bib||'M'+(x-39)+' '+(y-15)+' L'+(x+34)+' '+(y-18)+
    ' Q'+(x+34)+' '+(y+7)+' '+(x+89)+' '+(y+50)+
    ' L'+(a+d)+' '+(b-78)+' L'+(a+d*.84)+' '+(b+32)+
    ' L'+(a-d)+' '+(b+32)+' L'+(x-83)+' '+(y+47)+'Z'
}
export function actorScale(art){return Object.hasOwn(wardrobe,art)?wardrobe[art].height||1:1}
export function costumeArt(art){
  const w=Object.hasOwn(wardrobe,art)&&wardrobe[art]
  return w?[...new Set([art,w.source,w.upper,w.shoe?.[0],w.foldFrom,w.trance?.[0]].filter(Boolean))]:[art]
}
export function fitSuit(art){suit(art)}
// The contact point of a slipper seen end-on is much closer to the
// ankle than that of a side-on boot. Use the registered shoe outline.
function measurements(w){
  const faceAt=w.faceAt||w.neck
  const headSize=w.headSize||clamp(163/(faceAt[1]-(w.headTop||0)),.93,1.16)
  let toe=w.slipper?72:82
  if(w.shoe){
    const [,[ankle],size,,outline,flip]=w.shoe
    const [x,,width]=bounds(outline,1)
    toe=clamp((flip?ankle-x:x+width-ankle)*size-7,23,87)
  }
  return {faceAt,headSize,toe}
}
function suit(art){
  const w=Object.hasOwn(wardrobe,art)&&wardrobe[art]
  if(!w)return
  if(suits.has(w))return suits.get(w)
  const im=asset(w.source||art),face=w.upper?asset(w.upper):im
  const shoe=w.shoe&&asset(w.shoe[0]),fold=w.foldFrom?asset(w.foldFrom):im
  const closed=w.trance&&asset(w.trance[0])
  if(!im||!face||!fold||w.shoe&&!shoe||w.trance&&!closed)return
  const s={...w,...measurements(w),im,face:w.face||1}
  const colors=['ink','dim','mid','lit','pearl','gold','hairColor']
  w.palette.split(' ').forEach((color,i)=>s[colors[i]]='#'+color)
  const [x,y]=w.neck,[a,b,width]=w.waist
  s.plate=w.style==='plate'
  s.short=s.plate||w.style==='tunic'
  s.gown=w.style==='gown'
  s.heavy=w.style==='cloak'||s.plate
  s.mask=layer(s,w.head,s.faceAt,face)
  if(w.lining){
    const g=s.mask.q.getContext('2d')
    g.save();g.globalCompositeOperation='destination-over'
    g.fillStyle='#ffd9c8';g.fill(new Path2D(w.lining));g.restore()
  }
  if(closed)s.resting=layer(s,w.trance[3],w.trance[1],closed)
  if(shoe)s.pump=layer(s,w.shoe[4],w.shoe[1],shoe)
  if(w.greave)s.guard=layer(s,w.greave[4],w.greave)
  s.scalp=layer(s,w.locks,w.hairpin||w.neck,w.nativeHair?face:im)
  s.back=layer(s,w.cloak,w.neck)
  s.jacket=layer(s,upper(s),w.neck)
  s.flounce=w.drape&&layer(s,w.drape[2],w.drape)
  s.front=layer(s,w.coat,w.waist)
  s.seat=layer(s,w.fold,w.foldAt||w.waist,fold)
  s.train=layer(s,w.train,w.pivot||w.waist,w.nativeTrain?face:im)
  s.seam=atan2(a-x,b-y)
  s.bodySize=clamp(228/hypot(a-x,b-y),.88,1.32)
  s.drop=(w.fall||592)/(1000-b)
  s.width=clamp(width*s.drop*.54,52,88)
  const [sx,sy,ex,ey,d]=w.sleeve
  const edge=w.cap||'M'+(sx-d*.57)+' '+sy+' Q'+sx+' '+(sy-d*.81)+' '+(sx+d*.57)+' '+sy+
    ' L'+(ex+d*.51)+' '+ey+' Q'+ex+' '+(ey+d*.51)+' '+(ex-d*.51)+' '+ey+'Z'
  s.upperArm=layer(s,edge,w.sleeve)
  s.shoulder=layer(s,w.pauldron,w.sleeve)
  s.rest=atan2(ey-sy,ex-sx)
  s.upperSize=clamp(171/hypot(ex-sx,ey-sy),.92,1.38)
  // A small unbroken piece of each actor's own embroidery for turned cuffs.
  const [fx,fy,fw,fh]=w.swatch||[a-width*.34,519,width*.68,172]
  s.fabric=canvas(fw,fh)
  const g=s.fabric.getContext('2d',{willReadFrequently:true}),m=im.naturalWidth*1000/im.naturalHeight
  g.translate(300-fx,-fy);g.scale(s.face,1);g.drawImage(im,-m/2,0,m,1000)
  // Mirror the weave at each join. A broad fold keeps the same embroidery
  // density as a narrow cuff, even where the source was obscured by a prop.
  const repeat=canvas(s.fabric.width*2,s.fabric.height*2)
  const pattern=repeat.getContext('2d',{willReadFrequently:true})
  for(const u of [-1,1])for(const v of [-1,1]){
    pattern.setTransform(u,0,0,v,s.fabric.width,s.fabric.height)
    pattern.drawImage(s.fabric,0,0)
  }
  s.weave=g.createPattern(repeat,'repeat')
  suits.set(w,s)
  return s
}
function brocade(c,s,shape,x,y,w,h,opacity){
  const k=min(1.37,max(w/s.fabric.width,h/s.fabric.height))
  c.save();c.clip(shape);c.globalAlpha*=opacity
  c.translate(x,y);c.scale(k,k)
  c.fillStyle=s.weave;c.fillRect(0,0,w/k,h/k)
  c.restore()
}

// Boot leather is the only shared garment. The three rows of the existing
// silk plate are square. Crop the boot once and leave the painted toe rigid.
let dressing,swatch
export function dressRoom(){
  // The first report can arrive before a wardrobe has been seen. The
  // common weapon atlas loads in parallel and never delays the scenery.
  if(!dressing)void warmItem({key:'ice_sword'})
  return dressing??=openSwatch().catch(()=>false)
}
async function openSwatch(){
  const file='/static/art/theatre-silks.webp'
  let image
  if(globalThis.createImageBitmap){
    try{
      const source=await fetch(file,{credentials:'omit'})
      image=await createImageBitmap(await source.blob())
    }catch{}
  }
  if(!image){
    image=new Image();image.src=file
    await image.decode()
  }
  // Store just the leather pixels. The source sheet never has to be
  // synchronously decoded inside a first strike, or kept for every wearer.
  const g=canvas(245,388).getContext('2d',{willReadFrequently:true})
  const w=(image.naturalWidth||image.width)/3
  try{
    g.drawImage(image,2*w+130,2*w+7,245,388,0,0,245,388)
    swatch=g.getImageData(0,0,245,388).data
    return true
  }finally{image.close?.()}
}
function boot(s){
  if(s.boot)return s.boot
  if(!swatch){dressRoom();return null}
  const q=canvas(245,388),g=q.getContext('2d',{willReadFrequently:true})
  const d=g.createImageData(245,388),raw=d.data
  raw.set(swatch)
  const shades=[s.ink,s.dim,s.gown?s.mid:s.lit,s.gold].map(k=>[1,3,5].map(i=>parseInt(k.slice(i,i+2),16)))
  for(let i=0;i<raw.length;i+=4){
    if(!raw[i+3])continue
    const light=clamp((raw[i]+raw[i+1]*2+raw[i+2]-408)/297,0,1.99)
    const k=Math.floor(light),gold=unit((raw[i]-raw[i+2]-29)/78)
    for(let n=0;n<3;n++)raw[i+n]=mix(mix(shades[k][n],shades[k+1][n],light-k),shades[3][n],gold)
  }
  g.putImageData(d,0,0)
  return s.boot=q
}
// The stepping solver owns the flat footprint. Under load pivot on the
// ball of that foot, not the ankle. Only the rear leg needs a second solve.
function raiseHeel(p,toe){
  const [hip,knee,ankle]=p.tr
  const shin=atan2(knee[0]-ankle[0],ankle[1]-knee[1])
  const roll=min(.98,1.5*atan2(toe,42))*phase(shin,.615,1.671)*
    (1-phase(p.rLift,0,58))*(1-phase(p.cross,0,.38))
  if(roll<=0)return
  const x=ankle[0]+toe*(1-cos(roll))+42*sin(roll)
  const y=ankle[1]+42*(1-cos(roll))-toe*sin(roll)
  p.heel={roll,leg:chain(hip,[x,y],249,255,-1)}
}
function foot(c,s,p,near){
  const [thigh,knee,f]=near?p.lf:p.heel?.leg||p.tr
  const lift=near?p.fLift:p.rLift
  const leather=s.slipper?null:boot(s)
  c.save()
  c.translate(...thigh);c.rotate(slope(thigh,knee)-PI*.5)
  const fabric=grad(c,-49,0,45,0,s.ink,s.dim,s.mid,s.dim,s.ink)
  const leg=path(c,'M-51 -6 Q-62 133 -31 258 Q-9 292 33 261 Q57 165 51 -4Z',fabric,s.ink,2)
  brocade(c,s,leg,-63,-11,121,302,.32)
  c.restore()
  c.save();c.translate(...knee);c.rotate(slope(knee,f)-PI*.5)
  const shin=s.slipper?skin(c,-32,0,35,0):grad(c,-34,0,31,0,s.ink,s.dim,s.mid,s.ink)
  path(c,'M-30 -8 Q-6 -48 30 -6 Q46 55 15 206 L14 249 Q0 267 -15 248 L-16 201 Q-41 53 -30 -8Z',shin,s.dim,1.4)
  if(s.slipper&&!s.pump){
    path(c,'M-14 191L20 220M15 193L-15 223M-15 225L18 246M17 223L-14 247',null,s.dim,6)
    gem(c,s,0,206,6)
  }else if(s.guard){
    cel(c,s.guard,0,251,s.greave[3],s.greave[2])
  }else if(leather&&!s.slipper){
    c.drawImage(leather,0,0,245,302,-67,-18,201,269)
  }
  c.restore()
  c.save();c.translate(...f)
  const heel=near?0:p.heel?.roll||0
  c.rotate(heel+min(.53,lift*.0053)+p.cross*(near?.19:-.18))
  if(s.pump){
    if(s.shoe[5])c.scale(-1,1)
    cel(c,s.pump,0,0,s.shoe[3],s.shoe[2])
  }else if(leather&&!s.slipper){
    c.drawImage(leather,0,267,245,121,-34,-26,137,70)
  }else{
    path(c,'M-20 -12Q1 -2 14 -9Q23 4 46 12Q82 8 86 24Q90 43 61 42L-20 42Q-27 10 -20 -12Z',
      grad(c,-17,0,8,37,s.mid,s.lit,s.pearl,s.dim),s.ink,2)
    path(c,'M-20 35Q68 41 82 31M5 6Q25 23 48 18',null,s.gold,3)
    gem(c,s,34,15,6)
  }
  c.restore()
}
function tresses(c,s,p){
  const [nx,ny]=p.neck,angle=p.lean+p.head
  if(s.back){
    const gather=phase(p.hip[1],-515,-252)
    const turn=s.heavy?p.lean*.41+p.drag*.31+.015*sin(p.clock*2.47)+.37*gather:p.lean*.79
    c.save();c.translate(nx,ny);c.rotate(turn)
    // A clasp and the inner fold bridge the space behind the raised arm.
    // The original hand is excluded from the outer panel.
    if(s.heavy){
      const lining=path(c,'M-24 13Q-119 34 -136 167Q-202 415 -193 707Q-113 713 -89 623Q-56 467 -21 410Q14 265 -24 13Z',
        grad(c,-210,280,0,292,s.dim,s.ink,s.dim,s.mid),s.ink,1.5)
      brocade(c,s,lining,-218,-10,245,755,.34)
      path(c,'M-94 614Q-103 382 -41 152M-88 652Q-97 351 -41 162',null,s.dim+'b1',3)
    }
    cel(c,s.back,0,0)
    c.restore()
  }
  if(s.scalp){
    const [u,v]=s.nativeHair?s.faceAt:s.neck,[a,b]=s.hairpin
    const x=(a-u)*s.headSize,y=(b-v)*s.headSize
    cel(c,s.scalp,nx+x*cos(angle)-y*sin(angle),ny+x*sin(angle)+y*cos(angle),
      angle*.52+p.drag*.38+.019*sin(p.clock*2.07-.64),s.headSize)
  }
}
function appendage(c,s,p){
  if(!s.train)return
  const [dx,dy]=s.base||[0,0]
  c.save()
  if(s.seat)c.globalAlpha*=1-phase(p.cross,.49,.91)
  cel(c,s.train,p.hip[0]+dx,p.hip[1]+dy,(s.tilt||0)+p.drag*.16+.061*sin(2.41*p.clock-.87),s.trainSize||1)
  c.restore()
}
function torso(c,s,p){
  const [x,y]=p.hip,d=s.width
  const cloth=grad(c,-d,0,d,0,s.ink,s.dim,s.mid,s.lit,s.mid,s.dim)
  c.save();c.translate(x,y);c.rotate(p.lean)
  const base=path(c,'M-34 -295Q-65 -273 -83 -252L-80 -176L-'+d+' -99L-'+(d+14)+
    ' 19L'+(d+18)+' 15L'+d+' -91Q105 -196 81 -244L31 -291Z',cloth,s.dim,2)
  brocade(c,s,base,-94,-299,206,342,.65)
  path(c,'M-29 -337L26 -332L33 -272L0 -253L-31 -278Z',
    s.gloves?s.dim:skin(c,-29,-299,23,-299))
  cel(c,s.jacket,0,-296,s.seam,s.bodySize)
  c.restore()
}
function sash(c,s,p){
  const [x,y]=p.hip,d=s.width+5
  c.save();c.translate(x,y);c.rotate(p.lean*.72)
  const q=grad(c,-d,0,d,0,s.ink,s.dim,s.mid,s.dim,s.ink)
  path(c,'M-'+d+' -84Q0 -69 '+d+' -87L'+(d+4)+' -50Q0 -34 -'+(d+5)+' -47Z',q,s.gold,2)
  path(c,'M-'+d+' -76Q0 -62 '+d+' -80M-'+d+' -54Q0 -41 '+d+' -56',null,s.lit,2.3)
  cog(c,s,p,d*.4,-62)
  c.restore()
}
function cog(c,s,p,x,y){
  c.save();c.translate(x,y);c.rotate(-p.lean*.49+p.drape*.43+.031*sin(p.clock*3.2))
  path(c,'M-8 6Q-13 53 -8 92L8 99Q6 49 7 6Z',s.dim,s.gold,2)
  for(let i=0;i<4;i++)dot(c,0,14+i*17,3.6,4.4,i%2?s.pearl:s.gold)
  gem(c,s,0,86,9)
  for(let i=-2;i<=2;i++)path(c,'M0 96Q'+i+' 117 '+(i*3-6*p.drape)+' 148',null,i?s.mid:s.gold,3.3)
  c.restore()
  gem(c,s,x,y,13)
}
// Two coat panels turn from a *shared* stitched waist. The broad inner
// fold spans the opening so there is no seam of background during a lunge.
// A bent knee gathers cloth under the sash instead of scaling the painting.
function skirt(c,s,p){
  const [x,y]=p.hip
  const rear=p.tr[2],lead=p.lf[2]
  const seated=phase(p.cross,.3,.94)
  const compression=max(0,y+535)
  const split=unit((lead[0]-rear[0]-145)/303)
  const load=p.drape
  const fromX=x+sin(p.lean*.72)*68,fromY=y-67
  const endY=min(-41,s.short?y+(s.plate?258:172):y+(s.inseam||(s.slipper?387:431)))-58*seated
  const left=rear[0]+(x-rear[0])*.32-28-load*67,right=lead[0]+(x-lead[0])*.25+28
  const [kx,ky]=p.lf[1]
  const farKnee=unit((kx-right+24)/(s.gown?42:109))*(1-phase(seated,.87,1))
  c.save()
  c.beginPath();c.rect(x-920,-1610,1850,1602-93*seated);c.clip()
  const inner=path(c,'M'+(fromX-s.width)+' '+(fromY-8)+' Q'+(x-150)+' '+(y+108)+' '+left+' '+endY+
    ' Q'+x+' '+(endY+39)+' '+right+' '+endY+
    ' Q'+mix(lead[0]+53,kx+46,farKnee)+' '+(ky+102)+' '+mix(lead[0]+24,kx+36,farKnee)+' '+ky+
    ' Q'+mix(x+117,kx+24,farKnee)+' '+(ky-53)+' '+(fromX+s.width)+' '+(fromY-8)+'Z',
    grad(c,left,0,right,0,s.ink,s.dim,s.mid,s.dim,s.ink),s.ink,1.4)
  c.save();c.clip(inner)
  const rightEdge=max(right,kx+43)
  brocade(c,s,inner,left-76,fromY-21,rightEdge-left+194,640,.77)
  // Turn a second fold out over the bent knee before the embroidered face
  // of the robe. Its colour remains continuous as the leading leg rises.
  cel(c,s.front,fromX,fromY,-.58*farKnee-.14*split,s.drop*1.14)
  cel(c,s.front,fromX,fromY-compression*.99,p.drape*.036,s.drop*1.07)
  c.fillStyle=s.dim+'46';c.fillRect(left-92,fromY-17,850,689)
  const ridge=grad(c,rightEdge-79,0,rightEdge,0,s.mid+'00',s.pearl+'21',s.ink+'73')
  path(c,'M'+(fromX+s.width)+' '+fromY+' Q'+rightEdge+' '+(ky-64)+' '+rightEdge+' '+(ky+2)+
    ' L'+right+' '+endY+' Q'+(rightEdge-90)+' '+ky+' '+(fromX+s.width)+' '+fromY+'Z',ridge)
  c.restore()
  c.save()
  c.beginPath();c.rect(x-826,y-191,1610,-y+182-83*seated);c.clip()
  for(const front of [true,false]){
    const foot=front?lead:rear
    const lift=front?p.fLift:p.rLift
    const direction=front?-1:1
    const out=direction*(.024+split*.15)+load*(front?.066:.185)
    const roll=out+clamp((x-foot[0])*.00073,-.18,.18)+.023*sin(p.clock*2.46+(front?.58:-.93))
    const gathering=max(0,compression*.93+lift*.38-abs(roll)*54)+57*seated
    c.save();c.translate(fromX,fromY);c.rotate(roll)
    // Cover tucked fabric under the waistband, leaving the hem and braid intact.
    const lap=s.gown?89-37*split:42
    const side=front?1:-1,belt=(s.width+27)*side
    c.beginPath();c.moveTo(front?-25:22,-40);c.lineTo(belt,-40)
    c.bezierCurveTo(belt*1.29,104,side*319,288,side*491,495)
    c.lineTo(side*529,710);c.lineTo(front?-lap:lap*.66,710);c.closePath()
    c.clip()
    cel(c,s.front,0,-gathering,0,s.drop)
    c.restore()
  }
  c.restore();c.restore()
  if(seated>0)folded(c,s,p,seated)
  sash(c,s,p)
}

// Seat the rear knee, then lay the near shin across it. Each panel swings
// open around the hip. The two hems overlap at the ankles and bear on the
// cushion. The standing hem is tucked behind them, never cross-faded.
function folded(c,s,p,open){
  const [x,y]=p.hip
  const level=mix(132,-4,open)
  c.save();c.translate(x,y+level)
  c.globalAlpha*=phase(open,0,.17)
  const back=mix(69,215,open),front=mix(78,246,open)
  const cloth=(line,rot,edgeX)=>{
    const shape=path(c,line,grad(c,0,19,8,212,s.mid,s.lit,s.dim,s.ink),s.ink,2.5)
    c.save();c.clip(shape)
    brocade(c,s,shape,-back-20,-36,back+front+74,350,.74)
    if(!s.plainFold)cel(c,s.front,edgeX,-31,rot,s.drop*.94)
    c.fillStyle=grad(c,0,-11,0,234,s.pearl+'16',s.dim+'16',s.ink+'72')
    c.fillRect(-301,-42,642,329)
    c.restore()
  }
  if(s.seat)c.globalAlpha*=1-phase(open,.63,.93)
  cloth('M-23 39 Q-'+back+' -31 -'+(back+9)+' 73 Q-'+(back+7)+' 133 -'+(back-28)+
    ' 154 Q-109 208 101 213 Q139 179 97 154 Q9 112 -23 39Z',.89,-4)
  cloth('M-19 76 Q'+(front-21)+' -56 '+(front+13)+' 51 Q'+(front+32)+' 78 '+(front+1)+
    ' 132 Q'+(front+4)+' 147 '+(front-27)+' 181 Q109 231 36 236 Q-48 232 -134 218'+
    ' Q-154 204 -149 183 Q-166 164 -137 138 Q-29 114 -19 76Z',-.84,3)
  const crease='M'+(front+13)+' 67 Q'+(front-16)+' 146 64 173 Q-14 203 -141 195'
  path(c,crease,null,s.ink+'8d',5)
  c.translate(0,-4);path(c,crease,null,s.gold,2.5)
  c.translate(0,-8);path(c,crease,null,s.pearl+'ab',1.7)
  path(c,'M-'+(back-8)+' 70 Q-'+(back-31)+' 119 -104 130 M'+(front-46)+' 44Q128 92 33 101',null,s.dim+'c7',4)
  c.restore()
  if(s.seat){
    c.save();c.globalAlpha*=phase(open,.5,.93)
    cel(c,s.seat,x,y-14,0,s.seatSize||1)
    c.restore()
  }
}
// Attention is sampled after both actors and the optional first-person
// hand have been posed. The action pose and every contact remain immutable.
// The eye centres are already on the facing-right registration board. The
// painting's own reflection is baked in before the actor turns on stage.
export function eyeLine(a){
  if(!a?.p||!a.s?.eyes?.length)return a?.face
  const {p,s}=a,[cx,cy]=s.faceAt
  const first=s.eyes[0],last=s.eyes.at(-1)
  const x=((first[0]+last[0])*.5-cx)*s.headSize
  const y=((first[1]+last[1])*.5-cy)*s.headSize
  const turn=p.lean+p.head
  return a.project([p.neck[0]+x*cos(turn)-y*sin(turn),p.neck[1]+x*sin(turn)+y*cos(turn)])
}
function bearing(a,eye,point){
  if(!point||!eye)return 0
  const x=(point.x-eye.x)*a.sign/a.h,y=(point.y-eye.y)/a.h
  // A passing blade leaves the field of view. No turn through the back
  // of the head and no flip when a point passes straight under the chin.
  return phase(x,-.22,.137)*atan2(y,hypot(.316,max(0,x)))
}
const midpoint=(a,b,t=.5)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})
const driftTo=(direction,limit)=>limit*Math.tanh(direction*1.13)
const leaf=(u,a,b)=>sin(PI*phase(u,a,b))
const emptyQty=n=>Number.isFinite(n)&&n<=0
const emptyItem=x=>x&&(emptyQty(x.qty)||emptyQty(x.gained_qty))
const received=b=>b.confirmed===true&&!b.failed&&!b.pending&&!b.rejected&&!emptyQty(b.quantity)
const award=b=>received(b)&&b.prizes?.some(x=>x&&!emptyItem(x))

// Pitch is the head's additional world-space angle. Lean and lift belong
// to the shoulders, so a shrug cannot pull a settled gaze off the subject.
function quietAttention(f,a,look,aim){
  const {beat:b,u,h}=f,p=a.p
  if(b.family==='train'&&p.action==='pages'&&(b.studyForm==='book'||b.mode==='forget')){
    const close=b.mode==='forget'
    const turn=t=>close?0:leaf(t,.299,.496)+.81*leaf(t,.541,.723)
    const base=midpoint(a.hand,a.other,.46)
    const page={x:base.x+a.sign*.012*h,y:base.y-.031*h}
    const see=env(u,.064,.221,close?.57:.743,close?.752:.912)
    const bow=env(u,.102,.269,close?.609:.758,close?.81:.967)
    const lift=turn(u),follow=turn(u-.024)
    look.cue='page'
    look.pitch=bow*driftTo(aim(page),.133)-.033*follow
    look.lid=.38*see-.139*lift
    look.lean=.012*env(u,.189,.329,.681,.899)*bow
    look.near=3.8*turn(u+.029)-1.9*bow
    look.far=-2.6*turn(u-.025)
    look.attend=.9*lift
    look.tension=.14*see
  }else if(b.family==='forge'&&p.action==='brew'){
    // Follow the same rim and the same receiving palm as the furnace.
    // A failed or unconfirmed batch never attracts a glance at a prize.
    const got=!!award(b),take=got?env(u,.763,.835,.897,.981):0
    const heat=env(u,.198,.337,.725,.829)
    const bowl={x:f.home.x+.473*h*a.sign,y:f.home.y-.325*h}
    const middle=unit((u-.731)/.124)
    const hand=middle>=1?{...a.hand}:a.project([230,-650])
    hand.y-=.025*h
    const bead=midpoint(bowl,hand,middle)
    bead.y-=4*.137*h*middle*(1-middle)
    const arc=got?leaf(u,.731,.855):0
    const follow=got?leaf(u,.739,.896):0
    const empty=got?0:env(u,.804,.891,.936,1)
    const carry=got?env(u,.831,.869,.912,.982):0
    look.cue=got?'catch':'furnace'
    look.pitch=.029*heat+take*driftTo(aim(bead),.057)-.079*follow+.014*carry-.088*empty
    look.lean=.012*env(u,.242,.346,.443,.567)-.014*follow+.009*carry
    look.near=4.6*arc-4.4*carry
    look.far=4*env(u,.484,.572,.654,.717)-2.1*take
    look.lid=.188*heat+.227*take-.183*arc
    look.attend=got?env(u,.688,.741,.899,.942):0
    look.tension=.279*heat-.098*carry
  }else if((b.family==='gift'||b.family==='trade')&&f.target&&!['ground','heal','offer','cancel'].includes(b.mode)){
    // A giver checks the receiver before letting go. The recipient
    // starts slightly later and follows the parcel a little longer.
    const x=f.actor,z=f.target
    const incoming=b.tradeRecipient==='actor'||['receive','withdraw','npc_buy'].includes(b.mode)
    const giver=a===(incoming?z:x)
    const close=x.hidden||z.hidden
    const accepted=received(b)&&b.tradeRecipient!==''&&!emptyItem(b.item)
    const transfer=accepted?phase(u,close?.379:.469,close?.704:.596):0
    const from={x:x.hand.x,y:x.hand.y-.384*h*(x.hidden?.289:.157)}
    const to={x:z.hand.x,y:z.hand.y-.384*h*(z.hidden?.289:.157)}
    const parcel=midpoint(from,to,incoming?1-transfer:transfer)
    parcel.y-=h*(close?.38*transfer*(1-transfer):0)
    const lower=giver?env(u,.131,.294,.438,.68):env(u,.205,.403,.683,.904)
    const sight=giver?env(u,.083,.215,.413,.563):env(u,.133,.305,.608,.82)
    const take=accepted?env(u,.447,.577,.614,.772):0
    look.cue=giver?'give':'receive'
    look.pitch=lower*driftTo(aim(parcel),giver?.122:.115)+take*(giver?-.027:.014)
    look.lean=.012*lower*(giver?1:.53)
    look.near=take*(giver?-4.3:3.8)
    look.far=take*(giver?1.2:-2.2)
    look.lid=.297*sight
    look.attend=.87*take
    look.tension=.123*lower-.11*take
  }else if(b.family==='train'&&p.action==='circulate'||b.family==='forge'&&p.action==='separate'){
    // One palm carries the motion, the other receives it. The visible eye
    // goes first. Follow only a small fraction of the vertical separation.
    const mode=p.action==='circulate'
    const guide=mode?phase(u,.361,.621):env(u,.243,.425,.514,.705)
    const pivot=midpoint(a.hand,a.other,mode?.23+.37*guide:.44-.24*guide)
    const active=env(u,.12,.288,.754,.919)
    look.cue='change'
    const sight=aim(pivot)
    look.pitch=active*(driftTo(sight,.087)-.037*guide-.18*(p.lean+p.head))
    look.lid=active*(.081+.214*max(0,Math.tanh(1.38*sight)))
    look.attend=.67*active
    look.lean=.009*active*(1-2*guide)
    look.near=active*(3.2-6*guide)
    look.far=-look.near
    look.tension=.18*active
  }
}

function battleAttention(f,a,look,aim){
  const {u,beat:b,actor:x,target:z}=f,p=a.p,front=f.guards?.[0]||z
  const actor=a===x,other=actor?front:x
  if(!other||b.aim||b.pending||b.timeout||['watch','rest','settle','fall','yield'].includes(p.action))return
  const face=aim(eyeLine(other))
  const pain=p.action==='recoil'&&b.hit?.18*p.pain:0
  const side=p.lean+p.head+pain
  const toward=env(u,.081,.246,.716,.934)
  if(['escape','move'].includes(b.mode)){
    // Keep looking at the other person through the step. Counterturn
    // against the leaning chest rather than nodding on every footfall.
    look.cue='withdraw'
    look.pitch=clamp(driftTo(face,.137)-side*.56,-.093,.093)*toward
    look.lid=.138*toward
    look.near=(actor?3.6:1.9)*env(u,.103,.277,.494,.745)
    look.tension=.318*toward
    look.attend=.71*toward
    return
  }
  const ranged=b.range==='far'||b.grip?.key==='bow'||b.weapon?.key==='bow'||['siphon','seize'].includes(b.mode)
  const striking=x.p?.action==='sword'||x.p?.action==='spear'||x.cameraBlade
  const exchange=striking||ranged||b.actorBeast
  if(!exchange)return
  if(actor){
    const prepare=env(u,.07,.203,.307,.464)
    const point=aim(front.wild?front.face:front.chest||front.face)
    const recover=env(u,.564,.718,.813,.966)
    look.cue='aim'
    look.pitch=(driftTo(point,.122)-side*.36)*toward+.017*prepare-.022*recover
    look.lean=ranged?0:-.012*env(u,.151,.26,.312,.42)
    look.near=3.1*prepare
    look.far=-2.7*prepare
    look.attend=env(u,.174,.326,.577,.702)
    look.lid=.204*prepare+.131*env(u,.391,.475,.528,.713)
    look.tension=.386*prepare+.365*env(u,.329,.46,.56,.796)
    return
  }
  const contact=a===front,impact=contact&&b.hit
  const hurt=p.action==='recoil'&&b.hit
  const block=impact&&(b.blocked||a.role==='defender')
  const close=contact&&!ranged&&striking&&x.tip&&!b.actorBeast
  const chase=close?env(u,.292,.427,hurt?.432:block?.521:.611,hurt?.526:block?.712:.815):0
  let eye=face,trace=face
  if(chase){
    // Short, causal taps in elapsed time, not a persistent spring. The
    // near hand may have been solved by the first-person camera this frame.
    const seconds=clamp((f.duration||b.duration||1450)/1000,.72,3.2)
    const past=dt=>aim(f.sample?.(max(0,u-dt/seconds))?.tip||x.tip)
    eye=aim(x.tip)
    trace=eye*.14+past(.048)*.51+past(.105)*.35
  }
  const base=clamp(driftTo(face,.104)-side*.26,-.047,.047)
  const observe=mix(base,driftTo(trace,.148),chase)
  const curl=env(u,.314,.446,.495,.684)
  const guard=block?env(u,.482,.534,.564,.705):0
  const delayed=b.defenders?.length?.041:0
  const t=unit((u-delayed)/(1-delayed))
  const jolt=hurt?env(t,.505,.561,.592,.683):0
  // Absorb the blow with the shoulder, then the neck. Replace only the
  // pain offset of the authored head, never the held contact or spine.
  const recoil=hurt?env(t,.504,.588,.645,.812):0
  const regain=hurt?env(t,.598,.703,.752,.879):0
  look.cue=hurt?'hit':block?'guard':close?'point':'watch'
  look.pitch=observe*toward+pain-.156*recoil+.036*regain+.028*guard
  look.lean=-.01*curl-.01*guard-.008*jolt
  look.near=4.6*curl+3.2*guard+3.3*jolt-3.1*regain
  look.far=2.1*curl-3.6*jolt
  look.lid=.128*curl+.207*max(0,eye)*chase+.17*guard+.29*regain
  look.attend=env(u,.24,.362,.689,.811)
  look.squeeze=guard*.268
  look.tension=.295*curl+.54*jolt+.221*regain
  if(hurt)look.blink=env(t,.507,.545,.575,.649)
}
export function attentionFor(f,a,offense=true){
  const b=f?.beat,p=a?.p
  if(!p||!a.s||!b||a.hidden||a.role==='reserve'||f.notice||f.calm||b.rejected||b.pending||b.timeout||
     b.family==='letter'||b.family==='move'||p.cross||p.action==='drink'||p.action==='fall')return
  if(a!==f.actor&&a!==f.target&&!f.guards?.includes(a))return
  if(b.family==='battle'&&!offense&&b.mode!=='escape'&&b.mode!=='move')return
  const eye=eyeLine(a),aim=point=>bearing(a,eye,point)
  const look={pitch:0,lean:0,near:0,far:0,lid:0,tension:0,squeeze:0,attend:0}
  if(b.family==='battle')battleAttention(f,a,look,aim)
  else quietAttention(f,a,look,aim)
  if(!look.cue)return
  const blend=env(f.u,.02,.113,.89,.987)*(1-(p.resting||0))
  for(const k of ['pitch','lean','near','far','tension','attend','squeeze'])look[k]*=blend
  look.pitch=clamp(look.pitch,-.142,.142)
  look.lid=clamp(look.lid*blend,0,.43)
  return look
}
export function directAttention(f,offense=true){
  for(const a of f.cast||[])if(a.p)a.attention=attentionFor(f,a,offense)
}

// Repose only the drawing copy. The face, shoulder yoke and hair stay
// rigid. A shoulder that is already extended yields no extra reach.
export function attentionPose(p,look){
  if(!look)return p
  const angle=p.lean+look.lean,[x,y]=p.hip
  const shoulders=[x+259*sin(angle),y-259*cos(angle)]
  const neck=[x+296*sin(angle),y-296*cos(angle)]
  const lift=(arm,dy,len,palm)=>{
    const [root,elbow,wrist]=arm
    const bend=abs(delta(slope(elbow,wrist),slope(wrist,palm)))
    const r=hypot(root[0]-wrist[0],root[1]-wrist[1])
    const slack=min(len+155-r,r-(len-155))
    const k=phase(slack,.2,19)*phase(.69-bend,0,.123)
    if(!k)return arm
    const dx=shoulders[0]-p.shoulders[0]
    const rise=shoulders[1]-p.shoulders[1]-dy
    const distance=hypot(dx,rise)
    if(distance<1e-6)return arm
    const f=min(k,.72*slack/distance)
    const origin=[root[0]+f*dx,root[1]+f*rise]
    return chain(origin,wrist,len,155,1)
  }
  return {...p,attention:look,lean:angle,head:p.head+look.pitch-look.lean,shoulders,neck,
    near:lift(p.near,look.near,177,p.grasp),far:lift(p.far,look.far,174,p.other)}
}

// A narrow upper lid shades the existing iris, never a second painted
// pupil. The contour disappears smoothly below the useful display size.
function glance(c,s,p,h,k,blink){
  const look=p.attention
  if(!look||!s.eyes||blink>=1)return
  const pressure=unit(look.lid+look.squeeze)
  if(!pressure)return
  for(const [ex,ey,r,tilt] of s.eyes){
    const detail=phase(r*2*k*h/1000,1.85,5.4)
    if(!detail)continue
    c.save();c.translate(ex,ey);c.rotate(tilt)
    c.globalAlpha*=detail*(1-blink)*phase(pressure,0,.19)
    const hue=s.mouth?['#c27980','#fed1ca']:s.gown?['#9e574a','#f6c3ab']:['#78423b','#d9a188']
    const y=(-1.05+1.72*pressure)*r
    const edge='M-'+r+' 0Q0 '+y+' '+r+' 0'
    path(c,edge+'Q0 -'+1.12*r+' -'+r+' 0Z',grad(c,0,-r*.67,0,0,...hue))
    path(c,edge,null,s.mouth?'#502542':'#402529',r*(.142+.087*unit(look.tension)))
    c.restore()
  }
}

function face(c,s,p,h){
  const [x,y]=p.neck,a=p.lean+p.head
  const k=s.headSize
  const still=s.resting?phase(p.cross,.26,.53):0
  if(still<1){
    c.save();c.globalAlpha*=1-phase(still,.63,1)
    cel(c,s.mask,x,y,a,k)
    c.restore()
  }
  if(still){
    c.save();c.globalAlpha*=still
    cel(c,s.resting,x,y,a,s.trance[2])
    c.restore()
    if(still===1)return
  }
  if(!s.eyes&&!s.mouth)return
  const look=p.attention
  const natural=env((p.clock+1.046+(s.neck[0]%29)*.071)%3.71,1.912,1.974,2.006,2.089)
  const blink=max(look?.blink??p.pain,p.cross,natural*(1-(look?.attend||0)))
  const focus=unit(max(p.pain,p.cross,p.combat?.94-.22*(look?.attend||0)+.18*(look?.tension||0):
    p.action==='drink'?p.stance:p.stance*.36+.26*(look?.tension||0)))
  if(!blink&&!focus&&!look)return
  c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);c.translate(-s.faceAt[0],-s.faceAt[1])
  c.globalAlpha*=1-still
  if(s.mouth&&focus){
    const [x,y,r,v,t]=s.mouth
    c.save();c.translate(x,y);c.rotate(t)
    c.globalAlpha*=focus
    const soft=c.createRadialGradient(0,0,0,0,0,r*1.43)
    soft.addColorStop(0,'#ffd5ce');soft.addColorStop(.71,'#ffd5ce');soft.addColorStop(1,'#ffd5ce00')
    dot(c,0,0,r*1.48,v*1.48,soft)
    path(c,'M-'+(r*.65)+' -1Q0 1 '+(r*.57)+' -2',null,'#ab4755',1.74)
    path(c,'M-2 1L3 1',null,'#fff2e7',1.05)
    c.restore()
  }
  glance(c,s,p,h,k,blink)
  if(blink&&s.eyes)for(const [ex,ey,r,tilt] of s.eyes){
    c.save();c.translate(ex,ey);c.rotate(tilt)
    c.globalAlpha*=blink
    const hue=s.mouth?['#ea9ea2','#ffcec4','#ffe6db']:s.gown?['#bb7165','#efbca6','#ffe2c8']:['#804e3e','#dfad93','#eec1aa']
    path(c,'M-'+r+' 0Q0 -'+(1.06*r)+' '+r+' 0Q0 '+(1.19*r)+' -'+r+' 0',
      grad(c,0,-r,0,r,...hue))
    path(c,'M-'+r+' 0Q0 '+(.75*r)+' '+r+' -1',null,s.mouth?'#582f49':'#4d2d28',max(1.2,.19*r))
    c.restore()
  }
  c.restore()
}

// The upper sleeve is taken from this portrait. The inside fold is a
// separate hanging panel. Its upper seam tracks shoulder and elbow while
// the weighted corner trails the wrist, even when the forearm points up.
function robe(c,s,p,front){
  const [shoulder,elbow,wrist]=front?p.near:p.far
  const [x,y]=shoulder,[u,v]=elbow
  const t=slope(shoulder,elbow),a=slope(elbow,wrist)
  const turn=t-s.rest
  const lag=front?p.nearDrag:p.farDrag
  c.save()
  if(!front)c.globalAlpha*=.98
  if(!s.short){
    const [wx,wy]=point(wrist,a,-26)
    const drop=(s.gown?136:s.heavy?157:106)+max(0,v-wy)*.34
    const drift=p.drape*56+lag*48+7*sin(p.clock*2.64-(front?.44:.8))
    const dx=u-32-drift,dy=min(-21,v+drop+17*lag)
    const cornerX=wx-30-drift*.73,cornerY=min(-19,wy+drop*.68)
    const shape='M'+(x-25)+' '+y+'Q'+(u-23)+' '+(v-42)+' '+wx+' '+(wy-21)+
      ' Q'+(wx-9)+' '+(wy+46)+' '+cornerX+' '+cornerY+
      ' Q'+(u+30-drift)+' '+(dy-19)+' '+dx+' '+dy+
      ' Q'+(u-69-drift*.77)+' '+(v+53)+' '+(x-25)+' '+y+'Z'
    const under=path(c,shape,grad(c,x,y,dx,dy,s.ink,s.mid,s.lit,s.dim),s.ink,1.8)
    brocade(c,s,under,min(x,u,wx)-159,min(y,v,wy)-72,522,556,.56)
    path(c,'M'+(wx-6)+' '+wy+' Q'+(wx-16)+' '+(wy+42)+' '+(cornerX-3)+' '+(cornerY-8)+
      ' Q'+(u+25-drift)+' '+(dy-27)+' '+dx+' '+(dy-8),null,s.gold,2.3)
    path(c,'M'+(u-15)+' '+v+'Q'+(u+9-drift)+' '+(v+77)+' '+dx+' '+(dy-11),null,s.dim+'96',4)
  }
  if(s.flounce)cel(c,s.flounce,u,v,.16*lag+.24*p.drape,s.drape[3]||.78)
  c.save();c.translate(x,y);c.rotate(t-PI*.5)
  const upper=path(c,'M-35 2Q-34 -35 0 -36Q44 -32 37 9L31 178Q0 223 -32 172Z',
    grad(c,-36,0,38,0,s.dim,s.mid,s.lit,s.dim),s.dim,1.8)
  brocade(c,s,upper,-38,-38,78,266,.65)
  c.restore()
  cel(c,s.upperArm,x,y,turn,s.upperSize)
  if(s.shoulder)cel(c,s.shoulder,x,y,sin(t-s.rest)*.67,.95)
  c.save();c.translate(u,v);c.rotate(a-PI*.5)
  const w=s.short?29:s.gown?38:41
  const arm=path(c,'M-32 2Q-34 -33 0 -36Q40 -32 34 10Q'+(w+17)+' 75 '+w+' 114L22 151L-19 152L-'+w+' 121Z',
    grad(c,-w,0,w,0,s.ink,s.mid,s.lit,s.mid,s.dim),s.dim,2)
  brocade(c,s,arm,-w-8,-39,2*w+17,204,s.short?.74:.86)
  path(c,'M-'+(w-4)+' 114Q0 129 '+(w-3)+' 109M-'+(w-6)+' 108Q0 123 '+(w-4)+' 103',null,s.gold,2)
  if(s.plate){
    path(c,'M-25 3L0 19L26 -1L20 114L-21 109Z',grad(c,-26,0,28,0,s.ink,s.lit,s.dim,s.ink),s.gold,2.1)
    path(c,'M-20 67L0 45L21 67M-18 75L0 53L20 75',null,s.gold,2.1)
  }
  const cuff=grad(c,-32,0,34,0,s.ink,s.dim,s.lit,s.mid,s.dim)
  path(c,'M-31 116Q0 128 31 113L23 146Q0 156 -21 149Z',cuff,s.gold,2)
  path(c,'M-23 139Q0 149 25 136',null,s.gold,2)
  gem(c,s,2,132,6)
  c.restore();c.restore()
}
function fingers(c,s,p,front,closed){
  const [,,wrist]=front?p.near:p.far
  const grasp=front?p.grasp:p.other
  const a=slope(wrist,grasp)
  c.save();c.translate(...grasp);c.rotate(a)
  const shade=s.plate||s.gloves
  const color=shade?grad(c,-18,-16,6,16,s.mid,s.dim,s.ink):skin(c,0,-18,0,17)
  const border=shade?s.ink:'#9e5f55'
  path(c,'M-26 -13Q-16 -11 -5 -16Q9 -20 15 -10L18 10Q12 19 -4 16L-26 13Z',color,border,1.7)
  if(closed){
    const loose=front?0:p.loose||0
    c.rotate(.35*sin(p.angle-a)*(1-loose))
    for(let i=0;i<4;i++){
      const uncurl=loose?phase(loose,i*.074,.77+i*.074):0
      c.save();c.translate(mix(-12+i*8,10,uncurl),mix(-5+.96*i,10-6.5*i,uncurl))
      c.rotate(-.13-uncurl*(1.27+i*.079))
      dot(c,1,6+uncurl*4,5.4-uncurl*1.55,14-i*.91,color,border,1.1)
      c.restore()
    }
    if(loose){c.translate(-11,-9);c.rotate(-.53*loose);c.translate(11,9)}
    path(c,'M-18 -6Q-17 -22 -3 -20L9 -15Q12 -9 7 -7L-3 -11L-11 -4',color,border,1.3)
  }else{
    const soft=p.relax||0
    const pinch=p.action==='drink'?p.stance:p.action==='gather'?env(p.u,.385,.462,.67,.848):p.cross
    for(let i=0;i<4;i++){
      c.save();c.translate(8,10-6.65*i);c.rotate(.15-i*.075+i*.047*soft-pinch*.08)
      const len=[16,21,25,23][i]*(1-soft*.21-pinch*.17)
      const bend=soft*(10-i*1.7)+pinch*(i<2?3:i===3?16:9)
      path(c,'M-1 -4Q'+(len*.72)+' -4 '+len+' '+(bend-4)+' Q'+(len+4)+' '+bend+' '+len+' '+(bend+3)+
        ' Q'+(len*.66)+' 3 -2 4',color,border,1)
      c.restore()
    }
    path(c,'M-11 9Q-7 16 6 23Q'+(18+pinch*7)+' '+(25-pinch*10)+' '+(12+pinch*5)+' '+(19-pinch*9)+
      'L0 7',color,border,1.4)
  }
  c.restore()
}
// Arrowhead at the origin. The combat pass takes over on release.
export function drawArrow(c,length){
  if(!(length>0))return
  c.save();c.scale(length/395,length/395)
  path(c,'M-390 -3L-27 -3V3H-390Z','#c69b63','#482c28',1.4)
  path(c,'M-379 -2L-396 -15L-365 -15L-330 -3M-379 2L-396 15L-365 15L-330 3',
    '#b4d9f2','#4a6289',1.7)
  path(c,'M0 0L-45 -14L-37 0L-45 14Z','#bedfea','#38536b',2)
  path(c,'M0 0L-45 -14L-37 0Z','#fffde6')
  path(c,'M-47 -4V4M-54 -4V4M-334 -4V4M-340 -4V4',null,'#ffe0a4',3)
  c.restore()
}
export function drawBow(c,p){
  c.save();c.translate(...p.grasp);c.rotate(p.angle)
  c.save();c.scale(-1.12,1.12);c.rotate(-PI*.25)
  // Isolate the limbs of the bow from the stock arrow and undrawn string.
  c.translate(-740,-1060)
  c.clip(new Path2D('M625 1198Q649 1149 639 1118L650 1078L686 1052L675 970L788 935L931 935L932 967L881 993L807 989L777 1042L731 1093L706 1118L709 1166L681 1211L659 1241L628 1245Z'))
  c.translate(740,1060)
  const m=p.mount
  drawItem(c,{key:m.key},m.dx,m.dy,m.w,m.h)
  c.restore()
  path(c,'M-54 -213L-'+p.draw+' 0L-60 207',null,'#f6deb5',2.6)
  if(p.nocked){
    c.translate(p.arrow-p.draw,0)
    drawArrow(c,p.arrow)
  }
  c.restore()
}
function tool(c,p,s,kind){
  if(kind==='bow'){
    c.save()
    if(p.resting)c.globalAlpha*=phase(1-p.resting,.071,.489)
    drawBow(c,p)
    c.restore()
    return
  }
  c.save()
  if(p.drawn!=null)c.globalAlpha*=p.drawn
  c.translate(...p.grasp);c.rotate(p.angle)
  if(drawMounted(c,p.mount,p.reach)){c.restore();return}
  if(kind==='blade'){
    const sword=asset('things0')
    if(sword){
      c.save();c.rotate(.7854);c.scale(1.28,1.28);c.drawImage(sword,-81,-252,330,330);c.restore()
    }else{
      path(c,'M-68 -8L20 -9L24 -34L33 -34L40 -14L382 -10L427 0L382 10L40 14L33 34L24 34L20 8L-68 8Z',
        grad(c,0,-18,0,17,'#467174','#c9ffec','#fcfbe4','#73d7e8','#427578'),s.gold,2)
    }
  }else if(kind==='hammer'){
    c.rotate(-.65)
    path(c,'M-55 -8L208 -12L208 12L-55 7Z','#95593a',s.ink,2)
    path(c,'M173 -129L256 -129L256 151L173 151Z',grad(c,170,0,262,0,'#525463','#cdb997','#755133'),s.ink,3)
  }else if(kind==='brush'){
    path(c,'M-141 -6L112 -6L126 0L112 6L-141 6Z',grad(c,0,-6,0,6,s.ink,s.gold,s.ink),s.ink,1.5)
    path(c,'M-132 -8Q-160 -19 -190 0Q-159 -2 -132 8Z',grad(c,-132,0,-190,0,s.pearl,s.ink,'#0e1423'))
  }
  c.restore()
}
function prop(p,b,role){
  if(role==='recipient'&&b.replyWeapon)return b.replyGrip?.key==='bow'?'bow':'blade'
  if(role!=='actor')return ''
  if(p.action==='hammer')return 'hammer'
  if(p.action==='engrave')return 'brush'
  if(b.family==='battle'&&!b.actorBeast&&!['use','tame','siphon','seize','sacrifice','death','end','open','round'].includes(b.mode)&&
     (b.weapon||b.blade||p.action==='sword'||p.action==='spear'))return b.grip?.key==='bow'?'bow':'blade'
  return ''
}
const palm=18
function palmEnd(arm){
  return point(arm[2],slope(arm[1],arm[2]),palm)
}
// Include the palm in the last link. Reconstruct the actual wrist after the
// solve, keeping the two bone lengths fixed even at the limit of reach.
function reachTo(p,front,target,weight=1,tilt){
  if(!(weight>0))return
  const which=front?'near':'far',end=front?'grasp':'other'
  const root=p[which][0],length=front?177:174
  const goal=along(p[end],target,weight)
  if(tilt!=null){
    const rest=slope(p[which][2],p[end])
    const a=rest+delta(rest,tilt)*weight
    const wrist=point(goal,a,-palm)
    const arm=chain(root,wrist,length,155,1)
    const bend=delta(slope(arm[1],arm[2]),a)
    const limit=.69
    if(abs(bend)<=limit){
      p[which]=arm
      p[end]=point(arm[2],a,palm)
    }else{
      // The palm is a short third link. At the wrist limit combine it
      // with the forearm, solve once, then recover the two rigid links.
      const turn=clamp(bend,-limit,limit)
      const dx=155+palm*cos(turn),dy=palm*sin(turn)
      const [base,elbow,tip]=chain(root,goal,length,hypot(dx,dy),1)
      const axis=slope(elbow,tip)-atan2(dy,dx)
      p[which]=[base,elbow,point(elbow,axis,155)]
      p[end]=tip
    }
  }else{
    const [base,elbow,tip]=chain(root,goal,length,155+palm,1)
    p[which]=[base,elbow,along(elbow,tip,155/(155+palm))]
    p[end]=tip
  }
}
function nock(p,u,role,tip){
  const draw=role==='actor'?env(u,.023,.331,.37,.449):0
  const arm=role==='actor'?env(u,.021,.328,.462,.712):0
  const [x,y]=p.shoulders
  const miss=role==='actor'&&!p.beat.hit&&!p.beat.pending
  reachTo(p,true,[x+193+arm*99,y+131-arm*154])
  const pitch=tip&&role==='actor'?max(-.844,atan2(tip[1]-p.grasp[1]-(miss?443:68),max(124,tip[0]-p.grasp[0]))):miss?-.281:-.08
  p.angle=.48+(pitch-.48)*arm+.09*env(u,.378,.405,.449,.55)
  p.draw=68+draw*137
  p.arrow=387
  p.nocked=role==='actor'&&u<.37
  if(role==='actor'){
    // Turn the draw shoulder towards the string. Keep the fingers on the
    // nock until release, then settle the elbow clear of the shoulder.
    const set=env(u,.059,.293,.491,.723)
    const release=phase(u,.37,.512)
    const grip=point(p.grasp,p.angle,-68-137*phase(u,.023,.331))
    const wish=along(grip,[x+87,y+44],release)
    const shoulder=p.far[0]
    shoulder[0]-=63*set
    shoulder[1]-=36*set
    reachTo(p,false,wish,1-phase(u,.513,.736))
    p.loose=phase(u,.37,.426)
    p.twoHands=true
  }
}

// Wind up beside the cheek and keep the grip travelling on an arc. A
// straight interpolation from overhead to the anvil would pass through
// the shoulder, snapping the elbow backwards at the fastest point.
function windup(p,u){
  const lift=phase(u,.015,.296)
  const down=phase(u,.336,.478)
  const again=phase(u,.504,.63)
  const finish=phase(u,.645,.756)
  const home=phase(u,.834,.984)
  const key=(a,b,c,d)=>mix(mix(mix(mix(mix(a,b,lift),c,down),d,again),c,finish),a,home)
  const turn=key(1.15,-.927,.567,-.617)
  const span=key(276,242,261,207)
  const a=point(p.near[0],turn,span)
  reachTo(p,true,a,env(u,.003,.099,.91,.998))
  const brace=env(u,.04,.229,.789,.946)
  const recoil=env(u,.392,.477,.519,.6)+env(u,.694,.756,.791,.88)
  const [x,y]=p.shoulders
  reachTo(p,false,[x+142-recoil*37,y+172+recoil*59],brace,.68)
  p.angle=key(p.mount?.key==='pickaxe'?-.495:-.827,-2.012,.022,-1.579)
}
// Plan the extra push from the gap remaining at impact. The ordinary
// step already closes most of that gap. Never add it a second time.
function brace(p,b,tip,length,u){
  const press=env(u,.343,.496,.531,.713)
  if(!press)return
  const {travel,role,clock}=p
  const remaining=(travel-battleStep(b,u,role,travel).dx)*1000
  const at=clock+(.5-u)*(b.duration||1450)/1000
  const [sx,sy]=pose(b,.5,role,at,travel).near[0]
  const dx=tip[0]-remaining-sx,dy=tip[1]-sy,r=hypot(dx,dy)
  const push=press*clamp(r-length-341,0,116)
  if(!push)return
  const tilt=.00138*push*dx/r,turn=p.lean+tilt
  // Share the reach between hip and spine. The shoulder moves by
  // exactly the requested distance, with the ankles still in place.
  const ds=sin(turn)-sin(p.lean),dc=cos(turn)-cos(p.lean)
  const x=p.hip[0]+push*dx/r-259*ds+45*dc
  const y=p.hip[1]+push*dy/r+259*dc+45*ds
  p.head-=.64*tilt
  plant(p,x,y,turn,p.lf[2][0],p.tr[2][0])
  p.grasp=palmEnd(p.near);p.other=palmEnd(p.far)
}
// The blade moves from the loaded wrist to the actual stop. A second
// ease on top of the authored swing would send a long point past a close
// target, back to contact, then through it again on the rebound.
function strike(p,b,tip,length,u){
  brace(p,b,tip,length,u)
  const [start,ax,ay,angle]=p.loaded
  const thrust=p.action==='spear',checked=b.blocked||b.defenders?.length
  const recovery=thrust?(checked?.686:.747):(checked?.648:.706)
  if(u<start||u>=recovery)return
  const base=p.near[0],[x,y]=base
  const dx=tip[0]-x,dy=tip[1]-y,r=max(1,hypot(dx,dy))
  const axis=atan2(dy,dx)
  // At short range bring the butt down past the shoulder. This keeps
  // both elbows bent and clear of the singularity at the shoulder joint.
  const room=phase(length+196-r,0,166)
  const cone=Math.acos(clamp((r*r+length*length-349*349)/(2*r*length),-1,1))
  const ray=axis+clamp(.029-.397*room,-cone,cone)
  const end=point(tip,ray,-length)
  let grip
  if(u<.498){
    const origin=palmEnd(chain(base,[x+ax,y+ay],177,155,1))
    const t=unit((u-start)/(.498-start)),drive=t*t*(2.2-1.2*t)
    p.angle=mix(angle,ray,drive)
    if(thrust){
      // Drive a spear tip along the line of the thrust. Solve the hand
      // behind it so the shaft never changes length as it levels.
      const edge=point(origin,angle,length)
      edge[0]=min(edge[0],tip[0]-63*phase(t,0,.481))
      grip=point(along(edge,tip,drive),p.angle,-length)
    }else{
      // A slash leads with the hand and finishes on the edge. Round the
      // forward extent of the arc as the blade crosses the target plane.
      const startAngle=slope(base,origin)
      const endAngle=axis+atan2(length*sin(axis-ray),r-length*cos(axis-ray))
      const lead=phase(t,0,.947)
      const radius=mix(hypot(origin[0]-x,origin[1]-y),min(349,hypot(end[0]-x,end[1]-y)),lead)
      grip=point(base,mix(startAngle,endAngle,lead),radius)
      const margin=24*sin(PI*phase(t,.664,1))
      const over=grip[0]+length*cos(p.angle)-tip[0]
      grip[0]-=.5*(over+hypot(over,margin))*phase(t,.752,.933)
    }
  }else{
    // Leave the hit pose intact through the stop. A checked weapon kicks
    // back first, while a clean cut follows through before the elbow folds.
    const fall=phase(u,.518,checked?.601:.657),release=phase(u,.518,recovery)
    const kick=sin(PI*release),turn=sin(PI*fall)
    grip=along(end,p.grasp,release)
    grip[0]-=(checked?62:(thrust?47:26)+61*room)*kick
    if(checked)grip[0]-=turn*max(0,sin(ray))*104
    grip[1]+=kick*(checked?29:14)
    p.angle=mix(ray,p.angle,fall)+(checked?-.28:thrust?0:.169)*turn
  }
  reachTo(p,true,grip)
}
// Pick a rigid working angle inside the cone that the arm can reach.
function mount(p,b,kind,u,tip){
  const key=p.mount?.key
  const pole=longArms.includes(key),maul=heavy.includes(key)
  const brush=kind==='brush',hammer=kind==='hammer'
  const pitch=key==='pickaxe'?.81:hammer?.65:0
  const length=pole?474:maul?404:hammer?key==='pickaxe'?260:263:brush?193:427
  const reverse=brush?PI:0
  p.reach=brush?-length:length
  if(hammer)windup(p,u)
  p.angle+=pitch
  const weight=!tip?0:hammer?env(u,.407,.476,.501,.568)+env(u,.704,.755,.85,.96):
    brush?env(u,.137,.256,.687,.822):0
  if(tip&&p.loaded)strike(p,b,tip,length,u)
  else if(weight){
    // Rebound from the surface, then gather the tool back towards the hip.
    const bounce=hammer?env(u,.489,.537,.554,.598)+env(u,.767,.824,.889,.974):0
    if(bounce)tip=[tip[0]-64*bounce,tip[1]-110*bounce]
    const [x,y]=p.near[0]
    const dx=tip[0]-x,dy=tip[1]-y,r=max(1,hypot(dx,dy))
    const axis=atan2(dy,dx)
    const cone=Math.acos(clamp((r*r+length*length-349*349)/(2*r*length),-1,1))
    const wanted=hammer?pitch-.28*bounce:1.36
    const ray=axis+clamp(delta(axis,wanted),-cone,cone)
    reachTo(p,true,point(tip,ray,-length),weight)
    p.angle+=delta(p.angle,ray-reverse)*weight
  }
  // An anchored fighter gathers the hilt at the belt before lifting it.
  // Work at the grip, before solving the other hand on a two-handed shaft.
  // Consecutive exchanges use their shared guard and never draw twice.
  if(kind==='blade'&&p.resting>0){
    const [x,y]=p.shoulders
    const k=p.resting
    const wide=pole||maul
    const sweep=sin(PI*k)
    reachTo(p,true,[x+(wide?119:93)+sweep*48,y+(wide?228:264)],k)
    if(!wide)reachTo(p,false,[x+102,y+191],k)
    const rest=pole?-1.29:maul?-.97:-1.24
    p.angle+=delta(p.angle,rest)*k+.154*sweep
    p.drawn=phase(1-k,.071,.489)
  }
  if(pole||maul){
    const [x,y]=p.grasp,[sx,sy]=p.far[0]
    const dx=x-sx,dy=y-sy
    const along=dx*cos(p.angle)+dy*sin(p.angle)
    const across=dx*sin(p.angle)-dy*cos(p.angle)
    const limit=sqrt(max(0,346**2-across*across))-along
    const spacing=min(limit,pole?135+66*p.load:58)
    if(spacing>=33){
      reachTo(p,false,point(p.grasp,p.angle,spacing))
      p.twoHands=true
    }
  }
}
function gestures(p,s,b,u,role){
  const act=p.action
  if(!p.combat&&act!=='step'){
    const k=(1-env(u,.017,.166,.843,.99))*(1-p.cross)
    const [x,y]=p.shoulders
    p.relax=k
    reachTo(p,true,[x+18,y+278],k,1.17)
    reachTo(p,false,[x+99,y+229],k,.89)
  }
  if(act==='drink'){
    const [u0,v0]=s.faceAt,[mx,my]=s.lip||[u0+36,v0-31]
    const angle=p.lean+p.head
    const dx=(mx-u0)*s.headSize,dy=(my-v0)*s.headSize
    const x=p.neck[0]+cos(angle)*dx-sin(angle)*dy
    const y=p.neck[1]+cos(angle)*dy+sin(angle)*dx
    reachTo(p,true,[x+14,y+18],env(u,.24,.46,.585,.759),-.91)
  }else if(act==='brew'){
    // Shift the weight before the second offering. Scoop the returning
    // bead into the palm in one arc while the far hand clears the catch.
    const feed=env(u,.27,.397,.437,.551)+env(u,.578,.691,.91,1)
    const receive=phase(u,.735,.855)
    const arc=sin(receive*PI)
    reachTo(p,true,[320-90*receive+23*arc,-520-130*receive-20*arc],feed,.19-.3*receive)
    const clear=env(u,.874,.94,.969,1)
    const rest=[p.other[0]-15*clear,p.other[1]-64*clear]
    reachTo(p,false,rest,p.pour,.17)
  }else if(act==='gather'){
    reachTo(p,true,[260,-195],env(u,.245,.461,.51,.676),.73)
  }else if(act==='pages'){
    const k=env(u,.147,.332,.72,.899)
    reachTo(p,true,[187+sin(u*PI*4)*21,-630],k,-.26)
    reachTo(p,false,[320,-607],k,-.07)
  }else if(b.family==='sect'&&['deposit','withdraw'].includes(b.mode)){
    reachTo(p,true,[340,-510],env(u,.19,.455,.579,.826),.2)
  }else if(['trade','gift'].includes(b.family)&&b.mode!=='heal'){
    const peer=role==='recipient'
    reachTo(p,true,[340,peer?-613:-641],peer?env(u,.237,.451,.683,.908):env(u,.156,.403,.63,.854),peer?-.13:.09)
  }else if(act==='bow'){
    const k=env(u,.072,.246,.704,.912)
    const [x,y]=p.shoulders
    reachTo(p,true,[x+143,y+51],k,-.39)
    reachTo(p,false,[x+151,y+50],k,-.79)
  }else if(act==='lotus'){
    const [x,y]=p.hip
    reachTo(p,true,[x+109,y-19],p.cross,.12)
    reachTo(p,false,[x+46,y-11],p.cross,-.05)
  }
}

// A small task starts from a planted stance. Place each foot in a
// separate window and carry the torso over that base of support.
function settle(p,b,u){
  if(p.combat||['lotus','step','rise','fall'].includes(p.action))return
  const low=p.action==='gather',mallet=p.action==='hammer',practice=p.action==='temper'
  const work=low||mallet||practice||p.action==='brew'
  const left=work?env(u,.145,.287,.739,.879):0
  const right=work?env(u,.032,.138,.882,.983):0
  const front=80+left*(low?72:practice?119:84)
  const rear=-83-right*(low?143:practice?98:61)
  p.fLift=sin(left*PI)*48
  p.rLift=sin(right*PI)*41
  const delivery=['trade','gift'].includes(b.family)
  const feed=p.action==='brew'?env(u,.27,.39,.44,.54)+env(u,.577,.675,.736,.808):0
  const writing=p.action==='engrave'
  const shift=delivery?env(u,.16,.402,.65,.86)*27:writing?env(u,.08,.245,.712,.858)*30:feed*49+left*11
  const [hx,hy]=p.hip
  const x=hx+shift
  const y=max(hy,-47-p.fLift-sqrt(501**2-(front-x-36)**2),-38-p.rLift-sqrt(503**2-(rear-x+36)**2))
  for(const v of [p.hip,p.neck,p.shoulders,...p.near,...p.far]){
    v[0]+=shift;v[1]+=y-hy
  }
  p.lf=chain([x+36,y+5],[front,-42-p.fLift],252,250,-1)
  p.tr=chain([x-36,y-4],[rear,-42-p.rLift],249,255,-1)
}
// The two short samples give drawing-order-independent follow-through.
// A replay can seek directly to any frame; no mutable spring state to reset.
export function clothMotion(s,p){
  const {beat:b,u,role,travel,resting,target}=p
  const duration=clamp((b.duration||1450)/1000,.72,3.2)
  const follow=target&&p.loaded&&travel
  const stride=t=>battleStep(b,t,role,travel).dx*1000
  const before=dt=>{
    const time=max(0,u-dt/duration)
    // Compare like with like. Raw keyframes omit the working stance,
    // grip and wrist limits and would tug even a stationary sleeve.
    const aim=follow?[target[0]+stride(u)-stride(time),target[1]]:target
    return articulate(s,b,time,role,p.clock-(u-time)*duration,travel,resting,aim)
  }
  const last=before(.065),old=before(.128)
  const dx=(p.neck[0]-old.neck[0])/341
  const drag=clamp(last.wind*.53+old.wind*.27+p.wind*.2+dx,-.5,1.03)
  const drape=clamp(last.wind*.65+p.wind*.22+old.wind*.13+dx*.42,-.44,.91)
  const lag=arm=>clamp((p[arm][2][0]-last[arm][2][0]+(p[arm][1][0]-old[arm][1][0])*.33)/275,-.91,.91)
  return {drag,drape,nearDrag:lag('near'),farDrag:lag('far')}
}

// Opening and closing frames return to the actual painted stance. Interpolate
// the pelvis and rebuild both legs at full length. The two feet open in
// separate windows, so one remains in contact as the weight transfers.
function stand(p,s,resting){
  const k=unit(resting)
  if(!k||p.cross||p.action==='fall')return
  const [cx,cy]=s.faceAt
  const [centre,wide]=s.stand||[s.waist[0]-300,63]
  const foot=centre+(s.offset||0)
  const anchor=cx-300+(s.offset||0)
  const lean=Math.asin(clamp((anchor-foot)/296,-.29,.29))
  const turn=mix(p.lean,lean,k)
  const x=mix(p.hip[0],foot,k)
  // The next working stride starts at the rear foot. Unfold the lead
  // foot first, then let the rear registration and that stride coincide.
  const left=phase(k,.64,.996),right=phase(k,.016,.634)
  const front=mix(p.lf[2][0],foot+wide,left)
  const rear=mix(p.tr[2][0],foot-wide,right)
  p.fLift=p.fLift*(1-left)+sin(left*PI)*min(26,abs(foot+wide-p.lf[2][0])*.36)
  p.rLift=p.rLift*(1-right)+sin(right*PI)*min(25,abs(foot-wide-p.tr[2][0])*.37)
  const aim=cy-1000+(s.headSize-1)*cy*.41+296*cos(lean)
  const height=mix(p.hip[1],aim,k)
  p.head=mix(p.head,-lean,k)
  plant(p,x,height,turn,front,rear)
}
function plant(p,x,height,turn,front,rear){
  const y=max(height,-47-p.fLift-sqrt(max(0,501**2-(front-x-36)**2)),
    -38-p.rLift-sqrt(max(0,503**2-(rear-x+36)**2)))
  p.hip=[x,y]
  p.lean=turn
  const sx=x+sin(turn)*259,sy=y-cos(turn)*259
  p.shoulders=[sx,sy]
  p.neck=[sx+sin(turn)*37,sy-cos(turn)*37]
  for(const [arm,side] of [[p.near,-45],[p.far,45]]){
    const dx=sx+side*cos(turn)-arm[0][0],dy=sy+side*sin(turn)-arm[0][1]
    for(const v of arm){v[0]+=dx;v[1]+=dy}
  }
  p.lf=chain([x+36,y+5],[front,-42-p.fLift],252,250,-1)
  p.tr=chain([x-36,y-4],[rear,-42-p.rLift],249,255,-1)
}
function articulate(s,b,u,role,t,travel,resting,target){
  const p=pose(b,u,role,t,travel)
  const kind=prop(p,b,role)
  Object.assign(p,{beat:b,role,u,travel,resting,target,kind})
  settle(p,b,u)
  stand(p,s,resting)
  p.mount=role==='recipient'?b.replyGrip:b.grip
  p.grasp=palmEnd(p.near);p.other=palmEnd(p.far)
  p.reach=0
  if(kind==='bow')nock(p,u,role,target)
  else if(kind)mount(p,b,kind,u,target)
  else gestures(p,s,b,u,role)
  return p
}
// All positions and contacts can be sampled without loading any artwork.
export function dancerFrame(s,x,y,h,sign,beat,u,role='actor',t=0,contact,travel=0,resting=0){
  if(!s||!(h>0))return null
  if(!s.toe)s={...s,...measurements(s)}
  const low=beat.family==='use'&&['array','refuel','trap'].includes(beat.mode)
  const b=low?{...beat,mode:'trap'}:beat
  const scale=h/1000
  const project=([l,r])=>({x:x+l*scale*sign,y:y+r*scale})
  const target=contact&&[(contact.x-x)*sign/scale,(contact.y-y)/scale]
  const p=articulate(s,b,u,role,t,travel,resting,target)
  raiseHeel(p,s.toe)
  const kind=p.kind
  const tip=project(point(p.grasp,p.angle,kind==='bow'?p.arrow-p.draw:p.reach))
  const face=project([p.neck[0]+11,p.neck[1]-58])
  const a={s,p,x,y,h,kind,sign,scale,hand:project(p.grasp),other:project(p.other),tip,face,
    chest:project(p.shoulders),foot:project(p.lf[2]),project}
  if(kind==='bow'){a.arrow=p.arrow*scale;a.bowAngle=p.angle}
  return a
}
export function dancerPosition(art,...args){
  return dancerFrame(suit(art),...args)
}
export function drawDancer(c,actor){
  const {s,p:base,kind,x,y,sign,scale}=actor
  Object.assign(base,clothMotion(s,base))
  const p=attentionPose(base,actor.attention)
  c.save();c.translate(x,y);c.scale(scale*sign,scale)
  c.lineCap='round';c.lineJoin='round';c.imageSmoothingQuality='medium'
  c.save()
  const floor=phase(p.cross,.27,.83)*61
  c.beginPath();c.rect(-1550,-1900,3100,1901-floor);c.clip()
  appendage(c,s,p)
  tresses(c,s,p)
  if(p.cross<.76)foot(c,s,p,false)
  robe(c,s,p,false)
  if(!p.twoHands)fingers(c,s,p,false,p.action==='temper'||p.action==='bow')
  if(p.cross<.76)foot(c,s,p,true)
  torso(c,s,p)
  skirt(c,s,p)
  face(c,s,p,actor.h)
  robe(c,s,p,true)
  c.restore()
  if(kind)tool(c,p,s,kind)
  if(p.twoHands)fingers(c,s,p,false,true)
  fingers(c,s,p,true,!!kind||p.action==='temper')
  c.restore()
}
