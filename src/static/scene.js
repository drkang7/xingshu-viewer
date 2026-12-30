import {$,S,compatible,btn,icon,pic,src,h,on,emit,hash,clamp,asset,artReady,toast,plain,ugc,limit,COMPANION,look,zone,where,active,local,
  here,people,shops,vista,places,pools,inside,shelter,painting,equipped,bond,eventKind,kinds,nights,zones} from './core.js'
import {vistaSlot} from './vista.js'
import {Rig} from './rig.js'
import {Performer,rest} from './motion.js'
import {warmHand,drawEye} from './theatreEye.js'
import {gleam,climate,breeze,aura,link,spectacle,showEvent,endReplay} from './effects.js'
import {enqueue,peek} from './data.js'
import {landscape} from './interior.js'
import {Theatre,rememberCast} from './theatre.js'
import {StageOutput} from './theatreStage.js'
import {prepareMovie} from './theatreMovie.js'
import {drawProp,makeProp,meditationSeat,warmFurnishings} from './theatreRoom.js'
import {activityContacts,classify,compose} from './theatreEvents.js'
import {nearbyAction} from './theatreWords.js'
import {inExchange} from './eventLedger.js'
import {drawWild,wildSprite} from './theatreWild.js'
import {wornPet,companion,petVoice} from './theatrePets.js'
import {dressRoom,fitSuit} from './theatreDancer.js'
import {occupation,Activity} from './theatreRest.js'
import {paintGround} from './theatreRites.js'
const {sin,cos}=Math
const cam={dx:0,dy:0,tx:0,ty:0,zoom:1,tz:1,wind:0,follow:'',mx:0,my:0}
const stage=$('scene'),light=$('light'),effects=$('effects'),under=light.getContext('2d',{willReadFrequently:compatible||undefined}),over=effects.getContext('2d',{willReadFrequently:compatible||undefined})
const rig=new Rig($('souls'),{flat:compatible})
const director=new Theatre()
const pastime=new Activity()
const capture=new StageOutput()
// Subscriptions share one reusable canvas. Copy it in the callback to
// retain an individual frame, then dispose when recording stops.
export function observeStage(fn,due){return capture.subscribe(fn,due)}
export async function takeMovie(ev,options){
  // Preserve current appearances, but never reserve a live costume while
  // resolving an actor who appears only in a historical event.
  const wardrobe=new Map(appearance)
  return prepareMovie(ev,p=>actorArt(p,0,wardrobe),options)
}
const pos=new Map(),bubbles=[],points=new Map(),timing=[]
function profileFrame(now){
  const span=last?now-last:0
  if(span>350||span<=0)timing.length=0
  else timing.push(span)
  if(timing.length===90){
    const sorted=timing.slice().sort((a,b)=>a-b)
    stage.dataset.fps=(90000/timing.reduce((sum,x)=>sum+x,0)).toFixed(1)
    stage.dataset.frameP95=sorted[85].toFixed(1)
    stage.dataset.renderer=rig.gl?'WebGL 2':'Canvas 2D'
    timing.length=0
  }
}
let W=0,H=0,D=1,wide=0,bgW=0,bgH=0,lastKey='',built='',anim=0,rendering=true,board=[]
let sequence=0,small=false,last=0,hovered='',lastHtml=0,isDrag=false,hold=null
const propArt={portal:1,stele:0,garden:3,hall:8,venue:2,cave:2,pool:4,resource:6,array:7,ground:5}
const propNames={shop:'商号',portal:'星门',stele:'碑林',garden:'药圃',hall:'山门',venue:'亭台',cave:'洞府',room:'内室',shelter:'避险堂',pool:'灵池',resource:'矿脉',array:'大阵',ground:'落物'}
const animalArt=p=>{
  const name=p.name||''
  return /猿|猴/.test(name)?0:/狼|狐/.test(name)?1:/鹿|麒|冰魄/.test(name)?2:/鸟|鹰|凤|鹤|雀/.test(name)?3:/蛟|蛇|蟒/.test(name)?4:/蝎|蛛|甲|虫/.test(name)?5:/虎|豹/.test(name)?6:/龙/.test(name)?7:8
}
export function actorArt(p,index=0,wardrobe=appearance){
  if(p.id===S.me.id)return look()
  if(p.id===COMPANION)return look(true)
  if(p.kind==='npc')return 'npc'+(/掌柜|商/.test(p.name)?3:/药|医/.test(p.name)?1:/守|卫/.test(p.name)?2:0)
  if(p.kind==='beast'||p.type==='beast')return /狐/.test(p.name)?'fox':'beasts'+animalArt(p)
  return cast(p.id,p.gender,wardrobe)
}
const appearance=new Map()
const extras=['people','visitors','guests','adepts','crowd'].flatMap(k=>[0,1,2,3].map(i=>k+i))
function cast(id,gender,wardrobe=appearance){
  const choices=extras.filter(k=>{
    if(k===look()||k===look(true))return false
    const female=['people1','people3','crowd1','crowd3','guests1','guests3','adepts1','visitors1','visitors3'].includes(k)
    return gender==='female'?female:gender==='male'?!female:true
  })
  const current=wardrobe.get(id)
  if(current&&choices.includes(current))return current
  const avail=choices.filter(k=>![...wardrobe.values()].includes(k))
  const pool=avail.length?avail:choices
  const result=pool[hash(id)%pool.length]
  wardrobe.set(id,result)
  return result
}
function color(p){
  const name=p.realm||''
  return /元婴|化神|渡劫/.test(name)?'#ff98d3':/金丹/.test(name)?'#ffc954':/筑基/.test(name)?'#9bbaff':/炼气/.test(name)?'#a7ffdc':null
}
export function objects(){
  const out=places().map(x=>({...x,typeKey:x.kind}))
  for(const shop of shops(active()))out.push({...shop,typeKey:'shop'})
  if(local()){
    for(const x of here().arrays||[])out.push({...x,typeKey:'array'})
    for(const x of here().ground||[])out.push({...x,typeKey:'ground'})
  }
  for(const x of pools()){
    if(x.type==='beast')continue
    const typeKey=x.place_id?'garden':/泉|池|水/.test(x.name)?'pool':'resource'
    out.push({...x,typeKey})
  }
  return out
}
export function material(p){
  const k=p.typeKey||p.kind
  if(k==='shop')return 'counter'
  const index=Object.hasOwn(propArt,k)?propArt[k]:2
  return 'props'+index
}
// Each marker follows a real ledge on its own painting, including remote views.
const landings={
  spirit_market:{portal:[-.35,.68,.14],stele:[.397,.83,.138],garden:[-.245,.794,.084],venue:[.267,.608,.105],cave:[-.175,.646,.11]},
  central_plaza:{portal:[-.351,.704,.141],stele:[.335,.689,.133],garden:[.27,.769,.09],venue:[.391,.63,.146]},
  tea_house:{portal:[-.358,.775,.128],stele:[.363,.807,.132],garden:[.309,.738,.094],venue:[.406,.67,.11]},
  herb_garden:{portal:[-.32,.76,.148],stele:[.298,.766,.137],garden:[.207,.835,.118],venue:[.357,.661,.12]},
  alchemy_hall:{portal:[-.376,.714,.17],stele:[.342,.715,.134],garden:[.273,.806,.125],venue:[.379,.586,.116]},
  qingyun_gate:{portal:[-.323,.711,.141],stele:[.28,.755,.12],venue:[.337,.634,.116]},
  azure_sword_peak:{portal:[-.329,.698,.17],stele:[.296,.77,.135],hall:[-.422,.699,.168],venue:[.371,.716,.15]},
  spirit_valley:{portal:[-.355,.774,.157],stele:[.334,.772,.135],hall:[-.408,.673,.135],venue:[.394,.675,.135]},
  ancient_sword_tomb:{portal:[-.346,.755,.15],stele:[.346,.763,.13],hall:[-.406,.698,.147],venue:[.398,.67,.138]},
  craft_valley:{portal:[-.329,.714,.155],stele:[.324,.726,.149],hall:[-.413,.662,.125],venue:[.394,.64,.145]},
  sunken_port:{portal:[-.362,.734,.148],stele:[-.246,.796,.14],venue:[-.417,.61,.12]},
  misty_forest:{portal:[-.316,.741,.15],stele:[.317,.758,.136],hall:[-.411,.704,.154],venue:[.397,.68,.161]},
  abyss_ruins:{portal:[-.315,.782,.167],stele:[.361,.775,.15],hall:[-.413,.731,.155],venue:[.382,.683,.115]},
  tribulation_altar:{portal:[-.298,.756,.159],stele:[.331,.751,.142],venue:[.405,.77,.127]}
}
const roomId=v=>v?.id||v||''
const currentRoom=()=>local()?roomId(S.d.zone?.inside):''
function nearby(p,room){
  if(!room)return true
  const at=roomId(p.in||p.inside||p.place_id||p.in_place_id)
  return at===room||at===true||p.same_place===true
}
function displayObject(p,room){
  if(!room)return true
  if((p.typeKey==='array'||p.typeKey==='ground')&&!roomId(p.in||p.inside||p.place_id||p.in_place_id))
    return p.same_place!==false
  if(p.id===room||roomId(p.parent_id)===room||nearby(p,room))return true
  const entry=inside()||S.detail.get(room)
  if(entry&&entry.parent_id===p.id)return true
  return false
}
function layout(){
  if(!active())return
  const list=[]
  const room=currentRoom()
  if(room)warmFurnishings()
  const all=people().filter(p=>p.id&&p.id!==S.me.id&&nearby(p,room))
  stage.dataset.interior=room?'yes':'no'
  const whale=all.find(p=>p.id===COMPANION)
  const rest=all.filter(p=>p!==whale)
  const me=local()&&S.me.id
  const paired=!!(me&&whale)
  const closePair=paired&&small&&W<H
  if(me){
    list.push({data:S.me,id:S.me.id,kind:'actor',main:true,art:actorArt(S.me),
      u:closePair?-Math.min(.093,W*.18/wide):paired?-.088:0,v:small?.715:.826,size:S.me.cult?.388:.408})
  }
  if(whale)list.push({data:whale,id:whale.id,kind:'actor',whale:true,art:look(true),
    u:closePair?Math.min(.098,W*.194/wide):paired?.098:.175,v:small?.703:.803,size:.383})
  rest.sort((a,b)=>Number(b.in===S.d.zone?.inside)-Number(a.in===S.d.zone?.inside)||hash(a.id)-hash(b.id))
  // Foreground left empty around the heroine. People farther across the zone
  // stand on successively deeper terraces. Never duplicate actors to fill space.
  const slots=[
    [-.219,.749,.186],[.213,.737,.186],[-.267,.699,.141],[.285,.694,.151],
    [.152,.694,.145],[-.158,.688,.147],[-.36,.665,.13],[.362,.669,.128],
    [-.105,.659,.103],[.099,.665,.113],[-.333,.709,.115],[.324,.718,.113]
  ]
  const cells=Math.max(7,Math.ceil((rest.length-12)/4))
  const middle=active()==='taixu_leyline'?.622:.594
  for(const id of appearance.keys())if(!rest.some(x=>x.id===id))appearance.delete(id)
  rest.forEach((p,i)=>{
    const n=hash(p.id)
    const j=Math.max(0,Math.floor((i-12)/2)),row=Math.floor(j/cells)
    let [u,v,size]=slots[i]||[(i%2?1:-1)*(.094+(j%cells+.25*(row%2))*.292/(cells-1)),
      middle-.021*row,.086-.012*row]
    if(small){u*=.77;v-=.064;size*=.9}
    if(room){u*=.93;v+=.035;size*=1.13}
    if(i>=12)v+=.013*sin(3.75*i)
    if(paired&&i>=4&&Math.abs(u)<.164)u+=u>0?.058:-.058
    list.push({data:p,id:p.id,kind:'actor',art:actorArt(p,i),u:u+(n%11-5)*.0017,v:v+(n%7-3)*.003,size:Math.max(.049,size)})
  })
  const remote=vista()
  // Slots represent a public headcount; keep them out of the roster and requests.
  stage.dataset.vista=String(remote?.slots||0)
  stage.dataset.wanderers=String(remote?.npcSlots||0)
  if(remote){
    const offset=hash(active())%extras.length
    for(let i=0;i<remote.slots;i++){
      const point=vistaSlot(i,active(),small,!!whale,W/H)
      list.push({...point,kind:'vista',id:'@vista/'+active()+'/'+i,
        data:remote,art:extras[(offset+i*7)%extras.length]})
    }
    for(let j=0;j<remote.npcSlots;j++){
      const point=vistaSlot(remote.slots+j,active(),small,!!whale,W/H)
      const art=j<4?'npc'+((offset+j)%4):extras[(offset+7*(remote.slots+j-4))%extras.length]
      list.push({...point,kind:'vista',wanderer:true,id:'@roaming/'+active()+'/'+j,data:remote,art})
    }
  }
  const beasts=pools().filter(p=>p.type==='beast'&&(p.stock??p.available??1)>0&&nearby(p,room))
  beasts.forEach((p,i)=>list.push({data:p,id:p.id,kind:'beast',art:actorArt(p),u:[.307,-.316,-.38,.39][i%4],v:.753-(i%3)*.012,size:.116}))
  const groups=new Map()
  for(const p of objects()){
    if(!displayObject(p,room))continue
    if(!groups.has(p.typeKey))groups.set(p.typeKey,[])
    groups.get(p.typeKey).push(p)
  }
  const anchors={shop:[.311,.798,.132],portal:[-.306,.615,.155],stele:[.331,.604,.143],garden:[.236,.648,.125],hall:[-.398,.646,.125],
    venue:[.394,.625,.137],cave:[-.217,.61,.142],array:[-.201,.776,.116],resource:[.409,.76,.112],pool:[-.403,.721,.1],ground:[.27,.767,.08]}
  for(const [k,items] of groups){
    const p=items.find(x=>x.stock!=null)||items[0]
    const area=Object.hasOwn(landings,painting())?landings[painting()]:null
    const anchored=area&&Object.hasOwn(area,k)?area[k]:null
    const prop=makeProp(k,p,items,room,painting())
    const chamber=!room?null:k==='array'?[-.202,.805,.139]:k==='ground'?[.172,.841,.087]:
      p.id===room?[-.312,.705,.159]:p.parent_id===room?[.31,.683,.207]:
      k==='room'||k==='cave'||k==='hall'?[.306,.714,.175]:null
    const [u,v,size]=chamber||anchored||(Object.hasOwn(anchors,k)?anchors[k]:[-.37,.62,.11])
    const total=items.filter(x=>x.stock!=null).reduce((n,p)=>n+(Number(p.stock)||0),0)
    const hasStock=items.some(p=>p.stock!=null)
    // Keep the storefront clear of the lower left jade box and on the
    // road on portrait phones. Object hit areas use these same coordinates.
    const shop=k==='shop'
    const propU=shop&&small?-.367*W/wide:small&&prop?
      Math.sign(u)*(k==='array'?.31:.374)*W/wide:small?u*.76:u
    const propV=shop&&small?.624:small?v-.055:shop&&H<620?.742:v
    const propSize=shop&&small?Math.min(.092,W/H*.158):small&&prop?Math.min(size*.81,W/H*(k==='array'?.157:.21)):small?size*.81:size
    list.push({data:p,id:'group-'+k,kind:'object',art:prop?null:material(p),prop,u:propU,v:propV,
      size:propSize,group:k,items,label:(propNames[k]||p.kind_name||'风物')+(hasStock?' '+total+(k==='garden'?' 株':''):items.length>1?' · '+items.length:'')})
  }
  const previousMarkers=new Map(board.map(p=>[p.id,p.node]))
  board=list.sort((a,b)=>a.v-b.v)
  if(cam.follow&&!board.some(x=>x.id===cam.follow))home(false)
  for(const p of board){
    p.seed=hash(p.id)%631/47
    p.color=color(p.data)
    if(p.art)asset(p.art)
    if(p.kind==='beast')wildSprite(p.data.name)
  }
  pos.clear()
  const signature=JSON.stringify(board.map(o=>[o.id,o.label,o.data.name,o.data.realm,o.data.stock,o.art]))
  if(signature!==built){
    built=signature
    lastHtml=-Infinity
    $('sights').replaceChildren()
    for(const p of board){
      const isProp=p.kind==='object'
      if(!isProp&&!p.main&&!p.whale&&p.kind!=='beast')continue
      const node=btn('marker '+(isProp?'hot':p.main?'main':p.whale?'love':'beast'),p.data.name||p.label,()=>activate(p.id),
        isProp?icon(p.group==='shop'?'market':p.group==='portal'?'wind':p.group==='garden'?'flower':'pin',14):null,
        h('span','',p.label||limit(p.data.name,11)+(p.kind==='beast'?' · '+p.data.stock:'')))
      node.onpointerenter=e=>tip(p.id,e.clientX,e.clientY)
      node.onpointerleave=hideTip
      node.hidden=true;p.node=node;$('sights').append(node)
    }
  }else{
    for(const p of board)p.node=previousMarkers.get(p.id)
  }
}
function resize(){
  W=stage.clientWidth;H=stage.clientHeight
  if(!W||!H)return
  small=W<720||H>W*1.14;D=Math.min(devicePixelRatio||1,1.8,Math.sqrt(2764800/(W*H)))
  wide=Math.max(W,H*(small?1.09:1.24))
  bgW=Math.max(W,H*16/9)*1.055;bgH=bgW*9/16
  // Dock changes can dispatch resize without changing either drawing
  // surface. Reassigning a canvas dimension also discards the painted frame.
  const x=Math.round(W*D),y=Math.round(H*D)
  for(const c of [under,over]){
    if(c.canvas.width!==x)c.canvas.width=x
    if(c.canvas.height!==y)c.canvas.height=y
    c.setTransform(D,0,0,D,0,0)
  }
  rig.resize(W,H,D);layout();moveBackdrop()
}
function moveBackdrop(){
  const layer=$('painting')
  layer.style.width=bgW+'px';layer.style.height=bgH+'px'
  // Keep the walking plane near the feet as the lens approaches the distant terrace.
  const scale=1+(cam.zoom-1)*.5
  const dx=cam.dx*wide*.397+cam.mx*7,dy=cam.dy*H*.22+cam.my*4-(scale-1)*H*.194
  const boundX=Math.max(0,(bgW*scale-W)*.5),boundY=Math.max(0,(bgH*scale-H)*.5)
  layer.style.transform='translate3d('+clamp(dx,-boundX,boundX)+'px,'+clamp(dy,-boundY,boundY)+'px,0) scale('+scale+')'
  $('wings').style.transform='translate3d('+(-cam.mx*10)+'px,'+(-cam.my*6)+'px,0) scale(1.036)'
}
// A full-screen DOM drop shadow on software rasterizers is redrawn for
// every camera update. Bake the shadow once with the original foreground.
function mountFringe(wrap,key){
  wrap.classList.toggle('baked-shade',!rig.gl)
  const image=pic(key)
  wrap.append(image)
  if(rig.gl)return
  image.decode().then(()=>{
    if(image.parentNode!==wrap||!image.naturalWidth)return
    const pane=document.createElement('canvas')
    pane.width=image.naturalWidth;pane.height=image.naturalHeight
    const c=pane.getContext('2d')
    c.shadowColor='#0003';c.shadowOffsetY=6;c.shadowBlur=20
    c.drawImage(image,0,0)
    wrap.replaceChildren(pane)
  }).catch(()=>{})
}
export async function scenery(reset=false){
  if(!active())return
  if(reset){home(false);clearBubbles()}
  const bg=painting()
  const initial=zones.includes(bg)||bg==='cave'||bg?.startsWith('room_')?bg:landscape(zone())
  const k=S.phase==='night'&&nights.includes(initial)?initial+'_night':initial
  const frame=shelter()&&!bg.startsWith('room_')?'shelter':bg==='spirit_market'||bg==='central_plaza'?'sprays':''
  const wrap=$('wings')
  if(wrap.dataset.key!==frame){
    wrap.dataset.key=frame;wrap.replaceChildren()
    if(frame)mountFringe(wrap,frame)
  }
  document.body.dataset.phase=S.phase
  const version=++sequence
  $('painting').classList.toggle('lunar',k?.endsWith('_night')||false)
  layout()
  if(k!==lastKey){
    let img=k?await artReady(k):null
    if(version!==sequence)return
    if(!img)img=await artReady(k?.startsWith('room_')?'cave':landscape(zone()))
    if(version!==sequence)return
    if(!img){toast('这片地域的原画暂未载入');return}
    const layer=$('painting')
    const prev=layer.lastElementChild
    const next=img.cloneNode()
    next.className='panorama'
    // A fast second arrival can overtake the first decode. Keep the last
    // painted landscape in place until its replacement is actually ready.
    try{await next.decode()}catch{if(!next.naturalWidth)return}
    if(version!==sequence)return
    layer.append(next)
    if(prev){
      const change=next.animate([{opacity:0},{opacity:1}],{duration:700,easing:'ease-in-out'})
      change.finished.then(()=>prev.remove(),()=>{if(next.isConnected)prev.remove()})
    }
    lastKey=k;moveBackdrop()
  }
  // Prewarm even when entering through an existing session or a guest
  // appearance without the introduction. The image cache deduplicates it.
  asset('atelier')
  if(!$('intro').hidden){
    await Promise.all(board.filter(p=>p.main||p.whale).map(p=>artReady(p.art)))
    dressRoom().then(()=>{for(const p of board)if(p.main||p.whale)fitSuit(p.art)})
    $('intro').classList.add('fade')
    setTimeout(()=>$('intro').hidden=true,650)
  }
}
export function travel(id){
  if(!S.world.zones?.[id]&&id!==S.zone)return
  dismissReplay()
  S.away=id===S.zone?'':id
  S.first=false;S.selected='';hideTip()
  emit('closeAll');emit('view');scenery(true)
}
export function home(restore=true){
  if(restore&&S.away&&S.zone){travel(S.zone);return}
  cam.follow='';cam.tx=cam.ty=0;cam.tz=S.first?1.14:1
}
export function focus(id){
  if(id===S.me.id&&S.away)travel(S.zone)
  const p=board.find(p=>p.id===id)
  if(!p){toast('此刻不在眼前');return}
  if(S.first){S.first=false;emit('view')}
  cam.follow=id
  cam.tz=clamp(.38/p.size,1.3,3.25)
  emit('closeAll')
  if(p.kind==='vista')toast('远观身影 · 衣着与站位为写意演绎')
  if(p.kind==='actor'&&!p.main)enqueue([p.id],'',35000)
}
export function perspective(){
  S.first=!S.first
  if(S.first&&look()!=='veil'){
    warmHand('palm')
    warmHand('handblade')
  }
  home(false)
  emit('view')
  toast(S.first?'第一人称 · 拖曳环顾':'回望众生')
}
export function toggleNames(){
  S.labels=!S.labels
  $('tags').classList.toggle('lit',S.labels)
}
function zoom(f,x=W/2,y=H/2){
  cam.follow=''
  const old=cam.tz
  cam.tz=clamp(cam.tz*f,1,3.4)
  const k=cam.tz/old
  cam.tx=(cam.tx-(x-W/2)/wide)*k+(x-W/2)/wide
  cam.ty=(cam.ty-(y-H*.56)/H)*k+(y-H*.56)/H
}
function project(p,t){
  const near=p.main||p.whale
  const fly=p.main&&S.me.cult
  const drift=0
  const z=cam.zoom
  // Leave room above the face for both reading lines on a short phone.
  // This is part of the base projection: entering a fight or seeing a new
  // message never moves a bystander, and zoom remains under player control.
  const scale=near&&small?Math.min(.81,W/H*1.57):1
  const short=near&&!S.guest&&W<H&&W<=540&&H<=690
  const full=p.size*H*scale
  const h=(short?Math.min(full,Math.max(.21*H,p.v*H-262)):full)*z
  const x=W/2+wide*((p.u+drift)*z+cam.dx)+cam.mx*7*(.9-p.v)
  const y=H*(.56+(p.v-.56)*z+cam.dy)+(fly?-h*.017:0)
  return {x,y,h,kind:p.kind,main:p.main,whale:p.whale,focus:cam.follow===p.id,color:p.color,id:p.id}
}
function draw(p,q,t){
  const {x,y,h}=q,isObj=p.kind==='object',beast=p.kind==='beast'
  if(x+h<0||x-h>W||y-h>H||y+h*.1<0)return
  if(p.prop){drawProp(under,p.prop,q,t,rig.players.reduced);return}
  if(p.main&&S.me.cult&&currentRoom())meditationSeat(under,q,painting(),S.phase)
  aura(under,q,t,false)
  const dressed=p.kind==='vista'?'':p.main?equipped().map(i=>i.name).join(' '):(peek(p.id)?.equipped_visible||[]).map(x=>x.display_name).join(' ')
  const gauze=/轻纱|纱衣|星铃/.test(dressed)
  if(gauze)gleam(under,x,y-h*.5,h*.54,h*.76,'#ffbfd8',.42)
  const direction=p.u<0?1:-1
  if(beast){
    const animal=wildSprite(p.data.name)
    if(animal){
      drawWild(under,animal,x,y,h*1.14,direction,t+p.seed,{breath:rig.players.reduced?0:1})
      return
    }
  }
  const flip=p.main||p.whale?(p.art==='pine'&&p.main||p.art==='maple'&&p.whale?-1:1):isObj?1:beast?-direction:['people1','people2','npc1','npc3','crowd1','visitors1','visitors3','guests0','guests3','adepts1','adepts3'].includes(p.art)?-direction:direction
  // A dedicated sitting portrait already contains the folded legs.
  // Everyone else keeps the pose reached at the end of the actual action.
  const seated=S.me.cult&&p.art!==look()&&pastime.key==='meditate'
  const held=p.main&&!seated&&!director.frame?.hidden.has(p.id)&&
    pastime.pose(under,over,p.art,q,t,rig.players.reduced,W)
  const rigMode=p.main?(S.me.cult?2:1):p.whale?3:isObj?0:4
  const di=(p.art==='maple'?-.021:p.art==='pine'?.061:0)*flip
  if(!held)rig.draw({x:x+h*di,y:y-h*.5,h,art:p.art,mode:rigMode,actorId:p.id,focus:q.focus,flip,
    fog:p.kind==='vista'?clamp(.10+(.78-p.v)*1.5,.08,.49):p.main||p.whale||q.focus?0:clamp((.772-p.v)*1.47,0,.46),
    glow:gauze?.095:p.whale?.055:0,veil:p.data.veiled?1:0,
    alpha:isObj&&(p.data.paused||p.data.stock===0)?.59:director.standing(p.id)})
  if(director.standing(p.id)<1)return
  if(!isObj&&!beast&&dressed){
    const blade=/镇世|剑|神兵|锋|刃|刀/.test(dressed)
    const lamp=/照月灯|灯/.test(dressed)
    if(blade&&!(held&&pastime.beat?.grip)){
      const px=x+(.34+(S.me.cult&&p.main?.1:0))*h,py=y-h*(.52+.026*sin(t*1.62))
      gleam(under,px,py,h*.19,h*.48,'#6ef5e2',.34)
      rig.draw({art:/太虚镇世/.test(dressed)?'jewelry6':'things0',x:px,y:py,h:h*.54,angle:-.81+.053*cos(1.72*t),glow:.095})
      gleam(over,px,py+h*.11,h*.085,h*.085,'#d5fffa',.73)
    }
    if(lamp){
      const px=x-.32*h,py=y-h*(.47+.045*cos(t*1.22))
      gleam(under,px,py,h*.42,h*.42,'#ffab3e',.68)
      rig.draw({art:'things1',x:px,y:py,h:h*.38,angle:.1*sin(t),glow:.15})
      gleam(over,px,py,h*.14,h*.14,'#ffdc74',.54+.18*cos(t*2.9))
    }
  }
  const pet=p.main&&wornPet(equipped())
  if(pet){
    const fh=h*(S.me.cult?.34:.278),fy=y+fh*.13
    const fx=Math.max(small&&cam.zoom<1.08?fh*.76+3:-Infinity,x-h*(S.me.cult?.442:.366))
    const fox=/灵宠.*狐|寒霜灵狐/.test(pet.name)
    if(fox){
      gleam(under,fx,fy,fh*.8,fh*.175,'#5cddff',.47)
      rig.draw({art:'fox',x:fx,y:fy-fh*.5,h:fh,mode:5,flip:-1,glow:.026,actorId:'companion-fox'})
    }
    if(fox||companion(over,pet,fx,fy,fh*.915,1,t,{quiet:rig.players.reduced}))q.pet={x:fx,y:fy,h:fh}
  }
  aura(over,q,t,true)
}
// The stream and the catch-up channel can both describe the same utterance.
// Deduplicate the motion by the official message ID. Replays stay independently playable.
const voiced=new Set()
function spoken(mid,sender,receiver,channel,replay=false){
  const self=S.me.id,privateLine=channel==='dm'
  if(!sender&&!privateLine)return
  if(!replay&&mid!=null&&mid!==''){
    const key=channel+':'+String(mid)
    if(voiced.has(key))return
    voiced.add(key)
    if(voiced.size>320)voiced.delete(voiced.values().next().value)
  }
  // The same signal may arrive first from the message feed or its receipt.
  // A letter stays in the world plane. It never replaces either character.
  if(privateLine&&!replay)showEvent({kind:'say_dm',outgoing:sender===self},self)
  const visible=board.some(p=>p.id===sender&&p.kind==='actor')
  if(!privateLine&&!visible)return
  if(visible)rig.players.cue(sender,'reply',receiver||self)
  if(sender!==self&&(privateLine||receiver===self||sender===COMPANION)){
    rig.players.cue(self,'letter',sender,.14)
    cueHand('letter')
  }else if(sender!==self&&channel==='room'){
    rig.players.cue(self,'listen',sender,.14,.71)
  }else if(sender===self)cueHand('reply',.62)
  if(sender!==COMPANION&&receiver===COMPANION)rig.players.cue(COMPANION,'listen',sender,.21)
  if(visible&&channel==='room'){
    const here=board.find(p=>p.id===sender)
    // Only a few neighbours within earshot turn. They do not fire in unison.
    const near=board.filter(p=>p.kind==='actor'&&p!==here&&p.id!==receiver&&!p.main&&Math.abs(p.u-here.u)<.174)
    for(const p of near.sort((a,b)=>Math.abs(a.u-here.u)-Math.abs(b.u-here.u)).slice(0,3)){
      rig.players.cue(p.id,'listen',sender,.135+Math.abs(p.u-here.u)*1.13+Math.random()*.185,.71)
    }
  }
}
function respond(ev,replay,{actor:id,target:recipient}){
  const kind=eventKind(ev)
  if(kind==='letter'){
    const channel=ev.visibility==='private'||ev.kind==='say_dm'?'dm':ev.kind==='say_room'?'room':'other'
    spoken(ev.ref?.message_id,id,recipient,channel,replay)
  }else if(kind!=='wind'){
    if(id===S.me.id||recipient===S.me.id||ev.visibility==='private')cueHand(kind)
    rig.players.cue(id,kind,recipient)
    if(recipient&&recipient!==id)rig.players.cue(recipient,kind,id,.21)
    if(kind==='battle'||kind==='smoke'||kind==='break'){
      const witness=board.filter(o=>o.kind==='actor'&&o.id!==id&&o.id!==recipient).slice(-6)
      witness.forEach((o,i)=>rig.players.cue(o.id,'listen',id,.12+.085*i,.64))
      rig.players.cue('companion-fox','listen',id,.074,1)
    }
  }
}
let handMotion=new Performer('cat'),handTime=-1,handPose='',handEntry=0
const cueHand=(what,intensity=1)=>{
  if(!S.first||!local()||rig.players.reduced)return
  if(handMotion.move?.action===what&&handMotion.age-handMotion.move.at<.24)return
  handMotion.cue(what,-.5,.41,0,intensity)
}
let hudPalm,measurePalm=-Infinity
function wristFloor(t,view){
  const bottom=view?.floor||H
  if(!small||S.clean||bottom<H*.71||W>H)return bottom
  // Put the fingers above the chat ribbon in portrait. The cropped cuff
  // ends inside the ribbon. A collapsed chat never reserves this space.
  if(!hudPalm||t-measurePalm>.33||W!==hudPalm.w||H!==hudPalm.h){
    const box=$('jade')?.getBoundingClientRect()
    const top=box?.width>W*.67&&box?.top>H*.51?box.top+13:H
    hudPalm={w:W,h:H,top};measurePalm=t
  }
  return Math.min(hudPalm.top,bottom)
}
function firstPerson(t,resting){
  if(look()==='veil')return
  const action=director.frame||resting
  const movement=art=>{
    const quiet=rig.players.reduced
    if(handPose!==art||t-handTime>.31){
      handEntry=t;handPose=art
    }
    handMotion.calm=!!S.me.cult
    const p=quiet?rest():handMotion.advance(t-handTime,cam.wind)
    handTime=t
    const enter=quiet?0:Math.exp(-Math.max(0,t-handEntry)*8)
    return {p,enter}
  }
  return drawEye(over,action,{self:S.me.id,width:W,height:H,small,cam,movement,
    floor:wristFloor(t,action?.stage),gear:equipped().map(p=>p.name).join(' '),night:S.phase==='night',cult:S.me.cult})
}
function occupied(x,y,w,h,rects){
  return rects.some(r=>x+w>r.x&&x<r.x+r.w&&y+h>r.y&&y<r.y+r.h)
}
function placeLabels(t){
  const rects=[]
  const action=director.frame
  if(action?.stage.first&&!action.notice){
    // Keep names off the foreground grip, tools and workbench.
    const v=action.stage
    const x=action.actor.hand?.x??v.right
    const base=action.wristFloor||v.floor
    const left=action.beat.family==='battle'?v.right-v.span*.38:Math.min(x-.84*v.h,v.x)
    rects.push({x:left,y:base-v.h*.78,w:v.right-left,h:v.h*.78})
  }
  // A bystander's name below the paws of a lunging beast looks like
  // the monster's name. Let tags route around bodies as well as words.
  if(action?.beat.family==='battle'&&!action.notice){
    for(const member of action.cast){
      if(member.hidden)continue
      const r=member.h,w=r*(member.wild?.48:.262)
      rects.push({x:member.x-w,y:member.y-r*.81,w:2*w,h:r*.86})
    }
  }
  // Give the two foreground silhouettes some breathing room at every
  // frame. Use standing positions so a swinging sleeve never chases a label.
  const figures=[]
  for(const p of board){
    if(!(p.main||p.whale||pos.get(p.id)?.acting)||p.main&&S.first)continue
    const body=pos.get(p.id)||project(p,t),r=body.h
    figures.push({x:body.x-r*.26,y:body.y-r*.97,w:r*.52,h:r*.81})
  }
  if(!S.clean){
    // Account for docked drawers and for the real height of long names.
    const ui=document.querySelectorAll('#hud > :is(#vitals,#place,#utility,#lens,#nav,#mobileBag,#jade,#jadeMini),#shelf,#mail,#playDesk,#mode-dock,#mode-dock .watch-action,#clash-ticket,#mode-dock .stock-tick,#interlude:is(.visible,.t-held),.field-note.t-reserved')
    for(const el of ui){
      if(el.hidden)continue
      const r=el.getBoundingClientRect()
      if(r.width&&r.height&&getComputedStyle(el).visibility==='visible')
        rects.push({x:r.left-5,y:r.top-5,w:r.width+10,h:r.height+10})
    }
  }
  for(let i=bubbles.length-1;i>=0;i--){
    const b=bubbles[i],mark=b.cameo&&nearbyMark(b.cameo)
    if(t>b.end||b.cameo&&(!mark||director.running||active()!==b.zone)){
      b.node.remove();bubbles.splice(i,1);continue
    }
    const q=mark?.q||pos.get(b.id)||pos.get(S.me.id)||{x:W*.5,y:H*.51,h:H*.08}
    const w=b.node.offsetWidth,h=b.node.offsetHeight
    let xy
    for(const shift of b.cameo?[0,.37,-.37]:[0,1,-1,2,-2]){
      let x=clamp(q.x-w*.5+(w*.68*shift),12,W-w-12)
      let y=clamp(q.y-q.h-h-15,small?125:140,H-h-90)
      for(const step of b.cameo?[0,-1,-2,-3]:[0,-1,1,-2,2,-3]){
        const top=y+step*(h+7)
        if(b.cameo&&(top+h>q.y-q.h||occupied(x,top,w,h,figures)))continue
        if(top>8&&top+h<H-6&&!occupied(x,top,w,h,rects)){xy={x,y:top};break}
      }
      if(xy)break
    }
    b.node.style.opacity=xy?'1':'0';b.node.style.pointerEvents=xy&&!b.cameo?'auto':'none'
    if(xy){b.node.style.transform='translate3d('+Math.round(xy.x)+'px,'+Math.round(xy.y)+'px,0)';rects.push({...xy,w,h})}
  }
  const markers=[]
  for(const p of [...board].sort((a,b)=>Number(!!(b.main||b.whale))-Number(!!(a.main||a.whale)))){
    const q=pos.get(p.id)
    const show=!!q&&(p.main||p.whale||S.labels&&p.kind!=='vista'||p.id===hovered||p.id===cam.follow||
      p.kind==='object'&&(!small&&(['portal','stele','garden','array','resource','hall','pool','shop'].includes(p.group)||
        currentRoom()&&['cave','room','shelter'].includes(p.group))||small&&['portal','garden','array'].includes(p.group)))
    // The actor's action already identifies them. Never chase the face or
    // a moving weapon with the standing label, even when both feet lift.
    if(!show||q.acting&&!S.labels&&p.id!==hovered){if(p.node)p.node.hidden=true;continue}
    if(!p.node){
      const name=p.kind==='vista'?(p.wanderer?'游历身影':'远处修士'):p.data.name
      p.node=btn('marker',name,()=>activate(p.id),limit(name,9))
      $('sights').append(p.node)
    }
    if(p.node.hidden)p.node.hidden=false
    markers.push({p,q})
  }
  // Measure the entire crowd after insertion. Alternating writes and
  // offsetWidth here forces a synchronous layout for every single person.
  for(const m of markers){m.w=m.p.node.offsetWidth;m.h=m.p.node.offsetHeight}
  for(const {p,q,w,h} of markers){
    let x=Math.round(q.x-w*.5),y=Math.round(p.main||p.whale?q.y+3:q.y-q.h-h-7)
    const clear=(a,b)=>a>=3&&a+w<=W-4&&b>=4&&b+h<=H-10&&!occupied(a,b,w,h,rects)
    if((p.kind==='object'||p.kind==='beast')&&occupied(x,y,w,h,figures)){
      const spot=[y-h-6,y-2*h-12,q.y+6,q.y+h+12].map(Math.round)
        .find(b=>clear(x,b)&&!occupied(x,b,w,h,figures))
      if(spot==null){p.node.hidden=true;continue}
      y=spot
    }
    if((p.main||p.whale)&&!q.acting&&!clear(x,y)){
      const above=Math.round(q.y-q.h-h-9),mid=Math.round(q.y-q.h*.46)
      const spot=[[x,above],[Math.round(q.x+q.h*.24),mid],[Math.round(q.x-q.h*.24-w),mid]]
        .find(([a,b])=>clear(a,b))
      if(spot&&!occupied(spot[0],spot[1],w,h,figures))[x,y]=spot
    }
    if(!clear(x,y)){
      p.node.hidden=true;continue
    }
    p.node.style.transform='translate3d('+x+'px,'+y+'px,0)'
    rects.push({x:x-4,y:y-4,w:w+8,h:h+8})
  }
}
function frame(now){
  anim=requestAnimationFrame(frame)
  if(!rendering||S.gallery||S.reviewing||document.hidden||!active()||!W)return
  // Panels obscure much of the stage. Prioritise interaction and keep the sky moving quietly.
  const browsing=S.panel||!$('mail').hidden||document.body.classList.contains('clash-reading')
  const frameInterval=browsing||!rig.gl?32:W*H*D*D>1880000?15.7:11.2
  if(now-last<frameInterval)return
  profileFrame(now)
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  const t=now/1000
  const target=cam.follow&&board.find(p=>p.id===cam.follow)
  if(target){
    cam.tx=-target.u*cam.tz
    cam.ty=.133-(target.v-.56)*cam.tz
  }
  cam.tx=clamp(cam.tx,-.5*cam.tz,.5*cam.tz)
  cam.ty=clamp(cam.ty,-.33*cam.tz,.35*cam.tz)
  const k=1-Math.exp(-dt*(isDrag?31:7.8))
  const backdrop=painting()
  breeze.advance(dt,W,H,backdrop,backdrop==='cave'||backdrop.startsWith('room_')?0:S.petals)
  cam.wind=breeze.wind
  if(stage.dataset.petals!==String(breeze.leaves.length))stage.dataset.petals=String(breeze.leaves.length)
  cam.zoom+=(cam.tz-cam.zoom)*k;cam.dx+=(cam.tx-cam.dx)*k;cam.dy+=(cam.ty-cam.dy)*k
  moveBackdrop()
  const atWrist=S.first&&look()!=='veil'
  director.update(now,W,H,rig.players.reduced,id=>{
    const p=board.find(o=>o.id===id)
    if(p&&!(p.main&&atWrist))return project(p,t)
  },()=>board.filter(q=>(q.main&&!atWrist||q.whale||q.kind==='actor'&&q.size>.2)).map(q=>project(q,t)))
  if(rewatch&&!director.replay){
    rewatch=false;document.body.classList.remove('watching')
  }
  under.clearRect(0,0,W,H);over.clearRect(0,0,W,H)
  climate(under,W,H,t,cam,false,shelter(),!rig.gl)
  const currentTask=local()&&!rewatch?occupation(S.d,S.me,Math.max(0,(Date.now()-(S.readAt||Date.now()))/1000)):''
  if(currentTask)pastime.set(currentTask,S.me.id,S.d.bag||[])
  else if(pastime.beat)pastime.clear()
  if(stage.dataset.occupation!==currentTask)stage.dataset.occupation=currentTask
  rig.begin(t,S.phase,cam.wind)
  pos.clear()
  for(const p of board){
    if(S.first&&p.main&&(atWrist||!pastime.beat&&!director.frame)||director.claims(p.id))continue
    const q=project(p,t)
    if(target&&target!==p){
      const nearFocus=cam.zoom>1.57
      const nearer=p.v>target.v+(nearFocus?.017:.087)
      const dist=Math.abs(q.x-W/2)
      const width=p.kind==='actor'&&!p.whale&&!p.main?.31:.74
      const radius=q.h*width+H*(target.main||target.whale?.158:.111)
      if(nearFocus){
        if(((nearer||p.kind!=='actor'||p.whale||p.main)&&dist<radius)||
           (p.main||p.whale)&&q.h>H*.61||dist<radius*.69)continue
        const close=clamp((cam.zoom-1.57)/.54,0,1)
        const depth=clamp((dist/H-.1)*2,0,1)
        q.h+=(Math.min(q.h,H*(.212+depth*.125))-q.h)*close
        const floor=H*(p.kind==='object'?.603:.648)
        q.y+=(Math.max(q.y,floor)-q.y)*close
      }else if(nearer&&dist<radius)continue
    }
    pos.set(p.id,q)
    if(p!==target)draw(p,q,t)
  }
  if(target&&pos.has(target.id))draw(target,pos.get(target.id),t)
  const settled=Math.abs(cam.zoom-cam.tz)<.003&&Math.abs(cam.dx-cam.tx)<.001&&Math.abs(cam.dy-cam.ty)<.001
  const state=settled?'settled':'moving'
  if(stage.dataset.camera!==state)stage.dataset.camera=state
  const a=pos.get(S.me.id),b=pos.get(COMPANION)
  if(a&&b&&bond())link(over,a,b,t)
  climate(over,W,H,t,cam,true,shelter())
  spectacle(over,W,H,now,pos)
  let resting
  if(!director.frame&&atWrist&&local()&&pastime.beat&&['gather','ore','dismantle','prepare'].includes(pastime.key)){
    const h=Math.min(H*.412,W*.454)
    resting=pastime.frame(t,h,-1,{x:W*.71,y:H*.82},rig.players.reduced,true)
    Object.assign(resting.stage,{left:0,right:W,span:W,floor:H})
  }
  const palm=atWrist&&local()?firstPerson(t,resting):null
  if(director.frame)director.frame.handLayer=palm
  else if(resting&&palm){
    resting.handLayer=palm
    paintGround(over,resting)
  }
  director.draw(over,pos)
  if(!director.frame)palm?.()
  if(capture.listeners.size)capture.draw(t,stage,light,rig.node,effects,!rig.gl)
  if(now-lastHtml>(isDrag||Math.abs(cam.zoom-cam.tz)>.008?25:110)){
    if(!S.clean)placeLabels(now)
    lastHtml=now
  }
}
function pick(x,y){
  for(let i=board.length-1;i>=0;i--){
    const p=board[i],q=pos.get(p.id)
    if(!q)continue
    if(q.pet&&Math.abs(x-q.pet.x)<q.pet.h*.66&&y>=q.pet.y-q.pet.h&&y<=q.pet.y)return p.id
    const rx=q.h*(p.prop?.width||(p.kind==='object'||p.kind==='beast'?.45:p.main&&S.me.cult?.48:p.whale?.4:.23))
    if(Math.abs(x-q.x)<Math.max(11,rx)&&y>=q.y-q.h&&y<q.y+(p.prop?.cores?.247*q.h:4))return p.id
  }
  return ''
}
function hideTip(){hovered='';$('tip').hidden=true;stage.classList.remove('over')}
function tip(id,x,y){
  const p=board.find(p=>p.id===id)
  if(!p||S.clean||isDrag){hideTip();return}
  const n=$('tip')
  if(id!==hovered||n.hidden){
    hovered=id
    if(p.kind==='actor'&&!p.main&&!peek(id))setTimeout(()=>{if(hovered===id)enqueue([id],'nearby',100000)},650)
    const info=p.data,detail=peek(info.id)
    const heading=h('b','',info.name)
    let lines=[]
    if(p.kind==='vista'){
      n.replaceChildren(h('b','',where()+' · '+(p.wanderer?info.npcs+' 位游历者':info.players+' 位修士')),
        h('div','','远眺只见身影，道号与修为未公开'),h('small','','点击看当地人数 · 双击拉近'))
    }else if(p.kind==='object'){
      lines=p.items.slice(0,3).map(i=>i.name+(i.stock!=null?' · '+i.stock+'/'+i.max:''))
      if(p.items.length>3)lines.push('另有 '+(p.items.length-3)+' 处')
      n.replaceChildren(h('b','',p.label),...lines.map(s=>h('div','',s)),h('small','','点击翻阅风物志'))
    }else if(p.kind==='beast'){
      n.replaceChildren(heading,h('div','','余量 '+info.stock+' / '+info.max),h('small','','点击查看灵息'))
    }else{
      const gear=(detail?.equipped_visible||[]).map(g=>g.display_name)
      n.replaceChildren(heading,h('div','',info.realm||(p.art==='veil'?'无相':info.gender_label)||'修士'),
        h('div','',gear.join(' · ')),h('small','',p.whale?'关注道友 · 点击查看':'点击查看 · 双击跟随'))
    }
    n.hidden=false;stage.classList.add('over')
  }
  n.style.left=clamp(x+16,8,W-n.offsetWidth-9)+'px'
  n.style.top=clamp(y-n.offsetHeight-12,10,H-n.offsetHeight-10)+'px'
}
function activate(id){
  const p=board.find(p=>p.id===id)
  if(!p)return
  hideTip()
  if(p.kind==='vista'){emit('panel',{key:'near',group:'people'});return}
  if(p.main){emit('panel',{key:'vitals'});return}
  if(p.kind==='object'&&p.items.length>1){emit('panel',{key:'near',group:p.group});return}
  emit('panel',{key:'detail',item:p.data})
}
function clearBubbles(){bubbles.length=0;$('bubbles').replaceChildren()}
function bubble({ch,msg}){
  if(!local()||S.clean||S.gallery||rewatch||!['room','dm'].includes(ch))return
  if(msg.from_id===S.me.id&&ch==='dm')return
  if(msg.from_id===S.me.id&&S.first)return
  const title=(ch==='dm'?'密语 · ':'')+(msg.from_name||msg.from_id||'来信')
  const node=btn('bubble'+(msg.from_id===COMPANION?' whale':''),'展开传音',()=>emit('mail',{ch,mid:msg.id}),
    h('b','',title),limit(ugc(msg.ugc),60))
  const last=bubbles.find(b=>!b.cameo&&b.id===msg.from_id)
  if(last){last.node.remove();bubbles.splice(bubbles.indexOf(last),1)}
  $('bubbles').append(node)
  bubbles.push({node,id:msg.from_id,end:performance.now()+9500})
  if(bubbles.length>4)bubbles.shift().node.remove()
}
let rewatch=false
function dismissReplay(reset=false){
  director.close(reset===true)
  rewatch=false
  $('interlude').classList.remove('visible')
  document.body.classList.remove('watching')
  endReplay()
}
// Groups may contain several buildings. Resolve the actual member first.
// A headcount silhouette, the player or the screen centre cannot stand in
// for a stranger who has left the room or moved out of view.
function nearbyMark(id){
  if(!id||id===S.me.id)return
  for(const p of board){
    const item=p.kind==='object'?p.items.find(x=>x.id===id):
      (p.kind==='actor'||p.kind==='beast')&&p.id===id?p.data:null
    if(!item)continue
    const q=pos.get(p.id)
    if(q&&!q.acting&&q.x>0&&q.x<W&&q.y>0&&q.y-q.h*.5<H)return {id:p.id,kind:p.kind,item,q}
  }
}
function observeNearby(ev,contacts,detail){
  if(director.running||ev.anonymous||ev.visibility==='private'||ev.source==='chronicle'||
      contacts.zone&&contacts.zone!==active())return
  const visible=id=>nearbyMark(id)?.item
  const shot=compose(ev,{self:S.me.id,get:visible})
  const note=nearbyAction(shot,visible)
  if(!note)return
  const {actor,target,motion,weight,anchor}=note
  const old=bubbles.find(b=>b.cameo),now=performance.now()
  const same=!!shot.id&&old?.event===shot.id
  if(!detail&&!same){
    if(nearbyMark(actor)?.kind==='actor')rig.players.cue(actor,motion,target,0,.78)
    if(target!==actor&&nearbyMark(target)?.kind==='actor'&&['gift','battle'].includes(motion))
      rig.players.cue(target,motion==='gift'?'greeting':motion,actor,.15,.68)
  }
  if(S.clean||!weight||old&&old.end>now&&(!same&&weight<=old.weight||same&&weight<old.weight))return
  if(old){old.node.remove();bubbles.splice(bubbles.indexOf(old),1)}
  if(bubbles.length>=4)return
  const node=h('div','field-note',note.name&&h('span','',note.name),h('bdi','',note.what),
    note.detail&&h('span','',note.detail))
  node.dataset.tone=note.tone
  node.style.setProperty('--theatre-x','0px')
  node.style.transitionProperty='opacity'
  $('bubbles').append(node)
  // Chat takes precedence in placeLabels. A notice never evicts a message.
  bubbles.unshift({node,id:nearbyMark(anchor).id,cameo:anchor,weight,zone:active(),event:shot.id,
    end:now+(weight===3?4600:3500)})
}
export function play(ev,replay=false,detail=false){
  if(!ev||!replay&&(!rendering||S.gallery||S.reviewing||detail&&rewatch))return
  const dir=classify(ev)
  const kind=dir.family
  const contacts=activityContacts(ev,S.me.id,dir)
  const {actor,target,victim,zone}=contacts
  const participant=inExchange(ev,S.me.id)
  const mine=participant||!!S.me.id&&[actor,target,victim].includes(S.me.id)||ev.visibility==='private'||contacts.localReceipt
  if(!replay&&!local()&&(mine||kind==='letter'))return
  if(!replay&&kind==='letter'){
    if(detail||rewatch||dir.failed||ev.kind==='messages_read'||ev.path==='messages/read')return
    const direct=dir.mode==='dm'||dir.mode==='anonymous_dm'
    if(!mine&&(direct||zone!==S.zone))return
    const mid=ev.ref?.message_id??ev.result?.message_id??ev.message_id
    spoken(mid,actor,target,direct?'dm':dir.mode)
    return
  }
  if(!replay&&rewatch&&!participant&&!(mine&&(kind==='battle'||kind==='move')))return
  if(replay){
    emit('closeAll')
    if(zone&&S.world.zones?.[zone]&&active()!==zone)travel(zone)
    else {S.first=false;home(false);emit('view')}
    clearBubbles();endReplay()
    rewatch=true
    document.body.classList.add('watching')
  }
  const focus=replay||participant||mine&&(dir.key!=='world_event'||victim===S.me.id&&!!victim)
  if(focus){
    if(director.submit(ev,replay,actorArt)&&!detail)respond(ev,replay,contacts)
    return
  }
  if(!mine&&!rewatch)observeNearby(ev,contacts,detail)
}
let tapTimer,downTime,pinch=0
const distance=()=>{
  const [a,b]=points.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0
}
export function startScene(){
  resize();window.addEventListener('resize',resize)
  on('lookChanged',()=>{appearance.clear();rig.players.clear();if(S.initial)layout()})
  on('ready',()=>{rememberCast(S.d);scenery(true)})
  on('me',({prev,previous}={})=>{
    if(S.initial)scenery(prev!==S.zone)
    if(previous?.me?.id===S.me.id&&S.initial&&local()&&rendering&&!document.hidden&&!S.reviewing&&!S.gallery){
      const place=z=>typeof z?.inside==='object'?z.inside?.id:z?.inside
      if(prev!==S.zone||place(previous.zone)!==place(S.d.zone)){
        emit('foley',{cue:'step',family:'move',mode:'arrive',gain:.48})
        const pet=petVoice(wornPet(equipped()))
        if(pet)emit('foley',{cue:'familiar',family:'move',mode:'arrive',pet,gain:.4})
      }
    }
    director.snapshot(previous,play)
  })
  on('playLayout',()=>{director.lastMeasure=-Infinity})
  on('world',()=>{if(S.initial)layout()})
  on('phase',()=>scenery(false))
  on('event',ev=>play(ev))
  // The original live event already triggered its gestures. A later report
  // may add a full exchange or a result; let the queue splice in that part.
  on('eventDetail',ev=>play(ev,false,true))
  on('message',entry=>{
    bubble(entry)
    if(!local()||S.gallery||!rendering||rewatch)return
    if(entry.ch==='room'||entry.ch==='dm'||entry.ch==='anonymous_dm'){
      const m=entry.msg
      if(entry.ch==='room'&&m.zone_id&&m.zone_id!==S.zone)return
      spoken(m.id,m.outgoing?S.me.id:m.from_id,m.to_id||m.target_id,entry.ch==='room'?'room':'dm')
    }
  })
  on('clean',()=>{clearBubbles();hideTip()})
  on('panel',()=>{if(rewatch)dismissReplay()})
  on('moved',()=>{
    // The ambush report and the arrival snapshot can arrive in either order.
    if(!director.arrivalBattle||rewatch)dismissReplay()
    else endReplay()
    clearBubbles()
  })
  on('reset',()=>dismissReplay(true))
  on('gallery',()=>{dismissReplay();clearBubbles();hideTip();timing.length=0;last=0})
  on('map',show=>{rendering=!show;timing.length=0;last=0;hideTip();if(show)dismissReplay()})
  on('reset',()=>{clearBubbles();voiced.clear();appearance.clear();rig.players.clear();handMotion=new Performer('cat');handTime=-1})
  on('focus',focus)
  stage.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0015),e.clientX,e.clientY)},{passive:false})
  stage.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||e.button!==0)return
    stage.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(points.size===2){pinch=distance();isDrag=true;return}
    hold={x:e.clientX,y:e.clientY,tx:cam.tx,ty:cam.ty};downTime=performance.now()
  })
  stage.addEventListener('pointermove',e=>{
    const x=e.clientX,y=e.clientY
    cam.mx=x/W-.5;cam.my=y/H-.5
    if(!isDrag&&e.pointerType==='mouse'){
      rig.players.pointer(x,y)
      if(S.first&&!rig.players.reduced)handMotion.see(cam.mx,cam.my,.5)
    }
    if(points.has(e.pointerId))points.set(e.pointerId,{x,y})
    if(points.size>1){const d=distance();if(pinch>0)zoom(d/pinch);pinch=d;return}
    if(hold&&points.size){
      if(!isDrag&&Math.hypot(x-hold.x,y-hold.y)<5)return
      isDrag=true;hideTip();cam.follow='';stage.classList.add('panning')
      cam.tx=hold.tx+(x-hold.x)/wide;cam.ty=hold.ty+(y-hold.y)/H
    }else if(e.pointerType==='mouse'&&!e.target.closest('button'))tip(pick(x,y),x,y)
  })
  stage.addEventListener('pointerleave',()=>{hideTip();rig.players.leave()})
  const up=e=>{
    if(!points.delete(e.pointerId))return
    if(!isDrag&&hold&&e.type==='pointerup'){
      const id=pick(e.clientX,e.clientY)
      if(!S.clean)rig.players.pointer(e.clientX,e.clientY,true)
      if(S.clean){emit('toggleClean')}
      else if(id){
        if(performance.now()-downTime>520)focus(id)
        else if(tapTimer){clearTimeout(tapTimer);tapTimer=0;focus(id)}
        else tapTimer=setTimeout(()=>{activate(id);tapTimer=0},235)
      }else emit('backdrop')
    }
    if(!points.size){isDrag=false;hold=null;pinch=0;stage.classList.remove('panning')}
    else{const v=points.values().next().value;hold={...v,tx:cam.tx,ty:cam.ty}}
  }
  stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up)
  document.addEventListener('keydown',e=>{
    if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||!rendering||S.gallery||S.panel||!$('mail').hidden||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==='+'||e.key==='=')zoom(1.18)
    if(e.key==='-')zoom(1/1.18)
    if(e.key.startsWith('Arrow')){
      e.preventDefault();cam.follow=''
      if(e.key==='ArrowRight')cam.tx-=.058
      if(e.key==='ArrowLeft')cam.tx+=.058
      if(e.key==='ArrowUp')cam.ty+=.046
      if(e.key==='ArrowDown')cam.ty-=.046
    }
  })
  anim=requestAnimationFrame(frame)
}
