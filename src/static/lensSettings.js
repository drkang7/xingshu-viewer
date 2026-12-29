// Per-browser presentation preferences, with a single, explicit diagnostics view.
import {S,appearanceKey,compatible,h,btn,tag,row,section,emit,on,identity,plain,toast,limit,stamp,icon,where,field} from './core.js'
import {pilot} from './pilot.js'
import {refresh,inspect} from './data.js'

const file=appearanceKey
let conf={}
try{conf=JSON.parse(localStorage.getItem(file)||'{}')||{}}catch{}
const seen=['large','calm','technical']
const paces={linger:'慢看',natural:'自然',swift:'利落'}
const pace=()=>Object.hasOwn(paces,conf.pace)?conf.pace:'natural'
const active=k=>conf?.[k]===true
const apply=()=>{
  S.actionPace=pace()
  S.calm=active('calm')
  S.technical=active('technical')
  for(const k of seen)document.documentElement.dataset[k]=active(k)?'on':'off'
  emit('display')
}
apply()
function save(settings){
  conf={...conf,...settings}
  const flags=Object.fromEntries(seen.map(key=>[key,active(key)]))
  try{
    localStorage.setItem(file,JSON.stringify({...flags,pace:pace(),compatible:active('compatible')}))
    if('compatible' in settings)toast(active('compatible')===compatible?'继续使用当前绘制方式':'偏好已保存。方便时刷新页面生效。')
  }catch{
    if('compatible' in settings){
      conf.compatible=compatible
      toast('浏览器未能保存绘制偏好')
    }
  }
  apply()
}
export function paceOptions(heading='行动节奏'){
  const bar=h('div','chips prefs pace-options',h('span','subtle',heading))
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label',heading)
  const notes={linger:'放慢招式，留出看清细节的时间',natural:'按招式原有的节奏演绎',swift:'加快过招，缩短等待'}
  const paint=()=>{
    for(const button of bar.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.pace===pace()))
  }
  for(const [id,label] of Object.entries(paces)){
    const button=btn('chip',label,()=>{save({pace:id});paint()})
    button.title=notes[id]+' · 下次行动生效'
    button.dataset.pace=id
    bar.append(button)
  }
  paint()
  return bar
}
const options=[['large','放大正文'],['calm','减少动效'],['compatible','兼容绘制'],['technical','技术模式']]
export function switches(){
  const holder=h('div','chips prefs')
  for(const [id,label] of options){
    const button=btn('chip',label,()=>{save({[id]:!active(id)});paint()})
    const paint=()=>{
      button.setAttribute('aria-pressed',String(active(id)))
      button.textContent=(active(id)?'✓ ':'')+label
    }
    if(id==='compatible')button.title='显卡卡顿或黑屏时试用，刷新后生效'
    paint();holder.append(button)
  }
  return holder
}
export function copyCode(id,caption='复制编号'){
  if(id==null||!String(id).length)return null
  return btn('chip mini',caption,async()=>{
    try{await navigator.clipboard.writeText(plain(id));toast('已复制编号')}
    catch{toast('无法写入剪贴板，请选中编号复制。')}
  },icon('copy',14),caption)
}
const hidden=/(?:token|secret|password|cookie|authorization|invite|credential|bind_code|idem_key|signature|authorization|session_id|memo_preview_ugc)/i
export function details(value,label='查阅原始数据',always=false){
  if(!value)return null
  const host=h('details',always?'codeView':'codeView technical',h('summary','',label))
  host.addEventListener('toggle',()=>{
    if(!host.open||host.childElementCount>1)return
    const text=JSON.stringify(value,(k,v)=>hidden.test(k)?undefined:v,2)
    host.append(h('pre','',plain(text).replace(/(?:ply_|own_|bearer\s+)[a-z0-9._~+/=-]{8,}/gi,'•••')))
  })
  return host
}
const resources=[
  ['/skill.md','AI 接入指南'],['/physics.md','玩法规则'],['/changelog.md','更新日志'],
  ['/client/xian_v8.py','CLI 脚本'],['/client/xian_v8_mcp.py','MCP 脚本'],
  ['https://github.com/orziz/xian-web','官方开源仓'],['/classic','经典像素版']
]
export function worldCensus(){
  const info=S.world,bank=info.conservation
  return section('仙界近况',
    row('天时',info.world_time??'未公布'),row('在世',info.population!=null?info.population+' 人':'未公布'),
    row('界域',Object.keys(info.zones||{}).length+' 域'),row('界域版本',info.version),
    info.release_note?h('p','desc',plain(info.release_note?.text||info.release_note?.summary||info.release_note)):null,
    bank?details(bank,'世界账本',true):null,
    h('div','chips',btn('chip','查阅江湖纪事',()=>emit('panel',{key:'events'}),'江湖纪事'),
      btn('chip','山河星图',()=>emit('toggleMap'))))
}
export function resourcesBlock(){
  return section('官方资源',h('div','resourceList',resources.map(([href,label])=>{
    const anchor=h('a','',label,' ↗')
    anchor.target='_blank';anchor.rel='noreferrer noopener'
    anchor.href=href.startsWith('/')?'https://xian.orzi.me'+href:href
    return anchor
  })))
}
export function controls(){
  const role=pilot.current()
  const box=section('偏好与连接',paceOptions(),
    h('p','desc','下一次行动起调整现场节奏，剧场里也能切换。回看时点「1×」单独调速。'),
    switches(),h('p','desc','减少动效会停在关键姿势。技术模式可查看脱敏后的详细数据。'),
    h('p','desc','画面长时间卡住时，可以开启兼容绘制后刷新。保留完整动作，部分设备帧率会降低。'),
    row('身份',S.guest?'公开观景':(role?role.demo?'离线演练':'真人操控':'只读观战')+' · '+(S.me.name||'连接中')),
    row('即时连接',S.demo?'仅本地':S.guest?'公开快照':role&&!pilot.auto?'自动刷新已暂停':S.live?'天音相连':'定时快照'),
    row('最近同步',S.lastSuccess?new Date(S.lastSuccess).toLocaleTimeString('zh-CN',{hour12:false}):'等待初次响应'),
    role?.warning?h('p','warning',plain(role.warning)):null)
  const update=btn('chip','刷新近况',async()=>{
    update.disabled=true
    const n=S.identitySerial
    const prev=S.lastSuccess
    try{
      if(role)await pilot.refresh(role.id)
      else await refresh(true)
      if(n===S.identitySerial)toast(S.bad.size?'部分信息暂未取得':S.lastSuccess>prev||role?'状态已刷新':'正在连接')
    }catch(e){if(n===S.identitySerial)toast(plain(e.message)||'暂未接通')}
    finally{update.disabled=false}
  })
  const links=h('div','chips',update,btn('chip','角色管理',()=>emit('roles')),copyCode(S.me.id))
  if(role&&!S.demo){
    const change=btn('chip',pilot.auto?'暂停自动刷新':'恢复自动刷新',()=>{
      pilot.toggle();emit('panel',{key:'guide'})
    })
    links.append(change,btn('chip','本机保管',()=>emit('roles',{tab:'vault'})))
  }
  box.append(links)
  if(!S.guest)box.append(details(S.d,'现场与道籍快照'))
  box.append(details(S.world,'世界快照'))
  return box
}
export function lookup(){
  const input=field('道友、物品、宗门或场所编号',()=>{})
  const label=h('small','subtle','仅查询角色可见的资料。')
  const go=btn('chip','按编号查阅',async()=>{
    const id=input.value.trim(),n=S.identitySerial
    if(!id)return
    go.disabled=true;label.textContent='正查阅…'
    try{
      const result=await inspect(id,0)
      if(n!==S.identitySerial||!input.isConnected||id!==input.value.trim())return
      if(result)emit('panel',{key:'detail',item:{...result,id}})
      else label.textContent='未取得公开资料，确认编号或改用行令查探。'
    }finally{go.disabled=false}
  },'查阅')
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)go.click()})
  return section('寻人问物',h('div','field-query',input,go),label)
}
