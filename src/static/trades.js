import {itemPic} from './itemArt.js'
import {emit} from './core.js'
import {S,h,btn,pic,tag,icon,row,section,empty,where,identity,ugc,plain,field,select,shops,active} from './core.js'

const arts=new Map(Object.entries({
  alchemy:'炼丹',forging:'炼器',talisman:'制符',array:'布阵',
  research:'研习',building:'营造',gardening:'种植',husbandry:'驯养'
}))
const goods=new Map(Object.entries({
  spirit_herb:'聚灵草',tea_leaf:'茶叶',firewood:'灵木薪',talisman_paper:'符纸',jade_slip:'空白玉简',
  truth_talisman:'破妄鉴宝符',pill_furnace:'基础丹炉',forge_table:'炼器台',rune_brush:'符笔',spirit_ore:'灵矿',
  bruise_powder:'和络散',iron_knife:'铁叶短刃',qi_pill:'聚气丹',veil_talisman:'敛息匿影符'
}))
const small=value=>h('small','subtle',value)
const note=value=>h('p','desc',value)
const itemName=key=>goods.get(key)||S.self.lessons?.find(l=>l.target&&l.target===key)?.product||key
const codeName=key=>itemName(key)===key?key:itemName(key)+' · '+key
const val=(v,s='')=>v==null?'—':v+s
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_:-]{1,64}$/.test(id)
function markedText(value){
  if(typeof value==='string')return ugc(value)
  return value?.text||value?.fenced?ugc(value):''
}
export function craftSheet(body,{visit,show}){
  const xp=S.self.craft_xp||{},left=S.self.craft_work_left||{}
  const cards=[...arts].filter(([k])=>Object.hasOwn(xp,k)||Object.hasOwn(left,k))
  if(cards.length)body.append(section('八艺心得',h('div','artScores',cards.map(([k,name])=>
    h('div','artScore',h('div','titleRow',h('strong','',name),h('b','',val(xp[k]))),small(left[k]==null?'工量未显':'还需 '+left[k]+' 工')))),
    small('每门手艺分别积累。下行显示距离下一点心得还需的工量。')))
  const lessons=S.self.lessons||[]
  if(lessons.length){
    body.append(h('div','titleRow',h('h3','','老字号教习'),tag(lessons.length+' 门','jade')))
    for(const l of lessons)body.append(lesson(l,{visit,show}))
  }else body.append(empty('还未收到教习的课业'))
}
export function lesson(l,{visit,show}){
  const mats=Object.entries(l.mats||{})
  const sheet=h('article','record lesson',
    h('div','titleRow',tag(arts.get(l.track)||l.track||'教习','jade'),small(l.branch)),
    h('div','itemArtLine lessonArt',itemPic({kind:'lesson',track:l.track},'small'),
      h('h3','',l.product||l.target||l.branch),l.target?itemPic({key:l.target,name:l.product,track:l.track},'small'):null),
    row('教习',l.instructor),
    row('所需材料',mats.length?h('span','lessonMats',mats.map(([k,n])=>h('span','itemArtLine',itemPic({key:k,kind:'material'},'tiny'),itemName(k)+' × '+n))):'未列明'),
    l.pools?.length?row('采集点',l.pools.join(' · ')):null,
    l.hint?note(markedText(l.hint)):null)
  const links=h('div','chips')
  if(S.world.zones?.[l.zone_id])links.append(btn('chip mini','远眺'+where(l.zone_id),()=>visit(l.zone_id),icon('eye',16),l.zone||where(l.zone_id)))
  if(valid(l.teacher)&&show)links.append(btn('chip mini','查阅'+l.branch,()=>show({id:l.teacher,name:l.branch,zone_id:l.zone_id,kind:'shop'}),'查阅柜台'))
  sheet.append(links)
  return sheet
}
export function prepCard(body){
  const {me,self,fx}=S
  const prep=self.breakthrough_prep
  if(!prep&&!me.flow&&!fx.flow&&!fx.body_dead)return
  const title=prep?.next_realm?'下一境 · '+prep.next_realm:'修行气机'
  body.append(section(title,
    h('div','chips',fx.body_dead?tag('残魂','red'):null,
      prep?.band?tag(prep.band,prep.lethal_risk?'red':'jade'):null,
      prep?.is_major?tag('大境冲关'):null,prep?.lethal_risk?tag('有身陨之险','red'):null),
    prep?.line?note(prep.line):null,me.flow||fx.flow?row('行气',me.flow||fx.flow):null,
    fx.mind!=null?row('独修神识',fx.mind):null,fx.soul_insight!=null?row('神识历练',fx.soul_insight):null,
    fx.body!=null?row('肉身历练',fx.body):null,me.body_power!=null?row('体修战力',me.body_power):null,
    fx.demon_taint?row('魔障',fx.demon_taint):null,fx.break_bonus_pct?row('破境增益',fx.break_bonus_pct+'%'):null))
}

export function shopDirectory(body,show,search,group,update){
  const list=shops(),locality=active()
  const zones=[...new Set(list.map(a=>a.zone_id).filter(Boolean))]
  const rank=id=>id===locality?-2:id===S.zone?-1:0
  list.sort((a,b)=>rank(a.zone_id)-rank(b.zone_id))
  let key=group,word=search
  const results=h('div','rows')
  function draw(){
    const match=list.filter(p=>(!key||p.zone_id===key)&&
      [p.name,p.id,where(p.zone_id)].join(' ').toLowerCase().includes(word.trim().toLowerCase()))
    results.replaceChildren(...match.map(p=>{
      const atHome=S.zone===p.zone_id
      return btn('listAction merchantLink',p.name,()=>show(p),pic('counter','thumb'),
        h('div','',h('b','',p.name),small(where(p.zone_id))),atHome?tag('同区','jade'):icon('forward',16))
    }))
    if(!match.length)results.append(empty(list.length?'未找到符合条件的商号':'暂无公开的商号名录'))
  }
  body.append(h('div','toolbar',
    field('搜商号、地名或编号',v=>{word=v;update(word,key);draw()},word),
    select([['','各地商号'],...zones.map(k=>[k,where(k)])],key,v=>{key=v;update(word,key);draw()},'商号所在')),
    small(list.length+' 家商号 · 点开一家查看收购与货架。'),results)
  draw()
}

export function shopInfo(body,d,{visit}){
  const profile=d.npc_shop||{},prices=profile.sell_prices||{},stock=d.npc_stock||{}
  const bids=Object.entries(d.npc_bids||{}).filter(([,p])=>p&&p.demand>0)
    .sort((a,b)=>Number(b[1].expert)-Number(a[1].expert)||b[1].demand-a[1].demand)
  const lots=Array.isArray(d.npc_lots)?d.npc_lots:[]
  const base=Object.entries(prices).map(([key,unit])=>({key,unit,qty:stock[key]}))
  body.append(section(profile.name||d.name||'商号',
    profile.role?note(profile.role):null,
    row('坐落',d.zone_id||profile.zone_id?where(d.zone_id||profile.zone_id):null),
    row('商号公账',val(d.npc_cash_stones,' 灵石')),
    d.market?.index!=null?row('市价指数',d.market.index):null,
    profile.steward_id?row('掌柜',identity(profile.steward_id)):null))
  if(!S.guest&&d.id)body.append(btn('inPlace','此处交易',()=>emit('play',{tab:'shop',target:{...d,kind:'shop'}}),
    '柜台交易',h('small','',S.playing?'议价与选购 ↗':'查阅货架')))
  const search=h('div','toolbar'),tables=h('div','shopTables')
  const mode=h('nav','pills')
  let side=base.length+lots.length?'sell':'buy',searchKey=''
  function draw(){
    const sell=side==='sell'
    mode.replaceChildren(...[['sell','在售 · '+(base.length+lots.length)],['buy','收购 · '+bids.length]].map(([k,v])=>
      btn('chip mini'+(side===k?' active':''),v,()=>{side=k;draw()})))
    const list=sell?[...base,...lots]:bids.map(([key,p])=>({...p,key}))
    const found=list.filter(p=>[codeName(p.key),p.id,p.name].join(' ').toLowerCase().includes(searchKey.trim().toLowerCase()))
    const header=h('div','priceLine columns','品目',h('span','',sell?'售价':'收价'),h('span','',sell?'余量':'需求'))
    tables.replaceChildren(header,...found.map(p=>{
      const hints=[]
      if(p.id)hints.push(p.id)
      if(!sell&&p.expert)hints.push('本行')
      if(!sell&&p.bond)hints.push('每件担保 '+p.bond+' 石')
      const label=h('div','itemArtLine',itemPic(p,'tiny'),h('span','',h('b','',p.name||itemName(p.key)),hints.length?small(hints.join(' · ')):null))
      label.title=plain(p.key)
      const line=[label,h('b','',val(p.unit)),h('span','',val(sell?p.qty:p.demand))]
      if(!S.playing||!d.id||sell&&p.qty===0)return h('div','priceLine',line)
      const offer=sell?{action:'npc_buy',partner_id:d.id,goods:p.id||p.key,goodsType:p.id?'lot':'key',qty:1}:
        {action:'npc_sell',partner_id:d.id,qty:1}
      return btn('priceLine tradeLink','核对'+(sell?'购买 ':'出售 ')+(p.name||itemName(p.key)),()=>emit('play',{path:'trade',body:offer}),line)
    }))
    if(!found.length)tables.append(empty(searchKey?'没有相符的货品':sell?'眼下没有公开货品':'未公布有余量的收购单'))
  }
  search.append(field('搜品名、物品代码或货号',v=>{searchKey=v;draw()}))
  body.append(mode,search,small('单价为每件灵石数。收购仅列仍有需求的品目。'),tables)
  draw()
  if(d.terms)body.append(section('交易约定',note(markedText(d.terms))))
  const l=S.self.lessons?.find(x=>x.teacher===d.id)||profile.lesson
  if(l?.track)body.append(lesson(l,{visit}))
}

const policies=new Map([['open','开放'],['org','限本门'],['private','私有']])
export const entryName=k=>policies.get(k)||k
const plans=new Map(Object.entries({room:'内室',cave:'洞府',hall:'山门',venue:'会馆',garden:'药圃',portal:'星门',stele:'石碑'}))
export function groundSheet(plots,z){
  const card=section('地契与营造',small('仅见本尊此刻所在的地域。地税与工费以灵石计。'))
  const claims=z.controllers?.length?z.controllers:z.controller?[z.controller]:[]
  if(claims.length)card.append(h('h3','',claims.length>1?'共脉诸宗':'控脉宗门'),...claims.map(c=>row(c.org_name,
    [c.fee_bps==null?'矿税未显':'矿税 '+Number(c.fee_bps)/100+'%',entryName(c.entry_policy)].filter(Boolean).join(' · '))))
  if(!plots)return card
  if(plots.total!=null)card.append(row('地皮总数',plots.total))
  if(plots.free_std_count!=null)card.append(row('普通空地',plots.free_std_count+' 块'))
  if(plots.std_deed_price!=null)card.append(row('普通地契',plots.std_deed_price+' 石 · 日税 '+val(plots.std_daily_tax)))
  if(plots.free_std_first)card.append(row('首块空地',plots.free_std_first))
  if(plots.free_prime?.length){
    card.append(h('h3','','黄金空地'))
    for(const p of plots.free_prime)card.append(h('div','record',
      h('div','itemArtLine',itemPic({...p,kind:'deed'},'small'),small(p.id)),row('地价 / 日税',val(p.price)+' / '+val(p.daily_tax)),row('灵气 / 阵防',val(p.qi)+' / '+val(p.def))))
  }
  if(plots.native_crop)card.append(row('本地根苗',plots.crops?.[plots.native_crop]||plots.native_crop))
  const list=Object.entries(plots.plans||{})
  if(plots.extension)list.push(['接建内室',plots.extension])
  if(list.length){
    card.append(h('h3','','工料一览'))
    if(plots.std_land_fee!=null)card.append(small('普通地另计 '+plots.std_land_fee+' 石，持地契免。'))
    for(const [k,v] of list){
      const mats=Object.entries(v.build_items||{}).map(([key,qty])=>itemName(key)+' × '+qty)
      card.append(h('div','record',h('div','titleRow',h('b','',plans.get(k)||k),tag(val(v.build_stones,' 石'))),
        row('日养护 / 工时',val(v.daily_upkeep,' 石')+' / '+val(v.build_sec,' 秒')),mats.length?small(mats.join('　')):null))
    }
  }
  return card
}

export function craftsmanship(out,it,radar){
  if(!it)return
  if(it.appraisal!=null)out.append(row('单件估值','约 '+it.appraisal+' 灵石'))
  if(it.work_capacity)out.append(section('器具承载',Object.entries(it.work_capacity).map(([k,v])=>row(arts.get(k)||k,v))))
  const med=it.medicine
  if(med)out.append(section('药力预估',row('吐纳',val(med.qi_pct,'%')),row('药效',val(med.dur_sec,' 秒')),
    row('回精 / 疗伤',val(med.stamina)+' / '+val(med.healing)),row('护脉上限',val(med.break_bonus,'%'))))
  if(it.stored_qi!=null)out.append(section('储灵',row('存量 / 上限',it.stored_qi+' / '+val(it.qi_capacity)),
    it.ambient_qi!=null?row('其中外力',it.ambient_qi):null))
  if(it.flow_props)out.append(section('流转物性',radar(it.flow_props)))
  if(it.flow_elements)out.append(section('气性',Object.entries(it.flow_elements).map(([k,v])=>row(k,Number((100*v).toFixed(1))+'%'))))
  const souls=Array.isArray(it.spirits)&&it.spirits.length?it.spirits:it.spirit?[it.spirit]:[]
  if(souls.length||it.soul_capacity!=null){
    const bonus=p=>[p.power_bonus!=null?'战力 '+p.power_bonus:null,p.qi_pct!=null?'吐纳 '+p.qi_pct+'%':null,
      p.soul_guard!=null?'护魂 '+p.soul_guard:null].filter(Boolean).join(' · ')
    out.append(section('器灵',it.soul_capacity!=null?row('承魂上限',it.soul_capacity):null,
      souls.map(s=>row([s.name,s.realm].filter(Boolean).join(' · '),bonus(s))),
      it.combined_bonuses?row('合力',bonus(it.combined_bonuses)):null))
  }
}
