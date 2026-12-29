import {S,h,on,emit,btn,limit,icon,where} from './core.js'
import {eventRound} from './eventLedger.js'
import {attackMiss,oldSites,clock,groupBattles,mergeRounds,missedHit,moveName,nameFor,pct,playback,readCombat,rewards,shortReport,slots,strikeLines,verdict} from './battleReport.js'

const itemName=x=>x?.display_name_ugc?.text||x?.display_name||x?.name
function names(){
  const known=new Map(S.names)
  for(const list of [S.d.here?.pools,S.d.here?.people,S.d.combat?.members,S.d.bag,S.d.manuals,S.self?.manuals,S.world.manuals]){
    if(Array.isArray(list))for(const x of list)if(x?.id&&itemName(x))known.set(x.id,itemName(x))
  }
  return id=>known.get(id)||itemName(S.detail.get(id))||''
}
const visited=new Map()
const site=z=>z&&where(z)!==z?where(z):visited.get(z)||oldSites.get(z)||''
const location=row=>row.site||site(row.zone)||'地点未录'
const timeAt=row=>clock(row.at).split(' ').at(-1)
// A guard can be the first participant and can even have us as a target.
// Only infer a rival from a hostile exchange or a personal defeat credit.
const aimed=new Set(['attack','strike','kill','seize','siphon','hunt','rob','chase','pounce','spar','tame'])
const covered=(a,h,self)=>Number.isFinite(h.intercepted?.[self])&&h.intercepted[self]>0&&!missedHit(h,a)
function rivals(row,self){
  const ids=new Set()
  const add=k=>{if(k&&k!==self&&k!=='system')ids.add(k)}
  for(const a of row.actions){
    if(a.id===self)add(a.defeated_by)
    if(a.defeated_by===self)add(a.id)
    if(a.timeout||['guard','defend','use','move','escape'].includes(a.mode))continue
    const attack=aimed.has(a.mode)
    const targets=(a.hits||[]).filter(h=>attack||h.blocked!=null||h.impact>0||missedHit(h,a)).map(h=>h.target)
    if(attack&&a.targets)targets.push(...a.targets)
    if(a.id===self)targets.forEach(add)
    else if(targets.includes(self)||a.hits?.some(h=>covered(a,h,self)))add(a.id)
  }
  return ids
}
function opponent(group){
  const all=new Map()
  for(const row of group.rounds)for(const id of rivals(row,S.me.id)){
    const name=nameFor(row,id,S.me.id)
    if(!all.has(id)||name!=='对手'&&name!=='妖兽')all.set(id,name)
  }
  if(all.size>1)return all.size+' 位对手'
  const [name]=all.values()
  return name&&name!=='对手'?limit(name,18):''
}
function listLabel(group){
  const row=group.last
  return [timeAt(row)+' '+verdict(row,S.me.id).title,opponent(group),location(row),row.at&&clock(row.at).slice(0,5)].filter(Boolean).join(' · ')
}
export function ticketLines(row,self){
  // The participant's aggregate state can carry an earlier move's hits.
  // A two-line caption must use the actual strike it names.
  const own=row.actions.findLast(a=>a.id===self&&a.mode)||row.actions.findLast(a=>a.id===self)
  const who=(k,fallback)=>nameFor(row,k,self,()=>'',fallback)
  const opponents=rivals(row,self)
  const opposing=row.actions.find(a=>opponents.has(a.id)&&a.hits?.some(h=>h.target===self||covered(a,h,self)))||
    row.actions.find(a=>opponents.has(a.id))
  return [own,opposing].filter(Boolean).map(a=>{
    const hit=a.hits?.find(h=>covered(a,h,self))||a.hits?.find(x=>x.target===self)||a.hits?.[0]
    const miss=attackMiss(hit,a,who)
    let result=slots(a)
    if(a.escape!=null)result=a.escape?'脱身':'受阻'
    else if(hit&&covered(a,hit,self)){
      const recipient=hit.target?limit(who(hit.target,'同伴'),5)+'，':''
      result=recipient+'我代挡 '+pct(hit.intercepted[self])
    }else if(miss)result=miss
    else if(hit)result=[(hit.pursuit?'追击':'')+(hit.blocked?'被格挡':hit.blocked===false?'破防':'交击'),
      hit.impact?'冲击 '+pct(hit.impact):''].filter(Boolean).join(' ')
    else if(a.mode==='guard'&&!a.timeout&&a.targets?.length)result=limit(who(a.targets[0],'同伴'),6)
    return [limit(who(a.id),6),moveName(a),result].filter(Boolean).join('  ')
  })
}

// The roster can be outside last_round. A final snapshot sometimes arrives
// just after combat closes. Only borrow a previous roster for the same ID.
export function battleSnapshot(d,self,previous){
  const r=eventRound(d)
  if(!r)return
  const fight=r.combat_id||r.id,active=d.combat||d.me?.combat
  const prior=previous?.me?.id===self&&(previous.combat||previous.me?.combat)
  let group=active&&(!fight||!active.id||active.id===fight)?active:undefined
  if(!group?.members?.length&&fight&&prior?.id===fight&&
      (!d.world_epoch||!previous.world_epoch||d.world_epoch===previous.world_epoch))group=prior
  const combat=group?.members?.length?{id:group.id,members:group.members}:undefined
  return {id:'report/'+(fight||r.at||'')+'/'+r.round,kind:'battle_round',source:'observation',
    actor_id:self,zone_id:r.zone_id||group?.zone_id||d.zone?.id,
    result:{round_report:r,combat_id:fight||active?.id,combat}}
}
// A repeat from /look can resolve more names, sort them, or correct a
// timestamp. Only flag a new exchange, a changed move or a result.
const noticeKey=row=>JSON.stringify([row.round,row.finished,row.actions,row.facts,row.manyParticipants])
function readSaved(key){
  if(!key)return []
  try{
    const rows=JSON.parse(localStorage.getItem(key))
    if(Array.isArray(rows))return rows.slice(0,240).filter(x=>x?.facts&&Array.isArray(x.actions)&&Array.isArray(x.names))
  }catch{}
  return []
}

export function attachBattles(dock){
  const ticket=btn('clash-ticket','我的战报 · W',()=>open())
  ticket.id='clash-ticket';ticket.hidden=true
  ticket.setAttribute('aria-controls','battle-book')
  ticket.setAttribute('aria-expanded','false')
  ticket.setAttribute('aria-live','polite')
  const book=h('aside','clash-book')
  book.id='battle-book';book.hidden=true
  book.setAttribute('aria-label','我的战报')
  const dismiss=btn('icon-btn','收起战报',close,icon('close',19))
  const heading=h('span','clash-count')
  const history=h('select','clash-select')
  history.setAttribute('aria-label','选择一场交锋')
  const older=btn('','上一战',()=>go(1),'上一战')
  const newer=btn('','下一战',()=>go(-1),'下一战')
  const picker=h('div','clash-picker',older,history,newer)
  const notice=btn('clash-new','查看最新战报',()=>{
    const latest=groups[0]
    const jump=latest?.key===selected&&!verdict(latest.last,S.me.id).end
    select(latest)
    if(jump)contents.querySelector('.clash-round:last-child')?.scrollIntoView({block:'start'})
  },'有新战报')
  const contents=h('div','clash-content scroll')
  contents.tabIndex=0
  contents.setAttribute('role','region')
  contents.setAttribute('aria-label','逐轮战报正文')
  const footer=h('small','clash-foot')
  book.append(h('header','',icon('sword',20),h('strong','','我的战报'),heading,notice,dismiss),picker,contents,footer)
  book.addEventListener('keydown',e=>{
    if(e.key.startsWith('Arrow')||e.key===' ')e.stopPropagation()
    if(e.target===history&&e.key.toLowerCase()==='w'&&!e.isComposing&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();e.stopPropagation();close()
    }
  })
  dock.append(ticket)
  document.body.append(book)
  let key='',scope='',saved=true,rows=[],groups=[],selected='',ticketSignature='',unread=false,shown=null,bookmark,priorScene
  function close(){
    if(book.hidden)return
    book.hidden=true
    ticket.setAttribute('aria-expanded','false')
    contents.replaceChildren();selected='';shown=null
    document.body.classList.remove('clash-reading')
  }
  function reset(){
    close()
    ticket.hidden=true;ticketSignature='';ticket.replaceChildren()
    visited.clear();key=scope='';rows=[];groups=[];saved=true;unread=false;priorScene=undefined
    history.replaceChildren();heading.textContent='';bookmark=null
  }
  function current(){
    if(!S.me?.id||S.guest||(!S.epoch&&!S.demo))return false
    const next=JSON.stringify([String(S.epoch),S.me.id,!!S.demo])
    if(scope!==next){
      reset()
      scope=next
      key=S.demo?'':'xingshu.battle.v1.'+next
      rows=readSaved(key);groups=groupBattles(rows)
      drawTicket()
    }
    return true
  }
  function ingest(events,live=false){
    if(!current())return
    const candidates=events.filter(e=>e&&(/^(?:combat|battle|round_report|fight|spar|duel|beast_ambush|hunt)(?:$|_)/.test(e.kind)||eventRound(e.ref)||eventRound(e.result)))
    if(!candidates.length)return
    const lookup=names()
    const parsed=candidates.map(e=>readCombat(e,S.me.id,lookup,site)).filter(x=>x&&(!x.drill||S.demo))
    if(!parsed.length)return
    const next=mergeRounds(rows,parsed)
    if(JSON.stringify(next)===JSON.stringify(rows))return
    const oldFirst=groups[0]
    rows=next
    if(key){
      const other=readSaved(key)
      if(other.length)rows=mergeRounds(other,rows)
      try{localStorage.setItem(key,JSON.stringify(rows));saved=true}
      catch{saved=false}
    }
    groups=groupBattles(rows)
    const latest=groups[0]
    if(latest&&(live||!book.hidden||S.reviewing||document.hidden||oldFirst&&latest.last.at>oldFirst.last.at)&&
      (latest.key!==oldFirst?.key||noticeKey(latest.last)!==noticeKey(oldFirst.last)))unread=true
    if(!book.hidden){
      const group=groups.find(x=>x.key===selected)
      if(!group)select(groups[0])
      else{
        updatePicker()
        if(JSON.stringify(group)!==shown)drawGroup(group,readingPoint())
      }
    }
    drawTicket()
  }
  function drawTicket(){
    const row=groups[0]?.last
    if(!row){ticket.hidden=true;return}
    const {title,own,tone}=verdict(row,S.me.id)
    const info=[timeAt(row).slice(0,5),row.round?'第 '+row.round+' 轮':'',own?.ward!=null?'护体 '+pct(own.ward):''].filter(Boolean).join(' · ')
    const brief=unread?ticketLines(row,S.me.id):[]
    const sig=JSON.stringify([title,info,row.site,row.at,unread,tone,S.demo,brief])
    if(sig===ticketSignature)return
    ticketSignature=sig
    ticket.hidden=false
    ticket.dataset.tone=tone
    ticket.classList.toggle('has-news',unread)
    const label=(S.demo?'演练':'')+'战报'
    ticket.replaceChildren(h('span','clash-insignia',icon('sword',18)),
      h('span','clash-ticket-text',h('b','',h('span','',label),title),h('small','',info)),h('kbd','','W'))
    if(brief.length)ticket.append(h('span','clash-steps',brief.map(t=>h('span','',t))))
    ticket.title=label+' · '+location(row)+' · '+shortReport(row,S.me.id)+' · 点开查看每轮招式'
    ticket.setAttribute('aria-label',ticket.title)
  }
  function updatePicker(){
    const idx=groups.findIndex(x=>x.key===selected)
    history.replaceChildren(...groups.map((x,i)=>{
      const o=h('option','',listLabel(x));o.value=String(i);return o
    }))
    history.selectedIndex=idx
    older.disabled=idx===groups.length-1
    newer.disabled=idx<=0
    picker.hidden=groups.length<2
    notice.hidden=!unread||!groups.length
    heading.hidden=!notice.hidden
    if(!notice.hidden)notice.textContent=idx>0?'有新战报':verdict(groups[0].last,S.me.id).end?'查看战果':'最新一轮'
    heading.textContent=S.demo?'离线演练':groups.length?'近 '+groups.length+' 场':''
    footer.textContent=S.demo?'演练战报不会混入真实记录。':saved?'本机留存最近 240 轮 · 按角色与世界分开':'浏览器存储已满或不可用 · 本次仅在当前页面保留'
  }
  function go(delta){select(groups[history.selectedIndex+delta])}
  history.onchange=()=>select(groups[history.selectedIndex])
  function select(group,point){
    if(!group)return
    selected=group.key
    if(group===groups[0])unread=false
    updatePicker()
    drawGroup(group,point)
    drawTicket()
  }
  function open(){
    if(!current())return
    if(!book.hidden){close();return}
    emit('closeAll')
    book.hidden=false
    ticket.setAttribute('aria-expanded','true')
    document.body.classList.add('clash-reading')
    const back=!unread&&bookmark&&groups.find(x=>x.key===bookmark.key)
    if(groups.length)select(back||groups[0],back?bookmark.point:null)
    else{
      updatePicker()
      contents.replaceChildren(h('div','clash-quiet',icon('sword',28),h('p','','尚未收到交锋回报'),h('small','','有回合结算后，招式、护体和战果会留在这里。')))
    }
    bookmark=null
    contents.focus({preventScroll:true})
  }
  function review(rounds){
    const list=rounds.filter(r=>r.actions.length).map(r=>playback(r,S.me.id))
    if(!list.length)return
    emit('roundReview',list)
    if(S.reviewing){
      bookmark={key:selected,point:readingPoint()}
      close()
    }
  }
  // A late reward can add several lines above the round being read.
  function readingPoint(){
    const scroll=contents.scrollTop
    if(!scroll)return
    const top=contents.getBoundingClientRect().top
    const anchor=[...contents.querySelectorAll('.clash-round')].find(n=>n.getBoundingClientRect().bottom>top)
    return anchor?{scroll,step:anchor.dataset.step,offset:anchor.getBoundingClientRect().top-top}:{scroll}
  }
  function drawGroup(group,point){
    const self=S.me.id,latest=group.last
    const {title,own,tone,end}=verdict(latest,self)
    const report=h('article','clash-core')
    report.dataset.tone=tone
    const lookup=names()
    const who=(k,fallback)=>nameFor(latest,k,self,lookup,fallback)
    const place=location(group.rounds[0])
    const canPlay=group.rounds.some(x=>x.actions.length)
    const recorded=group.rounds.filter(x=>x.round).length
    const short=!recorded?'单次回执':latest.round>recorded?'仅收到 '+recorded+' 轮':end?'共 '+recorded+' 轮':'已记录 '+recorded+' 轮'
    const info=[clock(latest.at||group.rounds[0].at),short].join('　·　')
    const arrival=own?.escape&&own.zone_id?who(own.zone_id,'新地域'):''
    const target=arrival?'抵达 '+arrival:opponent(group)
    report.append(h('div','clash-top',h('small','',place+(target?'　/　'+target:'')),h('strong','',title),
      h('span','',info),canPlay&&btn('clash-slow','慢看整场',()=>review(group.rounds),icon('play',14),'慢看整场')))
    const facts=[]
    if(own?.ward!=null)facts.push(['我的护体',pct(own.ward)])
    if(own?.dice?.length)facts.push(['末轮成功槽',slots(own)])
    if(own?.injury!=null)facts.push(['末轮伤势',String(own.injury)])
    if(facts.length)report.append(h('div','clash-vitals',facts.map(([key,value])=>h('div','',h('small','',key),h('b','',value)))))
    const goods=rewards(latest.facts)
    const line=h('div','clash-prizes')
    if(goods.length)line.append(h('small','','结算'),...goods.map(x=>h('span','',x)))
    const hunting=latest.mode==='hunt'
    if(!end)line.append(h('small','','仅收到本轮战报，整场结果待确认。'))
    else if(title==='交锋结束')line.append(h('small','',
      latest.facts.winner||latest.facts.loser?'已结束，未能核对胜负双方。':'已结束，回执未注明胜负。'))
    if(end&&hunting&&latest.facts.drops==null&&latest.facts.loot_stones==null&&latest.facts.ground_stones==null)
      line.append(h('small','','未收到战利品明细。'))
    if(line.childNodes.length)report.append(line)
    report.append(h('h3','','逐轮交锋'))
    for(const row of group.rounds)report.append(roundView(row,self,lookup,review))
    contents.replaceChildren(report)
    const anchor=point?.step&&[...report.querySelectorAll('.clash-round')].find(n=>n.dataset.step===point.step)
    contents.scrollTop=anchor?contents.scrollTop+anchor.getBoundingClientRect().top-contents.getBoundingClientRect().top-point.offset:point?.scroll||0
    shown=JSON.stringify(group)
  }
  on('battleBook',open)
  on('battleClose',close)
  on('battleData',({events,live})=>ingest(events,live))
  function snapshot(live=false,previous){
    if(!current())return
    if(S.d.zone?.id&&S.d.zone?.name)visited.set(S.d.zone.id,S.d.zone.name)
    const e=battleSnapshot(S.d,S.me.id,previous===priorScene?previous:undefined)
    priorScene=S.d
    if(e)ingest([e],live)
  }
  on('ready',()=>{ingest(S.events);snapshot()})
  on('me',({previous}={})=>snapshot(!!previous?.me?.id&&previous.me.id===S.me?.id,previous))
  on('reset',reset)
  for(const type of ['closeAll','gallery','roles','panel','map','openChat','clean','play','changeView'])on(type,close)
  if(S.initial){ingest(S.events);snapshot()}
}

function roundView(row,self,lookup,review){
  const who=(k,f)=>nameFor(row,k,self,lookup,f===undefined?'参战者':f==='功法'&&/[\u3400-\u9fff]/.test(k)?k:f)
  const {title,tone}=verdict(row,self)
  const part=h('section','clash-round')
  part.dataset.step=String(row.round??'receipt')
  part.dataset.tone=tone
  const titleText=row.round?'第 '+row.round+' 轮':'行动回执'
  const range=row.range==='far'?'远距':row.range==='near'?'近身':''
  part.append(h('div','clash-index',h('strong','',titleText),h('small','',[timeAt(row),range].filter(Boolean).join(' · ')),
    title!==titleText.replace('轮','回合')&&h('span','',title),row.actions.length>0&&btn('','慢看'+titleText,()=>review([row]),'慢看')))
  for(const a of row.actions){
    const me=a.id===self
    const gear=[...(a.manuals||[]),a.weapon_id,a.item_id].filter(k=>k&&!Object.hasOwn(a.manual_gains||{},k))
      .map(k=>who(k,/[\u3400-\u9fff]/.test(k)?k:'')).filter(s=>s&&s!=='对手')
    const more=strikeLines(a,who)
    if(gear.length)more.push(gear.join(' · '))
    const line=h('div','clash-strike'+(me?' is-mine':''),
      h('div','clash-actor',h('strong','',limit(who(a.id),18)),h('b','',moveName(a)),a.ward!=null&&h('span','','护体 '+pct(a.ward))),
      more.map(s=>h('p','',s)))
    if(a.dice?.length){
      const marks=h('span','clash-dice',a.dice.map(v=>h('i',v?'hit':'')))
      marks.setAttribute('aria-hidden','true')
      line.append(h('small','clash-roll',marks,slots(a)))
    }
    part.append(line)
  }
  if(!row.actions.length)part.append(h('p','','回执没有逐招明细。'))
  return part
}
