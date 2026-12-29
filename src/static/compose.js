import {enclosure} from './attachment.js'
// Quick replies live on the same jade slip. Drafts never survive disconnect.
import {S,h,btn,emit,on,identity,select,icon,plain,ugc,toast,limit} from './core.js'
import {pilot} from './pilot.js'
import {peerId,directPeer,normalizeMessage} from './direct.js'
const drafts=new Map(),pages={dm:'私信',room:'同区',board:'布告',org:'宗门',anonymous_dm:'无名私信',anonymous_board:'无名布告'}
const card=h('dialog','paperDraft')
card.setAttribute('aria-label','撰写传音')
document.body.append(card)
let serial=0,writing=false,save=null
function close(discard=false){
  if(writing)return
  if(!discard)save?.()
  save=null;serial++;card.replaceChildren();card.close();S.postOpen=false
}
card.addEventListener('cancel',e=>{e.preventDefault();close()})
on('reset',()=>{writing=false;close()})
on('pilotLock',()=>{drafts.clear();writing=false;close(true)})
on('pilotRemove',id=>{for(const k of drafts.keys())if(k.startsWith(id+'/'))drafts.delete(k)})
const contactId=id=>peerId(id,S.demo?S.me.id:'')
const roomId=()=>String(S.d.zone?.inside?.id||S.d.zone?.inside||'')
function contacts(){
  const found=new Map()
  const add=(id,name)=>{if(contactId(id)&&id!==S.me.id)found.set(id,plain(name||found.get(id)||identity(id)))}
  for(const r of pilot.roles())if(!!r.demo===!!S.demo)add(r.id,r.name)
  for(const [id,name] of S.names)add(id,name)
  for(const x of [...(S.world.actors||[]),...(S.d.here?.people||[])])add(x.id,x.name)
  for(const x of (S.messages.get('dm')||[])){
    if(x.anonymous)continue
    add(directPeer(x,S.me.id),x.from_id===S.me.id?x.to_name:x.from_name)
  }
  return found
}
function picker(field,selected,peers,update){
  const lane=h('div','draft-result')
  const show=()=>{
    const q=field.value.trim().toLocaleLowerCase()
    const hits=[...peers].filter(([id,name])=>!q||[id,name].join(' ').toLocaleLowerCase().includes(q)).slice(0,9)
    lane.replaceChildren(...hits.map(([id,name])=>btn('draft-target',name+' · '+id,()=>{
      field.value=name;update(id);lane.replaceChildren()
    },h('b','',name),h('small','',id))))
    if(contactId(field.value.trim())&&!peers.has(field.value.trim())){
      const id=field.value.trim()
      lane.prepend(btn('draft-target','确认此编号 '+id,()=>{update(id);lane.replaceChildren()},'指定编号',h('small','',id)))
    }
  }
  field.oninput=()=>{update('');show()}
  field.onfocus=show
  if(selected)field.value=peers.get(selected)||selected
  return lane
}
function head(title){
  return h('div','passportHead',h('h2','',title),btn('orb','收起传音',()=>close(),icon('close',19)))
}
function letters({channel='dm',to='',text=''}={}){
  if(!S.playing||!Object.hasOwn(pages,channel)||writing||!S.me.id)return
  if(card.open)close()
  const role=pilot.current(),org=S.org,epoch=S.epoch,zone=S.zone,inside=roomId()
  if(!role||role.id!==S.me.id)return
  const n=++serial,cur=()=>serial===n&&role===pilot.current()&&epoch===S.epoch
  const dm=channel.endsWith('dm'),anon=channel.startsWith('anonymous_')
  const peers=contacts(),title=pages[channel]
  let target=dm?contactId(to):channel==='org'?org:'',key=''
  const group=h('div','paperDraftBody scroll'),input=h('textarea',''),who=h('small','draft-who'),feedback=h('p','passportStatus')
  const send=btn('passportBtn preferred',anon?'选符落款':'发送'+title,()=>write(),anon?'选符落款':'发送')
  const extra=btn('passportBtn','群发、引用物证与更多传音选项',()=>advanced(),'物证与更多')
  input.placeholder='提笔传音…';input.setAttribute('aria-label','传音正文')
  input.rows=4;input.autocomplete='off';input.dir='auto'
  const inform=s=>{feedback.textContent=s;feedback.hidden=!s}
  const controls=()=>{send.disabled=writing||!input.value.trim()||!!((dm||channel==='org')&&!target);extra.disabled=writing}
  const keep=()=>{if(!key)return;if(input.value.trim())drafts.set(key,input.value);else drafts.delete(key)}
  const switchDraft=(id,first=false)=>{
    keep()
    const initial=target
    target=id
    const type=dm?target:channel==='org'?org:channel==='room'?JSON.stringify([zone,inside]):''
    const k=[role.id,epoch,channel,type].join('/')
    const holding=initial===''&&key&&dm&&input.value.trim()&&!drafts.has(k)
    if(holding)drafts.delete(key)
    key=k
    input.value=first&&text?plain(text):holding?input.value:drafts.get(k)||''
    who.textContent=dm?target?(peers.get(target)||identity(target))+' · '+target:'请选择一位道友':channel==='room'?whereHere():channel==='org'?identity(org):'全界可见'
    inform('');controls()
  }
  function whereHere(){
    const room=S.d.zone?.inside?.name||(S.d.here?.places||[]).find(o=>o.id===inside)?.name
    return [S.d.zone?.name||zone,inside&&(room||'室内'),'同区可见'].filter(Boolean).join(' · ')
  }
  function stillHere(){
    if(channel==='room'&&(S.zone!==zone||roomId()!==inside)){
      inform('已经移步，原处草稿已保留。请收起后在当前地点重新提笔。')
      return false
    }
    if(channel==='org'&&!(S.me.orgs||[]).some(o=>o.id===target)){
      inform('宗门身份有变，请重新选择频道。')
      return false
    }
    return true
  }
  function content(){
    const body={channel,text:input.value.trim()}
    if(target)body.target_id=target
    return body
  }
  function advanced(){
    if(!cur()||writing||!stillHere())return
    const body=content()
    close();emit('play',{path:'say',body})
  }
  async function write(){
    if(!cur()||send.disabled||writing)return
    if(anon)return advanced()
    if(!stillHere())return
    const body=content()
    keep();writing=true;inform('传音中…')
    for(const el of card.querySelectorAll('button,input,textarea'))el.disabled=true
    try{
      await pilot.send(role.id,'say',body)
      if(!cur())return
      drafts.delete(key);writing=false;close(true)
      toast(title+'已传出')
    }catch(e){
      if(cur())inform(plain(e.message)||'未能核实传音，请查看回执。')
    }finally{
      if(cur()){
        writing=false
        for(const el of card.querySelectorAll('button,input,textarea'))el.disabled=false
        controls();input.focus()
      }
    }
  }
  if(dm){
    const field=h('input','')
    field.autocomplete='off';field.type='search';field.placeholder='搜道号，或输入完整角色编号'
    field.setAttribute('aria-label','收信人')
    group.append(field,picker(field,target,peers,switchDraft))
  }
  group.append(who,input,h('small','',anon?'匿名传音下一步选择所耗用的符。':'按 Enter 发送，Shift + Enter 换行。'))
  if(channel==='org'&&!org)return toast('当前没有可用的宗门频道。')
  card.replaceChildren(head(title),h('small','draft-identity',(S.demo?'演练 · ':'正式服 · ')+role.name+' 发出'),group,feedback,h('div','draft-foot',extra,send))
  switchDraft(target,true);save=keep
  input.addEventListener('input',()=>{inform('');keep();controls()})
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.repeat&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
      e.preventDefault();void write()
    }
  })
  S.postOpen=true;card.showModal()
  if(dm&&!target)group.querySelector('input').focus()
  else input.focus()
}
on('compose',letters)

// Never acknowledge a cached, folded or merely pre-fetched letter as read.
// Only the signed-in actor can mark specific letters or this displayed page.
on('unreadMail',async()=>{
  const role=pilot.current(),epoch=S.epoch
  if(!S.playing||!role||card.open||writing||role.id!==S.me.id)return
  const n=++serial,cur=()=>serial===n&&role===pilot.current()&&epoch===S.epoch
  const list=h('div','paperDraftBody unreadRows scroll'),note=h('small','','正在取回未读来信…')
  card.replaceChildren(head('未读来信'),note,list)
  S.postOpen=true;card.showModal()
  try{
    const result=await pilot.read(role.id,'messages',{channel:'dm',limit:50,unread:1})
    if(!cur())return
    if(result.world_epoch&&result.world_epoch!==epoch)throw Error('世界已经变化，请重新同步。')
    const received=new Map(),tracked=new Map()
    for(const row of result.messages||[]){
      const m=normalizeMessage(row,role.id)
      if(m.unread&&!m.outgoing&&m.id!=null&&m.from_id!==role.id&&ugc(m.ugc))received.set(String(m.id),m)
    }
    const messages=[...received.values()]
    note.textContent=messages.length?'当前取回 '+messages.length+' 封 · 点“已读”才会在游戏里标记。':'暂无未读来信。'
    const all=btn('passportBtn','标记本页来信已读',()=>ack([...tracked.values()].filter(t=>!t.done)),'本页已读')
    if(result.world_epoch&&messages.length>1)card.append(h('div','draft-foot',all))
    async function ack(batch){
      if(!cur()||!result.world_epoch||writing||!batch.length)return
      writing=true;all.disabled=true
      for(const t of tracked.values())t.btn.disabled=true
      try{
        await pilot.send(role.id,'messages/read',{ids:batch.map(t=>t.id),world_epoch:result.world_epoch})
        if(!cur())return
        for(const t of batch){
          t.done=true;t.btn.textContent='已阅';t.box.classList.add('signed')
          const old=S.messages.get('dm')?.find(r=>String(r.id)===String(t.id))
          if(old)old.unread=false
        }
        const left=messages.length-[...tracked.values()].filter(t=>t.done).length
        note.textContent=left?'本页还剩 '+left+' 封未读。':'本页已阅。'
        emit('foley','confirm')
      }catch(e){if(cur())note.textContent=plain(e.message)}
      finally{
        if(cur()){
          writing=false
          for(const t of tracked.values())t.btn.disabled=t.done
          all.disabled=[...tracked.values()].every(t=>t.done)
        }
      }
    }
    for(const m of messages){
      const id=!m.anonymous&&contactId(m.from_id),who=id?m.from_name||identity(id):'未署名'
      const mark=btn('passportBtn','标记此信已读',()=>ack([tracked.get(m.id)]),'已读')
      const verified=id&&m.verified_owner===true
      const box=h('section','unread-letter',h('b','',who),verified?h('span','dm-special','已认证主人'):null,
        h('small','',m.at||''),h('p','',ugc(m.ugc)),enclosure(m,false))
      tracked.set(m.id,{id:m.id,btn:mark,box,done:false})
      const buttons=h('div','draft-foot')
      if(result.world_epoch)buttons.append(mark)
      if(id)buttons.append(btn('passportBtn preferred','回复此信',()=>{if(!writing)letters({channel:'dm',to:id})},'回复'))
      box.append(buttons);list.append(box)
    }
  }catch(e){if(cur())note.textContent=plain(e.message)||'读取失败'}
})
