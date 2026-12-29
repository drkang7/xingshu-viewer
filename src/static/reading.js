// Message windows roll over. A pixel offset alone stops pointing at the
// same line when older rows expire or a new post is inserted above it.
export function atEnd(list,top=false){
  return (top?list.scrollTop:list.scrollHeight-list.clientHeight-list.scrollTop)<=2
}

export function anchor(list,ids){
  const start=list.getBoundingClientRect().top
  let last
  for(const el of list.children){
    if(!el.dataset.mid||ids&&!ids.has(el.dataset.mid))continue
    const r=el.getBoundingClientRect()
    if(r.bottom>start)return {mid:el.dataset.mid,offset:r.top-start}
    if(ids)last={mid:el.dataset.mid,offset:r.top-start}
  }
  return last
}

export function restore(list,mark,fallback){
  const row=mark&&Array.from(list.children).find(el=>el.dataset.mid===mark.mid)
  if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-mark.offset
  else list.scrollTop=fallback
}

export function rowCache(list){
  // Compare the actual envelope, not just its id. Only rows still attached
  // to this reader can be reused. Never put a copy of a letter in the DOM.
  const keys=new WeakMap()
  function reuse(scope){
    const group=JSON.stringify(scope),pool=new Map()
    for(const el of list.children){
      const entry=keys.get(el)
      if(entry?.group===group)pool.set(entry.key,el)
    }
    return (data,make)=>{
      const key=JSON.stringify(data),node=pool.get(key)
      if(node){pool.delete(key);return node}
      const el=make()
      keys.set(el,{group,key})
      return el
    }
  }
  function sync(rows,old=Array.from(list.children)){
    if(!rows.some(el=>el.parentNode===list)){list.replaceChildren(...rows);return}
    // Detaching an unchanged node destroys native text selections and
    // interrupts keyboard focus, even when immediately attached again.
    const wanted=new Set(rows)
    for(const el of old)if(!wanted.has(el))el.remove()
    let next=list.firstElementChild
    for(const el of rows){
      if(el===next)next=next.nextElementSibling
      else list.insertBefore(el,next)
    }
  }
  return {reuse,sync}
}

export function reading(list,jump,top=false){
  const arrow=top?' ↑':' ↓'
  let pending,latest='',fresh=false,held
  const {reuse,sync}=rowCache(list)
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
    const old=Array.from(list.children)
    if(keep&&!pending&&old.length===rows.length&&old.every((el,i)=>el===rows[i]))return
    const off=keep&&!atEnd(list,top)
    let mark=off&&anchor(list)
    const y=list.scrollTop
    // Fractional line heights and rounded scrollTop can otherwise move the
    // same sentence a few pixels every ten updates, even with no user scroll.
    if(mark&&held?.mid===mark.mid&&Math.abs(held.offset-mark.offset)<1)mark=held
    if(off&&latest&&id&&latest!==id)fresh=true
    latest=id
    // Do not throw away the page under the reader when the whole window
    // has expired. Keep only the most recent deferred window.
    if(mark&&!rows.some(row=>row.dataset.mid===mark.mid)){
      const ids=new Set(rows.map(row=>row.dataset.mid).filter(Boolean))
      mark=anchor(list,ids)
      if(!mark&&ids.size){
        pending={rows,id}
        update()
        return
      }
    }
    pending=null
    held=mark
    if(keep)sync(rows,old)
    else list.replaceChildren(...rows)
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
  return {show,update,reuse}
}
