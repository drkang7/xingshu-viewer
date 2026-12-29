import {missedHit,moveName} from './battleReport.js'
import {replayFrame,roundResult,deskRewards} from './playOutcome.js'
import {itemCatalog} from './itemArtCatalog.js'
import {h,icon,emit} from './core.js'
import {battleName,latestReceipt,openingStrikes,list,fmt,text,display,tr,getZone,roundKey,person} from './playRules.js'
import {lines,pct,remaining,byId,preflight,initial,shortError,outcome} from './playModel.js'
import {
  ib,action,primary,quiet,line,stack,caption,stat,stats,badge,copy,hint,info,detail,pickRow,pages,
  art,fold,wrap,modes,chosen,tally,mini,combatFacts
} from './playUI.js'
import {pickerField} from './playFields.js'
import {showcases} from './playPractice.js'
import {play as replay} from './scene.js'

const distance=s=>s==='far'?'远距':s==='near'?'近身':text(s,'距离未显')
const actName=k=>new Map([['move','突围'],['use','用物'],['guard','援护'],['sacrifice','燃寿'],['kill','斩杀']]).get(k)||tr(k)||'行动'
function ward(r,p,side=''){
  if(!p)return hint('等待入场')
  const value=h('progress','xp-ward')
  value.max=100
  if(Number.isFinite(p.ward))value.value=Math.max(0,Math.min(100,p.ward*100))
  const title=battleName(r,p.id)
  value.setAttribute('aria-label',title+'护体')
  return h('div','xp-versus '+side,art(r,{...p,name:title},'person','xp-icon xp-big'),
    h('div','xp-opttext',h('b','',title),mini('护体 '+pct(p.ward)),value))
}
export function combatClock(c,b){
  const n=h('b','xp-clock')
  n.setAttribute('role','timer')
  let previous
  const tick=()=>{
    const s=remaining(c.r)
    if(previous===s)return
    previous=s
    n.classList.toggle('xp-urgent',s!=null&&s<=10)
    n.textContent=s==null?'余时未显':s===0?'待结算':s+' 秒'
    if(s===0){
      for(const btn of c.foot.querySelectorAll('.xp-move'))btn.disabled=true
      const timedOut=c.box.querySelector('.xp-timeout')
      if(timedOut)timedOut.hidden=false
      // One extra read at the change of round, only on an open, live battle
      // with automatic updates enabled. Never perform an action on a timeout.
      if(c.page.kind==='battle'&&c.r.lastCombat===roundKey(b)&&c.r.pulledRound!==roundKey(b)&&c.auto&&!document.hidden){
        c.r.pulledRound=roundKey(b)
        setTimeout(()=>{if(c.alive()&&c.auto&&c.r.lastCombat===roundKey(b))c.refresh()},950)
      }
    }
  }
  tick()
  const timer=setInterval(tick,300)
  c.signal.addEventListener('abort',()=>clearInterval(timer),{once:true})
  return n
}
function strike(r,last,a){
  const who=id=>battleName(r,id,last)
  const actor=a.id||a.actor_id
  const hits=a.timeout?[]:list(a.hits)
  const targets=Array.isArray(a.targets)?a.targets:a.targets?[a.targets]:[]
  const label=moveName(a)
  const title=line(h('b','',who(actor)),badge(label==='交招'?actName(a.mode):label,actor===r.id?'ok':''),mini(targets.length&&!a.timeout?'→ '+targets.map(who).join('、'):''))
  const marks=lines(!a.timeout&&a.perfect&&'完美',a.exposed&&'露出破绽',!a.timeout&&!hits.length&&a.missed&&'未中',
    a.injury?'负伤 '+text(a.injury):'',a.routed&&'震退至 '+getZone(r,a.routed),
    a.body_dead&&'肉身陨落',a.defeated_by&&'败于 '+who(a.defeated_by),a.escape!=null&&((a.escape?'脱身':'突围受阻')+(a.chance!=null?' '+pct(a.chance):'')))
  const dice=!a.timeout&&Array.isArray(a.dice)?a.dice:[]
  const result=h('div','xp-strike',title,
    dice.length||a.ward!=null?h('div','xp-dice',
      dice.map((v,i)=>{const mark=h('i',v?'xp-hit':'');mark.title='第 '+(i+1)+' 槽'+(v?'成功':'未成');return mark}),
      dice.length?mini('成功 '+(a.successes??dice.filter(Boolean).length)+' / '+dice.length+' 槽'):null,
      a.ward!=null?mini('护体 '+pct(a.ward)):null):null,
    marks&&copy(marks))
  const key=typeof a.weapon==='string'?a.weapon:a.weapon?.key||a.weapon?.item_key
  const weapon=text(a.weapon?.name,'')||(a.weapon_id?who(a.weapon_id):key&&itemCatalog.find(o=>o.key===key)?.label)
  const items=lines(Array.isArray(a.manuals)?a.manuals.map(who).join('、'):text(a.manuals,''),weapon,a.item_id&&who(a.item_id))
  if(items&&!a.timeout)result.append(mini(items))
  result.append(...combatFacts(a))
  for(const [i,hit] of hits.entries()){
    const missed=missedHit(hit,a)
    const label=missed||(hit.blocked===true?'格挡':hit.blocked===false?'破防':hit.hit===true?'命中':'交招')
    const target=hit.target||hit.target_id||targets[i]||(targets.length===1?targets[0]:null)
    result.append(line(badge((hit.pursuit?'追击 · ':'')+label,missed?'':hit.blocked?'ok':'warn'),
      h('span','',target?who(target):text(hit.target_name,'未知目标')),mini(!missed&&Number.isFinite(hit.impact)?'冲击 '+pct(hit.impact):'')))
    result.append(...combatFacts(hit))
    if(missed)continue
    for(const [id,n] of Object.entries(hit.intercepted||{}))result.append(info(who(id)+' 代挡',pct(n)))
  }
  for(const [id,n] of Object.entries(a.manual_gains||{}))result.append(info(who(id)+' 领悟','+'+fmt(n)+'%'))
  return result
}
// A local replay goes straight to the stage, never back through pilot.send.
export function replayRound(r,last,label='回看这轮交锋',data={}){
  if(!Array.isArray(last?.actions)||!last.actions.length)return null
  const button=quiet(label,()=>replay({
    id:'record-'+(last.combat_id||r.id)+'-'+last.round,kind:'combat_round',source:r.demo?'practice':'action',
    actor_id:r.id,zone_id:last.zone_id,summary:last.summary,at:last.at,result:{round_report:replayFrame(last,r.id,data)}
  },true),'play')
  button.title='只回放本轮画面，不会再次下令'
  return button
}
export function battleHistory(r,opened=false){
  const b=latestReceipt(r)
  const last=r.look.combat?.last_round||r.look.last_round
  const history=r.reports?.length?r.reports:last?[last]:[]
  const n=stack()
  const result=history.length&&roundResult(history[0],r.id)
  if(result?.end&&!b){
    n.append(caption(result.title))
  }
  if(b)n.append(h('div','xp-result',icon('sword',22),h('div','xp-opttext',h('b','',lines(b.title,b.target)),
    mini(lines(b.round?'第 '+b.round+' 轮':'',b.at,b.note)))),...deskRewards(b,b.strikes).map(o=>info(o.label,o.value)),...(b.strikes||[]).map(s=>copy(s)))
  if(history.length)n.append(caption('逐轮战报'),pages(history,(l,i)=>{
    const verdict=roundResult(l,r.id)
    return fold(lines('第 '+l.round+' 轮',distance(l.range),verdict.end||verdict.tone==='loss'?verdict.title:''),
      ()=>stack(replayRound(r,l),pages(list(l.actions),a=>strike(r,l,a),5,'本轮交招'),detail(r,l,'本轮全录')),opened&&!i)
  },5,'交锋轮次'))
  else if(!b)n.append(mini('眼前尚无已返回的战报。'))
  return n
}
export function battle(c){
  const {r,box,page:p,foot}=c,l=r.look,b=l.combat
  const observer=r.observer
  if(!b){
    box.append(tally(r),battleHistory(r,true),wrap(
      quiet('伤势与调养',()=>c.push({kind:'health'}),'eye'),
      quiet('妖兽图鉴',()=>emit('bestiary',{zoneId:l.zone.id})),
      quiet('山河图',()=>emit('gazette',l.zone.id),'pin'),
      quiet('查看行囊',()=>emit('panel',{key:'bag'}),'crystal')))
    const pools=list(l.here.pools).filter(o=>o.type==='beast'),people=list(l.here.people).filter(o=>!['shop','estate'].includes(o.kind)&&o.id!==r.id)
    if(!observer)box.append(wrap(action('登记护卫',()=>c.form('fight',{mode:'guard'}),'','shield'),
      l.me.guarding&&action('解除护卫',()=>c.form('fight',{mode:'guard',target_id:'stop'})),
      quiet('猎妖推演',()=>c.push({kind:'plan',plan:'fight',v:{}}),'eye'),quiet('多人协同',()=>c.push({kind:'team'}),'folk')))
    if(r.demo&&c.practice){
      const gallery=stack(caption('试剑幻境','离线演练'),mini('每场三轮，可换招重演。仅此页有效，不影响正式角色，不预测胜负。'))
      for(const [key,scene] of Object.entries(showcases)){
        const item=key==='tiger'?{type:'beast',beast:true,name:'啸风白虎'}:key==='duel'?{key:'fire_sword',kind:'weapon',name:'青霜剑'}:{kind:'manual',name:scene.title+'诀'}
        const card=pickRow(scene.title,scene.hint,art(r,item),()=>c.practice(key),icon('play',16))
        card.setAttribute('aria-label',scene.title)
        gallery.append(card)
      }
      gallery.append(primary('演练一场',()=>c.practice(true),'sword'),mini('常规猎妖 · 霜牙狼'))
      box.prepend(gallery)
    }
    const tab=p.list||'beasts'
    box.append(modes([['beasts','目下兽群 '+pools.length],['people','同域修士 '+people.length]],tab,k=>{p.list=k;c.reload()}))
    const rows=tab==='beasts'?pools:people
    if(!rows.length)box.append(hint('此处暂未见可选目标。'))
    else box.append(pages(rows,o=>pickRow(display(o),lines(o.realm,o.stock!=null&&'余 '+o.stock,o.scattered&&'受惊暂匿',text(o.threat,'')),art(r,o),()=>c.target(o)),6))
    if(observer)foot.append(primary('接入本人角色',c.roles))
    else foot.append(quiet('刷新',c.refresh,'refresh'),primary('选择招式',()=>c.form('fight',{}),'sword'))
    return
  }
  if(p.round!==roundKey(b)){
    p.round=roundKey(b);p.mode='fight';p.focus=0;p.dest='';p.item_id='';p.with_item_id=''
    if(r.demo&&b.drill&&b.showcase&&b.round===1){p.id='';p.manual=b.manuals[0]?.id||''}
  }
  const members=list(b.members),self=byId(members,r.id)||l.me,others=members.filter(o=>o.id!==r.id)
  const foe=byId(others,p.id)||others.find(o=>o.beast)||others[0]
  if(foe&&p.id!==foe.id){p.id=foe.id;p.with_item_id=''}
  const arts=list(b.manuals),m=byId(arts,p.manual)
  if(!m)p.manual=''
  const slots=Math.min(5,Math.max(0,Number(m?.slots??2)||0))
  p.focus=Math.min(slots,Number(p.focus)||0)
  const clock=combatClock(c,b)
  c.headline.replaceChildren(mini(lines(person(r),'第 '+b.round+' 轮')),clock)
  const field=h('section','xp-duel',
    line(h('strong','',b.drill?'演练交锋':'交锋中'),badge('第 '+b.round+' 轮'),ib('同步战况',c.refresh,'refresh')),
    h('div','xp-vs',ward(r,self),h('div','xp-distance',icon('sword'),mini(distance(b.range))),ward(r,foe,'xp-red')),
    stats(stat('气势',fmt(b.momentum)),stat('精力',fmt(l.me.stamina)),stat('本场已付',fmt(b.effort_paid))),
    openingStrikes(r).map(s=>hint(s,'warn')))
  box.append(field)
  if(r.demo&&b.drill&&b.showcase)box.append(hint(lines(showcases[b.showcase]?.title,'离线演练 · 试换临场功法可变招')))
  const effects=l.active_effects||l.me_detail?.active_effects||{}
  if(effects.injured_min_left||effects.body_strain)box.append(hint(lines(effects.injured_min_left&&'负伤 '+fmt(effects.injured_min_left)+' 分钟',effects.body_strain&&'肉身损耗 '+fmt(effects.body_strain)),'warn'))
  if(b.submitted)box.append(hint(lines('已表态',actName(b.action),observer?'等待结算':'仍可尝试突围。')))
  if(others.length)box.append(caption('交锋对象',others.length+' 位'),pages(others,o=>
    pickRow(battleName(r,o.id),lines(o.beast?'妖兽':'修士','护体 '+pct(o.ward),o.joins>b.round&&'第 '+o.joins+' 轮入场'),art(r,{...o,name:battleName(r,o.id)},'person'),
      ()=>{if(p.id!==o.id)p.with_item_id='';p.id=o.id;c.reload()},icon(o.id===p.id?'focus':'forward',16),o.id===p.id),5))
  if(!observer)box.append(modes([['fight','招式'],['use','用物'],['move','突围']],p.mode,k=>{p.mode=k;c.reload()}))
  if(p.mode!=='use'){
    box.append(caption('临场功法'))
    const buttons=[{id:'',name:'常式 · 随当前装备',slots:2,effort:0,charge:0},...arts]
    box.append(pages(buttons,o=>pickRow(o.name||battleName(r,o.id),
      lines(fmt(o.slots)+' 槽',o.attack!=null&&'攻 '+fmt(o.attack),o.guard!=null&&'守 '+fmt(o.guard),o.stride!=null&&'身 '+fmt(o.stride),'借势 '+fmt(o.charge)),
      art(r,{...o,kind:'manual'},'manual'),()=>{p.manual=o.id;c.reload()},icon(o.id===p.manual?'check':'forward',15),o.id===p.manual),6))
    if(m)box.append(mini(lines(Object.keys(m.elements||{}).map(tr).join(' / '),!b.showcase&&'首轮招式另耗 '+fmt(m.effort)+' 精')))
    if(!observer){
      box.append(caption('专注槽数',p.focus+' / '+slots),wrap([0,1,2,3,4,5].map(n=>{
        const b=chosen(String(n),()=>{p.focus=n;c.reload()},n===p.focus)
        b.disabled=n>slots;return b
      })))
      if(!m)box.append(mini('沿用装备时最多专注两槽，三至五槽或借势需先选临场功法。'))
      if(b.focus_effort!=null&&!b.showcase)box.append(mini(lines('首轮每槽 '+fmt(b.focus_effort)+' 精',
        '专注另耗 '+fmt(Number(b.focus_effort)*p.focus)+' 精',b.effort_paid>0?'同档续招免基础耗精，换档差额由天道结算。':'实际耗精随对手与招式变化。')))
    }
  }
  if(!observer){
    const tactic={focus:p.focus,...(p.manual?{manual_id:p.manual}:{})}
    const next=foe?.joins>b.round
    const offer=(title,path,body,block=false,hot=false)=>{
      const fn=()=>{try{c.review(preflight(r,path,initial(r,path,body)))}catch(e){c.error(shortError(e))}}
      const n=hot?primary(title,fn,'sword'):action(title,fn)
      n.classList.add('xp-move')
      n.disabled=block||remaining(r)===0||!!(path!=='move'&&b.submitted)
      foot.append(n)
    }
    if(p.mode==='use'){
      box.append(pickerField(c,{kind:'bag',key:'item_id',label:'服丹或激符',path:'use',required:true},p,x=>{p.item_id=x}))
      const quick=list(l.bag).filter(o=>['pill','talisman','array'].includes(o.kind)||/(丹|符)$/.test(display(o)))
      if(quick.length)box.append(caption('常用丹符'),pages(quick,o=>pickRow(display(o),'随身 × '+fmt(o.qty),art(r,o),()=>{
        p.item_id=o.id;c.reload()
      },icon(p.item_id===o.id?'check':'forward',15),p.item_id===o.id),5,'随身丹符'))
      offer('核对用物','use',{mode:'auto',item_id:p.item_id},!p.item_id,true)
    }else if(p.mode==='move'){
      box.append(pickerField(c,{kind:'dest',key:'dest',label:'突围地域或星门',path:'move',required:true},p,x=>{p.dest=x}))
      offer('核对突围','move',{dest:p.dest,...tactic},!p.dest,true)
    }else{
      const common={target_id:foe?.id,...tactic}
      const canAttack=foe?.beast||b.source==='spar'||l.zone.safety==='wild'
      if(foe&&!b.drill&&canAttack){
        box.append(caption('引灵爆发','可选 · 仅随进攻使用'),
          pickerField(c,{kind:'medium',key:'with_item_id',label:'引灵或整件媒介',path:'fight'},p,x=>{
            p.with_item_id=x;c.reload()
          }))
      }
      const attack={...common,...(!b.drill&&canAttack&&p.with_item_id?{with_item_id:p.with_item_id}:{})}
      if(foe&&!b.drill)box.append(quiet('更多招式与媒介',()=>c.form('fight',{
        mode:foe.beast?'hunt':b.source==='spar'?'spar':'guard',...(foe.beast||b.source==='spar'?attack:common)
      }),'sword'))
      if(foe?.beast)offer('猎妖','fight',{mode:'hunt',...attack},next,true)
      else if(foe&&b.source==='spar')offer('切磋','fight',{mode:'spar',...attack},next,true)
      else if(foe&&!b.drill&&l.zone.safety==='wild')offer('劫掠','fight',{mode:'rob',...attack},next,true)
      offer('守御蓄势','fight',{mode:'defend',target_id:r.id,...tactic})
      if(foe&&!foe.beast)offer('援护','fight',{mode:'guard',...common},next)
    }
    if(r.demo&&b.drill&&c.practice){
      const timeout=quiet('演示超时',async()=>{
        if(!c.alive()||!r.demo||!r.look.combat?.drill||remaining(r)!==0||timeout.disabled)return
        timeout.disabled=true
        try{
          const data=await c.send('fight',{mode:'timeout',target_id:r.id})
          c.result(outcome(r,'fight',data))
        }catch(e){c.error(shortError(e));timeout.disabled=false}
      })
      timeout.hidden=remaining(r)!==0;timeout.classList.add('xp-timeout')
      box.append(timeout,quiet('退出演练交锋',()=>c.practice(false)))
    }
    else box.append(wrap(quiet('喊话',()=>c.form('say',{channel:'room'})),quiet('面交',()=>c.form('trade',{action:'offer'}))))
  }else foot.append(quiet('刷新战况',c.refresh,'refresh'),primary('接入本人角色',c.roles))
  box.append(detail(r,b,'当前交锋全录'),battleHistory(r,true))
}
