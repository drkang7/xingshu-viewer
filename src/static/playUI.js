import {workFacts} from './settlement.js'
import {deskRound,deskRewards} from './playOutcome.js'
import {missedHit} from './battleReport.js'
// Inline jade desk. Contents are drawn as nodes in the scene's existing DOM.
// All titles, names and details received from the game stay plain text.
import {S,h,btn,icon,pic,limit,plain,ugc} from './core.js'
import {landmark} from './regions.js'
import {interior,themes} from './interior.js'
import {itemPic} from './itemArt.js'
import {actorArt,material} from './scene.js'
import {list,text,fmt,tr,display,fieldText,labels,namesFor,fieldLines,custody,person,getZone,statusOf} from './playRules.js'
import {lines,has,blurb,byId} from './playModel.js'
import {burstFacts,conduitPlan,ownBurstSources} from './playConduit.js'

export const mini=(...x)=>h('small','xp-mini',...x)
export const copy=(...x)=>h('p','xp-copy',...x)
export const wrap=(...x)=>h('div','xp-wrap',...x)
export const line=(...x)=>h('div','xp-line',...x)
export const stack=(...x)=>h('div','xp-stack',...x)
export const grid=(...x)=>h('div','xp-grid',...x)
export const caption=(title,meta='')=>h('div','xp-caption',h('h3','',title),meta&&mini(meta))
export const hint=(s,type='')=>h('p','xp-hint'+(type?' xp-'+type:''),s)
export const info=(k,v)=>h('div','xp-info',h('span','',k),h('b','',v??'未显'))
export const stat=(k,v)=>h('div','xp-stat',mini(k),h('b','',v??'未显'))
export const stats=(...x)=>h('div','xp-stats',...x)
export const badge=(s,mood='')=>h('span','xp-badge'+(mood?' xp-'+mood:''),s)
export function action(name,fn,style='',ic=''){
  const n=btn('xp-btn'+(style?' xp-'+style:''),name,fn,ic?icon(ic,16):null,name)
  return n
}
export function ib(name,fn,ic){return btn('xp-ib',name,fn,icon(ic,18))}
export const primary=(name,fn,ic='forward')=>action(name,fn,'primary',ic)
export const quiet=(name,fn,ic='')=>action(name,fn,'quiet',ic)
export const danger=(name,fn,ic='')=>action(name,fn,'danger',ic)
export const chosen=(name,fn,picked,ic='')=>{
  const b=action(name,fn,'choice',ic)
  b.setAttribute('aria-pressed',String(!!picked))
  return b
}
export function pickRow(label,meta,art,fn,tail=icon('forward',15),selected=false){
  const n=btn('xp-option',label,fn,art,h('span','xp-opttext',h('b','',label),meta?mini(meta):null),tail)
  if(selected)n.setAttribute('aria-pressed','true')
  return n
}
export function check(label,yes,change){
  const b=h('input','')
  b.type='checkbox';b.checked=!!yes;b.setAttribute('aria-label',label)
  b.onchange=()=>change(b.checked)
  return h('label','xp-check',b,h('span','',label))
}
export function input(label,val='',change=null,type='text'){
  const e=h(type==='area'?'textarea':'input','xp-input')
  if(type!=='area')e.type=type
  if(type==='number')e.inputMode='numeric'
  e.value=val??'';e.placeholder=label;e.autocomplete='off';e.setAttribute('aria-label',label)
  if(change)e.oninput=()=>change(e.value,e)
  return e
}
export function art(r,o,kind='',className='xp-icon'){
  if(!o)return itemPic('wrapped_goods',className)
  if(o.template||o.trade_id||o.party_a||kind==='trade'||/^(?:ct|trd)_/.test(o.id))return itemPic('contract',className)
  if(o.id==='out'||o.id==='outside'||o.kind==='route'||o.link_id&&kind==='dest')
    return itemPic({kind:'route',mode:o.mode,link_id:o.link_id},className)
  if(kind==='plot'||o.kind==='deed'||o.typeKey==='land')return itemPic({...o,kind:'deed'},className)
  if(o.type==='resource'||o.kind==='lesson')return itemPic(o,className)
  if(o.id===r.id&&r.id)return pic('portrait',className+' xp-face')
  if(has(r.snap.zones,o.id))return pic(landmark(o.id),className)
  if(o.type==='beast'||o.type==='monster'||o.beast)return pic(actorArt({...o,type:'beast'}),className)
  if(o.kind==='shop')return pic('counter',className)
  if(has(themes,o.kind)&&o.id){
    const frame=pic(interior(o,r.look.zone.id,list(r.look.here.places)),className+' xp-place')
    frame.onerror=()=>frame.replaceWith(pic(material(o),className))
    return frame
  }
  if(byId(r.look.here.places,o.id)||has(themes,o.kind))return pic(material(o),className)
  if(o.typeKey==='array'||byId(r.look.here.arrays,o.id))return itemPic({...o,kind:o.kind||'array'},className,S.detail?.get(o.id))
  if(['person','contact','member','application','winner','successor'].includes(kind)||/^(p|npc)_/.test(o.id)||byId(r.look.here.people,o.id)){
    return pic(actorArt(o),className+' xp-face')
  }
  if(['org','myOrg','treasury'].includes(kind)||/^org_/.test(o.id))return pic('tools3',className)
  if(o.id==='@self'||o.id==='self')return pic('portrait',className+' xp-face')
  if(o.id==='@stones')return itemPic('stones',className)
  if(String(o.id).startsWith('@')){
    const key=o.id.slice(1)
    const item=byId(r.look.bag,key)
    const array=byId(r.look.here.arrays,key)
    return item?itemPic(item,className):array?itemPic({...array,kind:array.kind||'array'},className):itemPic('wrapped_goods',className)
  }
  if(kind==='manual'||['gongfa','xinfa'].includes(o.slot))return itemPic({...o,kind:'manual'},className)
  return itemPic(o,className,S.detail?.get(o.id))
}
export function heading(r,object,tag='',kind=''){
  const name=display(object)
  return h('div','xp-target',art(r,object,kind,'xp-icon xp-big'),
    h('div','xp-opttext',tag&&mini(tag),h('strong','',name),mini(blurb(r,kind,object))))
}
export function labeled(name,control,help='',required=false){
  return h('div','xp-field',h('div','xp-label',name,required?h('i','','✦'):null),control,help&&mini(help))
}
export const modes=(modes,k,choose)=>wrap(modes.map(([x,t])=>chosen(t,()=>choose(x),k===x)))
export function quantity(label,n,min,max,change){
  const e=input(label,n,null,'number')
  e.min=String(min)
  if(max!=null)e.max=String(max)
  e.step='1'
  const left=ib('减少'+label,()=>set(Number(e.value||0)-1),'minus')
  const right=ib('增加'+label,()=>set(Number(e.value||0)+1),'plus')
  const sync=()=>{
    left.disabled=Number(e.value)<=min
    right.disabled=max!=null&&Number(e.value)>=max
  }
  const set=v=>{
    if(!Number.isSafeInteger(v)||v<min||max!=null&&v>max){e.value=String(n);return}
    e.value=String(v);sync();change(v)
  }
  e.onchange=()=>set(Number(e.value));sync()
  return h('div','xp-step',left,e,right)
}
export function pager(n,page,size,change,title='条目'){
  if(n<=size)return null
  const pages=Math.ceil(n/size)
  const back=ib(title+'上一页',()=>change(page-1),'back')
  const next=ib(title+'下一页',()=>change(page+1),'forward')
  back.disabled=page<=0;next.disabled=page+1>=pages
  return h('div','xp-pager',back,mini((page+1)+' / '+pages+'　共 '+n+' 条'),next)
}
export function pages(rows,fn,size=8,label='条目'){
  const holder=stack()
  const show=page=>{
    const items=rows.slice(page*size,(page+1)*size)
    holder.replaceChildren(...items.map((o,i)=>fn(o,i+page*size)).filter(Boolean))
    const nav=pager(rows.length,page,size,p=>{show(p);holder.scrollIntoView({block:'nearest'})},label)
    if(nav)holder.append(nav)
  }
  show(0)
  return holder
}
const skip=k=>/token|secret|authorization|invite|bind_code|^code$|password|cookie|idem_key|session_id|credential|signature|memo_preview_ugc/i.test(k)
const captionFor=k=>k==='manyParticipants'?'多人交锋':has(labels,k)?labels[k]:tr(k)
const detailLabel=(k,v,names)=>{
  if(k==='text'||k==='fenced')return text(v,'')
  if(typeof v==='number'&&Number.isFinite(v))return fmt(v)
  if(/_ugc$/.test(k))return ugc(v)
  return fieldText(k,v,names)
}
export function fold(name,draw,open=false){
  const node=h('details','xp-fold',h('summary','',name))
  let ready=false
  const load=()=>{
    if(ready||!node.open)return
    ready=true
    try{node.append(draw())}catch{node.append(hint('该项未能展开。'))}
  }
  node.ontoggle=load
  node.open=open
  if(open)load()
  return node
}
// Each nested object is expanded on demand, and every list is pageable.
// No truncation or JSON dump is needed to get to a detailed numerical field.
export function detail(r,data,title='',open=false){
  const names=r?namesFor(r):new Map()
  const rows=(obj,depth=0)=>{
    if(obj==null||typeof obj!=='object')return copy(text(obj))
    const kv=Object.entries(obj).filter(([k,v])=>!skip(k)&&v!=null&&v!==''&&(!Array.isArray(v)||v.length))
    if(!kv.length)return mini('无更多记录')
    return pages(kv,([k,v],i)=>{
      const atom=typeof v!=='object'||/_ugc$/.test(k)
      const label=Array.isArray(obj)?(atom?'第 '+(i+1)+' 项':text(v.name||v.title_ugc||v.display_name_ugc||v.summary||v.note,'第 '+(i+1)+' 项')):
        k==='loot_stones'&&obj.place_id&&obj.beast_id?'地上遗落灵石':names.get(k)||captionFor(k)
      if(atom)return info(label,detailLabel(k,v,names))
      const sub=Array.isArray(v)?v.length+' 项':text(v,'')
      return fold(lines(label,sub!==label?limit(sub,44):''),()=>rows(v,depth+1))
    },depth?9:12)
  }
  return title?fold(title,()=>rows(data),open):rows(data)
}
export const craftSymbols={brew:'cauldron',forge:'sword',talisman:'talisman',refine:'spirit_ore',breed:'pet',copy:'manual'}
const receiptSymbols={move:'tools0',look:'tools5',take:'things3',use:'things0',give:'tools8',train:'tools2',
  make:'tools1',fight:'beasts6',trade:'tools4',contract:'tools5',build:'tools3',join:'tools7',say:'tools6'}
export function receiptArt(r,entry,cls='xp-icon'){
  const d=entry.data||{},item=d.item||d.product||d.result?.item
  if(item&&typeof item==='object'&&!Array.isArray(item))return art(r,item,'',cls)
  if(entry.path==='make'&&has(craftSymbols,entry.mode))return itemPic({key:craftSymbols[entry.mode],name:entry.title},cls)
  if(entry.path==='move')return itemPic({kind:'route',mode:d.mode||d.method,link_id:d.link_id},cls)
  if(entry.path==='train')return itemPic({kind:'lesson',track:d.track||entry.mode},cls)
  if(entry.path==='contract')return itemPic('contract',cls)
  if(entry.path==='fight'){
    const encounter=deskRound(d,entry.pending,entry.path,{mode:entry.mode})
    const beast=list(encounter?.members).find(o=>o.beast)
    if(beast)return art(r,beast,'',cls)
    if(entry.mode!=='hunt')return itemPic({key:'sword',name:'灵剑'},cls)
  }
  return pic(has(receiptSymbols,entry.path)?receiptSymbols[entry.path]:'daoSeal',cls)
}
export function conduitCard(r,value,brief=false){
  const plan=conduitPlan(r,value,r.id===S.me.id?S.detail:null)
  if(!plan.selected)return mini('按量引灵可从兵器、储灵器、灵石、修为或阵力取用。实际导流看战报。')
  const card=h('div','xp-bill',caption('引灵爆发',plan.distance),
    plan.rows.map(([k,v])=>info(k,v)))
  if(!brief)card.append(mini('兵器可自引，也可借带导流的主武导引外源。近身或室内聚束减弱，超出承载的余灵会溢散。'))
  card.append(mini('聚束看器物承载和抽灵量的平方根，取较小者。专注槽位另算。'))
  return card
}
export function combatFacts(data,prior=''){
  const {rows,notes}=burstFacts(data)
  const out=rows.map(({caption,value,field})=>{
    const n=info(caption,value)
    n.title='回执字段 · '+field
    return n
  })
  for(const note of notes)if(note!==prior)out.push(copy(note))
  return out
}
function combatSettlement(r,d,prior,pending,path,command){
  const nodes=[],shown=new Set()
  for(const payload of ownBurstSources(d,r.id,pending,path,command)){
    for(const n of combatFacts(payload,prior)){
      if(shown.has(n.textContent))continue
      shown.add(n.textContent);nodes.push(n)
    }
    for(const hit of payload.timeout?[]:list(payload.hits)){
      const facts=combatFacts(hit,prior)
      if(!facts.length)continue
      const target=hit.target||hit.target_id
      const title=target?namesFor(r).get(target)||text(hit.target_name||target):''
      const label=lines(title&&'目标 · '+title,missedHit(hit,payload))
      nodes.push(stack(label&&mini(label),facts))
    }
  }
  return nodes.length?h('div','xp-bill',caption('交锋实录'),...nodes):null
}
export function report(r,entry,command={mode:entry.mode}){
  const d=entry.data||{},won=entry.receipt?.won
  const round=deskRound(d,entry.pending,entry.path,command)
  const pending=entry.ok&&!entry.receipt&&(entry.pending||!round&&d.combat?.submitted)
  const status=entry.uncertain?'待核对':won===false?'失利':!entry.ok?'未成':pending?(entry.waitLabel||'待结算'):won===true?'得胜':'已回执'
  const mood=entry.uncertain||pending?'':won===false||!entry.ok?'warn':won===true||!round&&entry.path!=='fight'?'ok':''
  const b=entry.receipt
  const strikes=fieldLines(d)
  // Compact cards keep a full one-line message. In the expanded view the
  // verdict and gains already have their own places, so show them once.
  const summary=b?lines(b.round!=null?'第 '+b.round+' 轮':'',b.target,b.note!==b.title&&b.note):entry.message||'收到回执。'
  const n=stack(h('div','xp-result',
    receiptArt(r,entry,'xp-icon xp-big'),
    h('div','xp-opttext',mini(lines(entry.at,status)),h('strong','',entry.title||'行动'))),
    summary&&hint(summary,mood),
    workFacts(entry.path,d).map(([name,value])=>info(name,value)),
    strikes.map(s=>copy(s)),
    custody(d.forming).map(o=>info(o.title,o.ready?'已定形':o.due)),
    deskRewards(b,strikes).map(o=>info(o.label,o.value)))
  if(entry.path==='fight'||round){
    const facts=combatSettlement(r,d,b?.note||entry.message,pending,entry.path,command)
    if(facts)n.append(facts)
  }
  if(entry.order?.length)n.append(h('div','xp-bill',caption('下令时',r.demo?'本页演练':'提交内容'),
    entry.order.map(([k,v])=>info(k,v))))
  if(Object.keys(d).length)n.append(detail(r,d,'完整回执'))
  return n
}
export function journey(r,d){
  const result=stack()
  const energy=d.stamina_cost??d.total_cost??d.cost
  if(energy!=null||d.ready!=null)result.append(stats(
    d.ready!=null&&stat('路线',d.ready?'可达':'受阻'),
    stat('耗精',fmt(energy)),stat('现有',fmt(r.look.me.stamina))))
  if(d.note)result.append(copy(text(d.note)))
  if(d.warning)result.append(hint(text(d.warning),'warn'))
  const steps=list(d.route)
  if(steps.length)result.append(h('div','xp-route',steps.map(s=>
    h('div','xp-waypoint',itemPic({kind:'route',mode:s.mode||s.via||s.method||s.transport,link_id:s.link_id},'xp-icon'),h('div','xp-opttext',
      h('b','',s.name||getZone(r,s.id)),mini(lines(s.safety==='safe'?'护持':s.safety==='wild'?'荒野':'',s.cost!=null&&fmt(s.cost)+' 精',text(s.threat||s.warning||s.risk,''))))))))
  result.append(detail(r,d,'逐段风险与完整行程'))
  return result
}
export function bigLink(title,artwork,desc,fn){
  return btn('xp-link',title,fn,pic(artwork,'xp-linkart'),h('div','xp-opttext',h('b','',title),mini(desc)))
}
export const roleLabel=r=>r.observer?'观景':r.demo?'演练':'本人操作'
export function tally(r){
  const e=r.look.active_effects||r.look.me_detail?.active_effects||{}
  const m=r.look.me
  return stats(stat('精力',m.stamina==null?'未显':m.stamina+(m.max_stamina?'/'+m.max_stamina:'')),stat('灵石',fmt(m.stones)),stat('战力',fmt(m.power)),
    e.injured_min_left?stat('伤势',e.injured_min_left+' 分'):stat('当下',statusOf(r)))
}
