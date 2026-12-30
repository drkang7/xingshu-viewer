import {unsuccessful as isFailure,inProgress,workFacts,harvestStacks,workIntent,workLots,lotTitle} from './settlement.js'
// A receipt, a public event and an observed change are different evidence.
// No elapsed-time guesses about success, rewards, health or another actor's intent.
import {S,h,btn,on,emit,identity,limit,where,plain,parseTime,stamp,toast,icon} from './core.js'
import {stockChanges,newHarvest} from './traces.js'
import {pilot} from './pilot.js'
import {events} from './data.js'
import {eventRound,receiptRound,involves} from './eventLedger.js'
const labels={move:'赶路',look:'察看',train:'修行',fight:'斗法',take:'采集',make:'造物',trade:'面交',contract:'契约',build:'营建',use:'用物',give:'赠礼',say:'传音',join:'宗门',study:'研习',temper:'淬体',equip:'穿戴',unequip:'卸下',impart:'传法',test_root:'测灵根',forget:'散功',create_manual:'创法',meditate:'打坐',stop:'收功',breakthrough:'冲关',reincarnate:'转世',brew:'炼丹',alchemy:'炼丹',forge:'炼器',forging:'炼器',refine:'精炼',breed:'育种',talisman:'制符',inscribe:'落纹',copy:'抄录',soul:'寄魂',heal:'疗伤',array:'布阵',refuel:'续阵',eat:'服用',trap:'机关',guard:'护卫',defend:'守御',hunt:'猎妖',tame:'驯服',spar:'切磋',rob:'劫掠',kill:'死斗',seize:'夺舍',siphon:'噬血',sacrifice:'献祭',npc_sell:'出售',npc_buy:'买入',accept:'接取',settle:'结算',auction:'拍卖',bid:'出价',room:'同区发言',org:'宗门传音',board:'布告',dm:'私信',anonymous_dm:'无名私信',anonymous_board:'无名布告'}
const localJournal=false
const who=e=>involves(e,S.me.id)
const title=k=>Object.hasOwn(labels,k)?labels[k]:''
const safeTitle=v=>plain(v?.name||v?.display_name||v?.item_key||v?.key||'')
const rows=v=>Array.isArray(v)?v:[]
const at=e=>e.observed||parseTime(e.created_at||e.at)||0
const method=(body,path)=>body.mode||body.action||body.channel||path
const stampCN=n=>new Date(n+28800000).toISOString().slice(0,19).replace('T',' ')
let counter=0,latest=[],lastPoll=0
export function sourceName(e){
  const v={action:'本人回执',observation:'快照变化',journal:'本地回执',practice:'演练回执',chronicle:'天道纪事'}
  return (Object.hasOwn(v,e.source)?v[e.source]:'天道事件')+(e.failed?' · 未成':e.pending?' · '+(e.waitLabel||'待结算'):'')+(!e.source?' · #'+e.id:'')
}
export function journalTitle(e){return e.title||title(e.body?.mode)||title(e.body?.action)||title(e.path)||''}
function publish(ev,live=true){
  events([ev],live)
}
function harvestNews(d){
  const [kind,title]=d.empty?['harvest_empty','采集扑空']:
    d.interrupted||d.busted?['harvest_interrupted',d.busted?'采集失手':'采集中断']:
    isFailure(d)?['harvest_failed','采集受阻']:['harvest_finished','采收完成']
  const got=harvestStacks(d).map(({item,qty})=>{
    const name=limit(safeTitle(item),22)
    return name&&(name+(qty!=null?' ×'+qty:''))
  }).filter(Boolean)
  if(!d.empty&&Number.isFinite(d.stones_minted)&&d.stones_minted>0)got.push('灵石+'+d.stones_minted)
  return {kind,title,summary:[title,...got].join(' · ')}
}
function roomName(id,state=S.d){
  return id?safeTitle(rows(state?.here?.places).find(p=>p.id===id)||rows(S.world.places).find(p=>p.id===id)):''
}
function gatheringPlace(job,previous){
  // A completion may outlive the pool. Carry over its identity only on
  // the same job, never just because one job ended and another appeared.
  const was=previous?.gathering
  const same=job.job_id!=null&&was?.job_id===job.job_id
  const id=job.pool_id||job.target_id||(same&&(was.pool_id||was.target_id))
  if(!id)return job
  const pool=rows(S.d.here?.pools).find(p=>p.id===id)||rows(previous?.here?.pools).find(p=>p.id===id)
  const old=same&&(was.pool_id||was.target_id)===id?was:null
  const name=job.pool_name||safeTitle(pool)||old?.pool_name
  const resource=job.resource||pool?.resource||old?.resource
  return {...job,pool_id:id,...name&&{pool_name:name},...resource&&{resource}}
}
function describe(path,body,data,failed,request={},origin){
  if(path==='take'&&!inProgress(data)&&!data.picked&&!data.vault_id&&
    (data.stock_left!=null||data.stones_minted!=null||data.plain_item||data.interrupted||data.busted||data.empty||
      data.action==='harvest'&&(data.item&&!data.work_sec||data.item?.gained_qty!=null||data.failed))){
    const {title,summary}=harvestNews(failed?{...data,failed:true}:data)
    return {title,summary}
  }
  const dest=body.dest
  const exit=path==='move'&&dest==='out',enter=path==='move'&&!exit&&(String(dest||'').startsWith('pl_')||!!data.inside&&!data.via_portal)
  const mode=method(body,path)
  const study=path==='train'&&body.action==='study'&&!body.manual_id&&!data.manual_id&&!data.manual_name&&!data.manual
  const name=request.label||(exit?'离开':enter?'入室':study?(Object.values(body.mats||{}).some(n=>n>0)?'观物参悟':'观天地'):title(mode)||title(path)||'行令')
  const item=rows(S.d.bag).find(x=>x.id===(body.base||body.item_id))
  const host=path==='use'&&body.mode==='inscribe'&&body.host_id
  const marked=host&&(host==='self'?'自身':safeTitle(rows(S.d.bag).find(x=>x.id===host)||rows(S.d.here?.pools).find(x=>x.id===host)))
  const target=body.target_id||body.to||body.pool_id||body.partner_id||body.allow_add||body.allow_remove
  const noun=path==='move'?(exit?data.room_name||'场所':data.room_name||S.world.zones?.[dest]?.name||roomName(dest)||data.zone_name):
    path==='say'?'':path==='train'&&data.manual_name?data.manual_name:
    path==='build'&&body.kind==='manage'?roomName(body.name):
    marked||safeTitle(data.item)||safeTitle(item)||safeTitle(origin)||safeTitle(rows(S.d.here?.pools).find(p=>p.id===target))||S.names.get(target)
  const note=path==='say'?'':data.note||data.summary||data.reason||data.message
  const extra=workFacts(path,data).map(([k,v])=>k+' '+v)
  const active=path==='make'&&workLots(data.forming).find(x=>x.remaining!==0)
  const wait=request.pending?(request.offer?'待签收':'待交割'):active?lotTitle(active.role):inProgress(data)?'已受理，待结算':''
  const facts=[name,noun&&limit(noun,25),failed?'未成':wait||(data.won===true?'胜出':data.succeeded===true?'成功':''),
    typeof note==='string'?limit(note,90):'',Number.isFinite(data.qty)&&!wait&&!failed?'×'+data.qty:'',...extra].filter(Boolean)
  return {title:name,summary:facts.join(' · '),...!failed&&wait&&(request.pending||active)&&{waitLabel:wait}}
}
// Keep the scene at the instant of the receipt. A later trip should not move a saved performance.
function setting(data={},path='',body={},failed=false){
  const zone=data.zone
  const arrival=!failed&&path==='move'&&!inProgress(data)
  const dest=arrival?body.dest:''
  const id=value=>typeof value==='string'?value:typeof value?.id==='string'?value.id:''
  // An empty destination is not an empty room. Most observations have
  // no movement request at all, so preserve their actual indoor setting.
  const room=dest?(rows(S.world.places).find(x=>x.id===dest)||rows(S.d.here?.places).find(x=>x.id===dest)||
    (String(dest).startsWith('pl_')?dest:undefined)):undefined
  const zone_id=id(data.round_report?.zone_id)||id(zone)||id(data.zone_id)||
    room?.zone_id||(dest&&Object.hasOwn(S.world.zones||{},dest)?dest:S.zone)
  const moved=zone_id!==S.zone||dest==='out'||!!(arrival&&dest&&Object.hasOwn(S.world.zones||{},dest))
  const where=zone?.inside??data.inside??room??(moved?'':S.d.zone?.inside)
  const inside=id(where)
  return {zone_id,inside,inside_kind:where?.kind||zone?.inside_kind||
    (inside&&S.d.zone?.inside===inside&&S.d.zone.inside_kind)||
    rows(S.world.places).find(p=>p.id===inside)?.kind||rows(S.d.here?.places).find(p=>p.id===inside)?.kind||'',sky_phase:S.phase}
}
// Keep just the pictured objects, not a copy of the inventory, property,
// person or trade. A later replay may run after these objects have moved.
function pictureProps(path,b){
  if(!['give','trade','build','make','use','train'].includes(path))return []
  const refs=[b.item_id,b.base,b.root_id,b.host_id,rows(b.my_items)[0]?.item_id,
    ...Object.keys(b.mats||{}).filter(k=>k.startsWith('@')).map(k=>k.slice(1))]
  if(path==='build'&&b.kind==='manage')refs.push(b.name,b.link_id)
  const here=S.d.here,props=[]
  for(const key of new Set(refs)){
    if(!key||['self','stones','off'].includes(key))continue
    const bag=rows(S.d.bag).find(x=>x.id===key)
    const array=rows(here?.arrays).find(x=>(x.id||x.item_id)===key)
    const value=bag||array||rows(here?.pools).find(x=>x.id===key)||
      rows(here?.places).find(x=>x.id===key)||rows(S.world.places).find(x=>x.id===key)
    if(value)props.push({id:key,name:limit(safeTitle(value),50),key:value.key||value.item_key,
      type:value.type,kind:value.kind,...bag&&{inBag:true},...array&&{array:true}})
  }
  return props
}
// An acceptance order can contain only the proposal ID and the modality.
// Preserve the two participants while that exact proposal is still visible.
// Its *old* status must not turn a later settlement back into an invitation.
function tradeParties(b){
  if(b.action!=='accept'||!b.trade_id||!(b.soul||b.heal||b.inscribe))return
  const pending=S.d.pending
  const t=[...rows(pending?.trades),...rows(pending)].find(t=>(t?.id||t?.trade_id)===b.trade_id)
  if(!t||t.stale||['soul','heal','inscribe'].some(k=>!!t[k]!==!!b[k]))return
  const party_a=t.party_a||t.from_id||t.from,party_b=t.party_b||t.to_id||t.to
  if(party_b!==S.me.id||!party_a||typeof party_a!=='string')return
  return {party_a,party_b,...b.soul&&typeof t.vessel_id==='string'&&{vessel_id:t.vessel_id}}
}
on('receipt',({id,path,body={},data={},failed,demo,origin})=>{
  if(id!==S.me.id||!S.playing||body.preview||!path||path.startsWith('account/')||path==='messages/read')return
  const t=Date.now(),mode=method(body,path)
  const rejected=!!failed
  if(path!=='take'||!origin?.id||origin.id!==body.target_id||!['ground','array','vault','pool','place'].includes(origin.kind))origin=undefined
  const request=workIntent(path,body,data,path,origin)
  failed=!!(rejected||request.denied||isFailure(request.pending?{...data,pending:true}:data)||path==='take'&&data.empty)
  // Never copy message content, recipient lists or private notes into a public event view.
  const talk=path==='say'
  // Keep the old doorway on exit. The detail snapshot afterwards only
  // describes the street, and a replay may be viewed in another district.
  if(path==='move'&&body.dest&&!data.room_name){
    const room=body.dest==='out'?S.d.zone?.inside:body.dest
    const name=room&&roomName(room)
    if(name)data={...data,room_name:name}
  }
  if(path==='train'&&!data.manual_name&&(body.manual_id||data.manual_id)){
    const key=body.manual_id||data.manual_id
    const book=rows(S.d.me_detail?.manuals).find(x=>x.id===key)||rows(S.d.manuals).find(x=>x.id===key)
    const name=safeTitle(data.manual)||safeTitle(book)
    if(name)data={...data,manual_name:name}
  }
  const workProps=pictureProps(path,body)
  const parties=path==='trade'&&tradeParties(body)
  const event={id:'receipt-'+t+'-'+(++counter),at:stampCN(t),observed:t,actor_id:id,...setting(data,path,body,failed),
    kind:path+(mode&&mode!==path?'_'+mode:''),source:demo?'practice':'action',failed,pending:!failed&&!!(request.pending||inProgress(data)),
    ...origin&&{origin},...workProps.length&&{workProps},...parties&&{parties},
    path,body:talk?{channel:body.channel}:body,rejected,result:talk?{}:data,...describe(path,body,data,failed,request,origin)}
  if(!talk&&body.target_id&&!String(body.target_id).includes(','))event.target_id=body.target_id
  if(!talk&&receiptRound(event)&&S.d.combat?.id)event.combat_id=S.d.combat.id
  if(talk&&data.message_id)event.ref={message_id:data.message_id}
  publish(event)
  emit('foley',failed?'error':'confirm')
})
function observe(kind,title,path,mode,summary,result={},live=true){
  const t=Date.now()
  publish({id:'change-'+t+'-'+(++counter),kind,actor_id:S.me.id,...setting(result),title,
    summary,source:'observation',observed:t,at:stampCN(t),path,body:{mode},result,failed:isFailure(result)||kind==='harvest_empty'},live)
}
function observeHarvest(previous,last){
  const prev=previous?.last_harvest
  if(!last||typeof last!=='object'||inProgress(last)||last.cancelled)return
  // A failed job can have a real final receipt too. Leave the original
  // outcome intact when recording it. A bare failure is not a new job.
  const identified=last.receipt_event_id!=null||last.job_id!=null||last.ended_at!=null||last.pool_id
  if(!identified&&!last.item&&!last.plain_item&&last.stones_minted==null&&last.qty==null&&!last.empty&&!last.interrupted&&!last.busted)return
  if(!newHarvest(inProgress(prev)?undefined:prev,last.failed?{...last,failed:false}:last))return
  // A world snapshot is not evidence that the *current* order picked this
  // crop. Match earlier finished work by server identity, never by timing.
  if(latest.some(e=>{
    if(e.actor_id!==S.me.id||e.path!=='take'||e.pending||e.rejected||e.kind==='harvest_started')return false
    const prior=e.result?.data||e.result
    if(!prior||inProgress(prior)||!(prior.item||prior.plain_item||prior.stones_minted!=null||prior.stock_left!=null||
      prior.interrupted||prior.empty||prior.busted||prior.failed))return false
    for(const key of ['receipt_event_id','job_id','ended_at']){
      if(prior[key]!=null&&last[key]!=null)return String(prior[key])===String(last[key])
    }
    return false
  }))return
  const {kind,title,summary}=harvestNews(last)
  observe(kind,title,'take','harvest',summary,gatheringPlace(last,previous),!document.hidden)
}
function observeReady(previous,current){
  if(!previous||!current)return
  const prior=workLots(previous)
  for(const lot of workLots(current)){
    if(!lot.id||lot.remaining!==0)continue
    const same=other=>other?.id===lot.id&&other.role===lot.role&&
      (!other.item_key||!lot.item_key||other.item_key===lot.item_key)&&
      (other.ready_at==null||lot.ready_at==null||other.ready_at===lot.ready_at)
    if(!prior.some(x=>same(x)&&x.remaining>0))continue
    if(lot.ready_at!=null&&latest.some(e=>e.kind==='make_ready'&&e.actor_id===S.me.id&&same(e.result?.lot)))continue
    const title=lotTitle(lot.role,true),piece=rows(S.d.bag).find(x=>x.id===lot.id)
    observe('make_ready',title,'make','ready',[title,safeTitle(piece)].filter(Boolean).join(' · '),{lot},!document.hidden)
  }
}
function detailChange(previous,before){
  const old=previous?.me_detail||{},now=S.self||{},d=S.d
  if(!before?.id||!S.initial||before.id!==S.me.id)return
  const delta=stockChanges(previous,d)
  if(delta.length){
    const t=Date.now()
    const row={id:'inventory-'+t+'-'+(++counter),actor_id:S.me.id,kind:'inventory_delta',source:'observation',delta,
      observed:t,at:stampCN(t),title:delta.every(d=>d.label.endsWith(' · 参悟'))?'参悟变化':'随身变化',
      summary:delta.map(d=>d.label+' '+d.metric).join('，'),...setting()}
    events([row],false);emit('delta',row)
  }
  observeHarvest(previous,d.last_harvest)
  observeReady(previous?.forming,d.forming)
  if(document.hidden)return
  const covered=(path,act)=>latest.some(e=>['practice','action'].includes(e.source)&&
    !e.failed&&!e.pending&&e.path===path&&Date.now()-at(e)<4200&&(!act||(e.body?.action||e.body?.mode)===act))
  const report=eventRound(d),prior=eventRound(previous)
  if(report&&JSON.stringify(report)!==JSON.stringify(prior)){
    const combat_id=report.combat_id||report.id||d.combat?.id||previous?.combat?.id
    observe('battle_round','回合结算','fight','round',report.summary||('第 '+(report.round??'—')+' 轮 · 交锋回执'),{round_report:report,combat_id})
  }
  const from=previous?.zone?.inside||'',to=d.zone?.inside||''
  const sameZone=!!d.zone?.id&&previous?.zone?.id===d.zone.id
  if(!covered('move')&&(previous?.zone?.id!==d.zone?.id||from!==to)){
    const door=sameZone&&from!==to
    const mode=door?(to?'in':'out'):'move'
    const label=door?(to?'入室':'离开'):'抵达'
    const name=to?roomName(to)||(sameZone&&roomName(to,previous)):door?roomName(from,previous)||roomName(from):''
    const result={zone_name:d.zone?.name}
    if(door){result.room_id=to||from;result.room_name=name}
    observe('move',label,'move',mode,label+' '+(name||(door?'场所':d.zone?.name||where())),result)
  }
  if(d.combat?.id&&d.combat.id!==previous?.combat?.id&&!covered('fight')&&!d.combat.last_round)
    observe('battle_started','交锋','fight',d.combat.source||'fight','身陷交锋 · 第 '+(d.combat.round||1)+' 轮',{combat:d.combat})
  if(!previous?.gathering&&d.gathering){
    const job=d.gathering.job_id
    const acknowledged=job!=null&&latest.some(e=>e.path==='take'&&!e.failed&&e.pending&&
      (e.result?.gathering?.job_id??e.result?.job_id)===job)
    if(!acknowledged){
      const gathering=gatheringPlace(d.gathering)
      observe('harvest_started','采集中','take','gather','开始采集 '+(gathering.pool_name||safeTitle(gathering)),{gathering})
    }
  }
  if(!!before.cult!==!!S.me.cult&&!covered('train',S.me.cult?'meditate':'stop')){
    const label=S.me.cult?'开始打坐':'结束打坐'
    observe('train_'+(S.me.cult?'meditate':'stop'),label,'train',S.me.cult?'meditate':'stop',label)
  }
  if(before.realm&&S.me.realm&&before.realm!==S.me.realm)
    observe('realm_change','境界变化','train','realm',before.realm+' → '+S.me.realm)
  else if(!before.bn&&S.me.bn)observe('bottleneck_reached','抵达瓶颈','train','bottleneck','修为已达瓶颈')
  if(before.guarding!==S.me.guarding&&(before.guarding||S.me.guarding)&&!covered('fight','guard'))
    observe('fight_guard','护卫','fight','guard',S.me.guarding?'护卫 '+identity(S.me.guarding):'解除护卫',{guarding:S.me.guarding||false,target_id:S.me.guarding||before.guarding})
  if(old.craft_xp&&now.craft_xp){
    const arts={alchemy:'炼丹',forging:'炼器',talisman:'制符',research:'研习',building:'营造',array:'阵法',gardening:'药圃',husbandry:'驯养'}
    for(const [k,v] of Object.entries(now.craft_xp)){
      const pre=old.craft_xp[k]
      if(Number.isFinite(pre)&&Number.isFinite(v)&&v>pre&&Object.hasOwn(arts,k))
        observe('skill_change',arts[k]+'精进','skill',k,arts[k]+' '+pre+' → '+v,{xp_after:v},false)
    }
  }
  const was=new Set(rows(previous?.bag).filter(x=>x.eq).map(x=>x.id))
  for(const it of rows(d.bag))if(it.eq&&!was.has(it.id)&&!covered('use','equip'))
    observe('use_equip','穿戴','use','equip','装备 '+safeTitle(it),{item:it})
}

const caught=new Map()
let daily=null,tracking=false,busy=false,nightError='',hours=24
const rail=btn('watch-action','查看本人的行动',()=>{
  if(S.d.combat&&S.playing)emit('play',{tab:'battle'})
  else emit('panel',{key:'events',group:'me'})
})
rail.id='watch-action'
rail.hidden=true
const badge=h('span','track-seal'),line=h('b',''),time=h('small','')
rail.replaceChildren(badge,h('span','track-info',line,time))
function timeleft(v,until){
  const base=S.playing?pilot.current()?.updated:S.readAt
  if(!(until||base&&v!=null&&Number.isFinite(+v)))return ''
  const left=Math.max(0,Math.ceil(((until||base+v*1000)-Date.now())/1000))
  return left?left>90?Math.floor(left/60)+' 分 '+left%60+' 秒':left+' 秒':'待核实'
}
function interval(ms){
  return ms>24*3600e3?'前日':ms>3600e3?Math.floor(ms/3600e3)+' 小时前':ms>60e3?Math.floor(ms/60e3)+' 分钟前':ms<5e3?'刚刚':Math.floor(ms/1000)+' 秒前'
}
function render(){
  const {combat:c,gathering:g,dismantling:d,preparing_org:p}=S.d,m=S.me
  const latestRow=latest[0],earlier=latestRow&&at(latestRow),age=Date.now()-earlier
  if(!m?.id||S.guest||!S.initial){rail.hidden=true;return}
  const pack=(stamp,what,note,kind='',description=note)=>{
    rail.hidden=false
    if(rail.dataset.mode!==kind)rail.dataset.mode=kind
    if(badge.textContent!==stamp)badge.textContent=stamp
    if(line.textContent!==what)line.textContent=what
    if(time.textContent!==note)time.textContent=note
    rail.title=plain(description)+(c&&S.playing?' · 点此应战':' · 查看我的江湖剧场')
    rail.setAttribute('aria-label',what+' · '+rail.title)
  }
  const used=[c,g,d,p].find(x=>!!x)
  if(used){
    const t=timeleft(used.remaining,c&&S.playing&&pilot.current()?.battleUntil)
    const text=c?(c.submitted?'已出招':'交锋中')+(c.round!=null?' · 第 '+c.round+' 轮':''):g?'采集中':d?'拆除中':'开宗筹备中'
    return pack(c?'战':g?'采':d?'拆':'宗',text,[t,c?c.submitted?'等待结算':S.playing?'立即应战':'等待回合':safeTitle(used)].filter(Boolean).join(' · ')||'等待进度',c?'battle':'pending')
  }
  if(m.body_dead)return pack('魂',m.spirit_vessel?'器灵寄身':'残魂',m.spirit_vessel?.name||'查看我的历程')
  if(m.trial)return pack('劫','冲关中','等待天道回执','pending')
  if(latestRow&&earlier&&age>=-2000&&age<60000){
    const summary=plain(latestRow.summary||latestRow.kind)
    return pack('近',limit(summary,19),interval(age)+' · '+sourceName(latestRow),latestRow.failed?'fail':'event',summary)
  }
  if(m.bn)return pack('境','已至瓶颈','查看我的历程','pending')
  if(m.cult)return pack('静','正在打坐',[m.rate_h?('每时 '+m.rate_h):'',S.d.zone?.name].filter(Boolean).join(' · ')||'修行中')
  if(m.guarding)return pack('护','护卫中',limit(identity(m.guarding),15))
  const lots=workLots(S.d.forming)
  const piece=lots.find(x=>x.remaining===0)||lots[0]
  if(piece)return pack('制',lotTitle(piece.role,piece.remaining===0),
    [piece.remaining===0?'可取回':timeleft(piece.remaining),lots.length>1?lots.length+' 件':''].filter(Boolean).join(' · '),'pending')
  if(latestRow&&earlier&&age>=0&&age<86400e3)return pack('迹',limit(latestRow.summary||latestRow.kind,19),interval(age)+' · '+sourceName(latestRow),'history',latestRow.summary)
  rail.hidden=true
}
export function attachWatch(el){el.append(rail);render()}
async function journal(){
  if(!localJournal||document.hidden||tracking||!S.initial||!S.epoch||!S.me.id||S.guest||S.playing)return
  const id=S.me.id,epoch=S.epoch,serial=S.identitySerial
  const ctrl=new AbortController(),guard=setTimeout(()=>ctrl.abort(),4200)
  tracking=true
  try{
    const resp=await fetch('/api/performance',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:ctrl.signal})
    if(!resp.ok)return
    const {data}=await resp.json()
    if(S.playing||S.identitySerial!==serial||S.me.id!==id||S.epoch!==epoch||data?.actor!==id||data?.epoch!==epoch)return
    const t=Date.now()
    const archive=[],playNow=[]
    for(const r of rows(data.rows).sort((a,b)=>a.observed-b.observed)){
      if(!r.id||!Number.isFinite(r.observed)||r.observed>t+3500||!Object.hasOwn(labels,r.path))continue
      const seen=caught.get(r.id),fingerprint=JSON.stringify(r)
      if(seen===fingerprint)continue
      caught.set(r.id,fingerprint)
      if(caught.size>300)caught.delete(caught.keys().next().value)
      // A first load or later enrichment is history, not a new notification.
      const now=!seen&&!!lastPoll&&t-r.observed<=15000&&r.observed>=lastPoll-1800
      const other=latest.find(v=>v.path===r.path&&v.source!=='journal'&&Math.abs(at(v)-r.observed)<4500)
      const result={...r.values,failed:r.failed,pending:r.pending}
      if(typeof r.guarding==='boolean')result.guarding=r.guarding
      const kind=result.outcome||r.path+(r.mode?'_'+r.mode:'')
      const ev={...r,actor_id:id,kind,source:'journal',at:stampCN(r.observed),body:{mode:r.mode},result}
      if(now&&!other&&!(r.path==='fight'&&r.abstract))playNow.push(ev)
      else archive.push(ev)
    }
    if(archive.length)events(archive,false)
    if(playNow.length)events(playNow,true)
    lastPoll=t
  }catch{}finally{tracking=false;clearTimeout(guard)}
}
const translation={events:'江湖诸事',note:'纪要',ancient_realm:'上古遗迹',at:'时间',version:'版本',world_epoch:'纪元',hours:'时段',total:'合计',title:'名目',id:'编号',summary:'摘要',entry_zone:'入口',kind:'类别',zone_id:'地域',actor_id:'道友',target_id:'涉及',count:'次数',name:'名号',by_kind:'分类',breakthroughs:'破境',deaths:'陨落',orgs:'宗门',items:'物品',statistics:'统计',top:'榜首',players:'群英',firsts:'首获',trades:'交易',rumors:'见闻'}
const translated=k=>Object.hasOwn(translation,k)?translation[k]:k
function record(val,level=0){
  if(val==null)return h('small','','未公布')
  if(typeof val!=='object')return h('span','',plain(val))
  if(level>6)return h('span','',plain(JSON.stringify(val)))
  const node=h('div','daily-data')
  for(const [key,v] of Object.entries(val)){
    if(!v||typeof v!=='object'){
      node.append(h('p','',h('small','',translated(key)),h('span','',plain(v??'—'))))
      continue
    }
    const group=h('details','',h('summary','',Array.isArray(val)?limit(v.summary||v.name||v.title||v.kind||'#'+(+key+1),42):translated(key)+(Array.isArray(v)?' · '+v.length:'')))
    group.addEventListener('toggle',()=>{if(group.open&&group.childElementCount===1)group.append(record(v,level+1))})
    node.append(group)
  }
  return node
}
export function chronicle(){
  if(!S.playing)return h('div','watch-guide',localJournal?'汇集天道事件、快照变化与近一天可见的本地行动。':'汇集天道事件与快照变化。',' 点击条目回演。')
  const header=h('div','watch-guide',h('b','','星枢日报'))
  const opts=h('select','')
  opts.setAttribute('aria-label','日报时段')
  for(const n of [1,6,12,24,48,72]){const option=h('option','',n+' 小时');option.value=n;option.selected=n===hours;opts.append(option)}
  opts.addEventListener('change',()=>{hours=+opts.value})
  const query=btn('chip','查阅日报',async()=>{
    if(busy)return
    const role=pilot.current(),serial=S.identitySerial
    if(!role)return
    busy=true;query.disabled=true
    const here=()=>role===pilot.current()&&serial===S.identitySerial
    nightError=''
    try{
      const at=hours,packet=await pilot.read(role.id,'chronicle',{hours:at})
      if(!here())return
      daily={data:packet,hours:at}
      events(rows(packet?.events).map(e=>({...e,source:'chronicle'})),false)
    }catch(e){if(here())nightError=plain(e.message)||'暂无日报'}finally{if(here()){busy=false;emit('history',{daily:true})}}
  },busy?'查阅中':'查阅')
  query.disabled=busy
  header.append(opts,query)
  if(nightError)header.append(h('span','',nightError))
  if(daily)header.append(h('details','journal-details',h('summary','',daily.hours+' 小时纪要 · 展开'),record(daily.data)))
  return header
}
function ownHistory(){
  latest=S.events.filter(e=>e.kind!=='inventory_delta'&&who(e)).slice(0,70)
  render()
}
on('me',({previous,before})=>{detailChange(previous,before);if(before?.id)render();else ownHistory()})
on('ready',()=>{render();void journal()})
on('history',ownHistory)
on('reset',()=>{
  lastPoll=0;daily=null;nightError='';busy=false
  caught.clear();latest=[];rail.hidden=true;line.textContent=time.textContent=''
})
setInterval(()=>{if(!document.hidden)render()},1000)
if(localJournal){setInterval(journal,3500);document.addEventListener('visibilitychange',journal)}
