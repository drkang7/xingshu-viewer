// Stage brushes are deterministic functions of a recorded beat. No mutable
// particle systems: a replay and a live view sample the same paths.
import {asset,artReady} from './core.js'
import {drawItem,warmItem} from './itemArt.js'
import {unit,mix,ease,phase,env} from './theatrePoses.js'
const {sin,cos,PI,hypot,atan2}=Math
let castAtlas
const inkCache=new Map()
export function warmSpells(){
  if(castAtlas)return castAtlas.done
  const img=new Image()
  img.decoding='async';img.src='/static/art/theatre-spells.webp'
  castAtlas={img,done:img.decode().then(()=>castAtlas.ready=true).catch(()=>false)}
  return castAtlas.done
}
const effects=['fire','water','wood','earth','metal','ice','thunder','wind','crescent','claw','guard','shard','lotus','cloud','flame','spark']
// Internal atlas boundaries are feathered offscreen so a wisp can end
// naturally, without drawing a sharp square where a neighbouring cell starts.
function stroke(key){
  const i=effects.indexOf(key)
  if(i<0)return
  if(!castAtlas?.ready){warmSpells();return}
  if(inkCache.has(i))return inkCache.get(i)
  const img=castAtlas.img,n=img.naturalWidth/4
  const cell=document.createElement('canvas')
  const s=cell.width=cell.height=Math.floor(n)
  const g=cell.getContext('2d',{willReadFrequently:true})
  g.drawImage(img,n*(i%4),n*Math.floor(i/4),n,n,0,0,s,s)
  g.globalCompositeOperation='destination-in'
  for(const a of [true,false]){
    const fade=g.createLinearGradient(0,0,a?s:0,a?0:s)
    fade.addColorStop(0,'#0000');fade.addColorStop(.061,'#000')
    fade.addColorStop(.93,'#000');fade.addColorStop(1,'#0000')
    g.fillStyle=fade;g.fillRect(0,0,s,s)
  }
  inkCache.set(i,cell)
  return cell
}
export function spell(c,key,o,size,angle=0,dir=1,alpha=1,mode='source-over'){
  if(alpha<=0||size<.4)return
  const art=stroke(key)
  if(!art)return
  c.save();c.translate(o.x,o.y);c.rotate(angle);c.scale(dir,1)
  c.globalAlpha*=unit(alpha);c.globalCompositeOperation=mode
  c.drawImage(art,-size/2,-size/2,size,size);c.restore()
}
export const tau=2*PI
export const seed=i=>{const n=sin(i*12.347+9.51)*17394.591;return n-Math.floor(n)}
export const point=(a,b,v)=>({x:mix(a.x,b.x,v),y:mix(a.y,b.y,v)})
export const vec=(a,x,y)=>({x:a.x+x,y:a.y+y})
export const arc=(a,b,v,lift)=>vec(point(a,b,v),0,-4*lift*v*(1-v))
const spectrum={
  fire:['#ff573c','#ffb445','#fff1b3'],water:['#367be7','#4ae1ff','#e7fffd'],
  wood:['#269e68','#92ef9e','#fff5b5'],earth:['#a64d32','#ffbd65','#fff5bf'],
  metal:['#ff9b27','#ffe185','#fff8e4'],ice:['#4c71d2','#8cdcff','#eafaff'],
  thunder:['#9e52f7','#ca96ff','#fff4ff'],wind:['#2aa787','#6ffdd2','#e7ffe4'],
  shade:['#824aaa','#e695ee','#ffe6f1'],red:['#de3027','#ff743a','#ffe4a8'],
  mist:['#495c64','#bcc2c4','#eee9d9']
}
export function lightOf(b){
  if(b.rejected||b.failed&&b.family!=='battle'||b.dead)return spectrum.red
  if(Object.hasOwn(spectrum,b.element))return spectrum[b.element]
  if(b.actorBeast&&b.family==='battle')return spectrum.red
  if(b.family==='forge')return ['copy','talisman'].includes(b.mode)?spectrum.metal:b.mode==='breed'?spectrum.wood:spectrum.fire
  if(b.family==='battle')return b.mode==='guard'||b.mode==='defend'?spectrum.metal:b.mode==='siphon'?spectrum.shade:spectrum.wind
  if(['break','soul','rift'].includes(b.family))return spectrum.thunder
  if(['trade','market','build','sect','world'].includes(b.family))return spectrum.metal
  return b.family==='harvest'?spectrum.wood:spectrum.water
}
export const palette=x=>spectrum[x]||spectrum.metal
export function linear(c,x,y,u,v,stops){
  const g=c.createLinearGradient(x,y,u,v)
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color))
  return g
}
export function line(c,pts,color,width=1,alpha=1,close=false){
  if(!pts?.length||alpha<=0||width<=0)return
  c.save();c.globalAlpha*=unit(alpha);c.beginPath()
  for(const p of pts)c.lineTo(p.x,p.y)
  if(close)c.closePath()
  c.lineJoin=c.lineCap='round';c.strokeStyle=color;c.lineWidth=width;c.stroke();c.restore()
}
export function dot(c,v,rx,ry,color,alpha=1,rad=0){
  if(rx<=0||ry<=0||alpha<=0)return
  c.save();c.globalAlpha*=unit(alpha);c.beginPath()
  c.ellipse(v.x,v.y,rx,ry,rad,0,tau);c.fillStyle=color;c.fill();c.restore()
}
export function haze(c,v,rx,ry,color,alpha,turn=0,mode='screen'){
  if(rx<.4||ry<.4||alpha<=0)return
  c.save();c.translate(v.x,v.y);c.rotate(turn);c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(.25,color+'b0');g.addColorStop(.57,color+'42');g.addColorStop(1,color+'00')
  c.globalAlpha*=unit(alpha);c.globalCompositeOperation=mode;c.fillStyle=g;c.fillRect(-1,-1,2,2)
  c.restore()
}
export function shine(c,p,r,color,opacity=1,tilt=0){
  if(r<=0||opacity<=0)return
  c.save();c.translate(p.x,p.y);c.rotate(tilt);c.globalAlpha*=unit(opacity)
  const j=r*.042
  c.fillStyle=color;c.globalCompositeOperation='lighter';c.beginPath()
  c.moveTo(-r,0);c.bezierCurveTo(-j,-j*.44,-j,-j,0,-r*1.26)
  c.bezierCurveTo(j,-j,j,-j*.44,r,0);c.bezierCurveTo(j,j*.44,j,j,0,r*1.26)
  c.bezierCurveTo(-j,j,-j,j*.44,-r,0);c.fill();c.restore()
}
export function drawArt(c,key,o,w,h=w,angle=0,alpha=1,mode='source-over'){
  const item=asset(key)
  if(!item||!w||!h||alpha<=0)return false
  c.save();c.globalAlpha*=unit(alpha);c.globalCompositeOperation=mode
  c.translate(o.x,o.y);c.rotate(angle);c.drawImage(item,-w/2,-h/2,w,h);c.restore()
  return true
}
export function drawObject(c,item,o,size,angle=0,alpha=1,fallback=''){
  if(!item||alpha<=0||size<=0)return false
  c.save();c.translate(o.x,o.y);c.rotate(angle);c.globalAlpha*=unit(alpha)
  const ok=drawItem(c,typeof item==='string'?{key:item}:item,-size/2,-size/2,size,size)
  if(!ok&&fallback)drawArt(c,fallback,{x:0,y:0},size)
  c.restore()
  return ok
}
const props={forge:['forge_table','pill_furnace'],letter:['jade_slip'],sight:['jade_slip'],market:['stones','jade_slip'],
  trade:['stones','gift','jade_slip'],sect:['stones','jade_slip'],build:['wood_log'],harvest:['spirit_herb'],gift:['gift','stones'],train:['jade_slip'],smoke:['pill_furnace']}
export function warmBrushes(beat,wait=null){
  if(['forge','battle','smoke','break','soul','train','gift','rift'].includes(beat.family))warmSpells()
  const items=[beat.tool,beat.item,beat.baseItem,beat.host,beat.origin?.item,beat.seed,beat.site,beat.destination,
    ...(beat.energy||[]).slice(0,3).map(x=>x.kind==='stones'?'stones':x.item),...beat.prizes.slice(0,3),...beat.matter.slice(0,3)]
  for(const x of [...(props[beat.family]||[]),...items].filter(Boolean)){
    const ready=warmItem(typeof x==='string'?{key:x}:x)
    if(wait)wait.push(ready)
  }
  const art=['daoSeal','waveFx2','things0']
  if(['sect','train','trade','forge','smoke','market','gift','build','use'].includes(beat.family))art.push('atelier')
  if(beat.family==='smoke'||beat.family==='forge')art.push('embersFx0','embersFx1','embersFx2','embersFx3')
  for(const name of art)if(wait)wait.push(artReady(name));else asset(name)
}
export function sweep(c,start,end,sweepTime,lift,color,thick,tail=.18,alpha=1){
  if(sweepTime<=0||alpha<=0)return
  c.save();c.globalCompositeOperation='screen'
  const u=unit(sweepTime)
  let prev
  for(let i=0;i<=16;i++){
    const f=i/16,t=unit(u-(1-f)*tail)
    const p=arc(start,end,t,lift)
    if(prev)line(c,[prev,p],color,thick*f,alpha*f)
    prev=p
  }
  c.restore()
}
export function ring(c,o,r,ratio,color,alpha,thickness=1,from=0,to=tau,tilt=0){
  if(r<.2||alpha<=0)return
  c.save();c.globalAlpha*=unit(alpha);c.lineWidth=thickness;c.strokeStyle=color
  c.beginPath();c.ellipse(o.x,o.y,r,r*ratio,tilt,from,to);c.stroke();c.restore()
}
export function sparks(c,origin,size,k,light,{n=32,spread=tau,angle=0,gravity=.24,thin=1,alpha=1}={}){
  if(k<=0||k>=1)return
  c.save();c.globalCompositeOperation='lighter'
  const h=size,l=unit(1-k),opacity=l*alpha
  for(let i=0;i<n;i++){
    const rad=angle+(seed(i+6)-.5)*spread
    const speed=.26+.91*seed(i+74),delay=seed(i+118)*.19
    const t=unit((k-delay)/(1-delay)),d=(1-Math.pow(1-t,2.18))*h*speed
    if(t<=0)continue
    const x=origin.x+d*cos(rad),y=origin.y+d*sin(rad)+t*t*gravity*h
    const w=h*(.003+.009*seed(i+53))*thin
    const color=i%5===0?light[2]:light[1]
    if(i%4===0){shine(c,{x,y},w*3,color,opacity*1.25,rad);continue}
    c.save();c.translate(x,y);c.rotate(rad+1.2*t*t*gravity)
    c.globalAlpha*=unit(opacity*(1+.33*seed(i+88)));c.fillStyle=color
    c.beginPath();c.moveTo(-w*(1.1+seed(i+7)*12)*l,0);c.lineTo(0,-w)
    c.lineTo(w*1.5,0);c.lineTo(0,w);c.fill();c.restore()
  }
  c.restore()
}
export function gust(c,o,h,u,sign,colour='#fff2d7'){
  if(u<=0||u>=1)return
  const opacity=sin(u*PI)*.62
  const p=vec(o,-h*.31*sign*u,-h*.027)
  haze(c,p,h*.53*u,h*(.03+.11*u),colour,opacity*.54)
  for(let i=0;i<17;i++){
    const v=seed(i+5)
    const r=.17+v*.7
    const x=o.x-sign*h*(u*r+.052),y=o.y-h*(.04+seed(i+27)*.32)*sin(u*PI)*(1-v)
    const l=h*(.024+seed(i+58)*.03)*u
    line(c,[{x,y},{x:x+sign*l,y:y-l*.19}],colour,Math.max(.67,l*.09),opacity)
  }
}
// Lighting coordinates remain fixed for the length of a shot. Only the
// opacity and the moving subjects need to change every frame.
let lastMatte
function matte(c,w,h,focus,shade,hot){
  const m=Math.max(w,h)
  const g=c.createRadialGradient(focus.x,focus.y,Math.min(m*.07,h*.1),focus.x,focus.y,m*.72)
  g.addColorStop(0,hot?'#061e2d38':'#09223311');g.addColorStop(.54,hot?'#071729a6':'#0519275e');g.addColorStop(1,hot?'#070f1bef':'#020d1b9b')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const r=Math.min(h,w)
  haze(c,vec(focus,0,h*.145),r*.83,r*.137,shade[1],hot?.117:.065)
}
export function vignette(c,w,h,focus,v,shade,hot){
  if(v<=0)return
  const key=[c.canvas.width,c.canvas.height,w,h,focus.x,focus.y,hot,shade[1]].join('|')
  if(!lastMatte||lastMatte.key!==key){
    const surface=lastMatte?.surface||document.createElement('canvas')
    if(surface.width!==c.canvas.width)surface.width=c.canvas.width
    if(surface.height!==c.canvas.height)surface.height=c.canvas.height
    const layer=surface.getContext('2d')
    layer.resetTransform();layer.clearRect(0,0,surface.width,surface.height)
    layer.setTransform(surface.width/w,0,0,surface.height/h,0,0)
    matte(layer,w,h,focus,shade,hot)
    lastMatte={key,surface}
  }
  c.save();c.globalAlpha*=unit(v)
  c.resetTransform()
  c.drawImage(lastMatte.surface,0,0)
  c.restore()
}
export function shadow(c,foot,h,strength=1){
  haze(c,foot,h*.38,h*.045,'#130e19',.73*strength,0,'source-over')
  haze(c,foot,h*.21,h*.019,'#0b0817',.61*strength,0,'source-over')
}
export function seal(c,o,h,u,col,alpha=1,spread=1.03){
  if(alpha<=0)return
  c.save();c.translate(o.x,o.y);c.scale(1,.34)
  const origin={x:0,y:0}
  const n=8,r=h*spread
  drawArt(c,'daoSeal',origin,r*2,r*2,u*1.4,.69*alpha,'screen')
  for(let j=0;j<n;j++){
    const f=j*tau/n-u*.73,q=vec(origin,r*cos(f),r*sin(f))
    shine(c,q,r*(.048+.021*sin(u*tau+j)),col[2],alpha*.89,f)
    ring(c,origin,r,.997,col[1],.67*alpha,2.1,f+.023,f+tau/n-.023)
    ring(c,origin,r*.97,.997,col[2],.67*alpha,.95,f+.04,f+tau/n-.04)
  }
  c.restore()
}
