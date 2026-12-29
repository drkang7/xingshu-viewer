// Exact deltas from two successful reads. Keep factual panels out of the motion queue.
import {S,h,on,btn,emit,stamp,limit} from './core.js'
import {itemPic} from './itemArt.js'
import {ownBurstSources,burstFacts} from './playConduit.js'

function leaf(d){
  const row=h('span','trace-item '+(d.delta>0?'gained':'spent'),d.sample?itemPic(d.sample):null,
    h('span','',d.label),h('strong','',d.metric))
  row.title=d.label+' '+d.metric
  return row
}
export const isLedger=e=>e?.kind==='inventory_delta'&&e.source==='observation'&&Array.isArray(e.delta)
export function ledgerRow(e){
  return h('div','trace-card',h('small','',stamp(e.at)+'　两次快照间 · '+e.title),
    h('div','trace-grid',e.delta.map(leaf)))
}
export function exchange(e){
  const body=e.result||e.data
  if(!body||!(/fight|combat|hunt|battle|spar/.test(e.kind)||body.round_report))return null
  const numbers=new Set()
  for(const group of ownBurstSources(body,S.me?.id)){
    const {rows,notes}=burstFacts(group)
    for(const x of rows)numbers.add(x.caption+' '+x.value)
    if(!rows.length&&notes.length)numbers.add(limit(notes[0],94))
  }
  if(!numbers.size)return null
  return h('span','trace-burst',[...numbers].slice(0,6).map(v=>h('span','',v)))
}

let timer
const toast=btn('stock-tick','展开近期变化',()=>emit('panel',{key:'events',group:'delta'}))
toast.hidden=true
function dismiss(){clearTimeout(timer);toast.hidden=true;toast.replaceChildren()}
export function attachTrace(el){el.append(toast)}
on('delta',e=>{
  dismiss()
  if(document.hidden||!e.delta?.length||S.guest||S.d.combat||S.gallery||S.reviewing||S.clean)return
  const items=e.delta
  toast.replaceChildren(h('small','','快照变化'),leaf(items[0]))
  if(items.length>1)toast.append(h('small','', '另 '+(items.length-1)+' 项'))
  toast.hidden=false
  timer=setTimeout(dismiss,5100)
})
for(const key of ['reset','pilot','clean','panel','play','map','gallery','roles'])on(key,dismiss)
document.addEventListener('visibilitychange',dismiss)
