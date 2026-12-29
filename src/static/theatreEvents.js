import {judgeRound} from './battleReport.js'
import {unsuccessful,burst,workFacts} from './settlement.js'
// Translate trusted *fields* to stage directions. Message bodies, narration and
// names are never used to infer a victory, a target, a spell, or the next action.
const map=(family,verb,entries)=>Object.fromEntries(Object.entries(entries).map(([mode,title])=>
  [[verb,mode].filter(Boolean).join('_'),{family,verb,mode,label:title}]))
const actions={
  ...map('train','train',{general:'修行',meditate:'凝神入定',stop:'收功',temper:'淬体',study:'参悟',equip:'运转功法',forget:'散去功法',
    impart:'传功',test_root:'测灵根',create_manual:'自创功法',reincarnate:'转世',breakthrough:'破境'}),
  ...map('use','use',{auto:'用物',equip:'穿戴',unequip:'卸下',eat:'服用',array:'布阵',refuel:'为阵续灵',trap:'设伏',inscribe:'落纹',erase:'抹纹',soul:'寄魂'}),
  ...map('forge','make',{brew:'炼丹',forge:'炼器',refine:'精炼',talisman:'制符',breed:'蕴灵育种',copy:'抄录'}),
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
  ...map('harvest','take',{'':'采集',ground:'拾取',vault:'提取',mine:'采矿',harvest:'采收',finished:'完工',started:'开采',interrupted:'采集受阻',empty:'扑空'}),
  ...map('gift','give',{'':'交付',vault:'存入',gift:'赠礼',receive:'收礼',heal:'渡气疗伤'}),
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
  face_give:'give_gift',gift:'give_gift',receive:'give_receive',take_item:'take_ground',collect:'take',transfer:'give',donate:'give',guard:'world_guard',
  meditation:'train_meditate',meditation_started:'train_meditate',meditation_stopped:'train_stop',tempering:'train_temper',manual_studied:'train_study',
  manual_imparted:'train_impart',manual_created:'train_create_manual',manual_forgotten:'train_forget',manual_equipped:'train_equip',
  harvest:'take_harvest',harvest_finished:'take_finished',harvest_started:'take_started',harvest_interrupted:'take_interrupted',harvest_empty:'take_empty',
  breakthrough:'break_through',breakthrough_failed:'break_through',ascend:'break_through',tribulation:'break_trial',bottleneck_reached:'break_bottleneck',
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
  trade_accepted:'trade_accept',trade_cancelled:'trade_cancel',trade_canceled:'trade_cancel',trade_offered:'trade_offer',
  contract_opened:'contract_offer',contract_offered:'contract_offer',contract_accepted:'contract_accept',contract_claimed:'contract_claim',contract_settled:'contract_settle',contract_cancelled:'contract_cancel',
  trade:'trade_offer',contract:'contract_offer',build_finished:'world_complete',construction_finished:'world_complete',construction_completed:'world_complete',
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
  [/furnace_(fail|explo|blast)|^(craft|make|forge|alchem).*?(fail|explo|blast)/,'smoke_burst'],
  [/^alchem|^pill/,'make_brew'],[/^relic|^forge|^make|^craft|treasure/,'make_forge'],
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
const id=x=>str(typeof x==='string'?x:x?.id)
const lookup=(table,k)=>Object.hasOwn(table,k)?table[k]:null
export const castName=x=>str(x?.display_name_ugc?.text)||str(x?.display_name)||str(x?.name)||str(x?.beast_name)||str(x?.actor_name)
const facts=ev=>{
  const root=rec(ev.result)
  return {...rec(ev.ref),...rec(root.data||root)}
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
  if(burst(data))return 'smoke_burst'
  if(data.tool_broken===true||kind==='tool_broken')return 'smoke_broken'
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
  if(cmd==='take'){
    if(data.empty)return 'take_empty'
    if(kind==='harvest_finished')return 'take_finished'
    if(kind==='harvest_started')return 'take_started'
    if(data.interrupted||data.busted)return 'take_interrupted'
    if(data.stock_left!=null||data.last_harvest)return 'take_finished'
    if(data.action==='harvest'||data.work_sec)return 'take_started'
    if(b.from||b.place_id||data.vault_id)return 'take_vault'
    if(data.picked||data.ground_id||str(b.target_id).startsWith('it_'))return 'take_ground'
  }
  if(cmd==='give'&&/^(pl_|org_|vault)/.test(str(b.to||b.target_id)))return 'give_vault'
  if(cmd==='use'&&(data.eq===false||data.equipped===false))return 'use_unequip'
  if(cmd==='use'&&(data.eq===true||data.equipped===true))return 'use_equip'
  if(cmd==='use'&&(b.refuel||data.refueled))return 'use_refuel'
  if(cmd==='join'&&mode==='leave'&&b.target_id)return 'join_retract'
  if(cmd==='join'&&mode==='elect'&&!b.target_id&&path)return 'join_unelect'
  if(cmd==='trade'&&b.heal)return 'give_heal'
  if(cmd==='trade'&&b.soul)return 'soul_enter'
  if(cmd==='trade'&&b.inscribe)return 'use_inscribe'
  const account=path.startsWith('account/')?path.replace('/','_'):''
  for(const key of [compound,account,kind,kind.replace('/','_'),path]){
    if(lookup(aliases,key))return aliases[key]
    if(lookup(actions,key))return key
    if(!key.includes('_'))for(const prefix of ['train','fight','make'])if(lookup(actions,prefix+'_'+key))return prefix+'_'+key
  }
  return families.find(([p])=>p.test(kind))?.[1]||'world_event'
}

export function classify(ev={}){
  const d=facts(ev),key=direction(ev,d)
  const failed=!!(ev.failed||ev.ok===false||ev.result?.ok===false||unsuccessful(d)||d.empty||key==='smoke_burst'||
    /(?:^|_)(?:failed|rejected|backfired|missed|interrupted|defeated|killed)$/.test(ev.kind))
  return {...(lookup(actions,key)||actions.world_event),key,failed}
}


// Every reported attack is considered independently. A command receipt without
// hits warrants a wind-up, not a fabricated hit, injury, loot or fatality.
export function roundOf(d={}){
  const battle=rec(d.combat||d.me?.combat||d.beast_ambush?.combat)
  return rec(d.round_report||d.beast_ambush?.round_report||battle.last_round||d.last_round||d.report||
    (Array.isArray(d.actions)&&d.round!=null?d:null))
}
const elementSet=new Set(['fire','water','wood','earth','metal','ice','thunder','wind','none'])
function elementOf(...items){
  for(const obj of items){
    if(elementSet.has(obj?.element))return obj.element
    const el=Object.entries(rec(obj?.elements)).filter(([k,v])=>elementSet.has(k)&&Number.isFinite(v)&&v>0).sort((a,b)=>b[1]-a[1])
    if(el.length)return el[0][0]
  }
  return ''
}
const rates={move:1840,harvest:2170,gift:1950,letter:1660,trade:2180,market:2020,build:2600,forge:2980,
  smoke:2330,battle:1870,soul:2640,sight:1620,rift:2990,train:2260,use:1870,sect:1840,world:1700,break:3070}
const ratesByMode={study:2550,temper:2280,test_root:2220,meditate:3060,forget:2030,copy:2470,brew:3120,forge:3120,breed:3170,
  talisman:2470,stop:1440,inscribe:2440,eat:2010,portal:2280,guard:1730,defend:1650,death:2480,open:1390}
function highlights(d){
  const out=[]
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
export function compose(ev={},context={}){
  const data=facts(ev),b=rec(ev.body),d=rec(data.result), dir=classify(ev)
  const battle=rec(data.combat||data.beast_ambush?.combat||data.me?.combat)
  const report=roundOf(data), turns=rows(report.actions)
  const self=str(context.self),localReceipt=/^(action|observation|snapshot|practice|journal|rehearsal)$/.test(ev.source)
  const actor=id(ev.actor_id||data.actor_id||data.attacker_id||(!ev.anonymous&&localReceipt?self:''))
  const target=id(ev.target_id||(b.target_id!=='stop'&&b.target_id)||b.pool_id||b.partner_id||b.to||b.dest||b.target||data.target_id||data.beast_id||data.pool_id||data.victim_id||data.to)
  const known=new Map(),get=key=>key ? known.get(key)||context.get?.(key) : undefined
  const learn=(k,prop)=>{
    const data=rec(prop)
    if(!k)return
    const prev=get(k)||{}
    known.set(k,{...prev,...data,id:k,name:castName(data)||castName(prev)})
  }
  for(const m of [...rows(battle.members),...rows(battle.manuals),...rows(report.members),...rows(data.members)]){
    const base=get(m.pool_id||m.beast_id)
    learn(m.id,{...base,...m})
    if(m.id&&m.name)known.set(m.name,known.get(m.id))
  }
  if(ev.actor_name||data.actor_name)learn(actor,{name:ev.actor_name||data.actor_name})
  if(ev.target_name||data.target_name)learn(target,{name:ev.target_name||data.target_name})
  const wildlife=dir.family==='battle'&&['hunt','tame'].includes(dir.mode)
  const beastName=str(data.beast?.name)||str(data.beast)||str(data.beast_name)
  const beastKey=id(data.beast_id||data.pool_id||data.beast?.id||wildlife&&target)
  if(beastKey&&(beastName||wildlife||data.beast_id))learn(beastKey,{beast:true,name:beastName})
  for(const a of turns){
    const beast=a.mode==='pounce'||a.beast===true
    learn(a.id,{...(beast?{beast:true}:{}),name:castName(a)||(beast?beastName:'')})
    for(const hit of rows(a.hits))if(hit.target_name)learn(id(hit.target||hit.target_id),{name:hit.target_name})
  }
  const own=turns.find(a=>a.id===self)
  const result={...report,...rec(report.result),...rec(report.receipt),...rec(own?.result),...rec(own?.receipt),...d,...rec(data.receipt),...data}
  const outcome=judgeRound(report,self,{...result,mode:result.mode||b.mode||dir.mode})
  const won=outcome.won
  const drill=!!(report.drill||battle.drill||context.drill||ev.drill||ev.source==='practice')
  const round=scalar(report.round)??scalar(data.round)??scalar(battle.round)
  const combatId=id(report.combat_id||report.id||battle.id||data.combat_id||ev.combat_id)
  const range=str(report.range||battle.range||data.range)
  const items=Array.isArray(result.drops)&&result.drops.length?result.drops:Array.isArray(result.drop)?result.drop:result.drop?[result.drop]:
    Array.isArray(result.loot_items)?result.loot_items:[result.item||result.product||result.created_item||result.harvest?.item||result.last_harvest?.item].filter(Boolean)
  const prizes=items.map(x=>resolveItem(x,get)).filter(Boolean)
  const item=prizes[0]||resolveItem(first(b.item_id,b.item_key,b.tool_id,b.manual_id,b.base,data.item_id,data.item_key,data.item,rec(b.my_items?.[0]).item_id,
    b.goods,b.material_key,b.mode==='copy'&&b.manual_id),get)
  const matter=Object.keys(rec(b.mats||data.experiment?.mats)).map(key=>resolveItem(key,get)).filter(Boolean)
  const weapon=resolveItem(first(b.weapon_id,data.weapon_id),get)
  const dest=str(data.zone_name||data.dest_name)||str(context.zone?.(b.dest))||castName(get(b.dest))
  const path=ev.path||dir.verb
  const work=workFacts(path,result).filter(([k,v])=>dir.key!=='smoke_burst'||v!=='炸炉')
  const details=[...work.map(([k,v])=>k+' '+v),...highlights(result)]
  if(dir.family==='trade'||dir.family==='sect'||dir.family==='market'){
    const bid=dir.mode==='bid',qty=scalar(result.qty)??scalar(b.qty)
    const price=scalar(result.total_price)??scalar(result.price)??scalar(b.stones)??scalar(b.amount)
    if(price!=null)details.push((bid?'出价 ':dir.mode==='offer'?'标价 ':'')+price+' 灵石')
    if(dir.family==='trade'&&dir.mode==='offer'){
      if(scalar(b.my_stones)>0)details.push('付 '+b.my_stones+' 灵石')
      if(scalar(b.want_stones)>0)details.push('求 '+b.want_stones+' 灵石')
    }
    if(qty!=null&&result.qty==null)details.push('申报 ×'+qty)
  }
  const bodyTarget=get(target)
  if(dir.verb==='take'&&/矿|铁|晶|石脉/.test(castName(bodyTarget))&&['','started','harvest','finished'].includes(dir.mode)){
    dir.mode='mine';dir.label='采矿'
  }
  const base={...dir,actor,target,weapon,item,prizes,matter,details,subject:castName(item)||dest||castName(bodyTarget),range,round,drill,won,
    tool:resolveItem(b.tool_id||data.tool_id,get),location:str(b.parent_id||data.place_id),
    rejected:!!(ev.ok===false||ev.result?.ok===false||ev.failed&&!turns.length&&!['smoke','break','harvest'].includes(dir.family)&&
      data.won==null&&!data.botched&&!data.failed&&!data.busted&&!data.interrupted&&!data.trial_interrupted&&data.succeeded==null),
    pending:!!(ev.pending||data.pending||data.gathering||data.forming||data.under_construction),
    element:elementOf(data,b,get(b.manual_id),weapon,item),fire:str(b.fire||b.fire_mode||data.fire_mode),recipe:str(b.mode||data.mode),
    duration:lookup(ratesByMode,dir.mode)||rates[dir.family],channel:str(b.channel||data.channel||ev.channel),quantity:scalar(data.qty||data.item?.gained_qty),
    craftMode:str(b.mode||data.mode),sender:actor===self}
  const beats=[]
  const add=beat=>beats.push({...base,...beat})
  const ambush=rec(data.beast_ambush)
  const traps=[...rows(data.encounters)]
  if(ambush.intercept&&!traps.some(h=>h.beast_id&&h.beast_id===ambush.beast_id))traps.push(ambush)
  if(data.trap&&typeof data.trap==='object')traps.push({...data.trap,kind:'trap'})
  if(['combat_trap','combat_array'].includes(dir.key))traps.push({...data,kind:dir.mode})
  for(const entry of traps){
    const hit=rec(entry.intercept||entry)
    if(!['trap','array'].includes(hit.kind))continue
    const enemy=id(entry.beast_id||entry.pool_id||entry.target_id||ev.target_id)
    if(enemy&&entry.beast_name)learn(enemy,{name:entry.beast_name,beast:true})
    add({...actions['combat_'+hit.kind],key:'combat_'+hit.kind,target:enemy,duration:1730,
      dead:hit.killed===true,failed:!!hit.dud,ward:scalar(hit.ward),charges:scalar(hit.charges_left),
      broken:hit.burned_out===true,details:highlights(hit)})
  }
  // Keep sequence and target order. Read outcomes only from the corresponding hit.
  const incoming=turns.reduce((n,a)=>n+Math.max(1,rows(a.hits).length),0)
  const cadence=incoming>12?850:incoming>6?1030:incoming>3?1260:1510
  for(const action of turns){
    const mode=action.timeout?'timeout':str(action.mode)||'aim'
    const hitting=rows(action.hits)
    const targets=plural(action.targets).map(id).filter(Boolean)
    const from=id(action.id||action.actor_id)
    const manual=plural(action.manuals).map(x=>resolveItem(x,get)).filter(Boolean)
    const tactic=lookup(actions,'fight_'+mode)||actions.combat_aim
    const dice=Array.isArray(action.dice)?action.dice.filter(d=>typeof d==='boolean'||d===1||d===0):[]
    for(const [n,hit] of (hitting.length?hitting:[{}]).entries()){
      const defenders=Object.entries(rec(hit.intercepted)).filter(([k,v])=>!!k&&Number.isFinite(v)).map(([id,amount])=>({id,amount}))
      const to=id(hit.target||hit.target_id||targets[n]||targets[0])
      const held=resolveItem(action.weapon_id||action.weapon,get)
      const other=turns.find(a=>a.id===to)
      const answering=resolveItem(other?.weapon_id||other?.weapon,get)
      add({...tactic,key:'fight_'+mode,mode,actor:from,target:to,targets,defenders,actorBeast:mode==='pounce'||!!action.beast,
        manual:manual.map(castName).filter(Boolean),weapon:held,replyWeapon:answering,item:resolveItem(action.item_id,get),
        element:elementOf(action,...manual,held),duration:cadence,hit:hitting.length>0,impact:scalar(hit.impact),blocked:truth(hit.blocked),
        ward:scalar(action.ward),targetWard:scalar(other?.ward),dead:false,routed:id(action.routed),
        perfect:action.perfect===true,exposed:action.exposed===true,dice,successes:scalar(action.successes),
        pursuit:hit.pursuit===true,escape:truth(action.escape),timeout:!!action.timeout,injury:scalar(action.injury),won:undefined,
        failed:!!action.timeout||action.escape===false||action.success===false,details:[],subject:''})
    }
  }
  for(const loss of turns.filter(x=>x.body_dead===true))add({...actions.combat_death,key:'combat_death',
    actor:id(loss.id||loss.actor_id),actorBeast:loss.mode==='pounce'||!!loss.beast,
    target:'',details:[],subject:'',mode:'death',won:undefined,dead:true,duration:1460})
  if(!turns.length&&(!beats.length||!['combat_array','combat_trap'].includes(dir.key))){
    const failed=dir.failed||(!turns.length&&data.dud===true)
    const aim=dir.family==='battle'&&(!!battle.id||base.pending)&&!data.last_round&&won==null
    if(dir.key==='combat_ambush'&&beastKey){
      const who=actor!==beastKey&&actor||target!==beastKey&&target||''
      add({actor:beastKey,target:who,actorBeast:true,failed,aim,hit:false})
    }else if(dir.family==='battle'&&['hunt','attack','spar','kill','rob','pounce','siphon','seize'].includes(dir.mode)){
      add({failed,aim,hit:false,ward:scalar(data.ward)})
    }else add({failed,aim,escapable:truth(data.escape)})
  }
  if(!turns.length&&dir.family!=='battle'&&(ambush.combat||ambush.beast_id)&&!traps.length){
    const enemy=id(ambush.beast_id)
    if(enemy)learn(enemy,{name:ambush.beast_name,beast:true})
    add({...actions.combat_ambush,key:'combat_ambush',actor:enemy,actorBeast:true,target:self,duration:1620,failed:false,aim:true})
  }
  const isBattle=beats.some(x=>x.family==='battle')
  const focus=!!self&&(!!actor&&actor===self||target===self||turns.some(a=>a.id===self||plural(a.targets).includes(self))||
    beats.some(b=>b.defenders?.some(x=>x.id===self))||ev.visibility==='private')
  const finished=isBattle&&(outcome.end||dir.key==='combat_end')
  if(!turns.length&&dir.key==='combat_end'&&outcome.end){
    const last=beats.at(-1)
    if(last){last.label=outcome.title;last.failed=won===false}
  }
  if(finished&&(turns.length||dir.key!=='combat_end'&&(prizes.length||details.length||won!=null))){
    const title=outcome.end?outcome.title:'交锋结束'
    const finalFacts=[...details]
    if(own?.escape&&own.zone_id&&context.zone?.(own.zone_id))finalFacts.push('抵达 '+context.zone(own.zone_id))
    add({...actions.combat_end,key:'combat_end',label:title,actor:own?.body_dead?'':own?self:actor,target:'',duration:1600,ward:scalar(own?.ward),details:finalFacts,failed:won===false,subject:''})
  }
  for(const beat of beats){
    if(beat.actor)learn(beat.actor,{})
    if(beat.target)learn(beat.target,{})
    for(const guard of beat.defenders||[])learn(guard.id,{})
  }
  const source=str(ev.source)||'stream'
  const meta={source,id:String(ev.id??''),kind:str(ev.kind),focus,zone:str(ev.zone_id),actor,target,round,combatId,isBattle,finished,
    family:isBattle?'battle':dir.family,mode:dir.mode,verb:dir.verb,drill,failed:dir.failed,
    at:timeId(ev),hint:str(ev.summary),messageId:String(ev.ref?.message_id||data.message_id||''),
    strength:turns.length?4:localReceipt?3:ev.ref?2:1,known,beats}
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
  if(a.id&&b.id&&a.id===b.id&&a.source===b.source)return true
  if(a.messageId&&b.messageId&&a.messageId===b.messageId)return true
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
  if(a.family==='harvest'&&[a.mode,b.mode].includes('started')&&[a.mode,b.mode].includes('finished'))return false
  if(a.isBattle&&(a.round&&b.round&&a.round!==b.round||a.combatId&&b.combatId&&a.combatId!==b.combatId))return false
  if(a.messageId&&b.messageId&&a.messageId!==b.messageId)return false
  return elapsed<(a.family==='letter'?1300:4300)
}
export class CutQueue {
  constructor(){this.reset()}
  reset(){this.past=[];this.queue=[];this.current=null;this.i=0;this.begin=0;this.duration=0;this.run=0}
  cancel(){this.queue=[];this.current=null;this.run++}
  start(shot,now){
    this.current=shot;this.i=0;this.begin=now;this.run++
    this.duration=this.length(shot.beats[0])
  }
  length(beat){return Math.round(beat.duration*(this.current?.replay?1.24:beat.family==='battle'?1:this.queue.length>=2?.68:this.queue.length?.87:1))}
  push(shot,now,replay=false){
    if(!shot?.beats?.length)return false
    if(replay){
      this.cancel()
      this.start({...shot,replay:true},now)
      return true
    }
    const old=this.past.find(({shot:prior,at,feeds})=>match(prior,shot,now-at)&&
      (!feeds.has(shot.source)||prior.source===shot.source||prior.signature&&shot.signature))
    if(old){
      old.feeds.add(shot.source)
      if(shot.strength<=old.shot.strength){
        // A final, richer receipt may follow a bare final round. Append only the
        // new settlement, never the attack animation for a second time.
        const end=shot.beats.at(-1),prev=old.shot.beats.at(-1)
        const richer=shot.finished&&shot.signature&&shot.pattern===old.shot.pattern&&
          (!old.shot.finished||end.won!=null&&prev.won==null||end.details.length>prev.details.length||end.prizes.length>prev.prizes.length)
        if(!richer)return false
        const last=shot.beats.at(-1)
        if(old.shot===this.current||this.queue.includes(old.shot)){
          if(old.shot.beats.at(-1).key==='combat_end')old.shot.beats.pop()
          old.shot.beats.push(last);old.shot.finished=true
        }else{
          old.shot=shot
          return this.enqueue({...shot,beats:[last]},now)
        }
        return true
      }
      const idx=this.queue.indexOf(old.shot),showing=this.current===old.shot
      old.shot=shot
      if(idx>=0){this.queue[idx]=shot;return true}
      if(showing){
        if(shot.signature){this.start(shot,now);return true}
        this.current=shot;return true
      }
      if(!shot.signature)return false
    }else{
      this.past.push({shot,at:now,feeds:new Set([shot.source])})
      if(this.past.length>128)this.past.shift()
    }
    return this.enqueue(shot,now)
  }
  enqueue(shot,now){
    if(!this.current||!this.current.replay&&shot.focus&&(!this.current.focus||shot.isBattle&&!this.current.isBattle)){
      this.start(shot,now);return true
    }
    if(!shot.focus||this.current.replay&&!shot.isBattle)return false
    if(shot.isBattle&&this.current.replay&&shot.focus){this.cancel();this.start(shot,now);return true}
    // Prevent long backlogs during a batch of receipts. Full history lives in
    // the viewer's own ledger and remains playable even after a live cut.
    if(shot.isBattle)this.queue=this.queue.filter(x=>x.isBattle)
    this.queue.push(shot)
    if(this.queue.length>5)this.queue.shift()
    if(this.queue.length>1&&!this.current.replay&&!this.current.isBattle){
      const f=Math.max(0,(now-this.begin)/this.duration)
      if(f<.91&&this.duration>1280){this.duration=Math.round(this.duration*.78);this.begin=now-f*this.duration}
    }
    return true
  }
  step(now){
    if(!this.current)return
    const delta=now-this.begin
    if(delta>=this.duration){
      // Keep each reported hit on screen for at least one frame after a stall.
      if(this.current.beats[++this.i]){
        this.begin=now
        this.duration=this.length(this.current.beats[this.i])
      }else if(this.queue.length)this.start(this.queue.shift(),now)
      else{this.current=null;return}
    }
    const shot=this.current,beat=shot.beats[this.i],u=Math.min(1,Math.max(0,(now-this.begin)/this.duration))
    return {shot,beat,u,index:this.i,run:this.run,first:this.i===0,last:this.i===shot.beats.length-1,duration:this.duration}
  }
}
