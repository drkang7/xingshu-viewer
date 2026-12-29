// Companions follow the wearer. Their reactions are cosmetic: only a
// combat-member entry can ever put the pet in a fight or award it a hit.
import {itemInfo,drawItem} from './itemArt.js'
import {frames} from './itemArtFrames.js'
import {shadow} from './theatreLight.js'

const trims={
  // Facing, hovering, followed by pivoted parts in atlas-cell percentages.
  fox:[1,0,['ear',32,26,11,28,8,0,48,0,44,25],['tail',68,59,65,45,86,47,100,67,100,100,27,100,39,78]],
  wolf:[1,0,['ear',46,22,29,20,32,0,65,0,67,19],['tail',69,79,74,41,98,43,100,100,65,97,68,81]],
  squirrel:[-1,0,['tail',57,68,46,-2,100,-2,100,98,62,98,57,66,43,32],['ear',39,26,28,25,31,5,53,1,47,29]],
  sparrow:[-1,0,['wing',61,56,50,45,79,46,100,72,100,97,65,75,53,66]],
  rabbit:[1,0,['ear',41,22,4,4,48,2,38,23,34,41,14,82,0,74]],
  tiger:[1,0,['tail',21,77,0,40,23,50,27,87,7,100,0,94],['ear',24,29,5,6,39,2,26,29,6,42]],
  deer:[1,0,['ear',40,29,3,-1,44,0,55,29,39,35],['tail',81,78,81,68,97,62,101,93,76,88]],
  dragon:[-1,0,['tail',76,81,75,46,99,53,100,98,44,100,50,86,67,82]],
  owl:[1,0,['wing',56,58,49,47,82,41,97,83,92,97,50,87,54,69]],
  phoenix:[1,1,['wing',47,52,1,0,27,1,40,30,61,50,35,65,0,49],['wing',76,49,78,30,88,0,100,0,100,54,76,57]],
  snake:[-1,0,['head',54,44,12,-1,72,-1,79,38,54,48,19,44]],
  turtle:[-1,0,['head',30,45,-3,0,35,0,38,40,32,50,0,47]],
  cat:[1,0,['ear',32,24,27,21,23,-1,61,-1,56,27],['tail',71,85,69,47,100,54,100,100,67,94]],
  koi:[1,1,['tail',26,53,0,0,100,0,99,75,72,70,52,45,29,66,0,63]],
  marten:[1,0,['tail',60,79,66,42,95,22,100,100,60,99,54,81],['ear',23,21,2,0,33,-1,31,17,18,33]],
  moth:[1,1,['wing',46,42,-1,0,44,-1,50,54,42,100,0,100],['wing',55,42,55,0,101,0,100,100,53,100,49,53]]
}
const trained=new Map()
export function wornPet(items){
  return items?.find(p=>p.pet||p.kind==='pet'||p.type==='pet'||/灵宠|寒霜灵狐/.test(p.name||''))
}
export function petVoice(p){
  if(!p)return ''
  const art=itemInfo(p)
  return art.sheet==='pets'&&Object.hasOwn(trims,art.key)?art.key:''
}
function train(p){
  const art=itemInfo(p)
  if(art.sheet!=='pets'||!Object.hasOwn(trims,art.key))return null
  if(trained.has(art.key))return trained.get(art.key)
  const [x,y,w,h]=frames.pets[2][art.index]
  const canvas=()=>{
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  }
  const skin=canvas(),g=skin.getContext('2d',{willReadFrequently:true})
  if(!drawItem(g,{key:art.key},0,0,w,h))return null
  const left=x-(art.index%4)*313.5,top=y-Math.floor(art.index/4)*313.5
  const [face,fly,...parts]=trims[art.key]
  const layers=[]
  for(const [type,cx,cy,...points] of parts){
    const image=canvas(),z=image.getContext('2d',{willReadFrequently:true}),shape=new Path2D()
    for(let i=0;i<points.length;i+=2)shape.lineTo(points[i]*3.135-left,points[i+1]*3.135-top)
    shape.closePath()
    z.lineWidth=18;z.lineJoin='round';z.fill(shape);z.stroke(shape)
    z.globalCompositeOperation='source-in';z.drawImage(skin,0,0)
    g.globalCompositeOperation='destination-out';g.fill(shape)
    layers.push({image,type,x:cx*3.135-left,y:cy*3.135-top})
  }
  const result={skin,face,fly,w,h,layers}
  trained.set(art.key,result)
  return result
}
export function companion(c,pet,x,y,size,facing,time,{quiet=false,alert=0,travel=0}={}){
  if(!pet)return false
  const v=train(pet)
  if(!v)return false
  const {sin,cos,abs}=Math
  const t=quiet?0:time,s=quiet?0:1
  const scale=size/Math.max(v.w,v.h)
  const leap=s*(travel*abs(sin(t*8.83))*.263+alert*.117)
  const rise=leap+(v.fly?.39+.113*sin(t*3.12)*s:0)
  const wiggle=.038*sin(t*2.81)+.033*sin(t*1.39)
  shadow(c,{x,y},size*.966,.87-rise*.47)
  c.save();c.translate(x,y-size*rise);c.scale(facing*v.face*scale,scale)
  c.rotate(s*(.024*sin(t*2.24)-.068*alert+.066*travel*cos(t*5.37)))
  c.translate(-v.w*.5,-v.h)
  c.drawImage(v.skin,0,0)
  for(const [i,m] of v.layers.entries()){
    const angle=m.type==='wing'?(i%2?-1:1)*(.05*sin(t*(v.fly?12.2:3.2))+.049*alert):
      m.type==='ear'?.026*sin(t*4.2)+.068*Math.pow(Math.max(0,cos(t*2.38)),13)+.04*alert:
      m.type==='tail'?wiggle+.026*travel:wiggle*.61+.035*alert
    c.save();c.translate(m.x,m.y);c.rotate(angle*s)
    c.drawImage(m.image,-m.x,-m.y);c.restore()
  }
  c.restore()
  return true
}
