// The client verifies the fallback signature before displaying a release. Links never come from remote text.
import {h,btn} from './core.js'
const store='xingshu.viewer.notice.'
const read=k=>{try{return localStorage.getItem(store+k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem(store+k,v)}catch{}}
const repository='https://github.com/drkang7/xingshu-viewer/releases/'
const allowDesktop=typeof Notification!=='undefined'&&isSecureContext
let direct=read('direct')==='on'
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
const publicKey='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEmqxSaUtrcFvauLDu4Rp8T6xOtQe29QKCUqX3xxefTlUgPATQ/SSndrhVdY1X6OSuJ0L7mH6SAuz2IhhtTHSDNQ=='
const byteString=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const mirrors=['https://gh-proxy.com/','https://ghproxy.net/']
const hashes=/^[a-f0-9]{64}$/
async function validate(v){
  if(!/^\d+\.\d+\.\d+$/.test(v.current))throw Error()
  if(v.candidate){
    const key=await crypto.subtle.importKey('spki',byteString(publicKey),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
    const verified=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,byteString(v.signature),new TextEncoder().encode(v.candidate))
    const [prefix,latest,...sha256]=v.candidate.split('|')
    if(!verified||prefix!=='xingshu-viewer-v1'||sha256.length!==2||!sha256.every(x=>hashes.test(x)))throw Error()
    const number=x=>x.split('.').reduce((a,y)=>a*1000000n+BigInt(y),0n)
    v={current:v.current,latest,sha256,source:v.source,available:number(latest)>number(v.current),ok:true}
  }
  if(v.ok&&!/^\d+\.\d+\.\d+$/.test(v.latest))throw Error()
  return {...v,available:v.ok===true&&v.available===true}
}
function mirrorBox(){
  const hashesForVersion=result.sha256
  if(!Array.isArray(hashesForVersion)||hashesForVersion.length!==2||!hashesForVersion.every(x=>hashes.test(x)))return null
  const box=h('details','vn-mirror'),path='download/v'+result.latest+'/xingshu-viewer-'
  box.append(h('summary','','直连困难？用镜像下载并校验'),h('small','','镜像由第三方运营。下载后在这里选择原始 ZIP，校验通过再解压。文件只在本机读取。'))
  mirrors.forEach((prefix,i)=>{
    const row=h('div','vn-links',h('span','','线路 '+(i+1)))
    for(const [label,name] of [['Windows','windows-x64'],['Python','python']]){
      const a=link(label,path+name+'.zip');a.href=prefix+a.href
      a.title=new URL(prefix).hostname
      row.append(a)
    }
    box.append(row)
  })
  const picker=h('input',''),out=h('small','')
  picker.type='file';picker.accept='.zip';picker.setAttribute('aria-label','校验安装包')
  picker.onchange=async()=>{
    const file=picker.files[0]
    if(!file)return
    out.textContent='正在本机核对 SHA-256…'
    picker.disabled=true
    try{
      if(file.size>256*1024*1024)throw Error()
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
      const i=hashesForVersion.indexOf(hash)
      out.textContent=i<0?'校验失败，切勿运行。请重新下载。':'校验通过 · '+['Windows','Python'][i]+' 观景台发布包'
    }catch{out.textContent='无法完成校验，请勿运行。'}
    finally{picker.disabled=false}
  }
  box.append(picker,out)
  return box
}
function fill(box){
  const current=result?.current||'1.8.0'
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
  toggle('直连失败时使用镜像',!direct,on=>{
    direct=!on;save('direct',direct?'on':'off');refresh()
    if(auto)check(true)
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
  const via=result?.source?' · 已验签 · '+result.source:''
  const mirror=result?.ok&&(result.available||result.current===result.latest)?mirrorBox():null
  box.replaceChildren(title,h('p','vn-status',status+via),actions,...(mirror?[mirror]:[]),opts,
    h('small','','每 6 小时检查公开版本。可选备用源为 GH-Proxy、ghproxy.net 和 jsDelivr。只请求发布清单，不发送游戏资料，不自动安装。'))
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
    const query=[manual&&'manual=1',direct&&'direct=1'].filter(Boolean).join('&')
    const req=await fetch('/api/viewer-release'+(query?'?'+query:''),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(23000)})
    const v=await req.json()
    if(!req.ok)throw Error()
    result=await validate(v)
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
  if(e.key?.startsWith(store)){auto=read('auto')!=='off';direct=read('direct')==='on';refresh()}
})
