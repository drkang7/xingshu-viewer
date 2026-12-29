import {asset} from './core.js'
import {drawItem,itemInfo,warmItem} from './itemArt.js'
import {frames} from './itemArtFrames.js'
import {wardrobe} from './theatreWardrobe.js'
import {pose,mix,env,unit,chain,phase} from './theatrePoses.js'

// The face and collar retain the portrait's painted detail. A separate pair
// of two-link arms and legs carries the props and the weight of the body.
// Cloth is drawn along the current joints. No texture coordinate is animated.
const {sin,cos,PI,hypot,atan2}=Math
const suits=new Map()
const silks=new Map()
// Measured grip and effective tip in each illustration's own atlas. Several
// swords are painted point-down. Rotate the rigid prop about its actual hilt.
const equipment={
  iron_knife:[84,239,282,29],ice_sword:[378,252,610,11],fire_sword:[688,250,923,9],
  wood_sword:[1011,249,1231,5],earth_sword:[76,568,298,319],metal_sword:[553,376,329,610],
  thunder_sword:[882,365,638,612],blood_sword:[1195,364,956,614],saber:[255,684,11,916],
  ice_spear:[421,823,611,631],spear:[731,835,927,632],halberd:[1038,849,1233,660],
  warhammer:[113,1155,215,1019],axe:[408,1155,522,1019],bow:[750,1054,915,1001],
  hammer:[728,1171,782,1022],pickaxe:[1158,520,1078,375],
  rune_brush:[790,158,658,296],plume_brush:[478,468,338,617]
}
const propAtlas=new Map()
function propMount(thing,fallback=''){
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
    if(['spear','ice_spear','halberd','bow'].includes(b.grip?.key))b.variant=1
    if(['axe','warhammer'].includes(b.grip?.key))b.variant=0
  }else{
    const act=pose(b,.5).action
    if(act==='hammer')b.grip=propMount(null,b.mode==='mine'?'pickaxe':'hammer')
    if(act==='engrave')b.grip=propMount(b.tool,'rune_brush')
  }
}
function drawMounted(c,m,reach){
  if(!m)return false
  const k=Math.abs(reach)/m.d
  c.save();c.rotate((reach<0?PI:0)-m.angle);c.scale(k,k)
  const ok=drawItem(c,{key:m.key},m.dx,m.dy,m.w,m.h)
  c.restore()
  return ok
}
let silkAtlas
export function dressRoom(){
  if(silkAtlas)return silkAtlas.promise
  const im=new Image()
  im.decoding='async'
  im.src='/static/art/theatre-silks.webp'
  silkAtlas={im,promise:im.decode().then(()=>silkAtlas.ready=true).catch(()=>false)}
  return silkAtlas.promise
}
// Nine hand-registered embroideries. Tint the silk against the actor's own
// swatches while keeping the threadwork gold. Cache layers, never full frames.
const weaveMark=[[307,28],[204,31],[277,32],[291,42],[44,43],[197,47],[341,45],[76,118],[204,34]]
function weave(s,i){
  if(!silkAtlas?.ready){dressRoom();return null}
  const wool=i===6
  const id=i+'|'+(wool?s.hairColor:s.mid)
  if(silks.has(id))return silks.get(id)
  const c=document.createElement('canvas')
  const w=silkAtlas.im.naturalWidth/3
  c.width=c.height=418
  const g=c.getContext('2d')
  g.drawImage(silkAtlas.im,(i%3)*w,Math.floor(i/3)*w,w,w,0,0,418,418)
  const image=g.getImageData(0,0,418,418),d=image.data
  const tint=wool?s.silver?['#394364','#8395b2',s.hairColor,'#f2eeef','#fffbf9']:s.starlight?['#4a4186','#7764bb',s.hairColor,'#e0d9ff','#fff6ff']:
    ['#0f0914','#180f1f',s.hairColor,'#573a45','#ac8b81']:[s.ink,s.dim,s.mid,s.lit,s.pearl]
  const q=tint.map(n=>[1,3,5].map(x=>parseInt(n.slice(x,x+2),16)))
  const table=Array.from({length:256},(_,v)=>{
    const f=Math.max(0,Math.min(3.999,(v-(wool?109:87))/(wool?31:38)))
    const k=Math.floor(f)
    return q[k].map((v,j)=>mix(v,q[k+1][j],f-k))
  })
  for(let n=0;n<d.length;n+=4){
    if(!d[n+3])continue
    const gold=wool?0:Math.max(0,Math.min(1,(d[n]-d[n+2]-6)*.045))
    const row=table[(d[n]+2*d[n+1]+d[n+2])>>2]
    for(let j=0;j<3;j++)d[n+j]=mix(row[j],d[n+j],gold)
  }
  g.putImageData(image,0,0)
  if(silks.size>=52)silks.delete(silks.keys().next().value)
  silks.set(id,c)
  return c
}
// Let the brush sample a prefiltered sheet sized just above the painted
// footprint. The wrists and hem otherwise shimmer as fine gold threads move
// by fractions of a pixel. Always retain the master for close-ups.
const levels=new WeakMap()
function thread(sheet,pixels){
  if(pixels>181||!pixels)return sheet
  let chain=levels.get(sheet)
  if(!chain){chain=[sheet];levels.set(sheet,chain)}
  const level=pixels<85?2:1
  while(chain.length<=level){
    const img=chain.at(-1)
    const small=document.createElement('canvas')
    small.width=small.height=Math.ceil(img.width*.5)
    small.getContext('2d').drawImage(img,0,0,small.width,small.height)
    chain.push(small)
  }
  return chain[level]
}
function silk(c,s,i,x,y,size,angle,mirror=1,alpha=1){
  const img=weave(s,i)
  if(!img)return false
  c.save();c.translate(x,y);c.rotate(angle);c.scale(mirror*size/418,size/418)
  c.globalAlpha*=alpha
  const [a,b]=weaveMark[i]
  c.drawImage(thread(img,s.pixels*size),-a,-b,418,418)
  c.restore();return true
}
export function actorScale(art){return Object.hasOwn(wardrobe,art)?wardrobe[art].height||1:1}
export function costumeArt(art){
  const w=Object.hasOwn(wardrobe,art)&&wardrobe[art]
  return w?[...new Set([art,w.source,w.upper].filter(Boolean))]:[art]
}
export function fitSuit(art){
  const s=suit(art)
  if(!s)return
  dressRoom().then(ok=>{
    if(!ok)return
    const high=s.armor||s.hood
    for(const i of [high?2:0,1,5,!s.armor&&3,!s.armor&&4,s.hair&&6,8].filter(n=>Number.isInteger(n)))weave(s,i)
  })
}
function suit(art){
  if(suits.has(art))return suits.get(art)
  const w=Object.hasOwn(wardrobe,art)&&wardrobe[art]
  if(!w)return
  const im=asset(w.source||art),upper=w.upper?asset(w.upper):im
  if(!im||!upper)return
  const palette=w.palette.split(' ').map(k=>'#'+k)
  const colors=['ink','dim','mid','lit','pearl','gold','hairColor']
  const v={...w,im,upper,palette,clip:new Path2D(w.head),unit:350/upper.naturalWidth}
  if(w.train)v.trainClip=new Path2D(w.train.clip)
  colors.forEach((k,i)=>v[k]=palette[i])
  const [x,y,width,height]=w.silk
  const swatch=document.createElement('canvas')
  swatch.width=Math.ceil(width/v.unit);swatch.height=Math.ceil(height/v.unit)
  const c=swatch.getContext('2d')
  c.drawImage(im,-x/v.unit,-y/v.unit)
  v.swatch=swatch
  suits.set(art,v)
  return v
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
function line(c,points,col,w){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function dot(c,x,y,a,b,col,edge,stroke=1){
  c.beginPath();c.ellipse(x,y,a,b,0,0,2*PI)
  if(col){c.fillStyle=col;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=stroke;c.stroke()}
}
function fabric(c,s,clip,x,y,w,h,alpha){
  c.save()
  c.clip(clip);c.globalAlpha*=alpha
  // The crop has a fixed aspect ratio. Folds and highlights are separate strokes.
  const r=Math.max(w/s.swatch.width,h/s.swatch.height)
  c.drawImage(s.swatch,x,y,r*s.swatch.width,r*s.swatch.height)
  c.restore()
}
function gem(c,s,x,y,r,angle=0){
  c.save();c.translate(x,y);c.rotate(angle)
  dot(c,0,0,r,r*1.28,s.ink,s.gold,r*.17)
  dot(c,0,0,r*.75,r*.92,grad(c,-r,-r,r,r,s.pearl,s.lit,s.mid,s.dim))
  dot(c,-r*.33,-r*.51,r*.18,r*.27,'#fff7cf')
  c.restore()
}
function skin(c,a,b,u,v){return grad(c,a,b,u,v,'#c88875','#efb197','#ffd2b4','#fff0de','#edb097')}
function joint(c,a,b){
  c.translate(...a);c.rotate(atan2(b[1]-a[1],b[0]-a[0])-PI*.5)
  return hypot(b[0]-a[0],b[1]-a[1])
}
function foot(c,s,p,near){
  const [a,b,f]=near?p.lf:p.tr
  const lift=near?p.fLift:p.rLift
  const boot=s.armor||s.hood
  c.save();joint(c,a,b)
  path(c,'M-36 -7 Q-39 152 -20 251 Q0 267 22 253 Q44 104 34 -6Z',grad(c,-39,0,36,0,s.ink,s.dim,s.mid,s.dim))
  c.restore();c.save();joint(c,b,f)
  const bootArt=weave(s,8)
  if(bootArt){
    // Ankle and shin have separate pivots, so the planted shoe stays level.
    const height=hypot(b[0]-f[0],b[1]-f[1])
    const k=height/303
    const boot=thread(bootArt,s.pixels*418*k),ratio=boot.width/418
    c.drawImage(boot,0,0,boot.width,303*ratio,-201*k,-16*k,418*k,303*k)
    c.restore();c.save();c.translate(...f);c.rotate(Math.min(.79,lift*.0044)+p.cross*(near?.26:-.26))
    c.drawImage(boot,0,265*ratio,boot.width,145*ratio,-176*.65,-57*.65,418*.65,145*.65)
    c.restore()
    return
  }
  path(c,'M-24 -4 Q-30 45 -13 215 L-15 265 L20 265 L16 208 Q35 76 23 0 Q0 -36 -24 -4Z',
    boot?grad(c,-29,0,32,0,s.ink,s.dim,s.mid,s.dim,s.ink):skin(c,-28,0,30,0),boot?s.ink:'#b57769',2)
  if(boot){
    path(c,'M-28 52 Q-28 105 -22 177 L-15 244 L16 244 Q33 148 29 53 L19 36 Q5 49 0 63 Q-11 40 -22 37Z',
      grad(c,-28,0,31,0,s.ink,s.dim,s.lit,s.dim,s.ink),s.ink,3)
    path(c,'M-24 46 L0 79 L25 45 M-22 58 L0 88 L24 56 M-18 194 L2 219 L19 193',null,s.gold,3.2)
    path(c,'M1 89 L7 138 L1 195 L-5 132Z',s.ink,s.gold,1.9)
    gem(c,s,2,88,6)
  }else{
    path(c,'M-17 208 L17 170 M14 204 L-17 181 M-14 208 L16 230 M-16 234 L14 206',null,s.dim,5.3)
    path(c,'M-18 211 L17 173 M14 207 L-18 183',null,s.gold,1.6)
    gem(c,s,3,203,6)
  }
  c.restore();c.save();c.translate(...f)
  c.rotate(Math.min(.92,lift*.0052)+p.cross*(near?.20:-.16)+Math.max(0,p.lean-.36)*(near?-.2:.75))
  const shoe=path(c,'M-16 -13 Q-4 -9 12 -21 Q25 7 60 16 Q76 19 84 11 Q87 35 58 39 L11 38 L-19 42 Q-28 25 -16 -13Z',
    grad(c,-17,-8,8,37,boot?s.ink:s.dim,boot?s.dim:s.lit,boot?s.mid:s.pearl,s.ink),s.ink,2)
  path(c,'M-20 34 C10 28 69 42 82 18 M10 -8 Q33 25 60 24',null,s.gold,2.86)
  path(c,'M20 14 Q23 -2 49 14 L60 22 Q36 18 36 28Z',s.mid,s.gold,1.7)
  c.restore()
}
function hem(c,s,p,near){
  const [a,b,d]=near?p.lf:p.tr
  const wind=p.wind,side=near?1:-1
  const swing=sin(p.clock*3.1+side)*13
  const [x,y]=a,[u,v]=b,[fx,fy]=d
  const endX=fx+(near?46:-98)-wind*(near?54:129)+swing
  const endY=fy-(s.armor?88:31)-Math.abs(wind)*(near?84:108)-p.cross*49
  const w=near?67:94,L=near?69:158
  const innerX=endX-L,innerY=endY+sin(p.clock*3+side)*13
  const outerX=endX+w,outerY=endY-33
  const skirt=`M${x-76} ${y-38} Q${u-103} ${v-68} ${innerX} ${innerY}
   Q${innerX+42} ${innerY-37} ${endX-23} ${endY+5}
   Q${endX+15} ${endY+27} ${outerX} ${outerY}
   Q${u+97} ${v-85} ${x+61} ${y-35}Z`
  const dark=s.armor||s.hood
  const silk=grad(c,innerX,innerY,x+71,y,s.ink,s.dim,s.lit,s.dim,s.mid)
  const clip=path(c,skirt,silk,s.ink,2.8)
  fabric(c,s,clip,innerX-10,y-48,Math.max(80,u+105-innerX),Math.max(50,fy-y),near?.59:.37)
  const bright=dark?s.lit:s.pearl
  c.save();c.clip(clip)
  for(let j=0;j<7;j++){
    const t=j/6,l=mix(innerX,outerX,t),dx=mix(x-68,x+61,t),ux=mix(u-103,u+97,t)
    path(c,`M${dx} ${y-40} Q${ux-19} ${v-71} ${l-23} ${endY+45} L${l+19} ${endY+31} Q${ux+12} ${v-66} ${dx} ${y-40}Z`,
      grad(c,l-23,endY,l+19,endY,s.ink+'90',s.dim+'15',bright+'84',bright+'00'))
  }
  path(c,`M${innerX} ${innerY-12} Q${innerX+42} ${innerY-48} ${endX-23} ${endY-6} Q${endX+15} ${endY+16} ${outerX} ${outerY-12}`,null,s.gold,4)
  c.restore()
  if(near){
    path(c,`M${x+49} ${y-24} Q${u+80} ${v-69} ${outerX-11} ${outerY-4}`,null,s.gold,2.58)
    path(c,`M${x+38} ${y-26} Q${u+67} ${v-69} ${outerX-21} ${outerY-5}`,null,bright,2)
  }
}
function ribbons(c,s,p){
  const [x,y]=p.hip,w=p.wind
  for(let n=0;n<3;n++){
    const q=n*1.7
    const x0=x-57+n*21,y0=y-71
    const x1=x-80-n*57-w*83,y1=y+82
    const x2=x-233-n*68-w*134,y2=y+174+cos(p.clock*3.51+q)*83
    const tipX=x-160-n*68-w*133+sin(p.clock*2.64+q)*54
    const tipY=y+355-n*61-w*158+sin(p.clock*2.92+q)*29
    const a=n===0?39:19
    const silk=grad(c,x0,y0,tipX,tipY,s.dim,s.lit,s.pearl,s.lit,s.fabricEdge||s.mid)
    path(c,`M${x0} ${y0} C${x1} ${y1} ${x2} ${y2} ${tipX} ${tipY} Q${tipX+a} ${tipY-10} ${tipX+a+27} ${tipY+9}
      C${x2+2*a} ${y2+30} ${x1+2*a} ${y1+47} ${x0+a} ${y0}Z`,silk,s.mid+'90',2)
    path(c,`M${x0+4} ${y0} C${x1+6} ${y1} ${x2+6} ${y2} ${tipX+4} ${tipY-3}`,null,s.gold,2.5)
  }
}
function tresses(c,s,p){
  if(!s.hair)return
  const [nx,ny]=p.neck
  c.save();c.translate(nx-32,ny-94)
  const drift=p.wind
  const hair=s.hairColor,glint=s.starlight?'#f8f5ff':'#947582'
  if(silk(c,s,6,-7,10,Math.max(185,s.hair*527),-.25+.59*drift+.077*sin(p.clock*3.2))){
    c.restore()
    return
  }
  for(let i=0;i<8;i++){
    const k=i*.8,t=p.clock*2.53+k
    const y=s.hair*(382+i*34-sin(t*.5)*49-drift*137)
    const x=-118-i*18+sin(t)*66-drift*204
    const u=x*.62-113+sin(t+k*.47)*51
    const v=y*.61
    const w=19+(i%3)*11
    const origin=28-i*11
    const edge=i%2?hair:glint
    const dark=s.starlight?'#787bc5':'#180e21'
    const colour=grad(c,0,0,x,y,dark,hair,glint,hair,s.fabricEdge||hair)
    path(c,`M${origin} -8 C${origin-71} 151 ${u} ${v} ${x} ${y}
      C${u+98} ${v+17} ${origin+23} 136 ${origin+w} -18Z`,colour,dark+'85',1.32)
    path(c,`M${origin+8} -8 C${origin-53} 151 ${u+16} ${v} ${x} ${y}`,null,edge+'af',1.58)
    if(i%3===0)path(c,`M${origin+12} -8 C${origin-61} 159 ${u-24} ${v-29} ${x-18} ${y-12}`,null,glint+'c2',1.1)
  }
  c.restore()
}
// Optional portrait-specific regalia stay on their own joints; the public
// costume table has no registrations for private illustrated moments.
function appendage(c,s,p){
  const a=s.train
  if(!a)return
  const [x,y]=p.hip,side=s.face||1
  const sw=sin(p.clock*2.93-1.13)
  c.save();c.translate(x+a.base[0],y+a.base[1]);c.rotate(a.tilt+.13*sw+.119*p.wind);c.scale(a.scale*side,a.scale)
  c.translate(-a.pivot[0],-a.pivot[1])
  c.clip(s.trainClip)
  c.drawImage(s.im,0,0)
  c.restore()
}


function torso(c,s,p){
  const [x,y]=p.hip
  c.save();c.translate(x,y);c.rotate(p.lean)
  const [cx,cy,wx,wy,width]=s.chest
  const cols=grad(c,-95,-152,80,-125,s.ink,s.dim,s.mid,s.lit,s.mid,s.dim)
  path(c,'M-33 -252 L-29 -321 L31 -318 L41 -251Z',s.armor?s.dim:skin(c,-35,0,32,0))
  const outline='M-81 -262 Q-48 -273 -29 -273 L19 -253 L29 -277 L85 -249 L88 -155 Q62 -94 73 -70 L113 26 L-104 18 Q-54 -91 -70 -125 L-95 -230 Z'
  const clip=path(c,outline,cols,s.ink,3)
  const r=212/(wy-cy),face=s.face||1
  c.save();c.clip(clip)
  // End the collar at the sash. A hand resting on a scabbard below the
  // belt belongs to the original pose and must not follow a moving waist.
  c.beginPath();c.rect(-128,-302,256,253);c.clip()
  c.translate(0,-279);c.scale(r*face,r);c.translate(-cx,-cy)
  c.drawImage(s.upper,0,0,350,350*s.upper.naturalHeight/s.upper.naturalWidth)
  c.restore()
  const sash=grad(c,-76,-72,96,-64,s.ink,s.dim,s.lit,s.dim,s.ink)
  path(c,'M-72 -86 Q-18 -53 72 -82 L85 -42 Q26 -16 -75 -44 Z',sash,s.gold,3)
  path(c,'M-72 -80 Q-14 -46 72 -74 M-73 -55 Q25 -30 81 -48',null,s.gold,2)
  path(c,'M-63 -44 L30 -88 L86 -40 L33 -58 Z',s.ink,s.gold,2)
  gem(c,s,32,-60,15,-.22)
  c.save();c.translate(25,-44);c.rotate(.27+p.wind*.39+.12*sin(p.clock*4.1))
  path(c,'M-2 4 Q-25 74 -21 110 Q-18 181 -51 281 C23 317 44 346 57 329 Q18 245 24 148 L22 51 L16 -4Z',
    grad(c,-38,267,33,282,s.ink,s.mid,s.lit,s.dim),s.gold,3)
  path(c,'M2 22 Q-11 132 -31 266 L24 305 M-31 275 Q-25 263 -2 254 L32 286',null,s.gold,2.6)
  path(c,'M-19 -1 Q-61 75 -43 141',null,s.gold,3)
  for(let i=0;i<4;i++)dot(c,-41+sin(i)*3,111+13*i,5,6,s.gold,s.ink,1.2)
  gem(c,s,-43,170,15,.16)
  c.save();c.translate(-43,184);c.rotate(p.wind*.46)
  for(let i=0;i<11;i++)path(c,`M0 0 Q${i-5} 34 ${(i-5)*3+6} ${87+sin(i)*11}`,null,[s.lit,s.mid,s.dim,s.gold][i%4],2.4)
  c.restore();c.restore();c.restore()
}
function face(c,s,p){
  const [x,y]=p.neck,[u,v]=s.neck
  const r=(s.hood?202:s.starlight?186:167)/(v-(s.headTop||0))
  const f=s.face||1
  const attention=s.eyes&&p.combat?.185*f:0
  c.save();c.translate(x,y+7);c.rotate(p.lean+p.head+attention)
  c.scale(r*f,r);c.translate(-u,-v)
  c.save();c.clip(s.clip);c.drawImage(s.upper,0,0,350,350*s.upper.naturalHeight/s.upper.naturalWidth);c.restore()
  if(s.eyes){
    const closed=p.pain>.63||p.cross>.74
    const blink=closed||!p.combat&&Math.sin(p.clock*4.4-1.1)>.986
    if(blink||p.combat||s.gaze){
      c.save();c.scale(s.unit,s.unit)
      for(const [i,[ex,ey,r,tilt]] of s.eyes.entries()){
        c.save();c.translate(ex,ey);c.rotate(tilt)
        const n=r+3
        const [ix,iy]=s.gaze?.[i]||[ex,ey]
        if(s.gaze&&!blink){
          // The open eye belongs to the same costume's second portrait.
          // Keep the smiling upper cel for the closed eyelid and cheek.
          c.save();c.beginPath();c.ellipse(0,0,r+5,r*.88+3,0,0,2*PI);c.clip()
          c.rotate(-tilt);c.drawImage(s.im,-ix,-iy);c.restore()
        }
        if(blink&&!s.gaze){
          path(c,`M${-n} 0 Q0 ${-r*1.61} ${n} -1 Q0 ${r*1.51} ${-n} 0`,
            grad(c,0,-r,0,r,'#e99ea2','#ffd0bd','#ffe6d7'))
          path(c,`M${-n} 0 Q0 ${r*.92} ${n+1} -3`,null,'#44233c',2.9)
        }else if(!blink&&p.combat){
          // Shift only the iris inside its original outline. The actor
          // focuses on the opponent before moving; the whole face stays rigid.
          c.save();c.beginPath();c.ellipse(0,0,r*.84,r*.41,0,0,PI*2);c.clip()
          c.rotate(-tilt);c.translate(-ix,-iy)
          c.drawImage(s.im,f*(1+p.load*2.6),p.load*1.5)
          c.restore()
          if(p.load>.05){
            c.globalAlpha*=p.load*.67
            const k=i===0?-1:1
            path(c,`M${-r*k} -8 Q0 -15 ${r*k} -15`,null,'#573457',2.7)
          }
        }
        c.restore()
      }
      if(s.mouth&&p.combat){
        const [mx,my,tilt]=s.mouth
        c.save();c.translate(mx,my);c.rotate(tilt)
        const rose=c.createRadialGradient(0,1,7,0,1,20)
        rose.addColorStop(0,'#ffdfd3');rose.addColorStop(.5,'#ffdace');rose.addColorStop(1,'#ffdace00')
        dot(c,0,1,22,17,rose)
        path(c,'M-11 0 Q0 -1 11 0',null,'#9d4550',2.6)
        if(p.pain>.13)dot(c,0,1,9,1+p.pain*3,'#963f4d')
        c.restore()
      }
      c.restore()
    }
  }
  if(s.bows){
    c.save();c.translate(u-v*.44,v*.49);c.rotate(-.13-sin(p.clock*3.1)*.062+.31*p.wind*f)
    path(c,`M0 0 L-1 ${v*.62}`,null,s.gold,1.06)
    for(let i=0;i<4;i++)dot(c,0,v*(.51+i*.073),1.7,2.3,i%2?s.pearl:s.gold)
    dot(c,0,v*.84,3.01,6.16,s.mid,s.gold,1.29)
    c.restore()
  }
  c.restore()
}
function robe(c,s,p,front){
  const [shoulder,elbow,wrist]=front?p.near:p.far
  const [x0,y0]=shoulder,[x1,y1]=elbow,[x2,y2]=wrist
  const comb=s.armor
  const width=s.hood?94:comb?49:68
  const len=comb?121:s.hood?282:239
  const foldX=x1-46-p.wind*78+sin(p.clock*3.11)*17,foldY=y1+len+42*p.wind
  const bottomX=x2-55-p.wind*68,bottomY=y2+len*.72
  if(silkAtlas?.ready){
    // The outer sleeve rotates from the shoulder, the inner one pivots at
    // the elbow. Their rigid cuffs follow the wrist during each parry.
    const shoulderA=atan2(y1-y0,x1-x0)
    const wristA=atan2(y2-y1,x2-x1)
    const fringe=sin(p.clock*3.71)*.088+.23*p.wind-.085*p.load
    c.save();c.lineCap='round';line(c,[shoulder,elbow,wrist],s.dim,59);c.restore()
    if(!comb){
      const lift=unit((y1-y2+146)/301)
      const reach=unit((x2-x0-67)/226)
      // Gravity stays down even when a wrist passes above the elbow.
      // The trailing silk is anchored at both seams and has its own lag.
      const length=78+73*reach+24*lift
      const edgeX=x1-44-p.wind*61+fringe*25,edgeY=y1+length
      const dx=x2-32*cos(wristA),dy=y2-32*sin(wristA)
      const cloth=path(c,`M${x0-22} ${y0+8} Q${x1-43} ${y1-46} ${dx} ${dy-19}
        Q${dx-14} ${dy+length*.88} ${edgeX} ${edgeY} Q${x0-67} ${y1+78} ${x0-22} ${y0+8}Z`,
        grad(c,x0,y0,edgeX,edgeY,s.dim,s.lit,s.mid,s.dim),s.ink,1.7)
      fabric(c,s,cloth,Math.min(x0,x1,x2)-97,Math.min(y0,y1,y2)-44,492,399,.56)
      path(c,`M${dx-5} ${dy-1} Q${dx-17} ${dy+length*.77} ${edgeX} ${edgeY-7}`,null,s.gold,2.51)
      silk(c,s,3,x0,y0,197+19*reach,fringe-.17*reach,1,.91)
      silk(c,s,5,x0,y0,222,shoulderA-1.415)
      silk(c,s,3,x1,y1,155+21*lift,fringe-.19*lift,1,1-.52*reach)
      silk(c,s,5,x1,y1,175,wristA-1.418)
      if(reach>.005)silk(c,s,4,x1,y1,171,wristA-.085+fringe*.072,1,reach)
    }else{
      silk(c,s,5,x0,y0,227,shoulderA-1.4)
      silk(c,s,5,x1,y1,182,wristA-1.4)
    }
    c.save();c.translate(x2,y2);c.rotate(wristA)
    path(c,'M-56 -31 Q-40 -23 -9 -21 Q-2 -7 -6 22 Q-36 16 -54 31Z',
      grad(c,0,-31,0,31,s.ink,s.dim,s.lit,s.mid,s.ink),s.gold,2.3)
    path(c,'M-47 -27 Q-42 -4 -46 25 M-16 -20 Q-11 -3 -15 19',null,s.gold,1.8)
    gem(c,s,-29,0,8)
    c.restore()
    return
  }
  c.save()
  const body=path(c,`M${x0-51} ${y0} Q${x0-62} ${y1+43} ${foldX} ${foldY}
    Q${foldX+31} ${foldY-41} ${bottomX-14} ${bottomY+18}
    Q${bottomX+41} ${bottomY+1} ${x2+21} ${y2}
    Q${x1+16} ${y1-42} ${x0+43} ${y0-11}Z`,
    grad(c,x0-46,y1,x2+23,y2,s.ink,s.dim,s.mid,s.dim,s.ink),s.ink,2.4)
  fabric(c,s,body,Math.min(x0,x1,x2,foldX,bottomX)-50,Math.min(y0,y1,y2)-47,Math.abs(x2-x0)+196,Math.abs(foldY-y0)+61,.43)
  path(c,`M${foldX} ${foldY-8} Q${foldX+31} ${foldY-51} ${bottomX-14} ${bottomY+10} Q${bottomX+36} ${bottomY-9} ${x2+16} ${y2}`,null,s.gold,2.6)
  for(let i=0;i<3;i++){
    const px=mix(x0-38,x2,.32*i),q=mix(foldX,bottomX,.32*i)
    path(c,`M${px} ${y1-12} L${q-11} ${foldY-45-i*25} Q${q+24} ${y1+97} ${px} ${y1-12}Z`,i%2?s.dim+'66':s.lit+'47')
  }
  c.save();joint(c,shoulder,elbow)
  const cloth=grad(c,-49,17,49,6,s.ink,s.dim,s.mid,s.lit,s.mid,s.ink)
  const upper=path(c,`M-49 -3 Q-25 -50 43 -18 Q67 45 ${width-12} 175 Q-4 212 ${-width+7} 182 Q-48 72 -49 -3Z`,cloth,s.dim,2)
  fabric(c,s,upper,-69,-42,153,282,.49)
  if(comb){
    for(let j=2;j>=0;j--){
      c.save();c.translate(0,j*19)
      const plate=grad(c,-79,-10,95,26,s.ink,s.dim,s.lit,s.dim,s.ink)
      path(c,'M-59 25 Q-25 -58 42 -33 Q64 -18 69 27 Q5 1 -40 45 L-72 57Z',plate,s.gold,2.55)
      path(c,'M-58 36 Q-35 -5 9 11 Q29 -20 61 14 M-43 34 Q-10 -13 0 16 L12 1',null,s.gold,2.07)
      c.restore()
    }
    gem(c,s,0,7,12,-.2)
  }else{
    path(c,'M-48 9 Q-13 48 53 27 M-48 18 Q-8 53 53 38',null,s.gold+'c8',2)
    path(c,'M-24 51 Q-2 86 14 67 Q17 57 10 55 Q-1 50 0 63 Q20 84 9 117',null,s.pearl+'b6',2.46)
  }
  c.restore();c.save()
  const length=joint(c,elbow,wrist)
  const cuff=grad(c,-54,0,54,0,s.ink,s.dim,s.mid,s.pearl,s.lit,s.dim)
  const shape=path(c,`M-42 -18 Q-9 -55 30 -18 L${comb?26:49} 49 Q${width+4} 93 ${width} 142 Q12 164 -43 155 Q${-width} 59 -42 -18Z`,cuff,s.dim,2)
  fabric(c,s,shape,-width-6,-43,2*width+15,269,.42)
  path(c,`M${-width+21} 117 Q12 140 ${width-3} 103 M-44 144 Q12 156 ${width} 130`,null,s.gold,3)
  if(comb)path(c,'M-27 -4 L2 38 L29 -4 L22 114 L5 143 L-22 124Z',grad(c,-26,8,28,3,s.ink,s.lit,s.ink,s.mid,s.ink),s.gold,2)
  if(!comb){
    path(c,'M-31 106 Q-15 94 5 109 Q33 112 25 88 C17 70 1 87 13 95 Q30 105 34 74 M-27 74 Q4 45 3 76 Q-3 91 -14 80 Q-17 75 -10 72',null,s.gold,2.54)
    path(c,'M-43 153 Q14 164 34 150 L30 127 Q-18 141 -38 129Z',
      grad(c,-49,127,41,131,s.ink,s.lit,s.pearl,s.mid),s.gold,2.5)
  }
  c.restore();c.restore()
}
function fingers(c,s,p,front,grip){
  const [,joint,tip]=front?p.near:p.far
  const forearm=atan2(tip[1]-joint[1],tip[0]-joint[0])
  const angle=front&&grip?p.fist:mix(forearm,front?p.angle:.17,p.pour||0)
  c.save();c.translate(...tip);c.rotate(angle)
  const shade=s.hood||s.armor
  const color=shade?grad(c,-12,-21,3,20,s.mid,s.dim,s.ink):skin(c,0,-13,0,15)
  const border=shade?s.ink:'#a35c5c'
  path(c,'M-13 -13 Q-6 -10 2 -12 Q23 -22 32 -12 Q39 3 29 14 Q21 19 5 15 L-13 15Z',color,border,1.8)
  if(grip){
    for(let i=0;i<4;i++){
      c.save();c.translate(3+i*8,-9+1.1*i);c.rotate(-.11)
      dot(c,1,7,4.8,13-i,color,border,1.22)
      line(c,[[-1,-1],[2,-1]],shade?s.gold:'#fff4e9',1.59);c.restore()
    }
    dot(c,9,-16,13,5.7,color,border,1.1)
  }else{
    for(let i=0;i<4;i++){
      c.save();c.translate(19,11-7*i);c.rotate(.23-i*.103)
      const u=28-i*3
      path(c,`M0 -4 Q11 -7 ${u} -6 Q${u+4} -1 ${u} 1 L3 4Z`,color,border,1.23)
      c.restore()
    }
    path(c,'M4 9 Q8 16 23 24 Q32 25 29 20 L13 8',color,border,1.38)
  }
  c.restore()
}
function tool(c,p,s,kind){
  c.save();c.translate(...p.grasp);c.rotate(p.angle)
  if(drawMounted(c,p.mount,p.reach)){c.restore();return}
  if(kind==='blade'){
    const sword=asset('things0')
    if(sword){
      c.save();c.rotate(PI/4);c.drawImage(sword,-111,-330,438,438);c.restore()
    }else{
      path(c,'M-84 -8 L-17 -11 L-10 -34 L-4 -33 L1 -14 L407 -10 L451 0 L394 10 L4 14 L-5 37 L-14 36 L-18 10 L-84 8Z',
        grad(c,0,-18,0,17,'#467174','#c9ffec','#fcfbe4','#73d7e8','#427578'),s.gold,2)
    }
  }else if(kind==='hammer'){
    path(c,'M-64 -8 L252 -12 L252 12 L-64 7Z',grad(c,0,-9,0,12,'#572822','#ffc26d','#9b5e36','#3f2024'),s.ink,2)
    const metal=grad(c,194,-75,277,-39,'#51505e','#acb5c6','#3c4255','#596779','#e6d2ac')
    path(c,'M171 -55 L267 -62 L281 -34 L276 79 L165 79 L153 32 L159 -43Z',metal,s.ink,3)
    path(c,'M159 34 L275 34 M165 54 L274 54 M175 -37 L264 -39',null,s.gold,4)
    gem(c,s,221,-6,23)
  }else if(kind==='brush'){
    path(c,'M-112 -6 L182 -6 L199 0 L182 6 L-112 6Z',grad(c,0,-6,0,6,s.ink,s.gold,s.ink),s.ink,1.5)
    path(c,'M-113 -8 Q-152 -19 -173 3 Q-151 -3 -139 7 Q-126 12 -113 8Z',grad(c,-113,0,-167,0,s.pearl,s.ink,'#0e1423'))
  }
  c.restore()
}
function prop(p,b){
  if(p.action==='hammer')return 'hammer'
  if(p.action==='engrave')return 'brush'
  if(b.family==='battle'&&(!b.actorBeast&&!['use','tame','siphon','seize','sacrifice','death','end','open','round'].includes(b.mode))&&
     (b.weapon||b.blade||p.action==='sword'||p.action==='spear'))return 'blade'
  return ''
}
function skirt(c,s,p){
  const [x,y]=p.hip
  const [u,v]=p.tr[2],[f,g]=p.lf[2]
  const t=p.clock*2.7
  const backTilt=(x-u)*.0011+sin(t)*.04+.22*p.wind
  const foreTilt=(x-f)*.0013+.03*cos(t)-.27*p.lean
  const high=s.armor||s.hood
  const long=Math.min(568,Math.max(320,hypot(x-u,y-v)+12))
  const fore=Math.min(542,Math.max(304,hypot(x-f,y-g)-21))
  if(s.cut===3||s.cut===4){
    // The outer robe opens from the waist over a pale inset. The inner
    // panel rests on the lead thigh and counter-swings as the leg rises.
    const fall=s.cut===3?1.036:.981
    silk(c,s,high?2:0,x-5,y-48,long*fall,backTilt+.066)
    silk(c,s,1,x+5,y-44,Math.min(long,fore*1.19)*fall,foreTilt*.48+.04)
    silk(c,s,high?2:0,x+26,y-36,fore*.676,foreTilt-.085,-1)
  }else if(s.cut===5){
    silk(c,s,2,x-23,y-48,long*1.126,backTilt+.044)
    silk(c,s,2,x+14,y-29,fore*.849,foreTilt-.169,-1)
  }else if(s.cut===2){
    silk(c,s,0,x-26,y-43,long*1.043,backTilt+.089)
    silk(c,s,1,x+23,y-41,fore*1.095,foreTilt*.49)
    silk(c,s,0,x-29,y-33,long*.748,backTilt-.229)
  }else{
    silk(c,s,high?2:0,x-8,y-39,long,backTilt)
    if(!high)silk(c,s,1,x+6,y-48,fore*.93,foreTilt+.13)
    else silk(c,s,2,x+6,y-53,fore*.96,foreTilt,-1)
  }
}
// Preserve bone length while steering the last few degrees of the weapon arc.
// The hit point is derived from the recipient or the intercepting shield.
function hold(p,kind,u,tip,reach){
  const contact=!tip?0:kind==='blade'&&['sword','spear'].includes(p.action)?env(u,.391,.497,.535,.608):
    kind==='hammer'?env(u,.376,.474,.493,.565)+env(u,.67,.752,.783,.868):
    kind==='brush'?env(u,.139,.272,.673,.827):0
  const reverse=reach<0?PI:0
  if(contact){
    const [base,,wrist]=p.near
    const dx=tip[0]-base[0],dy=tip[1]-base[1],r=Math.max(1,hypot(dx,dy))
    const length=Math.min(331,Math.max(82,r-Math.abs(reach)-14))
    p.near=chain(base,[mix(wrist[0],base[0]+dx*length/r,contact),mix(wrist[1],base[1]+dy*length/r,contact)],177,155,1)
  }
  const [,elbow,hand]=p.near
  const fore=atan2(hand[1]-elbow[1],hand[0]-elbow[0])
  if(contact)p.angle=mix(p.angle,atan2(tip[1]-hand[1],tip[0]-hand[0])-reverse,contact)
  const bend=atan2(sin(p.angle-fore),cos(p.angle-fore))
  p.fist=fore+Math.max(-.56,Math.min(.56,bend*.52))
  const angle=kind?p.fist:mix(fore,p.angle,p.pour||0)
  p.grasp=[hand[0]+15*cos(angle),hand[1]+15*sin(angle)]
  if(contact)p.angle=mix(p.angle,atan2(tip[1]-p.grasp[1],tip[0]-p.grasp[0])-reverse,contact)
}
export function dancerPosition(art,x,y,h,sign,beat,u,role,t,contact){
  const s=suit(art)
  if(!s)return null
  const p=pose(beat,u,role,t)
  const scale=h/1000,kind=role==='actor'?prop(p,beat):role==='recipient'&&beat.replyWeapon?'blade':''
  const project=([l,r])=>({x:x+l*scale*sign,y:y+r*scale})
  p.mount=role==='recipient'?beat.replyGrip:beat.grip
  const reach=p.reach=kind==='blade'?427:kind==='hammer'?222:kind==='brush'?-205:0
  hold(p,kind,u,contact&&[(contact.x-x)*sign/scale,(contact.y-y)/scale],reach)
  const [tx,ty]=p.grasp,tip=project([tx+cos(p.angle)*reach,ty+sin(p.angle)*reach])
  const face=project([p.neck[0]+9,p.neck[1]-71])
  return {s,p,x,y,h,kind,sign,scale,hand:project(p.grasp),other:project(p.far[2]),tip,face,
    chest:project(p.shoulders),foot:project(p.lf[2]),project}
}
export function drawDancer(c,actor){
  const {s,p,kind,x,y,sign,scale}=actor
  const matrix=c.getTransform()
  s.pixels=scale*hypot(matrix.a,matrix.b)
  c.save();c.translate(x,y);c.scale(scale*sign,scale)
  c.lineCap='round';c.lineJoin='round'
  tresses(c,s,p)
  appendage(c,s,p)
  if(!silkAtlas?.ready)ribbons(c,s,p)
  const seated=phase(p.cross,.29,.76)
  if(seated<1){c.save();c.globalAlpha*=1-seated;foot(c,s,p,false);c.restore()}
  if(!silkAtlas?.ready)hem(c,s,p,false)
  robe(c,s,p,false);fingers(c,s,p,false,false)
  if(seated<1){c.save();c.globalAlpha*=1-seated;foot(c,s,p,true);c.restore()}
  if(!silkAtlas?.ready)hem(c,s,p,true)
  torso(c,s,p)
  if(silkAtlas?.ready)skirt(c,s,p)
  robe(c,s,p,true)
  face(c,s,p)
  if(kind)tool(c,p,s,kind)
  fingers(c,s,p,true,!!kind||p.action==='temper')
  c.restore()
}
