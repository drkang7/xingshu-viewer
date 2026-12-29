import {involves} from './eventLedger.js'
// One action desk inside the original scene. No account, credential or API key
// is stored here. Only explicit clicks on a prepared command reach pilot.send.
import {S,h,icon,pic,emit,on,limit,plain,toast,stamp,where,eventKind,kinds,select} from './core.js'
import {play as replay} from './scene.js'
import {deskRound} from './playOutcome.js'
import {pilot} from './pilot.js'
import {refresh as refreshView} from './data.js'
import {
  fmt,text,display,person,getZone,tr,list,verbs,fields,fieldText,labels,withoutSecrets,namesFor,
  describe,proposals,pendingLists,expandVisible,custody,fieldLines,contractOption,rememberLabel,
  roundKey,latestReceipt
} from './playRules.js'
import {
  makeRole,updateRole,roleKey,record,choicesFor,availablePath,initial,identify,authenticity,isDeed,
  outcome,checkCurrent,checkExit,vessel,verify,shortError,has,lines,stage,plans,harvest,byId,
  repeatLabel,repeatCommand,lookupPages,catalogue,pathList,normalizeScene
} from './playModel.js'
import {
  mini,wrap,line,stack,grid,badge,caption,action,quiet,primary,danger,ib,art,heading,pickRow,check,
  hint,detail,pages,report,receiptArt,fold,info,journey,tally,roleLabel,bigLink,input,conduitCard
} from './playUI.js'
import {form,picker,planner,pickerField} from './playFields.js'
import {estate,market,shop,bill} from './playEstate.js'
import {battle,battleHistory,combatClock,replayRound} from './playBattle.js'
import {team} from './playTeam.js'
import {recipes,status,workInProgress} from './playJournal.js'

const records=new Map(),pending=new Set()
const desk=h('aside','')
desk.id='playDesk';desk.hidden=true;desk.setAttribute('aria-label','实景行动')
document.body.append(desk)
let current=null,controller,previousFocus,rendering=false
const snapshots=new WeakMap()

function track(raw,force=false){
  const key=roleKey(raw)
  let r=records.get(key)
  if(!r){r=makeRole(raw);records.set(key,r)}
  else{
    const prev=snapshots.get(r)
    if(force||prev?.look!==raw.look||prev?.snap!==raw.snap||prev?.time!==raw.observedAt)updateRole(r,raw)
  }
  snapshots.set(r,{look:raw.look,snap:raw.snap,time:raw.observedAt})
  return r
}
function pilotRoles(){return (pilot.roles()||[]).filter(a=>a?.id&&a?.look?.me)}
function live(force=false){
  const player=pilot.current()
  if(player&&S.playing&&(!S.me.id||player.id===S.me.id)){
    // The role picker can start the local drill synchronously while data.js
    // is still replacing the previous view. Prefer that selected actor's
    // snapshot. requirePlayer still waits for the matching scene identity.
    const ready=player.id===S.me.id
    return track({...player,observedAt:ready?S.readAt||undefined:undefined,
      messages:ready?S.messages?.get('dm'):undefined},force)
  }
  return track({id:S.me.id||'',name:S.me.name,observer:true,look:S.d||{},
    snap:S.world||{},observedAt:S.readAt||undefined,messages:S.messages?.get('dm')},force)
}
function member(r,id){
  const raw=pilotRoles().find(o=>o.id===id&&!!o.demo===r.demo&&o.snap?.world_epoch===r.snap.world_epoch)
  if(!raw)return null
  return raw.id===r.id?r:track(raw)
}
function rolesFor(r){
  if(r.observer)return []
  return pilotRoles().filter(o=>!!o.demo===r.demo&&o.snap?.world_epoch===r.snap.world_epoch)
    .map(o=>o.id===r.id?r:track(o))
}
function account(tab){close();emit('roles',typeof tab==='string'?{tab}:undefined)}
function close(){
  if(!current)return
  controller?.abort()
  current=null;S.playOpen=false
  desk.hidden=true;desk.replaceChildren()
  desk.classList.remove('xp-tall','xp-compact')
  document.body.classList.remove('play-open','play-receipt')
  emit('playLayout',{open:false,compact:false})
  if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus({preventScroll:true})
  previousFocus=null
}
function back(){
  if(!current)return
  if(current.history.length<2){close();return}
  current.history.pop()
  draw()
}
function push(page){
  if(!current)return
  const prev=current.history.at(-1)
  if(prev)prev.scroll=desk.querySelector('.xp-body')?.scrollTop||0
  current.history.push(page)
  draw()
}
function openForm(path,body={}){
  if(!availablePath(path))return
  const r=live()
  try{push({kind:'form',path,v:initial(r,path,body),from:stage(r)})}
  catch(e){toast(shortError(e))}
}
function directTarget(o){if(o?.id)push({kind:'target',target:o})}
function open(args={}){
  const {path='',body={},tab=''}=args||{}
  const target=identify(args?.target)
  if(S.clean)emit('toggleClean')
  const opener=document.activeElement
  emit('closeAll')
  const r=live(true)
  previousFocus=opener
  current={key:r.key,history:[]}
  S.playOpen=true
  desk.hidden=false
  document.body.classList.add('play-open')
  const k=path||tab
  if(availablePath(k)){
    const prefilled=target?.id?choicesFor(r,target).find(a=>a.path===k)?.body||{}:{}
    const input={...prefilled,...body}
    try{push({kind:'form',path:k,v:initial(r,k,input),from:stage(r)});return}
    catch(e){toast(shortError(e))}
  }
  if(k==='plan')push({kind:'plan',plan:has(plans,body.plan)?body.plan:'train',v:{target:body.target||'',mats:body.mats}})
  else if(k==='search')push({kind:'search',query:body.query||''})
  else if(k==='lookup')push({kind:'lookup',id:target?.id||body.target||''})
  else if(k==='shop'&&target?.id)push({kind:'shop',target})
  else if(['estate','market','battle','team','report','health'].includes(k))push({kind:k,...(k==='estate'&&body.plot_id?{site:body.plot_id}:{})})
  else if(k==='combat'||k==='reports')push({kind:k==='combat'?'battle':'report'})
  else if(target?.id)directTarget(target)
  else push({kind:'home'})
}
const titleMap={
  home:'随身行令',target:'眼前风物',estate:'山门地册',market:'万宝坊市',battle:'交锋',
  team:'多人协同',plan:'行动推演',report:'见闻与回执',review:'核对行动',result:'行动回执',lookup:'观物',health:'伤势与调养',search:'查找行动'
}
function title(p){
  if(p.kind==='form')return verbs[p.path][0]
  if(p.kind==='recipes')return '造物方笺'
  if(p.kind==='details')return p.title
  if(p.kind==='picker')return p.f.label
  if(p.kind==='shop')return display(p.target)
  return titleMap[p.kind]||'行令'
}
function context(r,page,host,foot,alert,signal){
  const self=current,allies=rolesFor(r)
  const alive=()=>current===self&&!signal.aborted
  const error=msg=>{if(!alive())return;alert.textContent=plain(msg);alert.hidden=!msg}
  const reload=(restore=true)=>{
    if(!alive())return
    page.scroll=restore?host.scrollTop:0;draw()
  }
  function requirePlayer(a){
    if(!alive()||r.observer||!S.playing||r.id!==S.me.id||r.key!==live().key||member(r,a.id)?.key!==a.key)
      throw Error('角色已切换，请重新打开行动。')
  }
  const read=async(path,params={},a=r)=>{
    requirePlayer(a)
    const data=await pilot.read(a.id,path,params)
    requirePlayer(a)
    return path==='look'?normalizeScene(data,a.look,params.page):data
  }
  const send=async(path,body,a=r,takeChoice)=>{
    requirePlayer(a)
    if(!availablePath(path))throw Error('未开放此操作。')
    if(pending.has(a.key))throw Error('正在等待上一条指令的回执。')
    pending.add(a.key)
    try{return await pilot.send(a.id,path,body,takeChoice)}
    finally{pending.delete(a.key)}
  }
  const fresh=async id=>{
    const a=member(r,id)
    if(!a)throw Error('角色已断开。')
    requirePlayer(a)
    const next=await pilot.refresh(id)
    requirePlayer(a)
    if(!next||roleKey(next)!==a.key)throw Error('视角已改变，请重新核对。')
    return track(next,true)
  }
  const preview=(path,body,a=r)=>{
    if(path!=='move'&&!(path==='train'&&['breakthrough','create_manual'].includes(body.action)))throw Error('没有此项预演。')
    return send(path,{...body,preview:true},a)
  }
  async function refresh(){
    if(r.observer){await refreshView(true);return}
    try{await fresh(r.id);reload()}
    catch(e){error(shortError(e))}
  }
  async function expand(){
    const old=r.look
    try{
      if(page.expanding)return
      page.expanding=true
      const look=await expandVisible(r,n=>read('look',{all:1,page:n}))
      if(!alive()||r.look!==old)return
      r.look=normalizeScene(look,old);reload()
    }catch(e){error(shortError(e))}
    finally{page.expanding=false}
  }
  return {
    r,page,allies,box:host,foot,signal,alive,error,reload,read,send,preview,fresh,refresh,expand,
    headline:desk.querySelector('.xp-headings'),get auto(){return !r.demo&&!r.observer&&pilot.auto},
    contracts:list(S.contracts),peek:id=>S.detail?.get(id),available:id=>member(r,id),roles:account,
    activate:async id=>{try{close();await pilot.activate(id)}catch(e){toast(shortError(e))}},
    practice:r.demo&&pilot.startPractice&&pilot.endPractice?async start=>{
      try{requirePlayer(r);if(start)await pilot.startPractice(r.id,typeof start==='string'?start:'');else await pilot.endPractice(r.id)
        if(alive()){live(true);reload(false)}}catch(e){error(shortError(e))}
    }:null,
    push,back,close,form:openForm,target:directTarget,
    lookup:id=>push({kind:'lookup',id}),review:cmd=>push({kind:'review',cmd}),
    result:entry=>{
      if(!alive())return
      const compact=!!entry.ok&&matchMedia('(max-width:940px),(max-height:545px)').matches
      current.history=[{kind:'result',entry,cmd:page.cmd,compact,round:roundKey(r.look.combat)}]
      draw()
    }
  }
}
function draw(){
  if(!current||rendering)return
  rendering=true
  const r=live()
  if(r.key!==current.key){rendering=false;close();return}
  controller?.abort();controller=new AbortController()
  const page=current.history.at(-1)
  const name=title(page)
  const closeButton=ib('收起行动',close,'close')
  const resize=ib('展开或收窄行令',()=>{desk.classList.toggle('xp-tall')},'expand')
  resize.classList.add('xp-resize')
  const top=h('header','xp-top',
    current.history.length>1?ib('返回上层',back,'back'):pic('daoSeal','xp-seal'),
    h('div','xp-headings',h('h2','',name),mini(lines(roleLabel(r),r.id?person(r):'公开视角',r.look.zone.name))),
    page.kind!=='home'?ib('全部行动',()=>{current.history=[{kind:'home'}];draw()},'tags'):ib('查找行动',()=>push({kind:'search'}),'find'),resize,closeButton)
  const box=h('div','xp-body')
  const alert=h('p','xp-error');alert.hidden=true;alert.setAttribute('role','alert')
  const foot=h('footer','xp-foot')
  desk.replaceChildren(top,box,alert,foot)
  desk.dataset.view=page.kind
  desk.classList.toggle('xp-compact',!!page.compact)
  document.body.classList.toggle('play-receipt',!!page.compact)
  desk.setAttribute('aria-label',name)
  const c=context(r,page,box,foot,alert,controller.signal)
  try{
    renderers[page.kind](c)
    box.scrollTop=page.scroll||0
    if(!page.focused){
      page.focused=true
      closeButton.focus({preventScroll:true})
    }
  }catch(e){
    c.error(shortError(e));foot.replaceChildren(quiet('返回',back))
  }finally{rendering=false}
  emit('playLayout',{open:true,compact:!!page.compact})
}

function search(c){
  const {r,box,page:p,foot}=c
  const list=catalogue(r)
  const result=stack(),title=mini()
  const update=()=>{
    const query=String(p.query||'').trim().toLowerCase().split(/\s+/)
    const matches=list.filter(o=>(!p.family||o.path===p.family)&&query.every(q=>o.search.includes(q)))
    title.textContent=matches.length+' 个选项'
    if(!matches.length){
      result.replaceChildren(hint('没有匹配的行动。可试试「破境」「买地」「回城」或「疗伤」。'))
      return
    }
    result.replaceChildren(pages(matches,o=>pickRow(o.title,o.detail||'查看并核对',
      receiptArt(r,{path:o.path,mode:o.body.mode||o.body.action,title:o.title}),()=>c.form(o.path,o.body)),7,'行动'))
  }
  const query=input('搜行动、用途或指令',p.query||'',v=>{p.query=v;update()},'search')
  const families=select([['','全部工序'],...pathList.map(k=>[k,verbs[k][0]])],p.family||'',v=>{p.family=v;update()},'工序分类')
  families.className='xp-input'
  box.append(query,line(families,title),result)
  foot.append(quiet('返回',c.back),quiet('行动推演',()=>push({kind:'plan',plan:'train',v:{}}),'eye'))
  update()
  if(!p.focused&&matchMedia('(pointer:fine)').matches)queueMicrotask(()=>{if(c.alive())query.focus({preventScroll:true})})
}
function home(c){
  const {r,box,foot}=c,l=r.look
  if(r.id){
    const check=action('查看伤势与状态',()=>push({kind:'health'}),'status')
    check.replaceChildren(tally(r),icon('forward',14))
    box.append(check)
  }
  if(l.combat){
    const clock=combatClock(c,l.combat)
    box.append(pickRow('交锋中 · 第 '+l.combat.round+' 轮',l.combat.submitted?'已表态':'查看参战者与招式',icon('sword'),()=>push({kind:'battle'}),clock,true))
  }
  const last=list(S.events).find(e=>r.id&&(e.actor_id===r.id||e.target_id===r.id)&&e.summary)
  if(last)box.append(pickRow(limit(last.summary,58),lines(stamp(last.at),last.zone_id&&where(last.zone_id)),icon('play',18),()=>replay(last,true)))
  const nearby=list(l.here.pools).filter(o=>o.type==='resource'&&o.stock!==0)
  const actions=[
    ['move','赶路','tools0','入室 · 星门 · 秘境'],
    ['train','修行','tools2',l.me.cult?'收功 · 冲关':'打坐 · 八艺 · 功法'],
    ['take','采集','things3',nearby.length?nearby.length+' 处可采':'拾取 · 提库'],
    ['make','造物','tools1','炼丹 · 炼器 · 制符'],
    ['use','用物','things0','布阵 · 服丹 · 寄魂'],
    ['battle','斗法','beasts6','护卫 · 猎妖 · 战报'],
    ['market','坊市','tools4','商号 · 契约 · 面交'],
    ['estate','营建','tools3','地册 · 产业 · 宗门'],
    ['give','交付','tools8','赠予 · 入库 · 落物'],
    ['look','探查','tools5','察看 · 借用媒介'],
    ['team','协同','tools7','多角色 · 一轮指挥'],
    ['say','传音','tools6','私信 · 物证 · 群发']
  ]
  box.append(caption('随心而动',r.observer?'观景只读':'点选对象，核对后行动'),
    grid(actions.map(([route,name,art,desc])=>bigLink(name,art,desc,()=>{
      if(availablePath(route))openForm(route,route==='train'&&l.me.cult?{action:'stop'}:{})
      else push({kind:route})
    }))))
  const deals=proposals(r,'accept')
  if(deals.length)box.append(caption('待签收',deals.length+' 项'),pages(deals,t=>pickRow(display(t),t.detail,art(r,t),()=>directTarget(t)),4))
  workInProgress(c)
  status(c)
  box.append(caption('常用事务'),wrap(quiet('完整观测',()=>c.lookup(''),'eye'),...[
    ['trade','面交'],['contract','立契'],['join','组织事务'],['build','营造'],['fight','选招']
  ].map(([path,label])=>action(label,()=>openForm(path)))))
  if(!r.observer&&pendingLists(l).length)box.append(quiet('补看未展开的清单',c.expand,'refresh'))
  foot.append(quiet('见闻回执',()=>push({kind:'report'}),'clock'))
  if(!r.observer)foot.append(quiet('推演',()=>push({kind:'plan',plan:'train',v:{}}),'eye'))
  foot.append(primary(r.observer?'接入本人角色':'切换角色',account,'folk'))
}
function targetPage(c){
  const {r,box,page:p,foot}=c,o=p.target
  const label=o.template?contractOption(r,o).name:display(o)
  if(o.id&&label)rememberLabel(r,o.id,label)
  box.append(heading(r,o,r.look.zone.name||'眼前风物'))
  const item=byId(r.look.bag,o.id)
  const extra=item&&(c.peek(o.id)||r.look.bag_details?.[o.id])
  if(item&&!isDeed(item)){
    const grade=authenticity(item,extra)
    box.append(line(badge(grade,grade==='真品'?'ok':'warn'),mini(lines(item.eq&&'佩戴中',item.bound&&'绑定',
      extra?.quality&&tr(extra.quality),extra?.val!=null&&'灵值 '+fmt(extra.val)))))
    if(['未鉴','真伪未显'].includes(grade))box.append(mini('名称和图样只表示外观。可先鉴识，再考虑服用、投料或交付。'))
  }
  const choices=choicesFor(r,extra?{...item,...o,...extra,id:o.id}:o)
  if(o.kind==='shop')box.append(primary('查看商号货架',()=>push({kind:'shop',target:o}),'market'))
  if(o.type==='beast'||o.beast)box.append(wrap(quiet('风险推演',()=>push({kind:'plan',plan:'fight',v:{target:o.id}}),'eye'),
    quiet('妖兽谱',()=>emit('bestiary',{zoneId:o.zone_id||r.look.zone.id}))))
  if(o.plot_id||o.typeKey==='land'||isDeed(o))box.append(quiet('地块分布',()=>push({kind:'estate',site:o.deed?.plot_id||o.plot_id||o.id}),'pin'))
  if(o.id===r.id)box.append(quiet('伤势与调养',()=>push({kind:'health'}),'eye'))
  if(item&&!item.eq&&!isDeed(item))box.append(quiet('核对装备',()=>c.form('use',{mode:'equip',item_id:item.id})))
  if(item&&!isDeed(item)&&list(r.look.here.people).some(q=>q.kind==='shop'))
    box.append(quiet('商号询价',()=>c.form('trade',{action:'npc_sell',item_id:item.id}),'market'))
  if(choices.length)box.append(grid(choices.map(({name,path,body,art})=>action(name,()=>openForm(path,body),'',art))))
  if(o.template)box.append(quiet('核算契约',()=>push({kind:'plan',plan:'market',v:{target:o.id}}),'eye'))
  if(o.type==='resource')box.append(detail(r,harvest(r,{target_id:o.id,qty:1}),'采集预算',true))
  box.append(detail(r,c.peek(o.id)||o,'眼前详情'))
  if(!r.observer)foot.append(quiet('详查',()=>c.lookup(o.id),'eye'))
  else foot.append(primary('接入本人角色',c.roles))
  foot.append(quiet('收起',close))
}
function lookup(c){
  const {r,box,page:p,foot}=c
  const page=p.n||1,id=p.id||''
  const choose=(target,n=1)=>{p.id=target;p.n=n;p.scroll=0}
  box.append(pickerField(c,{key:'target',kind:'lookup',label:'观测对象',path:'look'}, {target:id},target=>{
    choose(target)
    if(c.alive())c.reload(false)
  }))
  const tools=wrap()
  if(id){
    tools.append(quiet('完整观测',()=>{choose('');c.reload(false)},'eye'),quiet('复制编号',async()=>{
      try{await navigator.clipboard.writeText(String(id));toast('已复制编号')}
      catch{c.error('浏览器未允许复制，可选中编号手动复制。')}
    },'copy'))
    box.append(mini('编号　'+id))
  }
  if(!r.observer)tools.append(quiet('重新读取',()=>c.reload(),'refresh'))
  const out=stack(),nav=line()
  box.append(tools,nav,out)
  const turn=n=>{choose(id,n);c.reload(false)}
  const render=d=>{
    if(!c.alive())return
    if(!d){out.replaceChildren(mini('暂未取得详情。'));return}
    out.replaceChildren()
    if(Array.isArray(d.allow_list))out.append(hint('本处通行 '+(d.allow_count??d.allow_list.length)+' / '+(d.allow_limit??'未显')+
      '　'+(d.allow_list.map(o=>text(o)).join('、')||'无人')))
    if(d.allow_granted)out.append(hint('你有此处私门的通行权，但不能动用私库。'))
    if(d.soul&&d.vessel_id)out.append(hint(lines(d.carrier_id&&'持器者 '+identityFor(r,d.carrier_id),'承魂器 '+identityFor(r,d.vessel_id),
      d.free_slots!=null&&'提案时空位 '+d.free_slots+' / '+(d.soul_capacity??'未显'),text(d.infusion_note,''),d.stale&&'该提案已过时'),d.stale?'warn':''))
    out.append(detail(r,d))
    const {count,more}=lookupPages(d,id,page)
    if(!r.observer&&(more||page>1)){
      const prev=quiet('上一页',()=>turn(page-1)),next=quiet('下一页',()=>turn(page+1))
      prev.disabled=page<=1;next.disabled=!more
      nav.append(prev,mini('第 '+page+(count>1?' / '+count:'')+' 页'),next)
    }
  }
  if(r.observer)render(id?c.peek(id):r.look)
  else{
    out.append(mini('正翻阅记录…'))
    c.read('look',{...(id?{target:id}:{}),all:1,page}).then(render).catch(e=>{
      if(!c.alive())return
      out.replaceChildren(hint(shortError(e),'warn'))
      if(page>1)nav.append(quiet('上一页',()=>turn(page-1)))
    })
  }
  foot.append(quiet('返回',back))
  if(id&&!r.observer)foot.append(primary('进一步探查',()=>c.form('look',{target:id}),'eye'))
}
const identityFor=(r,id)=>describe(String(id),namesFor(r))

function history(c){
  const {r,box,foot}=c
  const logs=r.logs
  const own=list(S.events).filter(e=>involves(e,r.id))
  const forming=custody(r.look.forming)
  if(forming.length)box.append(caption('在制与留养'),...forming.map(o=>info(o.title,o.ready?'可取回':o.due||'待定形')))
  if(r.look.last_harvest)box.append(detail(r,r.look.last_harvest,'上次采集'))
  if(logs.length)box.append(caption('这次接入',logs.length+' 份回执'),pages(logs,o=>{
    const key=String(o.title||'')
    const message=o.message?.startsWith(key)?o.message.slice(key.length).replace(/^[ ·，。]+/,''):o.message
    return fold(lines(o.at,key,limit(message,32)),()=>report(r,o))
  },7,'行动回执'))
  if(r.reports?.length||r.look.combat||r.look.last_round||latestReceipt(r))box.append(battleHistory(r))
  if(own.length){
    box.append(caption('亲历见闻',own.length+' 条'),pages(own,e=>{
      const kind=eventKind(e),summary=text(e.summary,kinds[kind]||e.kind)
      return stack(pickRow(limit(summary,66),lines(stamp(e.at),e.zone_id&&where(e.zone_id)),icon('play',18),()=>replay(e,true)),
        fieldLines(e).map(s=>mini(s)),detail(r,e,'完整见闻'))
    },6,'亲历见闻'))
  }
  if(!own.length&&!logs.length)box.append(hint('暂未收到这个角色的行动记录。'))
  foot.append(quiet('返回',back),primary('江湖剧场',()=>{close();emit('panel',{key:'events'})},'play'))
}

function review(c){
  const {page:p,box,r,foot,signal}=c,cmd=p.cmd,{path,body:b}=cmd
  if(r.observer)throw Error('观景视角不能执行。')
  const selectors=namesFor(r,c.allies),spec=fields(path,b),clean=withoutSecrets(b)
  const rows=[],order=[]
  for(const [k,value] of Object.entries(clean)){
    if(['mode','action','kind','channel'].includes(k)||value==null||value===''||
      k==='mats'&&!Object.keys(value).length||Array.isArray(value)&&!value.length&&k!=='perms')continue
    const label=spec.find(f=>f.key===k)?.label||labels[k]||k
    const title=k==='name'&&b.kind==='manage'?describe(value,selectors):
      k==='dest'&&value==='out'&&vessel(r.look)?'自行离器':fieldText(k,value,selectors)
    rows.push(info(label,title))
    // Preserve the submitted quantities and the original selection labels even
    // after a stack is used up. Never copy letters or player notes into a log.
    if(['mats','fire_mode','qty','target_key','dest','target','focus','item_key','my_items','want_items',
      'stones','my_stones','want_stones','amount','shape','template','pages','route','base','catalyst',
      'crop','delivery_zone','fill_qty','slot','entry_policy','difficulty','element'].includes(k)||
      /_id$/.test(k)&&k!=='evidence_id')order.push([label,title])
  }
  box.append(h('div','xp-target',art(r,r.look.me,'person','xp-icon xp-big'),
    h('div','xp-opttext',mini(lines(roleLabel(r),person(r))),h('strong','',cmd.title),mini(lines(r.look.me.realm,r.look.zone.name)))))
  if(cmd.roundKey&&r.look.combat)box.append(line(badge('第 '+r.look.combat.round+' 轮'),combatClock(c,r.look.combat)))
  if(rows.length)box.append(stack(rows))
  if(path==='fight'&&b.with_item_id?.startsWith('@'))box.append(conduitCard(r,b.with_item_id))
  if(cmd.estimate)box.append(bill(r,b))
  if(path==='move'&&b.dest==='out'&&vessel(r.look))box.append(detail(r,vessel(r.look),'离器前核对持有者与载体',true))
  if(path==='take'){
    const estimate=harvest(r,b)
    if(Object.keys(estimate).length)box.append(detail(r,estimate,'采集预算',true))
  }
  if(r.demo)box.append(hint('仅在本页演练，结果不会带入正式角色。'))
  const proof=stack(mini('正在核对…'))
  box.append(proof)
  function submit(result){
    if(!c.alive())return
    proof.replaceChildren()
    if(result.proof)proof.append(detail(r,result.proof,'实时报价与核对',true))
    if(result.preview)proof.append(path==='move'?journey(r,result.preview):detail(r,result.preview,'突破预演',true))
    if(result.preview?.rest&&path==='move'){
      const dest=result.preview.rest
      proof.append(quiet('查看中途落脚点 · '+getZone(r,dest),()=>openForm('move',{dest}),'pin'))
    }
    if(result.block)proof.append(hint(result.block,'warn'))
    if(result.risk)proof.append(hint(result.risk,'warn'))
    const label=r.demo?'确认演练':'确认执行'
    const sendIt=async()=>{
      if(!c.alive()||p.sending||run.disabled||result.block||result.risk&&!ack.querySelector('input').checked)return
      p.sending=true;run.disabled=true;run.textContent='等候回音…'
      const sendBody={...b}
      if(result.expectedUnit!=null)sendBody.expected_unit=result.expectedUnit
      try{
        checkCurrent(r,cmd)
        if(path==='move'&&b.dest==='out'&&!r.demo){
          // "out" is overloaded by the game. The same command can abandon a
          // vessel instead of leaving a room if the wearer changed on the way.
          checkExit(r,await c.read('look',{all:1,page:1}))
          checkCurrent(r,cmd)
        }
        const data=await c.send(path,sendBody,r,cmd.takeChoice)
        if(c.alive()){
          const entry=outcome(r,path,data)
          if(result.expectedUnit!=null)order.push(['核对单价',fmt(result.expectedUnit)+' 石'])
          entry.order=order
          c.result(entry)
        }
      }catch(e){
        if(c.alive())c.result({title:cmd.title,ok:false,uncertain:!!e?.uncertain,message:lines(shortError(e),e?.uncertain&&'请先刷新核查，不要重复下令。')})
      }
    }
    const run=result.risk?danger(label,sendIt,'check'):primary(label,sendIt,'check')
    run.disabled=!!result.block||!!result.risk
    const ack=check('已核对角色、目标和后果',false,yes=>{run.disabled=!yes||!!result.block||p.sending})
    if(result.risk&&!result.block)proof.append(ack)
    foot.replaceChildren(quiet('返回调整',back),run)
  }
  foot.append(quiet('返回调整',back))
  verify(r,cmd,c).then(submit).catch(e=>{
    if(!c.alive())return
    proof.replaceChildren(hint(shortError(e),'warn'),quiet('重新核对',()=>c.reload(),'refresh'))
  })
}
function result(c){
  const {r,box,foot,page:p}=c
  const entry=p.entry
  if(p.compact){
    const chip=pickRow(lines(entry.title,entry.pending&&(entry.waitLabel||'待结算')),entry.message||'收到回音',receiptArt(r,entry),
      ()=>{p.compact=false;c.reload(false)},icon('expand',17))
    chip.classList.add('xp-receipt-card')
    chip.setAttribute('aria-label','展开行动回执')
    chip.title='展开行动回执'
    chip.setAttribute('aria-expanded','false')
    box.append(chip)
    chip.focus({preventScroll:true})
  }else{
    box.append(report(r,entry,p.cmd?.body))
    const rewatch=replayRound(r,deskRound(entry.data,entry.pending,entry.path,p.cmd?.body||{mode:entry.mode}),'重演本轮',entry.data)
    if(rewatch)box.append(rewatch)
    if(!entry.ok)box.append(quiet('刷新现况',c.refresh,'refresh'))
    else box.append(quiet('折起回执',()=>{p.compact=true;c.reload(false)},'hide'))
  }
  const again=entry.ok&&!entry.pending&&repeatLabel(r,p.cmd)
  foot.append(quiet('收起',close))
  if(again)foot.append(action(again,()=>{
    try{c.review(repeatCommand(live(true),p.cmd))}
      catch(e){c.error(shortError(e))}
  }))
  foot.append(r.look.combat?primary('查看战况',()=>open({tab:'battle'}),'sword'):primary('继续行动',()=>open(),'forward'))
}

function details(c){
  c.box.append(detail(c.r,c.page.data))
  c.foot.append(primary('返回',back,'back'))
}
const renderers={home,form,picker,plan:planner,review,result,lookup,battle,estate,market,shop,team,recipes,details,report:history,target:targetPage,health:c=>status(c,true),search}
on('play',open)
for(const event of ['closeAll','panel','openChat','mail','gallery','wardrobe','roles','backdrop'])on(event,close)
on('map',show=>{if(show)close()})
on('clean',()=>{if(S.clean)close()})
on('reset',()=>{
  close()
  // An actor switch resets the scene. Keep this tab’s battle/action receipts
  // scoped by actor, realm epoch and demo mode until disconnect or explicit lock.
  const connected=new Set(pilotRoles().map(roleKey))
  for(const key of records.keys())if(!connected.has(key))records.delete(key)
})
on('pilotLock',()=>{close();records.clear()})
on('pilot',()=>{
  const roles=new Set(pilotRoles().map(roleKey))
  for(const [key,r] of records)if(!r.observer&&!roles.has(key))records.delete(key)
  if(current&&current.key!==live().key)close()
})
on('me',()=>{
  const r=live(true)
  if(!current)return
  if(r.key!==current.key){close();return}
  const p=current.history.at(-1)
  if(!p||p.sending)return
  const changed=p.kind==='result'&&p.round!==roundKey(r.look.combat)
  if(changed)p.round=roundKey(r.look.combat)
  if(p.kind==='battle'||p.kind==='home'||p.kind==='health'||changed){
    p.scroll=desk.querySelector('.xp-body')?.scrollTop||0
    draw()
  }
})
on('receipt',({id,path,body={},data,origin})=>{
  const raw=pilotRoles().find(o=>o.id===id)
  if(!raw||!data||body.preview||!availablePath(path))return
  record(records.get(roleKey(raw))||track(raw),path,body,data,origin)
})
document.addEventListener('keydown',e=>{
  if(!current||e.repeat||e.isComposing)return
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest?.('input,textarea,select,[contenteditable]')){
    if(current.history.at(-1).sending||current.history.at(-1).running)return
    e.preventDefault();e.stopImmediatePropagation()
    if(current.history.at(-1).kind!=='search')push({kind:'search'})
    desk.querySelector('input[type=search]')?.focus()
  }else if(e.key==='Escape'){
    e.preventDefault();e.stopImmediatePropagation();back()
  }
},true)
