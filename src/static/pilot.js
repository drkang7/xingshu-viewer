// The watched actor is never added to the manual role list. No credential in S,
// DOM datasets, action history or URL. Only explicit people in this tab can act.
import {S,emit,toast,plain} from './core.js'
import {beginShowcase,stepShowcase} from './playPractice.js'
import {normalizeScene,normalizeWorld,roomId,takeOrigin} from './playEnvelope.js'
import {Api,mergeSnapshot,follow,seal,unseal,examples,demoRead,demoWrite,
  startPractice,endPractice,expandVisible} from './pilotProtocol.js'
const api = new Api(), entries = new Map(), liveKeys = new WeakMap(), updates = new WeakMap()
const vaultName='xingshu.pilot.v1',previews=new Set(['train','move'])
let selected=null, lastOpen=0, connecting=0, auto=true
const visible = r=>r&&entries.get(r.id)===r
const ensure=id=>{
  const r=entries.get(id)
  if(!r||r.invalid)throw Error('角色已断开，请重新接入。')
  return r
}
const key = r=>liveKeys.get(r)
const tag = r=>r.name=plain(r.look.me.name||r.id)
const now=()=>Date.now()
function call(r,path,params){
  if(!visible(r))throw Error('角色已切换。')
  if(r.demo)return Promise.resolve(structuredClone(demoRead(r,path,params)))
  return api.call(r.key,key(r),path,{params}).then(v=>{
    if(!visible(r))throw Error('角色已断开。')
    return v
  })
}
function add(r){
  tag(r)
  if(r.look.combat)r.battleUntil=now()+1000*Number(r.look.combat.remaining||0)
  entries.set(r.id,r)
}
async function sync(r,full=false){
  if(r.demo){r.updated=now();return r}
  if(r.busy)return r
  if(updates.has(r))return updates.get(r)
  const serial=r.revisionNumber||0
  const alive=()=>visible(r)&&serial===(r.revisionNumber||0)
  const work=(async()=>{
    const d=await call(r,'snapshot',{panel:'here',since:!full&&r.revision||undefined})
    if(!alive())return r
    const delta=mergeSnapshot(r,d,'here')
    if(!delta.look.combat)delete r.battleUntil
    else if(d.look?.combat)r.battleUntil=now()+1000*Number(d.look.combat.remaining||0)
    const same=delta.snap.world_epoch===r.snap.world_epoch&&delta.look.me?.id===r.look.me?.id
    if(same&&r.look.me_detail&&!delta.look.me_detail)delta.look.me_detail=r.look.me_detail
    delta.snap=normalizeWorld(delta.snap)
    delta.look=normalizeScene(delta.look,same?r.look:null)
    if(!same||r.look.zone?.id!==delta.look.zone?.id||roomId(r.look)!==roomId(delta.look))r.hydratedAt=0
    Object.assign(r,delta);tag(r)
    r.warning=''
    return r
  })()
  updates.set(r,work)
  try{return await work}catch(e){
    if(alive()){
      if(e.status===401)r.invalid=true
      r.warning=e.message
      if(selected===r)emit('status')
    }
    throw e
  }finally{if(updates.get(r)===work)updates.delete(r)}
}
async function focus(r){
  if(!r)return
  if(r.demo){r.look.me_detail={...r.look.me,manuals:r.look.manuals||[],active_effects:r.effects||{}};return}
  if(now()-(r.hydratedAt||0)<9000)return
  if(r.hydrating)return r.hydrating
  const serial=r.revisionNumber||0, origin=r.look.zone?.id, before=r.look
  const world=r.snap?.world_epoch,inside=roomId(before)
  const alive=()=>visible(r)&&serial===(r.revisionNumber||0)&&origin===r.look.zone?.id&&world===r.snap?.world_epoch&&inside===roomId(r.look)
  const work=(async()=>{
    const readPage=async page=>{
      const v=await call(r,'look',{all:1,page})
      if(!alive()||v.me?.id!==r.id||v.zone?.id!==origin||roomId(v)!==inside)throw Error('所在位置已变化。')
      return normalizeScene(v,before,page)
    }
    const [result,detail]=await Promise.allSettled([readPage(1),call(r,'look',{target:r.id})])
    if(!alive())return
    if(result.status==='fulfilled'){
      const v=result.value
      if(before===r.look)r.look={...before,...v,here:{...before.here,...v.here},more:v.more||{},catalogPage:1}
      if(Object.values(v.more||{}).some(x=>Number(x)>0)){
        const current=r.look
        try{
          const next=await expandVisible(r,readPage,8)
          if(alive()&&current===r.look)r.look=normalizeScene(next,current)
        }catch{if(alive())r.look.catalogError='清单未全部取到，可手动刷新。'}
      }
    }
    if(!alive())return
    if(detail.status==='fulfilled'&&detail.value?.id===r.id){
      r.look.me_detail=detail.value
      r.effects=detail.value.active_effects
      if(Array.isArray(detail.value.manuals))r.look.manuals=detail.value.manuals
    }
    r.hydratedAt=now();tag(r)
  })()
  r.hydrating=work
  try{await work}finally{if(r.hydrating===work)r.hydrating=null}
}
async function connect(secret,expected,linked=false){
  secret=String(secret||'').trim()
  if(linked?!/^linked:(?:bound|[0-9a-f]{32})$/.test(secret):!/^[-!#-~]{12,4096}$/.test(secret)||secret.startsWith('linked:'))
    throw Error('请填写本人完整的游玩凭证。')
  const check=lastOpen
  connecting++
  try{
    const doc=await api.call('entry',secret,'snapshot',{params:{panel:'here'}})
    if(check!==lastOpen)throw Error('本次接入已取消。')
    const merged=mergeSnapshot(null,doc,'here')
    merged.snap=normalizeWorld(merged.snap)
    merged.look=normalizeScene(merged.look)
    const id=String(merged.look.me.id)
    if(id.startsWith('demo_')||expected&&id!==expected)throw Error('角色与保存的记录不一致。')
    const old=entries.get(id)
    if(old?.busy)throw Error('请等待此角色的回执。')
    const r={...merged,demo:false,linked,id,key:crypto.randomUUID(),logs:[]}
    if(old){liveKeys.delete(old);api.forget(old.key)}
    liveKeys.set(r,secret)
    add(r)
    if(old===selected){selected=null;activate(id)}
    return r
  }finally{connecting--}
}
function activate(id){
  const r=id?ensure(id):null
  if(selected===r)return r
  if(selected?.busy)throw Error('请先等本次操作返回。')
  emit('closeAll')
  selected=r
  S.playing=!!r;S.demo=!!r?.demo
  S.guest=r?false:!!S.spectatorGuest
  document.body.classList.toggle('visitor',!!S.guest)
  document.body.classList.toggle('piloting',S.playing)
  document.body.classList.toggle('practising',S.demo)
  for(const node of document.querySelectorAll('#nav [data-panel]'))node.hidden=S.guest&&!['map','events','bestiary'].includes(node.dataset.panel)
  emit('changeView',{id:r?.id||''})
  emit('pilot',{id:r?.id||''})
  return r
}
function disconnect(id){
  const r=entries.get(id)
  if(!r)return
  if(r.busy)throw Error('请等待当前操作结束。')
  if(r===selected)activate('')
  liveKeys.delete(r);api.forget(r.key);entries.delete(id)
  emit('pilotRemove',id)
  emit('pilot',{id:selected?.id||''})
}
const roles=()=>[...entries.values()]
function demo(){
  if(!roles().some(r=>r.demo))for(const r of examples()){
    // The duel partner has her own costume in the local rehearsal.
    for(const person of r.look?.here?.people||[])if(person.id==='p_ning')person.gender='female'
    add(r)
  }
  return roles().filter(r=>r.demo)
}
function rehearsal(id,begin,scenario=''){
  const r=ensure(id)
  if(!r.demo||r!==selected)throw Error('仅可在当前演练角色下练手。')
  if(begin&&scenario)beginShowcase(r,scenario)
  else if(begin)startPractice(r)
  else endPractice(r)
  emit('manualRefresh',{id})
  return r
}
function pushReceipt(r,path,body,data,failed=false,origin){
  if(!visible(r)||path.startsWith('account/')||path==='messages/read')return
  const filter=(k,v)=>/token|password|invite|secret|bind_code|idem_key|cookie|authorization|^code$/i.test(k)?undefined:v
  const slim=o=>JSON.parse(JSON.stringify(o,filter)||'{}')
  emit('receipt',{id:r.id,path,body:slim(body),data:slim(data),failed,demo:r.demo,...(origin?{origin:slim(origin)}:{})})
}
async function send(id,path,body={},takeChoice){
  const r=ensure(id)
  if(!selected||selected.demo!==r.demo)throw Error('请先切到正确的操控角色。')
  if(r.busy)throw Error('上一项仍在处理，暂不重复提交。')
  if(!body||Array.isArray(body)||typeof body!=='object'||path==='account/register')throw Error('请核对参数。')
  const preview=previews.has(path)&&body.preview===true
  if(!r.demo&&r.look.me.id!==r.id)throw Error('操作身份已变化，请重新接入。')
  const origin=path==='take'?takeOrigin(r,body,takeChoice):undefined
  r.busy=true
  let ok=false
  try{
    const data=r.demo?(stepShowcase(r,path,body)??demoWrite(r,path,structuredClone(body),roles().filter(o=>o.demo))):
      await api.call(r.key,key(r),path,{body})
    if(preview)return data
    ok=true
    r.revisionNumber=(r.revisionNumber||0)+1
    r.hydratedAt=0;r.hydrating=null;updates.delete(r)
    if(!path.startsWith('account/'))pushReceipt(r,path,body,data,false,origin)
    return data
  }catch(e){
    if(e.status===401)r.invalid=true
    if(!preview&&!e.uncertain)pushReceipt(r,path,body,{reason:e.message,failed:true},true,origin)
    if(e.uncertain)e.message+=' 结果尚未核实，请先刷新回执，勿重复发送。'
    throw e
  }finally{
    r.busy=false
    if(ok&&visible(r)){
      // Never turn an acknowledged write into a second attempt on sync failure.
      if(selected===r)emit('manualRefresh',{id,path,channel:body.channel})
      else void sync(r,true).catch(()=>{})
    }
  }
}
async function resource(path){
  const r=ensure(selected?.id)
  const [part,q]=path.split('?'),args=Object.fromEntries(new URLSearchParams(q))
  if(part==='world'||part==='me'){
    if(updates.has(r)||r.force||!r.updated||auto&&now()-r.updated>1400){
      r.force=false;await sync(r,true)
    }
    if(r!==selected||!visible(r))return null
    if(part==='me'){
      if(!r.hydratedAt||now()-r.hydratedAt>50000)await focus(r)
      return structuredClone({...r.look,me_detail:r.look.me_detail||{manuals:r.look.manuals,active_effects:r.effects}})
    }
    return structuredClone(r.snap)
  }
  if(part==='inspect')return call(r,'look',args)
  if(part==='contracts'||part==='messages')return call(r,part,args)
  return null
}
function stream(fn){
  const r=selected
  if(!r||r.demo||!auto||r.invalid)return {close(){}}
  r.cursor??={epoch:r.snap.world_epoch}
  const stop=follow(key(r),r.id,r.cursor,ev=>{if(visible(r)&&r===selected)fn(ev)})
  return {close:stop}
}
const vault={
  has(){try{return !!localStorage.getItem(vaultName)}catch{return false}},
  async save(pass){
    const gen=lastOpen
    const list=roles().filter(r=>!r.demo&&!r.linked&&!r.invalid).map(r=>({id:r.id,token:key(r)}))
    if(!list.length)throw Error('请先手动接入一个真人号，已绑定的同游号不另存。')
    const blob=await seal(pass,list)
    if(gen!==lastOpen)throw Error('连接已锁定。')
    localStorage.setItem(vaultName,blob)
  },
  async open(pass){
    const gen=lastOpen
    const rows=await unseal(pass,localStorage.getItem(vaultName))
    const found=[]
    for(const v of rows){
      if(gen!==lastOpen)throw Error('连接已锁定。')
      try{found.push(await connect(v.token,v.id))}catch{}
    }
    if(!found.length)throw Error('未能接入已保存的角色，请检查网络或凭证。')
    if(found.length!==rows.length)toast('有部分角色未能接入，可重新解锁。')
    return found[0]
  },
  forget(){localStorage.removeItem(vaultName)}
}
export const pilot={
  current:()=>selected,roles,activate,disconnect,demo,stream,resource,send,vault,
  connect:v=>connect(v),linked:sid=>connect('linked:'+sid,undefined,true),register:v=>api.register(v),
  read:(id,path,params={})=>call(ensure(id),path,params),
  async refresh(id){
    const r=ensure(id);await sync(r,true);r.hydratedAt=0;await focus(r)
    if(selected===r)emit('manualRefresh',{id,paintOnly:true})
    return r
  },
  startPractice:(id,scenario)=>rehearsal(id,true,scenario),endPractice:id=>rehearsal(id,false),
  lock(){
    if(roles().some(r=>r.busy))throw Error('请等待当前操作结束。')
    lastOpen++;activate('')
    for(const r of roles())if(!r.demo)disconnect(r.id)
    api.clear();emit('pilotLock')
  },
  get auto(){return auto}, get connecting(){return connecting>0},
  toggle(){auto=!auto;emit('manualStream')},
  reset(){for(const r of roles())if(r.demo)disconnect(r.id);return demo()}
}
