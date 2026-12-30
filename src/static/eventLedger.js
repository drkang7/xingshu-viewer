// A world snapshot, a stream frame and an action receipt can arrive in
// any order. Keep one history row, but only an actual live frame can
// mark it played. All IDs live inside a single view and world epoch.
import {inProgress,workIntent} from './settlement.js'

const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
const id=x=>typeof x==='string'&&x||Number.isSafeInteger(x)&&String(x)||''
export function eventRound(data,pending=false){
  if(!object(data))return
  if(object(data.data))return eventRound(data.data,pending||data.pending)
  const direct=data.round_report||data.beast_ambush?.round_report
  if(object(direct))return direct
  if(Array.isArray(data.actions)&&data.round!=null)return data
  if(object(data.report)&&Array.isArray(data.report.actions))return data.report
  // While awaiting a new round an acknowledgement often echoes the
  // last completed one. It must never consume the fresh action's ID.
  const combat=data.combat||data.me?.combat||data.beast_ambush?.combat
  if(pending||data.pending||combat?.submitted)return
  const previous=data.last_round||combat?.last_round
  if(object(previous))return previous
}
// A rejected order may echo the current fight for context. Losing a
// resolved fight, on the other hand, is still a real round to replay.
export const rejectedOrder=d=>!!(d?.ok===false||d?.rejected===true||d?.error||
  d?.failed&&d.reason&&!d.round_report&&typeof d.won!=='boolean')
export function orderRound(d,pending=false,path,command){
  if(rejectedOrder(d))return
  // Ordinary commands can carry a copy of the player's last fight.
  // An explicit round_report or ambush still belongs to the new action.
  const explicit=eventRound(d,true)
  if(explicit)return explicit
  const old=eventRound(d,pending||inProgress(d))
  if(!path||!old||d?.beast_ambush)return old
  if(path==='fight'&&command?.mode!=='guard')return old
  // In-battle use, escape and interception are real actions. A walk, a
  // medicine dose or a new guard order may echo a wholly different fight.
  if(path==='look'&&!command)return old
  const matches=records(old.actions).some(a=>{
    if(path==='move')return a.mode==='move'||a.mode==='escape'||a.escape!=null
    if(path==='use')return a.mode==='use'&&(!a.item_id||!command?.item_id||a.item_id===command.item_id)
    return path==='fight'&&a.mode==='guard'
  })
  return matches?old:undefined
}
export function receiptRound(e){
  if(!e||e.rejected||e.ok===false||e.result?.ok===false)return
  const data=e.result?.data||e.result
  if(rejectedOrder(data))return
  const waiting=e.pending||e.result?.pending||inProgress(data)
  const path=typeof e.path==='string'?e.path.replace(/^\/?(?:api\/)?/,''):''
  const round=orderRound(data,waiting,path,e.body)||orderRound(e.ref,waiting,path,e.body)
  if(!round||round.manyParticipants!=null)return round
  // A late observation may add a roster without an additional blow. Never
  // import members from a different encounter echoed by the same response.
  const party=data?.combat||data?.beast_ambush?.combat||e.ref?.combat
  const fight=id(round.combat_id)||id(data?.combat_id)
  if(!party?.members?.length||fight&&party.id&&id(party.id)!==fight)return round
  return {...round,members:mergeMembers(round.members,party.members)}
}
// A server event can be addressed to the initiator while someone else in
// the party took the hit or stepped in front of it. Only structured fields
// establish participation. A name in the text is never enough.
export function inExchange(e,self,r=receiptRound(e)){
  if(!self||!e||e.anonymous||e.source==='chronicle'||!r)return false
  const who=x=>object(x)?id(x.id)||id(x.actor_id):id(x)
  return records(r.actions).some(a=>actor(a)===self||
    (Array.isArray(a.targets)?a.targets:[a.targets]).some(k=>who(k)===self)||
    records(a.hits).some(h=>target(h)===self||
      object(h.intercepted)&&Object.hasOwn(h.intercepted,self)&&Number.isFinite(h.intercepted[self])))
}
export const battleOf=d=>d?.combat||d?.beast_ambush?.combat||d?.me?.combat
// Both movie players yield the screen to a live exchange. Never infer danger
// from the body of a message, an actor's display name or ambient prose.
export function interruptsFilm(e,self){
  return !!self&&!!e&&(inExchange(e,self)||(e.actor_id===self||e.target_id===self||e.visibility==='private')&&
    (battleOf(e.result)||/ambush|attack|rob|assault|combat|battle|death|fight|siege|^pk_|pounce|raid|^(array|trap)_triggered/.test(e.kind)))
}
// Use one participation test across the activity ribbon, the journal,
// its personal reel and the playable character's recap. A roster is not
// evidence of fighting. Never expand an address from a redacted envelope.
export function involves(e,self){
  if(!self||!e)return false
  if(e.target_id===self)return true
  if(e.anonymous)return false
  if(e.actor_id===self||inExchange(e,self))return true
  if(e.source==='chronicle'||!(/^trade(?:_|$)/.test(e.kind)||e.path==='trade'))return false
  // Membership in a contract, an inventory entry or a quote cannot make
  // someone a trading party. Keep receipts tied to the original proposal.
  const r=e.result?.data||e.result
  const order=id(e.body?.trade_id)||id(r?.trade_id)||id(r?.trade?.id)
  if(order&&(e.parties?.party_a===self||e.parties?.party_b===self))return true
  for(const root of [r,e.ref]){
    if(!object(root))continue
    const info={...root,...root.result,...root.receipt},t=info.trade
    const request=id(info.trade_id)||id(t?.trade_id)||id(t?.id)
    if(order&&request&&order!==request)continue
    for(const side of [info,t])if(object(side)){
      if([side.party_a,side.party_b,side.from_id,side.to_id].includes(self))return true
      if((e.body?.soul||t?.soul||info.soul)&&side.carrier_id===self)return true
    }
  }
  return false
}
function keys(e){
  const aliases=['event/'+id(e.id)],d=e.result?.data||e.result||{}
  const receipt=id(d.receipt_event_id)
  if(receipt)aliases.push('event/'+receipt)
  const mail=id(e.ref?.message_id)||id(d.message_id)
  if(mail)aliases.push('mail/'+mail)
  const r=receiptRound(e)
  const battle=id(r?.combat_id)||id(r?.id)||id(d.combat_id)||id(d.combat?.id)||id(e.ref?.combat_id)||id(e.combat_id)
  // Round numbers, names, text and similar commands alone are never unique.
  if(battle&&id(r?.round))aliases.push('round/'+JSON.stringify([battle,id(r.round)]))
  return aliases
}
const records=a=>Array.isArray(a)?a.filter(object):[]
const actor=a=>id(a.id)||id(a.actor_id)
const target=h=>id(h.target)||id(h.target_id)
const patch=(base,more)=>{
  const out={...base}
  for(const [key,value] of Object.entries(more||{})){
    if(key==='__proto__'||value==null||value==='')continue
    if(!Array.isArray(value)||value.length||!Array.isArray(out[key]))out[key]=value
  }
  return out
}
// One account can contain only the second strike of the same fighter.
// Reserve uniquely identifiable strikes before matching bare rows in order.
// Every occurrence is consumed at most once, even for identical attacks.
const hitFields=['impact','pursuit','blocked','hit','missed','evaded','dodged']
function strikeIndex(item,indices,lead,key){
  let choices=indices
  const prefer=fn=>{
    const match=choices.filter(i=>fn(lead[i]))
    if(match.length)choices=match
  }
  if(key===actor){
    const aims=a=>new Set([...(Array.isArray(a.targets)?a.targets:[a.targets]).map(k=>id(k)||object(k)&&actor(k)),
      ...records(a.hits).map(target)].filter(Boolean))
    const wanted=aims(item)
    if(wanted.size){
      prefer(a=>[...aims(a)].some(k=>wanted.has(k)))
      prefer(a=>{const ids=aims(a);return ids.size===wanted.size&&[...ids].every(k=>wanted.has(k))})
    }
    if(item.mode)prefer(a=>a.mode===item.mode)
    for(const k of ['weapon_id','item_id'])if(item[k])prefer(a=>a[k]===item[k])
    if(Array.isArray(item.manuals)&&item.manuals.length){
      const keyOf=x=>id(x)||object(x)&&actor(x)
      const manuals=item.manuals.map(keyOf).filter(Boolean)
      prefer(a=>Array.isArray(a.manuals)&&a.manuals.some(v=>manuals.includes(keyOf(v))))
    }
    for(const h of records(item.hits))for(const k of hitFields)if(h[k]!=null)
      prefer(a=>records(a.hits).some(v=>target(v)===target(h)&&v[k]===h[k]))
  }else{
    for(const k of hitFields)if(item[k]!=null)prefer(h=>h[k]===item[k])
  }
  return choices.length===1?choices[0]:undefined
}
function braid(a,b,key,combine){
  const first=records(a),rest=records(b)
  const swap=rest.length>first.length
  const lead=swap?rest:first,extra=swap?first:rest
  const pool=new Map()
  for(const [i,item] of lead.entries()){
    const k=key(item)
    if(!k)continue
    if(!pool.has(k))pool.set(k,[])
    pool.get(k).push(i)
  }
  const claimed=new Map()
  for(const [n,item] of extra.entries()){
    const slots=pool.get(key(item))
    if(!slots||slots.length<2)continue
    const i=strikeIndex(item,slots,lead,key)
    if(i==null)continue
    claimed.set(n,i)
    slots.splice(slots.indexOf(i),1)
  }
  // Neither account of a group fight needs to contain *all* participants.
  // Insert unmatched named actions before the next shared anchor. Never
  // throw away the third fighter and turn a partial report into a duel.
  const before=new Map(),out=lead.slice()
  let pending=[]
  for(const [n,item] of extra.entries()){
    const k=key(item)
    if(!k)continue
    const i=claimed.get(n)??pool.get(k)?.shift()
    if(i==null){pending.push(item);continue}
    if(pending.length){before.set(i,pending);pending=[]}
    out[i]=swap?combine(item,lead[i]):combine(lead[i],item)
  }
  return out.flatMap((entry,i)=>before.has(i)?[...before.get(i),entry]:[entry]).concat(pending)
}
// Two parts of one receipt may name a material first and give its count
// later. Do not borrow the amount on a different stack.
function fillWork(a,b){
  const out=patch(b,a)
  for(const k of ['item','plain_item','product']){
    const first=a[k],next=b[k]
    if(!object(first)||!object(next))continue
    if(['id','key','name'].some(x=>first[x]&&next[x]&&first[x]!==next[x]))continue
    out[k]=patch(next,first)
  }
  return out
}
function receiptFields(a,b){
  const out=fillWork(a,b)
  for(const k of ['data','result','receipt','harvest','trap','intercept','beast_ambush'])
    if(object(a[k])&&object(b[k]))out[k]=fillWork(a[k],b[k])
  if(object(a.data)&&object(b.data)){
    for(const k of ['result','receipt','harvest'])if(object(a.data[k])&&object(b.data[k]))
      out.data[k]=fillWork(a.data[k],b.data[k])
  }
  if(object(a.beast_ambush?.intercept)&&object(b.beast_ambush?.intercept))
    out.beast_ambush.intercept=patch(b.beast_ambush.intercept,a.beast_ambush.intercept)
  return out
}
export function completeActions(primary,secondary){
  return braid(primary,secondary,actor,(a,b)=>{
    const out=receiptFields(a,b)
    for(const k of ['dice','manuals','targets'])if((b[k]?.length||0)>(a[k]?.length||0))out[k]=b[k]
    if(a.hits||b.hits)out.hits=braid(a.hits,b.hits,target,(x,y)=>{
      const hit=patch(y,x)
      if(x.intercepted||y.intercepted)hit.intercepted=patch(y.intercepted,x.intercepted)
      return hit
    })
    return out
  })
}
function mergeMembers(first,second){
  const byId=new Map()
  for(const group of [first,second])for(const item of Array.isArray(group)?group:[]){
    const entry=object(item)?item:{id:id(item)},key=actor(entry)
    if(!key)continue
    byId.set(key,byId.has(key)?patch(entry,byId.get(key)):entry)
  }
  return [...byId.values()]
}
function mergeReports(a,b){
  const out=receiptFields(a,b)
  if(a.members||b.members)out.members=mergeMembers(a.members,b.members)
  if(a.manyParticipants===true||b.manyParticipants===true)out.manyParticipants=true
  if(a.actions||b.actions)out.actions=completeActions(a.actions,b.actions)
  if(a.finished===true||b.finished===true)out.finished=true
  return out
}
function withRound(result,report){
  return object(result?.data)?{...result,data:{...result.data,round_report:report}}:{...result,round_report:report}
}
const score=e=>({action:4,practice:4,observation:3,journal:2,chronicle:0})[e.source]??1
const personal=['won','loot_stones','body_gained','qi_gained','injured_min','stamina_cost',
  'lifespan_gained','demon_taint_added','drops','drop','loot_items','ground_stones']
function author(e){
  const id=e.actor_id
  return (!id||id==='system')&&e.visibility==='private'?e.target_id:id
}
// Different actors may receive two views of the same encounter. Keep
// private outcomes with the actor who received them. Only merge the
// shared sequence and neutral round facts into someone else's report.
function sharedRound(e,r){
  const actorId=author(e)
  const out={}
  for(const k of ['actions','finished','winner','loser','round','range','combat_id','zone_id','members','at','drill'])
    if(r[k]!=null)out[k]=r[k]
  if(!actorId||actorId==='system'||e.anonymous)return out
  const personalResult={}
  for(const layer of [r,e.ref,e.result?.data||e.result]){
    if(!layer||layer.actor_id&&layer.actor_id!==actorId)continue
    for(const d of [layer.result,layer.receipt,layer]){
      if(!d||d.actor_id&&d.actor_id!==actorId)continue
      for(const k of personal)if(d[k]!=null){
        const name=k==='loot_stones'&&d.beast_id&&d.place_id?'ground_stones':k
        personalResult[name]=d[k]
      }
    }
  }
  if(Object.keys(personalResult).length){
    out.actions=records(out.actions).slice()
    const i=out.actions.findIndex(a=>actor(a)===actorId)
    if(i>=0)out.actions[i]={...out.actions[i],receipt:patch(personalResult,out.actions[i].receipt)}
  }
  return out
}
function tradeState(e){
  if(!/^trade(?:_|$)/.test(e?.kind))return
  const root=e.result||{},data={...e.ref,...(root.data||root)}
  const r={...data,...data.result,...data.receipt},t=r.trade||{}
  const request=workIntent('trade',e.body||{},r,e.kind)
  const status=r.status||t.status
  const failed=!!(request.denied||[e,root,r].some(x=>x.ok===false||x.failed||x.rejected||x.success===false||x.succeeded===false)||
    /^(?:trade_)?(?:failed|declined|cancelled|canceled|expired|rejected)$/.test(status||e.kind))
  const waiting=!failed&&(e.pending||root.pending||data.pending||r.pending||t.pending||
    [r.status,t.status].some(x=>x==='pending'||x==='open'))
  const positive=r.settled!==false&&t.settled!==false
  const settled=positive&&(request.settled||r.settled===true||
    t.settled===true||r.delivered===true||r.transferred===true||['settled','completed'].includes(status)||
    ['trade_completed','trade_settled'].includes(e.kind))
  const delivered=positive&&!waiting&&(r.received===true||r.given===true||
    [r.gained_qty,r.item?.gained_qty].some(n=>Number.isFinite(n)&&n>0))
  return {e,r,intent:request.intent,failed,waiting,delivered,final:!waiting&&(failed||settled),
    trade:id(e.body?.trade_id||r.trade_id||t.id||t.trade_id),event:id(r.receipt_event_id)||id(e.id)}
}
function differentTrade(a,b){
  return a&&b&&(a.event!==b.event||a.trade&&b.trade&&a.trade!==b.trade||
    a.intent&&(b.intent&&a.intent!==b.intent||b.r[a.intent]===false||b.r.trade?.[a.intent]===false))
}
// Replace the provisional payload, retaining only its references. A quoted
// stack or an old nested open flag cannot become part of the final receipt.
function finishTrade(out,a,b){
  if(!a?.waiting||!b||a.e.anonymous||b.e.anonymous)return
  if(!b.final&&(a.intent||!b.delivered))return
  const notice=b.e
  out.kind=notice.kind
  out.pending=false
  out.failed=b.failed
  out.ref=notice.ref
  const receipt={...(notice.result?.data||notice.result)}
  for(const key of ['receipt_event_id','trade_id','party_a','party_b','vessel_id'])
    if(a.r[key]!=null&&b.r[key]==null)receipt[key]=a.r[key]
  out.result=object(a.e.result?.data)?{data:receipt}:receipt
  return true
}
function combine(a,b,linked){
  if(!a)return b
  const [best,other]=score(b)>score(a)?[b,a]:[a,b]
  const r=receiptRound(best),s=receiptRound(other)
  const shared=(r||s)&&(author(best)!==author(other)||best.anonymous||other.anonymous)
  const out=shared?{...best}:{...other,...best}
  if(!shared){
    if(a.result&&b.result)out.result=receiptFields(best.result,other.result)
    if(a.ref&&b.ref)out.ref=receiptFields(best.ref,other.ref)
    if(!r&&!s&&/^trade(?:_|$)/.test(best.kind)){
      const x=tradeState(best),y=tradeState(other),link=tradeState(linked)
      // Conflicting updates must not donate even a single receipt field.
      if(differentTrade(link,y))return best
      if(differentTrade(link,x))return other
      if(differentTrade(x,y))return best
      if(!finishTrade(out,x,y))finishTrade(out,y,x)
    }
  }
  if(s&&(r||shared)){
    const merged=mergeReports(r||{},shared?sharedRound(other,s):s)
    if(best.result)out.result=withRound(out.result,merged)
    else out.ref={...out.ref,round_report:merged}
  }
  return out
}
// Public identity, kind and UGC remain authoritative for affinity and chat.
// A private receipt adds the command and result, never a hidden speaker.
function materialize(state){
  const {world,local}=state
  if(!world||!local)return world||local
  const out={...world,...local,id:world.id,kind:world.kind,ref:world.ref||local.ref,
    summary:world.summary||local.summary,actor_id:world.actor_id||local.actor_id,
    target_id:world.target_id||local.target_id}
  const r=receiptRound(local),s=receiptRound(world)
  if(!r&&!s&&!world.anonymous){
    const a=tradeState(local),b=tradeState(world)
    if(a?.waiting&&!b||differentTrade(a,b))return local
    finishTrade(out,a,b)
  }
  if(r&&s&&!world.anonymous){
    // A public stream can fill in the shared actions, but a rival's
    // private awards and free-standing victory flag aren't ours.
    const safe=author(world)===author(local)?s:sharedRound(world,s)
    out.result=withRound(out.result,mergeReports(r,safe))
  }
  if(world.anonymous){
    delete out.actor_id;delete out.target_id;delete out.actor_name;delete out.target_name
    out.anonymous=true
  }
  return out
}
// A brief local alarm can precede the same numbered structure and its
// outcome. Only visible, typed evidence upgrades it. UGC never does.
export function encounterEvidence(e){
  const d=e.result?.data||e.result||{},r=e.ref||{}
  const raid=d.beast_ambush||r.beast_ambush
  const hit=d.intercept||r.intercept||raid?.intercept||d.trap||r.trap
  if(!raid&&!hit&&!/^(beast_|pk_|combat_|trap_|array_)/.test(e.kind))return 0
  let n=0
  for(const key of ['actor_id','target_id','beast_id','place_id','victim_id','loot_stones','ground_stones'])
    if(e[key]!=null||d[key]!=null||r[key]!=null||raid?.[key]!=null)n++
  if(hit){
    n++
    for(const k of ['kind','ward','load','triggered','killed','dud','charges_left','burned_out','stamina_loss','target_id'])
      if(hit[k]!=null)n++
  }
  return n
}
// Additional fields count once, regardless of the length of an item's
// display name or any other free text. A zero is a useful measurement.
export function workEvidence(e){
  if(!/^(take|harvest|collect|make|forge|craft|brew|alchemy|train|breakthrough|meditation|tribulation|build|building|construction|trade|contract|join|give|gift|face|manual|use)(?:_|$)/.test(e.kind))return 0
  const data=e.result?.data||e.result
  // Proposed terms cannot outrank a shorter settlement in the live queue.
  const trade=tradeState(e)
  if(trade?.waiting)return 0
  let evidence=Number(!!trade?.final)
  if(trade){
    const {r}=trade
    evidence+=Number(r.received===true)+Number(r.delivered===true)+Number(Number.isFinite(r.stones))+
      Number(!!id(r.from_id))+Number(!!id(r.to_id))
  }
  for(const d of [e.ref,data]){
    if(!object(d))continue
    let info=0
    for(const r of [d,d.result,d.receipt,d.harvest]){
      if(!object(r))continue
      for(const key of ['qty','gained_qty','stock_left','stones_minted','xp_gained','qi_gained','body_gained','total_price','stamina_cost','power','val'])
        if(Number.isFinite(r[key]))info++
      for(const key of ['success','succeeded','completed','given','sold','bought','settled','transferred','built','interrupted','furnace_blast'])
        if(typeof r[key]==='boolean')info++
      for(const item of [r.item,r.plain_item,r.product]){
        if(!object(item))continue
        if(item.key||item.id||item.name)info++
        if(Number.isFinite(item.gained_qty)||Number.isFinite(item.qty))info++
        if(item.quality!=null)info++
      }
    }
    evidence+=info
  }
  return evidence
}
function level(e){
  const d=e.result?.data||e.result||{},r=receiptRound(e)
  if(!Array.isArray(r?.actions)||!r.actions.length){
    const n=encounterEvidence(e)+workEvidence(e)
    return (e.path?2:1)+n/(n+10)
  }
  // A target-only row may be followed by the same number of hits with
  // actual miss / intercept fields. Count evidence, not just array length.
  let info=mergeMembers(r.members).length+Number(!!r.manyParticipants)
  for(const a of records(r.actions)){
    info+=1+Number(!!(a.weapon||a.weapon_id))+Number(a.ward!=null)+Number(!!a.timeout)
    for(const k of personal)if(a.receipt?.[k]!=null||a.result?.[k]!=null)info++
    for(const hit of records(a.hits))info+=1+Number(hit.blocked!=null)+Number(hit.impact!=null)+
      Number(hit.hit!=null||!!(hit.evaded||hit.missed||hit.dodged))+Object.keys(hit.intercepted||{}).length
  }
  const gains={...r,...e.ref,...d}
  return 4+Number(!!r.finished)+Number(gains.won!=null||!!gains.winner||!!gains.loser)+
    Number(r.actions.some(a=>a?.defeated_by||a?.escape===true||a?.body_dead))+
    Number(!!gains.drops?.length)+Number(gains.loot_stones!=null)+Number(gains.body_gained!=null)+info/(info+10)
}
export class EventLedger {
  constructor(){this.reset()}
  reset(){this.index=new Map();this.records=new Set()}
  absorb(state,row){
    state.seen=Math.max(state.seen,row.seen)
    if(row.world)state.world=combine(state.world,row.world)
    if(row.local)state.local=combine(state.local,row.local)
    for(const alias of row.aliases){state.aliases.add(alias);this.index.set(alias,state)}
    this.records.delete(row)
  }
  ingest(input,live,byDate){
    let changed=false
    const notices=new Map()
    for(const e of input||[]){
      if(!e?.kind||!id(e.id))continue
      const aliases=keys(e)
      const hits=new Set(aliases.map(k=>this.index.get(k)).filter(Boolean))
      let state=hits.values().next().value
      if(!state){
        state={aliases:new Set(),seen:0}
        this.records.add(state)
      }
      // A late receipt may be the first link between a public event number
      // and the combat/round or message ID in a separate observation.
      for(const sibling of hits)if(sibling!==state){
        this.absorb(state,sibling);notices.delete(sibling);changed=true
      }
      for(const k of aliases){state.aliases.add(k);this.index.set(k,state)}
      const field=score(e)>1?'local':'world'
      const merged=combine(state[field],e,field==='world'?state.local:undefined)
      if(hits.size>1||!state.row||JSON.stringify(merged)!==JSON.stringify(state[field])){
        state[field]=merged;state.row=materialize(state);changed=true
      }
      if(!live)continue
      const next=level(state.row)
      if(next>state.seen){
        if(!notices.has(state))notices.set(state,state.seen?'eventDetail':'event')
        state.seen=next
      }
    }
    let rows
    if(changed){
      const list=[...this.records].sort((a,b)=>byDate(a.row,b.row))
      for(const old of list.splice(360)){
        this.records.delete(old)
        for(const k of old.aliases)this.index.delete(k)
      }
      rows=list.map(s=>s.row)
    }
    return {rows,notices:[...notices].map(([s,type])=>[type,s.row])}
  }
}
