import {indexManualArt} from './itemArt.js'
import {pilot} from './pilot.js'
import {on,parseTime} from './core.js'
import {S,emit,toast,people,here,equipped,ugc,identity,local} from './core.js'

import {mergeDirect,normalizeMessage} from './direct.js'
import {normalizeScene,normalizeWorld,roomId as placeKey} from './playEnvelope.js'
import {letterBox} from './letters.js'
import {EventLedger} from './eventLedger.js'
 import {hydrate} from './affinity.js'
 let archive,archiveKey=''
 function rememberMail(rows,all=false){
   const ids=new Set(rows.map(m=>String(m.id)))
   const messages=S.messages.get('dm')||[]
   if(archiveKey!==JSON.stringify([S.epoch,S.me.id]))return
   const toSave=all?messages:messages.filter(r=>ids.has(String(r.id)))
   for(const row of toSave){
     if(!row.anonymous&&row.from_id===S.me.id&&row.target_id&&!row.to_name)
       row.to_name=S.names.get(row.target_id)||''
   }
   archive?.save(toSave)
 }
 async function openMail(){
   if(!S.epoch||S.guest||S.demo||!S.me.id)return
   const key=JSON.stringify([S.epoch,S.me.id])
   if(archiveKey===key)return
   archiveKey=key
   const store=letterBox(S.me.id,S.epoch,false,()=>toast('本地私信存储不可用，当前页仍可查看'))
   const live=()=>archiveKey===key&&JSON.stringify([S.epoch,S.me.id])===key
   hydrate(S,readArchive).then(()=>{if(live())emit('messages',{ch:'dm',routing:true})})
   const history=await store.read()
   if(!live())return
   archive=store
   const current=S.messages.get('dm')||[]
   S.messages.set('dm',mergeDirect(history,current,directRoutes,S.me.id))
   rememberMail([],true)
   emit('messages',{ch:'dm',routing:true})
 }
 const directRoutes=new Map()
let generation=0
function rememberRoutes(actor,epoch,entries){
  if(!actor||actor!==S.me.id||epoch&&S.epoch&&epoch!==S.epoch)return
  let changed=false
  for(const [mid,peer] of entries){
    if(!/^\d{1,20}$/.test(mid)||!/^p_[A-Za-z0-9_-]{1,60}$/.test(peer)||peer===actor)continue
    const key=String(mid)
    if(directRoutes.get(key)===peer)continue
    directRoutes.set(key,peer)
    if(directRoutes.size>256)directRoutes.delete(directRoutes.keys().next().value)
    changed=true
  }
  const list=S.messages.get('dm')
  if(!changed||!list?.length)return
  const merged=mergeDirect(list,[],directRoutes,actor)
  if(merged.some((r,i)=>r.target_id!==list[i]?.target_id)){
    S.messages.set('dm',merged);rememberMail([],true)
    plan('dm-join',100,()=>emit('messages',{ch:'dm',routing:true}))
  }
}

const reads=new Map(), scheduled=new Map()
let stream, meDue=0, worldDue=0, lastOnline=0
export const readArchive=(path)=>read(path,true)
let roomVersion=0
async function read(path,optional=false) {
  if(S.guest&&path!=='world')return null
  const requestGeneration=generation,cacheKey=generation+'/'+path+(path.startsWith('messages?channel=room')?'/'+roomVersion:'')
  if(reads.has(cacheKey))return reads.get(cacheKey)
  const query=(async()=>{
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),27000)
    try {
      if(S.playing){
        const data=await pilot.resource(path)
        if(!data||requestGeneration!==generation)return null
        S.lastSuccess=Date.now();S.bad.delete(path)
        return {ok:true,data,observed_at:Date.now()/1000}
      }
      const resp=await fetch('/api/'+path,{method:'GET',cache:'no-store',credentials:'omit',signal:controller.signal,
        redirect:'error',referrerPolicy:'no-referrer'})
      if(!resp.ok)throw Error('status')
      const r=await resp.json()
      if(!r.ok)throw Error('data')
      if(requestGeneration!==generation)return null
      S.lastSuccess=Date.now()
      S.bad.delete(path)
      return r
    }catch{
      if(requestGeneration===generation&&!optional&&!path.startsWith('inspect'))S.bad.add(path)
      return null
    }finally{clearTimeout(timer);reads.delete(cacheKey)}
  })()
  reads.set(cacheKey,query)
  return query
}
function plan(key,ms,fn) {
  if(scheduled.has(key))return
  scheduled.set(key,setTimeout(()=>{scheduled.delete(key);if(!document.hidden)fn()},ms))
}
function known(a){
  if(!a)return
  if(a.id&&a.name)S.names.set(a.id,a.name)
  if(a.from_id&&a.from_name)S.names.set(a.from_id,a.from_name)
}
const queue=[], pending=new Set()
let pulling=false
export function peek(id){return S.detail.get(id)}
export async function inspect(id,ttl=120000){
  if(!/^[\w:-]{1,64}$/.test(id||''))return null
  if(Date.now()-(S.detailsAt.get(id)||0)<ttl)return peek(id)
  const v=await read('inspect?target='+encodeURIComponent(id))
  if(v){
    const data=v.data
    S.detail.set(id,data);S.detailsAt.set(id,v.observed_at*1000)
    known(data)
    for(const p of data.members||[]) {
      if(p.actor_id&&p.name)S.names.set(p.actor_id,p.name)
      else known(p)
    }
    if(S.detail.size>360){
      const old=S.detail.keys().next().value
      S.detail.delete(old);S.detailsAt.delete(old)
    }
    emit('detail',id)
    return data
  }
  return null
}
export function enqueue(ids,group='',ttl=180000) {
  if(S.guest)return
  for(const id of ids)if(id&&!pending.has(id)&&Date.now()-(S.detailsAt.get(id)||0)>=ttl){
    pending.add(id);queue.push({id,group,ttl})
  }
  if(!pulling)drain()
}
async function drain(){
  pulling=true
  while(queue.length){
    const {id,group,ttl}=queue.shift()
    if(!document.hidden&&(!group||S.panel===group||group==='nearby'&&people().some(p=>p.id===id))){
      await inspect(id,ttl)
      await new Promise(resolve=>setTimeout(resolve,group==='nearby'?2850:1400))
    }
    pending.delete(id)
  }
  pulling=false
}
const eventDate=e=>parseTime(e.result?.round_report?.at||e.ref?.round_report?.at)||Number(e.observed)||parseTime(e.created_at||e.at)||0
const ledger=new EventLedger()
const newest=(a,b)=>eventDate(b)-eventDate(a)||Number(b.id)-Number(a.id)
export function events(arr,live=false){
  // Private notification numbers and world event IDs can overlap. Real
  // message/round keys still join two views of the same receipt in the ledger.
  if(arr?.some(e=>e?._stream))arr=arr.map(e=>{
    if(!e?.id||!['dm','combat'].includes(e._stream))return e
    const {_stream,...row}=e
    return {...row,id:'notice/'+_stream+'/'+row.id}
  })
  const {rows,notices}=ledger.ingest(arr,live&&!document.hidden,newest)
  if(rows)S.events=rows
  if(arr?.length)emit('battleData',{events:arr,live})
  for(const [type,event] of notices)emit(type,event)
  if(rows)emit('history')
}
async function refreshWorld(){
  const v=await read('world')
  if(!v)return false
  const rollover=!!(S.epoch&&v.data.world_epoch&&S.epoch!==v.data.world_epoch)
  if(rollover){
    if(S.playing){
      stream?.close();stream=null;S.live=false
      const actor=pilot.current()
      if(actor)actor.cursor={epoch:v.data.world_epoch}
    }
    resetEpoch()
    Object.assign(S,{me:{},d:{},self:{},zone:'',readAt:0,fx:{},org:''})
    meDue=0
  }
  S.world=normalizeWorld(v.data);indexManualArt(S.world.manuals||[]);S.worldAt=v.observed_at*1000;S.epoch=S.world.world_epoch
  for(const p of [...S.world.actors||[],...S.world.orgs||[]])known(p)
  events(S.world.events)
  worldDue=Date.now()+30000
  emit('world')
  if(rollover){
    const run=generation
    if(!S.guest)await refreshMe()
    if(run!==generation)return false
    channels(true)
    if(S.initial)connect()
  }
  return true
}
function resetEpoch(){
  ledger.reset()
  indexManualArt([])
  generation++;roomVersion++;queue.length=0;pending.clear();archive=undefined;archiveKey='';directRoutes.clear();sampled.clear()
  for(const timer of scheduled.values())clearTimeout(timer)
  scheduled.clear()
  S.messages.clear();S.detail.clear();S.detailsAt.clear();S.names.clear();S.events=[];S.unread.clear()
  marketRequest++;S.marketKey='';S.marketState='';S.contractScope={};S.away='';S.contracts=null;S.marketPartial=false;emit('reset')
}
async function refreshMe(){
  const v=await read('me')
  if(!v||!v.data?.me?.id)return false
  const prev=S.zone, before=S.me, previous=S.d
  if(before.id&&before.id!==v.data.me.id){location.reload();return false}
  S.d=normalizeScene(v.data,previous);S.me=S.d.me
  const cap=S.me.qi_max??S.me.qi_cap??S.me.breakthrough_qi
  if(cap&&S.me.qi!=null&&!String(S.me.qi).includes('/'))S.me={...S.me,qi:S.me.qi+'/'+cap}
  S.self=S.d.me_detail||{}
  S.fx=S.self.active_effects||{};S.zone=S.d.zone.id
  S.readAt=v.observed_at*1000
  if(S.away===S.zone)S.away=''
  if(!before.id&&S.initial)loadChannel('dm',false)
  if(prev&&(prev!==S.zone||placeKey(previous)!==placeKey(S.d))){
    roomVersion++
    S.messages.delete('room')
    S.unread.delete('room')
    emit('moved',{prev,to:S.zone})
    loadChannel('room',false)
  }
  S.org=S.me.orgs?.some(o=>o.id===S.org)?S.org:S.me.orgs?.[0]?.id||''
  for(const x of [S.me,...here().people||[],...S.me.orgs||[]])known(x)
  for(const item of S.d.bag||[]) {
    if(S.detail.get(item.id)?.version!==item.v){
      S.detail.delete(item.id);S.detailsAt.delete(item.id)
    }
  }
  for(const [id,val] of Object.entries(S.d.bag_details||{})){
    if(val.version!=null&&val.version!==S.d.bag.find(x=>x.id===id)?.v)continue
    S.detail.set(id,val)
  }
  meDue=Date.now()+21000
  emit('me',{prev,before,previous})
  if(S.me.guarding&&here().people?.some(p=>p.id===S.me.guarding))enqueue([S.me.guarding],'nearby',60000)
  enqueue([S.d.zone.inside,...equipped().map(x=>x.id)],'',160000)
  return true
}
export async function refresh(force=false){
  if(S.syncing){if(force)S.repeatSync=true;return}
  const identity=S.identitySerial
  S.syncing=true
  try{
    await Promise.all([!S.guest&&(force||Date.now()>meDue)?refreshMe():true,force||Date.now()>worldDue?refreshWorld():true])
    if(identity!==S.identitySerial)return
    openMail()
    if(!S.initial&&(S.zone||S.world.zones)){
      S.initial=true
      if(!S.zone){S.away=Object.keys(S.world.zones)[0];toast(S.guest?'公开观景 · 按 M 游览山河':'未取得个人视角，暂览公开山河')}
      emit('ready')
      channels(true)
      if(!document.hidden)connect()
    }else if(!S.initial)emit('offline')
    emit('status')
  }finally{
    if(identity===S.identitySerial){
      S.syncing=false
      if(S.repeatSync){S.repeatSync=false;queueMicrotask(()=>refresh(true))}
    }
  }
}
let marketRequest=0
export async function contracts(scope=S.contractScope||{}){
  if(S.guest)return false
  const q=new URLSearchParams()
  if(scope.zone)q.set('zone',scope.zone)
  if(scope.place)q.set('place',scope.place)
  if(scope.mine)q.set('mine','1')
  const key=q.toString(),serial=++marketRequest
  if(key!==S.marketKey){
    S.contracts=null;S.marketPartial=false
    S.marketKey=key;S.contractScope={...scope}
  }
  S.marketState='loading'
  emit('contracts')
  const res=await read('contracts'+(key?'?'+key:''))
  if(serial!==marketRequest)return false
  if(res){
    S.contracts=res.data.contracts||[]
    S.marketPartial=!!res.data.partial
  }
  S.marketState=res?'ready':'error'
  emit('contracts')
  return !!res
}
export function channelKey(ch){return ch==='org'?'org#'+S.org:ch}
export async function loadChannel(ch,notify=true){
  if(S.guest)return
  if(ch==='events')return
  if(!['room','dm','board','org'].includes(ch)||ch==='org'&&!S.org)return
  if(ch==='dm'&&!S.me.id)return
  const key=channelKey(ch), room=roomVersion, requestGeneration=generation
  const res=await read('messages?channel='+ch+'&limit=50'+(ch==='org'?'&org_id='+encodeURIComponent(S.org):''))
  if(requestGeneration!==generation||ch==='room'&&room!==roomVersion||key!==channelKey(ch))return
  if(!res){
    emit('messages',{ch,failed:true});return
  }
  const oldRows=S.messages.get(key),old=new Set(oldRows?.map(m=>String(m.id)))
  const rows=(res.data.messages||[]).map(r=>normalizeMessage(r,S.me.id,ch)).sort((a,b)=>b.id-a.id)
  for(const r of rows)known(r)
  const fresh=rows.filter(m=>!old.has(String(m.id))&&m.id>(oldRows?.[0]?.id||0))
  if(ch==='dm'){
     if(res.data.world_epoch&&S.epoch&&res.data.world_epoch!==S.epoch)return
     S.messages.set(key,mergeDirect(oldRows||[],rows,directRoutes,S.me.id))
     rememberMail(rows)
   }
  else S.messages.set(key,[...rows,...(oldRows||[]).filter(m=>!rows.some(i=>String(i.id)===String(m.id)))].sort((a,b)=>b.id-a.id).slice(0,220))
  if(oldRows&&notify&&fresh.length){
    for(const m of fresh)if(!m.outgoing&&m.from_id!==S.me.id)
      S.unread.add(m.anonymous&&['board','dm'].includes(ch)?'anonymous_'+ch:key)
    if(ch==='dm')emit('directIncoming',fresh)
    for(const msg of fresh.slice(0,5).reverse())emit('message',{ch,msg})
  }
  emit('messages',{ch})
}
function channels(initial){
  if(S.guest)return
  ;['room','dm','board','org'].forEach((ch,i)=>plan('bulk-'+ch,450+i*1250,()=>loadChannel(ch,!initial)))
}
function instantMessage(e,ch){
  const mid=e.ref?.message_id
  // Unsigned rows use the official redacted envelope. No speaker inference.
  if(e.anonymous)return
  if(ch==='dm'){
    if(!S.me.id||e.actor_id!==S.me.id&&e.target_id!==S.me.id)return
    if(/^0\.8\./.test(S.world.version||''))rememberRoutes(e.actor_id,S.epoch,[[mid,e.target_id]])
  }
  if(!mid||!ugc(e.ugc)||ch==='room'&&e.zone_id!==S.zone)return
  if(ch==='org'&&(!S.org||e.ref?.org_id&&e.ref.org_id!==S.org||!e.ref?.org_id&&S.me.orgs?.length!==1))return
  const key=channelKey(ch),previous=S.messages.get(key)||[]
  if(previous.some(m=>String(m.id)===String(mid)))return
  const msg={id:mid,channel:ch,from_id:e.actor_id,from_name:e.from_name||e.sender_name||e.ugc.author_name||identity(e.actor_id),
    at:e.at,ugc:e.ugc,...(ch==='dm'?{target_id:e.target_id}:{}),
    ...(e.verified_owner===true?{verified_owner:true}:{})}
  if(ch==='dm'){
    S.messages.set(key,mergeDirect(previous,[msg],directRoutes,S.me.id))
    rememberMail([msg]);emit('directIncoming',[msg])
  }else S.messages.set(key,[msg,...previous].slice(0,220))
  if(ch!=='dm'||msg.from_id!==S.me.id)S.unread.add(key)
  emit('message',{ch,msg});emit('messages',{ch})
}
function planChannel(ch){
  const gen=generation
  plan('ch-'+ch,320,async()=>{
    // An in-flight manual mailbox read may predate this notification.
    // Let it finish before fetching the new mail, without a second poll.
    if(S.playing&&ch==='dm')await reads.get(gen+'/messages?channel=dm&limit=50')
    if(gen===generation&&!document.hidden&&(!S.playing||pilot.auto))loadChannel(ch)
  })
  if(!S.playing)plan('trailing-'+ch,10500,()=>loadChannel(ch))
}
function eventArrived(e){
  const ch=/^say_(room|dm|org|board)$/.exec(e.kind)?.[1]
  if(ch){
    if(ch==='dm'||!document.hidden)instantMessage(e,ch)
    if(ch==='org'&&S.panel==='roster'&&e.ref?.org_id!==S.org)plan('sampleCircles',2400,sampleCircles)
    planChannel(ch)
  }
  if(!S.playing&&!ch&&(e.actor_id===S.me.id||e.target_id===S.me.id||e.zone_id===S.zone))
    plan('refreshMe',Math.max(1300,S.readAt+14500-Date.now()),refreshMe)
  if(/contract|bid|auction/.test(e.kind)&&S.panel==='market')plan('contracts',32000,contracts)
  if(!S.playing&&/place|secret_realm|portal|org_/.test(e.kind))plan('world',Math.max(2000,S.worldAt+19200-Date.now()),refreshWorld)
}
function connect(){
  if(S.guest||stream||document.hidden)return
  if(S.playing){
    if(!pilot.auto||S.demo)return
    const gen=generation
    stream=pilot.stream(ev=>{
      if(gen!==generation)return
      S.live=ev!==null;emit('status')
      if(!ev)return
      if(ev.kind&&ev.id){events([ev],true);eventArrived(ev)}
      // The manual API reads mail directly, without the observer's 9 s
      // cache. A bare DM pulse needs one mailbox read, not a world sync.
      if(ev._stream==='dm'||ev.kind==='say_dm'){
        if(ev.kind!=='say_dm'||!ev.id)planChannel('dm')
        return
      }
      if(ev.kind||ev._stream==='combat'){
        const personal=ev.actor_id===S.me.id||ev.target_id===S.me.id||!ev.kind||/combat|ambush|attack|round/.test(ev.kind)
        const wait=personal?450:Math.max(1700,S.readAt+12000-Date.now())
        plan(personal?'pilotActive':'pilot',wait,()=>{
          const r=pilot.current()
          if(!r||!pilot.auto||gen!==generation||!personal&&Date.now()-S.readAt<7500)return
          r.force=true;refresh(true)
        })
      }
    })
    return
  }
  const channel=stream=new EventSource('/api/stream')
  const parse=(type,fn)=>channel.addEventListener(type,e=>{
    if(stream!==channel)return
    let obj
    try{obj=JSON.parse(e.data)}catch{return}
    if(obj)fn(obj)
  })
  parse('hello',h=>{
    S.live=!!h.connected
    if(!h.world_epoch||!S.epoch||h.world_epoch===S.epoch){
      rememberRoutes(h.actor_id,h.world_epoch,Object.entries(h.dm_routes||{}))
      events(h.recent)
    }
    emit('status')
  })
  parse('dm_route',e=>rememberRoutes(e.actor_id,e.world_epoch,[[e.message_id,e.target_id]]))
  parse('status',v=>{
    S.live=!!v.connected
    if(S.live){
      if(lastOnline&&Date.now()-lastOnline>15000)channels(false)
      lastOnline=Date.now()
    }
    if(v.world_epoch&&S.epoch&&S.epoch!==v.world_epoch){
      resetEpoch();S.epoch=v.world_epoch;refresh(true).then(()=>channels(true))
    }
    emit('status')
  })
  // Hints with no content are refreshes, never action or chat rows.
  // Coalesce with the existing cache windows even on a noisy stream.
  parse('refresh',({channel})=>{
    if(channel==='dm')planChannel('dm')
    else if(channel==='me'){
      plan('refreshMe',Math.max(1300,S.readAt+14500-Date.now()),refreshMe)
    }
  })
  parse('world_event',ev=>{events([ev],true);eventArrived(ev)})
  channel.onerror=()=>{if(stream===channel){S.live=false;emit('status')}}
}
// Discard every per-role cursor and delayed lookup before switching actors.
on('changeView',()=>{
  S.identitySerial=(S.identitySerial||0)+1
  stream?.close();stream=null
  queue.length=0;pending.clear()
  meDue=worldDue=lastOnline=0
  Object.assign(S,{me:{},world:{},d:{},self:{},fx:{},readAt:0,worldAt:0,epoch:'',initial:false,
    syncing:false,repeatSync:false,zone:'',away:'',live:false,org:'',lastSuccess:0,selected:'',first:false})
  S.bad.clear();S.seen.clear();resetEpoch()
  emit('status')
  refresh(true)
})
on('manualRefresh',({id,path,channel,paintOnly})=>{
  if(pilot.current()?.id!==id)return
  const r=pilot.current()
  if(!paintOnly){r.updated=0;r.force=true}
  refresh(true)
  if(path==='say'||path==='messages/read'){
    const ch=channel?.replace('anonymous_','')||'dm'
    loadChannel(ch,false)
  }
  if(path==='contract'||path==='trade')contracts()
})
on('manualStream',()=>{
  if(!S.playing)return
  stream?.close();stream=null;S.live=false
  if(pilot.auto){connect();refresh(true)}
  emit('status')
})
export function start(){
  refresh(true)
  let hideTimer, lastBatch=Date.now()
  // Observe only visible equipment. One passive lookup per interval, skip while reading.
  setInterval(()=>{
    if(document.hidden||S.playing&&!pilot.auto||!local()||S.panel||pulling||!document.getElementById('atlas').hidden)return
    const actor=people().find(p=>p.id!==S.me.id&&Date.now()-(S.detailsAt.get(p.id)||0)>240000)
    if(actor)enqueue([actor.id],'nearby',240000)
  },7400)
  setInterval(()=>{
    if(document.hidden||S.playing&&!pilot.auto)return
    refresh()
    if(Date.now()-lastBatch>(S.live?90000:39000)){
      channels(false);lastBatch=Date.now()
      if(S.panel==='market')contracts()
    }
  },5500)
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(hideTimer)
    if(document.hidden){
      hideTimer=setTimeout(()=>{stream?.close();stream=null;S.live=false},S.playing?0:45000)
    }else{
      if(S.playing&&!pilot.auto)return
      if(S.initial){connect();channels(false)}
      refresh(true)
    }
  })
  window.addEventListener('pagehide',()=>{stream?.close();stream=null})
  window.addEventListener('pageshow',e=>{if(e.persisted){connect();refresh(true)}})
}

// Roster reads are optional. Do not switch the selected channel, mark messages
// read, add a poller, or let a failed group query affect the main status light.
const sampled=new Map()
let sampling=false
export async function sampleCircles(){
  if(sampling||S.guest||!S.epoch||!S.me.id||S.panel!=='roster'||document.hidden)return
  const actor=S.me.id,epoch=S.epoch,gen=generation
  const live=()=>gen===generation&&actor===S.me.id&&epoch===S.epoch&&S.panel==='roster'&&!document.hidden
  const ids=(S.me.orgs||[]).map(o=>o.id).filter(id=>/^org_[\w-]{1,56}$/.test(id)&&!id.startsWith('org_npc_'))
  sampling=true
  try{
    let reads=0
    for(const id of ids){
      if(!live()||reads===6)break
      if(id===S.org||Date.now()-(sampled.get(id)||0)<180000)continue
      sampled.set(id,Date.now());reads++
      const v=await read('messages?channel=org&limit=50&org_id='+encodeURIComponent(id),true)
      if(!live()){sampled.delete(id);break}
      if(v?.data?.channel==='org'&&(!v.data.world_epoch||v.data.world_epoch===epoch)&&
        (!v.data.org_id||v.data.org_id===id)&&Array.isArray(v.data.messages)&&S.me.orgs?.some(o=>o.id===id)){
        const rows=v.data.messages.filter(m=>!m.anonymous&&m.channel==='org'&&(!m.org_id||m.org_id===id))
        for(const row of rows)known(row)
        emit('circleSample',{id,rows})
      }
      await new Promise(resolve=>setTimeout(resolve,2150))
    }
  }finally{sampling=false}
}
