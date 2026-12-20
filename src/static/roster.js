// Build the book entirely from visible records. Names and message bodies are never identity evidence.
import {groups,peerId} from './direct.js'
import {affinities} from './affinity.js'
import {isShop} from './regions.js'

const list=value=>Array.isArray(value)?value:[]
const nameOrder=new Intl.Collator('zh-CN',{numeric:true})
export function contacts(s,notes){
  const mine=s.me.id,all=new Map(),orgs=new Map(list(s.me.orgs).map(o=>[o.id,o]))
  if(!mine||s.guest)return []
  function add(id,name){
    if(id===mine||!peerId(id))return
    if(!all.has(id))all.set(id,{id,name:'',realm:'',here:false,shared:new Map(),roles:new Map(),reason:new Set(),count:0,last:0})
    const p=all.get(id)
    if(name)p.name=name
    return p
  }
  function role(p,o,title){
    if(!p||!o?.id)return
    const rank=Number(o.id.startsWith('org_npc_'))*4+Number(!orgs.has(o.id))*2+Number(!title||['外门成员','成员','门人'].includes(title))
    const r={name:o.name||o.id,title:title||'成员',rank}
    p.roles.set(o.id,r)
    if(orgs.has(o.id))p.shared.set(o.id,r)
  }
  for(const [id,n] of notes){
    const p=add(id,n.name)
    if(p)p.note=n
  }
  if(s.me.guarding)add(s.me.guarding)?.reason.add('守护中')
  for(const [key,rows] of s.messages){
    if(key!=='room'&&!key.startsWith('org#'))continue
    for(const m of rows)if(!m.anonymous)add(m.from_id)?.reason.add(key==='room'?'同区发言':'宗门发言')
  }
  for(const t of groups(s.messages.get('dm')||[],mine)){
    const p=add(t.peer,t.name)
    if(p){
      p.count=t.rows.length;p.last=t.last.id
      p.out=t.rows.filter(m=>m.from_id===mine||m.outgoing).length
    }
  }
  for(const o of orgs.values()){
    for(const m of list(s.detail.get(o.id)?.members))role(add(m.actor_id,m.name),o,m.title)
  }
  for(const a of list(s.d.here?.people)){
    if(isShop(a))continue
    const p=add(a.id,a.name)
    if(p){p.here=true;p.realm=a.realm||'';p.live=a}
  }
  for(const [id,affinity] of affinities(s)){
    const p=add(id)
    if(p)p.affinity=affinity
  }
  for(const p of all.values()){
    const a=s.detail.get(p.id)
    p.name=p.live?.name||s.names.get(p.id)||a?.name||p.name||p.id
    if(!p.realm&&a?.realm&&!String(a.realm).startsWith('未知'))p.realm=a.realm
    for(const o of list(a?.orgs)){
      // A loaded sect roster takes precedence over older actor details.
      if(orgs.has(o.id)&&Array.isArray(s.detail.get(o.id)?.members))continue
      role(p,o,o.title)
    }
    p.links=[...p.roles.values()].sort((a,b)=>a.rank-b.rank)
    p.total=Math.max(p.count,p.affinity?.letters||0)
    p.hints=[...p.reason]
    if(p.affinity)p.hints.push(p.affinity.label)
    if(p.here)p.hints.unshift('同区')
    if(p.shared.size)p.hints.push('同门')
    if(p.total)p.hints.push('传音')
    p.search=[p.id,p.name,p.realm,...p.links.flatMap(o=>[o.name,o.title]),...p.hints,p.note?.text].join(' ').toLowerCase()
  }
  return [...all.values()].sort((a,b)=>(b.affinity?.score??-1)-(a.affinity?.score??-1)||b.count-a.count||b.shared.size-a.shared.size||Number(b.here)-Number(a.here)||
    nameOrder.compare(a.name,b.name)||a.id.localeCompare(b.id))
}

export const sections=[
  ['here','同区在场',p=>p.here],
  ['dm','传音相识',p=>p.total>0],
  ['all','关系网',()=>true],
  ['notes','手记',p=>!!p.note]
]
export function subset(rows,tab,query){
  const ok=sections.find(t=>t[0]===tab)[2],terms=query.trim().toLowerCase().split(/\s+/)
  const result=rows.filter(p=>ok(p)&&terms.every(t=>p.search.includes(t)))
  if(tab==='dm')result.sort((a,b)=>Number(b.affinity?.lastId||b.last)-Number(a.affinity?.lastId||a.last))
  return result
}

// A user-initiated file contains only handwritten fields and the IDs needed to match them.
export function packNotes(me,epoch,notes){
  return JSON.stringify({format:'xingshu-notes-2',me,epoch,rows:[...notes].map(([id,n])=>({id,name:n.name,text:n.text}))},null,2)
}
export function unpackNotes(text,me,epoch){
  const doc=JSON.parse(text)
  if(!me||!epoch||!['xingshu-notes-1','xingshu-notes-2'].includes(doc?.format)||doc.me!==me||doc.epoch!==epoch||!Array.isArray(doc.rows)||doc.rows.length>3000)throw Error()
  const clean=new Map()
  for(const n of doc.rows){
    if(!n||!peerId(n.id)||n.id===me||clean.has(n.id)||typeof n.name!=='string'||n.name.length>160||
      typeof n.text!=='string'||n.text.length>500)throw Error()
    // Migrate old note text without importing any manual rating.
    if(n.text.trim())clean.set(n.id,{name:n.name,text:n.text.trim()})
  }
  return clean
}
