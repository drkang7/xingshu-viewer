import {S,emit,on} from './core.js'
import {letterBox,mergeSoul} from './letters.js'
import {ledger} from './mailbox.js'
import {reading,atEnd,anchor,restore} from './reading.js'
// The optional player session is separate from the spectator account.
const $=(tag,cls='',value)=>{
  const el=document.createElement(tag)
  if(cls) el.className=cls
  if(value!=null) el.textContent=String(value)
  return el
}
function button(cls,label,fn) {
  const b=$('button',cls,label)
  b.type='button'
  b.onclick=fn
  return b
}
function quill(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 56 56')
  svg.setAttribute('aria-hidden','true')
  for(const [d,fill,stroke] of [
    ['M28 3a25 25 0 1 1-.01 0','#122b33','#cba973'],
    ['M13 37Q10 18 33 16L28 20Q37 14 45 10Q44 22 37 29L30 30L34 32Q25 40 16 37Q27 26 37 19Q20 28 13 37Z','#efb38c','#ffd9a7'],
    ['M9 46Q18 34 36 20M17 41Q30 48 43 34','none','#f5e0aa']
  ]) {
    const p=document.createElementNS(svg.namespaceURI,'path')
    p.setAttribute('d',d);p.setAttribute('fill',fill);p.setAttribute('stroke',stroke);svg.append(p)
  }
  return svg
}
const entry=$('a','hud')
entry.id='soul-switch'
const badge=$('span','','器灵同游')
entry.append(quill(),badge)
document.body.append(entry)
const handle='xingshu.spirit.session'
let session=''
try{session=sessionStorage.getItem(handle)||''}catch{}
if(!/^[a-f0-9]{32}$/.test(session))session=''
function forget(){
  session=''
  try{sessionStorage.removeItem(handle)}catch{}
}
async function call(path,body) {
  const headers={'X-Spirit-Session':session,'X-Spirit-Intent':'manual'}
  const opt={mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',headers}
  if(body) {headers['Content-Type']='application/json';opt.method='POST';opt.body=JSON.stringify(body)}
  let r
  try{
    const response=await fetch('/soul/'+path,opt)
    if(response.status===401)forget()
    r=await response.json()
  }catch{throw Error(body?'连接中断，请核实状态，勿重复提交':'同游服务未连接，请重新打开观景台')}
  if(!r.ok)throw Error(r.message||'暂时无法读取，请稍后刷新')
  return r.data
}
function login(){
  const win=$('dialog','sp-login')
  win.setAttribute('aria-label','接入器灵同游')
  const key=$('input'),msg=$('p','sp-hint'),guide=$('details'),link=$('a','','星枢仙界官网')
  link.href='https://xian.orzi.me/';link.target='_blank';link.rel='noopener noreferrer'
  key.type='password';key.autocomplete='off';key.spellcheck=false;key.maxLength=150
  key.placeholder='粘贴自己的 play_token · ply_ 开头'
  key.setAttribute('aria-label','本人游玩令牌')
  guide.append($('summary','','在哪里找到 play_token？'))
  const how=$('p')
  how.append('新玩家在',link,'完成注册，在「入界凭证」中只复制 play_token 等号后的值。老玩家查看自己保存的入界凭证，或本机游戏目录 .xian_v8/profile.json 里的同名字段。')
  guide.append(how,$('p','','请勿粘贴 owner_token、整份文件或他人的令牌。无需提供给群主或镜像站。'))
  const actions=$('div','sp-tools'),back=button('sp-lite','只观景',()=>win.close())
  const go=button('sp-primary','核对身份并接入',async()=>{
    if(go.disabled)return
    const value=key.value.trim()
    key.value=''
    if(!/^ply_[A-Za-z0-9_-]{24,128}$/.test(value)){
      msg.textContent='请只粘贴本人以 ply_ 开头的游玩令牌';guide.open=true;key.focus();return
    }
    go.disabled=back.disabled=key.disabled=true
    msg.textContent='正在向官网核对身份与寄宿状态…'
    session=crypto.randomUUID().replaceAll('-','')
    let binding
    try{
      binding=await call('connect',{key:value})
      try{sessionStorage.setItem(handle,session)}catch{}
    }catch(e){
      forget();msg.textContent=e.message;go.disabled=back.disabled=key.disabled=false;key.focus();return
    }
    win.close();start(binding)
  })
  msg.setAttribute('role','status')
  key.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)go.click()}
  win.oncancel=e=>{if(go.disabled)e.preventDefault()}
  win.onclose=()=>{key.value='';win.remove()}
  win.onkeydown=e=>e.stopPropagation()
  actions.append(back,go)
  win.append(quill(),$('h2','','器灵同游'),$('p','','以你自己的角色发信、查看周边和自救。接入时只核对身份，不会执行游戏动作。'),
    key,guide,$('small','','令牌仅留在本机服务内存，用于直连游戏官网。断开后需重新填写。私信会保存在本浏览器，请勿在公用电脑接入。'),msg,actions)
  document.body.append(win);win.showModal();key.focus()
}
entry.href='#soul'
entry.title='以自己的身份接入 · 与观景道籍分开'
entry.onclick=e=>{e.preventDefault();login()}
if(session){
  entry.hidden=true
  call('status').then(binding=>start(binding,false),()=>{forget();entry.hidden=false})
}
function timeLabel(at){
  if(!at) return '已送达'
  const date=new Date(at)
  if(isNaN(+date)) return at.slice(0,16)
  return date.toLocaleString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false,month:'numeric',day:'numeric',timeZone:'Asia/Shanghai'})
}
function start(binding,opened=true){
  const buddy=binding.friend||''
  let rangeDraft=''
  document.title='器灵同游 · 星枢仙界'
  let loc=null, peer=buddy, tab='dm', books=null, loading=false, busy=false, ticket=null, lastId='', active=true
  const drafts=new Map(),unread=new Map(),autoText=new Map()
  let newest=null,inboxBusy=false
  let joined=false,mode='dm',org='',target='',query='',busyChannel='',channelError='',lastScope=''
  const box=ledger(()=>loc?.epoch&&loc.actor?'soul:'+loc.epoch+':'+loc.actor:'')
  const titles={board:'全界布告栏',room:'同区喊话',dm:'私信传音',org:'组织频道',anonymous_dm:'无名私信 · 耗一符',anonymous_board:'无名布告 · 耗一符'}
  const feeds=new Map()
  const privateMode=()=>mode.endsWith('dm'),base=()=>mode.replace(/^anonymous_/,'')
  const scope=()=>base()==='room'?'room:'+loc?.zone:base()==='org'?'org:'+org:base()
  const draftKey=()=>mode+'|'+scope()+'|'+(privateMode()?peer:'')
  const addressed=()=>mode==='anonymous_dm'&&peer==='@unsigned'?target:peer
  let history=[],store,bound='',index=new Map(),focusHit=''
  const savedNames=new Map()
  const privateRows=p=>index.get(p)||[]
  function collect(rows){
    history=mergeSoul(history,rows,loc.actor)
    index=new Map()
    const changed=new Set(rows.map(r=>String(r.id))),save=[]
    for(const m of history){
      if(!index.has(m.peer))index.set(m.peer,[])
      index.get(m.peer).push(m)
      if(!m.name&&m.peer!=='@unsigned')m.name=loc.contacts?.[m.peer]||S.names.get(m.peer)||''
      if(m.name&&m.peer!=='@unsigned')savedNames.set(m.peer,m.name)
      if(changed.has(m.id))save.push(m)
    }
    loc.messages=history
    store?.save(save)
  }
  const bottom=()=>atEnd(thread)
  let looking=false,allNames=false,catalogEpoch='',searchTimer
  const checked=new Set()
  const isPlayer=id=>/^p_[a-zA-Z0-9_-]{1,60}$/.test(id)&&id!==loc?.actor
  const knownPlayers=()=>[...S.names].filter(([id,name])=>isPlayer(id)&&name).map(([id])=>id)
  async function fillNames(){
    if(looking||!loc||!active||tab!=='dm'||!privateMode()||!S.epoch||S.epoch!==loc.epoch||(!query&&!allNames))return
    if(catalogEpoch!==S.epoch){checked.clear();catalogEpoch=S.epoch}
    const epoch=S.epoch
    looking=true
    try{
      const list=[...(S.world.orgs||[])].filter(o=>o.members>0).sort((a,b)=>b.members-a.members)
      for(const o of list){
        if(!loc||loc.epoch!==epoch||S.epoch!==epoch||document.hidden||!active||tab!=='dm'||!privateMode()||(!query&&!allNames))break
        if(checked.has(o.id))continue
        if(S.world.live_players&&knownPlayers().length+1>=S.world.live_players)break
        const data=await call('directory?org_id='+encodeURIComponent(o.id)).catch(()=>null)
        if(!data||!loc||S.epoch!==epoch)break
        for(const [id,name] of Object.entries(data))if(isPlayer(id))S.names.set(id,name)
        checked.add(o.id)
        contacts()
        if(!allNames&&query&&knownPlayers().some(id=>S.names.get(id)===query))break
        await new Promise(resolve=>setTimeout(resolve,2000))
      }
    }finally{looking=false;contacts()}
  }
  const choices=()=>[...new Set([buddy,...index.keys(),...(loc?.messages||[]).map(m=>m.peer),...Object.keys(loc?.contacts||{}),...(query||allNames?knownPlayers():[]),peer])].filter(Boolean)
  const label=k=>k==='@unsigned'?'无名来信':loc?.contacts[k]||S.names.get(k)||savedNames.get(k)||k
  function mark(){
    const total=[...unread.values()].reduce((a,b)=>a+b,0)
    badge.textContent=total?'器灵同游 · '+total+' 封新信':'器灵同游'
    entry.classList.toggle('sp-unread',total>0)
    tabs.dm.textContent=total?'传音 '+total:'传音'
  }
  function track(list){
    if(!loc)return
    const grouped=new Map()
    for(const m of list){
      if(!grouped.has(m.peer))grouped.set(m.peer,[])
      grouped.get(m.peer).push(m)
    }
    let sound=false
    const canRead=active&&tab==='dm'&&privateMode()&&!document.hidden&&pane.getClientRects().length&&bottom()&&!dm.classList.contains('listOnly')
    for(const [p,rows] of grouped){
      const id=BigInt(rows.at(-1).id)
      if(newest!==null&&id>newest&&rows.some(r=>BigInt(r.id)>newest&&!r.mine)){
        box.start(p)
        if(!canRead||p!==peer)sound=true
      }
      const n=box.count(p,rows,canRead&&p===peer)
      if(n)unread.set(p,n);else unread.delete(p)
    }
    for(const m of list)if(newest===null||BigInt(m.id)>newest)newest=BigInt(m.id)
    newest??=0n
    if(sound)box.alert()
    mark()
  }
  const pane=$('section','hud')
  pane.id='soul';pane.setAttribute('aria-label','我的器灵')
  const head=$('header'), who=$('div','sp-who'), name=$('b','','器灵同游'), title=$('small','','正在核对道籍')
  const pet=button('sp-vessel','独立身份 · 正在读取当前状态',()=>{if(loc&&!ticket&&!busy)tabs.leave.click()})
  const info=$('div','sp-status'), notice=$('div','sp-toast')
  notice.setAttribute('role','status')
  const refresh=button('sp-icon','↻',()=>sync(true)), close=button('sp-icon','×',()=>show(false))
  refresh.title='同步自己的状态';close.title='收起同游 · Esc'
  refresh.setAttribute('aria-label',refresh.title);close.setAttribute('aria-label',close.title)
  who.append(name,title)
  const logout=button('sp-lite','断开',async()=>{
    if(busy)return
    logout.disabled=true
    try{if(session)await call('disconnect',{})}
    catch(e){message(e.message,true);logout.disabled=false;return}
    forget();location.reload()
  })
  logout.title='结束本页同游并清除内存中的游玩令牌'
  head.append(quill(),who,logout,refresh,close)
  const nav=$('nav','sp-tabs'), content=$('div','sp-pages')
  const dm=$('div','sp-dm'), thread=$('div','sp-thread')
  const compose=$('div','sp-compose'), input=$('textarea'), tools=$('div','sp-tools')
  const counter=$('small'), send=button('sp-primary','送出传音',deliver)
  input.rows=2;input.maxLength=800;input.autocomplete='off';input.setAttribute('aria-label','私信正文')
  input.oninput=()=>{autoText.delete(draftKey());drafts.set(draftKey(),input.value);controls()}
  input.onkeydown=e=>{
    if(!e.isComposing&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();deliver()}
  }
  const channels=$('select','sp-select'), orgs=$('select','sp-select')
  channels.setAttribute('aria-label','选择发信频道')
  orgs.setAttribute('aria-label','切换组织')
  for(const [key,value] of Object.entries(titles))channels.add(new Option(value,key))
  channels.value=mode
  const ding=button('sp-lite','',()=>{box.flip();soundState()})
  function soundState(){
    ding.textContent='铃音 '+(box.sound()?'开':'关');ding.setAttribute('aria-pressed',String(box.sound()))
  }
  const line=$('div','sp-channel'), inbox=$('aside','sp-inbox'), search=$('input','sp-find')
  search.placeholder='搜道号、ID 或历史消息'
  search.setAttribute('aria-label','查找或新建会话')
  search.oninput=()=>{query=search.value.trim();contacts();clearTimeout(searchTimer);searchTimer=setTimeout(fillNames,250)}
  const roster=$('div','sp-roster'), main=$('section','sp-main'), grid=$('div','sp-grid')
  const directory=button('sp-directory','全界道友',()=>{
    allNames=!allNames;query=search.value='';contacts();fillNames()
  })
  inbox.append(search,directory,roster)
  on('world',()=>{if(query||allNames)fillNames()})
  const back=button('sp-back','‹ 会话',()=>dm.classList.add('listOnly'))
  const pin=button('sp-pin','置顶',()=>{box.toggle(peer);chat()})
  const heading=$('b','sp-heading')
  const cost=$('div','sp-cost','每次消耗一张真敛息匿影符 · 正文仍可能暴露身份')
  const dest=$('input','sp-find');dest.placeholder='输入另一位收信人的完整 ID'
  dest.oninput=()=>{target=dest.value.trim();controls()}
  const headRow=$('div','sp-headrow')
  const jump=button('sp-jump','回到最新 ↓',null)
  const reader=reading(thread,jump)
  const first=button('sp-pin','最早',()=>{thread.scrollTop=0;reader.update()})
  headRow.append(back,heading,first,jump,pin)
  line.append(channels,orgs,ding)
  tools.append(counter,send);compose.append(input,tools)
  thread.setAttribute('role','log');thread.setAttribute('aria-label','会话消息')
  thread.onscroll=()=>{if(privateMode()&&bottom()&&unread.has(peer)){track(loc?.messages||[]);contacts()}}
  main.append(headRow,thread,dest,cost,compose)
  grid.append(inbox,main)
  dm.append(line,grid)
  function switchTo(){
    message('');channelError='';lastId='';input.value=drafts.get(draftKey())||''
    dm.classList.remove('listOnly')
    chat(true);controls();channelRead()
  }
  channels.onchange=()=>{mode=channels.value;switchTo()}
  orgs.onchange=()=>{org=orgs.value;switchTo()}
  const pages=$('div','sp-list')
  content.append(dm,pages)
  pane.append(head,pet,nav,content,notice,info)
  document.body.append(pane)
  const tabs={}
  for(const [key,txt] of Object.entries({dm:'传音',near:'我的周边',impart:'传法',seize:'夺舍',leave:'自救'})){
    const b=button('',txt,()=>{
      if(busy||ticket) return
      tab=key;message('');render(true)
      if(key==='impart') loadBooks()
      else sync()
    })
    tabs[key]=b;nav.append(b)
  }
  pane.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape'&&!e.isComposing) {
      if(ticket&&!busy) cancel()
      else show(false)
    }
  })
  entry.href='#soul'
  entry.onclick=e=>{e.preventDefault();if(!S.playing){emit('closeAll');show(true)}}
  function show(open){
    active=open;pane.hidden=!open;entry.hidden=open
    document.body.classList.toggle('sp-active',open)
    if(!open){entry.focus({preventScroll:true});if(!busy&&ticket)cancel()}
    mark()
    if(open){render(true);sync(true)}
  }
  function message(s,err=false){
    const follow=thread.clientHeight&&bottom()
    notice.textContent=s;notice.classList.toggle('sp-error',err)
    if(follow)thread.scrollTop=thread.scrollHeight
  }
  function controls(){
    const len=Array.from(input.value.trim()).length
    counter.textContent=len+' / 400　Ctrl + Enter'
    send.disabled=busy||!loc||len<1||len>400
    const disabled=busy||!loc||loading
    channels.disabled=orgs.disabled=busy||!loc
    if(disabled||mode==='org'&&!org||privateMode()&&!/^(p|npc|roam)_[\w-]+$/.test(addressed()))send.disabled=true
    dest.disabled=busy
    input.readOnly=busy||!loc
    logout.disabled=busy
    refresh.disabled=busy||loading||!!ticket
    for(const [key,b] of Object.entries(tabs)){
      b.disabled=busy||!!ticket||!loc
      b.setAttribute('aria-pressed',String(key===tab))
    }
    for(const b of pages.querySelectorAll('button')) b.disabled=busy||!!(b.dataset.confirm&&pages.querySelector('input')?.value!==ticket?.phrase)
  }
  function contacts(){
    if(!loc)return
    directory.textContent=(allNames?'‹ 返回会话':'全界道友')+' · '+(looking?'查找中…':'已识 '+knownPlayers().length+' 人')
    const sorted=choices().sort((a,b)=>Number(box.pinned(b))-Number(box.pinned(a))||
      Number(BigInt(privateRows(b).at(-1)?.id||0)-BigInt(privateRows(a).at(-1)?.id||0))||Number(b===buddy)-Number(a===buddy))
    if(query){
      const q=query.toLowerCase()
      const rank=id=>[id,label(id),savedNames.get(id)].some(s=>s?.toLowerCase()===q)?0:
        (label(id)+' '+id).toLowerCase().includes(q)?1:2
      sorted.sort((a,b)=>rank(a)-rank(b))
    }
    const y=roster.scrollTop,mark=y>2&&anchor(roster)
    roster.replaceChildren()
    const open=id=>{
      if(busy)return
      focusHit=query&&privateRows(id).findLast(m=>m.text.toLowerCase().includes(query.toLowerCase()))?.id||''
      peer=id;allNames=false;query=search.value='';target=dest.value='';switchTo()
    }
    if(/^(?:p|npc|roam)_[\w-]{1,54}$/.test(query)&&query!==loc.actor&&!sorted.includes(query)){
      roster.append(button('sp-new','＋ 发给 '+query,()=>open(query)))
    }
    for(const id of sorted){
      const last=privateRows(id).at(-1)
      const q=query.toLowerCase()
      if(q&&!(label(id)+' '+id).toLowerCase().includes(q)&&!privateRows(id).some(m=>(m.name+' '+m.text).toLowerCase().includes(q)))continue
      const row=button('sp-person','',()=>open(id))
      row.dataset.mid=id
      row.disabled=busy;row.setAttribute('aria-pressed',String(id===peer))
      row.title=label(id)+' · '+id
      const avatar=$('span','sp-avatar',id==='@unsigned'?'匿':Array.from(label(id))[0])
      const wrap=$('div','sp-brief'),top=$('div'),sub=$('div')
      top.append($('b','',(box.pinned(id)?'◆ ':'')+label(id)), $('time','',last?.at?timeLabel(last.at).slice(-5):''))
      const draft=drafts.get(mode+'|dm|'+id)
      sub.append($('small','',query||allNames?id:draft?'[草稿] '+draft:last?(last.mine?'我 · ':'')+last.text:id))
      if(unread.has(id))sub.append($('i','sp-red',unread.get(id)))
      wrap.append(top,sub);row.append(avatar,wrap);roster.append(row)
    }
    if(!roster.childNodes.length)roster.append($('small','sp-empty',looking?'正在查阅组织名册…':'未找到，仍可输入完整 ID'))
    restore(roster,mark,y)
  }
  async function channelRead(){
    if(!loc||privateMode()||tab!=='dm'||!active||mode==='org'&&!org)return
    const key=scope()
    if(busyChannel===key)return
    busyChannel=key
    try{
      const res=await call('channel?channel='+base()+(mode==='org'?'&org_id='+encodeURIComponent(org):''))
      if(!loc||key!==scope()||res.channel!==base()||res.zone&&res.zone!==loc.zone||res.org&&res.org!==org)return
      const merged=new Map([...(feeds.get(key)||[]),...res.messages].map(r=>[r.id,r]))
      feeds.set(key,[...merged.values()].sort((a,b)=>Number(a.id)-Number(b.id)).slice(-160))
      channelError=''
    }catch(e){if(key===scope())channelError=e.message}
    finally{if(key===busyChannel)busyChannel='';if(key===scope()&&loc){chat();controls()}}
  }
  function chat(force=false){
    if(!loc||!active||tab!=='dm')return
    const priv=privateMode(),anon=mode.startsWith('anonymous_')
    if(!Object.hasOwn(loc.orgs,org))org=Object.keys(loc.orgs)[0]||''
    const same=lastScope===draftKey()
    if(!same){
      lastScope=draftKey()
      input.value=drafts.get(lastScope)||''
      force=true
    }
    if(!orgs.matches(':focus')){
      orgs.replaceChildren(...Object.entries(loc.orgs).map(([id,name])=>new Option(name,id)))
      if(!org)orgs.add(new Option('未加入组织',''))
      orgs.value=org
    }
    orgs.hidden=mode!=='org'
    soundState();inbox.hidden=back.hidden=pin.hidden=!priv
    dm.classList.toggle('wide-thread',!priv)
    cost.hidden=!anon
    dest.hidden=!(mode==='anonymous_dm'&&peer==='@unsigned')
    if(priv)contacts()
    pin.hidden=!priv||!peer
    pin.textContent=box.pinned(peer)?'取消置顶':'置顶'
    heading.textContent=priv?label(peer)+(peer!==label(peer)&&peer!=='@unsigned'?' · '+peer:''):mode==='org'?loc.orgs[org]||'没有可用组织':mode==='room'?loc.place:titles[mode].split(' · ')[0]
    first.hidden=!priv||privateRows(peer).length<2
    if(priv&&privateRows(peer).length)heading.textContent=label(peer)+' · '+privateRows(peer).length+' 条'
    if(priv&&!peer)heading.textContent='请先选择联系人'
    heading.title=priv?peer:heading.textContent
    send.textContent=anon?'耗一符发送':priv?'发送私信':mode==='org'?'发到组织':mode==='room'?'同区喊话':'发布布告'
    input.placeholder=peer==='@unsigned'&&priv?'无名来信无法原路回复，请先指定收信人':'以'+loc.name+'的身份发给'+heading.textContent+'…'
    const list=priv?privateRows(peer):(feeds.get(scope())||[])
    if(!thread.getClientRects().length){lastId='';return}
    const id=draftKey()+'-'+(list[0]?.id||'0')+'-'+(list.at(-1)?.id||'0')+'-'+list.length+channelError
    if(!force&&!focusHit&&lastId===id)return
    lastId=id
    const rows=[]
    if(!priv&&channelError)rows.push($('p','sp-error',channelError))
    if(!list.length)rows.push($('div','sp-empty',priv?'最近没有与这位道友的私信':mode==='org'&&!org?'尚未加入组织':busyChannel?'正在接取玉简…':'暂无消息'))
    for(const m of list){
      const row=$('div','sp-bubble'+(m.mine?' mine':''))
      const text=$('p','',m.text);text.dir='auto'
      const sender=m.mine?'我':m.anonymous?'无名来信':m.name||label(m.peer)
      row.append($('small','',sender+(m.anonymous&&m.mine?' · 无名':'')+'　'+timeLabel(m.at)),text)
      row.dataset.mid=m.id
      rows.push(row)
    }
    reader.show(rows,list.at(-1)?.id,same)
    if(priv&&focusHit){
      const hit=rows.find(r=>r.dataset.mid===focusHit)
      if(hit){thread.scrollTop+=hit.getBoundingClientRect().top-thread.getBoundingClientRect().top-40;reader.update()}
      focusHit=''
    }
    if(priv){track(loc.messages);contacts()}
  }
  function note(text){pages.append($('p','sp-note',text))}
  function card(h,d,label,fn,danger=false){
    const row=$('div','sp-card'),txt=$('div')
    txt.append($('b','',h),$('small','',d))
    row.append(txt,fn?button(danger?'sp-danger':'sp-lite',label,fn):$('span','sp-tag',label))
    pages.append(row)
  }
  function render(force=false){
    dm.hidden=tab!=='dm';pages.hidden=!dm.hidden
    if(!loc){controls();return}
    name.textContent=loc.name||loc.actor;name.title=loc.actor
    title.textContent=[loc.realm,loc.power!=null?'神识 '+loc.power:'',loc.place].filter(Boolean).join('  ·  ')
    const holder=loc.hostName||loc.contacts[loc.host]||loc.host||'未见在身持有者'
    const lost=loc.housed&&(!loc.host||!!buddy&&loc.host!==buddy)
    const helper=buddy||loc.host||(peer!=='@unsigned'?peer:'')
    pet.classList.toggle('sp-alert',lost)
    pet.textContent=loc.housed?(lost?'请核对持有者 · ':'随身 · ')+holder+' · '+loc.place+'　查看自救 ›':loc.ghost?'残魂 · '+loc.place+'　查看自救 ›':'你目前有肉身 · '+loc.place
    if(!joined){
      joined=true
      if(lost||loc.ghost)tab='leave'
    }
    function contact(id,body){
      peer=id;mode='dm';channels.value='dm';tab='dm';query=search.value=''
      const key=draftKey()
      const kept=drafts.get(key)&&autoText.get(key)!==drafts.get(key)
      if(!kept||confirm('你已有未发送草稿，是否用本次定位替换？')){
        drafts.set(key,body);autoText.set(key,body)
      }
      switchTo();render(true);input.focus();message('已打开私信，请核对内容后自行发送。')
    }
    if(!active)return
    const around=loc.around||{}, seen=around.observed?timeLabel(around.observed*1000):'未获取时间'
    const here=around.inside||'未标明'
    const grade=loc.safety==='safe'?'天道护持':loc.safety==='wild'?('R'+(around.ring??'?')+(around.ring>=4?' 险地':' 荒野')):'未分级'
    const ward=loc.wild?'野外露天':around.protected?'有护持':'未确认护持'
    const whereabouts=loc.place+' · '+loc.zone+' · '+here+' · '+grade
    const status='我在'+loc.place+'，'+here+'，'+grade+'。'+(loc.housed?'还在「'+loc.pet+'」里，'+(loc.host?'持有者是'+holder+'。':'暂未看到持有者。'):'当前是'+loc.realm+'。')
    const report='我在这里，'+seen+' 看到的情况是，'+status+(lost?'器物编号 '+loc.item+'，请帮我确认如何交还。':'有空联系我吧。')
    function letter(name,id,action,body){
      const preview=$('div','sp-draft',body)
      preview.dir='auto'
      const row=$('div','sp-tools')
      const copy=button('sp-lite','复制草稿',async()=>{
        try{await navigator.clipboard.writeText(body);message('已复制，未发送')}
        catch{const range=document.createRange();range.selectNodeContents(preview);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);message('请复制选中的文字')}
      })
      row.append($('small','',name+' · '+id),copy,button('sp-primary',action,()=>contact(id,body)))
      pages.append(row,preview)
    }
    if(tab==='dm')chat(force)
    else if(!ticket){
      if(!force&&tab==='impart'&&pages.querySelector('input:focus'))return
      const y=force?0:pages.scrollTop
      pages.replaceChildren()
      if(tab==='near'){
        pages.append($('h3','',whereabouts))
        note('本人视角 · '+seen+' · '+ward+'。背景沿用观景视角。')
        if(loc.housed)note(loc.pet+' · '+(loc.equipped?'已装备':'未装备')+'　持有者 '+holder+(around.holderRoom?' · '+around.holderRoom:''))
        const jump=button('sp-lite','星图定位本人',()=>{emit('gazette',loc.zone)})
        const bar=$('div','sp-tools')
        bar.append(jump)
        if(helper)bar.append(button('sp-primary','定位发给 '+label(helper),()=>contact(helper,seen+' 的位置更新。'+status+'区域编号 '+loc.zone+'。')))
        pages.append(bar)
        note('只填私信草稿，由你确认发送。右上角 ↻ 可同步，位置以观测时间为准。')
        const pop=around.people||[]
        const shops=pop.filter(x=>x.kind==='shop')
        const others=pop.filter(x=>x.kind!=='shop').sort((a,b)=>Number(b.id===loc.host)-Number(a.id===loc.host))
        pages.append($('h3','','附近商号 · '+shops.length))
        for(const x of shops)card(x.name,x.id+'　'+x.room,'商号')
        pages.append($('h3','','在场身影 · '+others.length+(around.more?' · 仅本页':'')))
        for(const x of others)card(x.name,[x.realm,x.room,x.id].filter(Boolean).join(' · '),x.id===loc.host?'持有者':x.id===buddy?'同行道友':x.kind==='player'?'修士':'在场')
        if(around.beasts?.length)pages.append($('h3','','本地妖兽'))
        for(const x of around.beasts||[])card(x.name,x.info||x.id,'余 '+x.stock)
      }else if(tab==='impart'){
        if(!loc.attached)note('寄在修士随身的器物中时，才可向当前持有者传法。')
        else if(books===null)note('正在核对你的功法…')
        else {
          note('当前持有者 · '+holder+' · '+loc.host)
          if(!books.length)note('暂未查到你的功法。')
          const range=$('input','sp-confirm')
          range.placeholder='页码如 31-60，留空传全部已悟'
          range.setAttribute('aria-label','传法页码')
          range.maxLength=7;range.value=rangeDraft
          range.oninput=()=>{rangeDraft=range.value}
          if(books.length)pages.append(range)
          const element={wood:'木',fire:'火',water:'水',metal:'金',earth:'土'}
          for(const m of books){
            const attrs=[element[m.element]||m.element,m.level!=null?'参悟 '+m.level:'',m.power!=null?'威力 '+m.power:''].filter(Boolean)
            card(m.name,attrs.join(' · '),'传法',()=>prepare('impart',m.id,range.value.trim()))
          }
        }
      } else if(tab==='seize'){
        if(!loc.housed&&!loc.ghost) note('当前已有肉身。')
        else if(!loc.wild) note('你在'+loc.place+'，此处无法夺舍。进入无护持的荒野后，再查看同地目标。')
        else {
          note('夺舍会改变肉身，失败会被震出灵宠并受创。战力和剩余气血以天道判定为准。')
          if(!loc.targets.length) note('当前未发现可选目标。')
          for(const f of loc.targets.filter(f=>f.kind==='妖兽'))
            card(f.name,[f.kind,'余 '+f.stock,f.info].filter(Boolean).join('  ·  '),'查看风险',()=>prepare('seize',f.id),true)
          const players=loc.targets.filter(f=>f.kind==='修士')
          if(players.length){
            const more=button('sp-fold','展开修士目标 · 会影响其他玩家',()=>{
              more.remove()
              for(const f of players) card(f.name,[f.kind,f.info,f.id].join(' · '),'查看风险',()=>prepare('seize',f.id),true)
            })
            pages.append(more)
          }
        }
      } else {
        const where=whereabouts+' · '+seen
        if(loc.housed){
          pages.append($('h3','',lost?'请核对当前持有者':'寄宿中 · '+holder))
          note(loc.pet+' · '+loc.item+'　'+(loc.equipped?'已装备':'未装备')+'　寄魂 '+(loc.residents??'—')+'/'+(loc.capacity??'—'))
          note('本人所在　'+where+'　背景沿用观景视角')
          if(lost){
            note('当前持有者 · '+holder+'。离器后仍在原地，建议先联系道友。')
            if(loc.host)letter(holder,loc.host,'请求交还','道友好，我是'+loc.name+'，寄在你身边的「'+loc.pet+'」里。能否暂缓炼化或转手，约在护持区商量交还？')
            else note('未见持有者，可凭器物编号核查地面或商号。')
          }
        }else if(loc.ghost){
          pages.append($('h3','','残魂 · '+where))
          note('可请道友到同一处放下能承魂的真品，刷新后选择寄入。请先安置其他非绑定物。')
        }
        if(helper)letter(label(helper),helper,'报平安 · 求援',report)
        pages.append(button('sp-lite','看我的位置与周边',()=>tabs.near.click()))
        if(loc.housed){
          card('自行离器','变为残魂，无法隔空重新寄入。持有者或地点改变时会重新核对。','查看风险',()=>prepare('leave',loc.item),true)
        }
        if(loc.ghost){
          for(const obj of loc.shelters)card(obj.name,obj.source+' · '+obj.id+' · 灵值 '+(obj.val??'待鉴定'),'尝试寄入',()=>prepare('return',obj.id))
          if(!loc.shelters.length)note('行囊和同室地面暂未找到候选载体。')
          card('残魂转世','从炼气一层重修。荒野残魂在最近护持区重塑道躯，旧财产与职权不会恢复。','查看风险',()=>prepare('rebirth',loc.actor),true)
        }
        if((loc.ghost||loc.housed)&&loc.wild)card('荒野夺舍','失手可能受创，器灵还会脱离法宝。','查看同地目标',()=>tabs.seize.click(),true)
      }
      pages.scrollTop=y
    }
    controls()
  }
  async function loadBooks(){
    if(!loc?.attached||ticket||busy)return
    try{books=(await call('books')).books}
    catch(e){books=null;message(e.message,true)}
    if(tab==='impart')render()
  }
  async function sync(manual=false){
    if(!session){info.textContent="同游已过期，请点断开后重新接入";loc=null;controls();return}
    if(S.playing||loading||busy||ticket||document.hidden||(!manual&&!active&&!document.body.classList.contains('map-view')))return
    loading=true;controls()
    info.textContent='正在同步神识…'
    try{
      const next=await call('panel')
      if(ticket||busy||S.playing) return
      if(loc&&(next.actor!==loc.actor||next.epoch!==loc.epoch)){location.reload();return}
      const scopeKey=JSON.stringify([next.actor,next.epoch])
      if(bound&&scopeKey!==bound){location.reload();return}
      if(!store&&next.actor&&next.epoch){
        bound=scopeKey
        store=letterBox(next.actor,next.epoch,true,()=>message('私信存储不可用，仅本页保留',true))
        history=await store.read()
      }
      if(ticket||busy)return
      if(!peer)peer=next.host||next.messages.at(-1)?.peer||history.at(-1)?.peer||''
      loc=next;loc.orgs??={};collect(next.messages);track(history)
      S.spiritZone={zone:loc.zone,at:loc.around?.observed,epoch:loc.epoch}
      emit('spiritPosition',S.spiritZone)
      info.textContent='个人视角　·　'+new Date().toLocaleTimeString('zh-CN',{hour12:false})+' 同步'
      render()
      if(tab==='dm')channelRead()
      if(tab==='impart'&&manual)await loadBooks()
    }catch(e){if(!busy&&!ticket){info.textContent=e.message+' · 暂停操作';loc=null;S.spiritZone=null;emit('spiritPosition',null);controls()}}
    finally{loading=false;controls()}
  }
  async function deliver(){
    if(send.disabled||busy||!loc||ticket)return
    const to=privateMode()?addressed():mode==='org'?org:''
    const anon=mode.startsWith('anonymous_')
    const manual=privateMode()&&!Object.hasOwn(loc.contacts,to)
    const text=input.value.trim(),key=draftKey(),feedKey=scope()
    const id=crypto.randomUUID().replaceAll('-','')
    busy=true;controls();message('正在传音，请稍候…')
    try{
      const r=await call('send',{kind:'say',channel:mode,target:to,zone:loc.zone,confirm_cost:anon,manual_id:manual,text,id})
      input.value='';drafts.delete(key)
      const sent={id:r.mid,peer:to,text,mine:true,anonymous:anon}
      if(privateMode()){
        sent.name=label(to);sent.at=new Date().toISOString()
        collect([sent])
        peer=to;target=dest.value=''
      }else feeds.set(feedKey,[...(feeds.get(feedKey)||[]),sent])
      chat();message('传音已送出 · 回执 '+r.mid)
    }catch(e){message(e.message,true)}
    finally{busy=false;controls();contacts()}
  }
  function cancel(){ticket=null;render(true);controls();message('已取消，未提交')}
  async function prepare(kind,target,range=''){
    if(!loc||ticket||busy)return
    busy=true;controls();message('核对目标中…')
    try {
      const r=await call('prepare',{kind,target,zone:loc.zone,item:loc.item,host:loc.host,...(kind==='impart'?{pages:range}:{})})
      if(!active){message('已取消，未提交');return}
      ticket=r;message('')
      pages.replaceChildren($('h3','',r.label))
      note({rebirth:'转世后重新修炼，旧职权与财产不会恢复，遗物仍在原处。',leave:'离器将变为残魂，仍会留在当前位置。',return:'将寄入所选载体，随持有者移动，最终资格以天道判定为准。',impart:'将以你的身份向当前持有者传授这门功法。',seize:'此操作会发起斗法，成功可能更换肉身，失败会被震出并受创。若目标为玩家，会影响对方。'}[kind])
      note('操作者 · '+loc.name+'　所在 · '+loc.place)
      if(kind==='seize')note('目标编号 '+target)
      const phrase=$('input','sp-confirm')
      phrase.placeholder='请在 75 秒内输入“'+r.phrase+'”'
      phrase.autocomplete='off';phrase.maxLength=4
      const yes=button('sp-danger','确认'+r.phrase,()=>{if(phrase.value===r.phrase)commit(r)})
      const actions=$('div','sp-tools')
      actions.append(button('sp-lite','取消',cancel),yes)
      pages.append(phrase,actions)
      pages.scrollTop=0;phrase.focus()
      phrase.oninput=()=>{yes.disabled=busy||phrase.value!==r.phrase}
      yes.dataset.confirm='yes'
    }catch(e){message(e.message,true)}
    finally{busy=false;controls();const yes=pages.querySelector('[data-confirm]');if(yes)yes.disabled=true}
  }
  async function commit(r){
    if(!ticket||busy||r!==ticket)return
    busy=true;controls();message('正在复核并提交，请勿重复操作…')
    try {
      const x=await call('apply',{id:r.id,phrase:r.phrase})
      message((x.won==null?'天道已受理':x.won?'夺舍成功':'夺舍未成')+(x.receipt?' · 回执 '+x.receipt:''))
    }catch(e){message(e.message,true)}
    finally{busy=false;ticket=null;books=null;loc=null;pages.replaceChildren();controls();sync(true)}
  }
  // A hidden scene overlay or narrow contact list has no scroll geometry.
  new ResizeObserver(()=>{
    if(!thread.clientHeight||tab!=='dm'||!active)return
    if(!lastId)chat()
  }).observe(thread)
  on('map',open=>{if(open&&!S.playing)sync()})
  on('pilot',()=>{
    if(S.playing){
      if(active)show(false)
      if(S.spiritZone){S.spiritZone=null;emit('spiritPosition',null)}
    }else if(!loc)sync(true)
  })
  if(opened&&!S.playing)show(true)
  else{active=false;pane.hidden=true;entry.hidden=false;sync(true)}
  document.addEventListener('visibilitychange',()=>sync())
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape'&&active&&!busy&&!e.defaultPrevented&&pane.getClientRects().length&&!document.querySelector('#modal:not([hidden])')){
      if(ticket)cancel()
      else show(false)
    }
  })
  setInterval(async()=>{
    if(S.playing)return
    if(!session||document.hidden||loading||busy||ticket||inboxBusy)return
    if(active||document.body.classList.contains('map-view')){sync(true);return}
    // Peek only at the user's own recent DM list. No read receipt or second event stream.
    inboxBusy=true
    try{
      const {messages}=await call('inbox')
      if(loc){collect(messages);track(history);if(active)chat()}
    }catch{badge.textContent='器灵同游 · 待重连'}
    finally{inboxBusy=false}
  },18000)
}
