// A local portrait gallery. It never changes the live roster, location or battle state.
import {S,h,btn,compatible,icon,on,artReady,clamp,COMPANION,look,hasPeer,limit,identity} from './core.js'
import {Rig} from './rig.js'
import {paintPortrait} from './portrait.js'

const names={cat:'本尊',pair:'月下并肩',whale:'道友'}
const sequence=['cat','pair','whale']
const dialog=h('dialog','portraitGallery')
dialog.setAttribute('aria-label','人物绘卷')
const mark=h('div','portraitCaption')
const under=h('canvas','portraitUnder'),fig=h('canvas','portraitActors'),over=h('canvas','portraitOver')
const base=under.getContext('2d',{willReadFrequently:compatible||undefined}),lights=over.getContext('2d',{willReadFrequently:compatible||undefined})
const close=btn('orb','合上绘卷',()=>dialog.close(),icon('close',22))
const mode=btn('orb','隐去题字',()=>toggleInk(),icon('hide',20))
const lens=btn('orb','近看神情',()=>toggleLens(),icon('near',21))
lens.setAttribute('aria-pressed','false')
const hint=h('span','portraitHint')
const options=h('nav','portraitOptions',sequence.map(k=>btn('',names[k],()=>choose(k),names[k])))
const header=h('div','portraitHeader',h('span','','星枢仙界　／　人物绘卷'),lens,mode,close)
const sea=h('img','portraitSea')
sea.alt=''
dialog.append(sea,under,fig,over,mark,hint,options,header)
document.body.append(dialog)
let rig,view='whale',loop=0,last=0,W=0,H=0,anchor=0,z=0,dest=0,panX=0,panY=0,sx=0,sy=0
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const drawKeys=()=>{
  return [look(),look(true)]
}
function resize(){
  W=dialog.clientWidth;H=dialog.clientHeight
  if(!W||!H||!rig)return
  const d=Math.min(2,devicePixelRatio,Math.sqrt(3456000/(W*H)))
  rig.resize(W,H,d)
  for(const ctx of [base,lights]){
    ctx.canvas.width=Math.round(W*d);ctx.canvas.height=Math.round(H*d)
    ctx.setTransform(d,0,0,d,0,0)
  }
}
function choose(k){
  if(!sequence.includes(k))return
  delete dialog.dataset.pose
  const was=view
  view=k
  stopContact();drag=pinch=null;fingers.clear()
  sx=sy=panX=panY=0
  rig.players.leave()
  if(was!==view)rig.players.clear()
  z=dest
  hint.textContent='轻触画中人'+'　·　'+(matchMedia('(pointer:coarse)').matches?'双指近看':'滚轮近看')
  dialog.dataset.view=k
  const whale=k==='whale',pair=k==='pair'
  const shownName=pair?names.pair:limit(whale?identity(COMPANION):S.me.name||'人物写意',12)
  mark.replaceChildren(h('span','',pair?limit(S.me.name,8)+'　与　'+limit(identity(COMPANION),8):whale?'关注道友':'观景形象'),
    h('strong','',shownName))
  for(const [i,b] of [...options.children].entries()){
    const chosen=sequence[i]===k
    b.setAttribute('aria-pressed',String(chosen));b.tabIndex=chosen?0:-1
    if(chosen)b.focus({preventScroll:true})
  }
  anchor=performance.now()
  if(!(reduce.matches||S.calm)){
    rig.node.animate([{opacity:.08},{opacity:1}],{duration:480,easing:'ease-out'})
    mark.animate([{opacity:0},{opacity:1}],{duration:640})
  }
}
function toggleInk(){
  const pure=dialog.classList.toggle('unlettered')
  mode.setAttribute('aria-label',pure?'恢复题字':'隐去题字')
  mode.title=pure?'恢复题字':'隐去题字'
  if(pure)dialog.focus({preventScroll:true})
  else options.querySelector('button[aria-pressed="true"]')?.focus({preventScroll:true})
}
function setZoom(n,center=false){
  dest=clamp(n,0,1.42)
  if(center||dest<.06)panX=panY=0
  const close=dest>.3
  if(close!==lens.classList.contains('active')){
    lens.classList.toggle('active',close)
    lens.title=close?'退回全身':'近看神情'
    lens.setAttribute('aria-label',lens.title);lens.setAttribute('aria-pressed',String(close))
    lens.replaceChildren(icon(close?'far':'near',21))
  }
  dialog.classList.toggle('framed',dest>.2)
}
function toggleLens(){setZoom(dest>.3?0:1,true)}
function render(now){
  if(!dialog.open)return
  loop=requestAnimationFrame(render)
  if(document.hidden||!W||!H||now-last<((reduce.matches||S.calm)?160:13.3))return
  const dt=Math.min(.083,(now-last)/1000)
  last=now
  const t=(reduce.matches||S.calm)?2:now/1000,s=(reduce.matches||S.calm)?1:clamp((now-anchor)/580,0,1)
  const k=(reduce.matches||S.calm)?1:1-Math.exp(-dt*9.4)
  z+=(dest-z)*k
  sx+=(panX-sx)*(drag?.pan?.84:k);sy+=(panY-sy)*(drag?.pan?.84:k)
  if(Math.abs(z-dest)<.003)z=dest
  paintPortrait({base,lights,rig,W,H,view,arts:drawKeys(),ids:[S.me.id||'cat',COMPANION],
    t,zoom:z,panX:sx,panY:sy,entry:1-(1-s)**3})
  if(s>.99)dialog.dataset.pose=view
  const state=z===dest?(z>.3?'near':'full'):'moving'
  if(dialog.dataset.lens!==state)dialog.dataset.lens=state
}
function step(i){if(hasPeer())choose(sequence[(sequence.indexOf(view)+i+3)%3])}
document.addEventListener('keydown',e=>{
  if(!dialog.open||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
  }
  if(e.key.toLowerCase()==='z'&&!e.repeat){e.preventDefault();toggleLens()}
  if(e.key==='+'||e.key==='='){e.preventDefault();setZoom(dest+.2)}
  if(e.key==='-'){e.preventDefault();setZoom(dest-.2)}
  if(e.key==='0'){e.preventDefault();setZoom(0,true)}
  if(e.key.toLowerCase()==='h'&&!e.repeat)toggleInk()
  if(e.key.toLowerCase()==='p'||e.key==='Escape'){
    e.preventDefault();e.stopPropagation();dialog.close()
  }
},true)
const fingers=new Map()
let drag=null,pinch=null
function stopContact(){
  const b=drag?.hit?.a.brain
  return b?.release()||false
}
function span(){
  const [a,b]=fingers.values()
  return Math.max(.01,Math.hypot(b.x-a.x,b.y-a.y))
}
dialog.addEventListener('wheel',e=>{
  e.preventDefault()
  setZoom(dest-clamp(e.deltaY*(e.deltaMode===1?14:1),-210,210)*.00167)
},{passive:false})
dialog.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('button'))return
  dialog.setPointerCapture(e.pointerId)
  const x=e.clientX,y=e.clientY
  fingers.set(e.pointerId,{x,y})
  if(fingers.size>=2){stopContact();pinch={dist:span(),z:dest};drag=null;return}
  const hit=rig?.players.hit(x,y)
  drag={x,y,panX,panY,pan:dest>.16&&(!hit||!['head','hair','tip','tail','middle','leftEar','rightEar','pin','jewel'].includes(hit.part)),hit}
  rig?.players.pointer(x,y,false,true)
  if(hit&&!(reduce.matches||S.calm)&&(hit.zone!=='touch'||['head','hair','jewel','pin','locks'].includes(hit.part))){
    const side=hit.part==='leftEar'?-1:hit.part==='rightEar'?1:Math.sign(hit.dx)||1
    hit.a.brain.hold(hit.zone,hit.dx,hit.dy,side)
  }
}
dialog.onpointermove=e=>{
  if(!rig||e.target.closest('button'))return
  const x=e.clientX,y=e.clientY
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x,y})
  if(fingers.size>=2&&pinch){
    setZoom(pinch.z+Math.log(span()/pinch.dist)*.79)
    return
  }
  if(drag?.pan){
    panX=clamp(drag.panX+x-drag.x,-W*1.4,W*1.4)
    panY=clamp(drag.panY+y-drag.y,-H*4,H)
    return
  }
  if(drag?.hit&&Math.hypot(x-drag.x,y-drag.y)>10)stopContact()
  const part=rig.players.pointer(x,y,false,!!drag)
  dialog.classList.toggle('nearSoul',!!part)
}
dialog.onpointerleave=()=>{rig?.players.leave();dialog.classList.remove('nearSoul')}
dialog.onpointerup=e=>{
  if(!fingers.delete(e.pointerId))return
  if(!fingers.size){
    if(pinch&&dest<.2)setZoom(0,true)
    pinch=null
  }
  if(!drag)return
  const consumed=stopContact()
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.pan&&!drag.hit&&Math.abs(dx)>58&&Math.abs(dx)>1.52*Math.abs(dy))step(dx>0?-1:1)
  else if(!consumed&&Math.hypot(dx,dy)<10){
    const active=rig?.players.pointer(e.clientX,e.clientY,true)
    if(!active&&dialog.classList.contains('unlettered'))toggleInk()
  }
  drag=null
}
dialog.onpointercancel=e=>{fingers.delete(e.pointerId);stopContact();drag=pinch=null;rig?.players.leave()}
dialog.onlostpointercapture=e=>{if(fingers.has(e.pointerId))dialog.onpointercancel(e)}
document.addEventListener('visibilitychange',()=>{if(dialog.open&&document.hidden){
  stopContact();drag=pinch=null;fingers.clear();rig?.players.leave()
}})
dialog.addEventListener('close',()=>{
  S.gallery=false;cancelAnimationFrame(loop);setZoom(0,true);z=sx=sy=0;fingers.clear();drag=pinch=null
  window.removeEventListener('resize',resize)
  rig?.release()
  under.width=under.height=over.width=over.height=1
  sea.removeAttribute('src')
  W=H=0
  delete dialog.dataset.pose;delete dialog.dataset.loaded;delete dialog.dataset.lens
  if(dialog.classList.contains('unlettered'))toggleInk()
})
on('reset',()=>dialog.close())
on('gallery',k=>{
  if(dialog.open)return
  for(const [i,b] of [...options.children].entries())b.hidden=i>0&&!hasPeer()
  if(!hasPeer())k='cat'
  S.gallery=true
  sea.src='/static/art/museSea.webp'
  dialog.showModal()
  if(!rig)rig=new Rig(fig,{flat:compatible})
  window.addEventListener('resize',resize)
  resize();choose(k)
  Promise.all([...drawKeys().map(artReady),sea.decode().catch(()=>null)]).then(()=>{
    if(dialog.open)dialog.dataset.loaded='yes'
  })
  last=0;loop=requestAnimationFrame(render)
})
