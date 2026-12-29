// A local map index. Only confirmed physical locations feed the trail.
// Looking at Gazetteer, opening a painting and starring are camera-only.
import {S,h,btn,icon,plain,emit,on,where,limit,select,toast} from './core.js'
import {terrainLabels} from './geography.js'
import {interior,themes} from './interior.js'
let stateKey='',saved=new Set(),realTrail=new Set(),filter='',query=''
const roleKey=()=>JSON.stringify(['atlas.v3',S.demo?'practice':S.playing?'manual':'watch',S.epoch,S.me?.id||'visitor'])
function boot(){
  const current=roleKey()
  if(current===stateKey)return
  stateKey=current;saved.clear();realTrail.clear();filter=query=''
  try{
    const d=JSON.parse(localStorage.getItem(current)||'{}')
    for(const id of Array.isArray(d.saved)?d.saved:[])if(typeof id==='string')saved.add(id)
    for(const id of Array.isArray(d.trail)?d.trail:[])if(typeof id==='string')realTrail.add(id)
  }catch{}
}
function commit(){
  if(!S.epoch||S.demo)return
  try{localStorage.setItem(stateKey,JSON.stringify({saved:[...saved],trail:[...realTrail]}))}
  catch{toast('浏览器未开放本地储存，先在当前页保存。')}
}
function record(){
  if(!S.epoch)return
  boot()
  if(!S.me?.id||!S.zone||S.zone!==S.d.zone?.id||realTrail.has(S.zone))return
  realTrail.add(S.zone);commit()
}
export function hasFoot(id){boot();return realTrail.has(id)}
export function pinned(id){boot();return saved.has(id)}
export function gate(){
  const o=S.world.active_secret_realm||S.world.realm_opening
  if(!o)return null
  return {...o,zone_id:o.zone_id||o.zone||o.entry_zone}
}
export const ancient=()=>S.d.zone?.ancient_realm||S.world.ancient_realm
const findPanel=h('dialog','paperDraft atlas-search')
findPanel.setAttribute('aria-label','查找地域与产业')
document.body.append(findPanel)
on('reset',()=>{if(findPanel.open)findPanel.close();stateKey='';saved.clear();realTrail.clear()})
on('me',record)
on('world',record)
function change(id){
  if(saved.has(id))saved.delete(id)
  else saved.add(id)
  commit()
}
export function pinButton(id,changed){
  const active=pinned(id)
  const b=btn('atlas-star'+(active?' saved':''),active?'取消收藏'+where(id):'收藏'+where(id),()=>{
    change(id);changed()
  },active?'★':'☆')
  b.setAttribute('aria-pressed',String(active))
  return b
}
function go(dest){emit('play',{path:'move',body:{dest}})}
function moveButton(id,name){
  return btn('chip solid','查看前往'+name+'的行程',()=>go(id),icon('forward',14),'看行程')
}
export function curiosities(detail,z,ps,mark){
  const id=z.id,a=ancient(),secret=gate()
  const options=h('div','atlas-domain-tools')
  if(S.playing&&id!==S.zone)options.append(moveButton(id,z.name))
  if(S.playing&&id===S.zone&&S.d.zone?.inside)options.append(btn('chip','准备离开场所',()=>go('out')))
  options.append(pinButton(id,mark))
  detail.insertBefore(options,detail.querySelector('.desc'))
  if(a&&a.entry_zone===id){
    const box=h('div','map-anomaly',h('b','',a.title||'上古秘境'),h('small','',a.max_major?'最高境界 '+a.max_major:''),h('p','',plain(a.note||'')))
    if(S.playing&&id===S.zone)box.append(btn('chip','核对入境行程',()=>go('rift'),'查探入口'))
    detail.append(box)
  }
  if(secret?.zone_id===id&&secret.note)detail.append(h('p','desc',plain(secret.note)))
  if(a?.paths&&S.playing&&S.zone===id){
    const routes=Object.entries(a.paths).filter(([,v])=>typeof v==='string')
    if(routes.length)detail.append(h('div','chips',routes.map(([path,name])=>btn('chip',name,()=>go(path)))))
  }
  if(!ps.length)return
  const estate=h('details','atlas-buildings',h('summary','','在地产业 · '+ps.length))
  estate.addEventListener('toggle',()=>{
    if(!estate.open||estate.childElementCount>1)return
    for(const p of ps){
      const list=h('div','chips')
      const open=btn('chip mini','打开 '+(p.name||p.id),()=>emit('panel',{key:'detail',item:p}),'查阅')
      if(Object.hasOwn(themes,p.kind))list.append(btn('chip mini','欣赏场所绘卷',()=>emit('placeArt',{item:p,key:interior(p,id,ps)}),'绘卷'))
      list.append(open)
      if(S.playing&&id===S.zone&&['cave','venue','room','garden','hall','portal'].includes(p.kind)&&S.d.zone?.inside!==p.id)
        list.append(btn('chip mini','核对进入场所',()=>go(p.id),p.kind==='portal'?'星门':'前往'))
      estate.append(h('section','',h('b','',p.name||p.id),h('small','',Object.hasOwn(themes,p.kind)?themes[p.kind]:p.kind_name||p.kind),list))
    }
  })
  detail.append(estate)
}

export function searchPlaces(pick,danger,visited){
  if(findPanel.open)return
  boot()
  const area=h('input','')
  area.placeholder='地名、地貌、产业、商号、编号'
  area.type='search';area.value=query;area.autocomplete='off';area.setAttribute('aria-label','查找地域')
  const tabs=h('div','atlas-filters')
  const hits=h('div','atlas-results scroll')
  const label=h('small','')
  const zones=Object.values(S.world?.zones||{}).filter(z=>z.id).sort((a,b)=>a.ring-b.ring||String(a.name).localeCompare(String(b.name),'zh-CN'))
  const properties=[...(S.world.places||[]),...(S.world.actors||[]).filter(a=>a.kind==='shop'||a.npc_shop),...(S.world.pools||[])]
  const linked=z=>properties.filter(x=>x.zone_id===z.id)
  const one=(z,k)=>k==='saved'?pinned(z.id):k==='new'?!visited(z.id):k==='secret'?gate()?.zone_id===z.id||ancient()?.entry_zone===z.id:!k||k===z.safety
  const choose=id=>{findPanel.close();pick(id)}
  const visible=()=>{
    const q=query.trim().toLowerCase()
    const rows=zones.filter(z=>one(z,filter)).map(z=>{
      const home=linked(z),owned=home.filter(p=>q&&[p.id,p.name,p.kind_name].join(' ').toLowerCase().includes(q))
      const label=terrainLabels.get(z.terrain)||terrainLabels.get(z.biome)||z.biome||z.terrain
      if(owned.length||!q||[z.name,z.id,label,S.world.domains?.[z.domain]?.name,danger(z).label].join(' ').toLowerCase().includes(q))return {z,label,owned}
    }).filter(Boolean)
    label.textContent=rows.length?'共 '+rows.length+' 域，点地名定位或用 ☆ 收藏':'未找到匹配地域'
    hits.replaceChildren(...rows.map(({z,label,owned})=>{
      const mark=pinButton(z.id,()=>{visible();emit('atlasPins')})
      const r=danger(z),meta=[r.label,z.id===S.zone?'所在':visited(z.id)?'已到访':'',label,S.world.zone_counts?.[z.id]?.population!=null?S.world.zone_counts[z.id].population+' 人':''].filter(Boolean)
      const open=btn('atlas-match','定位'+z.name,()=>choose(z.id),h('b','',z.name),h('small','',meta.join(' · ')))
      if(owned.length)open.append(h('small','atlas-match-own',limit(owned.map(v=>v.name||v.id).join('、'),52)))
      open.dataset.risk=r.kind
      return h('div','atlas-pinrow',mark,open,S.playing&&z.id!==S.zone?btn('chip','行程 · '+z.name,()=>{findPanel.close();go(z.id)},'行程'):null)
    }))
  }
  const choices=[['','全部'],['saved','收藏'],['safe','安全区'],['wild','荒野'],['secret','秘境']]
  if(S.me.id)choices.push(['new','未点亮'])
  const refresh=()=>{
    tabs.replaceChildren(...choices.map(([k,title])=>{
      const b=btn('chip mini'+(k===filter?' active':''),title,()=>{filter=k;refresh();visible()})
      b.setAttribute('aria-pressed',String(k===filter));return b
    }))
  }
  refresh()
  area.oninput=()=>{query=area.value;visible()}
  area.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)hits.querySelector('button.atlas-match')?.click()}
  findPanel.replaceChildren(h('div','passportHead',h('h2','','山河索引'),btn('icon-btn','收起山河索引',()=>findPanel.close(),icon('close'))),area,tabs,label,hits)
  visible()
  findPanel.showModal();area.focus()
}
