// Client sees two version numbers only. Links never come from remote text.
import {h,btn} from './core.js'
const store='xingshu.viewer.notice.'
const read=k=>{try{return localStorage.getItem(store+k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem(store+k,v)}catch{}}
const repository='https://github.com/drkang7/xingshu-viewer/releases/'
const allowDesktop=typeof Notification!=='undefined'&&isSecureContext
let auto=read('auto')!=='off',result=null,loading=false,last=0
const badge=btn('versionBell','查看观景台更新',open,'有新版')
badge.hidden=true
document.getElementById('utility').append(badge)
const dialog=h('dialog','versionDialog')
dialog.setAttribute('aria-label','观景台更新')
dialog.addEventListener('keydown',e=>e.stopPropagation())
document.body.append(dialog)
function open(){
  dialog.replaceChildren(updateSection(),btn('versionClose','关闭更新',()=>dialog.close(),'关闭'))
  if(!dialog.open)dialog.showModal()
}
function link(label,path){
  const a=h('a','',label)
  a.href=repository+path;a.target='_blank';a.rel='noreferrer noopener'
  return a
}
function fill(box){
  const current=result?.current||'1.6.1'
  const status=loading?'正在检查…':!result?(auto?'启动后自动检查':'自动检查已关闭'):!result.ok?'暂时连不上 GitHub，观景不受影响':
    result.available?'发现新版 v'+result.latest:'当前已是最新正式版'
  const title=h('div','vn-title',h('b','','观景台 · v'+current),btn('','检查更新',()=>check(true),'检查更新'))
  title.lastChild.disabled=loading
  const opts=h('div','vn-options')
  const toggle=(label,yes,change)=>{
    const input=h('input','');input.type='checkbox';input.checked=yes
    input.onchange=()=>change(input.checked)
    opts.append(h('label','',input,label))
  }
  toggle('自动检查更新',auto,on=>{
    auto=on;save('auto',on?'on':'off');refresh()
    if(on)check(false)
  })
  if(auto&&allowDesktop){
    toggle('系统通知',Notification.permission==='granted'&&read('desktop')==='on',async on=>{
      let permission=Notification.permission
      if(on&&permission==='default')try{permission=await Notification.requestPermission()}catch{}
      save('desktop',on&&permission==='granted'?'on':'off');refresh()
    })
    if(Notification.permission==='denied')opts.append(h('small','','浏览器未允许系统通知'))
  }
  const actions=h('div','vn-links')
  if(result?.available){
    const tag='v'+result.latest
    actions.append(link('Windows 下载','download/'+tag+'/xingshu-viewer-windows-x64.zip'),
      link('Python 源码','download/'+tag+'/xingshu-viewer-python.zip'),
      link('更新说明','tag/'+tag))
    if(read('skip')!==tag)actions.append(btn('','忽略此版本',()=>{save('skip',tag);refresh();dialog.close()},'忽略此版'))
  }else actions.append(link('查看发行页','latest'))
  box.replaceChildren(title,h('p','vn-status',status),actions,opts,
    h('small','','启动和运行期间每 6 小时向 GitHub 查询公开版本号。无需道籍，不上传游戏资料，不自动安装。'))
}
export function updateSection(){
  const box=h('section','versionPanel')
  fill(box);return box
}
function refresh(){
  document.querySelectorAll('.versionPanel').forEach(fill)
  const tag='v'+result?.latest
  badge.hidden=!(auto&&result?.available&&read('skip')!==tag)
  if(!badge.hidden)badge.textContent='新版本 '+tag
}
async function check(manual){
  if(loading||!manual&&!auto)return
  loading=true;refresh()
  try{
    const req=await fetch('/api/viewer-release'+(manual?'?manual=1':''),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10500)})
    const v=await req.json()
    if(!req.ok||!/^\d+\.\d+\.\d+$/.test(v.current)||v.ok&&!/^\d+\.\d+\.\d+$/.test(v.latest))throw Error()
    result={...v,available:v.ok===true&&v.available===true}
  }catch{result={ok:false}}
  last=Date.now();loading=false;refresh()
  if(!badge.hidden&&allowDesktop&&Notification.permission==='granted'&&read('desktop')==='on'&&read('notified')!==result.latest){
    try{
      const alert=new Notification('星枢观景台 · v'+result.latest+' 已发布',{body:'打开观景台查看更新说明和下载方式。',tag:'xingshu-release',silent:true})
      alert.onclick=()=>{window.focus();open();alert.close()}
      save('notified',result.latest)
    }catch{}
  }
}
function tick(){
  if(auto&&Date.now()-last>=(result?.ok?21600000:900000))check(false)
}
setTimeout(tick,2300)
setInterval(tick,60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
window.addEventListener('online',tick)
window.addEventListener('storage',e=>{
  if(e.key?.startsWith(store)){auto=read('auto')!=='off';refresh()}
})
