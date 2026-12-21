import {ledger} from './mailbox.js'
import {$,S,h,btn,pic,field,empty,icon,plain,ugc,stamp,hash,limit,COMPANION,head as headIcon,BJ} from './core.js'
import {inspect} from './data.js'
import {directPeer,groups,UNROUTED,UNSIGNED,peerId} from './direct.js'

const narrow=matchMedia('(max-width: 730px)')
const dayOf=v=>String(v||'').match(/^\d{4}-\d\d-\d\d/)?.[0]||''
const dateLabel=v=>{
  const date=dayOf(v)
  return date&&date!==BJ().toISOString().slice(0,10)?date.slice(5).replace('-','/') :stamp(v).slice(0,5)
}
const mine=row=>row.from_id===S.me.id
const body=row=>ugc(row.ugc)||plain(row.summary)
const preview=row=>(mine(row)?'我 · ':'')+limit(body(row).replace(/\s+/g,' '),72)
const sameId=(x,y)=>String(x)===String(y)
const title=t=>t.peer===UNSIGNED?'匿影来信':t.peer===UNROUTED?'收件人待确认':t.name||S.names.get(t.peer)||t.peer
const nickname=title
const box=ledger(()=>S.me.id&&S.epoch?'viewer:'+S.epoch+':'+S.me.id:'')
const threads=()=>groups((S.messages.get('dm')||[]).filter(r=>!r.anonymous),S.me.id)
  .sort((a,b)=>Number(box.pinned(b.peer))-Number(box.pinned(a.peer)))
const portraitColors=['fern','sand','lilac','sea','rose','slate']
function avatar(id,name){
  const face=h('span','dm-face')
  face.setAttribute('aria-hidden','true')
  if(id===COMPANION||id===S.me.id){
    face.classList.add('local-face')
    face.append(headIcon(id===COMPANION))
  }else{
    face.classList.add(portraitColors[hash(id)%portraitColors.length])
    face.textContent=id===UNROUTED?'?':Array.from(plain(name).trim())[0]||'·'
  }
  return face
}

export function createInbox({open,blank,selecting,selected,mark,notify}){
  let peer='',focusId='',query='',pane=null,displayed='',showing=false
  const unread=new Map()
  function incoming(rows){
    let sound=false
    for(const r of rows){
      const id=directPeer(r,S.me.id)
      if(!id||mine(r)||r.outgoing)continue
      if(!r.anonymous)box.start(id)
      if(r.anonymous||!viewing(id))sound=true
    }
    if(sound)box.alert()
  }
  function viewing(id){
    if(!pane?.root.isConnected||document.hidden||displayed!==id||narrow.matches&&!showing)return false
    const log=pane.log
    return log.scrollHeight-log.scrollTop-log.clientHeight<55
  }
  function recount(){
    unread.clear()
    for(const t of threads()){
      const n=box.count(t.peer,t.rows.map(r=>({id:r.id,mine:mine(r)})),viewing(t.peer))
      if(n)unread.set(t.peer,n)
    }
    if(unread.size)S.unread.add('dm')
    else S.unread.delete('dm')
  }
  function readBottom(){
    if(!displayed||!viewing(displayed)||!unread.has(displayed))return
    recount();pane.active?.querySelector('.dm-dot')?.remove();notify()
  }
  document.addEventListener('visibilitychange',readBottom)
  function reset(){
    peer=focusId=query=displayed='';showing=false;unread.clear();pane=null
  }
  function compact(){
    return threads().slice(0,3).map(t=>
      btn('line'+(t.peer===COMPANION?' whale':''),'查看与'+nickname(t)+'的私信',()=>open({ch:'dm',mid:t.last.id}),
        h('time','',dateLabel(t.last.at)),h('b','',(unread.has(t.peer)?'🔴 ':'')+limit(nickname(t),7)),h('span','',preview(t.last))))
  }
  function goto(t,mid=''){
    const change=peer!==t.peer||narrow.matches&&!showing
    peer=t.peer;showing=true;focusId=mid
    if(title(t)===t.peer&&peerId(t.peer)){
      inspect(t.peer,300000).then(d=>{if(d&&peer===t.peer){render(true);notify()}})
    }
    render(!change&&!mid)
    notify()
  }
  function showList(){
    showing=false
    pane.root.classList.remove('dm-reading')
    pane.active?.focus({preventScroll:true})
    pane.active?.scrollIntoView({block:'nearest'})
  }
  function mount(mid){
    focusId=mid;query='';displayed='';showing=!!mid
    const search=field('搜道友、私信或编号',v=>{
      query=v.trim().toLowerCase();focusId=''
      render(false,true)
      notify()
    })
    const contacts=h('div','scroll dm-contacts')
    contacts.setAttribute('aria-label','私信联系人')
    const count=h('small','dm-count')
    const sound=btn('post-switch','私信提示音',()=>{box.flip();update()})
    function update(){sound.textContent='铃音 '+(box.sound()?'开':'关');sound.setAttribute('aria-pressed',String(box.sound()))}
    update()
    const sidebar=h('div','dm-side',h('div','dm-search',icon('find',17),search),h('div','post-count',count,sound),contacts)
    const head=h('header','dm-head')
    const log=h('div','scroll dm-log')
    log.setAttribute('aria-label','私信对话')
    log.tabIndex=0
    const jump=btn('dm-jump','跳到最新消息',()=>{
      log.scrollTop=log.scrollHeight
      jump.hidden=true
      focusId=''
    },'最新消息 ↓')
    jump.hidden=true
    log.addEventListener('scroll',()=>{jump.hidden=log.scrollHeight-log.scrollTop-log.clientHeight<55})
    log.addEventListener('scroll',readBottom)
    const right=h('div','dm-main',head,log,jump)
    const root=h('div','dm-layout',sidebar,right)
    pane={root,contacts,search,count,head,log,jump}
    return root
  }
  function contact(t,active){
    const hint=t.matches?.length?t.matches.at(-1):t.last
    const who=h('b','dm-label',(box.pinned(t.peer)?'◆ ':'')+nickname(t))
    const pending=unread.get(t.peer)
    const entry=btn('dm-contact'+(active?' active':'')+(t.peer===COMPANION?' whale':''),
      nickname(t)+(t.peer===COMPANION?' · 关注':'')+' · '+t.rows.length+' 条私信',
      ()=>goto(t,t.matches?.at(-1)?.id||''),
      avatar(t.peer,title(t)),
      h('span','dm-summary',
        h('span','dm-line',who,h('time','',dateLabel(hint.at))),
        h('span','dm-line',h('span','dm-preview',preview(hint)),pending?h('small','dm-dot',pending):null)))
    entry.setAttribute('aria-current',String(active))
    if(active)pane.active=entry
    return entry
  }
  function bubble(r,t,matched){
    const outgoing=mine(r),name=outgoing?S.me.name:title(t)
    const meta=h('div','dm-meta',h('time','',stamp(r.at).slice(0,5)),h('small','','#'+r.id))
    if(r.anonymous)meta.prepend(h('small','',outgoing?'隐去落款':'未署名'))
    const text=h('div','dm-text',body(r))
    text.dir='auto'
    const node=h('article','dm-message '+(outgoing?'outgoing':'incoming'),
      avatar(r.from_id||UNSIGNED,name),h('div','dm-stack',text,meta))
    node.setAttribute('aria-label',plain((outgoing?'我':name)+' · '+(r.at||'')))
    if(matched)node.classList.add('match')
    if(selecting()){
      node.classList.add('choosing')
      node.classList.toggle('selected',selected(r))
      node.setAttribute('aria-pressed',String(selected(r)))
      node.setAttribute('role','button')
      node.tabIndex=0
      node.append(h('span','dm-check',icon('check',14)))
      node.onclick=()=>mark(r,node)
      node.onkeydown=e=>{
        if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();mark(r,node)}
      }
    }
    return node
  }
  function drawThread(t,keep){
    const {log,head,jump}=pane
    const same=displayed===t?.peer
    const previous=log.scrollTop,bottom=log.scrollHeight-log.clientHeight-previous<55
    const priorHead=log.firstElementChild
    let anchor
    if(keep&&same&&!bottom&&priorHead){
      const top=log.getBoundingClientRect().top
      for(const item of log.querySelectorAll('.dm-message')){
        const bounds=item.getBoundingClientRect()
        if(bounds.bottom>top){anchor={mid:item.querySelector('.dm-meta small').textContent,y:bounds.top};break}
      }
    }
    displayed=t?.peer||''
    head.replaceChildren()
    if(!t){
      head.append(h('b','','私信'))
      log.replaceChildren(empty(query?'没有找到相符的私信':threads().length?'请选择一位道友':blank()))
      jump.hidden=true
      return
    }
    const back=btn('dm-back','返回联系人',showList,icon('back',20),'道友')
    const line=h('div','dm-person',h('strong','dm-label',title(t)),
      t.peer===COMPANION?h('span','dm-special','关注'):null)
    head.append(back,h('div','dm-head-text',line,
      h('small','',t.peer===UNSIGNED?'未署名的来信分列于此，可能来自不同道友':t.peer===UNROUTED?'未取得对应的传音回执，暂不归入任何道友':t.peer+'  ·  '+t.rows.length+' 条往来')))
    const pin=btn('post-switch','置顶会话',()=>{box.toggle(t.peer);render(true);notify()},box.pinned(t.peer)?'取消置顶':'置顶')
    pin.setAttribute('aria-pressed',String(box.pinned(t.peer)))
    head.append(pin)
    const hits=t.matches||[]
    if(hits.length){
      let i=hits.findIndex(r=>sameId(r.id,focusId))
      if(i<0)i=hits.length-1
      const cycle=delta=>{focusId=hits[(i+delta+hits.length)%hits.length].id;drawThread(t,false)}
      head.append(h('div','dm-hits',
        btn('','上一处',()=>cycle(-1),icon('back',15)),h('small','',i+1+' / '+hits.length),
        btn('','下一处',()=>cycle(1),icon('forward',15))))
    }
    const fragment=document.createDocumentFragment()
    let day='',focus=null
    for(const row of t.rows){
      const date=dayOf(row.at)
      if(date&&day!==date){
        day=date
        fragment.append(h('div','dm-day',date===BJ().toISOString().slice(0,10)?'今天':date))
      }
      const el=bubble(row,t,hits.includes(row))
      if(sameId(row.id,focusId)){el.classList.add('current');focus=el}
      fragment.append(el)
    }
    log.replaceChildren(fragment)
    if(focus&&(!keep||!same)){
      log.scrollTop=focus.getBoundingClientRect().top-log.getBoundingClientRect().top-(log.clientHeight-focus.offsetHeight)/2
    }else if(keep&&same&&priorHead&&!bottom){
      const match=anchor&&[...log.querySelectorAll('.dm-meta small')].find(item=>item.textContent===anchor.mid)
      if(match)log.scrollTop+=match.closest('.dm-message').getBoundingClientRect().top-anchor.y
      else log.scrollTop=previous
    }
    else log.scrollTop=log.scrollHeight
    jump.hidden=log.scrollHeight-log.clientHeight-log.scrollTop<55
  }
  function render(keep=true,filterChanged=false){
    if(!pane?.root.isConnected)return
    const all=threads(),{contacts,count,root}=pane
    for(const id of unread.keys())if(!all.some(t=>t.peer===id))unread.delete(id)
    const list=all.filter(t=>{
      if(!query||[title(t),nickname(t),t.peer].some(s=>plain(s).toLowerCase().includes(query)))return true
      t.matches=t.rows.filter(r=>body(r).toLowerCase().includes(query)||sameId(r.id,query.replace(/^#/,'')))
      return !!t.matches.length
    })
    const focused=focusId&&list.find(t=>t.rows.some(r=>sameId(r.id,focusId)))
    let current=focused||list.find(t=>t.peer===peer)||list[0]
    if(current){
      if(filterChanged||current.peer!==peer&&!focused)focusId=current.matches?.at(-1)?.id||''
      peer=current.peer

    }else if(!list.length)showing=false
    if(unread.size)S.unread.add('dm')
    else S.unread.delete('dm')
    root.classList.toggle('dm-reading',!!current&&showing)
    count.textContent=query?'匹配到 '+list.length+' 组对话':'联系人 · '+list.filter(t=>t.peer!==UNROUTED&&t.peer!==UNSIGNED).length
    const before=contacts.scrollTop
    pane.active=null
    const hadFocus=contacts.contains(document.activeElement)
    contacts.replaceChildren(...list.map(t=>contact(t,t===current)))
    if(!list.length)contacts.append(empty(query?'没有找到相符的私信':blank()))
    contacts.scrollTop=filterChanged?0:before
    if(!keep&&!filterChanged)pane.active?.scrollIntoView({block:'nearest'})
    if(hadFocus)pane.active?.focus({preventScroll:true})
    drawThread(current,keep);readBottom()
  }
  narrow.addEventListener('change',()=>render(false))
  return {mount,render,compact,reset,incoming,recount,release:()=>{pane=null}}
}
