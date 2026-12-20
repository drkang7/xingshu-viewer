import {S,h,btn,field,on,emit,empty,plain,toast,where} from './core.js'
import {observe,observeOrg,resetEvidence,archiveStatus,hydrate} from './affinity.js'
import {enqueue,sampleCircles,readArchive} from './data.js'
import {contacts,sections,subset,packNotes,unpackNotes} from './roster.js'

const notes=new Map(),drafts=new Map()
let tab='all',query='',opened='',edit='',top=0,owner='',current=null,dirty=false
function clear(){
  resetEvidence(S);notes.clear();drafts.clear();owner=query=opened=edit='';tab='all';top=0;current=null;dirty=false
}
on('reset',clear)
on('closeAll',()=>{current=null})
function sync(){
  if(current?.root.isConnected&&S.panel==='roster')current.update()
}
function refreshEvidence(){
  if(current?.root.isConnected&&!edit)sync()
  else observe(S)
}
on('messages',({ch})=>{if(['dm','org','room'].includes(ch))refreshEvidence()})
on('circleSample',({id,rows})=>{observeOrg(S,id,rows);sync()})
// Keep the reader's scroll and focus steady during unrelated world traffic.
const visited=new WeakSet()
on('history',()=>{
  let changed=false
  for(const e of S.events){
    if(visited.has(e))continue
    visited.add(e)
    if(['say_room','say_org','say_dm','trade_settled','contract_settled','face_give'].includes(e.kind))changed=true
  }
  if(changed)refreshEvidence()
})
on('detail',id=>{if(id.startsWith('org_')||id===opened)sync()})
on('me',sync)
on('world',sync)
function saveFile(){
  if(!notes.size||!S.epoch||S.me.id!==owner)return
  const file=new Blob([packNotes(S.me.id,S.epoch,notes)],{type:'application/json'})
  const url=URL.createObjectURL(file),a=h('a')
  a.href=url;a.download='星枢人物手记.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  dirty=false;sync()
}
async function restore(file){
  const actor=S.me.id,epoch=S.epoch
  if(!file)return
  try{
    if(file.size>12*1024*1024)throw Error()
    const rows=unpackNotes(await file.text(),actor,epoch)
    if(new Set([...notes.keys(),...rows.keys()]).size>3000)throw Error()
    if(S.me.id!==actor||epoch!==S.epoch)return
    let added=0
    for(const [id,n] of rows)if(!notes.has(id)&&!drafts.has(id)){notes.set(id,n);added++}
    tab='notes';opened=edit=query='';top=0
    if(current){current.search.value='';current.list.scrollTop=0}
    sync()
    toast('读入 '+added+' 位手记，跳过 '+(rows.size-added)+' 位已有记录')
  }catch{toast('无法读入，请选择同一角色、同一世界的手记文件。')}
}
function chip(text,type=''){
  return h('span','bookBadge '+type,text)
}
function caption(p){
  return [p.realm,p.links[0]?.name,p.links[0]?.title,p.links.length>1?'另 '+(p.links.length-1)+' 家':'',
    p.here?'同区':'',p.total?'传音 '+p.total+' 条':'',p.reason.has('守护中')?'守护中':'',!p.here&&!p.links.length&&!p.count&&!p.reason.has('守护中')?p.hints[0]:''].filter(Boolean).join(' · ')||p.id
}
function writer(p,redraw){
  const n=drafts.get(p.id)||{text:p.note?.text||''}
  const area=h('textarea','bookText')
  area.placeholder='记一段相遇，或下次想聊的事…';area.maxLength=500;area.rows=3;area.value=n.text
  area.setAttribute('aria-label','人物手记');area.spellcheck=false;area.autocomplete='off'
  area.oninput=()=>drafts.set(p.id,{text:area.value})
  const finish=()=>{
    const text=plain(area.value).trim()
    if(notes.size>=3000&&!notes.has(p.id)){toast('手记已达 3000 位上限');return}
    if(!text)notes.delete(p.id)
    else notes.set(p.id,{text,name:plain(p.name).slice(0,160)})
    dirty=notes.size>0;drafts.delete(p.id);edit='';redraw()
  }
  return h('div','bookEditor',area,
    h('div','bookCommands',btn('bookPrimary','记入本页',finish),btn('','取消',()=>{drafts.delete(p.id);edit='';redraw()})),
    h('small','','清空文字再保存可移除手记。刷新前请导出，文件仅供本人保管。'))
}
function reasoning(a){
  if(!a)return h('div','affReason','暂缺可核实的互动。同门、同区和手记不计分。')
  return h('div','affReason',
    h('div','affTitle',h('b','','好感估算 '+a.score+' / 100'),h('span','',a.label)),
    a.parts.map(item=>h('div','affStep',h('span','',item.label),h('b',item.value<0?'cost':'',item.value>0?'+'+item.value:String(item.value)))),
    h('small','','以 50 为中性起点，近期往来权重更高。历史互动长期保留，满分 100。'))
}
function profile(p,redraw){
  const commands=h('div','bookCommands')
  if(p.count)commands.append(btn('bookPrimary','查看双向传音',()=>emit('mail',{ch:'dm',mid:p.last}),'看传音'))
  commands.append(btn('','查看公开资料',()=>emit('panel',{key:'detail',item:{...p.live,id:p.id,name:p.name,realm:p.realm,type:'actor',typeKey:'people'}}), '查道籍'))
  commands.append(btn('',p.note?'改手记':'写手记',()=>{
    edit=p.id;redraw()
    const area=current?.root.querySelector('.bookText')
    area?.focus({preventScroll:true});area?.scrollIntoView({block:'nearest'})
  }))
  return h('div','bookProfile',
    h('div','bookId',p.id,p.count?'　可回看 · 收 '+(p.count-p.out)+' · 发 '+p.out:''),
    p.total>p.count?h('div','bookRole','累计传音 '+p.total+' 条 · 历史只存互动摘要'):null,
    reasoning(p.affinity),
    p.links.map(o=>h('div','bookRole',o.name,' · ',o.title)),
    p.note?.text&&edit!==p.id?h('p','bookNote',p.note.text):null,
    edit===p.id?writer(p,redraw):commands)
}
function entry(p,redraw){
  const isOpen=opened===p.id
  const a=p.affinity
  const badge=chip('好感 '+(a?.score??'—'),'affinity '+(!a?'unknown':a.score<50?'low':a.score>=70?'warm':'known'))
  badge.title=a?'基于已见互动估算 · '+a.label:'暂缺可核实的互动'
  const badges=h('span','bookBadges',badge,
    p.shared.size?chip('同门×'+p.shared.size,'gold'):null,
    p.total?chip('传音 '+p.total+' 条','blue'):null,
    p.here?chip('同区','jade'):null,
    p.note?.text?chip('记','ink'):null)
  const line=btn('bookLine',p.name+' · '+badge.textContent+' · '+caption(p),()=>{
    opened=isOpen?'':p.id;edit='';redraw()
    const active=current?.list.querySelector('.bookOpen')
    active?.scrollIntoView({block:'nearest'})
  },h('span','bookHead',h('b','',p.name),badges),h('span','bookCaption',caption(p)))
  line.setAttribute('aria-expanded',String(isOpen))
  const card=h('article','bookEntry'+(isOpen?' bookOpen':''),line,isOpen?profile(p,redraw):null)
  card.dataset.peer=p.id
  return card
}
export function mountRoster(root){
  const identity=S.me.id
  if(owner&&owner!==identity)clear()
  owner=identity||''
  const tabs=h('div','bookTabs'),list=h('div','bookList scroll'),info=h('div','bookInfo')
  const search=field('搜索道号、境界、宗门、身份、手记',s=>{query=s;restart()},query)
  const picker=h('input');picker.type='file';picker.hidden=true;picker.accept='.json,application/json'
  picker.onchange=()=>{restore(picker.files?.[0]);picker.value=''}
  const send=btn('','导出手记',saveFile),receive=btn('','读入手记',()=>picker.click())
  const hint=h('span','')
  const foot=h('div','bookFoot',hint,h('div','bookFiles',receive,send),picker)
  const count=h('span','bookTotal')
  root.parentElement.querySelector('.panelTop h2').append(count)
  root.append(tabs,search,info,list,foot)
  list.onscroll=()=>{if(current?.list===list)top=list.scrollTop}
  function restart(){
    edit=opened='';list.scrollTop=top=0;render()
  }
  function render(){
    const rows=contacts(S,notes),shown=subset(rows,tab,query)
    const total=sections.find(t=>t[0]===tab)
    count.textContent=total[1]+' '+shown.length+' 位'
    tabs.replaceChildren(...sections.map(([key,title,keep])=>{
      const size=rows.filter(keep).length
      const b=btn('',title+' '+size,()=>{tab=key;restart()},title,h('span','',size))
      b.dataset.tab=key;b.setAttribute('aria-pressed',String(key===tab))
      return b
    }))
    const own=S.me.orgs||[],loaded=own.filter(o=>Array.isArray(S.detail.get(o.id)?.members))
    const location=tab==='here'?where(S.zone)+' · 角色所在地域':tab==='dm'?'累计传音 · 仅能回看已载入的正文':
      tab==='notes'?'手记不影响好感 · 只在本页使用':'名册 '+loaded.length+'/'+own.length+' · 好感估算 · 已接入本机存档'
    const state=archiveStatus(S)
    info.textContent=state==='offline'?'本地存档暂不可用 · 仅显示已知互动':state==='loading'?'正在核对本地互动记录…':location
    hint.textContent=drafts.size?'有手记尚未保存':dirty?'刷新前请导出手记':'手记仅留在本页'
    send.disabled=!notes.size||!S.epoch;receive.disabled=!S.me.id||!S.epoch
    const offset=list.scrollTop
    const focusId=document.activeElement?.closest('.bookEntry')?.dataset.peer
    const focused=list.contains(document.activeElement)
    const text=query.trim()?'未找到匹配的道友。':tab==='notes'?'点开道友即可写下手记。也可读入自己导出的手记。':tab==='dm'?'还没有能确认对方身份的传音。':tab==='here'?'当前没有其他可见的道友。':'尚未见到道友，稍后再来看看。'
    list.replaceChildren(...(shown.length?shown.map(p=>entry(p,render)):[empty(text)]))
    list.scrollTop=offset
    if(focused)([...list.children].find(e=>e.dataset.peer===focusId)?.querySelector('.bookLine')||list.querySelector('.bookOpen .bookLine'))?.focus({preventScroll:true})
  }
  let last=''
  function update(){
    if(owner&&S.me.id!==owner){clear();root.replaceChildren(empty('角色已切换，请重新打开人物录。'));return}
    if(!owner)owner=S.me.id||''
    const ids=(S.me.orgs||[]).map(o=>o.id).sort((a,b)=>Number(a.startsWith('org_npc_'))-Number(b.startsWith('org_npc_')))
    const key=S.epoch+'#'+ids.join(',')
    if(last!==key){last=key;enqueue(ids,'roster',180000);sampleCircles()}
    hydrate(S,readArchive).then(changed=>{
      if(changed&&current?.root===root&&root.isConnected&&!edit)render()
    })
    if(!edit)render()
  }
  current={root,list,search,update}
  edit='';update();list.scrollTop=top
}
