// A snapshot, a detailed look and a streamed update may represent the same
// collection as an array or an id → record map. Normalize at the view boundary
// without touching the upstream payload or changing the spatial zones map.
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
function named(v,key,grouped=false){
  if(Array.isArray(v)&&v.every(o=>object(o)&&o.id))return v
  const rows=Array.isArray(v)?v.map(o=>['',o]):object(v)?Object.entries(v):[]
  return rows.flatMap(([entry,o])=>{
    // World placements can be grouped by zone instead of keyed by object.
    // Never use a zone identifier as the place/actor identifier.
    if(grouped&&entry&&Array.isArray(o))
      return named(o,key).map(it=>it.zone_id?it:{...it,zone_id:entry})
    if(object(o)){
      const id=o.id||o[key]||(key==='array_id'&&o.item_id)||entry
      return [id&&!o.id?{...o,id}:o]
    }
    if(typeof o==='string')return [entry?{id:entry,name:o}:{id:o}]
    return []
  })
}
function actor(o){
  return o?.orgs==null?o:{...o,orgs:named(o.orgs,'org_id')}
}
function collections(src,keys,world=false){
  const result={...src}
  for(const [field,key] of Object.entries(keys)){
    if(src[field]==null)continue
    const list=named(src[field],key,world&&['places','pools','actors'].includes(field))
    result[field]=key==='actor_id'?list.map(actor):list
  }
  return result
}
const places={places:'place_id',pools:'pool_id'}
export function normalizeWorld(snap){
  return collections(snap||{},{...places,actors:'actor_id',orgs:'org_id',manuals:'manual_id'},true)
}
export function roomId(look){
  const v=look?.zone?.inside
  return String((object(v)?v.id||v.place_id:v)||'')
}
// Expose the room in the scene's place list even when the snapshot includes
// its full record only in zone.inside. Same-room follow-up reads that send a
// bare id need not discard its name and features. Never borrow across a move.
export function normalizeScene(look,prior,page=1){
  if(!look)return look
  const out=collections(look,{bag:'item_id',manuals:'manual_id'})
  if(look.me)out.me=actor(look.me)
  if(look.me_detail)out.me_detail=actor(look.me_detail)
  if(look.here)out.here=collections(look.here,{...places,people:'actor_id',arrays:'array_id',ground:'item_id'})
  const id=roomId(look)
  if(!id)return out
  const z=look.zone
  const past=prior?.zone?.id===z.id&&prior?.me?.id===look.me?.id&&roomId(prior)===id?
    prior?.zone?.inside_detail:null
  const extra=z.inside_detail
  const prevId=extra?.id||extra?.place_id
  const supplement=object(extra)&&(!prevId||prevId===id)?extra:null
  const now=object(z.inside)?z.inside:null
  if(!now&&!supplement&&!past)return out
  const room={...past,...supplement,...now,id}
  const list=out.here?.places||[],at=list.findIndex(p=>p.id===id)
  out.zone={...z,inside:id,inside_detail:room}
  // Extra look pages repeat the area header. Adding a synthetic list entry
  // would duplicate the room and invalidate the server's paging cursor.
  if(at<0&&(Number(page)>1||Number(look.more?.places)>0))return out
  const records=at<0?[...list,room]:list.map((p,i)=>i===at?{...room,...p}:p)
  out.here={...out.here,places:records}
  return out
}

// A target id identifies the object, not the collection it was taken from.
// Snapshot only the few labels needed for the receipt before inventory moves.
function takeHint(kind,id,entry,place){
  const name=entry?.name||entry?.display_name_ugc?.text||entry?.display_name
  const pick=fields=>Object.fromEntries(Object.entries(fields).filter(([,v])=>typeof v==='string'&&v))
  const out=pick({id,kind,name,resource:entry?.resource,place_id:place||entry?.place_id})
  if(entry&&['array','ground','vault'].includes(kind))
    out.item=pick({id,key:entry.item_key||entry.key,name,kind:entry.kind})
  return out
}
export function vaultChoice(id,place,data){
  if(!id||!place||!data||data.vault_hidden)return
  if(data.garden_pool?.id===id)return takeHint('pool',id,data.garden_pool,place)
  if(id===place&&data.vault_stones>0)return takeHint('vault',id,null,place)
  const item=Array.isArray(data.vault_items)&&data.vault_items.find(o=>(o.item_id||o.id)===id)
  if(item)return takeHint('vault',id,item,place)
}
export function takeOrigin(r,body,selection){
  const id=body?.target_id,h=r?.look?.here
  if(!id||!h)return
  const sources=[]
  const pool=(field,kind)=>{
    const items=Array.isArray(h[field])?h[field]:[]
    const row=items.find(o=>o?.id===id||kind==='array'&&o?.item_id===id)
    if(row)sources.push(takeHint(kind,id,row))
  }
  pool('arrays','array');pool('ground','ground');pool('pools','pool')
  if(selection?.id===id&&['vault','pool'].includes(selection.kind)&&
    h.places?.some(p=>p?.id===selection.place_id)){
    if(sources.some(s=>s.kind!==selection.kind))return
    return selection
  }
  pool('places','place')
  if(sources.length===1)return sources[0]
}
