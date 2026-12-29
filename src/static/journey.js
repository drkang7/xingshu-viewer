// Cross-origin integration. Requests can only select a screen or suspend it.
import {$,S,h,btn,icon,on} from './core.js'

const dock=h('div','hud')
dock.id='mode-dock'
const entry=btn('journey-launch','云游录 · 亲自游玩 · A',()=>show(),
  h('span','journey-seal','游'),h('span','','云游录'))
entry.id='open-journey'
entry.setAttribute('aria-haspopup','dialog')
dock.append(entry)
document.body.append(dock)
function place(){
  const soul=$('soul-switch')
  if(soul)dock.prepend(soul)
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',place,{once:true})
else place()
window.addEventListener('load',place,{once:true})

const dialog=h('dialog','journey')
dialog.id='journey'
dialog.setAttribute('aria-label','云游录 · 亲自游玩')
const back=btn('journey-back','返回观景台，保留亲游进度',hide,icon('back',17),h('span','','返回观景'))
const state=h('span','journey-state','未连接')
state.setAttribute('role','status')
const stamp=h('strong','journey-title','云游录')
const quick=btn('journey-action','全部玩法',()=>send('menu'))
const login=btn('journey-action primary','接入角色',()=>send(real?'roles':'login'))
const help=btn('journey-action help','亲游说明',()=>guide.hidden=!guide.hidden,'说明')
const bar=h('header','journey-head',back,stamp,state,quick,login,help)
const stage=h('div','journey-stage')
const message=h('div','journey-message')
const guide=h('section','journey-help',
  btn('journey-hide','关闭说明',()=>guide.hidden=true,'×'),
  h('h2','','亲游须知'),
  h('p','','从三名演练角色开始。演练操作只留在本页，首页的天下动态来自公开世界。'),
  h('p','','要在正式服游玩，点「接入角色」，使用你自己的凭证。观景和器灵身份均不会带入。正式操作影响角色，切勿与代玩的智能体同时下令。'),
  h('p','','「返回观景」保留当前页面，暂停亲游自动刷新。要离开共享设备，请先在角色管理中锁定或断开。刷新页面会清除未保存的进度和草稿。'),
  h('p','','快捷键 1–8 切换页面，C 私信，T 指挥，Q 妖兽，F 全景。'),
  h('small','','集成云游录 v1.2.1 · 适配 v0.10.2612.2904'))
guide.hidden=true
stage.append(message)
dialog.append(bar,stage,guide)
document.body.append(dialog)

let origin='',frame=null,ready=false,real=false,pending='',loadTimer=0,attempt=0
let busy=false,modal=false,temporary=false
const pages=new Set(['home','map','train','bag','make','market','org','combat','chat','team','feed',
  'login','menu','roles','bestiary','settings','wards','resources','world','scene'])
function send(target='',active=dialog.open){
  if(!ready||!origin||!frame)return
  frame.contentWindow.postMessage({type:'viewer:display',active,target:pages.has(target)?target:''},origin)
}
function refresh(){
  const label=real?'正式服 · 实际操作':'离线演练'
  state.textContent=!ready?'准备中':busy?'等候回执':label
  state.classList.toggle('real',real)
  entry.classList.toggle('playing',real)
  entry.title=ready?'继续云游录 · '+label:'云游录 · 亲自游玩 · A'
  login.textContent=real?'切换角色':'接入角色'
  login.setAttribute('aria-label',login.textContent)
  login.title=real?'切换或管理已接入角色':'使用你自己的角色，或注册新角色'
  quick.disabled=login.disabled=!ready||busy||modal
}
window.addEventListener('message',e=>{
  if(!frame||e.source!==frame.contentWindow||e.origin!==origin)return
  const data=e.data
  if(data?.type==='yunyou:back'){hide();return}
  if(!['yunyou:ready','yunyou:state'].includes(data?.type)||typeof data.demo!=='boolean')return
  real=!data.demo;busy=!!data.busy;modal=!!data.modal
  if(data.type==='yunyou:ready'){
    clearTimeout(loadTimer)
    ready=true
    message.hidden=true
    send(pending)
    pending=''
    if(dialog.open)frame.focus()
  }
  refresh()
})
function error(){
  clearTimeout(loadTimer)
  frame?.remove();frame=null;ready=false;real=false
  refresh()
  state.textContent='暂未连接'
  message.hidden=false
  message.replaceChildren(h('b','','未能打开云游录'),
    h('p','','请确认已用新版程序启动观景台。旧版后台仍在运行时，需要重新启动观景台。'),
    btn('journey-retry','重新连接',connect))
}
async function connect(){
  const serial=++attempt
  refresh()
  message.hidden=false
  message.replaceChildren(h('b','','正展开云游录…'))
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),7000)
  try{
    const r=await fetch('/journey',{headers:{'X-Viewer-Mode':'manual'},cache:'no-store',
      credentials:'omit',redirect:'error',signal:controller.signal})
    const data=await r.json()
    if(serial!==attempt)return
    if(!r.ok||!data.ok||!Number.isInteger(data.port)||data.port<1024||data.port>65535||
      String(data.port)===location.port)throw Error()
    origin='http://127.0.0.1:'+data.port
    temporary=data.temporary===true
    if(temporary&&!guide.querySelector('.journey-warn')){
      guide.prepend(h('p','journey-warn','常用端口被占用，本次使用临时端口。原凭证库、收藏和图鉴仍保留在原端口。'))
      guide.hidden=false
    }
    if(!guide.querySelector('a')){
      const links=h('div','journey-links')
      for(const [name,url] of [['源码','https://github.com/orziz/xian-web/tree/62b869c4058b3953bc033bf59cc155628f19b6e6'],
        ['MIT 许可',origin+'/LICENSE.txt'],['第三方许可',origin+'/THIRD-PARTY.txt']]){
        const a=h('a','',name);a.href=url;a.target='_blank';a.rel='noreferrer noopener';links.append(a)
      }
      guide.append(links)
    }
    frame=document.createElement('iframe')
    frame.title='云游录 · 角色操作'
    frame.referrerPolicy='no-referrer'
    frame.setAttribute('sandbox','allow-same-origin allow-scripts allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox')
    frame.src=origin+'/'
    loadTimer=setTimeout(error,18000)
    stage.prepend(frame)
  }catch{if(serial===attempt)error()}
  finally{clearTimeout(timer)}
}
function show(target=''){
  if(dialog.open)return
  pending=pages.has(target)?target:''
  S.journey=true
  dialog.showModal()
  if(ready){
    send(pending)
    pending=''
    frame.focus()
  }else if(!frame)connect()
}
function hide(){
  if(!dialog.open)return
  S.journey=false
  guide.hidden=true
  if(!ready){++attempt;clearTimeout(loadTimer);frame?.remove();frame=null}
  else send('',false)
  dialog.close()
}
dialog.addEventListener('cancel',e=>{e.preventDefault();hide()})
dialog.addEventListener('keydown',e=>e.stopPropagation())
dialog.addEventListener('pointerdown',e=>{if(!guide.contains(e.target)&&e.target!==help)guide.hidden=true})
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='a'||e.metaKey||e.altKey||e.ctrlKey||e.repeat||e.isComposing||
    e.target.closest?.('input,textarea,select,[contenteditable=true]')||
    document.querySelector('dialog[open]')||S.clean||S.gallery||!$('modal').hidden)return
  e.preventDefault();show()
})
on('journey',show)
$('intro-play')?.addEventListener('click',()=>show())
