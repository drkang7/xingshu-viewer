import {unsuccessful,inProgress,workIntent,workLots,lotTitle} from './settlement.js'
import {deskRound,practiceReports,rejectedOrder} from './playOutcome.js'
// The action desk is a view on the existing scene. This module is deliberately
// free of DOM, storage, network and account credentials.
import {
  list,maybeList,display,text,tr,fmt,modeLabel,verbs,fields,defaults,command,review,canBurn,
  suggestions,contacts,distinguish,links,energySources,proposals,evidenceOptions,visibleTradeItems,
  archiveItems,shopGoods,unique,contractOption,goodsKeys,isEstate,budget,estimateKey,transferable,
  roundKey,namesFor,rememberMessageSources,rememberPlaces,recordBattle,beginBattle,captureBattle,
  rememberDeed,estateReceipt,withoutSecrets,msg,person
} from './playRules.js'
import {normalizeScene,normalizeWorld,roomId} from './playEnvelope.js'
export {normalizeScene,takeOrigin,vaultChoice} from './playEnvelope.js'

export const plans={
  move:['行程','zone','可留空查看能到哪里。'],
  train:['修行','training','可同时选择功法与装备。留空按现有配置推演。'],
  make:['造物','key','查造物条件，投料另按眼前行囊核账。'],
  fight:['猎妖','beast','附上目标兽群的观察信息，胜负取决于实战。'],
  market:['行情','market','选一种商品或一至两张契约核算。']
}
export const pathList=['move','look','take','use','give','train','make','fight','trade','contract','build','join','say']
export const orders={
  meditate:'集体打坐',stop:'集体收功',guard:'护卫道友',release:'解除护卫',move:'一同赶路',
  study:'观照天地',temper:'各自淬体',defend:'各自守御',take:'各采一份'
}
export const has=(obj,key)=>obj!=null&&Object.hasOwn(obj,key)
export const availablePath=path=>pathList.includes(path)
export const shortError=e=>e instanceof Error?e.message:'操作未完成，请稍后重试。'
export const lines=(...parts)=>parts.filter(s=>s!=null&&s!==false&&s!=='').join(' · ')
export const pct=n=>Number.isFinite(n)?(+(n*100).toFixed(1))+'%':'未显'
export const remaining=(r,now=Date.now())=>Number.isFinite(r.until)?Math.max(0,Math.ceil((r.until-now)/1000)):null
export const vessel=l=>has(l.me,'spirit_vessel')?l.me.spirit_vessel:l.me_detail?.spirit_vessel
const position=l=>{
  const v=vessel(l)
  return [l.zone?.id,roomId(l),v?.item_id,v?.holder_type,v?.holder_id,v?.zone_id,!!v]
}
export const stage=r=>JSON.stringify([r.key,...position(r.look)])
export function checkExit(r,fresh){
  if(fresh?.me?.id!==r.id||JSON.stringify(position(fresh))!==JSON.stringify(position(r.look)))
    throw Error('持有者、载体或地点已变化，请刷新后重新核对。')
}
export const roleKey=raw=>JSON.stringify([raw.observer?'watch':raw.demo?'drill':'play',raw.snap?.world_epoch||'',raw.id||''])
export const byId=(items,id)=>list(items).find(o=>o.id===id)
export function makeRole(raw){
  return updateRole({key:roleKey(raw),id:raw.id,observer:!!raw.observer,demo:!!raw.demo,logs:[],reports:[],seen:new Set()},raw)
}
export function updateRole(role,raw,now=Date.now()){
  if(role.key!==roleKey(raw))throw Error('角色或天地已改变，请重新打开。')
  const prev=role.look?.combat,l=normalizeScene(raw.look,role.look)||{},m=l.me||{},snap=normalizeWorld(raw.snap)
  role.observedAt=raw.observedAt||raw.updated||now
  role.effectsAt=raw.effectsAt||raw.hydratedAt||role.observedAt
  const z=l.zone||{}
  const me={...m,id:role.id,name:m.name||raw.name,orgs:maybeList(m.orgs)}
  if(typeof m.qi==='string'&&m.qi.includes('/')){
    const n=Number(m.qi.split('/')[0])
    if(Number.isFinite(n))me.qi=n
  }
  const here={...l.here}
  role.snap={...snap,zones:Object.fromEntries(Object.entries(snap.zones||{}).map(([id,zone])=>[id,zone?.id===id?zone:{...zone,id}]))}
  role.invalid=!!raw.invalid
  role.effectsError=!!raw.effectsError
  role.look={...l,me,zone:z,here,manuals:maybeList(l.manuals??l.me_detail?.manuals),
    active_effects:(raw.demo?l.active_effects:raw.effects)??l.me_detail?.active_effects??l.active_effects}
  const c=l.combat
  if(c){
    const reset=!prev||role.lastCombat!==roundKey(c)
    if(reset){
      if(!prev||c.id!==prev.id)beginBattle(role)
      role.until=undefined
    }
    const seconds=Number(c.remaining)
    if(c.remaining!=null&&Number.isFinite(seconds)){
      const deadline=Number.isFinite(raw.battleUntil)?raw.battleUntil:role.observedAt+Math.max(0,seconds)*1000
      // Reopening a panel must not silently buy another 60 seconds.
      role.until=Math.min(role.until??Infinity,deadline)
    }
  }else role.until=undefined
  role.lastCombat=roundKey(c)
  rememberPlaces(role)
  captureBattle(role)
  if(deskRound(l))recordBattle(role,l)
  if(raw.messages)rememberMessageSources(role,list(raw.messages).map(msg=>msg.outgoing||msg.from_id===role.id?
    {...msg,outgoing:true,channel:msg.channel||'dm',to_id:msg.to_id||msg.target_id}:msg))
  if(role.demo&&Array.isArray(l.practiceHistory))role.reports=practiceReports(role.reports,list(l.practiceHistory))
  return role
}
export const actionLabel=(path,v={})=>{
  if(!has(verbs,path))return '行动'
  const [title,key]=verbs[path]
  return key&&v[key]?modeLabel(path,v[key]):title
}
function waitingFor(path,body,request,data){
  if(path==='trade'&&(request.offer||body.action==='offer'))return '待签收'
  if(path==='trade'&&body.action==='accept')return '待交割'
  const lot=path==='make'&&workLots(data.forming).find(x=>x.remaining!==0)
  return lot?lotTitle(lot.role):'待结算'
}
function objectMessage(path,request,data){
  if(!data.item||data.note||data.message||data.summary||data.outcome)return msg(data)
  // An object on a handoff receipt is not necessarily an acquisition.
  const label=path==='give'?'交付物品':path==='trade'&&request.intent==='soul'?'承魂器':''
  return label?lines(label,display(data.item)):msg(data)
}
export function record(role,path,body,data,origin){
  if(!data||body?.preview||!pathList.includes(path))return
  const request=workIntent(path,body||{},data,path,origin)
  const cmd={path,body:body||{},title:request.label||actionLabel(path,body||{})}
  if(path==='build')rememberDeed(role,cmd.body,data)
  const round=deskRound(data,false,path,cmd.body)
  const battle=['fight','move','use'].includes(path)||data.combat||round||data.beast_ambush
  const receipt=battle?recordBattle(role,data,cmd):undefined
  const judged=request.pending?{...data,pending:true}:data
  const failed=request.denied||rejectedOrder(data)||unsuccessful(receipt?{...judged,won:receipt.won}:judged)
  const pending=!failed&&!receipt&&(inProgress(judged)||!round&&!!data.combat?.submitted)
  const waitLabel=pending?waitingFor(path,cmd.body,request,data):''
  const wait=waitLabel==='待签收'?'提议已送出，等待对方签收。':waitLabel==='待交割'?'签收请求已送出，等待交割回执。':'已受理，等待结算。'
  const message=receipt?.message||(path==='build'&&!request.intent&&estateReceipt(data))||
    (failed&&!data.note?'未成，详情见回执。':pending&&!data.note?wait:objectMessage(path,request,data))
  const entry={at:new Date().toLocaleTimeString('zh-CN',{hour12:false}),ok:!failed,pending,
    path,mode:body?.mode,title:receipt?.title||cmd.title,message,receipt,...pending&&{waitLabel},data:withoutSecrets(data)}
  role.logs.unshift(entry)
  role.logs.length=Math.min(role.logs.length,80)
  return entry
}
export function outcome(role,path,data){
  const entry=role.logs[0]
  if(entry?.path===path&&JSON.stringify(entry.data)===JSON.stringify(withoutSecrets(data)))return entry
  const request=workIntent(path,{},data)
  const judged=request.pending?{...data,pending:true}:data
  const failed=request.denied||rejectedOrder(data)||unsuccessful(judged)
  const pending=!failed&&inProgress(judged)
  return {ok:!failed,pending,...pending&&{waitLabel:waitingFor(path,data,request,data)},
    title:request.label||actionLabel(path,data),message:objectMessage(path,request,data),data:withoutSecrets(data)}
}

// Contextual actions are suggestions only. They never submit a command and
// resolve by exact object id. In particular a remote observation is not a move.
export function choicesFor(r,p){
  if(!p?.id)return []
  const l=r.look,h=l.here,id=p.id
  const rows=[]
  const add=(name,path,body,art='forward')=>rows.push({name,path,body,art})
  const go=()=>add('移步此处','move',{dest:id},'north')
  const inspect=()=>add('神识探查','look',{target:id},'eye')
  const item=byId(l.bag,id),person=byId(h.people,id),site=byId(h.places,id),pool=byId(h.pools,id)
  if(has(r.snap.zones,id)){go();return rows}
  if(r.id===id){
    add(l.me.cult?'收功':'打坐','train',{action:l.me.cult?'stop':'meditate'},'wind')
    add('淬体','train',{action:'temper'},'shield')
    add('参悟','train',{action:'study'},'help')
    if(l.me.bn||l.me.trial)add('冲关','train',{action:'breakthrough'},'crystal')
    if(vessel(l))add('自行离器','move',{dest:'out'},'wind')
    else if(l.me.body_dead)add('转世','train',{action:'reincarnate'},'dawn')
  }else if(item){
    const nonDeed=!isDeed(item)
    if(nonDeed){
      if(authenticity(item,p)==='未鉴')add('鉴识','look',{target:id},'eye')
      add(item.eq?'卸下':'用物','use',{item_id:id,mode:'auto'},'play')
      if(!item.eq&&['pill','food'].includes(item.kind))add('服食','use',{item_id:id,mode:'eat'},'play')
      if(!item.eq)add('用作材料','make',{mode:'brew',mats:{[id]:1}},'flame')
    }
    add('交付','give',{item_id:id},'share')
    add('挂牌','contract',{action:'offer',template:'sell',item_id:id},'market')
    add('面交','trade',{action:'offer',my_items:{[id]:1}},'folk')
  }else if(['beast','monster'].includes(pool?.type)||byId(l.combat?.members,id)?.beast){
    for(const m of ['hunt','tame','siphon','seize'])add(tr(m),'fight',{mode:m,target_id:id},'sword')
  }else if(pool||byId(h.ground,id)||byId(h.arrays,id)){
    add(pool?pool.stock===0&&!pool.place_id?'搜寻':'采集':byId(h.arrays,id)?'收阵':'拾取','take',{target_id:id},'flower')
    if(pool)add('切磋','fight',{mode:'spar',target_id:id},'sword')
    if(byId(h.arrays,id)){
      add('补给阵眼','use',{mode:'array',item_id:id},'crystal')
      add('交付阵眼','give',{target_id:id},'share')
    }
  }else if(site){
    if(site.kind!=='stele'&&l.zone.inside!==id)go()
    else if(l.zone.inside===id&&!vessel(l))add('离开此室','move',{dest:'out'},'north')
    if(site.kind==='portal'&&site.link_id)add('借道星门','move',{dest:site.link_id},'north')
    if(site.kind==='stele')add('抄录','make',{mode:'copy',route:id},'copy')
    add('取用','take',{target_id:id},'flower')
    add('入库','give',{target_id:id},'share')
    add('管理','build',{kind:'manage',name:id},'shield')
    add('护卫','fight',{mode:'guard',target_id:id},'shield')
  }else if(person?.kind==='shop'||p.kind==='shop'){
    if(person){
      add('选购','trade',{action:'npc_buy',partner_id:id},'market')
      add('出售','trade',{action:'npc_sell',partner_id:id},'share')
      add('商号任免','join',{action:'steward',org_id:id},'folk')
      add('面交','trade',{action:'offer',partner_id:id},'market')
      add('交付','give',{target_id:id},'share')
      add('护卫','fight',{mode:'guard',target_id:id},'shield')
      add('切磋','fight',{mode:'spar',target_id:id},'sword')
    }
    const manager=p.steward_id||person?.steward_id
    if(manager!==r.id)add(manager?'私信掌柜':'私信商号','say',{channel:'dm',target_id:manager||id},'share')
  }else if(byId(l.manuals,id)){
    for(const [action,n] of [['study','参悟'],['equip','运转'],['impart','传法'],['forget','忘却']])
      add(n,'train',{manual_id:id,action},'help')
  }else if(person||/^p_/.test(id)){
    add('私信','say',{channel:'dm',target_id:id},'share')
    if(person){
      add('交付','give',{target_id:id},'share')
      add('面交','trade',{action:'offer',partner_id:id},'market')
      add('护卫','fight',{mode:'guard',target_id:id},'shield')
      add('切磋','fight',{mode:'spar',target_id:id},'sword')
    }
  }else if(/^org_/.test(id)||byId(maybeList(r.snap.orgs),id)){
    const joined=maybeList(l.me.orgs).some(o=>(o.org_id||o.id)===id)
    add(joined?'宗门事务':'递拜帖','join',{action:joined?'deposit':'join',org_id:id},'folk')
    if(joined)add('宗门传音','say',{channel:'org',target_id:id},'share')
  }else if(p.template||/^ct_/.test(id)){
    const b={contract_id:id,witness:!!(p.terms?.witness||p.witness)}
    const mine=p.creator_id===r.id
    if(!mine)add(p.template==='auction'?'竞价':'接受','contract',{...b,action:p.template==='auction'?'bid':'accept'},'market')
    add('提货','contract',{...b,action:'claim'},'crystal')
    if(mine||p.template!=='auction')add('结清','contract',{...b,action:'settle'},'crystal')
    if(mine)add('撤销','contract',{...b,action:'cancel'},'crystal')
  }else if(/^trd_/.test(id)||p.trade_id||p.party_a||p.from_id&&p.to_id||p.from&&p.to){
    const incoming=(p.party_b||p.to||p.to_id)===r.id
    const outgoing=(p.party_a||p.from||p.from_id)===r.id
    if(incoming||outgoing)add(incoming?'核对签收':'撤回面交','trade',{action:incoming?'accept':'cancel',trade_id:id,heal:!!p.heal,inscribe:!!p.inscribe,soul:!!p.soul},'market')
  }
  if(p.zone_id&&p.zone_id!==l.zone.id&&has(r.snap.zones,p.zone_id))add('前往所在地域','move',{dest:p.zone_id},'north')
  if(!rows.some(o=>o.path==='look'))inspect()
  return rows
}
export const isDeed=it=>it.kind==='deed'||it.key==='land_deed'||it.item_key==='land_deed'
// Keep a missing or unpublished appraisal distinct from both “fake” and “real”.
export function authenticity(item,detail=null){
  const state=detail?.authenticity??item?.authenticity
  if([true,'genuine','authentic','real'].includes(state))return '真品'
  if([false,'fake','counterfeit'].includes(state))return '赝品'
  if(state==='chaotic')return '混乱'
  if(state!=null&&state!=='unknown'&&state!=='')return text(state,'')
  return detail?.inspected||item?.inspected?'真伪未显':'未鉴'
}
export const identify=p=>p?.id?p:p&&typeof p==='object'?{...p,id:p.contract_id||p.trade_id||p.item_id||p.actor_id||p.org_id||p.place_id||p.pool_id}:null
export function initial(r,path,body={}){
  if(!availablePath(path))throw Error('未知操作。')
  const [,key,modes]=verbs[path]
  if(key&&body[key]&&!modes.includes(body[key]))throw Error('未知操作方式。')
  return defaults(path,{...body},r)
}
// Never carry money, auction terms or an old recipient across a mode switch.
export function change(r,path,v,k,x,opt){
  const [,id]=verbs[path]
  if(k===id&&id){
    if(v[id]===x)return v
    const keep={}
    if(path==='make')Object.assign(keep,{mats:v.mats,custom_name:v.custom_name})
    if(path==='fight'&&!['defend','guard'].includes(x)&&!['defend','guard'].includes(v.mode))keep.target_id=v.target_id
    if(path==='use'&&byId(r.look.bag,v.item_id))keep.item_id=v.item_id
    if(path==='say'){
      keep.text=v.text
      if(['dm','anonymous_dm'].includes(x)&&['dm','anonymous_dm'].includes(v.channel))keep.target_id=v.target_id
    }
    if(path==='trade'&&v.partner_id&&v.action?.startsWith('npc_')&&x.startsWith('npc_'))keep.partner_id=v.partner_id
    if(path==='join'&&fields(path,{action:x})[0].kind===fields(path,v)[0].kind&&(x==='join')===(v.action==='join'))keep.org_id=v.org_id
    if(path==='build'&&isEstate(x)&&isEstate(v.kind)&&x!=='stele')Object.assign(keep,{plot_id:v.plot_id,org_id:v.org_id})
    return initial(r,path,{...keep,[id]:x})
  }
  const next={...v,[k]:x}
  if(path==='make'){
    if(v.mode==='copy'&&x&&['route','manual_id'].includes(k)){next[k==='route'?'manual_id':'route']='';next.pages=''}
    if(k==='mats'&&v.catalyst&&!x[v.catalyst])next.catalyst=''
  }
  if(path==='contract'){
    if(k==='template'&&x!==v.template)return initial(r,path,{action:'offer',template:x})
    if(k==='contract_id'&&x!==v.contract_id)Object.assign(next,{ruling_winner:'',item_id:'',witness:!!(opt?.terms?.witness||opt?.witness)})
  }
  if(path==='use'&&k==='item_id'&&v.host_id===x)next.host_id=''
  if(path==='join'&&k==='org_id')next.target_id=''
  if(path==='trade'){
    if(k==='partner_id'&&x!==v.partner_id)Object.assign(next,{want_items:{},goods:'',goodsType:'',
      item_id:v.action==='npc_sell'&&byId(r.look.bag,v.item_id)?v.item_id:''})
    if(k==='trade_id'&&v.action==='accept')Object.assign(next,{heal:!!opt?.heal,inscribe:!!opt?.inscribe,soul:!!opt?.soul})
    if(k==='soul')Object.assign(next,{heal:false,inscribe:false,my_qi:0,my_stones:0,want_stones:0,my_items:{},want_items:{},item_id:''})
    if(k==='heal'&&x)Object.assign(next,{inscribe:false,my_qi:Number(v.my_qi)||50})
    if(k==='inscribe'&&x)Object.assign(next,{heal:false,my_qi:0})
    if(k==='goods')next.goodsType=opt?.goodsType
  }
  if(path==='build'){
    if(k==='name'&&v.kind==='manage'&&x!==v.name)Object.assign(next,{link_id:'',demolish:false,allow_add:'',allow_remove:'',allow_clear:false,entry_policy:'',crop:'',cultivar:'',mats:{},root_id:'',venue_fee_bps:''})
    if(k==='crop'&&v.crop!==x)next.root_id=''
    if(k==='parent_id'&&x)Object.assign(next,{org_id:'',plot_id:''})
    if(k==='plot_id'&&opt?.tier==='owned')next.org_id=opt.org||''
  }
  if(k==='manual_id'){
    const slots=(byId(r.look.combat?.manuals,x)?.slots)??(x?5:2)
    if(Number(v.focus)>slots)next.focus=slots
  }
  return initial(r,path,next)
}

// Planning is a read. Bring a reviewed pile back to the very same workbench
// (forging, transcribing, etc.) without losing the tool, flame or page list.
export function fromWorkshop(r,seed,v){
  const next=initial(r,'make',seed||{mode:'brew'})
  const target=v.target||''
  const values=change(r,'make',next,'mats',{...(v.mats||{})})
  if(values.mode!=='copy')values.target_key=target.includes(':')?'':target
  return values
}
export const isMultiple=(r,f,v)=>f.kind==='guard'&&!r.look.combat||f.kind==='contact'&&v.channel==='dm'||['training','market'].includes(f.kind)
export function appendTargets(selected,value,kind){
  const parse=s=>String(s||'').split(/[,，]/).map(t=>t.trim()).filter(Boolean)
  const incoming=parse(value)
  if(!incoming.length||incoming.some(id=>/\s/.test(id)))throw Error('请填写完整编号，多人以逗号分隔。')
  const previous=parse(selected)
  if(kind==='guard'&&incoming.includes('stop')){
    if(incoming.length!==1)throw Error('解除护卫请单独选择。')
    return 'stop'
  }
  const ids=[...new Set([...(kind==='guard'?previous.filter(x=>x!=='stop'):previous),...incoming])]
  if(kind==='contact'&&ids.length>6)throw Error('署名私信最多同时发给六位修士。')
  if(kind==='market'&&ids.length>2)throw Error('至多比较两张契约，请先移除旧选。')
  return ids.join(',')
}
export function optionRows(r,allies,f,v,{data,vault='',draw=false,mine=false,extra=[]}={}){
  const k=f.kind,l=r.look
  const own={id:'self',name:'自己',detail:person(r)}
  const bag=list(l.bag).filter(o=>!isDeed(o))
  const opts=kind=>suggestions(r,kind)
  const allContacts=()=>unique([...contacts(r,allies),...list(r.snap.actors).filter(o=>o.id!==r.id&&o.kind!=='shop'&&o.kind!=='estate').map(o=>({...o,source:o.zone_id?r.snap.zones[o.zone_id]?.name:'山河名录'}))])
  const others=allies.filter(a=>a.id!==r.id&&a.look.zone.id===l.zone.id&&a.snap.world_epoch===r.snap.world_epoch).map(a=>({...a.look.me,id:a.id,source:'我的角色'}))
  const regular=()=>{
    if(vault){
      const stuff=archiveItems(data)
      if(k==='take'&&data&&!data.vault_hidden){
        if(data.vault_stones>0)stuff.unshift({id:vault,name:'提取库银',detail:'余 '+fmt(data.vault_stones)+' 石'})
        if(data.garden_pool?.id)stuff.unshift({...data.garden_pool,name:text(data.garden_pool.name,'采收药圃')})
      }
      return stuff
    }
    if(k==='winner'){
      const c=data?.contract||data
      if(!c)return []
      const names=namesFor(r,allies)
      return [
        {id:c.creator_id,name:c.creator_name||names.get(c.creator_id)||'契约出资人',detail:'出资方'},
        {id:c.terms?.target_id,name:c.terms?.target_name||names.get(c.terms?.target_id)||'契约相对方',detail:'相对方'}
      ]
    }
    if(k==='usable'||k==='host'){
      if(k==='host')return [own,...opts('beast'),...bag.filter(o=>o.id!==v.item_id)]
      const arrays=['array','soul','auto'].includes(v.mode)?list(l.here.arrays).map(o=>({...o,detail:'阵眼'})):[]
      return [...(v.mode==='erase'?[own]:[]),...arrays,...bag,...(v.mode==='soul'?list(l.here.ground).map(o=>({...o,detail:'地面'})):[])]
    }
    if(f.key==='item_id'&&v.soul)return bag.filter(o=>transferable(o)&&o.qty===1)
    if(f.key==='root_id'){
      // New gardens have a default crop. Existing gardens can retain a crop
      // the public listing does not identify; keep their other roots visible.
      const crop=v.crop||(v.kind==='garden'?'spirit_herb':'')
      return bag.filter(o=>(!crop||(o.key||o.item_key)===crop)&&o.qty>0&&!o.eq&&(!(v.parent_id||v.org_id)||transferable(o)))
    }
    if(f.key==='catalyst')return bag.filter(o=>v.mats?.[o.id]||v.mats?.[o.key])
    if(k==='mats'||k==='medium'){
      if(draw){
        const sources=energySources(r,k==='medium'?f.path==='fight':canBurn(f.path,v))
        if(f.path!=='fight')return sources
        return sources.map(o=>o.id==='@stones'?{...o,detail:lines(o.limit!=null&&'余 '+fmt(o.limit)+' 石','按灵石数量引灵')}:o)
      }
      return bag
    }
    if(k==='items')return list(l.bag)
    if(k==='wanted')return visibleTradeItems(data)
    if(['member','application','successor'].includes(k)){
      const roster=data?.org||data
      if(k==='application')return list(roster?.applications).map(o=>({...o,id:o.id,name:o.name||o.actor_name,detail:o.prior?'曾有入门记录':'待答复'}))
      return list(roster?.members).filter(o=>(o.actor_id||o.id)!==data?.current).map(o=>({...o,id:o.actor_id||o.id,name:o.name||o.actor_name,detail:lines(o.title,o.realm)}))
    }
    if(k==='goods')return data?shopGoods(r,data):[]
    if(k==='contract'||k==='market'){
      const raw=list(data?.contracts??data?.items??(!mine?r.snap.contracts:[]))
      const cards=raw.map(o=>contractOption(r,o))
      return k==='market'?[...cards,...goodsKeys(r,raw)]:cards
    }
    if(k==='trade')return proposals(r,v.action)
    if(k==='link')return links(r,v.name)
    if(k==='evidence')return evidenceOptions(r,data)
    if(k==='contact'||k==='person'&&['hunter_id','arbitrator_id'].includes(f.key))return allContacts()
    if(k==='guard'&&l.combat)return list(l.combat.members).filter(o=>o.id!==r.id&&!o.beast)
    if(k==='fighter'&&l.combat)return list(l.combat.members).filter(o=>o.id!==r.id)
    if(k==='guard')return [...opts(k),...others]
    if(k==='treasury')return [...opts('myOrg').map(o=>({...o,detail:'组织公库'})),...opts('shop').map(o=>({...o,detail:'商号结余'}))]
    if(k==='lookup')return [...opts(k),...allContacts(),...evidenceOptions(r),...proposals(r)]
    if(k==='dest'||k==='zone'&&f.label?.includes('星门')){
      const gates=opts('place').filter(o=>o.kind==='portal'&&o.link_id)
        .map(o=>({id:o.link_id,link_id:o.link_id,kind:'route',name:display(o)+' · 传送',detail:o.target_zone_id?r.snap.zones[o.target_zone_id]?.name||o.target_zone_id:'已连接星门'}))
      const near=new Set((Array.isArray(l.zone.neighbors)?l.zone.neighbors:[]).map(o=>o.id||o))
      if(k==='zone')return [...gates,...opts('zone')]
      const all=opts('dest').map(o=>o.id==='out'?{...o,name:vessel(l)?'自行离器':'回到上层',
        detail:vessel(l)?'离开承魂器，回到残魂状态':''}:near.has(o.id)?{...o,detail:lines('官道相邻',tr(o.safety||''))}:o)
      const ancient=l.zone.ancient_realm||r.snap.ancient_realm
      const rift=ancient?.paths?Object.entries(ancient.paths).map(([id,label])=>({id,name:text(label,id),detail:'古秘境通路'})):
        ancient?.entry&&ancient.entry_zone===l.zone.id?[{id:ancient.entry,name:ancient.title||'碎星古境',detail:'随机落点'}]:[]
      return [...rift,...gates,...all.filter(o=>o.detail||!has(r.snap.zones,o.id)),...all]
    }
    if(k==='manual'&&l.combat&&['move','fight'].includes(f.path))return list(l.combat.manuals)
    if(k==='org'&&(f.path==='build'||['leave','grant','transfer','elect','unelect','kick','approve','reject','open','review','deposit'].includes(v.action)))return opts('myOrg')
    if(k==='place'&&f.key==='parent_id')return opts('place').filter(o=>o.id===l.zone.inside)
    if(k==='plot')return opts('plot').filter(o=>v.kind!=='plot'||o.tier!=='owned').map(o=>({...o,detail:lines(
      o.tier==='owned'?'持契':o.tier==='prime'?'黄金地':'普通地',
      o.price!=null&&'契价 '+fmt(o.price),o.fee!=null&&'地价 '+fmt(o.fee),o.tax!=null&&'日税 '+fmt(o.tax)
    )}))
    if(f.key==='crop'&&k==='key'){
      const crops=Object.entries(l.here.plots?.crops||{})
      if(crops.length)return crops.map(([id,name])=>({id,key:id,name:text(name,tr(id)),detail:'当地可种'}))
    }
    if(k==='key')return goodsKeys(r,extra)
    return [...opts(k),...(['person','recipient','target'].includes(k)?others:[])]
  }
  return distinguish(regular())
}
export function readPlan(f,v,r,{vault='',mine=false,cursor='',page=1}={}){
  const k=f.kind
  if(['contract','market'].includes(k))return ['contracts',{...(mine?{mine:1}:{}),...(cursor?{cursor}:{})}]
  if(k==='wanted'&&!v.partner_id)return null
  const target=vault||(['member','application','successor'].includes(k)?v.org_id:
    k==='winner'?v.contract_id:k==='goods'||k==='wanted'?v.partner_id:k==='evidence'?r.id:'')
  if(!target)return null
  return ['look',{target,all:1,page}]
}
export function blurb(r,p,o){
  if(o.detail)return text(o.detail,'')
  const z=has(r.snap.zones,o.id)&&r.snap.zones[o.id]
  if(z)return lines(tr(z.safety||''),z.ring?'第 '+z.ring+' 环':'',r.look.zone.id===o.id?'此地':'')
  if(o.slots!=null)return lines(fmt(o.slots)+' 槽','攻 '+fmt(o.attack),'守 '+fmt(o.guard),'身 '+fmt(o.stride))
  if(o.qty!=null)return lines('× '+fmt(o.qty),o.eq?'佩戴中':'',o.bound||o.starter_bound?'绑定':'',o.condition!=null&&'完好 '+fmt(o.condition)+'%',o.val!=null&&'灵值 '+fmt(o.val),!isDeed(o)&&byId(r.look.bag,o.id)?authenticity(o,r.look.bag_details?.[o.id]):'')
  if(o.stock!=null)return lines('余 '+fmt(o.stock),o.scattered?'受惊暂匿':'',text(o.threat,''))
  if(o.ward!=null)return lines('护体 '+pct(o.ward),o.joins>r.look.combat?.round&&'第 '+o.joins+' 轮入场')
  return lines(o.source,o.realm,o.comprehension!=null&&'领悟 '+fmt(o.comprehension)+'%',o.equipped?'已运转':'',o.source||o.realm?'':tr(o.type||o.kind||''))
}
export function preflight(r,path,v){
  const cmd=command(path,v,r)
  const b=cmd.body,l=r.look,c=l.combat
  // Blank defaulted quantity controls use the same explicit value on the
  // receipt, in the quote and on the wire. Partial-lot fields stay optional.
  if(b.qty==null&&fields(path,v).some(f=>f.key==='qty'&&f.initial===1))b.qty=1
  if(path==='build'&&isEstate(b.kind)){
    const q=budget(r,b)
    if(!q.extra&&b.kind!=='stele'&&!q.site)throw Error('请选择地块，或进入母室接建。')
    if(q.buy&&q.total==null)throw Error('当前契价未显，请先查地契。')
  }
  if(path==='move'){
    const notes=[]
    if(c)notes.push('突围未成可能遭受追击。')
    if(l.gathering||l.me.cult||l.dismantling)notes.push('移步将中断当前活动。')
    if(b.dest==='out'&&vessel(l))notes.push('自行离器会回到残魂状态，留在原地，无法隔空重新寄入。')
    const ancient=l.zone.ancient_realm||r.snap.ancient_realm
    if(b.dest==='rift'||b.dest===ancient?.entry||has(ancient?.paths,b.dest))notes.push('古秘境全境荒野，进入时可能随机落点。')
    else if(r.snap.zones[b.dest]?.safety==='wild')notes.push('进入荒野有遇袭或陨落风险。')
    cmd.risk=notes.join('')||cmd.risk
  }
  if(['fight','move','use'].includes(path)){
    cmd.roundKey=roundKey(c)
    if((b.focus||0)>Math.min(5,byId(c?.manuals,b.manual_id)?.slots??(b.manual_id?5:2)))throw Error('专注超过所选功法的槽位。')
    if(c){
      if(path!=='move'&&c.submitted)throw Error('本轮已表态，请等待结算。')
      if(remaining(r)===0)throw Error('本轮已到时，请刷新交锋。')
      if(path==='fight'&&byId(c.members,b.target_id)?.joins>c.round)throw Error('目标尚未入场。')
    }
  }
  if(path==='give'&&b.target_id==='ground')cmd.risk='物品将落在地上，他人也能拾取。'+(cmd.risk||'')
  if(path==='use'&&b.mode==='auto'){
    const it=byId(l.bag,b.item_id)
    if(it&&!it.eq&&['pill','food'].includes(it.kind)&&authenticity(it,l.bag_details?.[it.id])!=='真品')
      cmd.risk='尚未确认这件食物或丹药为真品，使用可能消耗原件。'
  }
  return {...cmd,stage:stage(r)}
}
export function checkCurrent(r,cmd){
  if(cmd.stage!==stage(r))throw Error('角色或位置已变，请重新核对。')
  if(cmd.estimate&&cmd.estimate!==estimateKey(r,cmd.body))throw Error('地价或库存已变，请重新核对。')
  if(cmd.roundKey!==undefined&&cmd.roundKey!==roundKey(r.look.combat))throw Error('轮次已变，请查看最新战况。')
  if(cmd.roundKey&&r.look.combat?.submitted&&cmd.path!=='move')throw Error('本轮已表态。')
  if(cmd.roundKey&&remaining(r)===0)throw Error('本轮已到时，请刷新战况。')
}
export function quote(r,b,d){
  const buying=b.action==='npc_buy'
  const key=buying?b.item_key:byId(r.look.bag,b.item_id)?.key
  const lot=list(d.npc_lots).find(o=>(o.id||o.item_id)===b.item_id)
  const bid=d.npc_lot_bids?.[b.item_id]??d.npc_bids?.[key]
  const unit=buying?(lot?.unit??d.npc_shop?.sell_prices?.[key]):bid?.unit
  const cap=buying?(lot?.qty??d.npc_stock?.[key]):bid?.demand
  if(cap!=null&&b.qty>cap)throw Error('商号目前可交易 '+fmt(cap)+' 份，请调整数量。')
  if(!Number.isSafeInteger(unit)||unit<=0)throw Error('商号未对此货报价，请重新查看。')
  const subtotal=BigInt(unit)*BigInt(b.qty??1)
  return {单价:unit+' 石',合计:subtotal.toLocaleString('zh-CN')+' 石',可交易:cap==null?'未显':fmt(cap)+' 份',unit}
}
export async function verify(r,cmd,{read,preview,signal}){
  const {path,body:b}=cmd
  const game={api:{call:(_a,_b,path)=>read(path,{})},read:(_key,path,params)=>read(path,params)}
  const result={proof:await review(game,r,cmd,signal),risk:cmd.risk||''}
  if(signal.aborted)throw Error('已关闭核对。')
  if(path==='trade'&&['npc_buy','npc_sell'].includes(b.action)){
    const d=await read('look',{target:b.partner_id})
    const {unit,...proof}=quote(r,b,d)
    result.expectedUnit=unit
    result.proof=proof
  }
  if(path==='train'&&b.action==='breakthrough'){
    const d=await preview(path,b)
    const prep=d?.prep
    result.preview=d
    if(!r.demo){
      if(!prep)result.block='未取得完整冲关预演。'
      else if(prep.at_max)result.block='已达境界上限。'
      else if(prep.trial&&!Object.keys(b.mats||{}).length)result.block='冲关中，追加灵髓前请先投料。'
      else if(!prep.trial&&!d.at_bottleneck)result.block='修为圆满方可冲关。'
      else if(!prep.trial&&(prep.requires_essence??prep.reference>0)&&!prep.essence)result.block='请先投入灵髓。'
      if(prep?.lethal_risk||prep?.expiry_risk)result.risk=lines(prep.lethal_risk&&'可能殒命',prep.expiry_risk&&'可能寿尽',text(prep.line,''))
    }
  }
  if(path==='move'&&!r.look.combat&&(has(r.snap.zones,b.dest)||b.dest==='rift'||has((r.look.zone.ancient_realm||r.snap.ancient_realm)?.paths,b.dest))){
    const d=await preview(path,b)
    result.preview=d
    const ancient=r.look.zone.ancient_realm||r.snap.ancient_realm
    const rift=b.dest==='rift'||b.dest===ancient?.entry||has(ancient?.paths,b.dest)
    if(!d?.ready)result.block=text(d?.note,'当前不可直达。')
    else if(!rift&&Array.isArray(d.route)&&!d.route.length)result.block='没有可走的路线，请核对所在地域和目的地。'
    if(!result.risk&&list(d?.route).some(o=>o.safety==='wild'))result.risk='途中经过荒野，可能遇袭。'
  }
  return result
}

export function teamCommand(r,order,v){
  if(!has(orders,order))throw Error('未知协同行动。')
  let path='train',body={action:order}
  if(order==='move'){path='move';body={dest:v.dest}}
  if(order==='take'){path='take';body={target_id:v.pool,qty:1}}
  if(['guard','release','defend'].includes(order)){
    path='fight'
    body={mode:order==='defend'?'defend':'guard',target_id:order==='release'?'stop':order==='defend'?r.id:v.leader}
  }
  if(order==='move'&&!has(r.snap.zones,v.dest))throw Error('请选择公开地域，进出场所请逐人办理。')
  if(order==='defend'&&!r.look.combat)throw Error('未处于交锋。')
  if(order==='release'&&r.look.combat)throw Error('请在战时单独操作。')
  if(order==='take'&&!list(r.look.here.pools).some(p=>p.id===v.pool&&p.stock!==0))throw Error('当地无此采点或已采空。')
  if(order==='move'&&r.look.zone.id===v.dest)throw Error('已抵达。')
  return preflight(r,path,initial(r,path,body))
}
export function harvest(r,b){
  const p=byId(r.look.here.pools,b.target_id)
  if(!p||p.type!=='resource')return {}
  const trip=p.one_trip||{},n=b.qty||1,out={}
  const work=p.work_sec!=null?p.work_sec*n:null
  const per=trip.work_cost??p.stamina_per_unit
  const spend=per!=null?per*n:null
  if(p.stock!=null)out.库存=fmt(p.stock)+' 份'+(p.next_unit_sec?' · 约 '+fmt(p.next_unit_sec)+' 秒后补货':'')
  if(work!=null)out.工时=lines(n>1&&fmt(p.work_sec)+' 秒 / 份','约 '+fmt(work)+' 秒',work>0&&(r.demo?'演练立即结算':'离开会中断'))
  if(p.remaining_min!=null)out.消散='约 '+fmt(p.remaining_min)+' 分钟后'
  if(spend!=null)out.精力=lines(n>1&&fmt(per)+' 点 / 份','约 '+fmt(spend)+' 点','现有 '+fmt(r.look.me.stamina))
  if(trip.return_cost!=null)out.返程='回'+(r.snap.zones[trip.shelter]?.name||text(trip.shelter,'城'))+'约 '+fmt(trip.return_cost)+' 精'
  if((p.expected_stone_yield??p.stone_yield)!=null)out.单次税前='约 '+fmt(p.expected_stone_yield??p.stone_yield)+' 石'+(p.readiness_pct!=null?' · 成色 '+fmt(p.readiness_pct)+'%':'')
  if(p.stone_yield!=null&&p.expected_stone_yield!=null)out.满成色='约 '+fmt(p.stone_yield)+' 石'
  const stamina=r.look.me.stamina
  const warnings=[p.stock!=null&&p.stock<n&&'余量不足，还差 '+fmt(n-p.stock)+' 份',
    p.disturbs&&lines('可能惊动兽群',typeof p.disturbs==='string'&&p.disturbs),text(trip.warning,''),p.qi_sign&&'可能带有真元',
    work!=null&&p.remaining_min!=null&&work>=p.remaining_min*60&&'可能在完工前消散',
    spend!=null&&stamina!=null&&stamina<spend&&'精力不足，还差 '+fmt(spend-stamina)+' 点',
    spend!=null&&trip.return_cost!=null&&stamina!=null&&stamina>=spend&&stamina<spend+trip.return_cost&&
      '预计采后返程精力不足，还差 '+fmt(spend+trip.return_cost-stamina)+' 点']
  if(warnings.some(Boolean))out.提醒=lines(...warnings.filter(Boolean))
  return out
}

// A shortcut prepares another confirmation against the *current* scene. It
// never resends a previous payload, transaction, message or one-time choice.
export function repeatLabel(r,cmd){
  if(!cmd||r.observer||cmd.stage!==stage(r))return ''
  const {path,body:b}=cmd,c=r.look.combat
  if(c){
    if(path!=='fight'||!cmd.roundKey||cmd.roundKey===roundKey(c)||c.submitted||remaining(r)===0)return ''
    if(!cmd.roundKey.startsWith(String(c.id||'fight')+'/'))return ''
    if(!['hunt','guard','spar','defend'].includes(b.mode))return ''
    if(!byId(c.members,b.target_id)&&b.target_id!==r.id)return ''
    if(b.manual_id&&!byId(c.manuals,b.manual_id))return ''
    return '续招核对'
  }
  if(path==='make')return '沿方再制'
  if(path==='take'&&!r.look.gathering&&byId(r.look.here.pools,b.target_id)?.type==='resource')return '再采一回'
  if(path==='train'&&['study','temper'].includes(b.action))return '接着修习'
  return ''
}
export function repeatCommand(r,cmd){
  if(!repeatLabel(r,cmd))throw Error('场景或轮次有变，请重新选择行动。')
  return preflight(r,cmd.path,initial(r,cmd.path,cmd.body))
}

// Original receipts and these display-only amounts stay separate. A spiritual
// portion and an ordinary portion can share one batch total. Never assign the
// total to either portion when an individual gain wasn't reported.
export function harvestSummary(r,last=r.look.last_harvest){
  if(!last||last.gathering||last.pending)return null
  const missed=last.interrupted?'中断':last.empty?'扑空':last.busted?'失手':last.failed?'受阻':''
  const values={}
  const itemName=o=>{
    const name=text(o.display_name_ugc||o.display_name||o.name||byId(r.look.bag,o.id)?.name,'')
    const key=o.key||o.item_key
    return name||r.snap.item_names?.[key]||(key?tr(key):'物品')
  }
  const gain=(o,total)=>{
    if(!o)return ''
    const n=o.gained_qty??total
    return itemName(o)+(Number.isFinite(n)?' × '+fmt(n):'')
  }
  if(missed)values.结果=missed
  if(last.item)values.采得=gain(last.item,!missed&&!last.plain_item?last.qty:undefined)
  if(last.plain_item)values.另得=gain(last.plain_item)
  if(!missed&&(!last.item||last.plain_item)&&Number.isFinite(last.qty))values.采集总量=fmt(last.qty)+' 份'
  const fields=[
    ['stones_minted','所得灵石',' 石'],['leyline_tithe','控脉税',' 石'],['stored_qi','蕴藏真元',' 点'],
    ['lost','损伤',' 株'],['body_gained','炼体积累',''],['stamina_cost','耗费精力',''],
    ['fatigue_pct','劳乏加耗','%'],['stamina_returned','退还精力',''],['stock_left','采后余量',' 份']
  ]
  for(const [key,title,unit] of fields){
    if(!Number.isFinite(last[key])||last[key]<0)continue
    values[title]=lines(fmt(last[key])+unit,key==='leyline_tithe'&&text(last.leyline_org_name,''))
  }
  for(const [label,value] of [['说明',last.note],['妖兽突袭',last.beast_ambush?.note],['机关',last.trap?.note],
    ['采点',byId(r.look.here.pools,last.pool_id)?.name]]){
    if(value)values[label]=text(value)
  }
  return Object.keys(values).length?values:null
}

export function lookupPages(data,target,page){
  const count=Number(data?.vault_items_pages||data?.vault_pages||(!target&&data?.pages)||1)
  const more=count>page||!!data?.vault_items_more||Object.values(data?.more||{}).some(o=>Number(o)>0)
  return {count,more}
}

export function contractRows(r,rows,options={},now=Date.now()){
  const {zone,template,mine}=options
  const expires=raw=>{
    if(raw==null||raw==='')return null
    if(typeof raw==='number'&&Number.isFinite(raw))return raw<1e12?raw*1000:raw
    const t=Date.parse(String(raw).replace(' ','T'))
    return Number.isFinite(t)?t:null
  }
  return distinguish(list(rows).filter(o=>(!mine||o.creator_id===r.id)&&(!zone||o.zone_id===zone))
    .map(o=>{
      const time=expires(o.expires_at),left=time==null?null:time-now
      const due=left>0&&left<=3600000
      const item=contractOption(r,o)
      const expiry=left==null?'':left<=0?'已到期':due?'约余 '+Math.ceil(left/60000)+' 分钟':
        new Date(time).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+' 到期'
      return {...item,expiring:due,deadline:time,detail:lines(item.detail,expiry)}
    })
    .filter(o=>!template||o.template===template||(template==='soon'&&o.expiring))
    .sort((a,b)=>(a.deadline??Infinity)-(b.deadline??Infinity)))
}

// Search the actual protocol catalogue. Explicit variants simply pre-fill the
// same forms. Search never executes an action or queries anyone's inventory.
const aliases={
  'move':'赶路 入室 出门 出城 撤退 突围 离器 回城 移步 传送 星门 秘境',
  'look':'查看 鉴识 探查 身份 神识 观察 借用媒介',
  'give':'赠予 赠礼 送礼 送人 入库 落物 放在地上 存入',
  'take':'拾取 搜寻 采材 撤阵 收阵 取物 提库 提取 库银 采药 挖矿',
  'train:meditate':'闭关 吐纳 引灵','train:study':'参悟 观物 观照','train:breakthrough':'渡劫 冲关 破境',
  'train:create_manual':'自创功法','train:reincarnate':'重生 残魂','train:impart':'传授 功法',
  'make:brew':'开炉 炼药','make:forge':'锻造 打造 神兵 重铸 回炉','make:refine':'提纯 精炼',
  'make:copy':'誊写 石碑 抄写','make:breed':'育灵 灵宠','use:eat':'吃丹 服丹',
  'use:soul':'入器 器灵 残魂 寄器','use:auto':'卸下 卸装','fight:guard':'解除护卫 挡刀 随行 援护',
  'fight:hunt':'狩猎 斗兽 打怪','fight:tame':'驯兽 收宠','fight:kill':'斩杀','fight:seize':'夺舍重生',
  'build:org':'立宗 创派 建宗','build:plot':'购地 买地 土地 留地','build:room':'接建 内室',
  'build:garden':'温室 种植','build:manage':'修复 维修 拆迁 名单 通行 门禁 税率 换茬',
  'join:join':'加入宗门 拜帖','join:leave':'退宗 退会','join:grant':'权限 任命',
  'join:approve':'批准 同意入门','join:transfer':'传位 掌门','join:deposit':'公库 捐款',
  'trade:offer':'面交 交易','trade:accept':'面交 签收','trade:npc_buy':'店铺 购物 货架 买入',
  'trade:npc_sell':'商店 出售 询价','contract:bid':'竞拍 拍卖','contract:cancel':'撤单 下架',
  'say:room':'同区 附近','say:org':'宗门 群聊','say:board':'公告 公屏 全服','say:dm':'密聊 私聊 群发'
}
export function catalogue(r){
  const rows=[]
  const add=(path,body,title,synonym='')=>{
    const [family,id]=verbs[path],mode=body[id]
    const specs=fields(path,initial(r,path,body))
    const detail=specs.slice(0,3).map(o=>o.label).join(' · ')
    const search=[title,family,path,mode,synonym,...specs.map(o=>o.label)].filter(Boolean).join(' ').toLowerCase()
    rows.push({path,body,title,detail,search})
  }
  for(const path of pathList){
    const [family,id,modes]=verbs[path]
    for(const mode of modes.length?modes:['']){
      const body=id?{[id]:mode}:{}
      const label=mode?lines(family,modeLabel(path,mode)):family
      add(path,body,label,aliases[path+(mode?':'+mode:'')])
    }
  }
  for(const [template,name] of [['sell','挂卖'],['buy','求购'],['auction','拍卖'],['deliver','递送'],['bounty','悬赏'],['vow','誓约']])
    add('contract',{action:'offer',template},'立契 · '+name,'发布 '+template)
  add('trade',{action:'offer',soul:true},'面交 · 接引残魂','接引入器 器灵 寄魂')
  add('trade',{action:'offer',heal:true,my_qi:50},'面交 · 渡气疗伤','疗伤 医治')
  add('trade',{action:'offer',inscribe:true},'面交 · 落纹','落纹 刻印')
  return rows
}
