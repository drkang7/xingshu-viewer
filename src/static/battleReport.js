// Combat reports come from /look, receipts and private world_event frames.
// Never decide a winner from prose, a roll, an empty ward, or "out" alone.
import {completeActions,receiptRound,inExchange,eventRound} from './eventLedger.js'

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
// A single beast_name is not a name for the whole pack. A member list
// can identify a second beast even before it takes a turn.
export function reportedBeast(d,r,fallback=''){
  const explicit=id(d.beast_id)||id(d.beast?.id)||id(d.pool_id)
  if(explicit)return explicit
  const seen=new Set([...list(r?.actions),...list(r?.members),...list(d.members)]
    .filter(a=>isMonster(a)||a.type==='beast'||a.kind==='beast').map(keyOf).filter(Boolean))
  return seen.size>1?'':seen.values().next().value||id(fallback)
}
export const clock=n=>n?new Date(n+28800000).toISOString().slice(5,19).replace('T',' '):'时间未录'

// A counterattack or another turn in the same report can carry the final
// state. Preserve the separate strikes for playback and combine only status.
function participant(actions,self){
  let own
  for(const a of actions){
    if(!self||keyOf(a)!==self)continue
    if(!own){own=a;continue}
    const next={...own,...a}
    for(const k of ['body_dead','escape','out'])if(own[k]===true)next[k]=true
    own=next
  }
  return own
}
function manyParticipants(r,actions){
  if(r?.manyParticipants===true)return true
  const group=new Set()
  const add=x=>{const actor=keyOf(x)||id(x);if(actor)group.add(actor)}
  for(const a of actions){
    add(a)
    if(!keyOf(a)&&actions.length>2)return true
    for(const target of Array.isArray(a.targets)?a.targets:[a.targets])add(target)
    for(const h of list(a.hits)){
      add(h.target||h.target_id)
      for(const k of Object.keys(h.intercepted||{}))add(k)
    }
    if(group.size>2)return true
  }
  // Replays also contain item names in members. The original party marker
  // is captured before that lookup table is built.
  if(r?.manyParticipants==null)for(const m of list(r?.members))add(m)
  return group.size>2
}
export function judgeRound(report,self,details={}){
  const actions=list(report?.actions)
  const own=participant(actions,self)
  const mode=own?.mode||details.mode
  const rival=actions.find(a=>keyOf(a)!==self&&keyOf(a))
  const winner=keyOf(details.winner)||id(details.winner),loser=keyOf(details.loser)||id(details.loser)
  const party=!!details.manyParticipants||manyParticipants(report,actions)||
    !!own&&new Set([self,keyOf(rival),winner,loser].filter(Boolean)).size>2
  const duel=!!own&&!!rival&&!party
  const stated=self&&winner===self?true:self&&loser===self?false:flag(details.won)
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
    if(won==null&&end&&duel&&!winner&&!loser&&down.some(a=>keyOf(a)===keyOf(rival))&&
       own.out!==true&&own.escape!==false&&mode!=='tame'&&mode!=='seize')won=true
    if(won!=null){
      const titles={hunt:['猎妖获胜','猎妖失利'],spar:['切磋获胜','切磋落败'],tame:['驯妖成功','驯妖未成'],seize:['夺舍成功','夺舍未成']}
      const group=Object.hasOwn(titles,mode)?titles[mode]:['交锋胜利','交锋失利']
      title=group[won?0:1];tone=won?'win':'loss'
    }else if(own?.escape===false)title='突围受阻'
    else if(end&&duel&&participant(actions,keyOf(rival))?.escape===true){title='对手脱身';tone='even'}
    else if(end){title='交锋结束';tone='even'}
    else title=own?.timeout?'未及出招':(report?.round?'第 '+report.round+' 回合':'交锋中')
  }
  return {won,title,tone,end,own,down,party,inferred:won===true&&stated==null}
}

// A named result for two other participants does not decide our own fate.
// Do not turn an unresolved ID or a generic fallback such as “对手” into a name.
export function outcomeTitle(result,facts,self,lookup){
  if(result.title!=='交锋结束'||result.won!=null)return result.title
  const who=value=>{
    const k=keyOf(value)||id(value)
    if(!k||k===self)return ''
    const label=text(value?.name)||text(lookup(k))
    if(!label||label===k||/^(p|beast|pool|npc|actor)_[-\w]+$/i.test(label))return ''
    const letters=Array.from(label)
    return letters.length>4?letters.slice(0,3).join('')+'…':label
  }
  const winner=who(facts?.winner),loser=who(facts?.loser)
  if(winner===loser)return result.title
  return [winner&&winner+'胜',loser&&loser+'败'].filter(Boolean).join('，')
}

// As in the official field receipt, a beast killed at a place leaves
// stones on the ground. Apply this per layer before combining it with a
// personal receipt. The same round can contain both kinds of stones.
export function stoneLocation(d){
  if(!d?.place_id||!d.beast_id||num(d.loot_stones)==null)return d
  const {loot_stones,...rest}=d
  return {...rest,ground_stones:num(d.ground_stones)??loot_stones}
}

// Keep public and local layers separate until their owners are known.
// Being a target, guard or witness does not confer the attacker's loot.
export function perspective(e,r,self,d){
  const local=['observation','snapshot','action','practice','rehearsal'].includes(e.source)
  const addressed=e.visibility==='private'&&(e.target_id||d.target_id)===self
  const visible=!!self&&!e.anonymous&&e.source!=='chronicle'
  const owns=(layer,fallback)=>layer?.actor_id?layer.actor_id===self||layer.actor_id==='system'&&addressed:fallback
  const world=owns(e,local||addressed)
  const split=!!e.ref&&!!e.result
  const root=split?e.result.data||e.result:d
  const ownRoot=owns(root,split&&local||world)
  const refRound=split&&r&&eventRound(e.ref)===r
  const ownRound=owns(r,refRound?owns(e.ref,world):ownRoot)
  let out={}
  const apply=(layer,fallback)=>{
    if(!layer||typeof layer!=='object'||Array.isArray(layer))return
    const value=stoneLocation(layer)
    if(visible&&owns(layer,fallback))out={...out,...value}
    else for(const k of ['winner','loser','finished','mode','ground_stones'])if(value[k]!=null)out[k]=value[k]
  }
  const nested=(layer,canRead)=>{
    apply(layer?.result,canRead)
    apply(layer?.receipt,canRead)
  }
  apply(r,ownRound)
  nested(r,ownRound)
  if(split){nested(e.ref,owns(e.ref,world));apply(e.ref,world)}
  const direct=!split&&r?.actor_id&&!root?.actor_id?ownRound:ownRoot
  nested(root,direct)
  apply(root,direct)
  for(const action of list(r?.actions))if(keyOf(action)===self)nested(action,true)
  if(r?.manyParticipants==null&&(!r?.combat_id||!d.combat?.id||d.combat.id===r.combat_id)&&
     new Set(list(d.combat?.members).map(keyOf).filter(Boolean)).size>2)out.manyParticipants=true
  return out
}
export function missedHit(h,a={}){
  if(h.evaded===true||h.dodged===true)return '闪避'
  if(h.hit===false||h.missed===true||a.missed===true&&h.hit!==true)return '未中'
  return ''
}
// Above a defender's head “闪避” is clear. In an attacker's log, say who dodged.
export function attackMiss(h={},a={},who=()=>''){
  if(a.timeout)return ''
  const miss=missedHit(h,a)
  if(miss!=='闪避')return miss
  const target=h.target||h.target_id||(a.targets?.length===1&&a.targets[0])
  const label=target&&who(target,'参战者')
  return label&&label!=='参战者'?label+'闪避':'被闪避'
}

// Compact allowlist. Neither arbitrary server messages nor the rest of a
// player's snapshot, chat, inventory or account data enter local storage.
function strike(a){
  const o={id:keyOf(a),mode:text(a.mode)}
  for(const k of ['perfect','timeout','exposed','escape','out','beast','body_dead','missed'])
    if(flag(a[k])!=null)o[k]=a[k]
  for(const k of ['ward','chance','successes','injury','focus','momentum','slot_chance'])
    if(num(a[k])!=null)o[k]=a[k]
  for(const k of ['weapon_id','item_id','zone_id','routed','defeated_by'])if(id(a[k]))o[k]=id(a[k])
  if(typeof a.element==='string'&&/^[a-z]{1,16}$/.test(a.element))o.element=a.element
  const weapon=typeof a.weapon==='string'?a.weapon:a.weapon?.key||a.weapon?.item_key
  if(typeof weapon==='string'&&/^[a-z][a-z0-9_]{0,42}$/.test(weapon))o.weapon={key:weapon}
  if(Array.isArray(a.dice))o.dice=a.dice.filter(x=>flag(x)!=null||x===0||x===1).slice(0,24).map(Boolean)
  for(const k of ['targets','manuals'])if(a[k])o[k]=(Array.isArray(a[k])?a[k]:[a[k]]).map(x=>keyOf(x)||id(x)).filter(Boolean).slice(0,32)
  if(a.hits&&!a.timeout)o.hits=list(a.hits).slice(0,48).map(h=>({
    target:id(h.target||h.target_id||(o.targets?.length===1&&o.targets[0])),
    blocked:flag(h.blocked),pursuit:flag(h.pursuit),impact:num(h.impact),
    missed:flag(h.missed),evaded:flag(h.evaded),dodged:flag(h.dodged),hit:flag(h.hit),intercepted:amounts(h.intercepted)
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
  if(num(d.ground_stones)!=null)out.push('地上遗落 '+d.ground_stones+' 灵石')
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
  if(num(d.ground_stones)!=null)o.ground_stones=d.ground_stones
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
  if(e.rejected||e.ok===false||e.result?.ok===false||d.ok===false||d.rejected===true)return
  const r=receiptRound(e)
  const raw=list(r?.actions),own=participant(raw,self)
  const personal=[e.actor_id,e.target_id,d.actor_id,d.target_id,r?.actor_id].includes(self)||
    [d.winner,d.loser,r?.winner,r?.loser].some(v=>(keyOf(v)||id(v))===self)
  if(!own&&!personal&&!inExchange(e,self,r))return
  const detail=perspective(e,r,self,d)
  const mode=text(own?.mode||detail.mode||e.body?.mode)
  if(!r){
    if(!/^(?:fight|hunt|combat|battle|spar|duel|beast_ambush)(?:$|_)/.test(e.path||e.kind))return
    if(e.failed&&flag(detail.won)==null||e.pending||d.pending||mode==='guard')return
    const loot=detail.drops?.length||detail.drop||detail.loot_items?.length||detail.loot_stones!=null||detail.ground_stones!=null
    if(flag(detail.won)==null&&!detail.winner&&!detail.loser&&!detail.finished&&!loot)return
  }
  const facts=awardData(detail,name)
  if(mode)facts.mode=mode
  const combat=id(r?.combat_id)||id(r?.id)||id(d.combat_id)||id(d.combat?.id)||id(e.combat_id)
  const round=num(r?.round)??num(d.round)
  const at=eventTime(e,r),zone=id(r?.zone_id||e.zone_id||d.zone_id||d.combat?.zone_id)
  // A look immediately after escaping can report the destination as the
  // current location. The round itself took place in the stream's zone.
  const origin=!!(r?.zone_id||e.ref?.round_report&&e.zone_id)
  const actions=raw.slice(0,64).map(strike),names=new Map()
  const learn=(k,s)=>{if(id(k)&&text(s)&&text(s)!==id(k))names.set(id(k),text(s))}
  for(const m of [...list(r?.members),...list(d.members),...raw]){
    learn(keyOf(m),m.name||m.beast_name||m.actor_name||!names.has(keyOf(m))&&name(keyOf(m)))
    for(const h of list(m.hits))learn(h.target||h.target_id,h.target_name)
  }
  const beast=reportedBeast(d,r,['hunt','tame'].includes(mode)?e.target_id:'')
  if(!names.has(beast))learn(beast,d.beast_name||d.beast?.name||text(d.beast))
  learn(e.actor_id,e.actor_name);learn(e.target_id,e.target_name)
  for(const k of ['winner','loser'])if(facts[k]&&!names.has(facts[k]))learn(facts[k],detail[k]?.name||name(facts[k]))
  for(const a of actions){
    const participants=(a.hits||[]).flatMap(h=>[h.target,...Object.keys(h.intercepted||{})])
    for(const k of [a.weapon_id,a.item_id,...(a.manuals||[]),...(a.targets||[]),a.defeated_by,...participants])
      if(k&&!names.has(k))learn(k,name(k))
    if(a.zone_id)learn(a.zone_id,place(a.zone_id))
    if(a.routed)learn(a.routed,place(a.routed))
  }
  const eventId=id(d.receipt_event_id)||id(e.id)
  if(!combat&&!eventId&&!at)return
  return {combat,round,at,zone,origin,site:text(place(zone)),eventId,names:[...names],facts,actions,
    finished:r?.finished===true||d.finished===true||detail.finished===true,range:text(r?.range),mode,drill:!!(r?.drill||e.drill||e.source==='practice'),
    manyParticipants:manyParticipants(r,raw)||detail.manyParticipants===true,
    exact:!!timestamp(r?.at),enemy:id(e.target_id!==self?e.target_id:d.beast_id||e.actor_id!==self&&e.actor_id!=='system'&&e.actor_id)}
}

export function verdict(row,self){
  const outcome=judgeRound(row,self,row.facts)
  outcome.title=outcomeTitle(outcome,row.facts,self,k=>row.names?.find(([key])=>key===k)?.[1])
  return outcome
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
  if(a.timeout)return []
  if(a.missed&&!a.hits?.length)return ['未中']
  return list(a.hits).flatMap(h=>{
    const miss=attackMiss(h,a,who)
    if(miss)return [miss,h.target&&miss==='未中'?'→ '+who(h.target):''].filter(Boolean).join(' ')
    return [
      [(h.pursuit?'追击':'')+(h.blocked===true?'被格挡':h.blocked===false?'破防':'交击'),h.target?'→ '+who(h.target):'',
        h.impact!=null?'冲击 '+pct(h.impact):''].filter(Boolean).join(' '),
      ...Object.entries(h.intercepted||{}).filter(([,v])=>v>0).map(([k,v])=>who(k)+' 代挡 '+pct(v))
    ]
  })
}
export function strikeLines(a,who){
  const notes=[...hits(a,who)]
  if(a.mode==='guard'&&!a.timeout&&a.targets?.length)
    notes.push('援护 '+a.targets.map(k=>who(k,'同伴')).filter(Boolean).join('、'))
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
    const actions=completeActions(best.actions,(best===old?next:old).actions)
    const facts={...old.facts,...next.facts}
    if(old.facts.drops?.length&&!next.facts.drops?.length)facts.drops=old.facts.drops
    out[pos]={...best,names,combat:old.combat||next.combat,round:old.round??next.round,
      mode:old.mode||next.mode,finished:old.finished||next.finished,site:source.site||(old.zone===next.zone?next.site:''),zone:source.zone,origin:source.origin,
      exact:old.exact||next.exact,at:(!old.exact&&next.exact?next.at:old.at)||next.at,
      actions,facts,manyParticipants:old.manyParticipants||next.manyParticipants,enemy:old.enemy||next.enemy}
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
  return {id:row.eventId||row.at,actor_id:self,kind:'combat_round',title:row.round!=null?'第 '+row.round+' 回合':'交锋回执',path:'fight',
    summary:shortReport(row,self),source:'observation',zone_id:row.zone,recordedPlace:row.site,at:clock(row.at),
    result:{...row.facts,combat_id:row.combat,round_report:{id:row.combat,round:row.round,finished:row.finished,
      range:row.range,drill:row.drill,manyParticipants:!!row.manyParticipants,actions:row.actions,members:row.names.map(([id,name])=>({id,name}))}}}
}
