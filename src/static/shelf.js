import {library} from './scrolls.js'
import {copyCode,controls as viewerPreferences,details as exactData,resourcesBlock,worldCensus,lookup} from './lensSettings.js'
import {itemPic} from './itemArt.js'
import {interior,themes} from './interior.js'
import {journalTitle,sourceName,chronicle} from './witness.js'
import {updateSection} from './updates.js'
import {$,S,h,btn,icon,pic,field,select,tag,row,section,empty,pageKeys,on,emit,stamp,plain,limit,ugc,hash,tax,parseTime,clamp,
  active,local,inside,here,vista,people,places,pools,where,zone,shelter,COMPANION,look,hasPeer,identity,bond,equipped,kinds,eventKind,toast} from './core.js'
import {inspect,peek,enqueue,contracts} from './data.js'
import {actorArt,objects,material,play,focus,travel} from './scene.js'
import {craftSheet,prepCard,shopDirectory,shopInfo,groundSheet,craftsmanship,entryName} from './trades.js'
import {holding} from './worldmap.js'
import {orbit,gleam,star} from './effects.js'

import {marketControls,marketCaption,contractTitle,contractHistory,rowTimer,tickPools,addPoolInfo,poolView,followsPool,recovery} from './expanse.js'

import {mountRoster} from './rosterView.js'

const root=$('shelf')
const logs=new Map()
let body,detailTimer,drawTimer,group='',target=null,back=null,tabKey='',selectedItem='',selectedOrg='',selectedBook='',element='',query='',filter='',generation=0
const detailOf=(id)=>peek(id)||{}
const small=s=>h('small','subtle',s)
const note=s=>h('p','desc',s)
const rule=s=>h('p','quote',s)
const badge=(s,v)=>h('div','metric',small(s),h('strong','',v??'—'))
const close=()=>emit('closeAll')
const switchTo=key=>emit('panel',{key})
const asItem=item=>emit('panel',{key:'detail',item})
const sign=n=>Number(n)>0?'+'+n:String(n)
const titleForLogo={roster:'tools7',vitals:'portrait',bag:'tools1',skills:'tools2',orgs:'tools3',market:'tools4',book:'tools5',events:'tools6',near:'tools0',detail:'tools2',guide:'tools5'}
const groupNames={land:'地契与营造',room:'内室',shop:'商号',people:'道友',array:'大阵',portal:'星门',garden:'药圃',pool:'灵池',stele:'碑林',venue:'亭台',cave:'洞府',hall:'山门',resource:'矿脉',ground:'落物',beast:'妖兽'}
const elementNames={wood:'木',fire:'火',earth:'土',metal:'金',water:'水'}
const elementColors=['#89edb9','#f69379','#ecb477','#f6dfac','#84d0ff']
const elEntries=Object.entries(elementNames)
function calcCanvas(width,height,fn,cls=''){
  const canvas=h('canvas',cls)
  const density=Math.min(2,window.devicePixelRatio||1)
  canvas.width=width*density;canvas.height=height*density
  const ctx=canvas.getContext('2d');ctx.scale(density,density)
  fn(ctx,width,height)
  return canvas
}
function listAction(name,meta,action,art,extra){
  return btn('listAction',name,action,art instanceof Node?art:art?pic(art,'thumb'):null,
    h('div','',h('b','',name),meta?small(meta):null),extra||icon('forward',16))
}
function bar(percent){
  const i=h('i')
  i.style.width=clamp(Number(percent)||0,0,100)+'%'
  return h('div','meter',i)
}
function makeTabs(items,value,change){
  return h('nav','pills',items.map(([k,name])=>btn('chip mini'+(k===value?' active':''),name,()=>change(k))))
}
function rerender(){
  if(!S.panel||!body)return
  const n=body.scrollTop
  const field=body.querySelector('input:focus')
  const offset=field?.selectionStart
  const shortcut=body.querySelector(':scope > [data-shortcut]')
  body.replaceChildren()
  builders[S.panel]?.()
  if(shortcut)body.prepend(shortcut)
  body.scrollTop=n
  if(field){
    const fresh=body.querySelector('input')
    fresh?.focus({preventScroll:true})
    if(offset!=null)fresh?.setSelectionRange(offset,offset)
  }
}
function toolbar(holder,placeholder,choices,render){
  const txt=field(placeholder,v=>{query=v;render()},query)
  const line=h('div','toolbar',txt)
  if(choices?.length)line.append(select(choices,filter,v=>{filter=v;render()},'筛选'))
  holder.append(line)
}
function matches(...v){return !query.trim()||v.map(x=>String(x??'')).join(' ').toLowerCase().includes(query.trim().toLowerCase())}
function intro(){
  const {me,fx,self}=S
  if(!me.id){body.append(empty('暂时无法看见本尊的灵枢。'));return}
  body.append(makeTabs([['','命盘'],['arts','八艺与教习']],filter,k=>{filter=k;body.scrollTop=0;rerender()}))
  if(filter==='arts'){craftSheet(body,{visit:travel,show:asItem});return}
  body.append(h('div','chips',copyCode(me.id),S.playing&&!S.demo?btn('chip mini','编辑道籍',()=>emit('roles',{tab:'person'})):null,
    btn('chip mini','切换角色',()=>emit('roles')),btn('chip mini','伤势与状态',()=>emit('play',{tab:'health'})),
    S.playing?btn('chip mini','完整资料',()=>emit('play',{tab:'lookup',target:{id:me.id}})):null),exactData(S.d,'道籍与现场快照'))
  const companion=me.guarding
  const gifts=Number(me.starter_stones||0)
  body.append(h('div','heroFace',pic('portrait'),h('div','',h('h3','',me.name),h('p','',me.realm,'　',me.root),small(me.id))),
    btn('portraitLink','观景装扮',()=>emit('wardrobe'),pic('tools5'),h('div','',h('b','','观景装扮'),small('选择自己的形象与关注道友')),icon('forward',17)),
    btn('portraitLink','人物绘卷',()=>emit('gallery',hasPeer()?'pair':'cat'),pic(look()),h('div','',h('b','','人物绘卷'),small(hasPeer()?me.name+'　·　'+identity(COMPANION):me.name)),icon('expand',17)),
    h('div','metrics',badge('战力',me.power),badge('肉身',me.physique??fx.physique),badge('神识',me.soul_power??fx.soul_power),badge('精力',me.stamina!=null&&me.max_stamina>0?me.stamina+'/'+me.max_stamina:me.stamina),badge('煞气',me.sha),badge('寿元',me.life)))
  prepCard(body)
  recovery(body)
  body.append(section('吐纳与道体',
      row('境界修为',me.qi),row('吐纳速率',me.rate_h!=null?sign(me.rate_h)+' / 时':null),
      row('修行',me.bn?'已至瓶颈':me.cult?'闭关吐纳':'未在闭关'),
      row('敛息',me.veiled?'第 '+(fx.veil_tier||me.veiled)+' 阶':'未显'),
      ...(fx.buff_min_left?[row(fx.buff_source||'丹药增益',sign(fx.buff_qi_pct)+'% · 余 '+fx.buff_min_left+' 分')]:[]),
      ...(fx.injured_min_left?[row('受伤',fx.injured_min_left+' 分')]:[]),
      ...(fx.sha_purge_h?[row('闭关化煞',fx.sha_purge_h+' / 时')]:[]),
      row('五行周天',fx.resonance?.join(' · ')||'暂无生效周天')),
    section('随身与手艺',
      row('流通灵石',me.stones==null?null:Math.max(0,Number(me.stones)-gifts)),row('赠灵石',gifts),
      row('丹道 / 锻造',self.craft_xp?self.craft_xp.alchemy+' / '+self.craft_xp.forging:null),
      row('穿戴',equipped().map(i=>i.name).join('、')||'无'),
      row('所属',me.orgs?.map(o=>o.name+' · '+o.title).join('、')||'无')),
    section('此刻所在',row('地域',S.d.zone.name),row('灵气',S.d.zone.qi_feel),
      row('护持',shelter()?'避险堂结界':S.d.zone.protected?'天道护持':'未受庇护'),
      row('身处',places(S.zone).find(x=>x.id===S.d.zone.inside)?.name||S.d.zone.inside||'室外')))
  if(companion){
    const together=(here().people||[]).find(p=>p.id===companion)
    body.append(section('守护道友',
      btn('guardian','查看守护道友',()=>asItem(together||{id:companion,name:identity(companion),kind:'ai'}),
        companion===COMPANION?pic(look(true)):null,h('div','',h('h3','',identity(companion)),
        note(bond()?'小周天已成':together?'同域 · 正在守护':'正在守护 · 此刻未见同区身影')))))
  }
  if(self.owned_places?.length)body.append(section('名下产业',self.owned_places.map(p=>listAction(p.name,where(p.zone_id)+(p.paused?' · 停摆':''),()=>asItem(p),material(p)))))
}
const actionLink=(name,command,desc='查看与操作')=>btn('inPlace',name,()=>emit('play',command),
  h('span','',name),h('small','',desc+'  ›'))
const playWith=(target,label)=>actionLink(label||'与其交互',{target},S.playing?'可用行动':'查看详情')
const objectPic=(item,backup,cls='')=>['ground','resource','pool','array'].includes(item.typeKey)||item.item_key||item.id?.startsWith('it_')?
  itemPic(item,cls,peek(item.id)):Object.hasOwn(themes,item.kind)?pic(interior(item,item.zone_id||active(),places(item.zone_id||active())),cls):pic(backup,cls)
import {gradeName} from './settlement.js'
function quality(it){return gradeName(it?.quality)||it?.quality||'品阶未显'}
function truth(it){
  const a=it?.authenticity
  if(a===true||a==='genuine'||a==='authentic')return '真品'
  if(a===false||a==='counterfeit'||a==='fake')return '赝品'
  if(!a||a==='unknown')return it?.inspected?'真伪未显':'未鉴'
  return plain(a)
}
function grade(item){
  const q=quality(peek(item.id))
  return /极|仙|天|神|传说|史诗|完美/.test(q)?'fine':/上|珍/.test(q)?'rare':/良/.test(q)?'good':''
}
function radar(props){
  const labels=[['qi','灵气'],['vitality','生机'],['calm','静心'],['heat','燥热'],['sharp','锋芒']]
  const v=labels.map(([k])=>props?.[k]!=null&&Number.isFinite(Number(props[k]))?Number(props[k]):null)
  const max=Math.max(1,...v.map(i=>Math.abs(i||0)))
  const signed=v.some(i=>i<0)
  return calcCanvas(330,228,(c,w,h)=>{
    const x=w/2,y=h/2+4,r=74
    const xy=(i,amt)=>[x+Math.sin(i*Math.PI*.4)*r*amt,y-Math.cos(i*Math.PI*.4)*r*amt]
    gleam(c,x,y,r*1.4,r*1.4,'#359a9b',.18)
    for(let n=1;n<=4;n++){
      c.beginPath()
      for(let i=0;i<5;i++)c.lineTo(...xy(i,n/4))
      c.closePath();c.strokeStyle=signed&&n===2?'#ffac7488':'#9cb7ba57';c.stroke()
    }
    for(let i=0;i<5;i++){
      c.beginPath();c.moveTo(x,y);c.lineTo(...xy(i,1));c.stroke()
      c.textAlign='center';c.fillStyle=elementColors[i];c.font='16px "STKaiti",serif'
      c.fillText(labels[i][1]+' '+(v[i]??'—'),...xy(i,1.31))
    }
    if(v.every(q=>q!==null)){
      c.beginPath()
      v.forEach((n,i)=>c.lineTo(...xy(i,signed?.5+.5*n/max:n/max)))
      c.closePath();c.fillStyle='#62ebbf45';c.fill();c.strokeStyle='#91ffe3';c.lineWidth=1.7;c.stroke()
    }else{
      c.font='14px "Microsoft YaHei",sans-serif';c.fillStyle='#96b7bc';c.fillText('未公开',x,y+4)
    }
  },'radar')
}
function appraisal(item){
  const it=peek(item.id)
  const meta=it?.meta||{},props=meta.props||it?.props||item.props
  const label=truth(it||item),verified=label!=='未鉴'
  const element=Object.hasOwn(elementNames,it?.element)?elementNames[it.element]:({thunder:'雷',ice:'冰',wind:'风',lightning:'雷'})[it?.element]||null
  const out=h('div','appraisal',
    h('div','relicHeader '+grade(item),h('div','pedestal',itemPic(item,'',it)),h('div','',
      h('div','chips',item.eq?tag('穿戴中','jade'):null,item.bound?tag('绑定','blue'):null,tag(quality(it||item)),verified?tag(label,label==='赝品'?'red':'blue'):tag('未鉴'),element?tag(element+'行'):null),
      h('h3','',item.name||item.display_name),small(item.id+' · 持有 '+(item.qty??'—')))),
    h('div','metrics compact',badge('灵值',meta.val??it?.val??item.val),badge('战力',(meta.power??it?.power??item.power)!=null?sign(meta.power??it?.power??item.power):null),badge('真伪',verified?label:'未鉴')),
    section('五维物性',radar(props),
      small(props?'依本件已知物性绝对值的最大值定标。负值以中圈为零。':
        it?'天道仅显外观。五维与真伪留白，不发动神识。':'正被动查阅物性，未公开的数值留空。')))
  const extra=['synergy','synergies','conflict','conflicts','tags','effects'].map(k=>meta[k]??it?.[k]).filter(Boolean)
  if(extra.length)out.append(section('协同与冲突',extra.map(v=>note(describe(v)))))
  else out.append(small('尚无公开的协同或相冲记录。'))
  out.insertBefore(playWith(item,'使用、交付与处置'),out.children[1])
  const quick=(label,path,body)=>btn('chip mini',label,()=>emit('play',{path,body}))
  const key={item_id:item.id}
  const strip=h('div','item-command-strip',copyCode(item.id))
  if(S.playing)strip.append(quick(item.eq?'卸下':'使用','use',{...key,mode:'auto'}))
  if(S.playing&&!item.eq)strip.append(quick('装备','use',{...key,mode:'equip'}))
  if(S.playing)strip.append(quick('探查鉴识','look',{target:item.id}),quick('交付','give',key),
    quick('挂卖','contract',{...key,template:'sell',action:'offer'}))
  out.insertBefore(strip,out.children[2])
  out.append(exactData(it||item,'物品原始读数'))
  craftsmanship(out,it,radar)
  const inscription=ugc(it?.note_ugc||it?.note||item.note_ugc||item.note)
  if(inscription)out.append(section('题记',rule(inscription)))
  const other=Object.entries(meta).filter(([k,v])=>!['val','power','props','synergy','synergies','conflict','conflicts','tags','effects'].includes(k)&&v!=null)
  if(other.length)out.append(section('器物铭记',other.map(([k,v])=>row(labelOf(k),describe(v)))))
  return out
}
let bagOrder='default'
function inventory(){
  const bag=S.d.bag||[]
  const list=h('div','inventory'),preview=h('div','')
  const counts=h('div','chips',tag('共 '+bag.length+' 件'),tag('穿戴 '+equipped().length+' 件','jade'))
  const sortBy=select([['default','原顺序'],['amount','数量优先'],['name','按品名'],['value','灵值优先'],['power','战力优先']],bagOrder,k=>{bagOrder=k;draw()},'行囊排序')
  body.append(h('div','bagTools',counts,sortBy))
  if(S.me.stones!=null)body.append(h('div','chips',tag('灵石 '+S.me.stones),tag('赠石 '+(S.me.starter_stones??0)),tag('流通 '+Math.max(0,S.me.stones-(S.me.starter_stones||0)),'jade')))
  function draw(){
    const arr=bag.filter(p=>{
      const it=peek(p.id),origin=truth(it)
      if(!matches(p.name,p.key,p.id,quality(it),it?.quality,origin))return false
      if(!filter)return true
      if(filter==='eq')return !!p.eq
      if(filter==='bound')return !!p.bound
      if(filter==='unknown')return !!it&&!it.inspected&&it.authenticity==null
      if(filter==='real'||filter==='fake')return origin===(filter==='real'?'真品':'赝品')
      if(filter==='other')return !['material','pill','mystery','pet'].includes(p.kind)
      return filter===p.kind
    })
    if(bagOrder!=='default'){
      const val=p=>{
        const row=peek(p.id)||p,k=bagOrder==='amount'?'qty':bagOrder==='value'?'val':'power'
        return Number(row.meta?.[k]??row[k]??p[k]??-Infinity)
      }
      arr.sort((a,b)=>bagOrder==='name'?plain(a.name).localeCompare(plain(b.name),'zh-CN'):val(b)-val(a))
    }
    const current=arr.find(x=>x.id===selectedItem)||arr.find(p=>p.eq)||arr[0]
    selectedItem=current?.id||''
    const buttons=arr.map(p=>{
      const n=btn('slot '+grade(p)+(p.id===selectedItem?' picked':''),p.name,()=>{
        selectedItem=p.id;draw();preview.scrollIntoView({block:'nearest',behavior:'smooth'})
      },itemPic(p,'',peek(p.id)),p.eq?h('span','worn','佩'):null,h('span','qty','×'+p.qty),h('small','',limit(p.name,7)))
      n.setAttribute('aria-pressed',String(p.id===selectedItem))
      return n
    })
    list.replaceChildren(...buttons)
    preview.replaceChildren(current?appraisal(current):empty(bag.length?'没有相符的藏品':'行囊空空'))
    if(current&&!peek(current.id))inspect(current.id).then(v=>{
      if(!v&&S.panel==='bag'&&current.id===selectedItem&&preview.isConnected)preview.append(empty('此件详情暂不可读'))
    })
  }
  toolbar(body,'检索品名、品阶、真伪或编号',[['','全部'],['eq','已穿戴'],['bound','已绑定'],['tool','器具'],['pet','灵宠'],['mystery','奇物'],['material','灵材'],['pill','丹药'],['other','其他'],['real','已知真品'],['fake','已知赝品'],['unknown','未鉴定']],draw)
  body.append(list,preview)
  draw()
  enqueue(bag.filter(p=>p.id!==selectedItem).map(p=>p.id),'bag',150000)
}
function wheel(chosen){
  const node=h('div','wheel')
  const learnt=new Set((S.self.manuals||[]).filter(v=>v.equipped).map(m=>m.element||S.world.manuals?.find(x=>x.id===m.id)?.element))
  const coord=(i,r=116)=>[180+Math.sin(i*Math.PI*.4)*r,165-Math.cos(i*Math.PI*.4)*r]
  const canvas=calcCanvas(360,334,(c,w,h)=>{
    gleam(c,180,165,172,166,'#267878',.38)
    orbit(c,180,165,134,0,'#d9bc79',1,.64)
    const arrows=(step,col)=>{
      for(let i=0;i<5;i++){
        const [ax,ay]=coord(i),[bx,by]=coord((i+step)%5)
        const theta=Math.atan2(by-ay,bx-ax),len=Math.hypot(bx-ax,by-ay)-27
        c.save();c.translate(ax,ay);c.rotate(theta);c.globalAlpha=i===chosen?1:.52
        c.strokeStyle=c.fillStyle=col;c.lineWidth=i===chosen?2.6:1.15
        c.beginPath();c.moveTo(26,0);c.lineTo(len,0);c.stroke()
        c.beginPath();c.moveTo(len,0);c.lineTo(len-8,4);c.lineTo(len-8,-4);c.fill()
        c.restore()
      }
    }
    arrows(1,'#8fe7ce');arrows(2,'#fd967e')
  })
  node.append(canvas,pic('tools2','wheelCenter'))
  elEntries.forEach(([key,name],i)=>{
    const [x,y]=coord(i)
    const b=btn('element'+(i===chosen?' active':'')+(learnt.has(key)?' learned':''),name,()=>{element=key;rerender()})
    b.style.left=x/360*100+'%';b.style.top=y/334*100+'%';b.style.setProperty('--tone',elementColors[i]);node.append(b)
  })
  return node
}
let bookSearch=''
function practice(){
  const manuals=S.self.manuals||[],all=S.world.manuals||[]
  const main=manuals.find(m=>m.equipped)
  const key=main?.element||all.find(x=>x.id===main?.id)?.element||'wood'
  const label=i=>elEntries[(i+5)%5][1],chart=h('div','')
  function cycle(choice){
    const n=elEntries.findIndex(([k])=>k===choice)
    chart.replaceChildren(wheel(n),n<0?small('五行盘只标出五系相生相克。其余卷册可在书架查阅。'):
      h('div','chips centered',tag(label(n)+' 生 '+label(n+1),'jade'),tag(label(n)+' 克 '+label(n+2),'red'),tag(label(n-1)+' 生 '+label(n)),tag(label(n-2)+' 克 '+label(n))))
  }
  cycle(!element||element==='all'||element==='known'?key:element)
  body.append(h('div','chips',(S.fx.resonance||[]).map(v=>tag(v,'jade'))),chart,
    library(manuals,all,element,id=>{element=id;cycle(id==='all'||id==='known'?key:id)},bookSearch,s=>{bookSearch=s}))
}

function membership(org){
  const set=new Set((peek(org.id)?.members||[]).map(m=>m.actor_id).filter(Boolean))
  if(org.leader_id)set.add(org.leader_id)
  if(S.me.orgs?.some(o=>o.id===org.id))set.add(S.me.id)
  return set
}
function society(){
  const list=S.world.orgs||[]
  if(!list.length){body.append(empty('尚无公开宗门。'));return}
  const current=list.find(x=>x.id===selectedOrg)||list.find(o=>S.me.orgs?.some(m=>m.id===o.id))||list[0]
  selectedOrg=current.id
  const d=peek(current.id),members=membership(current)
  const holdings=(S.world.places||[]).filter(x=>x.owner_id===current.id)
  const graph=h('div','constellation')
  const n=list.length
  const points=list.map((org,i)=>{
    const a=i*2*Math.PI/n-Math.PI/2
    return {x:206+140*Math.cos(a),y:193+143*Math.sin(a),org,ids:membership(org)}
  })
  const links=[]
  const canvas=calcCanvas(412,386,c=>{
    gleam(c,206,193,187,185,'#255c77',.35)
    orbit(c,206,193,120,0,'#d5b273',1,.38)
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const a=points[i],b=points[j]
      const shared=[...a.ids].filter(id=>b.ids.has(id))
      if(!shared.length)continue
      const same=!!a.org.leader_id&&a.org.leader_id===b.org.leader_id
      const lit=[a.org,b.org].includes(current)
      if(lit)links.push({org:a.org===current?b.org:a.org,same,shared})
      c.strokeStyle=same?'#fcce7b':'#66d4ce';c.globalAlpha=lit?.91:.28;c.lineWidth=lit?1.95:1.12
      c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(206,193,b.x,b.y);c.stroke()
    }
    c.globalAlpha=1
  })
  graph.append(canvas)
  const chooseOrg=id=>{selectedOrg=id;rerender();if(!peek(id))inspect(id)}
  for(const {x,y,org} of points){
    const node=btn('starOrg'+(org===current?' active':''),org.name,()=>chooseOrg(org.id),
      h('i'),h('span','',limit(org.name,7)))
    node.style.left=(x/412*100)+'%';node.style.top=(y/386*100)+'%'
    graph.append(node)
  }
  const viewed=list.filter(x=>peek(x.id)).length
  body.append(graph,small('金线同领衔，青线同门人。已查阅 '+viewed+' / '+n+' 份可见名册。'),
    select(list.map(o=>[o.id,o.name]),current.id,chooseOrg,'选择宗门'),
    section(current.name,
      h('div','metrics compact',badge('成员',current.members??d?.member_count),badge('公库',current.treasury),badge('产业',holdings.length)),
      row('领衔人',identity(current.leader_id)),
      ...links.map(l=>row(l.org.name,(l.same?'同一领衔 · ':'')+'共同成员 '+l.shared.length+' 位')),
      !links.length?small('当前已知名册未见交集。'):null,
      ugc(d?.charter_ugc)?rule(ugc(d.charter_ugc)):null))
  if(holdings.length)body.append(section('宗门产业',holdings.map(p=>listAction(p.name,where(p.zone_id)+' · '+(p.kind_name||p.kind),()=>asItem(p),material(p)))))
  if(d?.members?.length)body.append(section('门人',d.members.map(x=>row(x.name,x.title||'成员'))))
  enqueue([current.id,...list.map(v=>v.id)],'orgs',130000)
}
function describe(value,depth=0){
  if(value==null)return '未公开'
  if(typeof value==='boolean')return value?'是':'否'
  if(typeof value!=='object')return plain(value)
  if(depth>5)return '…'
  if(value.text||value.fenced)return ugc(value)
  if(Array.isArray(value))return value.map(v=>describe(v,depth+1)).join('、')
  return Object.entries(value).map(([k,v])=>labelOf(k)+' '+describe(v,depth+1)).join(' · ')
}
const labels={price:'定价',min_step:'加价幅度',display_name:'物品',qty:'数量',item_key:'物品类别',reward:'赏金',amount:'数额',
  requirement:'条件',description:'说明',delivery_zone:'交付地',fee_bps:'费率',duration:'持续时间',penalty:'违约金',manual_id:'功法',
  note_ugc:'补充约定',title:'标题',terms:'约定',target_id:'目标',realm:'境界',type:'类别',note:'备注',power:'战力',value:'灵值',val:'灵值',
  qi_pct:'吐纳',bonus:'加成',sha_purge_h:'每时化煞',veil_tier:'敛息阶位',soul_guard:'护魂',charges:'充能数',source:'来源',tags:'特性',
  beast_id:'妖兽编号',crafter_id:'制作者编号',equipped:'穿戴中',element:'五行',durability:'耐久',fire:'火候',inputs:'用料',formula:'丹方',name:'名称',tier:'阶位',stones:'灵石',target:'目标',text:'原文',kind:'类型'}
function labelOf(k){return Object.hasOwn(labels,k)?labels[k]:k}
const contractType={deliver:'运送',vow:'立誓',sell:'出售',buy:'求购',reward:'悬赏',bounty:'悬赏',auction:'竞拍',oath:'誓约',escrow:'托管',loan:'借贷',exchange:'交换'}
const type=k=>Object.hasOwn(contractType,k)?contractType[k]:k
function remaining(t){
  const delta=parseTime(t)-Date.now()
  if(!Number.isFinite(delta))return ['时间未显','']
  if(delta<=0)return ['已到期','red']
  const min=Math.ceil(delta/60000)
  return [min<60?'余 '+min+' 分':min<1440?'余 '+Math.floor(min/60)+' 时 '+min%60+' 分':'余 '+Math.floor(min/1440)+' 天 '+Math.floor(min%1440/60)+' 时',min<60?'red':'jade']
}
function bazaar(){
  const sectionKey=['shops','receipts'].includes(filter)?filter:''
  body.append(makeTabs([['','在列契约'],['receipts','我的动态'],['shops','各地商号']],sectionKey,k=>{
    if(k===sectionKey)return
    filter=k;query='';group='';body.scrollTop=0;rerender()
    if(!k)contracts()
  }))
  if(sectionKey==='shops'){shopDirectory(body,asItem,query,group,(v,k)=>{query=v;group=k});return}
  if(sectionKey==='receipts'){contractHistory(body);return}
  const venues=marketControls(body)
  const entries=S.contracts||(S.marketKey?[]:S.world.contracts||[])
  const venue=x=>venues.get(x.place_id)?.name||x.place_id
  const list=h('div','records')
  const options=[...new Set(entries.map(r=>r.template))].map(v=>[v,type(v)])
  function draw(){
    const arr=entries.filter(x=>matches(contractTitle(x),identity(x.creator_id),describe(x.terms),x.id,where(x.zone_id),venue(x))&&
      (!filter||(filter==='due'?remaining(x.expires_at)[1]==='red':x.template===filter)))
      .sort((a,b)=>parseTime(a.expires_at)-parseTime(b.expires_at))
    list.replaceChildren(...arr.map(x=>{
      const terms=x.terms||{}
      const card=h('article','record',h('div','titleRow',tag(type(x.template)),tag(...remaining(x.expires_at))),
        h('div','contractItem',terms.item_key||terms.item_id||terms.display_name?itemPic(terms):null,h('h3','',contractTitle(x))),
        small(identity(x.creator_id)+' · '+(x.zone_id?where(x.zone_id):'全界')),
        h('div','contractTerms',...Object.entries(terms).filter(([k])=>k!=='item_key'||!terms.display_name).map(([k,v])=>row(labelOf(k),describe(v)))),
        x.place_id?row('挂牌场所',venue(x)):null,
        x.escrow_stones?row('托管灵石',x.escrow_stones):null,
        x.highest_bid?row('当前最高出价',describe(x.highest_bid)):null,
        x.delivery_zone?row('交付地',where(x.delivery_zone)):null,
        h('small','subtle','截至 '+(x.expires_at||'未显')+' · '+x.id))
      card.append(playWith(x,'查看契约与履约'))
      return card
    }))
    if(!arr.length&&(S.contracts||S.marketState==='ready'))list.append(empty('未见相符的在列契约'))
  }
  toolbar(body,'找物品、契约或道友',[['','各类契约'],['due','一小时内'],...options],draw)
  body.append(small(marketCaption(entries.length)))
  if(S.marketState==='error')body.append(btn('chip mini','重试',()=>contracts()))
  body.append(list)
  draw()
}
function archive(){
  const steles=(S.world.places||[]).filter(p=>p.kind==='stele')
  const list=h('div','chapters'),reading=h('div','parchment'),progress=h('div','titleRow')
  const chapter=p=>ugc(peek(p.id)?.note_ugc)
  const order=[...new Set(steles.map(p=>p.zone_id))]
  function choose(p){
    selectedBook=p.id
    if(!peek(p.id))inspect(p.id)
    draw()
    reading.scrollIntoView({block:'nearest',behavior:'smooth'})
  }
  function draw(){
    const have=steles.filter(p=>peek(p.id))
    const group=steles.filter(p=>(!filter||filter===p.zone_id)&&matches(p.name,chapter(p),where(p.zone_id),p.id,identity(p.owner_id)))
    const p=group.find(x=>x.id===selectedBook)||group[0]
    progress.replaceChildren(small('已阅 '+have.length+' / '+steles.length+' 座 · 逐碑收录'),tag('公开碑文','jade'))
    list.replaceChildren(...group.map((p,i)=>btn('chapter'+(selectedBook===p.id?' active':''),p.name,()=>choose(p),
      h('small','',String(i+1).padStart(2,'0')),h('span','',p.name),small(where(p.zone_id)),peek(p.id)?icon('check',14):null)))
    if(!p){
      reading.replaceChildren(empty(steles.length?'未见匹配，未读碑文仍在收录。':'尚无公开石碑'))
      return
    }
    const d=peek(p.id)
    const key=interior(p,p.zone_id,steles)
    reading.replaceChildren(h('div','titleRow',small(where(p.zone_id)),small(identity(p.owner_id))),
      btn('stele-open','走近碑亭',()=>emit('placeArt',{item:p,key}),pic(key),h('span','','走近碑亭')),
      h('h3','',p.name),h('p','inscription',chapter(p)||(d?'碑身未见公开铭文。':'正从碑林取回原文…')),
      btn('text-action','查看碑址',()=>asItem(p),icon('pin',15),'查看碑址'))
  }
  toolbar(body,'搜碑名、铭文、公式、阵法或道号',[['','天下碑林'],...order.map(k=>[k,where(k)])],draw)
  body.append(progress,bar(100*steles.filter(p=>peek(p.id)).length/Math.max(steles.length,1)),list,reading,
    btn('chip','补读未取回的碑',()=>enqueue(steles.filter(p=>!peek(p.id)).map(p=>p.id),'book',0)))
  draw()
  enqueue(steles.map(p=>p.id),'book',300000)
}
import {exchange,ledgerRow,isLedger} from './tracePanel.js'
import {involves} from './eventLedger.js'
import {reviewTools,reviewButton} from './review.js'
import {reelButton,photoTools} from './reel.js'
// The stream, a later detailed receipt and a chronicle query can all arrive
// while someone is reading a line or holding the keyboard on its replay.
let refreshHistory
function history(){
  const list=h('div','timeline'),tape=reviewTools(),cache=new WeakMap()
  const jump=btn('journal-new','回到最新记录',()=>{body.scrollTop=0;seen()})
  jump.hidden=true
  root.querySelector('.panelTop').insertBefore(jump,root.querySelector('.panelTop .close'))
  let pending=0,shown=[]
  function seen(){pending=0;jump.hidden=true}
  body.addEventListener('scroll',()=>{if(body?.scrollTop<=4)seen()},{passive:true})

  const more=h('div','journal-desk',photoTools(),chronicle(),
    small('按可见记录回演。缺少地点时借用当前布景。'))
  more.id='journal-desk';more.hidden=true
  const tools=btn('journal-tools',S.playing?'留影与日报':'留影与说明',()=>{
    more.hidden=!more.hidden
    tools.setAttribute('aria-expanded',String(!more.hidden))
  },S.playing?'留影与日报':'留影与说明',icon('forward',14))
  tools.setAttribute('aria-controls',more.id)
  tools.setAttribute('aria-expanded','false')
  const links=h('div','journal-links')
  if(!S.guest)links.append(btn('clash-link','查看逐轮战报 · W',()=>emit('battleBook'),icon('sword',16),'我的战报',h('kbd','','W')),
    btn('inPlace','行动回执与战报',()=>emit('play',{tab:'report'}),'行动回执',icon('forward',14)))
  links.append(tools)
  body.append(links,more)
  function one(e){
    if(cache.has(e))return cache.get(e)
    const k=eventKind(e)
    const node=isLedger(e)?ledgerRow(e):h('div','scene-take',btn('episode','回放 #'+e.id,()=>play(e,true),
      h('time','',stamp(e.at)),
      h('div','',h('div','chips',tag(journalTitle(e)||kinds[k],k==='battle'?'red':'jade'),small(e.zone_id?where(e.zone_id):'全界')),
        h('p','',e.summary||e.kind),exchange(e),small(sourceName(e))),icon('play',17)),h('div','episode-actions',reviewButton(e),reelButton(e)))
    cache.set(e,node)
    return node
  }
  const key=e=>e.id??e
  function render(fresh=false,daily=false){
    const entries=S.events.filter(e=>(!filter||(filter==='delta'?isLedger(e):filter==='me'?involves(e,S.me.id):eventKind(e)===filter))&&matches(e.summary,where(e.zone_id),e.id,identity(e.actor_id)))
    // An incoming timestamp can be older than the line on screen. Pin the
    // first surviving visible row by its own identity, never by a list index.
    const top=body.getBoundingClientRect().top
    const pin=fresh&&body.scrollTop>4&&list.getBoundingClientRect().top<top+40
    const rows=new Map(entries.map(e=>[key(e),one(e)]))
    const anchor=pin&&shown.find(e=>rows.has(key(e))&&cache.get(e).getBoundingClientRect().bottom>top)
    const y=anchor&&cache.get(anchor).getBoundingClientRect().top
    if(daily)more.querySelector('.watch-guide')?.replaceWith(chronicle())
    tape.update(entries.filter(e=>!isLedger(e)))
    const next=entries.map(one)
    if(!next.length)next.push(empty('此类高光还未出现'))
    const keep=new Set(next)
    for(const child of Array.from(list.children))if(!keep.has(child))child.remove()
    let at=list.firstElementChild
    for(const node of next){
      if(node===at)at=at.nextElementSibling
      else list.insertBefore(node,at)
    }
    if(anchor){
      body.scrollTop+=rows.get(key(anchor)).getBoundingClientRect().top-y
      const old=new Set(shown.map(key))
      const n=entries.findIndex(e=>old.has(key(e)))
      if(n>0){
        pending+=n
        jump.textContent='↑ '+pending+' 条新记录'
        jump.hidden=false
      }
    }else seen()
    shown=entries
  }
  toolbar(body,'检索事件、地点、道友或编号',[['','江湖诸事'],['me','只看与我相关'],['delta','物资与参悟变化'],...Object.entries(kinds)],()=>render())
  body.querySelector('.search').placeholder='搜事件、地点、道友'
  body.append(tape.bar,list)
  render()
  let dailyDue=false
  refreshHistory=daily=>{
    dailyDue||=daily
    if(!detailTimer)detailTimer=setTimeout(()=>{
      detailTimer=null;render(true,dailyDue);dailyDue=false
    },125)
  }
}


function surroundings(){
  const arr=[...people().map(p=>({...p,typeKey:'people'})),...objects(),
    ...pools().filter(p=>p.type==='beast').map(p=>({...p,typeKey:'beast'}))]
  const list=h('div','rows')
  const remote=vista()
  const land=local()&&(here().plots||S.d.zone?.controller||S.d.zone?.controllers?.length)
  const types=[...new Set([...(remote?['people']:[]),...(land?['land']:[]),...arr.map(p=>p.typeKey)])]
  function draw(){
    const activeList=arr.filter(p=>(!filter||filter===p.typeKey)&&matches(p.name,p.id,p.realm,p.tags,identity(p.owner_id),identity(p.owner)))
    list.replaceChildren(...activeList.map(p=>{
      const hum=p.typeKey==='people',beast=p.typeKey==='beast'
      const gear=(peek(p.id)?.equipped_visible||[]).map(x=>x.display_name)
      const meta=hum?[p.realm,p.in?places().find(x=>x.id===p.in)?.name:null,gear.join('、')].filter(Boolean).join(' · '):
        [groupNames[p.typeKey],p.stock!=null?'余 '+p.stock+' / '+p.max:null,p.tags?.join(' · '),p.to||p.target_zone_id?'至 '+where(p.to||p.target_zone_id):null].filter(Boolean).join(' · ')
      return listAction(p.name,p.next_unit_sec?[meta,rowTimer(p)]:meta,()=>asItem(p),hum||beast?actorArt(p):objectPic(p,material(p),'thumb'),p.id===COMPANION?tag('关注','blue'):null)
    }))
    if(land&&(!filter||filter==='land')&&matches('地契 营造 地税 空地 控脉 宗门 工料 地皮',where()))list.append(groundSheet(here().plots,S.d.zone))
    if(remote&&(!filter||filter==='people')&&matches('远眺 修士 身影 道友 游历',where())){
      const total=remote.unlisted+remote.unlistedNpcs,drawn=remote.slots+remote.npcSlots
      const label=total?'其中 '+total+' 位仅公开人数，衣着和站位为写意演绎。':remote.players||remote.npcs?'下列名册仅包含公开身份的道友。':'此刻没有修士在此停留。'
      const who=remote.slots?'@vista/':'@roaming/'
      list.prepend(section(where()+' · '+remote.players+' 位修士'+(remote.npcs?' · '+remote.npcs+' 位游历者':''),note(label),
        drawn<total?small('当前画面展示其中 '+drawn+' 道身影'):null,
        drawn?btn('chip','拉近远处身影',()=>focus(who+active()+'/0'),icon('focus',16),'拉近远观'):null))
    }
    if(!list.childElementCount)list.append(empty('未发现相符的风物'))
  }
  toolbar(body,'检索在场道友与地标',[['','所有风物'],...types.map(t=>[t,groupNames[t]||'风物'])],draw)
  body.append(h('div','titleRow',small(where()+' · '+(local()?'眼前所见':'仅列可见公示')),tag(arr.length+(remote?' 项具名':' 项'))),list)
  draw()
  if(local())enqueue(people().map(p=>p.id),'near',160000)
}
function examine(){
  if(!target)return
  const original=target,d=peek(target.id)
  const item=poolView(original,d),shop=item.kind==='shop'||!!item.npc_shop
  const person=!shop&&(item.type==='actor'||item.typeKey==='people'||/^(p_|npc_|roam_)/.test(item.id))
  const beast=item.typeKey==='beast'||item.type==='beast'||item.pool_type==='beast'
  const room=places().find(v=>v.id===(item.in||item.inside_place_id))
  const inZone=people().some(p=>p.id===item.id)
  const kind=shop?'商号':person?'道友':beast?'妖兽':groupNames[item.typeKey]||item.kind_name||'风物'
  const art=shop?'counter':person||beast?actorArt({...item,type:beast?'beast':item.type}):material(item)
  const title=item.name||item.display_name||item.id
  const hero=h('div','inspectHero',person||beast?pic(art):objectPic(item,art),h('div','',h('div','chips',tag(kind),item.id===COMPANION?tag('关注','blue'):null),h('h3','',title),small(item.id)))
  body.append(hero)
  const direct=h('div','item-command-strip',copyCode(item.id))
  if(S.playing&&person&&item.id!==S.me.id)direct.append(btn('chip mini','私信道友',()=>emit('compose',{channel:'dm',to:item.id}),'写私信'))
  if(S.playing&&item.id)direct.append(btn('chip mini','探查鉴识',()=>emit('play',{path:'look',body:{target:item.id}})))
  body.append(direct,exactData(item,'所见详情'))
  if(!S.guest)body.append(playWith(item,shop?'查看货架与交易':person?'赠礼、传音与切磋':beast?'猎妖、驯服与观测':'此处可用行动'))
  if(Object.hasOwn(themes,item.kind)){
    const key=interior(item,item.zone_id||active(),places(item.zone_id||active()))
    body.append(btn('insidePrint','欣赏场所绘卷',()=>emit('placeArt',{item,key}),pic(key),h('small','',themes[item.kind]+' · 欣赏绘卷')))
  }
  const tools=h('div','chips')
  if(item.id===COMPANION)tools.append(btn('chip','赏道友绘卷',()=>emit('gallery','whale'),icon('expand',15),'赏道友绘卷'))
  if((person&&inZone)||(beast&&pools().some(p=>p.id===item.id&&p.stock>0)))tools.append(btn('chip solid','跟随',()=>focus(item.id),icon('focus',16),'镜头跟随'))
  if(item.zone_id&&item.zone_id!==active()&&S.world.zones?.[item.zone_id])tools.append(btn('chip','远眺所在',()=>travel(item.zone_id)))
  if(item.to||item.target_zone_id)tools.append(btn('chip solid','远眺彼端',()=>travel(item.to||item.target_zone_id),icon('eye',17),'远眺 '+where(item.to||item.target_zone_id)))
  body.append(tools)
  if(!d)body.append(small(logs.get(target.id)||'正在被动查阅公开详情…'))
  if(shop){
    if(d)shopInfo(body,item,{visit:travel})
  }else if(person){
    body.append(section('道友灵息',row('境界',item.realm),row('所在',room?.name||(item.zone_id?where(item.zone_id):inZone?where():'未公开')),
      row('灵根',item.root),row('煞气',item.sha),row('敛息',item.veiled?'气息隐匿':'未见标记'),
      art==='veil'?row('外显','无相 · 容貌隐匿'):item.gender_label?row('外显',item.gender_label):null,
      item.orgs?.length?row('宗门',item.orgs.map(o=>o.name+' · '+o.title).join('、')):null,
      row('外显穿戴',item.equipped_visible?.map(x=>x.display_name).join('、')||'未见公开穿戴')))
    if(item.id===COMPANION&&bond())body.append(tag('小周天已成','blue'))
  }else{
    const qty=item.available??item.stock??item.stock_level,max=item.max_stock??item.max
    const owner=item.owner_id||String(item.owner||'').replace(/^(org|actor):/,'')
    const block=section('风物志')
    if(item.zone_id)block.append(row('地域',where(item.zone_id)))
    if(item.qty!=null)block.append(row('数量',item.qty))
    if(item.array?.usable_hours!=null)block.append(row('可引阵力',item.array.usable_hours+' 小时'))
    if(owner)block.append(row('归属',identity(owner)))
    if(item.target_zone_id||item.to)block.append(row('通往',where(item.target_zone_id||item.to)))
    if(qty!=null)block.append(row('实时余量',qty+' / '+(max??'—')),max?bar(100*qty/max):small('上限未显'))
    addPoolInfo(block,item)
    const fee=item.venue_fee_bps??item.fee_bps
    if(fee!=null){
      if(item.kind==='portal'||item.typeKey==='portal')block.append(row('过路费',fee+' 灵石'))
      else if(['room','hall','venue'].includes(item.kind||item.typeKey))block.append(row('挂牌费率',tax(fee)))
    }
    if(item.gate_broken)block.append(tag('门已破','red'))
    if(item.entry_policy)block.append(row('门禁',entryName(item.entry_policy)))
    if(item.parent_id)block.append(row('上层',item.parent_id))
    if(item.link_id)block.append(row('室内通路',item.link_id))
    if(item.room_upkeep!=null)block.append(row('并入地契',item.room_upkeep+' 石 / 日'))
    if(item.array_capacity!=null)block.append(row('阵法承载',item.array_capacity))
    if(item.daily_upkeep!=null)block.append(row('日维护',item.daily_upkeep+' 灵石'))
    if(item.paused)block.append(tag('已停摆','red'))
    if(item.aura_sense?.assessment)block.append(row('威压',item.aura_sense.assessment))
    if(item.tags||item.array?.tags)block.append(row('阵法效用',(item.tags||item.array.tags).join(' · ')))
    if(item.array?.array_def)block.append(row('阵防',item.array.array_def))
    if(item.array?.charges!=null)block.append(row('充能',item.array.charges))
    if(item.place_id)block.append(row('依附',places().find(i=>i.id===item.place_id)?.name||item.place_id))
    if(item.note&&item.type==='pool')block.append(note(ugc(item.note)))
    body.append(block)
    const garden=pools().filter(p=>p.place_id===item.id)
    if(garden.length)body.append(section('药圃余量',garden.map(p=>row(p.name,p.stock+' / '+p.max+' 株'))))
    if(item.arrays?.length)body.append(section('阵位',item.arrays.map(a=>listAction(a.name,(a.tags||[]).join(' · '),()=>asItem({...a,typeKey:'array'}),'props7'))))
    if(ugc(item.note_ugc))body.append(section('碑文与铭记',rule(ugc(item.note_ugc))))
    if(!S.guest&&item.kind==='stele')body.append(btn('chip','收阅格物志',()=>{selectedBook=item.id;switchTo('book')}))
  }
}
function guide(){
  body.append(viewerPreferences())
  if(!S.guest)body.append(lookup())
  body.append(worldCensus(),resourcesBlock())
  body.append(section('实景游玩',row('切换身份','A · 观战、本人、离线演练'),row('随身行令','X · 造物、斗法、产业与队伍'),row('查找行动','行令内按 / ，可搜买地、渡气、冲关等用途'),row('逐轮战报','W · 胜负、突围、护体和奖励，可慢看整场'),row('剧场慢看','R · 空格暂停或继续，J 每招停，上下逐招，左右逐帧，按住 Shift 跳半秒'),row('留影','Z 截帧 · Shift + Z 开始或结束录制 · R 可录指定回演'),row('游戏音景','V 开关 · 右上角可单独调节四路音量'),
    note('观战只读。切至本人号，点人物、行囊物品、地标或山河图目的地，按可用选项核对行动。按 R 回看见闻，回放不会重做操作。'),
    btn('inPlace','切换角色',()=>emit('roles')),actionLink('查看行动',{tab:'home'}),actionLink('回看战报',{tab:'report'})))

  body.append(updateSection(),section('器灵同游',note('收起面板，点击左侧「器灵同游」，只填自己的 play_token。可展开获取指引。接入时只核对身份，发送消息和确认动作会真实影响游戏。点「断开」结束同游。')))
  if(S.guest){
    body.append(section('公开山河',note('这里仅展示天道公示的山河、风物和纪事。同区人数来自公开快照，画中的人影为写意演绎。'),
      row('山河星图','M'),row('江湖剧场','R'),row('风物','N'),row('天时 / 落花','T / Y'),row('音景','V'),row('纯净赏景','H')),
      section('如何看自己的角色',note('按 A 可接入自己的角色。只想旁观时，可用启动程序选择本人的游戏文件夹。请不要分享道籍、令牌或邀请码。')))
    return
  }
  body.append(section('观山河',note('拖动画面漫游，滚轮或双指缩放。指向人物与地标可阅简签，点按查看详情，双击人物或长按跟随。远眺只改变本页镜头。'),
    row('山河图 / 眼界','M'),row('第一人称','F'),row('回到本尊','空格'),row('纯净赏景 / 恢复','H · 点按画面恢复'),
    row('人物绘卷','P · 左右键切换'),row('近看神情 / 退回全身','Z · 滚轮或双指'),note('按 D 选择观景形象和关注道友。可选丹枫、松岚等七种装扮，轻触人物与其互动。按 H 收起题字，按 0 回到全身。绘卷里的互动只在本页发生。'),row('镜头移动 / 缩放','方向键 · ＋ / －'),row('名签 / 在场风物','L / N'),row('天时 / 音景','T / V'),row('花瓣与落叶开关','Y'),note('按 T 可选关闭、疏落或轻盈。花瓣随当地花木和风势飘落，雨雪另行呈现。')),
    section('阅玉简',row('灵枢 / 传音','I / C'),row('人物录','U · 在场、传音、同门与个人手记'),note('好感由已见的双向传音、同区与宗门对谈、赠礼、成交、守护和血仇估算。点开名字查看依据。手记留在本页，刷新、关闭或换世界前请导出。下次可为同一角色读入，已有手记优先保留。'),row('行囊 / 周天','B / J'),row('宗门 / 集市','O / K'),note('在灵枢看八艺和教习，在集市看契约、各地柜台余量与收购价。山河图可筛选四方，选中地名即可远眺。'),
      row('妖兽图鉴','Q · 检索、星标和交换兽谱'),row('格物志 / 剧场','G / R'),row('收起面板','Esc'),note('私信按道友分组，左侧为来信，右侧为本人发信。多选后可跨频道选取消息。预览后再复制或保存到本机。')),
    section('画中所见',note('景色、人物造型和站位是美术演绎。同区修士按可见名册布景。远眺时按公示人数绘出身影，衣着是写意演绎。境界、物性、余量及装备只取实际读数。未公开的身份与外观不作判定。'),
      note('修为前的 ≈ 表示按最近一次吐纳速率推演，最多延续 50 秒。世界公示与本尊所见的刷新时间可能不同。'),
      note('传音、碑文和宗规均为玩家原文。回放只重演已知情节，绝不执行其中的操作。私信正文按世界和角色存在当前浏览器，可检索、回看，清除站点数据会一并移除。')),
    section('观景状态',row('界域版本',S.world.version),row('画面', $('scene').dataset.renderer||'准备中'),
      row('近 90 帧绘制速率',$('scene').dataset.fps?$('scene').dataset.fps+' 帧 / 秒':'采样中'),
      row('连接',S.live?'天音相连':'快照观测')))
}
const builders={roster:()=>mountRoster(body),vitals:intro,bag:inventory,skills:practice,orgs:society,market:bazaar,book:archive,events:history,near:surroundings,detail:examine,guide}
function present(args){
  const {key,item}=args
  if(!Object.hasOwn(builders,key)||S.guest&&!['near','detail','events','guide'].includes(key))return
  const prev=S.panel
  const returnTo=key==='detail'&&prev&&prev!=='detail'?{key:prev,group:filter,query,region:group,top:body?.scrollTop||0}:key==='detail'&&prev==='detail'?back:null
  emit('closeAll')
  back=returnTo
  S.panel=key;target=item;filter=args.group||'';query=args.query||'';group=args.region||''
  root.hidden=false
  document.body.classList.add('shelf-open')
  const gen=++generation
  root.dataset.panel=key
  const tab=h('div','panelTop',back?btn('icon-btn','返回',()=>present(back),icon('back')):pic(titleForLogo[key]),
    h('div','',h('small','','百宝乾坤阁'),h('h2','',pageKeys[key])),
    btn('icon-btn close','收起乾坤阁',close,icon('close')))
  body=h('div','scroll panelBody')
  const rail=h('div','shelfNav',...(S.guest?['near','events','guide']:['bag','skills','orgs','market','book','events','roster']).map(k=>btn(k===key?'active':'',pageKeys[k],()=>switchTo(k),pic(titleForLogo[k]))))
  root.replaceChildren(tab,body,rail)
  builders[key]()
  const dest={vitals:['battle','斗法与护卫'],bag:['make','造物与加工'],skills:['train','修炼与研习'],orgs:['estate','地册与营建'],market:['market','买卖与契约'],events:['report','行动回执与战报'],roster:['team','队伍指挥'],near:['take','采集与拾取'],book:['plan','行程与修炼推演']}[key]
  if(dest&&!S.guest&&key!=='events'){
    const shortcut=actionLink(dest[1],{tab:dest[0]},S.playing?'打开行令':'查看')
    shortcut.dataset.shortcut=''
    body.prepend(shortcut)
  }
  if(args.top)body.scrollTop=args.top
  if(key==='detail'&&item?.id){
    inspect(item.id,23000).then(d=>{
      if(gen!==generation||S.panel!=='detail')return
      if(!d)logs.set(item.id,S.guest?'公开观景仅展示天道公示的资料。':'仅展示眼前所见，暂未取得更多公开资料。')
      rerender()
    })
  }
  if(key==='near'||key==='detail'&&followsPool(item))drawTimer=setInterval(()=>tickPools(body),1000)
  if(key==='market'){
    if(!['shops','receipts'].includes(filter))contracts()
    drawTimer=setInterval(()=>{if(!document.hidden)rerender()},30000)
  }
}
function hide(){
  generation++;clearTimeout(detailTimer);clearInterval(drawTimer)
  detailTimer=null;refreshHistory=null;root.hidden=true;S.panel='';body=null;root.replaceChildren()
  document.body.classList.remove('shelf-open')
}
function update(){
  clearTimeout(detailTimer)
  detailTimer=setTimeout(()=>{
    if(!body||!S.panel)return
    const saved=body.querySelector('.chapters')?.scrollTop||0
    // Preserve reading position when the next stele arrives.
    if(S.panel==='book'&&!selectedBook&&body.querySelector('.chapter'))selectedBook=(S.world.places||[]).find(p=>p.kind==='stele')?.id
    rerender()
    const chapters=body.querySelector('.chapters')
    if(chapters)chapters.scrollTop=saved
  },180)
}
on('panel',present)
on('closeAll',hide)
on('reset',()=>{hide();selectedItem=selectedOrg=selectedBook=bookSearch=element=query=filter=group='';back=target=null;bagOrder='default';logs.clear()})
on('detail',id=>{
  if(S.panel==='book'&&id.startsWith('pl_')||S.panel==='orgs'&&id.startsWith('org_')||
    S.panel==='bag'&&id.startsWith('it_')||S.panel==='near'||S.panel==='detail'&&target?.id===id)update()
})
on('me',()=>{if(['bag','skills','vitals','near'].includes(S.panel)||S.panel==='detail'&&followsPool(target))update()})
on('history',change=>{
  if(S.panel==='events')refreshHistory?.(change?.daily)
  else if(S.panel==='market'&&filter==='receipts')update()
})
on('world',()=>{if(['near','orgs','book'].includes(S.panel))update()})
on('contracts',()=>{if(S.panel==='market')update()})
