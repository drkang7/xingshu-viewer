import {h,icon,limit} from './core.js'
import {
  verbs,fields,rights,translate,modeLabel,namesFor,rememberLabel,describe,list,text,fmt,display,
  canDraw,parseMats,pendingLists,isEstate,fieldText,suggestions
} from './playRules.js'
import {
  lines,plans,byId,has,readPlan,optionRows,isMultiple,blurb,shortError,change,preflight,harvest,
  stage,outcome,fromWorkshop,appendTargets,vaultChoice
} from './playModel.js'
import {
  action,mini,primary,quiet,ib,chosen,pickRow,input,stack,caption,labeled,hint,copy,wrap,line,fold,
  pager,art,quantity,check,modes,detail,journey,stats,stat,conduitCard
} from './playUI.js'
import {bill} from './playEstate.js'
import {workbench,crafts,training,status} from './playJournal.js'

const isBatch=f=>['mats','wanted','items'].includes(f.kind)
const idsOf=x=>String(x||'').split(/[,，]/).map(i=>i.trim()).filter(Boolean)
const names=(r,v)=>describe(String(v||''),namesFor(r))
const emptyText=(f,v,data)=>{
  if(data?.vault_hidden)return text(data.vault_note,'库房暂不可见')
  if(f.key==='catalyst')return '先选炉中实料，再从这些材料里选催化物。'
  if(f.key==='parent_id')return '须先进入可接建的母室。'
  if(f.key==='root_id')return '随身没有与作物相符的可用根苗。'
  if(f.kind==='winner'&&!v.contract_id)return '请先选定契约。'
  if(['goods','wanted'].includes(f.kind)&&!v.partner_id)return f.kind==='goods'?'请先选商号。':'请先选交易对象。'
  if(['member','application','successor'].includes(f.kind)&&!v.org_id)return '请选择组织或商号。'
  if(f.kind==='trade')return '当前没有可办理的面交提案。'
  if(f.kind==='ticket')return '没有等待答复的拜帖。'
  if(f.kind==='wanted')return '未见对方公开的物品。可请对方先发起面交。'
  if(f.kind==='link')return v.name?'未发现可连接的异地场所。':'请先选择要管理的场所。'
  if(f.kind==='plot')return '此处没有已知可选地块，可在营建中重查地册。'
  if(f.kind==='evidence')return '暂无可引用的物证。'
  if(f.kind==='application')return '当前没有可见的待答复拜帖。'
  return '尚无可见选项。'
}
const allowId=f=>!['self','source','resource','beast','ticket','application','member','plot','goods'].includes(f.kind)

// Never fetch a remote catalog until someone opens the corresponding picker.
async function remote(c){
  const {page:p,r,allies}=c,{f,v}=p
  const req=readPlan(f,v,r,{vault:p.vault,mine:p.mine,cursor:p.cursors.at(-1),page:p.remotePage})
  if(!req||r.observer)return null
  if(f.kind==='wanted'){
    const other=allies.find(a=>a.id===v.partner_id&&a.id!==r.id&&a.look.zone.id===r.look.zone.id)
    if(other){
      const fetchPage=!Array.isArray(other.look.bag)||pendingLists(other.look).includes('bag')||p.remotePage>1
      const data=fetchPage?await c.read('look',{all:1,page:p.remotePage},other):other.look
      if(data.me?.id!==other.id||data.zone?.id&&data.zone.id!==r.look.zone.id||
        fetchPage&&data.page!=null&&Number(data.page)!==p.remotePage)
        throw Error('对方角色、位置或物品页已变，请重新选择。')
      return data
    }
  }
  const data=await c.read(...req)
  if(f.kind==='successor'){
    const shop=data.npc_shop
    if(!shop)throw Error('未取得商号资料。')
    if(shop.can_appoint_steward===false)throw Error('本角色没有任命权。')
    const org=shop.owner_org_id?await c.read('look',{target:shop.owner_org_id,all:1}):null
    return {members:org?(org.org||org).members:optionRows(r,allies,{kind:'contact'},v),current:shop.steward_id}
  }
  if(f.kind==='wanted'&&((data.id&&data.id!==v.partner_id)||(data.page!=null&&Number(data.page)!==p.remotePage)))throw Error('交易对象或页次已变化，请重试。')
  return data
}
function tracked(r,row,id){
  return row||byId(r.look.bag,id)||byId(r.look.here.arrays,id.replace(/^@/,''))||{id,name:names(r,id)}
}
export function pick(c,f,v,set){
  const drawOnly=f.path==='train'&&v.action==='meditate'
  const value=v[f.key]
  c.push({kind:'picker',f,v,set,cursors:[''],remotePage:1,mine:false,vault:'',query:'',page:0,
    drawOnly,draw:drawOnly||f.kind==='medium'&&(String(value||'').startsWith('@')||!value&&f.path==='fight'),
    picked:isBatch(f)?{...value}:value||'',samples:new Map()})
}

export function picker(c){
  const {r,page:p,box,foot,allies}=c,{f,v}=p
  const batch=isBatch(f),multi=isMultiple(r,f,v),medium=f.kind==='medium'
  const energy=medium||f.kind==='mats'&&canDraw(f.path,v)
  const selectable=medium||batch||multi
  const market=['market','contract'].includes(f.kind)
  const vaults=['take','lookup'].includes(f.kind)||f.kind==='usable'&&v.mode==='soul'||f.key==='tool_id'
  const selection=stack(),listBox=stack(),infoBox=stack(),toggle=wrap()
  const namesById=namesFor(r,allies)
  const size=8
  let options=[],data
  const selectedIds=()=>batch?Object.keys(p.picked):medium?idsOf(p.picked).map(id=>id.split(':')[0]):idsOf(p.picked)
  const submit=()=>{
    if(f.required&&!selectedIds().length){c.error('请先选择'+f.label+'。');return}
    const option=p.samples.get(p.picked)
    p.set(p.picked,f.kind==='take'?{...option,takeChoice:vaultChoice(p.picked,p.vault,data)}:option)
    c.back()
  }
  const reset=(changes={})=>{Object.assign(p,{page:0,query:'',scroll:0},changes);c.reload(false)}
  function remember(o){
    p.samples.set(o.id,o)
    rememberLabel(r,o.id,o.selectionLabel)
    if(o.selectionLabel)namesById.set(o.id,o.selectionLabel)
  }
  function save(o,n=1){
    if(o.disabled)return
    remember(o)
    const id=o.id,ids=selectedIds()
    if(batch){
      const count=Number(p.picked[id]||0)+n,max=o.limit??o.qty
      if(max!=null&&count>max){c.error('可见余量不足。');return}
      p.picked={...p.picked,[id]:count}
    }else if(medium){
      p.picked=id===ids[0]?'':p.draw?id+':1':id
    }else if(!multi){
      p.picked=id;submit();return
    }else if(ids.includes(id)){
      p.picked=ids.filter(x=>x!==id).join(',')
    }else if(id==='stop'||ids.includes('stop')){
      p.picked=id
    }else if(f.kind==='market'){
      const replace=o.optionType!=='contract'||ids.some(key=>p.samples.get(key)?.optionType!=='contract')
      p.picked=replace?id:[...ids,id].slice(-2).join(',')
    }else if(f.kind==='contact'&&v.channel==='dm'&&ids.length>=6){
      c.error('署名私信最多同时发给六位修士。');return
    }else p.picked=[...ids,id].join(',')
    c.error('');drawSelection();drawList()
  }
  function drawSelection(){
    selection.replaceChildren()
    if(!selectable)return
    const ids=selectedIds()
    if(!ids.length){selection.append(mini(batch?'点选实物，再调整用量。':medium?'可选整件媒介或按量引灵。':'可同时选择多项。'));return}
    const clear=quiet('清空',()=>{p.picked=batch?{}:'';drawSelection();drawList()})
    selection.append(line(caption('已选',ids.length+' 项'),clear))
    for(const id of ids){
      const o=tracked(r,p.samples.get(id)||byId(options,id),id)
      const title=p.samples.get(id)?.selectionLabel||namesById.get(id)||describe(id,namesById)
      function del(){
        if(batch){p.picked={...p.picked};delete p.picked[id]}
        else p.picked=ids.filter(x=>x!==id).join(',')
        drawSelection();drawList()
      }
      const numbered=batch||medium&&id.startsWith('@'),n=Number(batch?p.picked[id]:String(p.picked).split(':')[1]||1)
      const cap=o.limit??o.qty
      const step=numbered?quantity(title+'用量',n,0,cap,amount=>{
        if(!amount){del();return}
        if(batch)p.picked={...p.picked,[id]:amount}
        else p.picked=id+':'+amount
        drawSelection();drawList()
      }):null
      const meta=id==='@stones'?(f.path==='fight'?'按灵石数量引灵':n*5+' 点灵力'):id==='@self'?'折寿伤脉':o.unit?'单位 · '+o.unit:o.qty!=null?'可见 '+fmt(o.qty):''
      selection.append(h('div','xp-chosen',art(r,o,f.kind),h('span','xp-opttext',h('b','',title),mini(meta)),step,ib('移除'+title,del,'close')))
    }
  }
  const search=input('搜索'+f.label.replace(/^选(?:取|购|择)/,''),p.query,q=>{p.query=q;p.page=0;drawList()},'search')
  function drawList(){
    const q=p.query.trim().toLowerCase()
    const shown=options.filter(o=>[o.id,o.key,o.selectionLabel,o.detail,o.source,o.realm].join(' ').toLowerCase().includes(q))
    p.page=Math.min(p.page,Math.max(0,Math.ceil(shown.length/size)-1))
    const ids=selectedIds()
    const one=shown.slice(p.page*size,(p.page+1)*size).map(o=>{
      const on=ids.includes(o.id)
      const tail=batch?icon('plus',16):on?icon('check',16):icon(multi?'plus':'forward',16)
      const sub=lines(blurb(r,f.kind,o),p.technical&&o.id)
      const b=pickRow(o.selectionLabel,sub,art(r,o,f.kind),()=>save(o),tail,on)
      const cap=o.limit??o.qty
      b.disabled=!!o.disabled||batch&&cap!=null&&Number(p.picked[o.id]||0)>=cap
      return b
    })
    listBox.replaceChildren(...one)
    if(!shown.length)listBox.append(hint(q?'没有匹配的条目。':emptyText(f,v,data)))
    const more=pager(shown.length,p.page,size,i=>{p.page=i;drawList();search.scrollIntoView({block:'nearest'})},f.label)
    if(more)listBox.append(more)
    if(market&&(data?.next_cursor||p.cursors.length>1)){
      const prev=action('上一批',()=>reset({cursors:p.cursors.slice(0,-1)}))
      const next=action('下一批',()=>reset({cursors:[...p.cursors,data.next_cursor]}))
      prev.disabled=p.cursors.length===1
      next.disabled=!data?.next_cursor||p.cursors.includes(data.next_cursor)
      listBox.append(line(prev,mini('契约 · 第 '+p.cursors.length+' 批'),next))
    }
    if(p.vault||f.kind==='wanted'){
      const more=p.vault?(data?.vault_items_more||p.remotePage<data?.vault_items_pages):(data?.more?.bag||data?.more?.visible_items)
      if(p.remotePage>1||more){
        const prev=action('上一批物品',()=>reset({remotePage:p.remotePage-1}))
        const next=action('下一批物品',()=>reset({remotePage:p.remotePage+1}))
        prev.disabled=p.remotePage===1;next.disabled=!more
        listBox.append(line(prev,mini('第 '+p.remotePage+' 批'),next))
      }
    }
  }
  function ready(result){
    if(!c.alive())return
    data=result
    options=optionRows(r,allies,f,v,{data,...p,extra:c.contracts})
    for(const o of options)if(selectedIds().includes(o.id))remember(o)
    infoBox.replaceChildren()
    if(f.kind==='wanted')infoBox.append(mini('只列对方可见实物。成交前仍须对方签收。'))
    drawSelection();drawList()
  }
  if(energy&&!p.drawOnly)toggle.append(
    chosen(medium?'整件媒介':'投入实物',()=>reset({draw:false}),!p.draw),
    chosen('按量引灵',()=>reset({draw:true}),p.draw,'crystal'))
  if(market)toggle.append(...[false,true].map(m=>chosen(m?'我的契约':'全界契约',()=>reset({mine:m,cursors:['']}),m===p.mine)))
  if(vaults&&!r.observer&&list(r.look.here.places).length){
    const places=suggestions(r,'place')
    const select=h('select','xp-input')
    select.setAttribute('aria-label','选择库房')
    for(const o of [{id:'',name:'周遭与随身'},...places]){
      const opt=h('option','',o.id?display(o)+' · 库房':o.name);opt.value=o.id;opt.selected=p.vault===o.id;select.append(opt)
    }
    select.onchange=()=>reset({vault:select.value,remotePage:1})
    toggle.append(select)
  }
  if(f.hint)box.append(mini(f.hint))
  if(toggle.childNodes.length)box.append(toggle)
  box.append(selection,search,infoBox,listBox)
  if(!r.observer&&pendingLists(r.look).length)box.append(quiet('补看未展开的清单',()=>c.expand(),'refresh'))
  if(allowId(f)){
    box.append(fold('用编号补选',()=>{
      p.technical=true;drawList()
      const typed=input(batch?'物品编号:数量':'完整编号')
      const add=action('加入',()=>{
        const value=typed.value.trim()
        if(!value)return
        try{
          if(batch){
            const parsed=parseMats(value)
            p.picked={...p.picked,...parsed}
          }else if(multi){
            p.picked=appendTargets(p.picked,value,f.kind)
          }else{
            if(/\s/.test(value))throw Error('编号中不能带空格。')
            if(/[,，]/.test(value))throw Error('此项只能指定一个目标。')
            p.picked=value
          }
          c.error('');typed.value='';drawSelection();drawList()
          if(!selectable)submit()
        }catch(e){c.error(shortError(e))}
      })
      return stack(mini('仅填你已知的编号，结果仍以当前角色的权限为准。'),line(typed,add))
    }))
  }
  if(!selectable&&!f.required)foot.append(quiet('不指定',()=>{p.picked='';submit()}))
  foot.append(quiet('返回',c.back))
  if(selectable)foot.append(primary('选好了',submit,'check'))
  infoBox.append(mini('正翻看清单…'))
  remote(c).then(ready).catch(e=>{
    if(!c.alive())return
    infoBox.replaceChildren(hint(shortError(e),'warn'),quiet('重新读取',()=>c.reload(),'refresh'))
  })
}

const fieldNames={
  train:'修行方式',move:'移动',look:'探查',use:'用物方式',make:'造物工序',fight:'临场招式',
  trade:'交易方式',contract:'契约事务',build:'营建项目',join:'组织事务',say:'传音频道'
}
const fire={low:'文火',mid:'中火',high:'武火'}
const layout={
  make:[['炉前',['mats','fire_mode','separate','manual_id','route','pages']],['器具与成品',['target_key','tool_id','custom_name','base','recast','shape','catalyst','counterfeit']]],
  contract:[['约定',['template','item_id','qty','item_key','stones','target_id','hunter_id','arbitrator_id','witness','fertile','min_condition']],['交割与期限',['delivery_zone','ttl_hours','title','note']],['挂牌与费用',['place_id','org_id','org_only','fee_bps']]],
  trade:[['对象与支付',['partner_id','my_stones','my_qi','heal','inscribe','soul','item_id','goods','qty']],['给出实物',['my_items']],['希望收到',['want_stones','want_items']]],
  build:[['场所',['name','org_type','plot_id','org_id','target_zone','parent_id','crop','root_id','cultivar']],['通行与阵路',['entry_policy','link_id','allow_add','allow_remove','allow_clear']],['费用、铭文与材料',['venue_fee_bps','route','charter','mats','demolish']]]
}
function groupFields(path,spec){
  const groups=layout[path]
  if(!groups||spec.length<6)return [['',spec]]
  const rows=groups.map(([title,keys])=>[title,spec.filter(f=>keys.includes(f.key))])
  const missing=spec.filter(f=>!groups.some(([,keys])=>keys.includes(f.key)))
  if(missing.length)rows.push(['补充',missing])
  return rows.filter(([,items])=>items.length)
}
function noteFor(r,path,v){
  if(path==='train'&&v.action==='test_root')return r.look.zone.root_test_cost==null?'此地费用尚未显示。':'本地测灵 '+fmt(r.look.zone.root_test_cost)+' 石。'
  if(path==='train'&&v.action==='meditate')return '打坐可按量引灵。留空按自身配置吐纳。'
  if(path==='train'&&v.action==='create_manual')return '创法失手也会消耗书写材料。正式服可先预演代价，核对后再创法。'
  if(path==='move')return '移步前可查看行程耗精和沿途风险。'
  if(path==='build'&&v.kind==='org')return '立宗需 20 精，筹备期间留在原地 5 分钟，登记时扣 300 石。'
  if(path==='build'&&v.kind==='manage')return '只选场所可耗 16 精修复。个人洞府、内室、药圃各可留门三人。一次改一人，通行不授予库权。'
  if(path==='build'&&v.kind==='garden')return '默认用两株同种真苗。自选全部建材可换一株异种，接建不能用绑定赠品。'
  if(path==='trade'&&v.soul)return '同室或同域露天接引。单件真品每 40 灵值可住一灵，不夹带钱物。签收后寄入，器物仍归持器者。'
  if(path==='trade'&&v.heal)return '渡气疗伤至少须给出 50 修为。'
  if(path==='trade'&&v.inscribe)return '落纹与传功、渡气疗伤分别办理。'
  if(path==='look')return '主动探查可能消耗精力或媒介。只查资料可点“查看详情”或“完整观测”。'
  if(path==='give')return '当面交付请核对双方位置，也可存入有权限的库房。'
  if(path==='make'&&v.mode!=='copy')return '开工时投入实物，待定形后收取成品。同名材料可按批次点选。'
  if(path==='use'&&v.mode==='eat')return '仅对确定适合服用的物品选择此项，强行吞服可能有害。'
  if(path==='take')return '可选采点、地面遗落物、阵眼，或从场所库房提取。'
  if(path==='use'&&v.mode==='soul')return '残魂可从身边、地面、库房或阵眼选择器物。'
  if(path==='join'&&v.action==='grant')return '新职权会替换旧有职权。'
  if(path==='fight'&&r.look.combat)return '交锋中 · 第 '+r.look.combat.round+' 轮'
  if(path==='make'&&v.mode==='copy')return '请选择一部功法，或一份手记、石碑。'
  return ''
}
function specialized(f,v,update){
  const range=f.kind==='pages',parts=String(v[f.key]||'').split(range?'-':',')
  const labels=range?parts.length>1?['起页','止页']:['前几页']:['展长','配重','导流']
  const controls=labels.map((label,i)=>{
    const e=input(label,parts[i]||'',s=>{parts[i]=s;update(parts.join(range?'-':','),null,false)},'number')
    if(!range)e.step='any'
    e.min=range?'1':'0.01'
    return labeled(label,e)
  })
  const selected=range?(parts.length>1?'range':parts[0]?'front':'auto'):(parts[0]?'set':'auto')
  const options=range?[['auto','留空'],['front','从头'],['range','指定起止页']]:[['auto','随材成形'],['set','自定形制']]
  return stack(modes(options,selected,k=>update(k==='auto'?'':k==='range'?'1-1':k==='front'?'1':'1,1,1')),selected!=='auto'?h('div','xp-trio',controls):null)
}
export function pickerField(c,f,v,update){
  const {r}=c
  const value=v[f.key],batch=isBatch(f),required=f.required
  const ids=batch?Object.keys(value||{}):idsOf(value)
  const summary=batch?fieldText(f.key,value,namesFor(r,c.allies)):names(r,value)
  const firstId=ids[0]?.split(':')[0],first=byId(r.look.bag,firstId)||byId(r.look.here.people,firstId)||byId(r.look.here.pools,firstId)||byId(r.look.here.places,firstId)||byId(r.look.manuals,firstId)||
    r.snap.zones[firstId]||{id:firstId,name:summary}
  const selected=!!ids.length
  const pickLabel='选择'+f.label.replace(/^选(?:取|购|择)/,'')
  const button=pickRow(selected?limit(summary,80):pickLabel,
    selected?batch?ids.length+' 种 · 修改投料':ids.length>1?ids.length+' 项':'点选修改':'',
    selected?art(r,first,f.kind):icon(batch?'plus':'find',18),
    ()=>pick(c,f,v,update),icon('forward',16),selected)
  button.setAttribute('aria-label',pickLabel)
  const n=stack(button)
  if(selected&&batch&&ids.length>1){
    const strip=h('div','xp-lots')
    for(const [id,count] of Object.entries(value)){
      const obj=tracked(r,byId(r.look.bag,id),id)
      const iconLot=art(r,obj,f.kind)
      const tile=h('span','xp-lot',iconLot,h('i','','×'+count))
      tile.title=names(r,id)
      strip.append(tile)
    }
    n.append(strip)
  }
  if(f.kind==='medium'&&f.path==='fight'&&(!value||String(value).startsWith('@')))
    n.append(conduitCard(r,value,c.page.kind==='battle'))
  if(selected&&!required)n.append(quiet('清除'+pickLabel.slice(2),()=>update(batch?{}:'')))
  return n
}
function control(c,f,v,update){
  const {r}=c
  const value=v[f.key],label=f.label
  if(f.kind==='check')return stack(check(label,value,x=>update(x)),f.hint&&mini(f.hint))
  let el
  if(f.kind==='number'){
    if(f.key==='focus'){
      const max=Math.min(5,Number(byId(r.look.combat?.manuals,v.manual_id)?.slots??(v.manual_id?5:2)))
      const cost=r.look.combat?.focus_effort
      const chosenSlot=Number(value||0)
      el=stack(wrap([0,1,2,3,4,5].map(i=>{
        const b=chosen(String(i),()=>update(i),i===chosenSlot)
        b.disabled=i>max
        return b
      })),cost!=null&&mini('本轮专注 '+chosenSlot+' 槽 · 首轮另耗 '+fmt(chosenSlot*cost)+' 精'))
    }else{
      el=input(label,value,x=>update(x,null,false),'number')
      el.min=String(f.min);el.max=String(f.max);el.step='1'
    }
  }else if(['text','area'].includes(f.kind)){
    el=input(label,value,x=>update(x,null,false),f.kind)
  }else if(f.kind==='select'){
    const choices=[...(!f.required?['']:[]),...f.choices].map(k=>[k,k?translate(k):'不指定'])
    el=modes(choices,value??'',x=>update(x))
    if(f.key==='fire_mode')el.classList.add('xp-fire')
  }else if(f.kind==='perms'){
    const rightsNow=idsOf(value)
    el=wrap(Object.entries(rights).map(([key,t])=>chosen(t,
      ()=>update((rightsNow.includes(key)?rightsNow.filter(x=>x!==key):[...rightsNow,key]).join(',')),rightsNow.includes(key))))
  }else if(['shape','pages'].includes(f.kind)){
    el=specialized(f,v,update)
  }else if(f.kind==='self'){
    el=hint(r.look.me.name||'本人')
  }else el=pickerField(c,f,v,update)
  return labeled(label,el,f.hint,f.required)
}
export function form(c){
  const {r,box,foot,page:p}=c,{path,v}=p
  const [,id,choices]=verbs[path]
  let manualQuote
  const update=(k,x,o=null,paint=true)=>{
    manualQuote?.replaceChildren()
    if(path==='take'&&k==='target_id')p.takeChoice=o?.takeChoice
    p.v=change(r,path,p.v,k,x,o)
    if(paint&&c.alive())c.reload(k!==id&&k!=='template')
  }
  if(id){
    const chooser=modes(choices.map(k=>[k,modeLabel(path,k)]),v[id],x=>update(id,x))
    chooser.setAttribute('aria-label',fieldNames[path]||'选择方式')
    box.append(chooser)
  }
  if(path==='make')workbench(c)
  const note=noteFor(r,path,v)
  if(note)box.append(mini(note))
  if(path==='build'&&isEstate(v.kind)){
    box.append(bill(r,v),quiet('返回地册选址',()=>c.push({kind:'estate'}),'pin'))
  }
  if(path==='fight'&&v.manual_id){
    const m=byId(r.look.combat?.manuals,v.manual_id)
    if(m)box.append(stats(stat('攻',m.attack),stat('守',m.guard),stat('身',m.stride),stat('借势',m.charge)))
  }
  if(path==='take'&&v.target_id){
    const forecast=harvest(r,v)
    if(Object.keys(forecast).length)box.append(detail(r,forecast,'采集预算'))
  }
  const spec=fields(path,v)
  for(const [name,items] of groupFields(path,spec)){
    const render=()=>stack(items.map(f=>control(c,{...f,path},p.v,(x,o,paint)=>update(f.key,x,o,paint))))
    if(!name)box.append(render())
    else{
      const selected=items.filter(o=>p.v[o.key]!=null&&p.v[o.key]!==''&&!!p.v[o.key]).length
      const key=path+':'+(v[id]||'')+':'+name
      const folded=fold(lines(name,selected?selected+' 项已填':''),render,p.folds?.[key]??(spec[0]===items[0]||items.some(f=>f.required)))
      folded.addEventListener('toggle',()=>{(p.folds??={})[key]=folded.open})
      box.append(folded)
    }
  }
  if(!spec.length)box.append(hint('此项无需选取额外物件。'))
  if(path==='make')crafts(c)
  if(path==='train')training(c)
  if(['use','train'].includes(path))status(c)
  const target=path==='build'&&v.kind==='manage'?v.name:path==='look'?v.target:path==='trade'?v.trade_id||v.partner_id:path==='join'?v.org_id:path==='contract'?v.contract_id:''
  if(target)box.append(quiet('查看详情',()=>c.lookup(target),'eye'))
  if(path==='look')box.append(quiet('完整观测',()=>c.lookup(''),'eye'))
  if(path==='train')box.append(wrap(quiet('查看完整资料',()=>c.lookup(r.id),'eye'),quiet('刷新修行详情',c.refresh,'refresh')))
  if(path==='train'&&v.action==='create_manual'&&!r.observer&&!r.demo){
    // A distinct user gesture invokes the official preview, never the final
    // command. A delayed quote must not attach to a revised draft.
    manualQuote=stack()
    const preview=quiet('预演创法代价',async()=>{
      if(preview.disabled||p.sending)return
      const draft=p.v
      try{
        const cmd=preflight(r,path,draft)
        preview.disabled=true;p.sending=true
        manualQuote.replaceChildren(mini('正在请天道核算…'))
        const result=await c.preview(path,cmd.body)
        if(!c.alive()||draft!==p.v)return
        manualQuote.replaceChildren(detail(r,result,'创法预演',true))
      }catch(e){
        if(c.alive()&&draft===p.v)manualQuote.replaceChildren(hint(shortError(e),'warn'))
      }finally{preview.disabled=false;p.sending=false}
    },'eye')
    box.append(preview,manualQuote)
  }
  const planPath=['make','train','move','fight'].includes(path)?path:['trade','contract'].includes(path)?'market':''
  if(planPath)box.append(quiet('行动推演',()=>c.push({kind:'plan',plan:planPath,
    seed:path==='make'?p.v:undefined,v:{
      target:path==='move'?p.v.dest:path==='fight'?p.v.target_id:path==='train'?p.v.manual_id:path==='contract'?p.v.contract_id:p.v.target_key,
      mats:path==='make'?p.v.mats:undefined}}),'eye'))
  if(r.observer)foot.append(primary('接入本人角色',c.roles,'folk'))
  else{
    const message=path==='say'&&!v.evidence_id&&!v.channel.startsWith('anonymous_')
    const prep=message?(r.demo?'演练发送':v.channel==='dm'?'发送私信':'发送传音'):
      path==='train'&&v.action==='breakthrough'?'突破预演':path==='move'&&!r.look.combat?'核对行程':'核对操作'
    const next=primary(prep,async()=>{
      if(p.sending||next.disabled)return
      try{
        const cmd=preflight(r,path,p.v)
        if(path==='take'&&p.takeChoice?.id===cmd.body.target_id)cmd.takeChoice=p.takeChoice
        if(path==='say'&&p.v.channel==='room'&&p.from!==stage(r))throw Error('已离开原处，请重新核对传音地点。')
        if(!message||cmd.risk){c.review(cmd);return}
        p.sending=true;next.disabled=true
        const data=await c.send(path,cmd.body)
        c.result(outcome(r,path,data))
      }catch(e){
        if(e?.uncertain)c.result({title:'传音',ok:false,uncertain:true,message:shortError(e)})
        else c.error(shortError(e))
      }finally{p.sending=false;next.disabled=false}
    },message?'share':'forward')
    foot.append(quiet('返回',c.back),next)
  }
}

export function planner(c){
  const {page:p,box,r,foot}=c
  const plan=p.plan||'train',v=p.v||={}
  const [name,kind,tip]=plans[plan]
  box.append(modes(Object.entries(plans).map(([k,a])=>[k,a[0]]),plan,k=>{
    if(k===plan)return
    ;(p.drafts??={})[plan]=v;p.plan=k;p.v=p.drafts[k]||{};p.result=null;c.reload(false)
  }),
    mini(tip),labeled(name+'目标',pickerField(c,{key:'target',kind,label:name+'目标',path:plan},v,x=>{
      v.target=x;p.result=null;if(c.alive())c.reload()
    })))
  if(plan==='make')box.append(labeled('核对用料',pickerField(c,{key:'mats',kind:'mats',label:'核对用料',path:plan},v,x=>{
    v.mats=x;p.result=null;if(c.alive())c.reload()
  })))
  if(p.result){
    box.append(caption('推演所得'),plan==='move'&&v.target?journey(r,p.result):detail(r,p.result))
    if(plan==='move'&&v.target)box.append(action('核对并移步',()=>c.form('move',{dest:v.target}),'','north'))
    if(plan==='make'){
      const next=fromWorkshop(r,p.seed,v)
      box.append(action('带入'+modeLabel('make',next.mode),()=>c.form('make',next),'','flame'))
    }
    if(plan==='fight'&&byId(r.look.here.pools,v.target)?.type==='beast')
      box.append(action('准备猎妖',()=>c.form('fight',{mode:'hunt',target_id:v.target}),'','sword'))
    if(plan==='train'&&byId(r.look.manuals,v.target))
      box.append(action('带入研习',()=>c.form('train',{action:'study',manual_id:v.target}),'','wind'))
    if(plan==='market')for(const id of idsOf(v.target).filter(s=>s.startsWith('ct_')))
      box.append(quiet('查契 · '+names(r,id),()=>c.lookup(id),'eye'))
  }
  if(r.observer){box.append(hint('推演需本人角色，观景视角不代为发起。'));foot.append(primary('接入本人角色',c.roles));return}
  const run=primary('开始推演',async()=>{
    if(run.disabled)return
    run.disabled=true;c.error('')
    try{
      const target=v.target||''
      if(plan==='market'&&!target)throw Error('先选商品或契约。')
      const travel=plan==='move'&&target&&has(r.snap.zones,target)
      const d=travel?await c.preview('move',{dest:target}):await c.read('look',{plan,...(['move','train','market'].includes(plan)&&target?{target}:{})})
      if(!c.alive())return
      if(!travel&&d.plan!==plan)throw Error('未收到对应推演，请刷新后再试。')
      const extra={}
      if(plan==='make'){
        const lots=Object.keys(v.mats||{}).length?v.mats:target.includes(':')?parseMats(target):{}
        if(target&&!target.includes(':'))extra.所选品种=names(r,target)
        if(Object.keys(lots).length&&!Object.keys(v.mats||{}).length)v.mats=lots
        if(Object.keys(lots).length)extra.库存核对=Object.entries(lots).map(([id,count])=>{
          if(id.startsWith('@'))return {引灵:names(r,id+':'+count)}
          const item=byId(r.look.bag,id)
          return {名称:names(r,id),需:count,随身:item?.qty??'未查明',缺口:item?.qty!=null?Math.max(0,count-item.qty):'未查明'}
        })
      }
      if(plan==='fight'&&target)extra.所选兽群=byId(r.look.here.pools,target)||target
      p.result={...extra,...d}
      c.reload()
    }catch(e){c.error(shortError(e))}
    finally{run.disabled=false}
  },'eye')
  foot.append(quiet('返回',c.back),run)
}
