import {S,h,btn,field,on,emit,empty,plain,toast,where} from './core.js'
import {enqueue} from './data.js'
import {contacts,sections,subset,packNotes,unpackNotes} from './roster.js'

const notes=new Map(),drafts=new Map()
let tab='all',query='',opened='',edit='',top=0,owner='',current=null,dirty=false
function clear(){
  notes.clear();drafts.clear();owner=query=opened=edit='';tab='all';top=0;current=null;dirty=false
}
on('reset',clear)
on('closeAll',()=>{current=null})
function sync(){
  if(current?.root.isConnected&&S.panel==='roster')current.update()
}
on('messages',({ch})=>{if(['dm','org','room'].includes(ch))sync()})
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
    p.here?'同区':'',p.count?'传音 '+p.count+' 条':'',p.reason.has('守护中')?'守护中':'',!p.here&&!p.links.length&&!p.count&&!p.reason.has('守护中')?p.hints[0]:''].filter(Boolean).join(' · ')||p.id
}
function writer(p,redraw){
  const n=drafts.get(p.id)||{score:p.note?.score??'',text:p.note?.text||''}
  const input=h('input','bookScore'),area=h('textarea','bookText')
  input.type='number';input.min='0';input.max='100';input.step='1';input.placeholder='未评';input.value=n.score
  input.setAttribute('aria-label','个人好感评分')
  area.placeholder='记一段相遇，或下次想聊的事…';area.maxLength=500;area.rows=3;area.value=n.text
  area.setAttribute('aria-label','人物手记');area.spellcheck=false;area.autocomplete='off'
  input.oninput=area.oninput=()=>drafts.set(p.id,{score:input.value,text:area.value})
  const finish=()=>{
    if(!input.checkValidity()){input.reportValidity();return}
    const score=input.value===''?null:input.valueAsNumber,text=plain(area.value).trim()
    if(notes.size>=3000&&!notes.has(p.id)){toast('手记已达 3000 位上限');return}
    if(score===null&&!text)notes.delete(p.id)
    else notes.set(p.id,{score,text,name:plain(p.name).slice(0,160)})
    dirty=notes.size>0;drafts.delete(p.id);edit='';redraw()
  }
  return h('div','bookEditor',h('label','', '好感自评 · 0 至 100',input),area,
    h('div','bookCommands',btn('bookPrimary','记入本页',finish),btn('','取消',()=>{drafts.delete(p.id);edit='';redraw()})),
    h('small','','清空两项再保存可移除手记。刷新前请导出，文件仅供本人保管。'))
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
    h('div','bookId',p.id,p.count?'　收到 '+(p.count-p.out)+' · 发出 '+p.out:''),
    p.links.map(o=>h('div','bookRole',o.name,' · ',o.title)),
    p.note?.text&&edit!==p.id?h('p','bookNote',p.note.text):null,
    edit===p.id?writer(p,redraw):commands)
}
function entry(p,redraw){
  const isOpen=opened===p.id
  const badges=h('span','bookBadges',
    p.note?.score!=null?chip('好感 '+p.note.score,'gold'):null,
    p.shared.size?chip('同门×'+p.shared.size,'gold'):null,
    p.count?chip('传音 '+p.count+' 条','blue'):null,
    p.here?chip('同区','jade'):null,
    p.note?.text?chip('记','ink'):null)
  const line=btn('bookLine',p.name+' · '+caption(p),()=>{
    opened=isOpen?'':p.id;edit='';redraw()
    const active=current?.list.querySelector('.bookOpen')
    active?.scrollIntoView({block:'nearest'})
  },h('span','bookHead',h('b','',p.name),badges),h('span','bookCaption',caption(p)))
  line.setAttribute('aria-expanded',String(isOpen))
  return h('article','bookEntry'+(isOpen?' bookOpen':''),line,isOpen?profile(p,redraw):null)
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
    const location=tab==='here'?where(S.zone)+' · 角色所在地域':tab==='dm'?'已载入的双向传音 · 按最近往来排列':
      tab==='notes'?'好感为个人自评 · 只在本页使用':'同门名册 '+loaded.length+'/'+own.length+' · 传音按已载入记录计数'
    info.textContent=location
    hint.textContent=drafts.size?'有手记尚未保存':dirty?'刷新前请导出手记':'手记仅留在本页'
    send.disabled=!notes.size||!S.epoch;receive.disabled=!S.me.id||!S.epoch
    const offset=list.scrollTop
    const focusIndex=[...list.querySelectorAll('.bookLine')].indexOf(document.activeElement)
    const focused=list.contains(document.activeElement)
    const text=query.trim()?'未找到匹配的道友。':tab==='notes'?'点开道友，写下手记或为好感打分。也可读入自己导出的手记。':tab==='dm'?'还没有能确认对方身份的传音。':tab==='here'?'当前没有其他可见的道友。':'尚未见到道友，稍后再来看看。'
    list.replaceChildren(...(shown.length?shown.map(p=>entry(p,render)):[empty(text)]))
    list.scrollTop=offset
    if(focused)(list.querySelectorAll('.bookLine')[focusIndex]||list.querySelector('.bookOpen .bookLine'))?.focus({preventScroll:true})
  }
  let last=''
  function update(){
    if(owner&&S.me.id!==owner){clear();root.replaceChildren(empty('角色已切换，请重新打开人物录。'));return}
    if(!owner)owner=S.me.id||''
    const ids=(S.me.orgs||[]).map(o=>o.id).sort((a,b)=>Number(a.startsWith('org_npc_'))-Number(b.startsWith('org_npc_')))
    const key=ids.join(',')
    if(last!==key){last=key;enqueue(ids,'roster',180000)}
    if(!edit)render()
  }
  current={root,list,search,update}
  edit='';update();list.scrollTop=top
}
