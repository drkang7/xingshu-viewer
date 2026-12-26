import {S,h,btn,select,where,row,section,stamp,plain,ugc,active,local,pools,parseTime} from './core.js'
import {contracts} from './data.js'

const opts=list=>list.sort((a,b)=>a[1].localeCompare(b[1],'zh-CN'))
const byPlace=()=>new Map([...(S.world.places||[]),...(S.d.here?.places||[])].filter(p=>p.id).map(p=>[p.id,p]))
export const contractTitle=x=>ugc(x.title_ugc)||x.title||x.terms?.display_name||x.id
export function marketControls(parent){
  const chosen=S.contractScope||{},all=byPlace()
  const zones=opts(Object.values(S.world.zones||{}).map(z=>[z.id,z.name]))
  const places=opts([...all.values()].filter(p=>!chosen.zone||chosen.zone===p.zone_id)
    .map(p=>[p.id,(chosen.zone?'':where(p.zone_id)+' · ')+(p.name||p.id)]))
  if(chosen.place&&!places.some(([id])=>id===chosen.place))places.push([chosen.place,chosen.place])
  const apply=scope=>{if(S.panel==='market')contracts(scope)}
  const mine=btn('chip mini'+(chosen.mine?' active':''),'我的挂牌',()=>apply({...chosen,mine:!chosen.mine}))
  mine.setAttribute('aria-pressed',String(!!chosen.mine))
  const reset=btn('chip mini','清除挂牌条件',()=>apply({}),'清除')
  reset.disabled=!S.marketKey
  const territory=select([['','挂牌地域'],...zones],chosen.zone||'',zone=>{
    const place=zone&&all.get(chosen.place)?.zone_id!==zone?'':chosen.place
    apply({...chosen,zone,place})
  },'挂牌地域')
  const venue=select([['','挂牌场所'],...places],chosen.place||'',place=>apply({...chosen,place}),'挂牌场所')
  parent.append(h('div','marketScope',territory,venue,mine,reset))
  return all
}
export function marketCaption(n){
  if(S.marketState==='error')return S.contracts?'暂时未能更新，保留上次同条件结果。':S.marketKey?'查询未完成，请稍后重试。':'暂时未能更新，显示公开快照。'
  if(!S.contracts)return S.marketKey?'正在查询匹配的挂牌…':'公开快照 · 正在核对最新挂牌…'
  return (S.marketState==='loading'?'更新中 · ':'')+(S.marketPartial?'仅已取得的部分 · ':'')+n+' 份在列 · 临近到期优先'
}
export function contractHistory(parent){
  const id=S.me.id
  const records=id?S.events.filter(e=>/^contract_/.test(e.kind)&&
    (e.actor_id===id||e.target_id===id||e.creator_id===id||e.beneficiary_id===id||
      ['private','personal','self'].includes(e.visibility))):[]
  const items=records.map(e=>h('article','record',
    h('small','subtle',stamp(e.at)+'　·　'+e.kind+'　#'+e.id),
    h('p','desc',ugc(e.summary)||plain(e.kind))))
  parent.append(h('small','subtle','本次观景收到的本人相关契约动态，含挂牌成交回执。'),
    items.length?h('div','records',items):h('p','desc','暂未收到相关动态。'))
}

const tracked=p=>p&&(['resource','pool','garden','beast'].includes(p.typeKey)||p.type==='pool'||p.type==='beast')
export const followsPool=tracked
export function poolView(original,detail){
  const item={...original,...detail}
  if(!tracked(item))return item
  const live=pools().find(p=>p.id===item.id)
  const seen=local()?S.readAt:S.worldAt,inspected=S.detailsAt.get(item.id)||0
  if(live&&seen>=inspected){
    Object.assign(item,live)
    // A later complete pool reading supersedes the old regeneration timer.
    if(!Object.hasOwn(live,'next_unit_sec'))delete item.next_unit_sec
    if(Object.hasOwn(live,'stock'))delete item.available
  }
  const fromDetail=detail&&Object.hasOwn(detail,'next_unit_sec')&&(!live||inspected>seen)
  if(item.next_unit_sec>0&&(live||fromDetail))item.restockAt=(fromDetail?inspected:seen)+item.next_unit_sec*1000
  return item
}
function clock(t){
  const seconds=Math.ceil((t-Date.now())/1000)
  if(seconds<=0)return '等待最新余量'
  const pad=n=>String(n).padStart(2,'0')
  return '约 '+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':')
}
function timer(at){
  const label=h('time','restock',clock(at))
  label.dataset.restock=String(at)
  return label
}
export function tickPools(panel){
  if(!panel||document.hidden)return
  for(const node of panel.querySelectorAll('time[data-restock]'))node.textContent=clock(Number(node.dataset.restock))
}
export function rowTimer(p){
  if(!p.next_unit_sec||p.next_unit_sec<0)return null
  return timer((local()?S.readAt:S.worldAt)+p.next_unit_sec*1000)
}
export function addPoolInfo(block,item){
  if(!tracked(item))return
  if(item.typeKey==='beast'||item.type==='beast'||item.pool_type==='beast'){
    const species=item.name,zoneId=item.zone_id||active()
    if(species&&zoneId)block.append(btn('chip','在图鉴查看'+species,()=>window.dispatchEvent(
      new CustomEvent('beast-guide',{detail:{species,zoneId}})),'查看妖兽图鉴'))
  }
  const trip=item.one_trip||{}
  if(Number.isFinite(item.restockAt))block.append(row('下次再生',timer(item.restockAt)))
  if(item.work_sec!=null)block.append(row('采集用时',item.work_sec+' 秒 / 份'))
  if(item.stone_yield!=null)block.append(row('灵石产出',item.stone_yield+' / 份'))
  const cost=trip.work_cost??item.stamina_cost
  if(Number.isFinite(cost))block.append(row('采一份',cost+' 精力'))
  if(trip.return_cost!=null)block.append(row('带货回程'+(trip.shelter?' · '+trip.shelter:''),'约 '+trip.return_cost+' 精力'))
  if(item.disturbs)block.append(row('可能惊动',item.disturbs))
  for(const tip of [trip.warning,item.threat])if(tip)block.append(h('p','poolWarning',tip))
}
export function recovery(body){
  const rate=S.me.stamina_h??S.d.stamina_h??S.self.stamina_h??S.fx.stamina_h
  if(rate!=null)body.append(row('回精速度',rate+' / 时'))
  const fight=S.d.combat??S.d.beast_ambush?.combat
  if(Number.isInteger(fight?.round)){
    body.append(section('交锋快照',row('回合',fight.round),row('行动',fight.action?'已表态':'待表态'),
      Number.isFinite(fight.effort_paid)?row('本场基础已付',fight.effort_paid+' 精力'):null,
      Number.isFinite(fight.art_paid)?row('功法与专注已付',fight.art_paid+' 精力'):null,
      row('快照时间',new Date(S.readAt).toLocaleTimeString('zh-CN',{hour12:false}))))
  }
  const recent=S.d.last_harvest
  if(recent?.pool_id&&recent.ended_at&&(!recent.world_epoch||recent.world_epoch===S.epoch)){
    const date=new Date(parseTime(recent.ended_at))
    const at=Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'}):''
    const place=pools().find(p=>p.id===recent.pool_id)
    body.append(section('上次采收',row('采点',place?.name||recent.pool_id),
      recent.item?.display_name?row('所得',recent.item.display_name):null,
      recent.qty!=null?row('份数',recent.qty):null,
      recent.stamina_cost!=null?row('实耗精力',recent.stamina_cost):null,
      recent.stones_minted?row('所得灵石',recent.stones_minted):null,
      at?row('结算时间',at):null))
  }
}
