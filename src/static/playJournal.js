// Optional UI records are local to this browser, realm, role and play mode.
// Recipes deliberately save only the selected public craft fields, never a
// complete role, look, receipt or chat record.
import {h,icon,toast,limit,emit} from './core.js'
import {list,text,display,fields,modeLabel,verbs,namesFor,describe,fmt,tr,fieldText,custody} from './playRules.js'
import {lines,byId,has,vessel,initial,harvestSummary} from './playModel.js'
import {
  mini,copy,wrap,line,stack,stat,stats,badge,caption,action,quiet,primary,ib,art,pickRow,hint,detail,
  pages,report,fold,info,tally,craftSymbols as symbols
} from './playUI.js'

const arts={alchemy:'炼丹',forging:'炼器',talisman:'制符',array:'阵法',research:'研习',building:'营造',gardening:'种植',husbandry:'驯养'}
const keyFor=r=>'xingshu.play.recipes.'+r.key
const names=v=>v.mode==='copy'?['传抄','典籍','书简']:v.mode==='breed'?['留养','亲兽','灵材']:['造物','炉具','工料']

const elements={metal:'金',wood:'木',water:'水',fire:'火',earth:'土'}
const chosenName=(r,v)=>v.custom_name||v.target_key&&describe(v.target_key,namesFor(r))||modeLabel('make',v.mode)
function recipeValues(v){
  if(!verbs.make[2].includes(v?.mode))return null
  const out={mode:v.mode}
  for(const f of fields('make',v)){
    if(!has(v,f.key))continue
    const value=v[f.key]
    if(f.key==='mats'&&value&&typeof value==='object'){
      out.mats=Object.fromEntries(Object.entries(value).filter(([k,q])=>k&&Number.isSafeInteger(q)&&q>0))
    }else if(typeof value==='string'||typeof value==='boolean'||typeof value==='number')out[f.key]=value
  }
  return out
}
function readCards(r){
  try{
    return list(JSON.parse(localStorage.getItem(keyFor(r))||'[]')).map(row=>({
      at:Number(row.at),v:recipeValues(row.v)
    })).filter(o=>o.v&&Number.isSafeInteger(o.at)).slice(0,24)
  }catch{return []}
}
function saveCards(r,rows){
  try{
    if(rows.length)localStorage.setItem(keyFor(r),JSON.stringify(rows))
    else localStorage.removeItem(keyFor(r))
    return true
  }catch{toast('浏览器未允许保存，方笺仍可在当前表单编辑。');return false}
}
function cardName(r,entry){
  return lines(chosenName(r,entry.v),tr(entry.v.fire_mode||''),Object.keys(entry.v.mats||{}).length+' 批')
}
function recipeActions(c){
  const {r,page:p}=c
  const keep=quiet('存方',()=>{
    const v=recipeValues(p.v),cards=readCards(r),key=JSON.stringify(v)
    const next=[{at:Date.now(),v},...cards.filter(o=>JSON.stringify(o.v)!==key)].slice(0,24)
    if(saveCards(r,next)){toast('已收进本机方笺。');c.reload()}
  },'copy')
  const saved=readCards(r)
  const load=quiet('方笺 · '+saved.length,()=>c.push({kind:'recipes',editor:p}),'help')
  const cost=c.r.snap.costs||c.r.look.recipes
  return wrap(keep,load,cost&&quiet('工料表',()=>c.push({kind:'details',title:'造物工料',data:cost}),'tags'))
}
export function recipes(c){
  const {page:p,r,box,foot}=c
  const cards=readCards(r),experiments=r.logs.filter(o=>o.path==='make')
  box.append(hint('在这台设备上为本角色保留最近 24 份方笺。换批次后请核对实物和余量。载入只会填好表单。'))
  if(cards.length)box.append(caption('私藏方笺',cards.length+' 份'),pages(cards,row=>{
    const v=row.v
    const load=()=>{
      p.editor.v=initial(r,'make',recipeValues(v))
      p.editor.folds={};p.editor.scroll=0
      c.back()
      toast('已载入方笺，请核对眼前库存。')
    }
    const remove=ib('删除方笺 · '+cardName(r,row),()=>{
      const current=readCards(r)
      if(saveCards(r,current.filter(o=>o.at!==row.at||JSON.stringify(o.v)!==JSON.stringify(v))))c.reload()
    },'close')
    const title=new Date(row.at).toLocaleString('zh-CN',{hour12:false})
    const mats=Object.keys(v.mats||{}).length?fieldText('mats',v.mats,namesFor(r)):''
    return line(pickRow(cardName(r,row),lines(title,mats),art(r,{key:symbols[v.mode],name:chosenName(r,v)}),load,badge('载入')),remove)
  },6,'方笺'))
  else box.append(mini('用造物页的“存方”收录当前配方。'))
  if(experiments.length)box.append(caption('本次造物记录',experiments.length+' 份'),
    pages(experiments,e=>fold(lines(e.title,e.at,limit(e.message,22)),()=>report(r,e)),6,'实验'))
  foot.append(primary('返回造物',c.back,'back'))
}
function composition(r,v){
  const values=Object.entries(v.mats||{}),totals={},notes=[]
  let count=0
  for(const [id,n] of values){
    if(id.startsWith('@'))continue
    const lot=byId(r.look.bag,id)
    if(!lot){notes.push('有旧批次不在当前行囊');continue}
    if(lot.qty!=null&&lot.qty<n)notes.push(display(lot)+'还差 '+fmt(n-lot.qty)+' 份')
    if(!lot.props||!Object.keys(elements).some(k=>Number.isFinite(lot.props[k])))continue
    count++
    for(const k of Object.keys(elements))totals[k]=(totals[k]||0)+(Number(lot.props[k])||0)*n
  }
  const portions=Object.entries(totals).filter(([,n])=>n)
  const blurb=notes.length?hint(lines(...new Set(notes)),'warn'):null
  return stack(portions.length?line(mini('已知物性 × 份数 · '+count+' 批'),wrap(portions.map(([k,n])=>h('span','xp-badge xp-'+k,elements[k]+' '+fmt(n))))):null,blurb)
}
export function workbench(c){
  const {r,page:p,box}=c,v=p.v
  const [activity,toolName,matsName]=names(v)
  const tool=byId(r.look.bag,v.tool_id)||byId(r.look.manuals,v.manual_id)
  const badgeArt=art(r,tool||{key:symbols[v.mode],name:modeLabel('make',v.mode)},'','xp-icon xp-big')
  const entries=Object.keys(v.mats||{}),items=entries.filter(k=>!k.startsWith('@')),drawn=entries.length-items.length
  const detail=lines(matsName+' '+items.length+' 批',drawn>0&&'引灵 '+drawn+' 处',
    tool&&toolName+' '+display(tool),tool?.cap!=null&&'承载 '+fmt(tool.cap))
  box.append(h('div','xp-workbench',badgeArt,h('div','xp-opttext',mini(lines(activity,tr(v.fire_mode||''))),h('strong','',chosenName(r,v)),mini(detail))))
  if(items.length)box.append(composition(r,v))
  const active=custody(r.look.forming)
  if(active.length)box.append(fold('在制与留养 · '+active.length,()=>stack(active.map(o=>info(o.title,o.ready?'已定形':o.due||'等待返还')))))
}
export function crafts(c){
  if(!c.r.observer)c.box.append(recipeActions(c))
}
export function training(c){
  const {r,box}=c,l=r.look,m=l.me,d=l.me_detail||{}
  const skills=d.craft_xp||m.craft_xp||l.craft_xp,work=d.craft_work_left||m.craft_work_left||l.craft_work_left
  const known=l.manuals
  box.append(stats(stat('修为',fmt(m.qi)),stat('每时',fmt(m.rate_h)),stat('灵根',text(m.root))))
  if(known.length)box.append(fold('功法与传习 · '+known.length,()=>stack(
    pages(known,o=>pickRow(display(o),lines(o.equipped&&'已运转',o.comprehension!=null&&'领悟 '+fmt(o.comprehension)+'%',o.pages!=null&&fmt(o.pages)+' 页'),
      art(r,o,'manual'),()=>c.target(o)),5,'功法'))))
  if(skills||work)box.append(fold('八艺心得与工量',()=>stack(Object.entries(arts).map(([track,title])=>
    h('div','xp-chosen',art(r,{kind:'lesson',track}),h('div','xp-opttext',h('b','',title),mini(lines(
      skills?.[track]!=null?'心得 '+fmt(skills[track]):'',work?.[track]!=null?'还需 '+fmt(work[track])+' 工':'')||'未显')))))))
  if(d.id===r.id)box.append(detail(r,d,'完整修行档案'))
}
const untilText=(n,unit)=>{
  if(n<=0)return '待复查'
  if(unit===60)return '约 '+Math.ceil(n/60)+' 分'
  if(n<60)return Math.ceil(n)+' 秒'
  const all=Math.ceil(n),mins=Math.floor(all/60),sec=all%60
  return (mins>=60?Math.floor(mins/60)+' 时 ':'')+mins%60+' 分 '+sec+' 秒'
}
function timer(c,n,minute=false){
  const node=h('time','xp-count')
  const start=minute?c.r.effectsAt:c.r.observedAt
  const unit=minute?60:1
  const tick=()=>{
    const value=untilText(Math.max(0,n*unit-(Date.now()-start)/1000),unit)
    if(node.textContent!==value)node.textContent=value
  }
  tick()
  const id=setInterval(tick,minute?15000:1000)
  c.signal.addEventListener('abort',()=>clearInterval(id),{once:true})
  return node
}
export function status(c,full=false){
  const {r}=c,l=r.look,m=l.me
  const health={...m,...l.me_detail?.active_effects,...l.active_effects}
  const rows=[]
  const row=(title,value)=>rows.push(info(title,value))
  const timed=(title,m)=>{if(typeof m==='number'&&m>0)row(title,timer(c,m,true))}
  if(health.body_dead)row('残魂',vessel(l)?'寄器随行':'暂无肉身')
  else if(health.life_expired)row('寿元','已到大限')
  if(health.injury)row('伤势',text(health.injury))
  timed('伤时',health.injured_min_left??health.injured_min)
  if(health.body_strain||health.strain)row('劳损',fmt(health.body_strain||health.strain))
  if(typeof health.meridians==='string')row('经脉',health.meridians)
  if(health.demon_taint)row('魔障',fmt(health.demon_taint))
  if(health.sha||health.sha_gain_h||health.sha_purge_h)row('煞气',lines(fmt(health.sha),health.sha_gain_h&&'每时积煞 '+fmt(health.sha_gain_h),health.sha_purge_h&&'每时化煞 '+fmt(health.sha_purge_h)))
  if(health.laden)row('重载','出行前留意路耗')
  if(health.protected_meridians||health.break_bonus_pct)row('护脉',health.break_bonus_pct?'破境 +'+fmt(health.break_bonus_pct)+'%':'生效中')
  timed('敛息',health.veil_min_left)
  if(health.veiled&&!health.veil_min_left)row('敛息',fmt(health.veiled)+' 阶')
  timed('丹药',health.buff_min_left)
  if(health.buff_qi_pct)row('行气变化',fmt(health.buff_qi_pct)+'%')
  for(const e of list(health.debuffs))if(e.name)row(text(e.name),e.remaining_min?line(timer(c,e.remaining_min,true),mini(text(e.note,''))):text(e.note))
  if(health.flow&&typeof health.flow==='string')row('气机',health.flow)
  if(Array.isArray(health.resonance)&&health.resonance.length)row('周天共鸣',health.resonance.map(v=>tr(text(v))).join('、'))
  if(!full){
    if(rows.length)c.box.append(fold('身心状态 · '+rows.length,()=>stack(rows,quiet('查看伤势与调养',()=>c.push({kind:'health'}),'eye'))))
    return
  }
  c.box.append(tally(r),caption('此刻状态',rows.length+' 项'))
  if(rows.length)c.box.append(pages(rows,o=>o,7,'身心状态'))
  else c.box.append(hint(l.active_effects?'当前没有显示的异常或增益。':'暂未取得详细状态。'))
  if(r.effectsError)c.box.append(hint('上次调养详情读取失败，可再刷新核对。','warn'))
  const last=l.combat?.last_round||l.last_round||r.reports?.[0]
  const old=byId(last?.actions,r.id)
  if(old?.injury)c.box.append(mini('第 '+last.round+' 轮的战报曾记载「'+text(old.injury)+'」，当前伤势看上方。'))
  if(health.injury||health.injured_min_left||health.body_strain||health.strain)
    c.box.append(hint('若请他人疗伤，可与医者同处一地，请对方发起渡气面交，再到坊市核对提案。'))
  if(health.body_dead)c.box.append(pickRow('寄魂与转世','先核对载体、地契与随身财物',icon('moon'),()=>c.target(m)))
  if(!r.observer)c.box.append(wrap(action('查看丹药',()=>c.form('use',{mode:'eat'})),
    action('为他人渡气',()=>c.form('trade',{action:'offer',heal:true,my_qi:50})),
    quiet('核对面交',()=>c.push({kind:'market',tab:'offers'}))))
  if(l.active_effects)c.box.append(detail(r,l.active_effects,'完整状态'))
  c.foot.append(quiet('返回',c.back),quiet('完整资料',()=>c.lookup(r.id)),primary('刷新状态',c.refresh,'refresh'))
}
export function workInProgress(c){
  const {r,box}=c,l=r.look,m=l.me,z=l.zone
  const guarded=m.guarding&&describe(Array.isArray(m.guarding)?m.guarding.join(','):text(m.guarding),namesFor(r,c.allies))
  const active=[]
  if(vessel(l))active.push(pickRow('器灵随行',lines(vessel(l).name||vessel(l).item_name,'核对持有者与去留'),icon('wind'),()=>c.target(m)))
  else if(m.body_dead)active.push(pickRow('残魂',m.realm,icon('moon'),()=>c.target(m)))
  if(z.inside&&!vessel(l))active.push(pickRow('离开此室',byId(l.here.places,z.inside)?.name||'回到上层',icon('north'),()=>c.form('move',{dest:'out'})))
  if(m.cult)active.push(pickRow('正在打坐',lines('移步会收功',m.rate_h!=null&&fmt(m.rate_h)+' 修为 / 时'),icon('wind'),()=>c.form('train',{action:'stop'})))
  if(guarded)active.push(pickRow('正在护卫',guarded,icon('shield'),()=>c.form('fight',{mode:'guard',target_id:'stop'})))
  for(const [data,name] of [[l.gathering,'采集中'],[m.trial,'冲关中'],[l.dismantling,'拆除中'],[l.preparing_org,'筹备组织'],
    [l.forming,'在制与留养'],[z.phenomenon,'异象'],[l.intuition,'识海直觉']]){
    if(!data||Array.isArray(data)&&!data.length)continue
    const label=data.remaining!=null?line(name,timer(c,data.remaining)):lines(name,limit(text(data,''),36))
    active.push(fold(label,()=>stack(typeof data==='object'?detail(r,data):copy(text(data)),
      data===m.trial&&!r.observer&&action('核对冲关',()=>c.form('train',{action:'breakthrough'})))))
  }
  const realm=r.snap.active_secret_realm
  const ancient=z.ancient_realm||r.snap.ancient_realm
  if(realm?.title){
    const key=realm.zone_id||Object.values(r.snap.zones).find(o=>o.name===realm.zone_name)?.id
    active.push(fold(lines('秘境',text(realm.title),realm.zone_name),()=>stack(
      realm.remaining_min!=null&&line(mini('余时'),timer(c,realm.remaining_min,true)),detail(r,realm),
      key&&action('山河图定位',()=>emit('gazette',key),'','pin'))))
  }
  if(ancient?.note||ancient?.paths||ancient?.entry){
    const routes=Object.entries(ancient.paths||{})
    const here=ancient.entry_zone===z.id&&!!ancient.entry
    active.push(fold(text(ancient.title,'碎星古境'),()=>stack(
      hint(text(ancient.note,'留意沿途威胁和落点。'),'warn'),
      routes.length?wrap(routes.map(([dest,label])=>action(text(label,dest),()=>c.form('move',{dest})))):here?
        action('推演入境',()=>c.form('move',{dest:ancient.entry})):
        ancient.entry_zone&&action('定位入口',()=>emit('gazette',ancient.entry_zone),'','pin'))))
  }
  const summary=harvestSummary(r)
  if(summary)active.push(fold(lines('上次采集',summary.结果,summary.采得,summary.另得,summary.所得灵石),
    ()=>stack(Object.entries(summary).map(([k,v])=>info(k,v)),detail(r,l.last_harvest,'完整采收记录'))))
  else if(l.last_harvest&&!l.last_harvest.pending)active.push(detail(r,l.last_harvest,'上次采集'))
  if(active.length)box.append(caption('眼前事务'),...active)
}
