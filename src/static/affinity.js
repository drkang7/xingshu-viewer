// Observable rapport only. Nothing here can change a game relationship.
// In-memory view of the local metadata archive. Message bodies stay in the chat viewer.
import {peerId,directPeer} from './direct.js'
const minute=60000,day=1440*minute,offset=480*minute
const states=new WeakMap()
const settlements=new Set(['trade_settled','contract_settled'])
const signedId=x=>/^\d{1,20}$/.test(String(x))&&Number(x)>0?String(x):''
const sat=(max,n,k)=>Math.round(max*(1-Math.exp(-n/k)))
const byTime=(a,b)=>a.at-b.at||Number(a.id)-Number(b.id)
const dayOf=t=>Math.floor((t+offset)/day)

function timestamp(value,now){
  if(Number.isFinite(value))return value<1e12?value*1000:value
  const v=String(value??'')
  if(/^\d\d:\d\d(:\d\d)?$/.test(v)){
    const [h,m,s=0]=v.split(':').map(Number)
    if(h>23||m>59||s>59)return NaN
    const t=dayOf(now)*day-offset+(h*60+m)*minute+s*1000
    return t>now+2*minute?t-day:t
  }
  if(!/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(v))return NaN
  return Date.parse(v.replace(' ','T')+(/([+-]\d\d:?\d\d|Z)$/.test(v)?'':'+08:00'))
}
// Equality hint for burst suppression only. Text, names and mentions never identify a player.
function repeatedText(row){
  const raw=row.ugc?.text??row.ugc?.fenced
  if(typeof raw!=='string')return 0
  const clean=raw.slice(0,2048).replace(/⟦\/?ugc [^⟧]*⟧/g,'').replace(/[\s\p{P}\u200b-\u200f]/gu,'').toLowerCase()
  let h=5381
  for(let i=0;i<clean.length;i++)h=(Math.imul(h,33)^clean.charCodeAt(i))>>>0
  return h||1
}
function ledger(s){
  const me=s.me?.id,epoch=s.epoch
  if(!me||s.guest){states.delete(s);return}
  let book=states.get(s)
  if(!book||book.me!==me||book.epoch!==epoch){
    book={me,epoch,dm:new Map(),talk:new Map(),acts:new Map(),after:0,checked:0,status:'loading'}
    states.set(s,book)
  }
  return book
}
// Historical counts restore a contact only, never a made-up message.
 export function pastCorrespondents(s){
   const book=ledger(s),rows=new Map()
   if(book)for(const r of book.dm.values()){
     if(!r.saved)continue
     const id=r.from===book.me?r.to:r.from
     if(!rows.has(id))rows.set(id,{peer:id,rows:[],count:0,lastId:0})
     const t=rows.get(id);t.count++;t.lastId=Math.max(t.lastId,Number(r.id))
   }
   return [...rows.values()].sort((a,b)=>b.lastId-a.lastId)
 }
 export function resetEvidence(s){states.delete(s)}

// Database rows arrive in sequence order. Replays and more precise receipts
// replace a single identity, exactly as the realtime path does.
export function applyHistory(s,page){
  const b=ledger(s)
  if(!b||!b.epoch||page?.world_epoch!==b.epoch||page.actor_id!==b.me||!Array.isArray(page.rows))return false
  for(const row of page.rows){
    if(!Array.isArray(row)||row.length!==8)return false
    const [seq,kind,id,from,to,room,at,fp]=row
    if(!Number.isSafeInteger(seq)||seq<1||!Number.isFinite(at)||!peerId(from)||!id)return false
    if(seq<=b.after)continue
    b.after=seq
    const item={id,from,at,fp,saved:true,dated:true}
    if(kind==='say_org'||kind==='say_room'){
      const ch=kind.slice(4)
      if(room&&signedId(id))b.talk.set(ch+':'+id,{...item,room:ch+':'+room})
    }else if(peerId(to)&&from!==to&&(from===b.me||to===b.me)){
      if(kind==='say_dm'&&signedId(id))b.dm.set(String(id),{...item,to})
      else if(kind==='face_give'||settlements.has(kind))b.acts.set(kind+':'+id,{...item,to,kind})
    }
  }
  return true
}
export const archiveStatus=s=>states.get(s)?.status||'loading'
export async function hydrate(s,read){
  const b=ledger(s)
  if(!b?.epoch||b.busy||Date.now()-b.checked<15000)return false
  b.busy=true
  try{
    let next
    do{
      const start=b.after
      const result=await read('affinity?after='+start,true)
      if(states.get(s)!==b||s.me.id!==b.me||s.epoch!==b.epoch)return false
      if(!applyHistory(s,result?.data)||!result.data.ok)throw Error()
      next=result.data.more
      if(next&&start===b.after)throw Error()
    }while(next)
    b.status='saved'
  }catch{b.status='offline'}
  finally{b.busy=false;b.checked=Date.now()}
  return true
}
function remember(table,key,item,now){
  if(!Number.isFinite(item.at)||item.at>now+2*minute||now-item.at>14*day)return
  const prev=table.get(key)
  if(prev){
    if(prev.from!==item.from||prev.to!==item.to||prev.room!==item.room)return
    if(item.dated&&!prev.dated&&!prev.saved)table.set(key,item)
    return
  }
  table.set(key,item)
  if(table.size>2048&&table.size%128===1){
    const oldest=[...table].filter(([,v])=>!v.saved).sort((a,b)=>a[1].at-b[1].at).slice(0,-2048)
    for(const [k] of oldest)table.delete(k)
  }
}
function message(book,row,ch,room,now){
  const id=signedId(row?.id)
  if(!id||row.channel!==ch||row.anonymous||ch==='org'&&row.org_id&&row.org_id!==room)return
  const from=peerId(row.from_id),me=book.me
  if(!from||row.outgoing&&from!==me)return
  const prev=ch==='dm'?book.dm.get(id):book.talk.get(ch+':'+id)
  const dated=/^\d{4}-/.test(row.at)
  if(prev&&(prev.dated||!dated))return
  const item={id,from,at:timestamp(row.at,now),dated,fp:repeatedText(row)}
  if(ch==='dm'){
    const peer=peerId(directPeer(row,me))
    if(!peer||peer===me)return
    remember(book.dm,id,{...item,to:from===me?peer:me},now)
  }else if((ch==='room'||ch==='org')&&room){
    remember(book.talk,ch+':'+id,{...item,room:ch+':'+room},now)
  }
}
export function observeOrg(s,org,rows,now=Date.now()){
  const b=ledger(s)
  if(!b||!s.me.orgs?.some(o=>o.id===org))return
  for(const m of rows)message(b,m,'org',org,now)
}
function event(b,e,now){
  const id=signedId(e?.id),ref=e?.ref||{}
  if(!id||e.anonymous||ref.anonymous)return
  const ch=/^say_(dm|org|room)$/.exec(e.kind)?.[1]
  if(ch){
    message(b,{channel:ch,id:ref.message_id,from_id:e.actor_id,target_id:e.target_id,at:e.at,ugc:e.ugc},
      ch,ch==='org'?ref.org_id:e.zone_id,now)
    return
  }
  const kind=e.kind
  if(kind!=='face_give'&&!settlements.has(kind))return
  const from=peerId(e.actor_id),to=peerId(e.target_id)
  if(!from||!to||from===to||from!==b.me&&to!==b.me)return
  const refId=kind==='trade_settled'?ref.trade_id:kind==='contract_settled'?ref.contract_id:null
  remember(b.acts,kind+':'+(refId||id),{id,kind,from,to,at:timestamp(e.at,now),dated:/^\d{4}-/.test(e.at)},now)
}
export function observe(s,now=Date.now()){
  const b=ledger(s)
  if(!b)return
  for(const [key,rows] of s.messages){
    if(key==='dm'||key==='room')for(const row of rows)message(b,row,key,s.zone,now)
    else if(key.startsWith('org#'))observeOrg(s,key.slice(4),rows,now)
  }
  for(const e of s.events||[])event(b,e,now)
  return b
}
function distinct(rows){
  const seen=new Map()
  return rows.sort(byTime).filter(r=>{
    if(!r.fp)return true
    const key=r.from+':'+r.fp,last=seen.get(key)
    seen.set(key,r.at)
    return last==null||r.at-last>=15*minute
  })
}
function accumulate(map,key,r){
  if(!map.has(key))map.set(key,[])
  map.get(key).push(r)
}
// Require a return turn involving the two specific players. In a small group
// an interleaving speaker is allowed, but a silent witness never earns credit.
function circle(rows,me,find,weight){
  let turns=[]
  function end(){
    if(turns.length<3)return
    const actors=new Set(turns.map(t=>t.from))
    if(actors.size>6||!actors.has(me))return
    const met=new Set()
    for(let i=2;i<turns.length;i++){
      const who=turns[i].from
      for(let j=i-2;j>=Math.max(0,i-4);j--){
        if(turns[j].from!==who)continue
        for(const speaker of [turns[j+1].from,turns[i-1].from]){
          if(who===me||speaker===me)met.add(who===me?speaker:who)
        }
        break
      }
    }
    for(const peer of met){
      if(peer===me)continue
      const f=find(peer),multi=actors.size>2
      if(multi)f.multi++
      else f.pair++
      f.publicWeight+=weight(turns.at(-1))*(multi ? .55 : 1)
    }
  }
  for(const r of distinct(rows)){
    const last=turns.at(-1)
    if(last&&(r.at-last.at>5*minute||r.at-turns[0].at>10*minute)){end();turns=[]}
    if(turns.at(-1)?.from!==r.from)turns.push(r)
  }
  end()
}
function letters(f,me,weight){
  const rows=distinct(f.letters),days=new Map()
  let last,exchanges=0,sessions=0,limit=0
  for(const r of rows){
    const date=dayOf(r.at),mask=days.get(date)||0
    days.set(date,mask|(r.from===me?1:2))
    if(last&&last.from!==r.from&&r.at-last.at<=12*60*minute){
      f.turns++
      const start=!limit||r.at>=limit
      if(start){sessions+=weight(r);limit=r.at+30*minute}
      exchanges+=weight(r)*(r.at-last.at>90*minute ? .55 : 1)
    }
    last=r
  }
  const activeDays=[...days].filter(([,mask])=>mask===3)
  const continuity=activeDays.reduce((sum,[d])=>sum+weight({at:d*day-offset+day}),0)
  if(!f.turns)return 0
  // A flurry in one sitting has a lower ceiling than regular conversations.
  f.days=activeDays.length
  return sat(17,exchanges,5)+sat(10,sessions,3)+sat(9,Math.max(0,continuity-1),2)
}
function estimate(f,me,weight){
  const dialog=letters(f,me,weight)
  const parts=[]
  const part=(label,value)=>parts.push({label,value})
  if(f.letters.length){
    const out=f.letters.filter(r=>r.from===me).length
    part('传音收 '+(f.letters.length-out)+' · 发 '+out+' · 有效接话 '+f.turns+' 次',dialog)
  }
  if(f.pair||f.multi)part('同区或宗门对谈 '+f.pair+' 场 · 多人 '+f.multi+' 场',sat(9,f.publicWeight,3))
  if(f.incoming||f.outgoing){
    const w=Math.min(f.given,f.received)
    part('当面收礼 '+f.incoming+' · 赠礼 '+f.outgoing+' 次',sat(6,f.given+f.received,1.4)+sat(9,w,1.2))
  }
  if(f.trades)part('已完成交易或契约 '+f.trades+' 笔',sat(6,f.tradeWeight,2.2))
  if(f.guard)part(f.mutual?'互护 · 小周天生效':'我方正在守护',f.mutual?15:4)
  if(f.feud)part('有效血仇 · '+(f.trapOnly?'涉及机关':'涉及冲突'),f.trapOnly?-12:-30)
  const total=parts.reduce((n,x)=>n+x.value,50)
  const score=Math.max(0,Math.min(100,total))
  const label=f.feud?'存在冲突':f.mutual?'互护中':f.days>=2?'多日往来':f.turns>=4?'多轮往来':
    f.turns||f.incoming&&f.outgoing?'双向往来':f.trades?'有过合作':f.pair||f.multi?'共同交谈':'仅见单向'
  return {score,label,parts,total,letters:f.letters.length,lastId:f.letters.at(-1)?.id||0}
}

export function affinities(s,now=Date.now()){
  const b=observe(s,now),scores=new Map()
  if(!b)return scores
  const facts=new Map(),me=b.me
  const weight=r=>.18+.82*2**(-Math.max(0,now-r.at)/(4*day))
  const valid=r=>r.at<=now+2*minute&&(r.saved||now-r.at<=14*day)
  function find(id){
    if(!facts.has(id))facts.set(id,{letters:[],turns:0,days:0,pair:0,multi:0,publicWeight:0,
      incoming:0,outgoing:0,given:0,received:0,trades:0,tradeWeight:0})
    return facts.get(id)
  }
  for(const r of b.dm.values())if(valid(r))find(r.from===me?r.to:r.from).letters.push(r)
  const rooms=new Map()
  for(const r of b.talk.values())if(valid(r))accumulate(rooms,r.room,r)
  for(const rows of rooms.values())circle(rows,me,find,weight)
  const batches=new Map()
  for(const r of [...b.acts.values()].filter(valid).sort(byTime)){
    const outgoing=r.from===me,id=outgoing?r.to:r.from,f=find(id)
    const kind=r.kind==='face_give'?(outgoing?'give':'receive'):'trade'
    const key=id+':'+kind,prev=batches.get(key)
    const w=prev!=null&&r.at-prev<10*minute?0:weight(r)
    batches.set(key,r.at)
    if(kind==='give'){f.outgoing++;f.given+=w}
    else if(kind==='receive'){f.incoming++;f.received+=w}
    else{f.trades++;f.tradeWeight+=w}
  }
  const guard=peerId(s.me.guarding)
  if(guard&&guard!==me){
    const f=find(guard);f.guard=true
    f.mutual=!!s.d?.here?.people?.some(a=>a.id===guard)&&Array.isArray(s.fx?.resonance)&&s.fx.resonance.some(x=>typeof x==='string'&&x.includes('小周天'))
  }
  for(const x of Array.isArray(s.self?.active_feuds)?s.self.active_feuds:[]){
    if(!peerId(x?.other_id)||x.other_id===me)continue
    const f=find(x.other_id)
    f.trapOnly=(!f.feud||f.trapOnly)&&x.reason==='trap_triggered';f.feud=true
  }
  for(const [id,f] of facts)scores.set(id,estimate(f,me,weight))
  return scores
}
