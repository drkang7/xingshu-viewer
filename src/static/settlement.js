// Shared by the action desk, the incident rail and the animated stage.
// A transport success may carry a failed experiment or a lost round.
export const burst=d=>!!(d?.furnace_blast||d?.furnace_exploded||d?.exploded||d?.explosion===true||d?.blast===true||d?.misfire)
export const inProgress=d=>!!(d?.pending||d?.forming||d?.gathering||d?.under_construction)
// An unfinished contract or building can legitimately send settled:false
// or built:false. A refusal or failed attempt, on the other hand, is final.
export const refused=r=>!!r&&(r.ok===false||r.rejected===true||r.dud===true||
  !inProgress(r)&&(r.placed===false||r.deployed===false||r.refueled===false||r.given===false||
  r.received===false||r.delivered===false||r.transferred===false||r.settled===false||r.bought===false||r.sold===false||r.built===false))
export const unsuccessful=d=>!!(refused(d)||d?.failed||d?.botched||d?.interrupted||d?.busted||d?.trial_interrupted||
  d?.succeeded===false||d?.success===false||d?.breakthrough===false||d?.won===false||d?.escaped===false||burst(d))
const defined=(d,k)=>Object.hasOwn(d,k)
const qualities={normal:'普通',common:'普通',fine:'优良',good:'良品',great:'上品',junk:'劣品',masterwork:'杰作',poor:'粗制',rare:'珍稀',epic:'史诗',legendary:'传说',perfect:'完美',excellent:'上品'}
const yes={true:'真品',real:'真品',genuine:'真品',false:'伪品',fake:'伪品',chaotic:'混乱'}
const validKey=k=>typeof k==='string'&&/^[a-z_]{1,26}$/.test(k)
export const gradeName=k=>validKey(k)&&defined(qualities,k)?qualities[k]:''
const real=Number.isFinite
const delta=n=>(n>0?'+':'')+n
// qty describes the whole harvest. Only a single, completed main stack
// can inherit it. The qty on an inventory item is never a harvest count.
export function harvestStacks(d={}){
  if(d.empty||d.cancelled||inProgress(d))return []
  const stopped=unsuccessful(d)
  const output=[]
  for(const item of [d.item,d.plain_item]){
    if(!item)continue
    const n=real(item.gained_qty)?item.gained_qty:d.plain_item?undefined:
      real(d.gained_qty)?d.gained_qty:!stopped&&real(d.qty)?d.qty:undefined
    if(n>0||n==null&&!stopped)output.push({item,qty:n})
  }
  return output
}
export function workFacts(path,d={}){
  const info=[]
  const row=(k,v)=>{if(v!==''&&v!=null)info.push([k,String(v)])}
  if(path==='make'){
    if(burst(d))row('炉况','炸炉')
    else if(d.chaotic===true)row('成色','混乱')
    else if(d.botched===true)row('工序','失手')
    const item=d.item||d.product||{}
    row('品质',gradeName(item.quality??d.quality))
    const auth=item.authenticity??d.authenticity
    if(validKey(auth)&&defined(yes,auth)&&!(auth==='chaotic'&&d.chaotic===true))row('真伪',yes[auth])
    const value=d.value??d.val??item.value??item.val
    if(real(value))row('灵值',value)
    if(real(d.load))row('负荷',d.load)
    if(d.tool_destroyed===true||d.tool_broken===true)row('器具','已毁')
    else if(real(d.tool_condition))row('器具完好',d.tool_condition+'%')
    if(d.base_destroyed===true)row('原胚','已毁')
    if(real(d.feed_used))row('耗料',d.feed_used)
    if(real(d.digest_sec)&&d.digest_sec>0)row('消化',Math.ceil(d.digest_sec/60)+' 分钟')
  }else if(path==='use'){
    if(real(d.array_gained))row('阵艺',delta(d.array_gained))
    if(real(d.remaining_charges))row('余次',d.remaining_charges)
    if(real(d.stored_qi))row('蕴真元',d.stored_qi)
  }else if(path==='take'){
    if(real(d.stock_left))row('余量',d.stock_left)
    if(real(d.lost)&&d.lost>0)row('损伤',d.lost+' 株')
    if(real(d.stored_qi))row('蕴真元',d.stored_qi)
    if(real(d.leyline_tithe))row('控脉税',d.leyline_tithe+' 灵石')
  }else if(path==='train'){
    if(real(d.reincarnations))row('转世',d.reincarnations+' 次')
    if(real(d.study_load))row('研习负荷',d.study_load)
  }else return info
  if(real(d.xp_gained)&&d.xp_gained!==0)row('技艺',delta(d.xp_gained)+(real(d.xp_after)?' · 现 '+d.xp_after:''))
  else if(real(d.xp_after))row('技艺',d.xp_after)
  const progress=real(d.work_progress)&&real(d.work_needed)&&d.work_needed>0
  if(real(d.work_done)||progress)row('工量',[real(d.work_done)?delta(d.work_done):'',progress?d.work_progress+'/'+d.work_needed:''].filter(Boolean).join(' · '))
  return info
}
