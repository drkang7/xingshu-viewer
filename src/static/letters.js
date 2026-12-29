// Only a signed-in reader can bind a box. Never mix worlds, identities or views.
import {peerId,directPeer,UNSIGNED,letterEvidence} from './direct.js'

const str=v=>typeof v==='string'?v:''
const numeric=v=>/^[1-9]\d{0,19}$/.test(String(v))
const stamp=v=>typeof v==='number'&&Number.isFinite(v)?v:str(v)
let base
function database(){
  return base??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('xingshu.letters',1)
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('mail',{keyPath:['box','id']}).createIndex('box','box')
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=request.onblocked=()=>reject(Error('storage'))
  })
}
function clean(row,actor,spirit){
  if(!numeric(row?.id))return
  const id=String(row.id),at=stamp(row.at),anonymous=!!row.anonymous
  if(spirit){
    const mine=row.mine===true,hidden=anonymous&&!mine
    const peer=hidden?UNSIGNED:peerId(row.peer)
    if(!peer||peer===actor)return
    return {id,at,anonymous,peer,mine,name:hidden?'无名来信':str(row.name),text:str(row.text)}
  }
  const peer=directPeer(row,actor)
  if(!peer)return
  const hidden=peer===UNSIGNED
  const data=row.ugc,ugc=typeof data==='string'?data:
    typeof data?.text==='string'?{text:data.text}:{fenced:str(data?.fenced)}
  const from_id=hidden?'':row.outgoing===true?actor:peerId(row.from_id)
  const evidence=letterEvidence(row)
  return {id,at,anonymous,channel:'dm',from_id,from_name:hidden?'匿影来信':str(row.from_name),
    target_id:hidden?'':peerId(row.to_id)||peerId(row.target_id),to_name:hidden?'':str(row.to_name),
    ugc,summary:str(row.summary),...(evidence?{cited_evidence:evidence}:{})}
}
export function letterBox(actor,epoch,spirit=false,onError=()=>{}){
  const key=peerId(actor)&&epoch?JSON.stringify([spirit?'soul':'viewer',String(epoch),actor]):''
  const seen=new Map()
  let warned=false
  function failed(){if(!warned){warned=true;onError()}}
  async function read(){
    if(!key)return []
    try{
      const db=await database()
      const rows=await new Promise((resolve,reject)=>{
        const q=db.transaction('mail').objectStore('mail').index('box').getAll(key)
        q.onsuccess=()=>resolve(q.result)
        q.onerror=()=>reject(Error('storage'))
      })
      return rows.map(x=>clean(x.row,actor,spirit)).filter(Boolean).map(r=>{
        seen.set(r.id,JSON.stringify(r));return r
      })
    }catch{failed();return []}
  }
  async function save(rows){
    if(!key||!rows.length)return
    try{
      const db=await database(),changes=[]
      for(const item of rows){
        const row=clean(item,actor,spirit)
        if(!row)continue
        const encoded=JSON.stringify(row)
        if(encoded===seen.get(row.id))continue
        changes.push({box:key,id:row.id,row})
        seen.set(row.id,encoded)
      }
      if(!changes.length)return
      const tx=db.transaction('mail','readwrite')
      tx.onabort=()=>{seen.clear();failed()}
      const store=tx.objectStore('mail')
      for(const x of changes)store.put(x)
    }catch{seen.clear();failed()}
  }
  return {read,save}
}

export function mergeSoul(previous,incoming,actor){
  const map=new Map(previous.map(r=>[String(r.id),r]))
  for(const item of incoming){
    const row=clean(item,actor,true)
    if(!row)continue
    const old=map.get(row.id)
    if(old&&(row.peer!==old.peer||row.mine!==old.mine))continue
    if(old){
      row.name||=old.name;row.text||=old.text;row.at||=old.at
    }
    map.set(row.id,row)
  }
  return [...map.values()].sort((a,b)=>Number(BigInt(a.id)-BigInt(b.id)))
}
