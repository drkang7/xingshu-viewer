// Identity comes only from the authenticated envelope. Never infer a recipient
// from a display name, adjacent message, quoted text, or an @mention.
export const UNSIGNED = '@unsigned'
export const UNROUTED = '@unrouted'
export const peerId=id=>typeof id==='string'&&id.length<=64&&/^(?:p|npc|roam)_[A-Za-z0-9_-]{1,62}$/.test(id)?id:''
// Prefer the actual message body over a preview or an empty receipt.
 function bestBody(old,next){
   const grade=x=>x?.text?3:x?.fenced?2:typeof x==='string'&&x?1:0
   if(old?.recovered&&!next.recovered&&grade(next.ugc))return next.ugc
   return grade(old?.ugc)>grade(next.ugc)?old.ugc:next.ugc
 }
 const compare=(a,b)=>String(a).length-String(b).length||(String(a)>String(b)?1:String(a)<String(b)?-1:0)
 const recipient=r=>peerId(r.to_id)||peerId(r.target_id)
export function directPeer(row,me){
  if(!me||row?.channel!=='dm')return ''
  if(row.anonymous&&!row.outgoing&&row.from_id!==me)return UNSIGNED
  if(!row.from_id&&!row.outgoing)return ''
  const to=recipient(row)
  if(row.from_id===me||row.outgoing===true)return to&&to!==me?to:UNROUTED
  return to&&to!==me?'':peerId(row.from_id)
}

// A stream frame, a cached REST response and a late recipient lookup may arrive
// in any order. Keep the richer body, full time and trusted route by message ID.
export function mergeDirect(previous,incoming,routes,me){
  const all=new Map()
  for(const v of [...previous,...incoming]){
    if(!v?.id||v.channel!=='dm')continue
    const id=String(v.id),old=all.get(id)
    const from=v.outgoing===true?me:v.from_id
    if(v.anonymous&&from!==me){
      all.set(id,{id:v.id,channel:'dm',anonymous:true,from_name:'匿影来信',at:v.at||old?.at,ugc:bestBody(old,v)})
      continue
    }
    if(old&&old.from_id!==from)continue
    const r={...old,...v,from_id:from}
    if(old){
      if(old.recovered&&!v.recovered&&v.at&&v.ugc)delete r.recovered
      if(!v.at||old.at?.length>v.at?.length&&!old.recovered)r.at=old.at
       r.from_name||=old.from_name;r.to_name||=old.to_name
      r.ugc=bestBody(old,v)
     }
    if(r.from_id===me){
      const to=recipient(v)||recipient(old||{})||(!r.anonymous&&peerId(routes.get(id)))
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
