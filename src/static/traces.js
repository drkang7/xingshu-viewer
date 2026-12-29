// Differences are evidence of a changed state only. Never infer a sale, theft,
// failed craft, or character intent from something that disappeared from a bag.
const amount=n=>typeof n==='number'&&Number.isFinite(n)
const text=v=>typeof v==='string'?v.trim().slice(0,52):''
const title=v=>text(v?.display_name)||text(v?.name?.text)||text(v?.name)||text(v?.key)||'物品'
const sign=n=>n>0?'+'+n:String(n)
const index=rows=>new Map((Array.isArray(rows)?rows:[]).filter(o=>o?.id).map(o=>[o.id,o]))

export function stockChanges(previous,next){
  if(!previous?.me?.id||previous.me.id!==next?.me?.id||
    previous.world_epoch&&next.world_epoch&&previous.world_epoch!==next.world_epoch)return []
  const out=[],change=(id,label,old,value,item,unit='')=>{
    if(!amount(old)||!amount(value)||old===value)return
    const delta=Math.round((value-old)*1000)/1000
    if(!delta)return
    out.push({id,label,delta,metric:sign(delta)+unit,sample:item?{
      name:label,key:text(item.key),kind:text(item.kind),element:text(item.element),shape:text(item.shape)}:null})
  }
  const a=previous.me,b=next.me
  change('stones','灵石',a.stones,b.stones,{key:'stones',kind:'stones'})
  const samePages=previous.page===next.page&&previous.bag_next===next.bag_next
  if(samePages&&Array.isArray(previous.bag)&&Array.isArray(next.bag)){
    const old=index(previous.bag),fresh=index(next.bag)
    // On a paged/incomplete response only compare identities present on both sides.
    const complete=!next.bag_next&&!previous.bag_next&&!next.bag_has_more&&!previous.bag_has_more&&
      (!next.page||next.page===1)&&!next.next_page&&!previous.next_page
    const count=i=>!i?0:i.qty==null?1:i.qty
    for(const id of new Set([...fresh.keys(),...old.keys()])){
      const before=old.get(id),after=fresh.get(id),it=after||before
      if(!complete&&(!after||!before))continue
      change(id,title(it),count(before),count(after),it)
    }
  }
  const known=index(previous.me_detail?.manuals),current=index(next.me_detail?.manuals)
  for(const [id,m] of current)change(id,title(m)+' · 参悟',known.get(id)?.comprehension,
    m.comprehension,{...m,kind:'manual'},'%')
  return out
}
// Compare stable identifiers where available. Server countdowns may change every GET.
export function newHarvest(prev,next){
  if(!next||next.pending||next.cancelled||next.failed)return false
  if(!prev||prev.pending)return true
  for(const key of ['receipt_event_id','job_id','ended_at'])if(prev[key]!=null&&next[key]!=null)return prev[key]!==next[key]
  return next.item?.id!==prev.item?.id||next.qty!==prev.qty||next.pool_id!==prev.pool_id
}
