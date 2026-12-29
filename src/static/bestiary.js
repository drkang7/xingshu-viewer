import {S,h,btn,emit,on,pic,icon} from './core.js'
import {travel} from './scene.js'
import {BOOK} from './bestiaryData.js'
import {localBeasts,merge,observe,packBook,unpackBook} from './bestiaryModel.js'
import {illustrate} from './beastArt.js'
import {drawWild,wildIndex,warmWild} from './theatreWild.js'
import {landscape} from './interior.js'
import {zones as paintings} from './core.js'

const lens=h('dialog','beastGuide')
lens.id='beastGuide'
lens.setAttribute('aria-labelledby','beast-title')
const title=h('h2','','妖兽图鉴')
title.id='beast-title'
const summary=h('small','bg-summary'),tabs=h('div','bg-tabs'),rows=h('div','bg-list'),page=h('article','bg-sheet')
const aside=h('aside','bg-index'),tools=h('div','bg-tools'),head=h('header','bg-top'),switcher=h('div','bg-switch')
const query=h('input','bg-query'),district=h('select','bg-filter'),danger=h('select','bg-filter'),ring=h('select','bg-filter')
const shown=h('div','bg-count'),info=h('div','bg-info'),flash=h('div','bg-flash'),more=h('div','bg-more')
const file=h('input','')
file.type='file';file.accept='.json,application/json';file.hidden=true
query.type='search';query.placeholder='搜索兽名、地域、五行…'
query.setAttribute('aria-label','搜索图鉴')
for(const [k,v] of [[district,'地域'],[ring,'危险环级'],[danger,'历史威胁']])k.setAttribute('aria-label',v)
flash.setAttribute('role','status')
let scope='',ready=false,stored=true,picked='',mode='all',flashTimer,readHere=false,pending=false
let mine=[],shared=[],stars=new Set(),book=[],live=[],seen=new Set(),friends=new Set(),filtered=[],byId=new Map(),lastKey=''
const threats=['较弱','相持','强敌','致命']
const form={beast:'地域兽池',herd:'兽群',roam:'游荡',srp:'秘境'}
const elements={fire:'火',metal:'金',water:'水',wood:'木',earth:'土',wind:'风',ice:'冰',thunder:'雷'}
const zoneLabel=z=>S.world.zones?.[z]?.name||BOOK.regions[z]?.name||z
const list=(values)=>values.join(' · ')
const span=(s,c='')=>h('span',c,s)
const stamp=s=>h('span','bg-stamp',s)
const current=name=>live.filter(row=>row.name===name)
const stale=()=>!S.readAt||Date.now()-S.readAt>=90000
let staleCheck
function watchFreshness(){
  clearTimeout(staleCheck)
  if(lens.open&&live.length&&!stale())staleCheck=setTimeout(queue,Math.max(10,90010+S.readAt-Date.now()))
}
const say=s=>{flash.textContent=s;clearTimeout(flashTimer);flashTimer=setTimeout(()=>flash.textContent='',5200)}
const tag=t=>span(t,'bg-risk r'+threats.indexOf(t))
const territory=z=>{const safe=S.world.zones?.[z.id]?.safety==='safe';return span(safe?'护持区':z.ring?'R'+z.ring:'环级未明','bg-ring tier'+(safe?0:z.ring))}
const iconBtn=(label,action,k)=>btn('bg-icon',label,action,icon(k,20))
function setSelect(el,values){
  const before=el.value
  el.replaceChildren(...values.map(([id,name])=>{const option=h('option','',name);option.value=String(id);return option}))
  if(values.some(([v])=>String(v)===before))el.value=before
}
function snapshot(){
  try{return JSON.parse(localStorage.getItem(scope)||'{}')||{}}catch{stored=false;return {}}
}
function persist(){
  if(!scope)return
  try{localStorage.setItem(scope,JSON.stringify({mine,shared,stars:[...stars]}));stored=true}
  catch{stored=false}
}
function clearView(){
  scope='';ready=false;readHere=false;mine=[];shared=[];stars=new Set();book=[];live=[];seen=new Set()
  picked='';query.value='';mode='all';district.value='';danger.value='';ring.value=''
  more.hidden=true;rows.replaceChildren();page.replaceChildren();lastKey=''
  if(lens.open)lens.close()
}
function reload(){
  const epoch=S.world?.world_epoch
  if(!epoch||epoch!==S.epoch)return
  const actor=S.guest?'guest':S.me?.id
  if(!actor||(!S.guest&&!readHere))return
  const key='xingshu.bestiary.1.'+encodeURIComponent(epoch)+'.'+encodeURIComponent(actor)
  if(scope!==key){
    scope=key;stored=true
    const cache=snapshot()
    mine=merge(cache.mine);shared=merge(cache.shared)
    stars=new Set(Array.isArray(cache.stars)?cache.stars.filter(n=>typeof n==='string'&&n.length<=24):[])
    ready=true
  }
  const d=S.guest?{}:S.d
  live=localBeasts(S.world,d)
  const batch=observe(S.world,d,S.detail)
  const next=merge(mine,batch)
  if(JSON.stringify(next)!==JSON.stringify(mine)){mine=next;persist()}
  seen=new Set(mine.map(s=>s.name))
  friends=new Set(shared.map(s=>s.name))
  book=merge(BOOK.species,mine,shared)
  byId=new Map(book.map(s=>[s.name,s]))
  if(lens.open){
    watchFreshness()
    const key=JSON.stringify([book,live,S.zone,live.length&&stale()])
    if(lastKey!==key){lastKey=key;controls();paint(false)}
  }
}
function queue(){
  if(pending)return
  pending=true
  queueMicrotask(()=>{pending=false;reload()})
}
on('reset',clearView)
on('me',()=>{readHere=true;queue()})
on('world',queue)
on('ready',queue)
on('detail',queue)
window.addEventListener('storage',e=>{
  if(e.key!==scope)return
  const save=snapshot()
  mine=merge(save.mine);shared=merge(save.shared);stars=new Set(Array.isArray(save.stars)?save.stars:[])
  lastKey='';queue()
})
function controls(){
  const regions=new Map(Object.entries(BOOK.regions))
  for(const z of book.flatMap(s=>s.zones))if(!regions.has(z.id))regions.set(z.id,z)
  const areas=[...regions.entries()].sort((a,b)=>(a[1].ring-b[1].ring)||a[1].name.localeCompare(b[1].name,'zh'))
  const counts=new Map()
  for(const z of book.flatMap(s=>s.zones))counts.set(z.id,(counts.get(z.id)||0)+1)
  setSelect(district,[['','全部地域'],...areas.map(([k,z])=>[k,zoneLabel(k)+' · '+(counts.get(k)||0)])])
  setSelect(ring,[['','全环级'],...[...new Set(areas.map(x=>x[1].ring).filter(Number.isInteger))].sort((a,b)=>a-b).map(v=>[v,'R'+v])])
  setSelect(danger,[['','威胁记录'],...threats.map(t=>[t,t]),['?','未定']])
  summary.textContent=book.length+' 种  /  '+counts.size+' 域有记录  ·  '+(stored?'本机见过 '+seen.size+' 种':'仅保留至本页关闭')
}
function allowed(s,t){
  switch(t){
    case 'all':return true
    case 'live':return current(s.name).length>0
    case 'mine':return seen.has(s.name)
    case 'star':return stars.has(s.name)
    case 'rare':return s.timed||s.zones.some(z=>z.forms.includes('srp'))
    case 'shared':return friends.has(s.name)
    default:return false
  }
}
function selectTab(v){
  mode=v;query.value='';district.value='';ring.value='';danger.value=''
  lens.classList.remove('bg-reading');paint(true)
}
function regionMatch(z){
  return (!district.value||z.id===district.value)&&(!ring.value||String(z.ring)===ring.value)
    &&(!danger.value||(danger.value==='?'?!z.threats.length:z.threats.includes(danger.value)))
}
function fold(s){return String(s).trim().toLowerCase().replace(/\s/g,'')}
function results(){
  const q=fold(query.value)
  return book.filter(s=>allowed(s,mode)&&s.zones.some(regionMatch)&&(!q||
    fold([s.name,...s.zones.flatMap(z=>[z.name,z.id,zoneLabel(z.id)]),...s.elements.map(v=>elements[v]),...s.realms].join(' ')).includes(q)))
    .sort((a,b)=>Number(!!current(b.name).length)-Number(!!current(a.name).length)||Number(stars.has(b.name))-Number(stars.has(a.name)))
}
function renderIndex(top){
  const before=top?0:rows.scrollTop
  const modes=[['all','总谱'],['live',live.length&&stale()?'上次同区':'同区'],['mine','亲见'],['rare','秘境'],['star','星标']]
  if(shared.length)modes.push(['shared','群友'])
  tabs.replaceChildren(...modes.map(([k,name])=>{
    const b=btn('bg-tab',name,()=>selectTab(k),name,h('small','',book.filter(s=>allowed(s,k)).length))
    b.setAttribute('aria-pressed',String(k===mode));return b
  }))
  shown.replaceChildren(span(filtered.length+' 种 · '+(district.value?zoneLabel(district.value):'按地域编目')),btn('bg-link','清空筛选',()=>selectTab('all')))
  rows.replaceChildren(...filtered.map(s=>{
    const real=current(s.name)
    const z=s.zones.find(regionMatch)||s.zones[0]
    const item=btn('bg-record',s.name,()=>choose(s.name),
      illustrate(s.name,true),h('div','bg-record-text',h('strong','',s.name),h('small','',
      real.length?stale()?'上次同区':'同区 · '+zoneLabel(S.zone):zoneLabel(z.id)+(s.zones.length>1?' 等'+s.zones.length+'域':''))),
      stars.has(s.name)?span('★','bg-gold'):real.length?span('●','bg-mint'):s.shared?span('传','bg-gold'):territory(z))
    item.dataset.species=s.name;item.setAttribute('aria-current',String(picked===s.name))
    return item
  }))
  if(!filtered.length)rows.append(h('p','bg-faint',mode==='live'?'本人当前快照未见可识别的兽池。':'没有匹配的记录。'))
  rows.scrollTop=before
}
function choose(name){
  picked=name
  for(const b of rows.children)b.setAttribute('aria-current',String(b.dataset.species===name))
  lens.classList.add('bg-reading')
  renderPage(true)
}
function step(dir){
  if(!filtered.length)return
  choose(filtered[(filtered.findIndex(s=>s.name===picked)+filtered.length+dir)%filtered.length].name)
  rows.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
}
function openMap(id){
  if(!S.world.zones?.[id]){say('当前世界尚未提供该地域的地图');return}
  lens.close()
  emit('gazette',id)
}
function locationRow(z,s){
  const found=mine.some(a=>a.name===s.name&&a.zones.some(v=>v.id===z.id))
  const from=z.shared?'群友分享 · 待核':found?'本机亲见':'底本记录'
  const local=current(s.name).filter(p=>p.zoneId===z.id)
  const name=zoneLabel(z.id),domain=S.world.domains?.[S.world.zones?.[z.id]?.domain]?.name
  const right=h('div','bg-actions',btn('bg-link','地图定位',()=>openMap(z.id)))
  if(S.world.zones?.[z.id])right.append(btn('bg-link','远眺',()=>{lens.close();travel(z.id)}))
  return h('div','bg-site',territory(z),h('div','bg-text',
    h('strong','',name),h('small','',list([domain,...z.forms.map(f=>form[f]),from].filter(Boolean))),
    h('div','bg-notes',local.length?span(stale()?'上次同区':'此刻同区','bg-mint'):null,
      z.threats.length?[span('曾见'),...z.threats.map(tag)]:null,z.capacity.length?span('池上限 '+z.capacity.join('/')):null)),right)
}
// Each entry has an illuminated folio and a field view of the actual stage rig.
// This preview has no network action, no combat events and no inferred stats.
let fieldMode=false
function specimen(node,name,habitat){
  if(wildIndex(name)<0)return
  const plate=node.querySelector('.bg-portrait')
  const button=btn('bg-button bg-flip','观形',()=>{fieldMode=!fieldMode;show();emit('foley','page')})
  let turn=0
  async function show(){
    const order=++turn
    button.setAttribute('aria-pressed',String(fieldMode))
    button.textContent=fieldMode?'看画谱':'观其形'
    const label=node.querySelector('.bg-legend>span')
    label.textContent=fieldMode?'形态演绎 · '+zoneLabel(habitat):'图像为美术演绎'
    node.querySelector('.bg-field-view')?.remove()
    plate.hidden=false
    if(!fieldMode)return
    const sheet=await warmWild(name).catch(()=>null)
    if(order!==turn||!fieldMode||!node.isConnected)return
    if(!sheet){fieldMode=false;show();return}
    const art=paintings.includes(habitat)?habitat:landscape(S.world.zones?.[habitat])
    const canvas=h('canvas'),ctx=canvas.getContext('2d')
    canvas.width=canvas.height=720
    const frame=h('div','bg-field-view',pic(art),canvas)
    frame.setAttribute('aria-hidden','true')
    node.append(frame)
    plate.hidden=true
    let last=0
    const redraw=ms=>{
      if(!frame.isConnected||!lens.open||order!==turn)return
      const reduced=document.documentElement.dataset.calm==='on'||matchMedia('(prefers-reduced-motion: reduce)').matches
      if(!document.hidden&&(!last||ms-last>=40)){
        ctx.clearRect(0,0,720,720)
        const t=ms/1000
        const halo=ctx.createRadialGradient(0,0,1,0,0,225)
        halo.addColorStop(0,'#091822b3');halo.addColorStop(1,'#09182200')
        ctx.save();ctx.translate(366,545);ctx.scale(1,.15);ctx.fillStyle=halo;ctx.fillRect(-225,-225,450,450);ctx.restore()
        drawWild(ctx,sheet,360,544,516,-1,t,{breath:reduced?0:1})
        last=ms
      }
      if(!reduced)requestAnimationFrame(redraw)
    }
    requestAnimationFrame(redraw)
  }
  node.append(button)
  show()
}
function renderPage(top){
  const saved=top?0:page.scrollTop
  const s=byId.get(picked)
  if(!s){
    page.replaceChildren(h('div','bg-empty',h('h3','',district.value?zoneLabel(district.value):'未见记录'),
      h('p','',district.value?'这片地域没有符合筛选的记录。未收录不代表没有妖兽。':'试试放宽筛选，或读入群友分享的兽谱。'),
      h('div','bg-actions',btn('bg-button','翻阅总谱',()=>selectTab('all')),district.value?btn('bg-button','地图定位',()=>openMap(district.value)):null)))
    return
  }
  const active=current(s.name),star=stars.has(s.name)
  const mark=btn('bg-fav',star?'取消星标':'加星标',()=>{
    if(star)stars.delete(picked);else stars.add(picked)
    persist();paint(false)
  },star?'★ 已星标':'☆ 星标')
  mark.setAttribute('aria-pressed',String(star))
  const label=seen.has(picked)?'本机亲见':s.shared?'群友分享 · 待核':'实测底本'
  const species=h('div','bg-leaf',illustrate(picked,false),stamp(label),
    h('div','bg-legend',h('small','','山 海 异 兽 录'),h('h3','',picked),span('图像为美术演绎')))
  const zone=s.zones.find(z=>z.id===district.value)||s.zones.find(z=>z.id===S.zone)||s.zones[0]
  if(zone)specimen(species,picked,zone.id)
  const lines=h('div','bg-bio',h('div','bg-between',h('h4','','辨兽'),mark))
  if(picked.length>5)species.querySelector('h3').dataset.long='yes'
  const facts=h('div','bg-facts')
  const item=(k,v)=>h('div','',h('small','',k),h('strong','',v))
  facts.append(item('见于',s.zones.length+' 域'),item('物候',list([...new Set(s.zones.flatMap(z=>z.forms))].map(t=>form[t]))||'待核'),
    item('五行记录',s.elements.map(v=>elements[v]).join('、')||'未探明'),item('曾见威胁',s.threats.length?h('div','bg-notes',s.threats.map(tag)):'待核'))
  if(s.realms.length||s.powers.length)facts.append(item('曾见境界',list(s.realms)||'待核'),item('曾见战力',list(s.powers)||'待核'))
  lines.append(facts)
  const site=s.zones.find(z=>regionMatch(z)&&!z.shared)
  if(site){
    const nearby=book.filter(b=>b!==s&&b.zones.some(z=>z.id===site.id&&!z.shared))
    if(nearby.length){
      const links=h('div','bg-near',h('p','',zoneLabel(site.id)+' · 另见 '+nearby.length+' 种'))
      for(const other of nearby.slice(0,3))links.append(btn('bg-link',other.name,()=>{
        mode='all';query.value='';ring.value='';danger.value='';district.value=site.id
        picked=other.name;paint(true);choose(other.name)
        rows.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
      }))
      lines.append(links)
    }
  }
  const field=h('section','bg-current')
  if(active.length){
    field.append(h('b','',stale()?'上次同区快照':'同区快照',' · ',zoneLabel(S.zone),' · ',new Date(S.readAt).toLocaleTimeString('zh-CN',{hour12:false})))
    for(const r of active)field.append(h('div','bg-notes',form[r.form],r.threat?tag(r.threat):'威胁未知',
      span('余 '+(r.stock??'?')+' / '+(r.max??'?')),r.remaining_min!=null?span('余 '+r.remaining_min+' 分'):null,
      r.id&&!stale()&&!S.guest?btn('bg-link','风险推演',()=>{lens.close();emit('play',{tab:'plan',body:{plan:'fight',target:r.id}})}):null))
  }else field.append(h('b','',s.shared?'群友线索，尚未亲见':'当前无同区快照'),
    h('p','','威胁会随修士实力变化。历史分布与兽池上限不能说明此刻还有多少只。'))
  lines.append(field)
  const zones=[...s.zones].sort((a,b)=>Number(b.id===district.value)-Number(a.id===district.value)||Number(b.id===S.zone)-Number(a.id===S.zone))
  const body=h('div','bg-body',h('div','bg-feature',species,lines),
    h('div','bg-between',h('h4','','出没地域'),h('small','bg-faint','远眺只移动镜头')),zones.map(z=>locationRow(z,s)))
  const notes=h('details','bg-guide',h('summary','','辨兽札记 · 资料口径'))
  for(const row of BOOK.mechanics)notes.append(h('p','',h('b','',row.title+'　'),row.text))
  body.append(notes)
  page.replaceChildren(body)
  page.scrollTop=saved
}
function paint(reset){
  filtered=results()
  if(!filtered.some(s=>s.name===picked))picked=filtered[0]?.name||''
  renderIndex(reset);renderPage(reset)
  if(reset||!picked)lens.classList.remove('bg-reading')
}
function exportLocal(){
  try{
    const a=h('a','')
    a.href=URL.createObjectURL(new Blob([packBook(mine)],{type:'application/json'}))
    a.download='星枢兽谱-公开分布.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
    say('已导出本机所见的兽名和地域编号。')
  }catch{say('暂无法导出，请核对观测记录。')}
}
file.onchange=async()=>{
  const f=file.files?.[0],key=scope
  file.value=''
  if(!f)return
  try{
    if(!key||f.size>262144)throw new Error()
    const additions=unpackBook(await f.text(),S.world)
    if(key!==scope)return
    const joined=merge(shared,additions)
    if(joined.length>1000)throw new Error()
    shared=joined;persist();lastKey='';reload();selectTab(shared.length?'shared':'all')
    say('读入 '+additions.length+' 种分布线索，未改变实地记录。')
  }catch{say('未导入。只支持 256 KB 内、格式正确的公开兽谱 JSON。')}
}
function exchange(){
  if(!ready){say('等待确认个人视角与世界。');return}
  more.hidden=!more.hidden
  if(more.hidden)return
  const share=btn('bg-button','导出本机所见',exportLocal)
  share.disabled=!mine.length
  const remove=btn('bg-link','移除群友线索',()=>{
    if(remove.dataset.again!=='yes'){remove.textContent='确认仅移除导入记录';remove.dataset.again='yes';return}
    shared=[];persist();lastKey='';reload();more.hidden=true;selectTab('all');say('已移除导入记录，亲见与星标保留。')
  })
  remove.disabled=!shared.length
  const clear=btn('bg-link','清除个人见闻',()=>{
    if(clear.dataset.again!=='yes'){
      clear.dataset.again='yes';clear.textContent='确认清除本角色亲见与星标'
      say('仅清除本角色亲见与星标。已导入的线索和当前实景保留。');return
    }
    mine=[];stars.clear();persist();lastKey='';reload();more.hidden=true;selectTab('all')
    say(stored?'已清除历史亲见与星标，当前可见的兽池仍会自动记录。':'浏览器未能保存。')
  })
  clear.disabled=!mine.length&&!stars.size
  more.replaceChildren(h('p','','只交换兽名和地域编号。地域组合可能透露你去过的地方。群友分享不计入本机亲见。'),
    h('div','bg-actions',share,btn('bg-button','读入群友兽谱',()=>file.click()),remove,clear))
}
function open(detail={}){
  if(!lens.open){emit('closeAll');emit('closeModal')}
  reload()
  if(!book.length){book=merge(BOOK.species);byId=new Map(book.map(s=>[s.name,s]))}
  controls()
  mode='all';query.value='';danger.value='';ring.value=''
  district.value=detail.zoneId||''
  if(detail.species&&byId.has(detail.species))picked=detail.species
  else if(!picked||detail.zoneId)picked=live[0]?.name||(byId.has('啸风白虎')?'啸风白虎':'')
  more.hidden=true;flash.textContent=''
  if(!lens.open)lens.showModal()
  lastKey=JSON.stringify([book,live,S.zone,live.length&&stale()])
  watchFreshness()
  paint(true)
  if(detail.species&&picked===detail.species)lens.classList.add('bg-reading')
  rows.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
}
window.addEventListener('beast-guide',e=>open(e.detail||{}))
on('bestiary',detail=>open(detail||{}))
on('closeAll',()=>{if(lens.open)lens.close()})
for(const n of [district,danger,ring])n.onchange=()=>paint(true)
query.oninput=()=>paint(true)
lens.oncancel=e=>{if(!more.hidden){e.preventDefault();more.hidden=true}}
lens.onclick=e=>{if(e.target===lens){const b=lens.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)lens.close()}}
lens.addEventListener('keydown',e=>{
  if(!lens.open)return
  e.stopPropagation()
  if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||/INPUT|SELECT/.test(e.target.tagName))return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
  if(e.key.toLowerCase()==='q')lens.close()
})
more.hidden=true
 lens.addEventListener('close',()=>{
   if(!lens.open)clearTimeout(staleCheck)
   if(!lens.open&&document.activeElement?.closest('#beastGuide'))document.querySelector('#nav [data-panel=bestiary]')?.focus({preventScroll:true})
 })
head.append(h('div','bg-logo',pic('beasts6'),h('div','',title,summary)),
  btn('bg-button bg-share','交换兽谱',exchange),iconBtn('关闭图鉴',()=>lens.close(),'close'))
tools.append(query,h('div','bg-selects',district,ring,danger))
aside.append(tabs,tools,shown,rows)
switcher.append(btn('bg-back','返回名录',()=>lens.classList.remove('bg-reading'),'‹  名录'),span('方向键翻页'),btn('bg-link','上一种',()=>step(-1),'‹ 上一幅'),btn('bg-link','下一种',()=>step(1),'下一幅 ›'))
info.append(page,switcher)
lens.append(head,more,h('div','bg-main',aside,info),flash,file)
document.body.append(lens)
