import {judgeRound,missedHit,outcomeTitle,perspective,reportedBeast,stoneLocation} from './battleReport.js'
import {eventRound,receiptRound,encounterEvidence,workEvidence} from './eventLedger.js'
import {unsuccessful,refused,inProgress,burst,workFacts,harvestStacks,workIntent,workLots} from './settlement.js'
// Translate trusted *fields* to stage directions. Message bodies, narration and
// names are never used to infer a victory, a target, a spell, or the next action.
const map=(family,verb,entries)=>Object.fromEntries(Object.entries(entries).map(([mode,title])=>
  [[verb,mode].filter(Boolean).join('_'),{family,verb,mode,label:title}]))
const sites={
  stele:['石碑','props0'],portal:['星门','props1'],cave:['洞府','props2'],room:['静室','props2'],
  garden:['药圃','props3'],hall:['山门','props8'],venue:['会馆','town3'],org:['宗门','props8']
}
export const siteArt=kind=>typeof kind==='string'&&Object.hasOwn(sites,kind)?sites[kind][1]:''
const actions={
  ...map('train','train',{general:'修行',meditate:'凝神入定',stop:'收功',temper:'淬体',study:'参悟',equip:'运转功法',forget:'散去功法',
    impart:'传功',test_root:'测灵根',create_manual:'自创功法',reincarnate:'转世',breakthrough:'破境'}),
  ...map('use','use',{auto:'用物',equip:'穿戴',unequip:'卸下',eat:'服用',array:'布阵',refuel:'为阵续灵',trap:'设伏',inscribe:'落纹',erase:'抹纹',soul:'寄魂'}),
  ...map('forge','make',{brew:'炼丹',forge:'炼器',refine:'精炼',talisman:'制符',breed:'蕴灵育种',copy:'抄录',ready:'工序就绪'}),
  ...map('battle','fight',{spar:'切磋',guard:'援护',defend:'守御',hunt:'猎妖',tame:'驯妖',rob:'劫掠',kill:'斩杀',siphon:'汲取',seize:'夺舍',
    sacrifice:'燃寿',pounce:'扑击',move:'突围',use:'用物',timeout:'未及出招',attack:'进攻',strike:'进击',escape:'突围',chase:'追击'}),
  ...map('trade','trade',{offer:'发起面交',accept:'应交易',settled:'交割',cancel:'取消面交',npc_buy:'买入',npc_sell:'卖出'}),
  ...map('market','contract',{offer:'发布契约',accept:'承接契约',bid:'出价',claim:'领取',settle:'结算',cancel:'撤销契约'}),
  ...map('build','build',{org:'立门',plot:'购地',cave:'开辟洞府',room:'建静室',garden:'辟药圃',hall:'建山门',venue:'建会馆',portal:'立星门',stele:'立碑',manage:'整修',demolish:'拆除',link:'通阵路',access:'变更通行'}),
  ...map('sect','join',{join:'入门',leave:'离宗',retract:'撤回拜帖',approve:'接引',reject:'谢绝',open:'开山',review:'审核',grant:'授职',
    transfer:'传位',elect:'推举',unelect:'撤回推举',steward:'任掌柜',dismiss:'卸任',kick:'逐出',deposit:'存入公库',withdraw:'支取公库'}),
  ...map('letter','say',{room:'同地传音',dm:'传音',org:'同门飞简',board:'布告',anonymous_dm:'无名私信',anonymous_board:'无名布告'}),
  ...map('world','account',{rename:'更改道号',profile:'整理道籍',limit:'调整限额','bind-code':'生成暗号','bind-owner':'绑定道籍',register:'入界'}),
  ...map('move','move',{'':'赶路',out:'离开',in:'入室',portal:'星门传送',arrive:'抵达'}),
  ...map('harvest','take',{'':'采集',ground:'拾取',vault:'提取',array:'收阵',retrieve:'取用',mine:'采矿',harvest:'采收',finished:'完工',started:'开采',interrupted:'采集受阻',empty:'扑空'}),
  ...map('gift','give',{'':'交付',vault:'存入',ground:'放下',gift:'赠礼',receive:'收礼',heal:'渡气疗伤'}),
  ...map('sight','look',{'':'观照',probe:'神识探查',inspect:'鉴定',plan:'推演'}),
  ...map('battle','combat',{open:'交锋',end:'交锋落幕',round:'交锋回合',ambush:'妖袭',array:'杀阵触发',trap:'机关触发',escape:'突围',death:'身陨',counter:'反击',surrender:'退败',stolen:'失窃',aim:'行招'}),
  ...map('soul','soul',{enter:'寄魂入器',leave:'离器',expel:'震出器灵',reincarnate:'轮回',seize:'夺舍',impart:'隔空传法',death:'身陨'}),
  ...map('break','break',{through:'破境',bottleneck:'瓶颈',trial:'渡劫'}),
  ...map('smoke','smoke',{burst:'炸炉',broken:'工具损坏'}),
  ...map('rift','rift',{open:'秘境现世',close:'秘境消散',enter:'踏入秘境',surge:'异象升腾'}),
  ...map('world','entry',{make:'造物',build:'营建',contract:'契约进展',join:'宗门事务',trade:'交易'}),
  ...map('world','world',{event:'见闻',update:'天道更迭',pay:'缴税',complete:'竣工',guard:'护卫',unguard:'解除护卫',realm:'境界变化',skill:'技艺精进'})
}
const aliases={
  face_give:'give_gift',gift:'give_gift',give_received:'give_receive',receive:'give_receive',take_item:'take_retrieve',collect:'take',transfer:'give',donate:'give',guard:'world_guard',
  meditation:'train_meditate',meditation_started:'train_meditate',meditation_stopped:'train_stop',meditation_finished:'train_stop',meditation_interrupted:'train_stop',tempering:'train_temper',manual_studied:'train_study',
  manual_imparted:'train_impart',manual_created:'train_create_manual',manual_forgotten:'train_forget',manual_equipped:'train_equip',
  harvest:'take_harvest',harvest_finished:'take_finished',harvest_started:'take_started',harvest_interrupted:'take_interrupted',harvest_empty:'take_empty',
  breakthrough:'break_through',breakthrough_failed:'break_through',ascend:'break_through',tribulation:'break_trial',tribulation_failed:'break_trial',bottleneck_reached:'break_bottleneck',
  train_breakthrough:'break_through',train_reincarnate:'soul_reincarnate',reincarnate:'soul_reincarnate',soul:'soul_enter',use_soul:'soul_enter',leave:'soul_leave',
  spirit_expelled:'soul_expel',spirit_impart:'soul_impart',soul_seized:'soul_seize',seize_backfired:'soul_seize',spirit_probe:'look_probe',soul_probe:'look_probe',
  death:'soul_death',lifespan_expired:'soul_death',qi_infusion:'give_heal',qi_infusion_received:'give_heal',soul_imparted:'soul_impart',
  stealth:'look_probe',inspect:'look_inspect',looked:'look',train:'train_study',move_finished:'move_arrive',moved:'move',
  array_triggered:'combat_array',trap_triggered:'combat_trap',array_broken:'smoke_broken',array_placed:'use_array',
  beast_ambush_killed:'combat_death',beast_ambush_repelled:'combat_counter',beast_ambush_defeated:'combat_surrender',beast_overreach_killed:'combat_death',
  beast_ambush:'combat_ambush',pk_robbery:'fight_rob',pk_killed:'combat_death',pk_kill_countered:'combat_counter',siphon_attack:'fight_siphon',
  pounce:'fight_pounce',attack:'fight_attack',harm:'fight_attack',attack_countered:'combat_counter',combat_started:'combat_open',combat_ended:'combat_end',
  battle_open:'combat_open',battle_started:'combat_open',battle_end:'combat_end',battle_round:'combat_round',fight_round:'combat_round',combat_finished:'combat_end',round_report:'combat_round',fight:'combat_aim',
  make_alchemy:'make_brew',make_forging:'make_forge',train_realm:'world_realm',realm_change:'world_realm',skill_change:'world_skill',
  version_update:'world_update',secret_realm_opened:'rift_open',secret_realm_closed:'rift_close',secret_realm_entered:'rift_enter',
  trade_accepted:'trade_accept',trade_cancelled:'trade_cancel',trade_canceled:'trade_cancel',trade_offered:'trade_offer',trade_completed:'trade_settled',
  contract_opened:'contract_offer',contract_offered:'contract_offer',contract_accepted:'contract_accept',contract_claimed:'contract_claim',contract_settled:'contract_settle',contract_cancelled:'contract_cancel',
  trade:'trade_offer',contract:'contract_offer',building_finished:'world_complete',build_finished:'world_complete',construction_finished:'world_complete',construction_completed:'world_complete',
  org_joined:'join_join',org_left:'join_leave',org_created:'build_org',org_invitation:'join_open',vault_theft_alert:'combat_stolen',
  mail_in:'say_dm',mail_out:'say_dm',messages_read:'say_dm',tool_broken:'smoke_broken',misfire:'smoke_burst',backfire:'smoke_burst',
  alchemy:'make_brew',craft:'make_forge',forged:'make_forge',brew:'make_brew',make:'make_forge',use:'use_auto',equip:'use_equip',unequip:'use_unequip',
  train_manual:'train_equip',take_pickup:'take_ground',give_deposit:'give_vault',look_target:'look_inspect',say:'say_room'
}
const families=[
  [/^say_|message|^mail/,'say_dm'],[/^give|gift|donat/,'give'],[/^secret_realm|^rift|anomaly/,'rift_surge'],
  [/^beast_(ambush|siege|attack|overreach|raid)|^ambush/,'combat_ambush'],[/^combat|^battle|^pk|^pvp|^duel|^robbery|^attack|^raid/,'combat_open'],
  [/^hunt|^beast_hunt/,'fight_hunt'],[/^tame|^beast_tame/,'fight_tame'],[/theft|stolen|robbed/,'combat_stolen'],[/^soul|^spirit_vessel/,'soul_enter'],
  [/^harvest|^gathe|^collect/,'take_harvest'],[/^move|^travel/,'move'],[/^portal/,'move_portal'],[/^move_in|^enter/,'move_in'],[/^exit/,'move_out'],
  [/probe|inspect|^sense/,'look_probe'],[/^breakthrough|^ascend|tribulat/,'break_through'],[/^bottleneck/,'break_bottleneck'],
  [/furnace_(explo|blast)|^(craft|make|forge|alchem).*?(explo|blast)/,'smoke_burst'],
  [/^alchem|^pill|^furnace/,'make_brew'],[/^relic|^forge|^make|^craft|treasure/,'make_forge'],
  [/^contract|^auction|^bid/,'contract_offer'],[/^trade/,'trade_offer'],[/^org|^join/,'join_join'],[/^place|^build/,'build_manage'],
  [/tax|upkeep/,'world_pay'],[/^array/,'use_array'],[/^trap/,'use_trap'],[/^equip/,'use_equip'],[/^guard/,'world_guard']
]
const str=x=>typeof x==='string'?x.slice(0,128):''
const rec=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{}
const rows=x=>Array.isArray(x)?x.filter(v=>v&&typeof v==='object'):[]
const first=(...values)=>values.find(v=>v!==undefined&&v!==null&&v!=='')
const scalar=x=>Number.isFinite(x)?x:undefined
const plural=v=>Array.isArray(v)?v:typeof v==='string'&&v?v.split(','):[]
const truth=x=>typeof x==='boolean'?x:undefined
// A failed action can still contain an explicit hit. Judge the action
// separately from its individual contacts and from the winner of the round.
const failedAction=x=>x.failed===true||x.success===false||x.succeeded===false||x.ok===false||x.rejected===true
const failedDevice=x=>failedAction(x)||!!x.dud||x.triggered===false
const id=x=>str(typeof x==='string'?x:x?.id)
const lookup=(table,k)=>Object.hasOwn(table,k)?table[k]:null
export const castName=x=>str(x?.display_name_ugc?.text)||str(x?.display_name)||str(x?.name)||str(x?.beast_name)||str(x?.actor_name)
const sourceOf=ev=>ev.origin?.id&&ev.origin.id===ev.body?.target_id&&
  ['array','ground','vault','pool','place'].includes(ev.origin.kind)?ev.origin:undefined
const facts=ev=>{
  const root=rec(ev.result)
  const data={...rec(ev.ref),...rec(root.data||root)}
  // Some abbreviated work receipts carry the outcome one level down.
  // Fight receipts have their own per-participant resolution below.
  const key=str(ev.path).replace(/^\/?(?:api\/)?/,'')||str(ev.kind).split('_')[0]
  if(!/^(take|harvest|collect|make|forge|craft|brew|alchemy|train|breakthrough|meditation|tribulation|build|building|construction|trade|contract|join|give|gift|face|manual|use)$/.test(key))return data
  const result={...data,...rec(data.result),...rec(data.receipt)}
  if(ev.pending||inProgress(root)||inProgress(data))result.pending=true
  if(root.failed===true||data.failed===true||root.success===false||data.success===false)result.failed=true
  if(root.rejected===true||data.rejected===true)result.rejected=true
  if(key==='trade'){
    const request=workIntent(key,rec(ev.body),result,str(ev.kind))
    if(request.denied)result.failed=true
    if(request.pending)result.pending=true
  }
  // Only a harvest can own a last_harvest snapshot. A later pickup or a new
  // gathering job may still include the previous crop in the same packet.
  if((key==='take'||key==='harvest')&&!inProgress(result)&&!['harvest_started','take_started','take_ground','take_vault','take_array','take_item','take_retrieve'].includes(ev.kind)&&
    !result.picked&&!result.ground_id&&!result.vault_id&&!ev.body?.from&&!ev.body?.place_id&&
    !['array','ground','vault','place'].includes(sourceOf(ev)?.kind)&&!['ground','vault','started','array','retrieve'].includes(ev.body?.mode)){
    const last=result.last_harvest
    const marker=last&&['receipt_event_id','job_id','ended_at'].find(k=>result[k]!=null&&last[k]!=null)
    const matches=marker?String(result[marker])===String(last[marker]):ev.kind==='harvest_finished'||ev.kind==='take_finished'
    if(result.harvest)return {...rec(result.harvest),...result}
    if(last&&matches&&
      !result.item&&!result.plain_item&&result.stock_left==null&&result.stones_minted==null)return {...rec(last),...result}
  }
  return result
}
const commands=new Set(['train','use','fight','make','trade','contract','join','build','look','say','give','move','take'])
function direction(ev,data){
  const b=rec(ev.body), path=str(ev.path).replace(/^\/?(?:api\/)?/,'')
  const kind=str(ev.kind)
  if(ev.source==='journal'){
    if(kind==='death'||kind==='leave')return aliases[kind]
    if(ev.abstract&&path==='train')return 'train_general'
    if(!b.mode&&lookup(actions,'entry_'+path))return 'entry_'+path
  }
  if(b.preview||b.plan&&path==='move'||b.dry_run||data.preview===true)return 'look_plan'
  if(burst(data)||kind==='misfire'||kind==='backfire'||/^(?:furnace|craft|make|forge|alchem).*_(?:exploded|explosion|blast)$/.test(kind))return 'smoke_burst'
  if(kind==='tool_broken'||data.tool_broken===true&&!(data.item||data.product||data.created_item))return 'smoke_broken'
  if(path==='trade'||kind.startsWith('trade_')){
    const trade=workIntent('trade',b,data,kind)
    if(trade.intent){
      if(trade.settled&&!ev.failed&&!ev.rejected&&!unsuccessful(data))
        return {soul:'soul_enter',heal:'give_heal',inscribe:'use_inscribe'}[trade.intent]
      return trade.offer?'trade_offer':'trade_accept'
    }
  }
  if(['trade_completed','trade_settled','contract_settled','building_finished','build_finished','construction_finished',
    'construction_completed','meditation_finished','meditation_interrupted','meditation_stopped'].includes(kind))return aliases[kind]||kind
  // A command can be present without a mode in reduced receipts.
  const cmd=path||kind.split('_')[0], field=cmd==='say'?'channel':cmd==='build'?'kind':['join','train','trade','contract'].includes(cmd)?'action':'mode'
  const mode=str(b[field])||str(b.mode)||str(data[field])||str(data.mode)
  const compound=commands.has(cmd)&&mode?cmd+'_'+mode:''
  if(cmd==='fight'&&mode==='guard'){
    if(b.target_id==='stop'||data.guarding===false)return 'world_unguard'
    if(!data.round_report&&!data.combat&&!data.last_round&&!data.combat_id&&(data.guarding!=null||ev.source==='observation'))return 'world_guard'
  }
  if(cmd==='build'&&mode==='manage'){
    if(b.demolish)return 'build_demolish'
    if(b.link_id)return 'build_link'
    if(b.allow_add||b.allow_remove||b.allow_clear)return 'build_access'
  }
  if(cmd==='move'){
    if(b.dest==='out')return 'move_out'
    if(data.via_portal||b.portal_id||data.portal_id)return 'move_portal'
    if(data.inside||str(b.dest).startsWith('pl_'))return 'move_in'
  }
  if(cmd==='take'||cmd==='harvest'){
    if(data.empty||kind==='harvest_empty')return 'take_empty'
    if(data.interrupted||data.busted||kind==='harvest_interrupted'||kind==='harvest_failed'||
      data.failed&&(kind==='harvest_finished'||data.action==='harvest'))return 'take_interrupted'
    if(kind==='harvest_finished'||kind==='take_finished')return 'take_finished'
    if(kind==='harvest_started'||kind==='take_started'||data.gathering)return 'take_started'
    if(b.from||b.place_id||data.vault_id)return 'take_vault'
    if(data.picked||data.ground_id)return 'take_ground'
    const take=workIntent('take',b,data,kind,sourceOf(ev))
    if(take.intent)return 'take_'+take.intent
    if(data.stock_left!=null||data.stones_minted!=null||data.item?.gained_qty!=null||data.plain_item||
      data.action==='harvest'&&(data.completed||data.gained_qty>0||data.item&&!data.work_sec))return 'take_finished'
    if(data.action==='harvest'||data.work_sec)return 'take_started'
  }
  if(cmd==='give'&&workIntent('give',b,data).intent==='ground')return 'give_ground'
  if(cmd==='give'&&(data.vault_id||/^(pl_|org_|vault)/.test(str(b.to))))return 'give_vault'
  if(cmd==='use'&&b.mode==='auto'&&workIntent('use',b,data).intent)return 'use_auto'
  if(cmd==='use'&&b.mode==='inscribe')return 'use_inscribe'
  if(cmd==='use'&&(data.eq===false||data.equipped===false))return 'use_unequip'
  if(cmd==='use'&&(data.eq===true||data.equipped===true))return 'use_equip'
  if(cmd==='use'&&(b.refuel||data.refueled))return 'use_refuel'
  if(cmd==='join'&&mode==='leave'&&b.target_id)return 'join_retract'
  if(cmd==='join'&&mode==='elect'&&!b.target_id&&path)return 'join_unelect'
  const account=path.startsWith('account/')?path.replace('/','_'):''
  for(const key of [compound,account,kind,kind.replace('/','_'),path]){
    if(lookup(aliases,key))return aliases[key]
    if(lookup(actions,key))return key
    if(!key.includes('_'))for(const prefix of ['train','fight','make'])if(lookup(actions,prefix+'_'+key))return prefix+'_'+key
  }
  const attempted=kind.replace(/_(failed|interrupted|rejected)$/,'')
  if(attempted!==kind&&lookup(actions,attempted)&&actions[attempted].family!=='battle')return attempted
  if(['make_failed','craft_failed','furnace_failed'].includes(kind))return 'entry_make'
  return families.find(([p])=>p.test(kind))?.[1]||'world_event'
}

export function classify(ev={}){
  const d=facts(ev),key=direction(ev,d)
  const path=str(ev.path).replace(/^\/?(?:api\/)?/,'')||str(ev.kind).split('_')[0]
  const request=workIntent(path,rec(ev.body),d,str(ev.kind),sourceOf(ev))
  const failed=!!(ev.failed||ev.ok===false||ev.result?.ok===false||unsuccessful(d)||d.empty||key==='smoke_burst'||key==='take_empty'||key==='take_interrupted'||
    /(?:^|_)(?:failed|rejected|backfired|missed|interrupted|defeated|killed)$/.test(ev.kind))
  const act=lookup(actions,key)||actions.world_event
  return {...act,key,failed,...(request.intent||key==='make_ready')&&!['smoke','sight'].includes(act.family)&&
    {intent:request.intent,label:request.label}}
}


// Every reported attack is considered independently. A command receipt without
// hits warrants a wind-up, not a fabricated hit, injury, loot or fatality.
export function roundOf(d={}){
  return rec(eventRound(d))
}
const elementSet=new Set(['fire','water','wood','earth','metal','ice','thunder','wind','none'])
const essences={metal:'金',wood:'木',water:'水',fire:'火',earth:'土'}
// Resolve the same resource in a starting job, a live pose and a receipt.
// An explicit resource takes priority over scenery and decorative names.
export function miningResource(job={},pool){
  const resource=str(job.resource)||str(pool?.resource)
  const text=resource||castName(pool)||str(job.pool_name)||castName(job)
  return /矿|石脉|灵石|铜|精铁|玄铁|玄青铁|赤铁|灵晶|晶脉|月纹石|(?:^|_)(?:mine|ore|iron|coal|stone|copper|crystal)(?:_|$)/i.test(text)
}
function elementOf(...items){
  for(const obj of items){
    if(elementSet.has(obj?.element))return obj.element
    const el=Object.entries(rec(obj?.elements)).filter(([k,v])=>elementSet.has(k)&&Number.isFinite(v)&&v>0).sort((a,b)=>b[1]-a[1])
    if(el.length)return el[0][0]
  }
  return ''
}
// Durations are for live movement. The result label owns its own lifetime
// so a quick gesture is still easy to read once the actor is at rest.
const rates={move:1840,harvest:1460,gift:1330,letter:1660,trade:1360,market:1170,build:1860,forge:1780,
  smoke:1490,battle:1250,soul:1870,sight:1180,rift:1840,train:1710,use:1380,sect:1310,world:1070,break:2070}
const ratesByMode={study:1830,temper:1660,test_root:1520,meditate:2020,forget:1530,copy:1640,brew:2050,forge:1930,refine:2130,
  breed:1900,mine:1780,talisman:1610,stop:1100,inscribe:1620,eat:1420,impart:1430,portal:2280,
  guard:1030,defend:990,death:1510}
function tempo(b){
  if(b.rejected)return 870
  if(b.family==='battle'){
    if(b.mode==='end')return 1450
    if(b.aim||b.timeout||b.mode==='open')return 935
    if(b.mode==='ambush')return 1220
  }
  return lookup(ratesByMode,b.mode)||rates[b.family]
}
function cadence(count,mode,range){
  const guard=mode==='guard'||mode==='defend'
  const basic=guard?990:mode==='timeout'?855:mode==='escape'||mode==='move'?1150:
    mode==='pounce'?1290:range==='far'?1210:1310
  return Math.min(basic,count>12?900:count>5?980:count>3?1090:count===3?1180:basic)
}
function highlights(d,attributed=false){
  if(!attributed)d=stoneLocation(d)
  const out=[]
  if(scalar(d.ground_stones)>0)out.push('地上遗落 '+d.ground_stones+' 灵石')
  for(const [key,title] of [['loot_stones','灵石'],['stones_minted','灵石'],['body_gained','炼体'],['qi_gained','修为'],['injured_min','负伤'],['stamina_cost','耗精']]){
    const n=scalar(d[key])
    if(n!=null&&n!==0)out.push(title+(key==='injured_min'?' '+n+' 分钟':key==='stamina_cost'?' '+n:(n>0?'+':'')+n))
  }
  return out
}
const timeId=ev=>str(ev.at)||String(ev.created_at||ev.timestamp||'')
function resolveItem(x,get){
  if(!x)return
  const id=typeof x==='string'?x:str(x.id||x.item_id)
  const old=get(id)
  if(typeof x==='string')return old||{id:x,name:/[\u3400-\u9fff]/.test(x)?x:'',key:x}
  return {...old,...rec(x)}
}
function ingredients(mats,get){
  const matter=[],energy=[]
  for(const [key,n] of Object.entries(rec(mats))){
    if(!(scalar(n)>0))continue
    if(!key.startsWith('@')){
      const prop=resolveItem(key,get)
      if(prop)matter.push(prop)
    }else if(key==='@self'||key==='@stones')energy.push({kind:key.slice(1),amount:n})
    else{
      const ref=key.slice(1),item=get(ref)
      const kind=item?.array===true||item?.fuel_hours!=null||item?.fuel_seconds!=null?'array':
        item?.inBag||item?.key||item?.item_key||item?.qty!=null?'item':'source'
      energy.push({kind,amount:n,id:ref,...item&&{item}})
    }
  }
  return {matter,energy}
}
function inscribedHost(b,r,self,get){
  const key=id(b.host_id||r.host_id||r.host)
  if(!key)return {}
  if(key==='self'||key===self)return {id:self||key,name:'自身',kind:'self'}
  const item={...get(key),...rec(r.host)}
  const kind=item.type==='beast'||item.type==='monster'||item.kind==='beast'||item.beast===true||item.side==='beast'?'beast':
    item.inBag||item.key||item.item_key||item.qty!=null||['weapon','armor','item','tool','relic'].includes(item.kind)?'item':''
  return {id:key,name:castName(item),key:str(item.key||item.item_key),kind}
}
const completedKinds=new Set(['face_give','give_received','qi_infusion_received','harvest_finished','array_placed','trap_placed',
  'contract_settled','trade_completed','trade_settled','trade_accepted','building_finished','build_finished','construction_finished',
  'construction_completed','breakthrough','ascend','soul_imparted','manual_created','manual_imparted','meditation_finished','meditation_stopped'])
function outcomeKnown(ev,r,dir,prizes){
  if(dir.failed||ev.pending||inProgress(r)||
    ev.body?.dry_run||ev.body?.preview||ev.body?.plan||r.preview||r.failed===true||r.success===false||
    r.succeeded===false||r.ok===false||refused(r)||dir.mode==='started')return false
  if(dir.family!=='battle'&&(ev.rejected||dir.key==='take_started'||dir.key==='look_plan'))return false
  if(['harvest','gift','trade','forge'].includes(dir.family)&&[r.qty,r.gained_qty,prizes[0]?.gained_qty,prizes[0]?.qty]
    .some(n=>Number.isFinite(n)&&n<=0))return false
  if(dir.family==='harvest'&&(r.item||r.plain_item)&&!prizes.length&&!(scalar(r.stones_minted)>0))return false
  if(dir.key==='make_ready')return r.lot?.remaining===0
  if(['soul','heal','inscribe'].includes(dir.intent)&&dir.family!=='trade')return true
  // Acknowledgement of a request can come before the result. Only an
  // observed result may transfer the prop or light a completed formation.
  if(completedKinds.has(ev.kind)||r.success===true||r.succeeded===true||r.completed===true)return true
  if(dir.key==='fight_use')return r.used===true||r.consumed===true||r.applied===true
  if(dir.family==='break')return r.breakthrough===true
  if(dir.family==='train'&&[r.qi_gained,r.body_gained,r.xp_gained].some(n=>Number.isFinite(n)&&n!==0))return true
  if(dir.family==='harvest'&&scalar(r.stones_minted)>0)return true
  if(dir.family==='trade')return r.sold===true||r.bought===true||r.settled===true||r.transferred===true||
    r.received===true||r.given===true||r.delivered===true||
    scalar(r.gained_qty)>0||scalar(prizes[0]?.gained_qty)>0
  if(dir.family==='gift'||dir.mode==='impart')return r.given===true||r.received===true||r.delivered===true||
    r.transferred===true||scalar(r.gained_qty)>0||scalar(prizes[0]?.gained_qty)>0
  if(dir.family==='use'&&(dir.mode==='array'||dir.mode==='trap'))return !!(r.placed||r.deployed||r.array_id||r.array?.id||r.trap_id||r.trap?.id)
  if(dir.mode==='refuel')return !!(r.refueled||r.added_sec>0)
  return prizes.length>0||r.gained_qty>0||r.given===true||r.received===true||r.picked===true||
    r.transferred===true||r.settled===true||r.delivered===true||r.sold===true||r.bought===true||r.built===true
}
// A signed proposal may picture a vessel, a proposed stack or the surface
// being inscribed. Only the receipt can identify an actual delivery. Keep
// an empty recipient for a display prop that should stay on the same palm.
function delivery(ev,dir,r,items,actor,target,self){
  const special=['soul','heal','inscribe'].includes(dir.intent)
  if(!special&&dir.family!=='market'&&(dir.family!=='trade'||['npc_buy','npc_sell'].includes(dir.mode)))return
  const none={tradeRecipient:''}
  const b=ev.body||{},t=r.trade||{}
  if(ev.anonymous||dir.failed||ev.pending||inProgress(r)||refused(r)||['offer','cancel','bid'].includes(dir.mode))return none
  if(b.trade_id&&[r.trade_id,t.id,t.trade_id,ev.ref?.trade_id].some(x=>x&&x!==b.trade_id))return none
  const source=id(r.from_id),dest=id(r.to_id)
  const gained=scalar(items[0]?.gained_qty)??scalar(r.gained_qty)
  if(gained!=null&&gained<=0)return none
  const owner=id(r.actor_id||ev.actor_id)||(['action','practice'].includes(ev.source)?self:'')
  const received=r.received===true||gained>0||dir.mode==='claim'&&r.success===true
  const sent=r.delivered===true||r.given===true||r.transferred===true
  const routed=source&&dest&&source!==dest&&(r.settled===true||['trade_settled','trade_completed'].includes(ev.kind))
  // A service (healing, inscription, hosting) can itself be transferred.
  // That alone says nothing about possession of its props.
  if(!received&&(special||!sent&&!routed))return none
  const to=dest||(received?owner:source&&source===target?actor:target)
  const role=to&&to===actor?'actor':to&&to===target?'target':''
  if(!role||to===source||source&&source!==actor&&source!==target)return none
  if(items.length)return {tradeRecipient:role}
  return scalar(r.stones)>0&&(sent||r.received===true)?{tradeRecipient:role,tradeStones:r.stones}:none
}
// Prices, bids and requested transfers are not changes in the actor's purse.
// Only a completed purchase/sale with a reported total has a payment direction.
function tradeFacts(dir,r,b,confirmed){
  const sum=scalar(r.total_price),price=sum??scalar(r.price)
  const lines=[],quote=(caption,n)=>{if(n>=0)lines.push(caption+' '+n+' 灵石')}
  if(dir.mode==='bid')quote('出价',price??scalar(b.amount)??scalar(b.stones))
  else if(dir.mode==='offer'&&dir.family==='trade'){
    if(scalar(b.my_stones)>0)quote('拟付',b.my_stones)
    if(scalar(b.want_stones)>0)quote('求',b.want_stones)
  }else if(dir.mode==='offer')quote('标价',price??scalar(b.price)??scalar(b.stones))
  else if(dir.mode==='deposit'||dir.mode==='withdraw')quote(dir.mode==='deposit'?'拟存':'拟取',scalar(b.stones))
  else if(confirmed&&sum!=null&&['npc_buy','npc_sell'].includes(dir.mode))quote(dir.mode==='npc_buy'?'实付':'实收',sum)
  else quote(sum!=null?'总价':'价格',price)
  return lines
}
const careReceipt=(ev,dir)=>ev.kind==='qi_infusion_received'&&dir.key==='give_heal'||
  ev.kind==='manual_imparted'&&dir.key==='train_impart'
// Public events can name the participants in ref instead of the envelope.
// Keep the live route and replay on the same IDs. A spectator is never
// implicitly the person who was ambushed.
export function activityContacts(ev,self,dir=classify(ev),data=facts(ev)){
  const b=rec(ev.body),localReceipt=/^(action|observation|snapshot|practice|journal|rehearsal)$/.test(ev.source)
  const gift=dir.family==='gift'||dir.mode==='impart',receiving=dir.mode==='receive'
  const care=careReceipt(ev,dir)
  const relay=!care&&(gift||dir.family==='letter'||dir.family==='trade')
  let actor=ev.anonymous?'':id(ev.actor_id||data.actor_id||data.attacker_id||relay&&(receiving?data.to_id:data.from_id)||localReceipt&&self)
  let target=ev.anonymous?'':id(ev.target_id||(b.target_id!=='stop'&&b.target_id)||b.pool_id||b.partner_id||b.to||b.dest||b.target||
    data.target_id||data.beast_id||data.pool_id||dir.key==='take_started'&&(data.gathering?.pool_id||data.gathering?.target_id)||
    data.victim_id||data.to||relay&&(receiving?data.from_id:data.to_id))
  if(dir.key==='give_ground')target=''
  if(care&&!ev.anonymous){
    // A receipt can be addressed to its beneficiary as actor_id. Only
    // reorder the two named participants of this particular transfer.
    const from=id(data.from_id),to=id(data.to_id||ev.target_id||data.target_id)
    if(from&&to&&from!==to&&[actor,target].every(k=>!k||k===from||k===to)){
      actor=from
      target=to
    }else if(!from&&!target&&to!==actor)target=to
  }
  if(!ev.anonymous&&dir.family==='trade'&&!dir.intent&&['accept','offer','settled','cancel'].includes(dir.mode)){
    // The proposal identifies the two parties, never which goods changed hands.
    const t=rec(data.trade),a=id(t.party_a||data.party_a),z=id(t.party_b||data.party_b)
    if(!actor&&a&&z)actor=dir.mode==='accept'?z:dir.mode==='offer'?a:''
    if(actor&&(!target||actor===target)){
      const from=id(data.from_id),to=id(data.to_id)
      const [left,right]=from&&to?[from,to]:[a,z]
      target=left===right?'':actor===left?right:actor===right?left:''
    }
  }
  if(!ev.anonymous&&dir.key==='build_access')target=id(b.allow_add||b.allow_remove||data.allow_add||data.allow_remove)||target
  if(!ev.anonymous&&['soul','heal','inscribe'].includes(dir.intent)){
    const t=rec(data.trade),accept=b.action==='accept'||ev.kind==='trade_accept'
    const giver=id(t.party_a||data.party_a||t.carrier_id||data.carrier_id||t.from_id||t.from||data.from_id||ev.parties?.party_a)
    const receiver=id(t.party_b||data.party_b||t.to_id||t.to||data.to_id||ev.parties?.party_b)
    if(dir.family==='trade')target=accept?giver||target:receiver||target
    else if(dir.intent==='soul'){
      // The host keeps the vessel. The spirit who signs is the one moving.
      actor=receiver||(accept?actor:target)
      target=giver
    }else{
      target=receiver||(accept?actor:target)
      actor=giver||(accept?'':actor)
    }
  }
  const raid=rec(data.beast_ambush)
  const victim=ev.anonymous?'':id(raid.victim_id||raid.target_id||data.victim_id||ev.victim_id||data.trap?.target_id||
    (raid.beast_id||raid.combat)&&actor!==raid.beast_id&&actor)
  const place=id(data.place_id||raid.place_id||data.trap?.place_id||ev.place_id||data.place?.id||sourceOf(ev)?.place_id||
    ev.kind==='array_broken'&&data.array_id)
  return {actor,target,victim,place,gift,localReceipt,zone:id(ev.zone_id||data.zone_id)}
}
export function compose(ev={},context={}){
  const data=facts(ev),b=rec(ev.body),d=rec(data.result),dir=classify(ev)
  const rejected=!!(ev.rejected||ev.ok===false||ev.result?.ok===false||data.ok===false||data.rejected===true||
    ev.failed&&data.failed&&data.reason&&ev.source==='action')
  const battle=rec(data.combat||data.beast_ambush?.combat||data.me?.combat)
  const report=rejected?{}:rec(receiptRound(ev)), turns=rows(report.actions)
  const self=str(context.self)
  const {actor,target,victim,place,gift,localReceipt,zone}=activityContacts(ev,self,dir,data)
  const known=new Map(),get=key=>key ? known.get(key)||context.get?.(key) : undefined
  const learn=(k,prop)=>{
    const data=rec(prop)
    if(!k)return
    const prev=get(k)||{}
    known.set(k,{...prev,...data,id:k,name:castName(data)||castName(prev)})
  }
  for(const prop of rows(ev.workProps))learn(id(prop),prop)
  for(const m of [...rows(battle.members),...rows(battle.manuals),...rows(report.members),...rows(data.members)]){
    const base=get(m.pool_id||m.beast_id)
    learn(m.id,{...base,...m})
    if(m.id&&m.name)known.set(m.name,known.get(m.id))
  }
  // Names in the envelope stay attached to their IDs after a role reversal.
  const care=careReceipt(ev,dir)&&!ev.anonymous
  if(ev.actor_name||data.actor_name){
    const key=care&&id(!ev.actor_name&&data.actor_id||ev.actor_id||data.actor_id)
    learn(key||actor,{name:ev.actor_name||data.actor_name})
  }
  if(ev.target_name||data.target_name){
    const key=care&&id(!ev.target_name&&data.target_id||ev.target_id||data.target_id)
    learn(key||target,{name:ev.target_name||data.target_name})
  }
  const wildlife=dir.family==='battle'&&['hunt','tame'].includes(dir.mode)
  const beastName=str(data.beast?.name)||str(data.beast)||str(data.beast_name)
  const beastKey=reportedBeast(data,report,wildlife&&target)
  if(beastKey&&(beastName||wildlife||data.beast_id))learn(beastKey,{beast:true,name:castName(get(beastKey))||beastName})
  for(const a of turns){
    const beast=a.mode==='pounce'||a.beast===true
    learn(a.id||a.actor_id,{...(beast?{beast:true}:{}),name:castName(a)})
    for(const hit of rows(a.hits))if(hit.target_name)learn(id(hit.target||hit.target_id),{name:hit.target_name})
  }
  const engaged=dir.family==='battle'||turns.length>0
  const result=engaged?perspective(ev,report,self,data):
    {...report,...rec(report.result),...rec(report.receipt),...d,...rec(data.receipt),...data}
  const outcome=judgeRound(report,self,{...result,mode:result.mode||b.mode||dir.mode})
  outcome.title=outcomeTitle(outcome,result,self,k=>castName(get(k)))
  const {own}=outcome
  const won=rejected?undefined:outcome.won
  const drill=!!(report.drill||battle.drill||context.drill||ev.drill||ev.source==='practice')
  const round=scalar(report.round)??scalar(data.round)??scalar(battle.round)
  const combatId=id(report.combat_id||report.id||battle.id||data.combat_id||ev.combat_id)
  const range=str(report.range||battle.range||data.range)
  const harvest=!engaged&&dir.family==='harvest'
  const origin=harvest?sourceOf(ev):undefined
  const ready=dir.key==='make_ready'
  const forming=dir.family==='forge'?workLots(ready?result.lot:result.forming):[]
  const baseItem=dir.family==='forge'?resolveItem(b.base||result.base_id,get):undefined
  const managing=dir.family==='build'&&(b.kind==='manage'||['link','access','manage','demolish'].includes(dir.mode))
  const site=managing?resolveItem(b.name||place,get):undefined
  if(dir.key==='world_complete'){
    dir.building=[result.place?.kind,result.place_kind,result.kind,b.kind,get(place)?.kind].find(siteArt)||''
    dir.siteTitle=castName(result.place)||str(result.place_name)||castName(get(place))||
      (dir.building?sites[dir.building][0]:'')
  }else if(managing)dir.building=[site?.kind,get(b.name||place)?.kind,result.place_kind].find(siteArt)||''
  const destination=dir.intent==='link'?resolveItem(b.link_id||result.link_id,get):undefined
  const seed=dir.intent==='plant'?resolveItem(b.root_id&&b.crop?{id:b.root_id,key:b.crop}:b.root_id||b.crop,get):undefined
  const host=dir.key==='use_inscribe'?inscribedHost(b,result,self,get):undefined
  if(host&&dir.intent!=='inscribe')dir.intent=host.kind||''
  const qi=dir.key==='use_auto'?scalar(b.qi):undefined
  const stones=gift&&scalar(b.stones)>0?b.stones:undefined
  const stacks=harvest&&(result.item||result.plain_item)?harvestStacks(result):null
  const items=stacks?stacks.map(s=>s.item):
    Array.isArray(result.drops)&&result.drops.length?result.drops:Array.isArray(result.drop)?result.drop:result.drop?[result.drop]:
    Array.isArray(result.loot_items)?result.loot_items:[result.item||result.product||result.created_item||
      engaged&&(result.harvest?.item||result.last_harvest?.item)].filter(Boolean)
  // Lots and proposed cargo are props, not rewards. In-progress work can
  // carry the original blade in result.item while it is still cooling.
  const shipment=!engaged&&delivery(ev,dir,result,items,actor,target,self)
  const prizes=rejected||ready||shipment?.tradeRecipient===''||dir.mode==='npc_sell'||
    inProgress(result)&&['forge','trade'].includes(dir.family)?[]:items.map(x=>{
    const prop=resolveItem(x,get)
    // The item index supplies a name and artwork, never evidence about
    // how much this event transferred, even when it has the very same ID.
    return prop?{...prop,qty:scalar(x.qty),gained_qty:scalar(x.gained_qty)}:prop
  }).filter(Boolean)
  const lesson=dir.family==='train'&&['study','equip','forget'].includes(dir.mode)
  const manual=lesson&&first(b.manual_id,data.manual_id,id(data.manual))
  const book=lesson&&resolveItem(manual||data.manual,get)
  const title=lesson&&(str(data.manual_name)||castName(data.manual)||castName(book))
  const lot=forming.length===1?forming[0]:null
  const workpiece=lot&&(lot.id||lot.item_key)?{...get(lot.item_key),...get(lot.id),...lot.id&&{id:lot.id},...lot.item_key&&{key:lot.item_key}}:undefined
  const item=prizes[0]||book||resolveItem(first(b.item_id,b.item_key,b.base,workpiece,data.item_id,data.item_key,data.item,
    data.vessel_id,data.trade?.vessel_id,ev.parties?.vessel_id,gift?data.manual_id:undefined,origin?.item,
    ['take_ground','take_array'].includes(dir.key)?b.target_id:undefined,rec(b.my_items?.[0]).item_id,b.tool_id,b.manual_id,
    b.goods,b.material_key,b.mode==='copy'&&b.manual_id),get)
  const {matter,energy}=ingredients(b.mats||data.mats||data.experiment?.mats,get)
  // A compact journal or a public event can omit the book. Only a complete
  // study request can distinguish observing nature from inspecting matter.
  const studyForm=lesson&&dir.mode==='study'?(manual||book||title?'book':
    ['action','practice','rehearsal'].includes(ev.source)&&b.action==='study'?(matter.length?'material':energy.length?'energy':'sky'):''):''
  if(studyForm==='sky')dir.label='观天地'
  if(studyForm==='material')dir.label='观物参悟'
  if(studyForm==='energy')dir.label='引灵参悟'
  const refine=dir.mode==='refine'||dir.key==='smoke_burst'&&(b.mode||data.mode)==='refine'
  const chosen=str(b.separate)||str(data.separate)||str(data.experiment?.separate)
  const separate=refine&&lookup(essences,chosen)?chosen:''
  if(dir.mode==='refine')dir.label=separate?'提纯 · '+essences[separate]:'精炼'
  const weapon=resolveItem(first(b.weapon_id,data.weapon_id),get)
  const door=dir.family==='move'&&['in','out'].includes(dir.mode)
  const room=door&&(str(data.room_name)||castName(get(data.room_id||data.inside||b.dest))||castName(data.inside))
  const dest=door?room||str(data.dest_name)||'场所':
    str(data.zone_name||data.dest_name)||str(context.zone?.(b.dest))||castName(get(b.dest))
  const path=ev.path||dir.verb
  const work=workFacts(path,result).filter(([k,v])=>dir.key!=='smoke_burst'||v!=='炸炉')
  const confirmed=outcomeKnown(ev,result,dir,prizes)
  const details=dir.key==='look_plan'?[]:[...work.map(([k,v])=>k+' '+v),...highlights(result,engaged)]
  if(dir.family==='trade'||dir.family==='sect'||dir.family==='market'){
    details.push(...tradeFacts(dir,result,b,confirmed))
    if(scalar(b.qty)!=null&&result.qty==null)details.push('申报 ×'+b.qty)
  }
  const job=dir.key==='take_started'?rec(data.gathering):{}
  const bodyTarget=get(target)
  const resource=harvest&&(job.resource||data.resource||origin?.resource)
  const pool_name=harvest&&(str(job.pool_name)||str(data.pool_name)||castName(job)||origin?.kind==='pool'&&castName(origin))
  if(dir.key==='take_retrieve'&&!origin&&(resource||bodyTarget?.type==='resource'||bodyTarget?.resource))
    Object.assign(dir,actions.take,{key:'take',intent:''})
  if(harvest&&!['ground','vault','array','retrieve'].includes(dir.mode)&&miningResource({resource,pool_name},bodyTarget)){
    dir.mode='mine'
    if(!dir.failed)dir.label='采矿'
  }
  // qty can be a combined harvest or a requested amount. gained_qty belongs
  // to the individual stack, whereas item.qty can be the whole inventory.
  const quantity=engaged?scalar(data.qty)??scalar(result.gained_qty)??scalar(prizes[0]?.gained_qty)??scalar(result.harvest?.qty):
    stacks?stacks[0]?.qty??(!stacks.length&&!result.stones_minted?0:undefined):
    scalar(prizes[0]?.gained_qty)??scalar(result.gained_qty)??scalar(result.qty)
  const subject=dir.siteTitle||title||studyForm==='material'&&castName(matter[0])||host?.name||castName(site)||castName(baseItem)||
    harvest&&(pool_name||castName(origin)||castName(bodyTarget))||
    castName(item)||dest||castName(bodyTarget)
  const base={...dir,actor,target,weapon,item,prizes,matter,details,subject,studyForm,separate,range,round,drill,won,
    origin,energy,forming,baseItem,host,seed,site,destination,qi,stones,...shipment,
    arrayBroken:ev.kind==='array_broken',
    confirmed,quantity,minted:harvest&&confirmed&&scalar(result.stones_minted)>0,
    interrupted:!!(!engaged&&(result.trial_interrupted||result.interrupted||/_interrupted$/.test(ev.kind))),
    built:!!(!engaged&&!managing&&dir.family==='build'&&result.built===true),
    tool:resolveItem(b.tool_id||data.tool_id,get),location:id(site)||id(b.parent_id)||place,
    rejected:!!(rejected||ev.failed&&!turns.length&&(engaged||!unsuccessful(result))&&!['smoke','break','harvest'].includes(dir.family)&&
      data.won==null&&!data.botched&&!data.failed&&!data.busted&&!data.interrupted&&!data.trial_interrupted&&data.succeeded==null),
    pending:!dir.failed&&!!(ev.pending||inProgress(result)||dir.key==='take_started'),
    element:refine?separate:elementOf(data,b,get(b.manual_id),weapon,item),fire:str(b.fire||b.fire_mode||data.fire_mode),recipe:str(b.mode||data.mode),
    duration:tempo(dir),channel:str(b.channel||data.channel||ev.channel),
    craftMode:str(b.mode||data.mode),sender:actor===self}
  const beats=[]
  const add=beat=>beats.push({...base,...beat})
  const ambush=rec(data.beast_ambush)
  const traps=rejected?[]:[...rows(data.encounters)]
  if(ambush.intercept&&!traps.some(h=>h.beast_id&&h.beast_id===ambush.beast_id))traps.push(ambush)
  const device=['combat_trap','combat_array'].includes(dir.key)
  if(data.trap&&typeof data.trap==='object')traps.push(data.trap)
  if(data.intercept&&!traps.some(t=>t.beast_id&&t.beast_id===data.beast_id)||
      device&&!traps.length||['array','trap'].includes(data.kind)&&data.triggered)traps.push(data)
  for(const entry of traps){
    const hit=rec(entry.intercept||entry)
    const type=hit.kind||(entry===data.trap?'trap':entry===data&&device?dir.mode:'')
    if(rejected||!['trap','array'].includes(type))continue
    if(!entry.intercept&&!device&&!hit.triggered&&hit.killed==null&&hit.stamina_loss==null&&!hit.dud)continue
    const enemy=id(entry.beast_id||entry.pool_id||hit.target_id||entry.target_id||device&&ev.target_id)
    if(enemy&&(entry.beast_id||entry.beast_name))learn(enemy,{name:entry.beast_name,beast:true})
    // A standalone trap notice owns its envelope. A nested interception
    // can be complete even when the enclosing expedition is still pending.
    const dud=failedDevice(hit)||entry!==data&&failedDevice(entry)||device&&(ev.failed===true||failedDevice(data))
    const pending=!dud&&(inProgress(hit)||entry!==data&&inProgress(entry)||device&&(!!ev.pending||inProgress(data)))
    const confirmed=!dud&&!pending
    const stones=scalar(stoneLocation(entry).ground_stones)??scalar(hit.ground_stones)
    const facts=highlights({ground_stones:stones,injured_min:hit.injured_min})
    if(scalar(hit.stamina_loss)>0)facts.push('精力-'+hit.stamina_loss)
    if(scalar(hit.kill_power)!=null)facts.push('阵威 '+hit.kill_power)
    if(scalar(hit.load)!=null)facts.push('冲击负载 '+hit.load)
    if(scalar(hit.injury_qi_pen)>0)facts.push('闭关损耗 '+hit.injury_qi_pen+'%')
    const location=id(entry.place_id)||place
    if(location)learn(location,{})
    add({...actions['combat_'+type],key:'combat_'+type,target:enemy,location,duration:1730,
      dead:confirmed&&hit.killed===true,killed:confirmed?truth(hit.killed):undefined,failed:dud,
      ward:confirmed?scalar(hit.ward):undefined,charges:!pending&&type==='array'?scalar(hit.charges_left):undefined,
      broken:!pending&&hit.burned_out===true,details:confirmed?facts:[],won:undefined,confirmed,pending,prizes:[],item:undefined})
  }
  const intercepted=beats.length>0
  // Keep sequence and target order. Read outcomes only from the corresponding hit.
  const incoming=turns.reduce((n,a)=>n+Math.max(1,rows(a.hits).length),0)
  for(const action of turns){
    const mode=action.timeout?'timeout':str(action.mode)||'aim'
    const hitting=action.timeout?[]:rows(action.hits)
    const targets=plural(action.targets).map(id).filter(Boolean)
    const from=id(action.id||action.actor_id)
    const manual=plural(action.manuals).map(x=>resolveItem(x,get)).filter(Boolean)
    const tactic=lookup(actions,'fight_'+mode)||actions.combat_aim
    const failed=failedAction(action)
    const waiting=mode==='use'&&!failed&&inProgress(action)
    const dice=Array.isArray(action.dice)?action.dice.filter(d=>typeof d==='boolean'||d===1||d===0):[]
    for(const [n,hit] of (hitting.length?hitting:[{}]).entries()){
      const miss=action.timeout?'':missedHit(hit,action)
      const evaded=miss==='闪避',missed=!!miss
      const defenders=missed?[]:Object.entries(rec(hit.intercepted)).filter(([k,v])=>!!k&&Number.isFinite(v)&&v>0).map(([id,amount])=>({id,amount}))
      // A target alone in a failed strike is an intention. Preserve
      // reported hits, including zero-impact blocks and intercepted blows.
      const contact=hit.hit===true||hit.success===true||truth(hit.blocked)!=null||scalar(hit.impact)>0||defenders.length>0
      const landed=hitting.length>0&&!missed&&(contact||!failed&&!failedAction(hit))
      const to=id(hit.target||hit.target_id||targets[n]||targets[0])
      const held=resolveItem(action.weapon||action.weapon_id,get)
      const other=turns.find(a=>a.id===to)
      const answering=resolveItem(other?.weapon||other?.weapon_id,get)
      add({...tactic,key:'fight_'+mode,mode,actor:from,target:to,targets,defenders,actorBeast:mode==='pounce'||!!action.beast,
        manual:manual.map(castName).filter(Boolean),weapon:held,replyWeapon:answering,item:resolveItem(action.item_id,get),
        element:elementOf(action,...manual,held),duration:cadence(incoming,mode,range),hit:landed,
        missed,evaded,impact:landed?scalar(hit.impact):undefined,blocked:landed?truth(hit.blocked):undefined,pending:waiting,
        confirmed:mode==='use'?!failed&&!waiting:base.confirmed,
        ward:scalar(action.ward),targetWard:scalar(other?.ward),dead:false,routed:id(action.routed),
        perfect:action.perfect===true,exposed:action.exposed===true,dice,successes:scalar(action.successes),
        pursuit:hit.pursuit===true,escape:truth(action.escape),timeout:!!action.timeout,injury:scalar(action.injury),won:undefined,
        failed:!!action.timeout||action.escape===false||!landed&&(failed||failedAction(hit)),details:[],subject:''})
    }
  }
  for(const loss of turns.filter(x=>x.body_dead===true))add({...actions.combat_death,key:'combat_death',
    actor:id(loss.id||loss.actor_id),actorBeast:loss.mode==='pounce'||!!loss.beast,
    target:'',details:[],subject:'',mode:'death',won:undefined,dead:true,duration:1460})
  if(!turns.length&&!(intercepted&&(device||dir.key==='combat_ambush'||dir.family==='battle'&&data.intercept))){
    const failed=dir.failed||(!turns.length&&data.dud===true)
    const aim=dir.family==='battle'&&(!!battle.id||base.pending)&&!data.last_round&&won==null
    if(dir.key==='combat_death'&&!rejected){
      // An event can be filed under either side of a duel. Do not animate
      // the attacker collapsing simply because they head the envelope.
      const fallen=victim||data.body_dead===true&&actor||data.target?.body_dead===true&&id(data.target)||
        (ev.kind!=='pk_killed'||!target||target===actor)&&actor
      if(fallen)add({actor:fallen,target:'',dead:true,failed,won:undefined,details:[],prizes:[]})
      else add({mode:'end',label:'有人陨落',actor:'',target:'',failed:false,won:undefined,details:[],prizes:[]})
    }else if(ev.kind==='beast_siege_repelled'){
      add({actor:beastKey,actorBeast:true,target:'',label:'妖袭被阻',failed,aim:false,hit:false,won:undefined})
    }else if(dir.key==='combat_ambush'&&beastKey){
      const who=victim||actor!==beastKey&&actor||target!==beastKey&&target||''
      add({actor:beastKey,target:who,actorBeast:true,failed,aim,hit:false})
    }else if(dir.family==='battle'&&['hunt','attack','spar','kill','rob','pounce','siphon','seize'].includes(dir.mode)){
      add({failed,aim,hit:false,ward:scalar(data.ward)})
    }else if(dir.family==='battle'&&['move','escape'].includes(dir.mode)){
      const escape=base.pending||base.rejected?undefined:truth(data.escape)??truth(data.escaped)
      add({failed:failed||escape===false,aim:aim&&escape==null,escape,escapable:escape})
    }else add({failed,aim})
  }
  if(!rejected&&!turns.length&&dir.family!=='battle'&&(ambush.combat||ambush.beast_id)&&
     !beats.some(x=>['combat_array','combat_trap'].includes(x.key)&&x.target===(ambush.beast_id||'')&&(x.dead||!ambush.combat))){
    const enemy=id(ambush.beast_id)
    if(enemy)learn(enemy,{name:ambush.beast_name,beast:true})
    add({...actions.combat_ambush,key:'combat_ambush',actor:enemy,actorBeast:true,target:victim,duration:1620,failed:false,aim:true,
      details:[],won:undefined,prizes:[],item:undefined,confirmed:false})
  }
  const isBattle=beats.some(x=>x.family==='battle')
  const focus=!!self&&(!!actor&&actor===self||target===self||victim===self||turns.some(a=>a.id===self||plural(a.targets).includes(self))||
    beats.some(b=>b.actor===self||b.target===self||b.defenders?.some(x=>x.id===self))||ev.visibility==='private')
  const finished=!rejected&&isBattle&&(outcome.end||dir.key==='combat_end')
  if(!rejected&&!turns.length&&dir.key==='combat_end'&&outcome.end){
    const last=beats.at(-1)
    if(last){last.label=outcome.title;last.failed=won===false}
  }
  if(finished&&(turns.length||dir.key!=='combat_end'&&(prizes.length||details.length||won!=null))){
    const title=outcome.end?outcome.title:'交锋结束'
    const finalFacts=[...details]
    if(own?.escape&&own.zone_id&&context.zone?.(own.zone_id))finalFacts.push('抵达 '+context.zone(own.zone_id))
    add({...actions.combat_end,key:'combat_end',label:title,actor:own?.body_dead?'':own?self:actor,target:'',duration:1450,pending:false,ward:scalar(own?.ward),details:finalFacts,failed:won===false,subject:''})
  }
  for(const beat of beats){
    if(beat.key==='combat_end'){
      beat.estimated=outcome.inferred
      beat.party=outcome.party
    }
    if(!turns.length&&(beat.aim||beat.rejected||beat.mode==='open'))beat.duration=tempo(beat)
    if(beat.actor)learn(beat.actor,{})
    if(beat.target)learn(beat.target,{})
    for(const guard of beat.defenders||[])learn(guard.id,{})
  }
  const source=str(ev.source)||'stream'
  const meta={source,id:String(ev.id??''),kind:str(ev.kind),focus,zone,actor,target,round,combatId,isBattle,finished,
    family:isBattle?'battle':dir.family,mode:dir.mode,verb:dir.verb,drill,failed:dir.failed,
    at:timeId(ev),hint:str(ev.summary),messageId:String(ev.ref?.message_id||data.message_id||''),
    strength:turns.length?4:localReceipt?3:ev.ref?2:1,known,beats}
  if(!turns.length){
    const n=encounterEvidence(ev)+workEvidence(ev)
    meta.strength+=n/(n+10)
  }
  const salient=turns.slice(0,16).map(a=>[a.id,a.mode,a.ward,a.targets?.[0],a.hits?.[0]?.impact])
  meta.pattern=turns.length?JSON.stringify(salient):''
  meta.signature=turns.length?JSON.stringify([combatId,round,salient]):''
  meta.reference=String(data.receipt_event_id??ev.ref?.event_id??data.event_id??'')
  return meta
}


// Different feeds may supply the same action in either order. A weak receipt
// cannot suppress a full report. Pair matching consumes only one cross-feed
// candidate, so consecutive identical orders remain visibly separate.
function match(a,b,elapsed){
  if(a.isBattle&&b.isBattle&&(a.round!=null&&b.round!=null&&a.round!==b.round||
    a.combatId&&b.combatId&&a.combatId!==b.combatId))return false
  if(a.id&&b.id&&a.id===b.id&&a.source===b.source)return true
  if(a.messageId&&b.messageId&&a.messageId===b.messageId)return true
  if(verdictPair(a,b))return true
  if(a.signature&&b.signature){
    if(a.combatId&&b.combatId&&a.combatId===b.combatId&&a.round!=null&&a.round===b.round)return true
    if(a.signature===b.signature&&(a.combatId||elapsed<13000))return true
    if(a.round===b.round&&a.round!=null&&elapsed<5000&&(!a.combatId||!b.combatId)&&a.pattern===b.pattern)return true
  }
  if(a.reference&&a.reference===b.id||b.reference&&b.reference===a.id)return true
  if(a.source===b.source||a.family!==b.family||!a.actor||a.actor!==b.actor||elapsed>4300)return false
  if(a.target&&b.target&&a.target!==b.target)return false
  if(a.zone&&b.zone&&a.zone!==b.zone&&a.family!=='move')return false
  if(a.mode!==b.mode&&!['move','gift','letter','harvest','battle'].includes(a.family))return false
  if(a.family==='harvest'){
    const x=a.beats[0],y=b.beats[0]
    if(x.pending!==y.pending||[x.key,y.key].includes('take_started')&&[x.key,y.key].includes('take_finished'))return false
  }
  if(a.messageId&&b.messageId&&a.messageId!==b.messageId)return false
  return elapsed<(a.family==='letter'?1300:4300)
}
// An observation and a later receipt can describe the same blow at
// different resolutions. Refine the running beat without rewinding time.
const anotherFight=(a,b)=>a?.isBattle&&b?.isBattle&&a.focus&&b.focus&&
  a.combatId&&b.combatId&&a.combatId!==b.combatId
const samePacket=(a,b)=>a.id&&a.id===b.id&&a.source===b.source||
  a.reference&&a.reference===b.id||b.reference&&b.reference===a.id
const sameReport=(a,b)=>a.signature&&b.signature&&!anotherFight(a,b)&&(
  a.combatId&&a.combatId===b.combatId&&a.round!=null&&a.round===b.round||
  samePacket(a,b)&&(a.round==null||b.round==null||a.round===b.round)||
  a.pattern===b.pattern&&a.round===b.round)
const weight=b=>Number(b.impact!=null)+Number(b.blocked!=null)+Number(b.ward!=null)+Number(!!b.hit)+Number(!!b.missed)*3+
  Number(!!b.evaded)+Number(!!b.weapon)+Number(!!b.element&&b.element!=='none')+Number(!!b.manual?.length)+
  Number(b.won!=null)*3+(b.defenders?.length||0)*2+(b.details?.length||0)+(b.prizes?.length||0)*2
const isEnd=b=>b?.key==='combat_end'
// Two network messages can arrive before the next animation frame. A
// pending verdict is then just the tail of its own round, in either order.
function verdictPair(a,b){
  if(!a.isBattle||!b.isBattle)return false
  const left=isEnd(a.beats.at(-1)),right=isEnd(b.beats.at(-1))
  if(!(left&&(right||b.signature)||right&&a.signature))return false
  return samePacket(a,b)||a.combatId&&a.combatId===b.combatId&&
    (left||a.round!=null&&a.round===b.round)
}
// A partial view may start at the *second* strike at the same target.
// Reserve a uniquely identifiable impact before consuming anonymous rows
// by occurrence. This also keeps the original clock on the right strike.
function matchBlows(original,incoming){
  const key=b=>JSON.stringify([b.actor,b.mode,b.target])
  const buckets=new Map(),slots=original.map(()=>-1)
  for(const [i,b] of incoming.entries()){
    const k=key(b)
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(i)
  }
  for(const [i,b] of original.entries()){
    const pool=buckets.get(key(b))
    if(!pool?.length||b.impact==null&&b.blocked==null&&!b.missed&&!b.pursuit)continue
    const hits=pool.filter(j=>{
      const a=incoming[j]
      return (b.impact==null||b.impact===a.impact)&&(b.blocked==null||b.blocked===a.blocked)&&
        (!b.missed||a.missed)&&(!b.pursuit||a.pursuit)
    })
    if(hits.length===1)slots[i]=pool.splice(pool.indexOf(hits[0]),1)[0]
  }
  for(const [i,b] of original.entries())if(slots[i]<0)slots[i]=buckets.get(key(b))?.shift()??-1
  return slots
}
function improve(prior,shot,playing){
  const incoming=shot.beats.filter(b=>!isEnd(b))
  const original=prior.beats.filter(b=>!isEnd(b))
  const end=shot.beats.at(-1),prev=prior.beats.at(-1)
  // A receipt can identify an otherwise anonymous public verdict, even
  // when nothing more needs drawing. A later snapshot uses the fight id.
  prior.combatId||=shot.combatId
  prior.round??=shot.round
  // A preliminary duel may turn out to have more fighters. Withdraw
  // only inferences. Explicit outcomes survive a sparse later observation.
  const revise=prev?.estimated&&(end.party||end.won!=null&&!end.estimated)
  const weaker=isEnd(prev)&&((prev.party&&end.estimated)||
    prev.won!=null&&!prev.estimated&&(end.won==null||end.estimated))
  const append=isEnd(end)&&!weaker&&(!isEnd(prev)||revise||weight(end)>weight(prev)||
    end.won!=null&&prev.won==null||end.label!==prev.label&&prev.label==='交锋结束')
  // The same report is also sent to the battle book, where it is safe
  // to rebuild everything. Live playback has a one-way frontier. Never
  // put a late strike after a collapse, a verdict or another fight.
  let list=original
  if(playing<original.length&&!original[playing]?.dead){
    const slots=matchBlows(original,incoming)
    list=original.map((b,i)=>{
      const next=incoming[slots[i]]
      if(i<playing||!next||b.missed&&!next.missed||b.hit&&!next.hit&&!next.missed)return b
      if(next.missed&&!b.missed||next.hit&&!b.hit||weight(next)>weight(b))return next
      return b
    })
    // A complete, longer report supplies the order, even when an early
    // attack acquired two more targets. A second partial account cannot
    // establish where its unmatched strikes go. Preserve the current cut.
    if(incoming.length>original.length&&slots.every(j=>j>=0)){
      const merged=incoming.slice()
      for(const [i,j] of slots.entries())merged[j]=list[i]
      const prefix=list.slice(0,playing+1)
      let through=-1
      for(let i=0;i<=playing;i++)through=Math.max(through,slots[i])
      list=prefix.concat(merged.slice(through+1))
    }
  }
  if(!append&&list.length===original.length&&list.every((b,i)=>b===original[i]))return
  if(append)list.push(end)
  else if(isEnd(prev))list.push(prev)
  for(const [id,actor] of shot.known)if(!prior.known.has(id)||castName(actor))prior.known.set(id,actor)
  prior.beats=list
  if(!prior.signature&&shot.signature&&list.some(b=>!isEnd(b))){
    prior.signature=shot.signature;prior.pattern=shot.pattern
  }
  if(append)prior.finished=true
  return {append,end}
}
// This is a live presentation budget, independent of the full journal.
// One complete new report is always kept, even for a long party fight.
const waitMs=5400,pauseMs=4500,oldMs=15000
export class CutQueue {
  constructor(){this.reset()}
  reset(){
    this.past=[];this.queue=[];this.current=null;this.i=0;this.begin=0;this.duration=0;this.run=0
    this.arrived=new WeakMap();this.verdicts=new WeakSet();this.shown=null;this.shownRun=-1;this.discarded=false
  }
  cancel(){this.queue=[];this.current=null;this.run++}
  start(shot,now){
    this.current=shot;this.last=now;this.offset=0;this.run++;this.discarded=false
    this.beginBeat(0,now)
  }
  beginBeat(index,now){
    this.i=index;this.begin=now
    this.duration=this.length(this.current.beats[index])
  }
  length(beat,shot=this.current){
    if(shot?.replay)return Math.round(beat.duration*1.24)
    const pace=this.pace==='linger'?1.38:this.pace==='swift'?.76:1
    const busy=this.queue.length&&!shot?.isBattle
    return Math.max(660,Math.round(beat.duration*pace*(busy?.87:1)))
  }
  cost(shot,from=0){
    let ms=0
    for(let i=from;i<shot.beats.length&&ms<=waitMs;i++)ms+=this.length(shot.beats[i],shot)
    return ms
  }
  push(shot,now,replay=false){
    if(!shot?.beats?.length)return false
    if(replay){
      this.cancel()
      this.start({...shot,replay:true},now)
      return true
    }
    // A public combat_end and a private final report can have different
    // event IDs. Once that verdict is visible, only its facts may change.
    // Never infer this link from similar names or a bare round number.
    const closed=(shot.signature||isEnd(shot.beats.at(-1)))&&shot.combatId&&this.past.findLast(x=>
      x.shot.combatId===shot.combatId&&(this.verdicts.has(x.shot)||this.verdicts.has(x.tail))&&
      (x.shot.round==null||shot.round==null||shot.round<=x.shot.round))
    if(closed&&closed.shot.round!=null&&shot.round!=null&&shot.round<closed.shot.round)return false
    const old=closed||this.past.find(({shot:prior,at,feeds})=>match(prior,shot,now-at)&&
      (!feeds.has(shot.source)||prior.source===shot.source||prior.signature&&shot.signature||verdictPair(prior,shot)))
    if(old){
      old.feeds.add(shot.source)
      const current=old.shot===this.current,waiting=this.queue.includes(old.shot)
      const playing=current?(this.shownRun===this.run?this.i:-1):waiting?-1:Infinity
      const settling=current&&isEnd(old.shot.beats[playing])
      if(closed||sameReport(old.shot,shot)||verdictPair(old.shot,shot)){
        const update=improve(old.shot,shot,playing)
        if(!update)return false
        if(settling)this.i=old.shot.beats.length-1
        if(current||waiting){
          if(current&&playing<0)this.duration=this.length(old.shot.beats[0])
          if(!update.append)this.arrived.set(old.shot,now)
          return true
        }
        // A second supplement can complete an already pending verdict.
        // Never run the preceding blows again just to refresh its rewards.
        // Older loot continues to enrich its own battle book. It cannot
        // interrupt a new encounter or resurface as that fight's reward.
        if(!update.append||this.past.slice(this.past.indexOf(old)+1)
          .some(x=>anotherFight(old.shot,x.shot)))return false
        if(old.tail&&(old.tail===this.current||this.queue.includes(old.tail))){
          old.tail.beats=[update.end];return true
        }
        old.tail={...shot,beats:[update.end]}
        return this.enqueue(old.tail,now)
      }
      if(shot.strength<=old.shot.strength)return false
      const idx=this.queue.indexOf(old.shot),showing=this.current===old.shot
      old.shot=shot
      this.arrived.set(shot,now)
      if(idx>=0){this.queue[idx]=shot;return true}
      if(showing){
        if(shot.signature){this.start(shot,now);return true}
        this.current=shot;this.i=Math.min(this.i,shot.beats.length-1);return true
      }
      if(!shot.signature)return false
    }else{
      this.past.push({shot,at:now,feeds:new Set([shot.source])})
      if(this.past.length>128)this.past.shift()
    }
    return this.enqueue(shot,now)
  }
  enqueue(shot,now){
    this.arrived.set(shot,now)
    // A fight also pre-empts the actions waiting behind the one on screen.
    if(shot.isBattle&&shot.focus)this.queue=this.queue.filter(x=>x.isBattle&&!anotherFight(x,shot))
    if(!this.current||!this.current.replay&&shot.focus&&(!this.current.focus||shot.isBattle&&!this.current.isBattle)){
      this.start(shot,now);return true
    }
    if(!shot.focus||this.current.replay&&!shot.isBattle)return false
    if(shot.isBattle&&this.current.replay){this.cancel();this.start(shot,now);return true}
    this.queue.push(shot)
    const battle=this.queue.findLast(q=>q.isBattle)
    const verdict=this.queue.findLast(q=>isEnd(q.beats.at(-1)))
    const keep=new Set([shot,battle,verdict].filter(Boolean))
    let room=waitMs,slots=5-keep.size
    for(let i=this.queue.length-2;i>=0;i--){
      const q=this.queue[i]
      room-=this.cost(q)
      if(!keep.has(q)&&(room<0||--slots<0))this.queue.splice(i,1)
    }
    if(this.queue.length>1&&!this.current.isBattle){
      const f=Math.max(0,(now-this.begin)/this.duration)
      if(f<.91&&this.duration>1280){
        const length=Math.round(this.duration*.78)
        this.offset+=f*(this.duration-length)
        this.duration=length;this.begin=now-f*length
      }
    }
    return true
  }
  recover(now,gap){
    // A short stall or a paused replay resumes at the same pose.
    this.begin+=gap
    if(this.current.replay||!this.queue.length&&gap<oldMs)return
    const list=[this.current,...this.queue],latest=list.at(-1)
    const verdict=list.findLast(q=>isEnd(q.beats.at(-1)))
    const next=latest.isBattle?latest:verdict||latest
    this.queue=next!==latest&&now-this.arrived.get(latest)<waitMs?[latest]:[]
    if(next!==this.current)this.start(next,now)
    if(next===latest&&now-this.arrived.get(next)<oldMs)return
    // No stale attacks or workshop orders on returning to a sleeping tab.
    // An unseen verdict remains useful, even after all motions have expired.
    const last=next.beats.length-1
    if(isEnd(next.beats[last])&&this.shown!==next.beats[last])this.beginBeat(last,now)
    else{
      this.discarded=true
      this.begin=now-this.duration
      this.i=last
    }
  }
  // Camera presentation may miss several refreshes during a cold decode.
  // Keep wall time for arrivals, freshness and explicit seeks. For the
  // canvas only, spare the half-second in which the decisive action occurs.
  present(now){
    const shot=this.current
    if(!shot)return
    const gap=now-this.last
    if(gap>138&&gap<=pauseMs){
      const pending=!shot.replay&&this.queue.length>0
      const b=shot.beats[this.i]
      const isStrike=b.family==='battle'&&b.hit&&!b.rejected&&!b.aim&&!b.timeout
      // Reserve one clear frame at contact, even in a busy exchange. Do not
      // delay a newer round for the sake of a long tail of old effects.
      const hit=this.begin+this.duration*.5
      const crosses=isStrike&&this.last<hit&&now>=hit
      let resume=this.last+Math.min(72,this.duration*.06)
      if(crosses)resume=pending?hit:Math.min(resume,hit)
      if(!pending||crosses)this.begin+=now-resume
    }
    return this.step(now)
  }
  step(now){
    if(!this.current)return
    const gap=now-this.last
    if(gap>pauseMs)this.recover(now,gap)
    this.last=now
    if(now-this.begin>=this.duration){
      const active=this.current
      let next=this.i+1
      // Finish the opening exchange. If a newer report needs the stage,
      // cut a long older round at a beat boundary, never through a strike.
      if(!active.replay&&this.queue.some(q=>anotherFight(active,q)))next=active.beats.length
      else if(active.isBattle&&!active.replay&&next>=2&&this.queue.some(q=>q.isBattle)&&this.cost(active,next)>waitMs){
        while(next<active.beats.length&&!isEnd(active.beats[next])&&!active.beats[next].dead)next++
      }
      if(active.beats[next]){
        this.offset+=this.duration
        this.beginBeat(next,now)
      }
      else if(this.queue.length)this.start(this.queue.shift(),now)
      else{this.current=null;return}
    }
    const shot=this.current,beat=shot.beats[this.i],u=Math.min(1,Math.max(0,(now-this.begin)/this.duration))
    if(!shot.replay&&isEnd(beat))this.verdicts.add(shot)
    this.shown=beat;this.shownRun=this.run
    return {shot,beat,u,index:this.i,run:this.run,first:this.i===0,last:this.i===shot.beats.length-1,duration:this.duration,offset:this.offset}
  }
}
