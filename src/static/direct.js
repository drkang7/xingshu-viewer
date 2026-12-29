// Identity comes only from the authenticated envelope. Never infer a recipient
// from a display name, adjacent message, quoted text, or an @mention.
export const UNSIGNED = '@unsigned'
export const UNROUTED = '@unrouted'
// Keep the three local actors out of live addresses and letter archives. Only
// an explicit rehearsal identity can resolve another local actor.
const rehearsal=id=>typeof id==='string'&&/^demo_[123]$/.test(id)
export function peerId(id,me=''){
  if(typeof id!=='string'||id.length>64)return ''
  if(/^(?:p|npc|roam)_[A-Za-z0-9_-]{1,62}$/.test(id))return id
  return rehearsal(me)&&rehearsal(id)?id:''
}
// Board posts and letters can carry either sender_* or from_*. Only trust
// top-level envelope fields, never text, citations or author-supplied labels.
export function normalizeMessage(raw,me,channel='dm'){
  const r={...raw,channel:raw.channel||channel}
  if(r.channel==='anonymous_dm'||r.channel==='anonymous_board'){
    r.channel=r.channel.slice('anonymous_'.length)
    r.anonymous=true
  }
  const outgoing=r.outgoing===true||!!me&&r.from_id===me
  if(r.anonymous&&!outgoing){
    for(const k of ['sender_id','sender_name','actor_id','actor_name','from_id','verified_owner'])delete r[k]
    r.from_name='匿影来信'
    return r
  }
  const from=peerId(r.from_id,me),sender=peerId(r.sender_id,me)
  if(outgoing&&me)r.from_id=me
  else if(!from&&sender)r.from_id=sender
  if(!r.from_name&&r.sender_name&&(!sender||sender===r.from_id))r.from_name=r.sender_name
  if(r.anonymous)delete r.verified_owner
  else if('verified_owner' in r)r.verified_owner=r.verified_owner===true
  return r
}
// Keep only the fields the reader can display. Never retain a sender, contact,
// or arbitrary nested evidence metadata in an anonymous letter or its archive.
export function letterEvidence(row){
  const src=row?.cited_evidence||row?.ref?.cited_evidence
  const id=src?.id??row?.evidence_id
  if(!['number','string'].includes(typeof id)||!String(id).trim())return
  const out={id}
  for(const k of ['kind','at','created_at','zone_name','name_ugc','name','note_ugc','note','description','summary','text']){
    const v=src?.[k]
    if(typeof v==='string')out[k]=v
    else if(typeof v?.text==='string')out[k]={text:v.text}
    else if(typeof v?.fenced==='string')out[k]={fenced:v.fenced}
  }
  return out
}
function mergedEvidence(old,next){
  const a=letterEvidence(old),b=letterEvidence(next)
  if(!a||!b||String(a.id)!==String(b.id))return b||a
  return {...a,...b}
}
// A citation must retain the original channel and the actual recipient.
// An unsigned incoming letter can be quoted but cannot identify its author.
export function evidenceDraft(r,me,org=''){
  const id=letterEvidence(r)?.id
  if(id==null||!/^[\w:-]{1,80}$/.test(String(id)))return
  const base=r.channel?.replace(/^anonymous_/,'')||'dm'
  if(!['dm','board','room','org'].includes(base))return
  const anon=r.anonymous||r.channel?.startsWith('anonymous_')
  if(anon&&!['dm','board'].includes(base))return
  const body={channel:anon?'anonymous_'+base:base,evidence_id:String(id)}
  if(base==='org'){
    const target=r.org_id||r.ref?.org_id||org
    if(target)body.target_id=target
  }else if(base==='dm'){
    const target=peerId(directPeer(r,me),me)
    if(target&&target!==me)body.target_id=target
  }
  return body
}
// Prefer the actual message body over a preview or an empty receipt.
 function bestBody(old,next){
   const grade=x=>x?.text?3:x?.fenced?2:typeof x==='string'&&x?1:0
   if(old?.recovered&&!next.recovered&&grade(next.ugc))return next.ugc
   return grade(old?.ugc)>grade(next.ugc)?old.ugc:next.ugc
 }
 const compare=(a,b)=>String(a).length-String(b).length||(String(a)>String(b)?1:String(a)<String(b)?-1:0)
 const recipient=(r,me)=>peerId(r.to_id,me)||peerId(r.target_id,me)
export function directPeer(row,me){
  if(row?.channel==='anonymous_dm')row=normalizeMessage(row,me)
  if(!me||row?.channel!=='dm')return ''
  if(row.anonymous&&row.outgoing!==true&&row.from_id!==me)return UNSIGNED
  const from=peerId(row.from_id,me)||peerId(row.sender_id,me)
  if(!from&&!row.outgoing)return ''
  const to=recipient(row,me)
  if(from===me||row.outgoing===true)return to&&to!==me?to:UNROUTED
  return to&&to!==me?'':from
}

// A stream frame, a cached REST response and a late recipient lookup may arrive
// in any order. Keep the richer body, full time and trusted route by message ID.
export function mergeDirect(previous,incoming,routes,me){
  const all=new Map()
  for(const input of [...previous,...incoming]){
    if(!input?.id||input.channel!=='dm'&&input.channel!=='anonymous_dm')continue
    const v=input.sender_id||input.sender_name||input.channel!=='dm'?normalizeMessage(input,me):input
    const id=String(v.id),old=all.get(id)
    const from=v.outgoing===true?me:v.from_id
    if(v.anonymous&&from!==me){
      const prev=old?.anonymous?old:null
      const safe={id:v.id,channel:'dm',anonymous:true,from_name:'匿影来信',at:v.at||prev?.at,ugc:bestBody(prev,v)}
      const ev=mergedEvidence(prev,v),unread=v.unread??prev?.unread
      if(ev)safe.cited_evidence=ev
      if(unread!=null)safe.unread=unread===true||unread===1
      if(v.recovered)safe.recovered=true
      all.set(id,safe)
      continue
    }
    if(old&&old.from_id!==from)continue
    const r={...old,...v,from_id:from}
    if(old){
      const ev=mergedEvidence(old,v)
      if(ev)r.cited_evidence=ev
      if(old.recovered&&!v.recovered&&v.at&&v.ugc)delete r.recovered
      if(!v.at||old.at?.length>v.at?.length&&!old.recovered)r.at=old.at
       r.from_name||=old.from_name;r.to_name||=old.to_name
      r.ugc=bestBody(old,v)
     }
    if(r.from_id===me){
      const to=recipient(v,me)||recipient(old||{},me)||(!r.anonymous&&peerId(routes.get(id),me))
      if(to)r.target_id=to
    }
    if(directPeer(r,me))all.set(id,r)
  }
  return [...all.values()].sort((a,b)=>compare(b.id,a.id))
}

export function groups(rows,me){
  const peers=new Map()
  for(const row of rows){
    const peer=directPeer(row,me)
    if(!peer)continue
    if(!peers.has(peer))peers.set(peer,{peer,rows:[],name:''})
    const thread=peers.get(peer)
    thread.rows.push(row)
  }
  for(const t of peers.values()){
    t.rows.sort((a,b)=>compare(a.id,b.id))
    t.last=t.rows.at(-1)
    t.name=t.rows.findLast(r=>r.from_id===t.peer&&r.from_name)?.from_name||t.rows.findLast(r=>r.from_id===me&&r.to_name)?.to_name||''
  }
  return [...peers.values()].sort((a,b)=>Number(a.peer===UNROUTED)-Number(b.peer===UNROUTED)||compare(b.last.id,a.last.id))
}
