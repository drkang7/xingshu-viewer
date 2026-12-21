// Store only settings and per-thread numeric watermarks, never message bodies.
let context, lastTone=0
function ring(){
  if(!context||context.state!=='running'||Date.now()-lastTone<1800)return
  lastTone=Date.now()
  for(const [hz,delay] of [[740,0],[988,.105]]){
    const t=context.currentTime+delay,o=context.createOscillator(),g=context.createGain()
    o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.014)
    g.gain.exponentialRampToValueAtTime(.0001,t+.48)
    o.connect(g).connect(context.destination);o.start(t);o.stop(t+.5)
  }
}
function unlock(){
  try{context??=new AudioContext();return context.resume().catch(()=>{})}catch{return Promise.resolve()}
}
export function ledger(scope){
  let id='',pins,marks,enabled
  const sync=()=>{
    const k=scope()
    if(pins&&k===id)return
    id=k
    let old={}
    try{if(id)old=JSON.parse(localStorage.getItem('jing.post.2:'+id)||'{}')||{}}catch{}
    pins=new Set(Array.isArray(old.pins)?old.pins:[])
    marks=new Map(Object.entries(old.marks||{}))
    enabled=!!old.sound
  }
  const save=()=>{
    if(id)try{localStorage.setItem('jing.post.2:'+id,JSON.stringify({pins:[...pins],marks:Object.fromEntries(marks),sound:enabled}))}catch{}
  }
  window.addEventListener('pointerdown',()=>{sync();if(enabled&&context?.state!=='running')unlock()})
  window.addEventListener('storage',e=>{if(e.key==='jing.post.2:'+id)pins=null})
  return {
    pinned(k){sync();return pins.has(k)},
    toggle(k){sync();if(!pins.delete(k))pins.add(k);save()},
    sound(){sync();return enabled},
    flip(){sync();enabled=!enabled;save();if(enabled)unlock().then(ring)},
    alert(){sync();if(enabled)ring()},
    count(k,rows,reading=false){
      sync()
      const ids=rows.filter(r=>!r.mine&&/^\d+$/.test(r.id)).map(r=>BigInt(r.id))
      const last=ids.reduce((a,b)=>a>b?a:b,0n)
      const prev=marks.get(k)
      if(prev==null||reading){
        if(prev==null||last>BigInt(prev)){marks.set(k,String(last));save()}
        return 0
      }
      return ids.filter(n=>n>BigInt(prev)).length
    },
    start(k){sync();if(!marks.has(k)){marks.set(k,'0');save()}}
  }
}
