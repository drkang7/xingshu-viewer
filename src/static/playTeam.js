import {h,toast} from './core.js'
import {person,getZone,statusOf,fmt,text,list} from './playRules.js'
import {lines,orders,teamCommand,checkCurrent,outcome,shortError} from './playModel.js'
import {
  check,caption,action,primary,quiet,wrap,line,pages,stack,art,badge,mini,hint,modes,journey,report,ib,
  fold
} from './playUI.js'
import {pickerField} from './playFields.js'

export function team(c){
  const {allies,r,box,foot,page:p}=c
  if(r.observer){
    box.append(hint('观景时可旁观战况。多人协同仅纳入本人已接入的同界角色。'))
    foot.append(primary('管理我的角色',c.roles,'folk'))
    return
  }
  const v=p.v??={order:'meditate',leader:r.id,ids:[]}
  const selected=()=>allies.filter(a=>!a.invalid&&v.ids.includes(a.id)&&(v.order!=='guard'||v.leader!==a.id))
  if(p.plan)return preview(c)
  const redraw=()=>c.reload()
  const pick=(key,x)=>{v[key]=x;if(c.alive())redraw()}
  const fieldset=h('fieldset','xp-stack')
  const options=allies.map(a=>({id:a.id,name:person(a),kind:'person',source:getZone(a,a.look.zone.id)}))
  const mine=mini(r.demo?'演练成员 · 与正式角色分离':'只向你选定的本人角色逐个下达一轮指令。')
  const left=caption('随行人选',selected().length+' / '+allies.length+' 人')
  const all=quiet('全部选取',()=>{v.ids=allies.filter(a=>!a.invalid&&(v.order!=='guard'||v.leader!==a.id)).map(o=>o.id);redraw()})
  const none=quiet('清空',()=>{v.ids=[];redraw()})
  const sync=quiet('同步全队',async()=>{
    if(sync.disabled)return
    fieldset.disabled=true;prepare.disabled=true
    let failed=0
    try{
      for(const a of allies){
        if(!c.alive())return
        try{await c.fresh(a.id)}catch{failed++}
      }
      if(!c.alive())return
      toast(failed?failed+' 个角色未能同步。':'队伍状态已更新。')
      redraw()
    }finally{fieldset.disabled=false;prepare.disabled=!selected().length}
  },'refresh')
  fieldset.append(mine,wrap(sync,all,none),left,pages(allies,a=>{
    const disabled=a.invalid||v.order==='guard'&&a.id===v.leader
    const select=check(person(a),v.ids.includes(a.id)&&!disabled,yes=>{
      v.ids=yes?[...new Set([...v.ids,a.id])]:v.ids.filter(id=>id!==a.id)
      redraw()
    })
    select.querySelector('input').disabled=disabled
    return h('div','xp-chosen',art(r,a.look.me,'person'),
      h('div','xp-opttext',select,mini(lines(a.look.zone.name||getZone(a,a.look.zone.id),statusOf(a),'精力 '+fmt(a.look.me.stamina)))),
      ib('查看'+person(a)+'的资料',()=>c.push({kind:'details',title:person(a),data:{
        角色:a.look.me,所在地:a.look.zone,调养:a.look.active_effects,功法:a.look.manuals,行囊:a.look.bag
      }}),'eye'),
      a.invalid?badge('需重新接入','warn'):disabled?badge('被护卫'):a.id===r.id?badge('当前','ok'):quiet('切换',()=>c.activate(a.id)))
  },6,'随行人选'),caption('协同行动'),modes(Object.entries(orders),v.order,k=>pick('order',k)))
  if(v.order==='guard')fieldset.append(caption('保护对象'),modes(options.map(o=>[o.id,o.name]),v.leader,k=>pick('leader',k)),
    mini('仅能护卫同域道友。跨域随行还受精力和活跃时间限制。'))
  if(v.order==='take')fieldset.append(mini('每位角色采一份，实际库存按逐人结算时的余量计算。'))
  if(v.order==='move')fieldset.append(pickerField(c,{key:'dest',kind:'zone',path:'move',label:'共同目的地',required:true},v,x=>pick('dest',x)))
  if(v.order==='take')fieldset.append(pickerField(c,{key:'pool',kind:'resource',path:'take',label:'同地采点',required:true},v,x=>pick('pool',x)))
  if(allies.length<2)fieldset.append(quiet('接入更多角色',c.roles,'folk'))
  box.append(fieldset)
  if(!r.demo)box.append(fold('接入与授权',()=>wrap(
    quiet('添加角色',()=>c.roles('login')),quiet('门下角色',()=>c.roles('wards')),quiet('本机保管',()=>c.roles('vault')))))
  const prepare=primary('预览指令 · '+selected().length+' 人',async()=>{
    if(prepare.disabled)return
    prepare.disabled=true;fieldset.disabled=true;c.error('')
    const status=hint('正在核对随行角色…')
    box.append(status)
    const plan=[]
    try{
      const chosen=selected()
      if(!chosen.length)throw Error('请至少选一位可行动角色。')
      if(v.order==='move'&&!v.dest)throw Error('请选择目的地。')
      if(v.order==='take'&&!v.pool)throw Error('请选择采点。')
      const leader=v.order==='guard'?await c.fresh(v.leader):null
      for(const a of chosen){
        if(!c.alive())return
        status.textContent='核对 '+person(a)+' · '+(plan.length+1)+' / '+chosen.length
        const entry={role:a,name:person(a),id:a.id}
        try{
          const fresh=await c.fresh(a.id)
          if(!c.alive())return
          if(fresh.key!==a.key)throw Error('角色已切换。')
          if(leader&&leader.look.zone.id!==fresh.look.zone.id)throw Error('与保护对象不同域。')
          entry.zone=fresh.look.zone.name||getZone(fresh,fresh.look.zone.id)
          entry.cmd=teamCommand(fresh,v.order,v)
          if(v.order==='move'){
            entry.preview=await c.preview('move',{dest:v.dest},a)
            if(!entry.preview.ready||!list(entry.preview.route).length)throw Error(text(entry.preview.note,'暂不可达。'))
            entry.target=getZone(fresh,v.dest)
          }else if(v.order==='take')entry.target=list(fresh.look.here.pools).find(o=>o.id===v.pool)?.name
          else if(leader)entry.target=person(leader)
        }catch(e){entry.skip=shortError(e)}
        plan.push(entry)
      }
      if(c.alive()){
        p.plan=plan;p.done=false;p.stop=false;p.checked=false;c.reload(false)
      }
    }catch(e){c.error(shortError(e))}
    finally{prepare.disabled=false;fieldset.disabled=false;status.remove()}
  },'eye')
  prepare.disabled=!selected().length
  foot.append(quiet('管理角色',c.roles),prepare)
}
function preview(c){
  const {page:p,box,foot}=c
  const valid=p.plan.filter(e=>!e.skip)
  const results=stack()
  const redraw=()=>{
    results.replaceChildren(pages(p.plan,e=>{
      const state=e.skip?'跳过':e.error?e.uncertain?'待核对':'未成':e.report?e.report.pending?'待结算':e.report.ok?'完成':'未成':e.sending?'已提交':p.done?'未发送':'待执行'
      const row=stack(line(h('b','',e.name),badge(state,e.error?'warn':e.report?.ok?'ok':'')),mini(lines(e.zone,e.target&&'→ '+e.target,e.skip,e.error,e.report?.message)))
      if(e.preview)row.append(fold('行程与风险',()=>journey(e.role,e.preview)))
      if(e.report)row.append(fold('操作回执',()=>report(e.role,e.report)))
      return row
    },8,'协同指令'))
  }
  redraw()
  box.append(caption(orders[p.v.order],valid.length+' 人可执行'),results)
  const reset=()=>{p.plan=null;c.reload(false)}
  if(p.done){
    const sent=valid.filter(e=>e.report||e.error).length
    const pending=valid.filter(e=>e.report?.pending||e.uncertain).length
    box.append(hint('已返回 '+sent+' 份结果，其中待核对或待结算 '+pending+' 份。'+(valid.length-sent)+' 条未发送。'))
    foot.append(primary('返回指挥',reset,'back'))
    return
  }
  const run=primary('确认下令 · '+valid.length+' 人',async()=>{
    if(run.disabled||p.running||!p.checked||!valid.length)return
    p.running=true;run.disabled=true;ack.querySelector('input').disabled=true
    const stop=action('停止余下指令',()=>{p.stop=true;stop.disabled=true;stop.textContent='正在收尾…'},'danger')
    foot.replaceChildren(stop)
    try{
      for(const entry of valid){
        if(!c.alive()||p.stop)break
        try{
          const current=c.available(entry.id)
          if(!current||current.key!==entry.role.key)throw Error('角色已断开。')
          checkCurrent(current,entry.cmd)
          entry.sending=true;redraw()
          const data=await c.send(entry.cmd.path,entry.cmd.body,current)
          entry.report=outcome(current,entry.cmd.path,data)
        }catch(e){entry.error=shortError(e);entry.uncertain=!!e?.uncertain}
        finally{entry.sending=false}
        if(c.alive())redraw()
      }
    }finally{
      p.done=true;p.running=false
      if(c.alive())c.reload()
    }
  },'check')
  run.disabled=true
  const ack=check('已核对各角色、目标和代价',false,yes=>{p.checked=yes;run.disabled=!yes||!valid.length})
  if(valid.length)box.append(hint('依次执行一轮。中止或离开会停止尚未发送的指令。'+(p.v.order==='move'?'移动会收功，经过荒野可能遇袭。':''),'warn'),ack)
  foot.append(quiet('返回调整',reset),run)
}
