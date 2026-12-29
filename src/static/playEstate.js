import {h,pic,icon,select,emit} from './core.js'
import {landmark} from './regions.js'
import {
  land,budget,survey,societies,stones,structures,fmt,list,display,tr,maybeList,proposals,
  rememberLabel,shopGoods,distinguish
} from './playRules.js'
import {lines,stage,shortError,contractRows} from './playModel.js'
import {
  mini,stack,wrap,line,caption,stat,stats,hint,info,detail,action,quiet,primary,pickRow,modes,badge,
  pages,art,fold,input,heading,grid,ib
} from './playUI.js'

const minutes=n=>n==null?'待查':n>=3600?Math.floor(n/3600)+' 时 '+Math.ceil(n%3600/60)+' 分':n>=60?Math.floor(n/60)+' 分 '+n%60+' 秒':n+' 秒'
function materials(r,title,rows){
  if(!rows?.length)return null
  return stack(caption(title,'持有 / 需用'),rows.map(o=>h('div','xp-chosen',art(r,o.item),
    h('span','xp-opttext',h('b','',o.name),mini(o.missing==null?'待补查完整库存':o.missing?'还差 '+fmt(o.missing):'已备齐')),
    badge(fmt(o.have)+' / '+fmt(o.need),o.missing?'warn':o.missing===0?'ok':''))))
}
export function bill(r,v){
  const q=budget(r,v)
  return h('section','xp-bill',
    line(h('b','',q.label),badge(q.payer)),
    stats(stat(q.buy?'契价':'合计',stones(q.total)),stat('可动用',stones(q.funds)),
      q.buy?stat('空置日税',stones(q.tax)):stat('工期',minutes(q.seconds))),
    !q.buy&&info('工程费',lines('地价 '+stones(q.landCost),'工费 '+stones(q.work),'日维护 '+stones(q.upkeep))),
    q.problem?hint(q.problem,'warn'):q.missing?hint('流通石还差 '+fmt(q.missing)+' 石。','warn'):null,
    materials(r,'工料表',q.rows),materials(r,'自选全部建材',q.selected),
    !q.buy&&!q.rows?.length?mini('工料暂未列明，请查本地地册。'):null,
    q.extra?mini('共用母室产权与地契，工期按合并工料估算。'):null)
}
function searchList(c,rows,render,label){
  const {box,page:p}=c
  const holder=stack()
  const displayRows=()=>{
    const q=(p.query||'').toLowerCase().trim()
    const visible=rows.filter(o=>[display(o),o.selectionLabel,o.id,o.kind,o.detail,o.name,o.owner_name,o.description,
      o.key,o.template,o.status,o.creator_name,o.template&&JSON.stringify(o)].join(' ').toLowerCase().includes(q))
    holder.replaceChildren(visible.length?pages(visible,render,7,label):hint(q?'未找到匹配条目。':'本页暂无可见条目。'))
  }
  if(rows.length>6||p.query||['契约','商品'].includes(label))box.append(input('搜索'+label,p.query||'',v=>{p.query=v;displayRows()},'search'))
  displayRows();box.append(holder)
}
function siteCard(c,site){
  const {r,box}=c
  const canBuild=site?.vacant!==false
  const owns=site?.tier==='owned'
  const view=land(r)
  if(site){
    box.append(line(caption(site.name),badge(owns?'持契':site.tier==='prime'?'黄金地':'待售',owns?'ok':'')),
      stats(stat('契价',stones(site.price)),stat('直接动土',stones(site.fee)),stat('空置日税',stones(site.tax))))
    const detail=lines(site.qi!=null&&'地气 '+fmt(site.qi),site.def!=null&&'防御 '+fmt(site.def),site.org&&'组织地契',site.count!=null&&'余 '+fmt(site.count)+' 块')
    if(detail)box.append(mini(detail))
    if(!owns&&canBuild)box.append(primary('买下地契',()=>c.form('build',{kind:'plot',plot_id:site.id}),'market'))
    if(!canBuild)box.append(hint('地块已占用。'))
  }else box.append(hint('未选定地块。可在已有母室内接建，或在此地立碑。'))
  const entries=Object.entries(structures).filter(([k])=>k==='stele'||site&&canBuild)
  const board=entries.map(([k,t])=>{
    const plan=view.plans[k]
    const cost=plan?.build_stones!=null&&(site?.fee!=null||k==='stele')?plan.build_stones+(k==='stele'?0:site.fee):null
    const summary=cost!=null?lines(stones(cost),minutes(plan.build_sec)):t
    return pickRow(tr(k),summary,art(r,{kind:k}),()=>c.form('build',{kind:k,...(k!=='stele'?{plot_id:site.id,org_id:site.org||''}:{})}))
  })
  box.append(caption('动土营建','地价与工费总额'),grid(board))
  if(view.extension){
    const parent=r.look.zone.inside
    box.append(caption('母室接建','共用地契'),grid(['room','garden'].map(k=>
      pickRow(k==='room'?'接建静室':'温室药圃','免地价',art(r,{kind:k}),()=>c.form('build',{kind:k,parent_id:parent})))))
  }
  if(view.vacancies)box.append(fold('各地普通空地 · 看行程',()=>{
    const zones=Object.values(r.snap.zones)
    const vacancies=Object.entries(view.vacancies).map(([id,n])=>({z:r.snap.zones[id]||zones.find(o=>o.name===id),id,n}))
    return stack(mini('到达当地后可查地价、黄金地与地契详情。'),
      pages(vacancies,({z,id,n})=>{
        const here=z?.id===r.look.zone.id
        const button=pickRow(z?.name||id,n!=null?'普通空地 '+fmt(n)+' 块':'余量未知',pic(landmark(z?.id||id),'xp-icon'),
          ()=>{if(!z)return
            if(r.observer||here)emit('gazette',z.id)
            else c.form('move',{dest:z.id})
          },badge(!z?'待定位':here?'所在域':r.observer?'看地图':'看行程'))
        button.disabled=!z
        return button
      },7,'各地空地'))
  }))
  if(Object.keys(view.plans).length)box.append(detail(r,view.plans,'各类建筑完整工料'))
  const orgs=societies(r)
  if(orgs.length)box.append(fold('出资与营建权',()=>stack(orgs.map(o=>info(o.name,lines(stones(o.funds),o.permission==null?'权限待查':o.permission?'可营建':'无营建权'))))))
}
function parcels(c){
  const {box,page:p,r}=c
  const v=land(r),z=r.look.zone
  const site=v.sites.find(s=>s.id===p.site)||v.sites.find(s=>s.vacant!==false)||v.sites[0]
  const area=h('div','xp-atlas',pic(z.id,'xp-atlas-bg'),h('div','xp-mapname',pic(landmark(z.id),'xp-emblem'),h('b','',z.name||'本地地册')),
    stats(stat('普通空地',fmt(v.std)),stat('黄金空地',fmt(v.prime)),stat('已有归属',fmt(v.other))))
  box.append(area)
  if(!r.observer&&!r.demo){
    const refresh=quiet('重查本域地册',async()=>{
      if(refresh.disabled)return
      refresh.disabled=true
      const key=stage(r)
      c.error('')
      try{
        const fresh=await survey(r,page=>c.read('look',{all:1,page}))
        if(!c.alive()||key!==stage(r))return
        if(!fresh.look.here.plots)throw Error('未取得本地地块，稍后再试。')
        r.look=fresh.look
        c.reload()
      }catch(e){c.error(shortError(e))}
      finally{refresh.disabled=false}
    },'refresh')
    box.append(refresh)
  }
  if(v.sites.length){
    box.append(caption('选择地块','按可查地契排列'))
    const shown=pages(v.sites,s=>{
      const descriptor=lines(s.tier==='owned'?'自有':s.tier==='prime'?'黄金地':'普通地',s.vacant===false?'已占用':s.tier==='owned'?'持契建造':stones(s.price))
      const b=pickRow(s.name,descriptor,art(r,s,'plot'),()=>{
        p.site=s.id;c.reload()
      },site?.id===s.id?icon('check',16):icon('forward',16),site?.id===s.id)
      return b
    },5,'地块')
    box.append(shown)
  }
  siteCard(c,site)
}
export function estate(c){
  const {box,page:p,foot,r}=c
  const active=p.tab||'plots'
  const h=r.look.here
  box.append(modes([['plots','地册'],['places','本地产业'],['mine','我的组织'],['all','各方势力']],active,k=>{
    p.tab=k;p.query='';c.reload(false)
  }))
  if(active==='plots')parcels(c)
  else{
    const place=active==='places'
    const rows=place?list(h.places):maybeList(active==='mine'?r.look.me.orgs:r.snap.orgs).map(o=>({...o,id:o.org_id||o.id}))
    searchList(c,rows,o=>{
      const count=o.members_count??(Array.isArray(o.members)?o.members.length:o.members)
      const meta=lines(tr(o.org_type||o.kind||''),count!=null&&fmt(count)+' 人',o.entry_policy&&tr(o.entry_policy),o.building_rem_min!=null&&'在建余 '+fmt(o.building_rem_min)+' 分钟',o.owner_name,(o.treasury??o.treasury_stones)!=null&&'公库 '+stones(o.treasury??o.treasury_stones))
      return pickRow(display(o),meta,art(r,o,place?'place':'org'),()=>c.target(o))
    },place?'场所':'组织')
  }
  if(r.observer)foot.append(primary('接入本人角色',c.roles))
  else foot.append(quiet('筹建组织',()=>c.form('build',{kind:'org'})),quiet('组织事务',()=>c.form('join',{})),primary('管理产业',()=>c.form('build',{kind:'manage'})))
}

export function market(c){
  const {page:p,r,box,foot}=c
  const pending=proposals(r)
  const tab=p.tab||'contracts'
  box.append(modes([['contracts','契约'],['mine','我的'],['offers','面交'+(pending.length?' '+pending.length:'')],['shops','商号']],tab,k=>{
    p.tab=k;p.query='';p.cursors=[''];p.rows=null;c.reload(false)
  }))
  if(tab==='offers'){
    searchList(c,pending,o=>pickRow(display(o),o.detail,art(r,o,'trade'),()=>c.target(o)),'提案')
    box.append(wrap(action('接引残魂',()=>c.form('trade',{action:'offer',soul:true})),action('渡气疗伤',()=>c.form('trade',{action:'offer',heal:true,my_qi:50})),action('落纹面交',()=>c.form('trade',{action:'offer',inscribe:true}))))
  }else if(tab==='shops'){
    searchList(c,list(r.look.here.people).filter(o=>o.kind==='shop'),o=>pickRow(display(o),o.realm||'本地商号',art(r,o),()=>c.push({kind:'shop',target:o})),'商号')
  }else{
    const cursors=p.cursors??=['']
    const zones=[['','所有地域'],...Object.values(r.snap.zones).map(z=>[z.id,z.name||z.id])]
    const types=[['','全部契约'],['soon','一小时内到期'],['sell','挂卖'],['buy','求购'],['auction','拍卖'],['deliver','递送'],['bounty','悬赏'],['vow','誓约']]
    const zone=select(zones,p.zone||'',v=>{p.zone=v;p.cursors=[''];p.rows=null;c.reload(false)},'挂牌地域')
    const template=select(types,p.template||'',v=>{p.template=v;c.reload(false)},'契约筛选')
    zone.className=template.className='xp-input'
    box.append(h('div','xp-market-controls',zone,template,ib('刷新契约',()=>{p.rows=null;c.reload()},'refresh')))
    const ready=d=>{
      if(!c.alive())return
      const raw=d?.contracts??d?.items??(!p.zone&&tab==='contracts'&&cursors.length===1?r.snap.contracts:[])
      const rows=contractRows(r,raw,{zone:p.zone,template:p.template,mine:tab==='mine'})
      const soon=rows.filter(o=>o.expiring).length
      box.append(mini(lines('本批 '+rows.length+' 项',soon>0&&'一小时内到期 '+soon+' 项')))
      searchList(c,rows,o=>pickRow(o.selectionLabel,o.detail,art(r,o.terms||o),()=>{
        rememberLabel(r,o.id,o.selectionLabel);c.target(o)
      },o.expiring?badge('即将到期','warn'):icon('forward',15)),'契约')
      if(cursors.length>1||d?.next_cursor){
        const prev=quiet('上一批',()=>{p.cursors=cursors.slice(0,-1);p.rows=null;c.reload(false)})
        const next=quiet('下一批',()=>{p.cursors=[...cursors,d.next_cursor];p.rows=null;c.reload(false)})
        prev.disabled=cursors.length<=1
        next.disabled=!d?.next_cursor||cursors.includes(d.next_cursor)
        box.append(line(prev,mini('契约 · 第 '+cursors.length+' 批'),next))
      }
    }
    if(r.observer)ready({contracts:c.contracts.length?c.contracts:r.snap.contracts})
    else if(p.rows&&Date.now()-p.readAt<15000)ready(p.rows)
    else{
      const loading=mini('正展读契约…')
      box.append(loading)
      c.read('contracts',{...(p.zone?{zone:p.zone}:{}),...(tab==='mine'?{mine:1}:{}),...(cursors.at(-1)?{cursor:cursors.at(-1)}:{})})
        .then(d=>{if(c.alive()){p.rows=d;p.readAt=Date.now();ready(d)}})
        .catch(e=>c.error(shortError(e))).finally(()=>loading.remove())
    }
  }
  if(r.observer)foot.append(primary('接入本人角色',c.roles))
  else foot.append(quiet('核算',()=>c.push({kind:'plan',plan:'market',v:{}})),quiet('面交',()=>c.form('trade',{action:'offer'})),primary('立契',()=>c.form('contract',{action:'offer'}),'market'))
}
export function shop(c){
  const {r,page:p,box,foot}=c,o=p.target
  box.append(heading(r,o,'眼前商号'))
  if(!r.observer)box.append(wrap(quiet('刷新货架',()=>c.reload(),'refresh'),quiet('全部商品',()=>c.form('trade',{action:'npc_buy',partner_id:o.id}),'market')))
  const ready=d=>{
    if(!c.alive())return
    const rows=distinguish(shopGoods(r,d))
    searchList(c,rows,item=>{
      const b=pickRow(item.selectionLabel,item.detail,art(r,item),()=>{
        rememberLabel(r,item.id,item.selectionLabel)
        c.form('trade',{action:'npc_buy',partner_id:o.id,goods:item.id,goodsType:item.goodsType})
      },badge('买入'))
      b.disabled=item.disabled||r.observer
      return b
    },'商品')
    const who=d.npc_shop||{}
    if(who.steward_name)box.append(info('掌柜',who.steward_name))
    const manager=who.steward_id||o.steward_id
    if(!r.observer&&manager&&manager!==r.id)
      box.append(quiet('私信掌柜',()=>c.form('say',{channel:'dm',target_id:manager}),'share'))
    if(!r.observer)box.append(wrap([
      [who.can_appoint_steward,'steward','任命掌柜'],[who.can_dismiss_steward,'dismiss','卸任掌柜'],[who.withdrawable>0,'withdraw','提取结余']
    ].filter(([ok])=>ok).map(([,act,title])=>action(title,()=>c.form('join',{action:act,org_id:o.id})))))
    box.append(detail(r,d,'商号全档'))
  }
  if(r.observer)ready(c.peek(o.id)||o)
  else c.read('look',{target:o.id}).then(ready).catch(e=>c.error(shortError(e)))
  if(r.observer)foot.append(primary('接入本人角色',c.roles))
  else foot.append(quiet('返回',c.back),primary('选物出售',()=>c.form('trade',{action:'npc_sell',partner_id:o.id}),'market'))
}
