import {pilot} from './pilot.js'
import {h,btn,S,emit,plain,ugc,toast} from './core.js'
import {letterEvidence,evidenceDraft} from './direct.js'

// A citation is part of the letter. It need not be in the reader's bag.
// Render only the citation fields in the envelope, never decode UGC into attributes.
export function enclosure(r,allowReply=true){
  const obj=letterEvidence(r)
  if(!obj)return null
  const eid=obj.id
  const w=h('details','slipEvidence')
  const name=ugc(obj.name_ugc||obj.name)||'随信物证'
  const summary=h('summary','',name)
  const content=h('div','slipDetails',h('small','',plain(eid)))
  for(const [k,v] of [['种类',obj.kind],['时间',obj.at||obj.created_at],['地点',obj.zone_name],
    ['所记',ugc(obj.note_ugc||obj.note||obj.description||obj.summary||obj.text)]]){
    if(typeof v==='string'&&v.trim())content.append(h('div','',h('span','',k+'　'),v))
  }
  if(!r.anonymous&&r.from_id)content.append(h('small','','来信署名 · ',r.from_name||r.from_id))
  const role=pilot.current(),epoch=S.epoch
  const body=allowReply&&S.playing&&role&&role.id===S.me.id&&evidenceDraft(r,role.id,S.org)
  if(body){
    const anonymous=body.channel.startsWith('anonymous_')
    const label=anonymous?'匿名引用物证拟稿':'引用物证拟稿'
    if(body.channel==='anonymous_dm'&&!body.target_id)content.append(h('small','','来信未署名，只能另选收信人转引。'))
    content.append(btn('text-action',label,()=>{
      if(role!==pilot.current()||epoch!==S.epoch||!S.playing)return
      emit('play',{path:'say',body})
    }))
  }
  w.append(summary,content)
  w.onclick=e=>e.stopPropagation()
  return w
}

// The browser red dot and an upstream read receipt have separate lifetimes.
export function signThread(rows,single=false){
  if(!S.playing||!S.epoch)return null
  const role=pilot.current(),epoch=S.epoch
  if(!role||role.id!==S.me.id)return null
  const ids=[...new Map(rows.filter(m=>m.id!=null&&m.unread&&!m.recovered&&!m.outgoing&&m.from_id!==role.id&&ugc(m.ugc)).map(m=>[String(m.id),m.id])).values()].slice(-50)
  if(!ids.length)return null
  const active=()=>pilot.current()===role&&S.epoch===epoch
  const button=btn('post-switch threadSign',single?'在游戏中标记这封来信已读':'在游戏中标记本对话的 '+ids.length+' 封来信已读',async()=>{
    if(!active()||button.disabled)return
    button.disabled=true
    try{
      await pilot.send(role.id,'messages/read',{ids,world_epoch:epoch})
      if(!active())return
      const done=new Set(ids.map(String))
      for(const m of [...rows,...(S.messages.get('dm')||[])])if(done.has(String(m.id)))m.unread=false
      emit('messages',{ch:'dm'})
      emit('foley','confirm')
      toast('已在'+(S.demo?'演练':'游戏')+'中标记 '+ids.length+' 封来信')
    }catch(e){if(active()){button.disabled=false;toast(plain(e.message))}}
  },single?'标为已读':'已读 '+ids.length)
  return button
}
