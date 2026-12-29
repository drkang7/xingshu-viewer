// A world snapshot, a stream frame and an action receipt can arrive in
// any order. Keep one history row, but only an actual live frame can
// mark it played. All IDs live inside a single view and world epoch.
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
const id=x=>typeof x==='string'&&x||Number.isSafeInteger(x)&&String(x)||''
export function eventRound(data){
  if(!object(data))return
  // A submission can echo the PREVIOUS round while awaiting the next one.
  const round=data.round_report||data.beast_ambush?.round_report||data.last_round||
    (!data.pending&&!data.combat?.submitted&&data.combat?.last_round)
  if(object(round))return round
  if(Array.isArray(data.actions)&&data.round!=null)return data
}
function keys(e){
  const aliases=['event/'+id(e.id)],d=e.result||{}
  const receipt=id(d.receipt_event_id)
  if(receipt)aliases.push('event/'+receipt)
  const mail=id(e.ref?.message_id)||id(d.message_id)
  if(mail)aliases.push('mail/'+mail)
  const r=eventRound(d)||eventRound(e.ref)
  const battle=id(r?.combat_id)||id(r?.id)||id(d.combat_id)||id(d.combat?.id)||id(e.ref?.combat_id)||id(e.combat_id)
  // Round numbers, names, text and similar commands alone are never unique.
  if(battle&&id(r?.round))aliases.push('round/'+JSON.stringify([battle,id(r.round)]))
  return aliases
}
const score=e=>({action:4,practice:4,observation:3,journal:2,chronicle:0})[e.source]??1
function combine(a,b){
  if(!a)return b
  const [best,other]=score(b)>score(a)?[b,a]:[a,b]
  const out={...a,...b,...best}
  if(a.result&&b.result){
    const r=eventRound(best.result),s=eventRound(other.result)
    out.result={...other.result,...best.result}
    if(r&&s){
      const merged={...s,...r}
      if(!r.actions?.length&&s.actions?.length)merged.actions=s.actions
      if(r.finished||s.finished)merged.finished=true
      out.result.round_report=merged
    }
  }
  if(a.ref&&b.ref)out.ref={...other.ref,...best.ref}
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
  if(world.anonymous){
    delete out.actor_id;delete out.target_id;delete out.actor_name;delete out.target_name
    out.anonymous=true
  }
  return out
}
function level(e){
  const d=e.result||{},r=eventRound(d)||eventRound(e.ref)
  if(!r?.actions?.length)return e.path?2:1
  return 4+Number(!!r.finished)+Number((d.won??r.won)!=null)+Number(Array.isArray(r.actions)&&r.actions.some(a=>a?.defeated_by||a?.escape===true||a?.body_dead))+Number(!!(d.drops?.length||d.loot_stones||d.body_gained))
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
      const merged=combine(state[field],e)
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
