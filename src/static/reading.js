// Message windows roll over. A pixel offset alone stops pointing at the
// same line when older rows expire or a new post is inserted above it.
export function atEnd(list,top=false){
  return (top?list.scrollTop:list.scrollHeight-list.clientHeight-list.scrollTop)<=2
}

export function anchor(list){
  const start=list.getBoundingClientRect().top
  for(const el of list.children){
    if(!el.dataset.mid)continue
    const r=el.getBoundingClientRect()
    if(r.bottom>start)return {mid:el.dataset.mid,offset:r.top-start}
  }
}

export function restore(list,mark,fallback){
  const row=mark&&Array.from(list.children).find(el=>el.dataset.mid===mark.mid)
  if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-mark.offset
  else list.scrollTop=fallback
}

export function reading(list,jump,top=false){
  const arrow=top?' ↑':' ↓'
  let pending,latest='',fresh=false
  function update(){
    const live=atEnd(list,top)
    if(live){
      fresh=false
      if(pending)show(pending.rows,pending.id,false)
    }
    jump.hidden=live
    jump.textContent=(fresh?'有新消息':'回到最新')+arrow
  }
  function show(rows,id,keep){
    const off=keep&&!atEnd(list,top)
    const mark=off&&anchor(list),y=list.scrollTop
    if(off&&latest&&id&&latest!==id)fresh=true
    latest=id
    // Do not throw away the page under the reader when the whole window
    // has expired. Keep only the most recent deferred window.
    if(mark&&!rows.some(row=>row.dataset.mid===mark.mid)){
      pending={rows,id}
      update()
      return
    }
    pending=null
    list.replaceChildren(...rows)
    if(off)restore(list,mark,y)
    else list.scrollTop=top?0:list.scrollHeight
    update()
  }
  jump.hidden=true
  jump.onclick=()=>{
    list.scrollTop=top?0:list.scrollHeight
    update()
  }
  list.addEventListener('scroll',update)
  return {show,update}
}
