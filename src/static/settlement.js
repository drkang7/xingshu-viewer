// Shared by the action desk, the incident rail and the animated stage.
// A transport success may carry a failed experiment or a lost round.
export const burst=d=>!!(d?.furnace_blast||d?.furnace_exploded||d?.exploded||d?.explosion===true||d?.blast===true||d?.misfire)
// The same list can contain a finished lot, a blade still cooling, or
// no work at all. Zero is evidence of readiness, not of collection.
const activeLot=lot=>!!lot&&lot.remaining!==0
const openTrade=d=>!!(d?.trade_id||d?.trade)&&['open','pending'].includes(d.status||d.trade?.status)&&d.settled!==true
export const inProgress=d=>!!(d?.pending||d?.gathering||d?.under_construction||openTrade(d)||
  (Array.isArray(d?.forming)?d.forming.some(activeLot):activeLot(d?.forming)))
export function workLots(value){
  const text=x=>typeof x==='string'?x.slice(0,128):''
  return (Array.isArray(value)?value:[value]).filter(x=>x&&typeof x==='object'&&(x.id||x.state||x.ready_at!=null))
    .map(x=>({id:text(x.id),role:text(x.role),item_key:text(x.item_key),state:text(x.state),
      remaining:Number.isFinite(x.remaining)?x.remaining:undefined,ready_at:Number.isFinite(x.ready_at)?x.ready_at:undefined}))
}
export const lotTitle=(role,ready=false)=>role==='parent'?(ready?'留养期满':'留养中'):
  role==='repair'||role==='recast'?(ready?'退火完成':'退火中'):ready?'定形完成':'定形中'

// The history rail and the stage must agree on which act was requested.
// This is a statement of intent. Neither a clicked target nor a posted
// proposal is a receipt that money, an item or a soul actually moved.
export function workIntent(path,b={},r={},kind='',origin){
  if(r.result&&typeof r.result==='object'||r.receipt&&typeof r.receipt==='object'){
    const outer=r
    r={...outer,...outer.result,...outer.receipt}
    if(outer.ok===false||outer.failed||outer.rejected||outer.success===false)r.failed=true
  }
  const named=(intent,label,extra)=>({intent,label,...extra})
  if(path==='trade'){
    const t=r.trade||{},action=b.action||r.action||kind.replace(/^trade_/,'')
    if(['cancel','cancelled','canceled','npc_buy','npc_sell'].includes(action))return {}
    const intent=['soul','heal','inscribe'].find(k=>b[k]===true||r[k]===true||t[k]===true)
    if(!intent)return {}
    const topic={soul:'接引入器',heal:'渡气疗伤',inscribe:'落纹'}[intent]
    const state=r.status||t.status
    const open=state==='open'||state==='pending'||inProgress(r)
    const denied=!!(r.ok===false||r.rejected||r.failed||r.success===false||r.succeeded===false||
      ['rejected','declined','cancelled','canceled','expired','failed'].includes(state))
    const settled=!denied&&!open&&(r.settled===true||r.transferred===true||r.delivered===true||
      t.settled===true||['completed','accepted','settled'].includes(state)||
      ['trade_completed','trade_settled','trade_accepted'].includes(kind)||
      (intent==='soul'?!!r.spirit_vessel:intent==='heal'?r.healed===true:r.inscribed===true))
    const offer=['offer','offered'].includes(action)||open&&!['accept','accepted'].includes(action)
    const pending=!denied&&!settled&&(open||offer||r.settled!==false)
    return named(intent,(settled?'':offer?'邀约 · ':'签收 · ')+topic,{topic,offer,pending,settled,denied})
  }
  if(path==='take'){
    if(r.empty||r.interrupted||r.busted||r.gathering||r.action==='harvest'||r.stock_left!=null||
      r.stones_minted!=null||r.work_sec||r.plain_item||/^(?:take|harvest)_(started|finished|empty|interrupted|failed)$/.test(kind))return {}
    const from=r.vault_id||b.from||b.place_id?'vault':r.picked||r.ground_id?'ground':
      origin?.id&&origin.id===b.target_id?origin.kind:''
    if(from==='pool')return {}
    if(from==='array')return named('array','收阵')
    if(from==='vault')return named('vault','提取')
    if(from==='ground')return named('ground','拾取')
    if(from==='place'||!b.mode&&(!kind||kind==='take'||kind==='take_item')&&
      !r.pool_id&&!r.resource&&(b.target_id||r.item||r.gained_qty!=null))return named('retrieve','取用')
  }
  if(path==='give'&&(b.target_id==='ground'||b.to==='ground'||r.target_id==='ground'))return named('ground','放下')
  if(path==='build'&&(b.kind==='manage'||['build_link','build_access'].includes(kind))&&!b.demolish){
    // A generic management response can contain existing links or access
    // lists. Only a typed link or access event may supply these directions.
    const link=b.link_id||kind==='build_link'&&r.link_id
    if(link)return link==='off'?named('unlink','断开阵路'):named('link','连接阵路')
    if(b.allow_add||kind==='build_access'&&r.allow_add)return named('allow','准许通行')
    if(b.allow_remove||kind==='build_access'&&r.allow_remove)return named('deny','收回通行')
    if(b.allow_clear||kind==='build_access'&&r.allow_clear)return named('clear','清空通行名单')
    if(b.crop||b.root_id)return named('plant','改种药圃')
  }
  if(path==='use'&&b.mode==='auto'&&!b.refuel&&!r.refueled){
    if(Number.isFinite(b.qi)&&b.qi!==0)return b.qi>0?named('store','存入真元'):named('withdraw','取出真元')
    if(Object.values(b.mats||{}).some(n=>Number.isFinite(n)&&n>0))return named('charge','投料引灵')
  }
  if(path==='make'){
    if(kind==='make_ready'||b.mode==='ready')return named(r.lot?.role||'',r.lot?.remaining===0?lotTitle(r.lot.role,true):'工序进度')
    if((b.mode||r.mode)==='forge'||kind==='make_forge'){
      const job=workLots(r.forming).find(x=>['repair','recast'].includes(x.role)&&(!b.base||x.id===b.base))
      const intent=job?.role||(b.recast||b.base&&(b.catalyst||b.shape)?'recast':b.base?'repair':'')
      if(intent)return named(intent,intent==='recast'?'重铸':'修补')
    }
  }
  if(path==='train'&&b.action==='study'&&!b.manual_id&&!r.manual_id&&!r.manual_name&&!r.manual){
    const keys=Object.keys(b.mats||{}).filter(k=>Number.isFinite(b.mats[k])&&b.mats[k]>0)
    if(keys.length&&keys.every(k=>k.startsWith('@')))return named('energy','引灵参悟')
  }
  return {}
}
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
