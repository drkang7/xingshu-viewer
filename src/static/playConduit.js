// The 0.10.2612.2905 public rules name dominance and weapon shape.focus,
// but do not specify a fixed packet layout for burst feedback. Read reported
// values and official prose only. Do not estimate multipliers or dissipation.
import {deskRound,rejectedOrder} from './playOutcome.js'
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const named=o=>typeof o?.name==='string'?o.name:o?.name_ugc?.text||o?.id
const numeric=v=>typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&/^[+-]?\d+(\.\d+)?$/.test(v)
const keyOf=k=>k.replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase()
const weaponRow=i=>i?.kind==='weapon'||i?.slot==='weapon'||i?.slot==='main_hand'
const byId=(rows,id)=>Array.isArray(rows)&&rows.find(x=>x?.id===id)

// A source is a submitted intention. Borrowing is only known on settlement.
export function conduitPlan(r,value,details){
  const l=r.look,zone=l.zone||{},battle=l.combat
  const match=/^@([^,:\s]+):(\d+)$/.exec(String(value||''))
  const id=match?.[1],qty=match?.[2]
  const source=id&&(byId(l.bag,id)||byId(l.here?.arrays,id))
  const slot=byId(battle?.members,r.id)?.weapon_id||l.me?.weapon_id
  const weapon=slot?byId(l.bag,slot):Array.isArray(l.bag)&&l.bag.find(o=>o?.eq&&weaponRow(o))
  const raw=weapon&&(l.bag_details?.[weapon.id]||details?.get?.(weapon.id))
  const item=weapon&&{...weapon,...raw,...raw?.meta}
  const shape=item?.shape
  const focus=Array.isArray(shape)?shape[2]:record(shape)?shape.focus:
    typeof shape==='string'?shape.split(',')[2]?.trim():item?.focus
  const rows=[]
  if(weapon)rows.push(['当前主武',named(weapon)])
  if(numeric(focus))rows.push(['兵器导流',String(focus)])
  if(match){
    const title=id==='stones'?'流通灵石':id==='self'?'自身修为':named(source)||id
    const unit=id==='stones'?' 石':source?.fuel_hours!=null||source?.fuel_seconds!=null?' 小时':' 点'
    rows.push(['拟引灵源',title+' · '+qty+unit])
  }
  const distance=[zone.inside?'室内':'',battle?.range==='near'?'近身':battle?.range==='far'?'远距':''].filter(Boolean).join(' · ')
  return {rows,selected:!!match,distance,weapon}
}

const combatWords=/导流|聚束|余灵|溢散|借用主武/
const secret=/token|secret|cookie|password|invite|authorization|bind_code|idem_key|ugc|^code$/
const about=/^(?:note|notes|line|lines|summary|message|outcome|feedback|description|detail|hint|text|messages)$/
function tag(key,path){
  if(key==='dominance')return '五行相克系数'
  const k=path+'_'+key
  if(/effort|slot|cost|cooldown|shape/.test(k))return ''
  if(/聚束.{0,3}(倍率|倍数)|导流倍率|(?:beam|focus|conduit)_(?:mult|multiplier|factor)$/.test(k))return '导流聚束倍率'
  if(/溢散|余灵|(?:qi|burst|energy|weapon|spirit|focus).*(?:spill|overflow|waste|dissipat)|(?:spill|overflow|waste|dissipat).*qi/.test(k))return '余灵溢散'
  if(/借用主武|borrow.*(?:weapon|focus|conduit|导流)|(?:focus|conduit).*borrow/.test(k))return '借用主武导流'
  if(/(?:focus|beam|conduit).*(?:weapon|item|source)|导流器/.test(k))return '导流器'
  return ''
}

// Never treat focus (专注槽位), the item shape, or the five-element
// coefficient as a burst multiplier. Keep the server's units and precision.
export function burstFacts(data){
  const rows=new Map(),notes=new Set()
  function visit(obj,path='',depth=0){
    if(depth>4||!record(obj))return
    for(const [raw,v] of Object.entries(obj)){
      const key=keyOf(raw)
      if(v==null||v===''||secret.test(key))continue
      const caption=tag(key,path)
      if(about.test(key)||/引灵|导流|聚束|溢散|burst|conduit|focus/.test(key)){
        for(const line of Array.isArray(v)?v:[v])
          if(typeof line==='string'&&combatWords.test(line))notes.add(line)
      }
      if(record(v)){
        if(/burst|focus|beam|conduit|overflow|spill|borrow|feedback|^result$|^receipt$|^detail$|^ref$|引灵|聚束/.test(key))
          visit(v,path+'_'+key,depth+1)
        continue
      }
      if(!caption||Array.isArray(v))continue
      if((caption==='五行相克系数'||caption==='导流聚束倍率'||caption==='余灵溢散')&&
        !numeric(v)&&!(typeof v==='string'&&/^[×x]?\s*\d+(\.\d+)?\s*[倍点％%×x]?$/.test(v)))continue
      const value=typeof v==='boolean'?(v?'是':'否'):String(v)
      const result=caption==='导流聚束倍率'&&numeric(v)?'×'+value:value
      rows.set(caption+'\n'+value,{caption,value:result,field:raw})
    }
  }
  visit(data)
  return {rows:[...rows.values()],notes:[...notes]}
}

// Separate the player's own round from an opponent's or another target's.
export function ownBurstSources(data,id,pending=false,path,command){
  if(rejectedOrder(data))return []
  const round=deskRound(data,pending,path,command)
  if(!round&&(pending||data.pending||data.combat?.submitted))return []
  const mine=o=>!o.actor_id||o.actor_id===id
  const result=mine(data)&&(!round||mine(round)||data.actor_id===id)?[data]:[]
  if(round&&round!==data&&mine(data)&&mine(round))result.push(round)
  if(Array.isArray(round?.actions))for(const a of round.actions)if(a&&(a.id??a.actor_id)===id)result.push(a)
  return result
}
