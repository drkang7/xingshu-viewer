// Store only settings and per-thread numeric watermarks, never message bodies.
import {samples} from './soundBank.js'
let context,lastTone=0,sceneBell,mailBank
// Mail keeps its own opt-in for background alerts, even when scene audio is off.
export function setMailTone(fn){sceneBell=fn}
async function ring(){
  if(Date.now()-lastTone<1800)return
  if(sceneBell?.()){lastTone=Date.now();return}
  if(!context||context.state!=='running')return
  lastTone=Date.now()
  const [bank,[offset,length]]=samples.mail
  try{
    mailBank??=fetch('/static/audio/'+bank+'.mp3',{mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer'})
      .then(r=>r.arrayBuffer()).then(v=>context.decodeAudioData(v))
    const audio=await mailBank
    if(context.state!=='running'||Date.now()-lastTone>1000)return
    const source=context.createBufferSource(),volume=context.createGain()
    volume.gain.value=.2
    source.buffer=audio
    source.connect(volume).connect(context.destination)
    source.onended=()=>{source.disconnect();volume.disconnect()}
    source.start(context.currentTime,offset,length)
  }catch{mailBank=null}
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
