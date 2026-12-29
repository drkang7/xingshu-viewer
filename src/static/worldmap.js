import {hasFoot,gate,ancient,searchPlaces,curiosities,pinned} from './atlasIndex.js'
import {$,S,h,btn,pic,tag,icon,on,emit,active,places,zone,where,tax,identity,limit,
  clamp,frac,hash,nights,select} from './core.js'
import {travel} from './scene.js'
import {gleam,star} from './effects.js'
import {projectMap,roadPath,terrainLabels} from './geography.js'
import {landmark,isShop,frontier} from './regions.js'

// Follow the official rings. A remote camera never changes the physical zone.
const tracked=()=>!!S.me.id&&!S.guest
const visited=id=>tracked()&&(id===S.zone||hasFoot(id)||S.d?.trail?.epoch===S.epoch&&S.d?.trail?.zones?.includes(id))
function danger(z){
  if(z.safety==='safe')return {kind:'guard',tag:'护持',label:'天道护持',color:'#72e8c3'}
  if(z.safety!=='wild'||!Number.isInteger(z.ring))return {kind:'unknown',tag:'待核',label:'危险等级未公布',color:'#bacdd4'}
  const high=z.ring>=4,tag='R'+z.ring+(high?'险':'野')
  return {kind:high?'peril':'field',tag,label:tag+(high?' · 深层绝地':' · 中近荒野'),color:high?'#ff7469':'#ffb064'}
}
let focusTrail=false
function updateTrail(){
  const b=root.querySelector('.trailMode')
  if(!b)return
  const list=all().filter(inScope)
  b.textContent='足迹 '+list.filter(z=>visited(z.id)).length+'/'+list.length
  b.setAttribute('aria-pressed',String(focusTrail))
  b.hidden=!tracked()
  field.classList.toggle('trailModeOn',tracked()&&focusTrail)
}
const root=$('atlas'),layers={road:true,portal:true,sect:false,heat:true}
const shortNames=new Map([['central','中州'],['north','北冥'],['east','东域'],['south','南疆']])
let selected='',scope='',zoom=1,canvas,c,frameId,field,scroll,info,placesLayer,topbar,regionTabs,chartTitle,zoomValue
let w=0,hgt=0,last=0,coords=new Map(),gates=[],edges=[],route=[],pan=null,blockedUntil=0
const all=()=>Object.values(S.world.zones||{})
const nums=id=>S.world.zone_counts?.[id]||{}
const present=id=>!!S.world.zones?.[id]?.id
const inScope=z=>scope==='frontier'?frontier.includes(z.id):!scope||z.domain===scope
const media=matchMedia('(max-width:880px)')
const shopsAt=id=>(S.world.actors||[]).filter(a=>isShop(a)&&a.zone_id===id)
export function holding(id){
  const controller=id===S.zone?S.d.zone?.controller:null
  if(controller)return {name:controller.org_name,rate:controller.fee_bps,org:controller.org_id,verified:true,place:controller.hall_name}
  const hall=places(id).find(p=>p.kind==='hall'&&p.owner_type==='org'&&!p.paused)
  if(!hall)return null
  return {name:identity(hall.owner_id),rate:hall.venue_fee_bps,org:hall.owner_id,verified:false,place:hall.name}
}
function drawEdge({from:a,to:b,curve},color,opacity,dash,lineWidth,t,show){
  const dx=b.x-a.x,dy=b.y-a.y
  const controlX=(a.x+b.x)/2-dy*curve,controlY=(a.y+b.y)/2+dx*curve
  c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(controlX,controlY,b.x,b.y)
  c.setLineDash(dash);c.lineDashOffset=-t*(dash.length?6:0)
  c.strokeStyle=color;c.globalAlpha=opacity;c.lineWidth=lineWidth;c.stroke()
  c.globalAlpha=1;c.setLineDash([])
  if(!show)return
  const p=frac(t*.135+Math.abs(dx)*.016),u=1-p
  const x=u*u*a.x+2*u*p*controlX+p*p*b.x,y=u*u*a.y+2*u*p*controlY+p*p*b.y
  gleam(c,x,y,12,12,color,.83);star(c,x,y,5,'#fff8d9',1)
}
function frame(ms){
  if(root.hidden)return
  frameId=requestAnimationFrame(frame)
  if(ms-last<40)return
  last=ms
  const t=ms/1000
  c.clearRect(0,0,w,hgt)
  for(const [id,p] of coords){
    const z=zone(id),wild=z.safety==='wild'
    const glow=danger(z).color
    const count=nums(id).players
    const R=layers.heat&&count!=null?30+Math.sqrt(count)*12:36
    gleam(c,p.x,p.y,R*1.7,R*1.15,glow,.18+.045*Math.sin(t+p.x))
    if(wild)gleam(c,p.x,p.y,80,65,glow,scope?.16:.08)
    if(layers.sect&&holding(id)){
      const color=['#ad80ff','#7bf2d7','#ffb781','#83c3ff','#f9a4d8'][hash(holding(id).org)%5]
      gleam(c,p.x,p.y,135,89,color,.42)
    }
  }
  if(layers.road)for(const e of edges){
    const focus=e.ids.includes(selected)
    drawEdge(e,e.route?'#ffe4a1':'#fddeac',e.route?1:focus?.9:scope?.52:.4,[],e.route?2.3:focus?1.75:1,t,e.route)
  }
  if(layers.portal)for(const gate of gates){
    const focus=gate.ids.includes(selected)
    drawEdge(gate,'#89eeff',focus?.85:.29,[6,6],focus?1.65:1,t,focus)
  }
  for(const [id,p] of coords){
    const me=id===S.zone,secret=gate()?.zone_id===id||ancient()?.entry_zone===id,hot=id===selected
    if(!me&&!secret&&!hot)continue
    const color=secret?'#d09aff':me?'#ffdf8d':'#a4ffed'
    if(me||secret){
      const beam=c.createLinearGradient(0,p.y-112,0,p.y)
      beam.addColorStop(0,color+'00');beam.addColorStop(1,color+'ee')
      c.beginPath();c.moveTo(p.x-13,p.y-112);c.lineTo(p.x+13,p.y-112);c.lineTo(p.x+1,p.y);c.lineTo(p.x-1,p.y);c.fillStyle=beam;c.fill()
      star(c,p.x,p.y-62+6*Math.sin(t*1.5),14,color,1)
    }
    const q=frac(t*.46)
    c.strokeStyle=color;c.lineWidth=1.35
    c.beginPath();c.ellipse(p.x,p.y,20+38*q,7+13*q,0,0,Math.PI*2);c.globalAlpha=.95-q*.92;c.stroke();c.globalAlpha=1
    gleam(c,p.x,p.y,39,36,color,.67)
  }
}
function nodes(){
  if(root.hidden||!field)return
  const list=all().filter(inScope)
  if(!list.length)return
  updateTrail()
  const compact=!scope&&list.length>24,small=media.matches
  // View extent follows the official coordinates. Scrolling is available on small
  // devices and when magnified, without forcing a giant page on desktop.
  const minW=compact?(layers.sect?1216:948):small?574:744
  const minH=compact?(layers.sect?824:631):small?440:482
  w=Math.round(Math.max(scroll.clientWidth,minW)*zoom)
  hgt=Math.round(Math.max(scroll.clientHeight,minH)*zoom)
  field.style.width=w+'px';field.style.height=hgt+'px'
  field.dataset.realm=shortNames.has(scope)?scope:'all'
  field.classList.toggle('detailed',!compact||zoom>=1.45)
  const tiny=compact&&zoom<1.45
  const ratio=Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(4800000/(w*hgt)))
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(hgt*ratio)){
    canvas.width=Math.floor(w*ratio);canvas.height=Math.floor(hgt*ratio)
    c.setTransform(ratio,0,0,ratio,0,0)
  }
  zoomValue.textContent=Math.round(zoom*100)+'%'
  const elements=[]
  const frag=document.createDocumentFragment()
  for(const z of list){
    const secret=gate()?.zone_id===z.id||ancient()?.entry_zone===z.id
    const name=h('span','mapName',z.name)
    const num=nums(z.id).players
    if(layers.heat&&num!=null)name.append(h('small','',num))
    const node=btn('mapNode '+(z.safety==='safe'?'safe':'wild')+(z.id===selected?' chosen':'')+
      (z.id===S.zone?' now':'')+(route.includes(z.id)?' along':''),z.name,()=>{
        if(performance.now()<blockedUntil)return
        if(z.id===selected&&node.matches(':focus-visible'))return
        choose(z.id,false)
      },h('span','geoDot',pic(landmark(z.id)),h('i')),name)
    const risk=danger(z),lit=visited(z.id)
    node.classList.toggle('miniRisk',compact&&zoom<=1.04)
    node.dataset.risk=risk.kind
    node.style.setProperty('--grade',risk.color)
    node.classList.toggle('lit',lit)
    node.classList.toggle('unlit',tracked()&&!lit)
    const note=z.name+' · '+risk.label+(tracked()?(lit?' · 已到访':' · 未记录到访'):'')
    node.title=note
    node.setAttribute('aria-label',note)
    node.append(h('span','riskSeal',risk.tag))
    if(lit)node.append(h('span','trailSeal','✓'))
    if(!S.playing&&S.spiritZone?.epoch===S.epoch&&S.spiritZone?.zone===z.id){
      node.classList.add('sp-located')
      node.title+=' · 器灵本人 '+new Date(S.spiritZone.at*1000).toLocaleTimeString('zh-CN',{hour12:false})
      node.append(h('span','sp-locator','我'))
    }
    node.setAttribute('aria-pressed',String(z.id===selected))
    if(secret)node.append(h('b','omen',ancient()?.entry_zone===z.id?'古境':'秘境'))
    if(pinned(z.id))node.append(h('span','geoFavorite','★'))
    if(layers.sect){
      const own=holding(z.id)
      if(own)node.append(h('span','geoLord',limit(own.name,tiny?4:7)+(own.rate!=null?' · '+tax(own.rate):'')))
    }
    if(z.id===S.zone)node.prepend(h('span','herePin',pic('portrait')))
    elements.push(node)
    frag.append(node)
  }
  placesLayer.replaceChildren(frag)
  const boxes=elements.map(n=>({
    w:Math.max(n.offsetWidth,tiny?59:small?62:81)+(n.classList.contains('now')?9:0),
    up:tiny?39:small?47:68,down:n.offsetHeight-(tiny?7:10)
  }))
  coords=projectMap(list,w,hgt,boxes)
  for(const [i,z] of list.entries()){
    const a=coords.get(z.id),node=elements[i]
    node.style.left=a.x+'px';node.style.top=a.y+'px'
  }
  const roads=new Set()
  edges=[];gates=[]
  for(const z of list)for(const id of z.neighbors||[]){
    if(!coords.has(id))continue
    const key=[id,z.id].sort().join('|')
    if(roads.has(key))continue
    roads.add(key)
    const j=route.indexOf(z.id),next=route.indexOf(id)
    const marked=j!==-1&&next!==-1&&Math.abs(j-next)===1
    const ids=marked&&next<j?[id,z.id]:[z.id,id]
    edges.push({from:coords.get(ids[0]),to:coords.get(ids[1]),curve:.037,ids,route:marked})
  }
  const seen=new Set()
  for(const p of S.world.places||[]){
    const a=p.zone_id,b=p.target_zone_id
    if(p.kind!=='portal'||p.paused||!coords.has(a)||!coords.has(b)||seen.has(a+'>'+b))continue
    gates.push({from:coords.get(a),to:coords.get(b),curve:-.184,ids:[a,b]});seen.add(a+'>'+b)
  }
}
function choose(id,panTo=true,refresh=false){
  if(!present(id))return
  const z=zone(id),safe=z.safety==='safe',counts=nums(id)
  if(!inScope(z)){scope=z.domain;zoom=1}
  const changed=selected!==id
  selected=id
  route=roadPath(S.world.zones,S.zone||active(),id)
  domains()
  nodes()
  if(panTo)center()
  const f=places(id),owner=holding(id),secret=gate()
  const group=new Map()
  const placeKind=new Map(Object.entries({hall:'山门',portal:'星门',venue:'会馆',cave:'洞府',stele:'石碑',garden:'药圃'}))
  for(const p of f){
    const k=placeKind.get(p.kind)||p.kind_name||'其他'
    group.set(k,(group.get(k)||0)+1)
  }
  const detail=h('div','folio',
    h('small','eyebrow',S.world.domains?.[z.domain]?.name||'山河风物',frontier.includes(id)?'　·　新域':''),
    h('div','titleRow',h('h2','',z.name),h('b','zoneRisk '+danger(z).kind,danger(z).label)),
    tracked()?h('small',visited(id)?'trailYes':'trailNo',visited(id)?'✓ 足迹已点亮':'未记录到访 · 远眺不点亮'):null,
    h('div','mapCosts',terrainLabels.get(z.terrain)||z.terrain||'',
      z.ring!=null?h('span','',z.ring===0?'中枢':'第 '+z.ring+' 环'):null,
      z.move_cost!=null?h('span','','基础耗精 '+z.move_cost):null),
    h('p','desc',z.desc||'此域暂无公开志载。'),
    h('div','geoNumbers',h('b','',counts.players??'—',h('small','','修士')),h('b','',counts.npcs??'—',h('small','','游历')),
      h('b','',shopsAt(id).length,h('small','','商号')),h('b','',f.length,h('small','','产业'))))
  if(f.length)detail.append(h('p','geoBrief',[...group].map(([k,n])=>k+' '+n).join('　')))
  if(owner)detail.append(h('p','domainInfo',owner.verified?'控脉　':'山门　',owner.name,h('br'),owner.verified?'矿税　':'挂牌费率　',tax(owner.rate)))
  if(secret?.zone_id===id)detail.append(h('p','anomaly',secret.title||'秘境开启',secret.remaining_min!=null?' · 余 '+secret.remaining_min+' 分':''))
  curiosities(detail,z,f,()=>choose(id,false,true))
  const gatesHere=f.filter(p=>p.kind==='portal'&&present(p.target_zone_id)&&!p.paused)
  if(gatesHere.length){
    detail.append(h('h3','','星门去向'),h('div','chips',gatesHere.map(p=>btn('chip mini',p.name,()=>choose(p.target_zone_id),where(p.target_zone_id)))))
  }
  if(shopsAt(id).length){
    detail.append(h('h3','','当地商号'),h('div','chips',shopsAt(id).map(p=>btn('chip mini',p.name,()=>emit('panel',{key:'detail',item:p})))))
  }
  const links=h('div','chips',...(z.neighbors||[]).filter(present).map(k=>btn('chip mini',where(k),()=>choose(k))))
  detail.append(h('h3','','相邻官道'),links)
  if(route.length>1){
    detail.append(h('h3','','从当前地域出发 · '+(route.length-1)+' 段'),h('p','routeList',route.map(v=>where(v)+' '+danger(zone(v)).tag).join(' → ')),
      h('small','subtle','途经最高第 '+Math.max(...route.map(k=>zone(k)?.ring||0))+' 环。仅按官道段数选路，未核算灵压或兽群威胁。'))
  }
  const actions=h('div','atlasActions titleRow',
    btn('chip solid',id===S.zone?'回到本尊':'远眺此境',()=>travel(id)),
    btn('chip',z.name+'的妖兽图鉴',()=>window.dispatchEvent(
      new CustomEvent('beast-guide',{detail:{zoneId:id}})),'查妖兽'))
  const k=S.phase==='night'&&nights.includes(id)?id+'_night':id
  const scrollY=info.scrollTop
  info.replaceChildren(pic(k,'picture'),detail,actions)
  if(refresh&&!changed)info.scrollTop=scrollY
  else info.scrollTop=0
}
function domains(){
  const counts=new Map()
  for(const z of all())counts.set(z.domain,(counts.get(z.domain)||0)+1)
  const options=[['','全境',all().length],...[...counts].map(([d,n])=>[d,shortNames.get(d)||limit(S.world.domains?.[d]?.name||d,5),n])]
  const extra=frontier.filter(present)
  if(extra.length)options.push(['frontier','新域',extra.length])
  const nav=options.map(([d,name,n])=>{
    const b=btn('realmTab'+(d===scope?' active':''),name,()=>{
      if(scope===d)return
      scope=d;zoom=1
      const next=[selected,S.zone].find(id=>present(id)&&inScope(zone(id)))||all().find(inScope)?.id
      if(next)choose(next)
    },name,h('small','',n))
    if(d==='frontier')b.classList.add('frontier')
    b.setAttribute('aria-pressed',String(scope===d))
    return b
  })
  regionTabs.replaceChildren(...nav)
  const picker=select(all().map(v=>[v.id,(visited(v.id)?'✓ ':'')+v.name+' · '+danger(v).tag]),selected,key=>choose(key),'择域')
  picker.classList.add('domainPicker')
  const seek=btn('mapSearch','查找地域、收藏和未点亮地标',()=>searchPlaces(choose,danger,visited),icon('find',15),'寻境')
  chartTitle.replaceChildren(h('small','','星 枢 仙 界　·　'+all().length+' 域'),h('h1','','山河星图'),h('span','mapSeek',picker,seek))
}
function controls(){
  topbar.replaceChildren(...Object.entries({road:'官道',portal:'星门',sect:'宗门',heat:'修士'}).map(([k,v])=>{
    const button=btn('legend '+k+(layers[k]?' selected':''),v,()=>{layers[k]=!layers[k];controls();nodes()},h('i'),v)
    button.setAttribute('aria-pressed',String(layers[k]));return button
  }))
}
function center(){
  const p=coords.get(selected)
  if(p)scroll.scrollTo({left:p.x-scroll.clientWidth/2,top:p.y-scroll.clientHeight/2,behavior:'instant'})
}
function attachPinch(view,scale){
  let pinch=0
  const dist=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)
  view.addEventListener('touchstart',e=>{pinch=e.touches.length===2?dist(e):0},{passive:true})
  view.addEventListener('touchmove',e=>{
    if(e.touches.length!==2||!pinch)return
    e.preventDefault()
    const delta=dist(e),bounds=view.getBoundingClientRect(),[a,b]=e.touches
    if(Math.abs(delta-pinch)<2)return
    scale(delta/pinch,(a.clientX+b.clientX)/2-bounds.left,(a.clientY+b.clientY)/2-bounds.top)
    pinch=delta;blockedUntil=performance.now()+230
  },{passive:false})
  view.addEventListener('touchend',()=>{pinch=0},{passive:true})
}
function magnify(factor,x=scroll.clientWidth/2,y=scroll.clientHeight/2){
  const next=clamp(zoom*factor,.72,3.6)
  if(next===zoom)return
  const p=(scroll.scrollLeft+x)/w,q=(scroll.scrollTop+y)/hgt
  zoom=next;nodes()
  scroll.scrollTo({left:p*w-x,top:q*hgt-y,behavior:'instant'})
}
let updateLocator=()=>{}
on('spiritPosition',()=>updateLocator());on('world',()=>updateLocator())
function controlsForView(){
  zoomValue=btn('','复位星图',()=>{zoom=1;nodes();center()},'100%')
  const motion=h('div','chartScale',btn('','缩小星图',()=>magnify(.8),icon('minus',16)),zoomValue,
    btn('','放大星图',()=>magnify(1.25),icon('plus',16)),btn('',S.guest?'返回观景地':'定位本尊',()=>{zoom=1;choose(S.zone||active())},icon('focus',16),S.guest?'观景地':'本尊'))
  const centerSelf=btn('sp-recenter','定位我的器灵，不改变观景足迹',()=>{
    if(!S.playing&&S.spiritZone?.epoch===S.epoch&&present(S.spiritZone.zone))choose(S.spiritZone.zone)
  },'我')
  const updateSelf=()=>{centerSelf.hidden=S.playing||!S.spiritZone||S.spiritZone.epoch!==S.epoch}
  updateSelf();updateLocator=updateSelf;motion.append(centerSelf)
  attachPinch(scroll,magnify)
  scroll.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
    const r=scroll.getBoundingClientRect()
    if(!e.deltaY)return
    e.preventDefault()
    magnify(Math.exp(-clamp(e.deltaY,-135,135)*.0019),e.clientX-r.left,e.clientY-r.top)
  },{passive:false})
  scroll.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'||e.button!==0)return
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:scroll.scrollLeft,top:scroll.scrollTop}
  })
  scroll.addEventListener('pointermove',e=>{
    if(!pan||pan.id!==e.pointerId||!e.buttons)return
    const dx=e.clientX-pan.x,dy=e.clientY-pan.y
    if(!pan.active&&Math.hypot(dx,dy)<5)return
    if(!pan.active){pan.active=true;scroll.setPointerCapture(e.pointerId);scroll.classList.add('dragging')}
    scroll.scrollLeft=pan.left-dx;scroll.scrollTop=pan.top-dy
  })
  const finish=()=>{if(pan?.active)blockedUntil=performance.now()+180;pan=null;scroll.classList.remove('dragging')}
  scroll.addEventListener('pointerup',finish)
  scroll.addEventListener('pointercancel',finish)
  scroll.addEventListener('lostpointercapture',finish)
  return motion
}
export function openMap(id=active()){
  if(!present(id))return
  if(!root.hidden){choose(id);return}
  emit('closeAll')
  root.hidden=false;document.body.classList.add('map-view');emit('map',true)
  selected=id;zoom=1;scope=media.matches&&all().length>24?zone(id).domain:''
  topbar=h('div','layers');controls()
  chartTitle=h('div','mapTitle')
  regionTabs=h('nav','realmTabs')
  regionTabs.setAttribute('aria-label','山河分境')
  const header=h('header','mapHeading',chartTitle,regionTabs,topbar,
    btn('orb','收起星图',()=>emit('closeAll'),icon('close')))
  canvas=h('canvas','lines');c=canvas.getContext('2d')
  placesLayer=h('div','mapSpots')
  field=h('div','geoSurface',canvas,placesLayer)
  scroll=h('div','mapScroll',field)
  info=h('aside','gazette')
  const trail=btn('trailMode','突出已点亮的足迹 · 仅记录实际到访，远眺不计',()=>{focusTrail=!focusTrail;updateTrail()},'足迹')
  const legend=h('footer','mapFoot',h('span','riskKey guard','护持'),h('span','riskKey field','R0–3 野'),
    h('span','riskKey peril','R4+ 险'),trail,
    h('span','subtle',tracked()?'✓ 已到访　暗色未记录':'按环级划分'),controlsForView())
  root.replaceChildren(header,scroll,info,legend)
  choose(id);center();frameId=requestAnimationFrame(frame)
}
function hide(){
  if(root.hidden)return
  cancelAnimationFrame(frameId);pan=null
  root.hidden=true;document.body.classList.remove('map-view');emit('map',false)
}
on('closeAll',hide)
on('reset',()=>{hide();focusTrail=false;root.replaceChildren()})
on('atlasPins',()=>{if(!root.hidden)choose(selected,false,true)})
on('toggleMap',()=>root.hidden?openMap():hide())
on('gazette',openMap)
on('world',()=>{if(!root.hidden)choose(present(selected)?selected:active(),false,true)})
on('me',()=>{if(!root.hidden)choose(selected,false,true)})
window.addEventListener('resize',()=>{if(!root.hidden){nodes();center()}})

on('spiritPosition',()=>{if(!root.hidden)nodes()})
