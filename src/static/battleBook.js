import {S,h,on,emit,btn,limit,icon,where} from './core.js'
import {eventRound} from './eventLedger.js'
import {oldSites,clock,groupBattles,mergeRounds,moveName,nameFor,pct,playback,readCombat,rewards,shortReport,slots,strikeLines,verdict} from './battleReport.js'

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
const listLabel=row=>[clock(row.at).slice(0,11),location(row),verdict(row,S.me.id).title].join(' · ')
const zoneOf=d=>d.combat?.zone_id||d.zone?.id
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
  const notice=btn('clash-new','查看最新战报',()=>select(groups[0]),'有新战报，点此查看')
  const contents=h('div','clash-content scroll')
  const footer=h('small','clash-foot')
  book.append(h('header','',icon('sword',20),h('strong','','我的战报'),heading,dismiss),picker,notice,contents,footer)
  dock.append(ticket)
  document.body.append(book)
  let key='',scope='',saved=true,rows=[],groups=[],selected='',ticketSignature='',unread=false,shown=null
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
    visited.clear();key=scope='';rows=[];groups=[];saved=true;unread=false
    history.replaceChildren();heading.textContent=''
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
    const oldFirst=groups[0]?.key
    rows=next
    if(key){
      const other=readSaved(key)
      if(other.length)rows=mergeRounds(other,rows)
      try{localStorage.setItem(key,JSON.stringify(rows));saved=true}
      catch{saved=false}
    }
    groups=groupBattles(rows)
    if(live&&book.hidden&&parsed.some(r=>r.combat?r.combat===groups[0]?.last.combat:r.eventId===groups[0]?.last.eventId))unread=true
    if(!book.hidden){
      const group=groups.find(x=>x.key===selected)
      if(!group)select(groups[0])
      else{
        if(live&&groups[0].key!==oldFirst)unread=true
        updatePicker()
        if(JSON.stringify(group)!==shown)drawGroup(group,true)
      }
    }
    drawTicket()
  }
  function drawTicket(){
    const row=groups[0]?.last
    if(!row){ticket.hidden=true;return}
    const {title,own,tone}=verdict(row,S.me.id)
    const info=[timeAt(row).slice(0,5),row.round?'第 '+row.round+' 轮':'',own?.ward!=null?'护体 '+pct(own.ward):''].filter(Boolean).join(' · ')
    const brief=[]
    if(unread){
      const who=k=>nameFor(row,k,S.me.id)
      const opposing=row.actions.find(a=>a!==own&&a.hits?.some(h=>h.target===S.me.id))||row.actions.find(a=>a!==own)
      for(const a of [own,opposing].filter(Boolean)){
        const hit=a.hits?.find(x=>x.target===S.me.id)||a.hits?.[0]
        const result=a.escape!=null?(a.escape?'脱身':'受阻'):hit?[(hit.pursuit?'追击':'')+
          (hit.blocked?'被格挡':hit.blocked===false?'破防':'冲击'),pct(hit.impact)].filter(Boolean).join(' '):slots(a)
        brief.push([limit(who(a.id),6),moveName(a),result].filter(Boolean).join('  '))
      }
    }
    const sig=JSON.stringify([title,info,row.site,unread,tone,S.demo,brief])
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
      const o=h('option','',listLabel(x.last));o.value=String(i);return o
    }))
    history.selectedIndex=idx
    older.disabled=idx===groups.length-1
    newer.disabled=idx<=0
    picker.hidden=groups.length<2
    notice.hidden=!unread||idx<=0
    heading.textContent=S.demo?'离线演练':groups.length?'近 '+groups.length+' 场':''
    footer.textContent=S.demo?'演练战报不会混入真实记录。':saved?'本机留存最近 240 轮 · 按角色与世界分开':'浏览器存储已满或不可用 · 本次仅在当前页面保留'
  }
  function go(delta){select(groups[history.selectedIndex+delta])}
  history.onchange=()=>select(groups[history.selectedIndex])
  function select(group){
    if(!group)return
    selected=group.key
    if(group===groups[0])unread=false
    updatePicker()
    drawGroup(group)
    drawTicket()
  }
  function open(){
    if(!current())return
    if(!book.hidden){close();return}
    emit('closeAll')
    book.hidden=false
    ticket.setAttribute('aria-expanded','true')
    document.body.classList.add('clash-reading')
    if(groups.length)select(groups[0])
    else{
      updatePicker()
      contents.replaceChildren(h('div','clash-quiet',icon('sword',28),h('p','','尚未收到交锋回报'),h('small','','有回合结算后，招式、护体和战果会留在这里。')))
    }
  }
  function review(rounds){
    const list=rounds.filter(r=>r.actions.length).map(r=>playback(r,S.me.id))
    if(!list.length)return
    close();emit('roundReview',list)
  }
  function drawGroup(group,keep=false){
    const scroll=keep?contents.scrollTop:0
    const self=S.me.id,latest=group.last
    const {title,own,tone,end}=verdict(latest,self)
    const report=h('article','clash-core')
    report.dataset.tone=tone
    const lookup=names()
    const who=(k,fallback)=>nameFor(latest,k,self,lookup,fallback)
    const place=location(group.rounds[0])
    const first=group.rounds[0]
    const canPlay=group.rounds.some(x=>x.actions.length)
    const recorded=group.rounds.filter(x=>x.round).length
    const short=!recorded?'单次回执':latest.round>recorded?'仅收到 '+recorded+' 轮':end?'共 '+recorded+' 轮':'已记录 '+recorded+' 轮'
    const info=[clock(first.at),short].join('　·　')
    const arrival=own?.escape&&own.zone_id?who(own.zone_id,'新地域'):''
    const foe=latest.enemy||latest.actions.find(a=>a.id!==self)?.id
    const target=arrival?'抵达 '+arrival:foe?who(foe):''
    report.append(h('div','clash-top',h('small','',place+(target?'　/　'+target:'')),h('strong','',title),
      h('span','',info),canPlay&&btn('clash-slow','慢看整场',()=>review(group.rounds),icon('play',14),'慢看整场')))
    const facts=[]
    if(own?.ward!=null)facts.push(['我的护体',pct(own.ward)])
    if(own?.dice?.length)facts.push(['末轮成功',slots(own)])
    if(own?.injury!=null)facts.push(['末轮伤势',String(own.injury)])
    if(facts.length)report.append(h('div','clash-vitals',facts.map(([key,value])=>h('div','',h('small','',key),h('b','',value)))))
    const goods=rewards(latest.facts)
    const line=h('div','clash-prizes')
    if(goods.length)line.append(h('small','','结算'),...goods.map(x=>h('span','',x)))
    const hunting=latest.mode==='hunt'
    if(!end)line.append(h('small','','仅收到本轮战报，整场结果待确认。'))
    else if(title==='交锋结束')line.append(h('small','','已结束，回执未注明胜负。'))
    if(end&&hunting&&latest.facts.drops==null&&latest.facts.loot_stones==null)
      line.append(h('small','','未收到战利品明细。'))
    if(line.childNodes.length)report.append(line)
    report.append(h('h3','','逐轮交锋'))
    for(const row of group.rounds)report.append(roundView(row,self,lookup))
    contents.replaceChildren(report)
    contents.scrollTop=scroll
    shown=JSON.stringify(group)
  }
  on('battleBook',open)
  on('battleClose',close)
  on('battleData',({events,live})=>ingest(events,live))
  function snapshot(){
    if(!current())return
    if(S.d.zone?.id&&S.d.zone?.name)visited.set(S.d.zone.id,S.d.zone.name)
    const r=eventRound(S.d)
    if(r)ingest([{id:'report/'+(r.id||r.combat_id||r.at||'')+'/'+r.round,kind:'battle_round',source:'observation',
      actor_id:S.me.id,zone_id:r.zone_id||zoneOf(S.d),result:{round_report:r,combat_id:r.combat_id||r.id||S.d.combat?.id}}])
  }
  on('ready',()=>{ingest(S.events);snapshot()})
  on('me',snapshot)
  on('reset',reset)
  for(const type of ['closeAll','gallery','roles','panel','map','openChat','clean','play','changeView'])on(type,close)
  if(S.initial){ingest(S.events);snapshot()}
}

function roundView(row,self,lookup){
  const who=(k,f)=>nameFor(row,k,self,lookup,f)
  const {title,tone}=verdict(row,self)
  const part=h('section','clash-round')
  part.dataset.tone=tone
  const titleText=row.round?'第 '+row.round+' 轮':'行动回执'
  const range=row.range==='far'?'远距':row.range==='near'?'近身':''
  const review=()=>{emit('battleClose');emit('roundReview',[playback(row,self)])}
  part.append(h('div','clash-index',h('strong','',titleText),h('small','',[timeAt(row),range].filter(Boolean).join(' · ')),
    title!==titleText.replace('轮','回合')&&h('span','',title),row.actions.length>0&&btn('','慢看'+titleText,review,'慢看')))
  for(const a of row.actions){
    const me=a.id===self
    const gear=[...(a.manuals||[]),a.weapon_id,a.item_id].filter(Boolean).map(k=>who(k)).filter(s=>s&&s!=='对手')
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
