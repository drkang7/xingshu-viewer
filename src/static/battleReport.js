// Combat reports come from /look, receipts and private world_event frames.
// Never decide a winner from prose, a roll, an empty ward, or "out" alone.
import {eventRound} from './eventLedger.js'

const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[]
const text=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,96):''
const id=v=>Number.isSafeInteger(v)?String(v):text(v)
const num=v=>Number.isFinite(v)?v:undefined
const flag=v=>typeof v==='boolean'?v:undefined
const keyOf=a=>id(a?.id??a?.actor_id)
// Interior maps can disappear from /world before the player opens the
// battle book. Prefer what was actually seen, then known map labels.
export const oldSites=new Map(Object.entries({
  rift_altar:'碎星丹台',rift_garden:'古宗灵圃',rift_lake:'寒潭药谷',rift_slope:'枯骨荒坡',rift_rill:'苔石幽涧',
  rift_ruin:'残阵瓦砾',rift_road:'风蚀古道',rift_cave:'玄阴石窟',rift_eye:'太古灵眼',rift_cask:'赤砂丹窖'
}))

const names=new Map(Object.entries({hunt:'猎妖',defend:'守御',guard:'援护',move:'突围',escape:'突围',pounce:'扑击',timeout:'未及出招',tame:'驯妖',spar:'切磋',sacrifice:'燃寿',rob:'劫掠',attack:'进攻',strike:'进击',kill:'斩杀',siphon:'汲取',chase:'追击',seize:'夺舍',use:'用物'}))
export const moveName=a=>a?.timeout?'未及出招':names.get(a?.mode)||'交招'
export const pct=n=>Number.isFinite(n)?Math.round(n*1000)/10+'%':''
export const isMonster=a=>a?.beast===true||a?.mode==='pounce'
export const clock=n=>n?new Date(n+28800000).toISOString().slice(5,19).replace('T',' '):'时间未录'
export function judgeRound(report,self,details={}){
  const actions=list(report?.actions)
  const own=actions.find(a=>keyOf(a)===self)
  const mode=own?.mode||details.mode
  const rival=actions.find(a=>keyOf(a)!==self&&keyOf(a))
  const winner=keyOf(details.winner)||id(details.winner),loser=keyOf(details.loser)||id(details.loser)
  const stated=flag(details.won)??(self&&winner===self?true:self&&loser===self?false:undefined)
  const end=!!(report?.finished===true||details.finished===true||stated!=null||own?.body_dead===true||own?.escape===true)
  const defeated=id(own?.defeated_by)
  const down=actions.filter(a=>self&&id(a.defeated_by)===self&&keyOf(a)!==self&&a.escape!==true)
  const tied=!!(own&&defeated&&down.some(a=>keyOf(a)===defeated))
  let title='',tone='wait',won=stated
  if(own?.body_dead===true){title='肉身陨落';tone='loss';won=false}
  else if(own?.escape===true){title='突围成功';tone='away';won=undefined}
  else if(own?.routed&&stated!==true){title='被迫退离';tone='loss';won=false}
  else if(tied&&stated==null){title='双方退场';tone='even'}
  else{
    if(won==null&&end&&own&&defeated)won=false
    // Only a final one-on-one with explicit personal defeat credit is decisive.
    if(won==null&&end&&own&&actions.length===2&&rival&&down.includes(rival)&&
       own.out!==true&&own.escape!==false&&mode!=='tame'&&mode!=='seize')won=true
    if(won!=null){
      const titles={hunt:['猎妖获胜','猎妖失利'],spar:['切磋获胜','切磋落败'],tame:['驯妖成功','驯妖未成'],seize:['夺舍成功','夺舍未成']}
      const group=Object.hasOwn(titles,mode)?titles[mode]:['交锋胜利','交锋失利']
      title=group[won?0:1];tone=won?'win':'loss'
    }else if(own?.escape===false)title='突围受阻'
    else if(end&&rival?.escape===true&&actions.length===2){title='对手脱身';tone='even'}
    else if(end){title='交锋结束';tone='even'}
    else title=own?.timeout?'未及出招':(report?.round?'第 '+report.round+' 回合':'交锋中')
  }
  return {won,title,tone,end,own,down}
}

// Compact allowlist. Neither arbitrary server messages nor the rest of a
// player's snapshot, chat, inventory or account data enter local storage.
function strike(a){
  const o={id:keyOf(a),mode:text(a.mode)}
  for(const k of ['perfect','timeout','exposed','escape','out','beast','body_dead'])
    if(flag(a[k])!=null)o[k]=a[k]
  for(const k of ['ward','chance','successes','injury','focus','momentum','slot_chance'])
    if(num(a[k])!=null)o[k]=a[k]
  for(const k of ['weapon_id','item_id','zone_id','routed','defeated_by'])if(id(a[k]))o[k]=id(a[k])
  if(Array.isArray(a.dice))o.dice=a.dice.filter(x=>flag(x)!=null||x===0||x===1).slice(0,24).map(Boolean)
  for(const k of ['targets','manuals'])if(a[k])o[k]=(Array.isArray(a[k])?a[k]:[a[k]]).map(x=>keyOf(x)||id(x)).filter(Boolean).slice(0,32)
  if(a.hits)o.hits=list(a.hits).slice(0,48).map(h=>({
    target:id(h.target||h.target_id),blocked:flag(h.blocked),pursuit:flag(h.pursuit),impact:num(h.impact),
    intercepted:amounts(h.intercepted)
  }))
  if(a.manual_gains)o.manual_gains=amounts(a.manual_gains)
  return o
}
function amounts(obj){
  return Object.fromEntries(Object.entries(obj||{}).filter(([k,v])=>id(k)&&Number.isFinite(v)).slice(0,32).map(([k,v])=>[id(k),v]))
}
const gains=['loot_stones','body_gained','qi_gained','injured_min','stamina_cost','lifespan_gained','demon_taint_added']
export function rewards(d){
  const labels=['灵石','炼体历练','修为','负伤','耗精','延寿','魔障']
  const out=[]
  gains.forEach((k,i)=>{
    const n=num(d[k])
    if(n==null||n===0&&k!=='loot_stones')return
    out.push(labels[i]+(k==='injured_min'?' '+n+' 分钟':k==='stamina_cost'?' '+n:(n>0?' +':' ')+n))
  })
  if(Array.isArray(d.drops)&&!d.drops.length)out.push('物品掉落 0')
  for(const item of list(d.drops))out.push((text(item.name)||'物品')+(item.qty!=null?' ×'+item.qty:''))
  return out
}
const timestamp=v=>num(v)>0&&v<1e13?Math.round(v<1e11?v*1000:v):0
function eventTime(e,r){
  const exact=timestamp(r?.at)||timestamp(e.observed)||timestamp(e.at)
  if(exact)return exact
  const raw=text(e.created_at||e.at)
  if(/^\d\d:\d\d:\d\d$/.test(raw)){
    const now=Date.now(),t=Date.parse(new Date(now+28800000).toISOString().slice(0,10)+'T'+raw+'+08:00')
    return t>now+60e3?t-86400e3:t||0
  }
  return Date.parse(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d$/.test(raw)?raw.replace(' ','T')+'+08:00':raw)||0
}
function awardData(d,name){
  const o={}
  for(const k of gains)if(num(d[k])!=null)o[k]=d[k]
  let drops=d.drops?.length?d.drops:d.drop??d.loot_items??d.drops
  if(drops&&!Array.isArray(drops))drops=[drops]
  if(Array.isArray(drops))o.drops=drops.slice(0,64).filter(Boolean).map(x=>({
    name:text(x.display_name_ugc?.text||x.display_name||x.name||name(x.id||x.item_id||x)||x.key||x.item_key||x)||'物品',
    qty:num(x.gained_qty??x.qty)
  }))
  if(flag(d.won)!=null)o.won=d.won
  for(const k of ['winner','loser'])if(d[k])o[k]=keyOf(d[k])||id(d[k])
  if(text(d.mode))o.mode=text(d.mode)
  return o
}

export function readCombat(e,self,name=()=>'',place=()=>''){
  if(!self||!e||e.anonymous||e.source==='chronicle')return
  const d={...e.ref,...(e.result?.data||e.result)}
  const r=eventRound(d)||eventRound(e.ref)
  const raw=list(r?.actions),own=raw.find(a=>keyOf(a)===self)
  const personal=e.actor_id===self||e.target_id===self
  const addressed=raw.some(a=>list(a.hits).some(h=>id(h.target)===self||Object.hasOwn(h.intercepted||{},self)))
  if(!own&&!personal&&!addressed)return
  const detail={...r,...r?.result,...r?.receipt,...own?.result,...own?.receipt,...d.result,...d.receipt,...d}
  const mode=text(own?.mode||detail.mode||e.body?.mode)
  if(!r){
    if(!/^(?:fight|hunt|combat|battle|spar|duel|beast_ambush)(?:$|_)/.test(e.path||e.kind))return
    if(e.failed&&flag(detail.won)==null||e.pending||d.pending||mode==='guard')return
    if(flag(detail.won)==null&&!detail.winner&&!detail.loser&&!detail.finished&&!detail.drops?.length&&detail.loot_stones==null)return
  }
  const perspective=!!own||e.actor_id===self
  const direct=perspective&&!e.anonymous&&(e.actor_id===self||['observation','snapshot','action','practice'].includes(e.source))
  const ownResult={...own?.result,...own?.receipt}
  const personalData=direct||e.target_id===self&&e.visibility==='private'
  const facts=awardData(personalData?detail:ownResult,name)
  for(const k of ['winner','loser'])if(detail[k])facts[k]=keyOf(detail[k])||id(detail[k])
  if(mode)facts.mode=mode
  const combat=id(r?.combat_id)||id(r?.id)||id(d.combat_id)||id(d.combat?.id)||id(e.combat_id)
  const round=num(r?.round)??num(d.round)
  const at=eventTime(e,r),zone=id(r?.zone_id||e.zone_id||d.zone_id||d.combat?.zone_id)
  // A look immediately after escaping can report the destination as the
  // current location. The round itself took place in the stream's zone.
  const origin=!!(r?.zone_id||e.ref?.round_report&&e.zone_id)
  const actions=raw.slice(0,64).map(strike),names=new Map()
  const learn=(k,s)=>{if(id(k)&&text(s)&&text(s)!==id(k))names.set(id(k),text(s))}
  for(const m of [...list(r?.members),...list(d.combat?.members),...raw]){
    learn(keyOf(m),m.name||m.beast_name||m.actor_name||name(keyOf(m)))
    for(const h of list(m.hits))learn(h.target,h.target_name)
  }
  const beast=raw.find(isMonster)
  learn(keyOf(beast)||d.beast_id||e.target_id,d.beast_name||d.beast?.name||text(d.beast))
  learn(e.actor_id,e.actor_name);learn(e.target_id,e.target_name)
  for(const a of actions){
    for(const k of [a.weapon_id,a.item_id,...(a.manuals||[]),...(a.targets||[]),a.defeated_by,...(a.hits||[]).map(h=>h.target)])if(k)learn(k,name(k))
    if(a.zone_id)learn(a.zone_id,place(a.zone_id))
    if(a.routed)learn(a.routed,place(a.routed))
  }
  const eventId=id(d.receipt_event_id)||id(e.id)
  if(!combat&&!eventId&&!at)return
  return {combat,round,at,zone,origin,site:text(place(zone)),eventId,names:[...names],facts,actions,
    finished:r?.finished===true||d.finished===true,range:text(r?.range),mode,drill:!!(r?.drill||e.drill||e.source==='practice'),
    exact:!!timestamp(r?.at),enemy:id(e.target_id!==self?e.target_id:d.beast_id||e.actor_id!==self&&e.actor_id!=='system'&&e.actor_id)}
}

export function verdict(row,self){
  return judgeRound(row,self,row.facts)
}
export function shortReport(row,self){
  const {title,own,end,down}=verdict(row,self)
  const roll=own&&slots(own)
  const parts=[title,roll,own?.ward!=null?'护体 '+pct(own.ward):'']
  if(down.length&&!end)parts.push('击退 '+down.length)
  return parts.filter(Boolean).join(' · ')
}
export const slots=a=>a?.dice?.length?(a.perfect?'完美 ':'')+(a.successes??a.dice.filter(Boolean).length)+'/'+a.dice.length:''
export function nameFor(row,target,self,lookup=()=>'',fallback=''){
  if(!target)return fallback
  if(target===self)return '我'
  const known=row.names.find(([key])=>key===target)?.[1]||text(lookup(target))
  if(known&&known!==target)return known
  const a=row.actions.find(v=>v.id===target)
  return isMonster(a)?'妖兽':fallback||'对手'
}
export function hits(a,who){
  return list(a.hits).flatMap(h=>[
    [(h.pursuit?'追击':'')+(h.blocked===true?'被格挡':h.blocked===false?'破防':'交击'),h.target?'→ '+who(h.target):'',
      h.impact!=null?'冲击 '+pct(h.impact):''].filter(Boolean).join(' '),
    ...Object.entries(h.intercepted||{}).map(([k,v])=>who(k)+' 代挡 '+pct(v))
  ])
}
export function strikeLines(a,who){
  const notes=[...hits(a,who)]
  if(a.escape!=null)notes.push([a.escape?'脱身':'突围受阻',a.escape&&a.zone_id?'→ '+who(a.zone_id,'新地域'):'',
    a.chance!=null?'本次成功率 '+pct(a.chance):''].filter(Boolean).join(' '))
  if(a.body_dead)notes.push('肉身陨落')
  if(a.defeated_by)notes.push('被'+who(a.defeated_by)+'击败')
  if(a.routed)notes.push('退至 '+who(a.routed,'其他地域'))
  if(a.exposed)notes.push('露出破绽')
  if(a.injury)notes.push('伤势 '+a.injury)
  for(const [m,n] of Object.entries(a.manual_gains||{}))notes.push(who(m,'功法')+' 领悟 +'+n+'%')
  return notes
}
function sameRound(a,b){
  if(a.combat&&b.combat&&a.combat!==b.combat)return false
  if(a.round!=null&&b.round!=null&&a.round!==b.round)return false
  if(a.eventId&&a.eventId===b.eventId&&!a.eventId.startsWith('report/'))return true
  if(a.combat&&b.combat&&a.round!=null&&b.round!=null)return true
  if(!a.actions.length||!b.actions.length||!a.at||!b.at)return false
  // Without a combat ID, identical moves in separate fights must survive.
  return a.round===b.round&&a.at===b.at&&JSON.stringify(a.actions)===JSON.stringify(b.actions)
}
const unique=row=>row.combat||'event/'+(row.eventId||row.at)
export function mergeRounds(rows,add){
  const out=rows.slice()
  for(const next of add){
    if(!next)continue
    let pos=out.findIndex(r=>sameRound(r,next))
    if(pos<0&&next.combat){
      // Some final receipts have only a battle ID and rewards.
      const matching=out.map((r,i)=>({r,i})).filter(({r})=>r.combat===next.combat&&
        ((next.finished&&r.round==null)||(r.finished&&next.round==null)))
      if(matching.length===1)pos=matching[0].i
    }
    if(pos<0){out.push(next);continue}
    const old=out[pos],names=[...new Map([...old.names,...next.names])].sort(([a],[b])=>a.localeCompare(b))
    const best=next.actions.length>old.actions.length?next:old
    const source=next.origin&&!old.origin||!old.zone?next:old
    // A sparse snapshot can precede a detailed stream message. Keep
    // additional strikes and information regardless of delivery order.
    const actions=best.actions.map(a=>{
      if(!a.id)return a
      const b=(best===old?next:old).actions.find(v=>v.id===a.id)
      if(!b)return a
      const enriched={...b,...a}
      for(const k of ['dice','hits','manuals','targets'])if((b[k]?.length||0)>(a[k]?.length||0))enriched[k]=b[k]
      return enriched
    })
    const facts={...old.facts,...next.facts}
    if(old.facts.drops?.length&&!next.facts.drops?.length)facts.drops=old.facts.drops
    out[pos]={...best,names,combat:old.combat||next.combat,round:old.round??next.round,
      mode:old.mode||next.mode,finished:old.finished||next.finished,site:source.site||(old.zone===next.zone?next.site:''),zone:source.zone,origin:source.origin,
      exact:old.exact||next.exact,at:(!old.exact&&next.exact?next.at:old.at)||next.at,
      actions,facts,enemy:old.enemy||next.enemy}
  }
  return out.sort((a,b)=>b.at-a.at||(b.round||0)-(a.round||0)).slice(0,240)
}
export function groupBattles(rows){
  const groups=new Map()
  for(const row of rows){
    const k=unique(row)
    if(!groups.has(k))groups.set(k,{key:k,rounds:[]})
    groups.get(k).rounds.push(row)
  }
  const result=[...groups.values()]
  for(const g of result){
    g.rounds.sort((a,b)=>(a.round??Infinity)-(b.round??Infinity)||a.at-b.at)
    g.last=g.rounds.at(-1)
  }
  return result
}
export function playback(row,self){
  return {id:row.eventId||row.at,actor_id:self,kind:'combat_round',title:'第 '+row.round+' 回合',path:'fight',
    summary:shortReport(row,self),source:'observation',zone_id:row.zone,recordedPlace:row.site,at:clock(row.at),
    result:{...row.facts,combat_id:row.combat,round_report:{id:row.combat,round:row.round,finished:row.finished,
      range:row.range,drill:row.drill,actions:row.actions,members:row.names.map(([id,name])=>({id,name}))}}}
}
