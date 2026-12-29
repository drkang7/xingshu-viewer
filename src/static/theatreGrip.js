// First-person grip, in the portrait's native coordinates. The forearm,
// bracelet and fingers keep the original joint transforms. Equipment is
// rigid, rotating around the palm instead of distorting the camera image.
import {drawMounted} from './theatreDancer.js'
import {env} from './theatrePoses.js'

const {cos,sin,atan2}=Math
const heavy=new Set(['axe','warhammer'])
const long=new Set(['spear','ice_spear','halberd','sky_halberd'])
const edge=atan2(-376,-778)
export function gripType(m){
  if(!m||m.key==='bow')return ''
  return heavy.has(m.key)?'hammer':long.has(m.key)?'spear':'sword'
}
// Translate the elbow back before a thrust. A heavy head first goes up,
// drops through the strike, then settles under its own weight.
export function gripArc(type,u,guard){
  const lift=env(u,.047,.267,.331,.49)
  const fall=env(u,.511,.614,.685,.957)
  const settle=env(u,.71,.82,.855,.982)
  const turn=guard?.36*lift+.12*fall:
    type==='hammer'?.782*lift-.242*fall+.092*settle:
    type==='spear'?-.102*lift-.028*fall:.191*lift-.151*fall
  const reach=type==='spear'?1050:type==='hammer'?798:864
  const heading=edge+turn
  return {type,heading,reach,x:801+cos(heading)*reach,y:397+sin(heading)*reach}
}
let sleeve,workGlove
// Retain the closed fist and sword knot. Quillons in the new equipment
// plate start beyond the hand. A short ferrule meets the old handle.
function fingers(){
  return sleeve??=new Path2D('M751 328 L748 354 Q720 367 717 409 L731 418 L726 481 L795 514 L736 554 L480 608 L366 971 H1468 V-54 H794 Z')
}
// A closed hand for the bow and workshop. The implement passes under
// the fingers, without the sword tassel hanging below a brush or bow.
export function clampPalm(c,sheet,bone,k){
  const t=c.getTransform()
  c.scale(k,k);c.translate(-sheet.W,-sheet.H)
  c.transform(bone.c,bone.s,-bone.s,bone.c,bone.x,bone.y)
  workGlove??=new Path2D('M751 328 L752 365 Q736 374 733 409 L724 423 L728 479 L811 504 L828 490 L851 473 L915 504 L891 556 L893 792 L760 964 H1468 V-76 H790 Z')
  c.clip(workGlove);c.setTransform(t)
}
function haft(c,x,w,brown){
  const g=c.createLinearGradient(0,-w,0,w)
  const colors=brown?['#321c0c','#804827','#e4a75c','#865126','#301a09']:['#1f160c','#83673a','#fff1a9','#a17d42','#392212']
  colors.forEach((v,i)=>g.addColorStop(i*.25,v))
  c.fillStyle=g
  c.beginPath()
  c.moveTo(11,-w);c.lineTo(x,-w*.61);c.lineTo(x,w*.61);c.lineTo(11,w)
  c.closePath();c.fill()
  for(let i=61;i<x-10;i+=132){
    c.save();c.translate(i,0)
    const h=w*(1.09-i/x*.36)
    c.fillStyle='#392716';c.fillRect(-6,-h,15,h*2)
    c.fillStyle='#dfbf75';c.fillRect(-4,-h,3,h*2);c.fillRect(3,-h,4,h*2)
    c.restore()
  }
}
// Called inside the current wrist transform. If the sheet has not decoded
// yet the untouched original is available for that frame.
export function paintGrip(c,sheet,bone,k,m,arc){
  const t=c.getTransform()
  c.save()
  c.scale(k,k)
  c.translate(-sheet.W,-sheet.H)
  c.transform(bone.c,bone.s,-bone.s,bone.c,bone.x,bone.y)
  c.translate(801,397)
  c.rotate(arc.heading)
  const staff=arc.type==='spear',axe=arc.type==='hammer'
  const part=axe?.514:staff?.665:1
  const offset=arc.reach*(1-part)
  // Occlude the short butt end with the wrapped handle in the palm.
  c.save()
  c.beginPath();c.rect(offset?17:55,-720,1490,1440);c.clip()
  if(offset)haft(c,offset+68,axe?27:20,axe)
  c.translate(offset,0)
  const ready=drawMounted(c,m,arc.reach*part)
  c.restore()
  c.restore()
  if(!ready)return false
  c.scale(k,k)
  c.translate(-sheet.W,-sheet.H)
  c.transform(bone.c,bone.s,-bone.s,bone.c,bone.x,bone.y)
  c.clip(fingers())
  c.setTransform(t)
  return true
}
