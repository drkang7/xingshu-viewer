import {interiors,currentInterior} from './interior.js'
import {regions,landmarks,isShop} from './regions.js'
import {census} from './vista.js'
import {classify} from './theatreEvents.js'

// Decide before allocating any display surface. Never restart or replace
// a user's live session to change the rendering path.
export const appearanceKey='viewer.appearance.3'
export const compatible=(()=>{
  try{return JSON.parse(localStorage.getItem(appearanceKey)||'{}')?.compatible===true}
  catch{return false}
})()

// The only DOM construction path for game content is a text node.
// Never pass a game value into a URL, style, HTML parser, selector or executable string.
export const $ = id => document.getElementById(id)
export const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x))
export const frac = x => x-Math.floor(x)
export function hash(s) {
  let n=2166136261
  for (const ch of String(s)) n=Math.imul(n^ch.codePointAt(0),16777619)
  return n>>>0
}
export function plain(x) {
  return String(x??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,'')
}
export function ugc(x){
  if(x?.text!=null)return plain(x.text)
  const raw=plain(x?.fenced??(typeof x==='string'?x:''))
  const tag=raw.match(/^\s*⟦ugc ([a-z0-9_-]+)⟧\s*([\s\S]*?)\s*⟦\/ugc \1⟧\s*$/i)
  return tag?tag[2]:raw
}
export const limit=(s,n)=>{const a=Array.from(plain(s));return a.length>n?a.slice(0,n).join('')+'…':a.join('')}
export function append(node,...kids) {
  for(const x of kids.flat(Infinity)) {
    if(x===false||x==null) continue
    node.append(x instanceof Node?x:document.createTextNode(plain(x)))
  }
  return node
}
export function h(tag, cls, ...kids) {
  const n=document.createElement(tag)
  if(cls)n.className=cls
  return append(n,...kids)
}
export function btn(cls,label,fn,...kids) {
  const n=h('button',cls,...(kids.length?kids:[label]))
  n.title=plain(label)
  n.setAttribute('aria-label',plain(label))
  n.type='button'
  if(fn)n.addEventListener('click',fn)
  return n
}
export function bind(id,fn){$(id).addEventListener('click',fn)}
export function field(placeholder,fn,value='') {
  const el=h('input','search')
  el.type='search';el.autocomplete='off';el.placeholder=placeholder;el.value=value
  el.setAttribute('aria-label',placeholder)
  el.oninput=()=>fn(el.value)
  return el
}
export function select(items,chosen,fn,label) {
  const el=h('select','select')
  el.setAttribute('aria-label',label)
  for(const [value,name] of items){
    const opt=h('option','',name);opt.value=value;opt.selected=value===chosen;el.append(opt)
  }
  el.onchange=()=>fn(el.value)
  return el
}
export function txt(id,s){const v=plain(s),n=$(id);if(n&&n.textContent!==v)n.textContent=v}
export const tag=(s,cls='')=>h('span','tag '+cls,s)
export const row=(k,v)=>h('div','row',h('span','',k),h('b','',v??'未公开'))
export function section(title,...content){return h('section','block',h('h3','',title),...content)}
export function empty(s){return h('p','empty',s)}
export const zones=regions
// A local preference only. This does not assert a relationship in the game.
export let COMPANION='!none'
export function setLook(self,other,peer){
  S.look=self;S.peerLook=other
  COMPANION=peer&&peer!==S.me.id?peer:'!none'
}
export const hasPeer=()=>COMPANION!=='!none'
export const look=(peer=false)=>peer?(S.peerLook||'maple'):(S.look||'people0')
const crops={veil:[.56,.087],maple:[.534,.098],pine:[.402,.094],people0:[.61,.117],people1:[.60,.12],adepts2:[.48,.12],visitors3:[.57,.13]}
const portraits=new Map()
export function head(peer=false){
  const key=look(peer), node=h('img','')
  node.alt='';node.draggable=false;node.decoding='async'
  if(!portraits.has(key))portraits.set(key,artReady(key).then(image=>{
    if(!image)return src('daoSeal')
    const c=h('canvas','');c.width=c.height=180
    const ctx=c.getContext('2d',{willReadFrequently:true}),[u,v]=crops[key]||[.5,.12]
    const side=image.naturalHeight*.246
    const g=ctx.createLinearGradient(0,0,180,170)
    g.addColorStop(0,'#1a3444');g.addColorStop(1,'#657c78')
    ctx.fillStyle=g;ctx.fillRect(0,0,180,180)
    ctx.drawImage(image,image.naturalWidth*u-side/2,Math.max(0,image.naturalHeight*v-side*.47),side,side,0,0,180,180)
    // Portraits are tiny, cached per outfit for this document's lifetime.
    // Never synchronously read a GPU surface while opening the action panel.
    return new Promise(resolve=>c.toBlob(blob=>{
      resolve(blob?URL.createObjectURL(blob):src('daoSeal'))
    }))
  }))
  portraits.get(key).then(url=>{node.src=url})
  return node
}
const images=new Map(), panoramas=[]
export const nights=['spirit_market','central_plaza','cave','tea_house','herb_garden','qingyun_gate','azure_sword_peak','craft_valley','sunken_port','ancient_sword_tomb','lingxi_town','west_courier_town','beiguan_post']
const known=new Set([...interiors,...zones,...landmarks,...nights.map(z=>z+'_night'),'cave','shelter','counter','sprays','atlas','atelier','maple','pine','veil','fox','palm','handblade','daoSeal','museSea',
  ...['people','npc','crowd','adepts','guests','visitors','waveFx','embersFx'].flatMap(prefix=>[0,1,2,3].map(i=>prefix+i)),
  ...['things','tools','props','beasts','town','mount','jewelry'].flatMap(prefix=>Array.from({length:9},(_,i)=>prefix+i))])
export const src=k=>interiors.includes(k)?'/static/art/rooms/'+k.slice(5)+'.webp':known.has(k)?'/static/art/'+k+(['maple','pine'].includes(k)?'.png':'.webp'):''
export function pic(k,cls='') {
  if(k==='portrait'){const node=head();node.className=cls;return node}
  const n=h('img',cls);n.alt='';n.draggable=false
  if(known.has(k))n.src=src(k)
  return n
}
export function asset(k) {
  if(!known.has(k))return null
  if(!images.has(k)){
    // During cross-fades keep the current painting and one neighbour only.
    if(interiors.includes(k)||zones.includes(k)||k==='cave'||k.endsWith('_night')){
      panoramas.push(k)
      while(panoramas.length>2)images.delete(panoramas.shift())
    }
    images.set(k,pic(k))
  }
  const img=images.get(k)
  return img.complete&&img.naturalWidth?img:null
}
export const artReady=async k=>{
  asset(k);const img=images.get(k)
  if(!img)return null
  try{await img.decode();return img}catch{return null}
}
const lines={
  wind:'M3 8h13a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 1-2.5 2.5M4 16h7a3 3 0 1 1-3 3',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.4 2.4M18 18l2 2M4 20l2-2M18 6l2-2',
  dawn:'M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v4M4 7l2 2m14-2-2 2M1 12h2m18 0h2',
  moon:'M19 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 12 11ZM17 2v7M14 5.5h6',
  note:'M9 18V5l11-2v13M9 9l11-2M9 18c0 3-7 5-7 1 0-3 7-4 7-1ZM20 16c0 3-7 5-7 1 0-3 7-4 7-1Z',
  mute:'M11 17V5l9-2M11 9l9-2M11 17c0 4-8 6-8 2 0-3 8-5 8-2ZM16 14l6 6m0-6-6 6',
  hide:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M7 12c3-5 7-5 10 0-3 5-7 5-10 0Zm5 0h.01',
  eye:'M2 12Q12-2 22 12 12 26 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  help:'M4 4q4-2 8 1 4-3 8-1v15q-4-2-8 1-4-3-8-1V4ZM12 5v15M7 8v6M16 8v6',
  north:'M12 2l8 18-8-5-8 5Z M12 3v12',
  focus:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM12 1v6m0 10v6M1 12h6m10 0h6M12 10l2 2-2 2-2-2Z',
  find:'M16 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM14 15l7 7',
  folk:'M2 19c1-7 12-7 13 0M12 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Zm4-3a3.5 3.5 0 0 1 0 7m1 2q4 1 5 5',
  pin:'M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0ZM12 6l3 3-3 3-3-3Z',
  tags:'M4 4h16v12h-6l-4 4v-4H4ZM8 8h8m-8 4h6',
  close:'M5 5l14 14m0-14L5 19',
  expand:'M5 10V5h5m4 0h5v5M5 14v5h5m4 0h5v-5M7 17 17 7',
  back:'M10 5l-7 7 7 7M3 12h18',
  forward:'M8 5l7 7-7 7',
  share:'M4 11v9h16v-9m-8 5V2m-5 5 5-5 5 5',
  copy:'M9 8h11v13H9ZM15 5V3H4v13h2',
  download:'M4 16v5h16v-5M12 3v13M7 11l5 5 5-5',
  play:'M7 4l13 8-13 8Z',
  sword:'M9 13 19 3h2v3L11 16M5 12l7 7m-4-4-5 5m-1-1 3 3M4 3l6 6m7 8 4 4m-6-2 5-5',
  flame:'M12 2c2 7 9 8 7 15-3 8-16 5-14-4 0-2 2-4 3-5q0 3 2 4 3-5 2-10ZM10 20q-2-3 3-6 3 5 0 6',
  crystal:'M2 9l5-6h10l5 6-10 12ZM2 9h20M7 3l5 18 5-18',
  shield:'M3 5l9-3 9 3c0 9-2 13-9 17C5 18 3 14 3 5ZM8 12l3 3 5-6',
  check:'M4 12l5 5L20 6',
  refresh:'M20 9a8 8 0 1 0 0 6m0-11v5h-5',
  clock:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM12 6v6l4 3',
  market:'M3 10L5 4h14l2 6M5 13v7h14v-7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5',
  flower:'M12 20c-7-3-10-8-10-12 5 1 9 4 10 12ZM12 20c7-3 10-8 10-12-5 1-9 4-10 12ZM7 10l5-8 5 8M2 18q10 5 20 0',
  near:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16l6 6M6 10h8M10 6v8',
  far:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16l6 6M6 10h8',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14'
}
export function icon(name,size=20) {
  const ns='http://www.w3.org/2000/svg',n=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path')
  for(const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',stroke:'currentColor','stroke-width':1.55,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none','aria-hidden':true}))n.setAttribute(k,v)
  p.setAttribute('d',lines[name]||lines.flower);n.append(p);return n
}
let noteTimer
export function toast(msg,ms=2400){
  clearTimeout(noteTimer);txt('notice',msg);$('notice').classList.add('on')
  noteTimer=setTimeout(()=>$('notice').classList.remove('on'),ms)
}
const bus=new EventTarget()
export const on=(type,fn)=>bus.addEventListener(type,e=>fn(e.detail))
export const emit=(type,data)=>bus.dispatchEvent(new CustomEvent(type,{detail:data}))
export const BJ=()=>new Date(Date.now()+28800000)
export const clock=()=>BJ().toISOString().slice(11,16)
export const parseTime=v=>typeof v==='number'?v*(v<100000000000?1000:1):
  /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d)?$/.test(v)?Date.parse(v.replace(' ','T')+'+08:00'):Date.parse(v)
export const stamp=v=>plain(v).match(/\d\d:\d\d(?::\d\d)?/)?.[0]||'—'
export const tax=v=>v!=null&&Number.isFinite(+v)?Number((+v/100).toFixed(2))+'%':'未公开'
export const S={
  world:{}, d:{}, me:{}, self:{}, fx:{}, worldAt:0, readAt:0, live:false, syncing:false, initial:false,
  zone:'', away:'', gallery:false, petals:1, mode:'auto', phase:'day', clean:false, first:false, panel:'', selected:'', labels:false,
  detail:new Map(),detailsAt:new Map(), names:new Map(),events:[], messages:new Map(), unread:new Set(),
  contracts:null, org:'', lastSuccess:0, bad:new Set(),seen:new Set(), epoch:'',guard:false
}
export const here=()=>S.d.here||{}
export const active=()=>S.away||S.zone
export const local=()=>!!S.zone&&active()===S.zone
export const zone=(id=active())=>S.world.zones?.[id]||(id===S.zone?S.d.zone:null)||{}
export const where=(id=active())=>zone(id).name||id||'未显'
export const identity=id=>S.names.get(id)||id||'未公开'
export const people=()=>local()?(here().people||[]).filter(x=>!isShop(x)):(S.world.actors||[]).filter(x=>x.zone_id===active()&&x.id!==S.me.id&&!isShop(x))
// Local sight can contain richer shop details than the public roster.
export function shops(id=''){
  const sellers=new Map()
  for(const p of S.world.actors||[])if(isShop(p))sellers.set(p.id,p)
  for(const p of here().people||[])if(isShop(p))sellers.set(p.id,{...sellers.get(p.id),...p,zone_id:p.zone_id||S.zone})
  return [...sellers.values()].filter(p=>!id||p.zone_id===id)
}
export const vista=()=>census(S.world,active(),local(),people())
export const places=(id=active())=>{
  const vals=new Map((S.world.places||[]).filter(p=>p.zone_id===id).map(p=>[p.id,p]))
  if(id===S.zone) for(const p of here().places||[])vals.set(p.id,{...vals.get(p.id),...p})
  return [...vals.values()]
}
export const pools=()=>local()?here().pools||[]:(S.world.pools||[]).filter(x=>x.zone_id===active())
export const inside=()=>local()&&places().find(p=>p.id===S.d.zone?.inside)
export const shelter=()=>local()&&S.d.zone?.protected&&String(S.d.zone.prot_src).startsWith('shelter:')
export const painting=()=>local()&&(currentInterior(S)||(shelter()?'room_sanctuary':''))||active()
export const equipped=()=>S.d.bag?.filter(x=>x.eq)||[]
export const bond=()=>hasPeer()&&local()&&people().some(p=>p.id===COMPANION)&&S.me.guarding===COMPANION&&
  S.fx.resonance?.some(x=>/小周天/.test(x))
// The shelf, live reactions and replay must agree. A message, announcement or
// custom item name containing “炸炉” is not a furnace event.
export const eventKind=ev=>{
  const {family}=classify(ev)
  return Object.hasOwn(kinds,family)?family:'wind'
}
export const kinds={letter:'飞简',gift:'赠礼',smoke:'炉变',break:'境变',battle:'斗法',forge:'炼宝',rift:'秘境',wind:'纪事'}
export const pageKeys={roster:'人物录',vitals:'灵枢命盘',bag:'行囊鉴赏',skills:'五行周天',orgs:'宗门势力',market:'万宝集市',book:'星枢格物志',events:'江湖剧场',near:'在场风物',detail:'观物玉简',guide:'观景指南'}
