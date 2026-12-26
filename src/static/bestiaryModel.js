// Public history, personal observations and imported sightings are separate
// from the current pool list. No I/O, account access, clock or automatic actions.
import {BOOK} from './bestiaryData.js'

const forms=['beast','roam','herd','srp']
const threats=['较弱','相持','强敌','致命']
const elements=['wood','fire','earth','metal','water','wind','ice','thunder']
const names=new Map([...('木火土金水风冰雷')].map((char,i)=>[char,elements[i]]))
const terrain=new Set(['city','town','mine','valley','forest','mountain','ruins','reef','gorge','peak','marsh','frost','abyss','thunder'])
const realm=/^(?:炼气|筑基|金丹|元婴|化神|炼虚|合体|大乘|渡劫)[一二三四五六七八九十百层初中后期大圆满境0-9（）()]{0,12}$/u
const animal=/^(?:秘境·)?[\u3400-\u9fff]{2,16}$/u
const zoneKey=/^[a-z][a-z0-9_]{0,47}$/
const reserved=/^(?:(?:p|npc|pl|it|org|evd|ct|trd|ply|own|token|sk|invite|pool|beast|roam|herd|mherd|srp)_|constructor$|prototype$)/
const poolKey=/^(beast|roam|m?herd|srp|pool)_[a-zA-Z0-9_-]{1,96}$/
const format='xingshu-bestiary-1', limit=256*1024
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const list=v=>Array.isArray(v)?v:[]
const sort=(a,b)=>a<b?-1:a>b?1:0
const sorted=set=>Array.from(set).sort((a,b)=>a-b)
const matches=(re,x)=>typeof x==='string'&&re.test(x)
const validZone=id=>matches(zoneKey,id)&&!reserved.test(id)
const number=n=>Number.isFinite(n)&&n>=0&&n<=1e9?n:null
const count=n=>Number.isInteger(n)?number(n):null
const worldEntry=(world,id)=>isObject(world?.zones)&&Object.hasOwn(world.zones,id)?world.zones[id]:null
const compatible=(world,row)=>!world?.world_epoch||(
  (!row?.world_epoch||row.world_epoch===world.world_epoch)&&
  (!row?.trail?.epoch||row.trail.epoch===world.world_epoch))

function region(id,data){
  if(!validZone(id))return null
  const fallback=Object.hasOwn(BOOK.regions,id)?BOOK.regions[id]:null
  const name=fallback?.name??data?.name,ring=fallback?.ring??data?.ring
  if(!matches(/^[\u3400-\u9fff·]{1,24}$/u,name)||count(ring)===null||ring>99)return null
  const land=data?.terrain??data?.biome
  return {id,name,ring,terrain:terrain.has(land)?land:null}
}

function readElements(row){
  const values=new Set()
  for(const group of [row?.element,row?.elements,row?.aura_sense?.elements]){
    const keys=isObject(group)?Object.keys(group).filter(k=>number(group[k])>0)
      :typeof group==='string'?[group]:list(group)
    for(const key of keys){
      const value=names.get(key)??key
      if(elements.includes(value))values.add(value)
    }
  }
  return elements.filter(k=>values.has(k))
}

function isBeast(p){
  if(!isObject(p)||p.place_id||p.owner_id||p.actor_id||p.holder_id||p.anonymous||p.preview)return false
  const type=p.type==='pool'?p.pool_type:p.type
  return (type==='beast'||type==='monster')&&(!p.pool_type||['beast','monster'].includes(p.pool_type))
    &&matches(poolKey,p.id)&&matches(animal,p.name)
}

function liveRow(p,zoneId){
  const prefix=poolKey.exec(p.id)[1]
  const form=prefix==='pool'?'beast':prefix==='mherd'?'herd':prefix
  return {
    id:p.id,name:p.name,zoneId,form,stock:count(p.stock??p.available),max:count(p.max??p.max_stock),
    threat:threats.includes(p.threat)?p.threat:null,remaining_min:number(p.remaining_min),
    realm:matches(realm,p.realm)?p.realm:null,power:number(p.power),elements:readElements(p)
  }
}

// The live display never falls back to an old detail, public census or exchange file.
export function localBeasts(world,d){
  const zoneId=d?.zone?.id
  if(!validZone(zoneId)||!matches(/^p_[a-zA-Z0-9_-]{1,48}$/,d?.me?.id)||!compatible(world,d)||
     d?.ok===false||d?.preview||(d.me.zone_id&&d.me.zone_id!==zoneId))return []
  const rows=new Map()
  for(const p of list(d.here?.pools)){
    if(!isBeast(p)||!compatible(world,p)||(p.zone_id&&p.zone_id!==zoneId))continue
    if(!rows.has(p.id))rows.set(p.id,liveRow(p,zoneId))
  }
  return Array.from(rows.values())
}

function detailFor(world,details,row){
  const candidate=details instanceof Map?details.get(row.id):
    isObject(details)&&Object.hasOwn(details,row.id)?details[row.id]:null
  if(!isBeast(candidate)||candidate.type!=='pool'||!compatible(world,candidate)||
     candidate.id!==row.id||candidate.name!==row.name||candidate.zone_id!==row.zoneId)return null
  return liveRow(candidate,row.zoneId)
}

// One historical sighting per visible species and location. A cached detail can
// enrich a matching visible pool, but cannot create a sighting or revive stock.
export function observe(world,d,details){
  const records=[],localIds=new Set()
  function add(row,location){
    const z=region(row.zoneId,location)
    if(!z)return
    const detail=detailFor(world,details,row)
    z.forms=[row.form]
    z.threats=row.threat?[row.threat]:[]
    z.capacity=row.max===null?[]:[row.max]
    records.push({name:row.name,zones:[z],timed:row.remaining_min!==null,
      elements:row.elements.length?row.elements:detail?.elements||[],
      realm:row.realm??detail?.realm,power:row.power??detail?.power})
  }
  for(const row of localBeasts(world,d)){
    localIds.add(row.id)
    const zone=worldEntry(world,row.zoneId)
    add(row,{name:d.zone.name??zone?.name,ring:d.zone.ring??zone?.ring,terrain:d.zone.terrain??zone?.biome})
  }
  if(world?.ok!==false)for(const p of list(world?.pools)){
    if(!isBeast(p)||!validZone(p.zone_id)||localIds.has(p.id)||!compatible(world,p))continue
    add(liveRow(p,p.zone_id),worldEntry(world,p.zone_id))
  }
  return merge(records)
}

function collect(values,allowed,set){
  for(const v of list(values))if(allowed.includes(v))set.add(v)
}

// Merge is order-independent for imported vs direct data. Keep historical
// ranges where the observations disagree, without inventing a single value.
export function merge(...arrays){
  const byName=new Map()
  for(const array of arrays)for(const s of list(array)){
    if(!isObject(s)||!matches(animal,s.name))continue
    let item=byName.get(s.name)
    if(!item){
      item={sites:new Map(),realms:new Set(),powers:new Set(),elements:new Set(),timed:false}
      byName.set(s.name,item)
    }
    let direct=false
    for(const entry of list(s.zones)){
      const base=region(entry?.id,entry)
      if(!base)continue
      const shared=s.shared===true||entry.shared===true
      let site=item.sites.get(base.id)
      if(!site||(site.shared&&!shared)){
        site={...base,shared,forms:new Set(),threats:new Set(),capacity:new Set()}
        item.sites.set(base.id,site)
      }
      if(shared){
        if(site.shared)site.terrain=null
        continue
      }
      direct=true
      site.terrain??=base.terrain
      collect(entry.forms,forms,site.forms)
      collect(entry.threats,threats,site.threats)
      for(const c of list(entry.capacity))if(count(c)!==null)site.capacity.add(c)
    }
    if(!direct)continue
    item.timed||=s.timed===true
    collect(s.elements,elements,item.elements)
    for(const v of [s.realm,...list(s.realms)])if(matches(realm,v))item.realms.add(v)
    for(const v of [s.power,...list(s.powers)])if(number(v)!==null)item.powers.add(v)
  }
  const result=[]
  for(const [name,item] of byName){
    if(!item.sites.size)continue
    const zones=Array.from(item.sites.values(),z=>({...z,forms:forms.filter(k=>z.forms.has(k)),
      threats:threats.filter(k=>z.threats.has(k)),capacity:sorted(z.capacity)}))
    zones.sort((a,b)=>a.ring-b.ring||sort(a.id,b.id))
    const realms=Array.from(item.realms).sort(sort),powers=sorted(item.powers)
    result.push({name,zones,shared:zones.every(z=>z.shared),
      threats:threats.filter(t=>zones.some(z=>z.threats.includes(t))),
      capacity:sorted(new Set(zones.flatMap(z=>z.capacity))),timed:item.timed,
      elements:elements.filter(k=>item.elements.has(k)),drops:[],
      realm:realms.length===1?realms[0]:null,power:powers.length===1?powers[0]:null,
      realms,powers})
  }
  return result.sort((a,b)=>a.zones[0].ring-b.zones[0].ring||sort(a.zones[0].id,b.zones[0].id)||sort(a.name,b.name))
}

function only(obj,keys){
  return isObject(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k))
}
function checkSize(text){
  if(typeof text!=='string'||text.length>limit||new TextEncoder().encode(text).length>limit)
    throw new Error('兽谱须为不超过 256 KiB 的 JSON 文本。')
}

// Export public name/zone pairs only. Do not forward other people's imports.
export function packBook(species){
  const rows=[]
  for(const s of merge(species)){
    const zones=s.zones.filter(z=>!z.shared).map(z=>z.id)
    if(zones.length>128)throw new Error('单种妖兽最多可交换 128 个地域。')
    if(zones.length)rows.push({name:s.name,zones})
  }
  if(rows.length>1000)throw new Error('单份兽谱最多 1000 种。')
  const text=JSON.stringify({format,rows})
  checkSize(text)
  return text
}

// Imported data is a lead only. The source cannot supply identity, threats,
// attributes, inventory, labels, region names or any free-form fields.
export function unpackBook(text,world){
  checkSize(text)
  let doc
  try{doc=JSON.parse(text.replace(/^\uFEFF/,''))}
  catch{throw new Error('无法解析兽谱，请选择导出的 JSON 文件。')}
  if(!only(doc,['format','rows'])||doc.format!==format||!Array.isArray(doc.rows)||doc.rows.length>1000)
    throw new Error('兽谱格式或条目数量不符。')
  const records=doc.rows.map(row=>{
    if(!only(row,['name','zones'])||!matches(animal,row.name)||!Array.isArray(row.zones)||
       !row.zones.length||row.zones.length>128)throw new Error('兽谱只接受规范兽名与地域编号。')
    const zones=row.zones.map(id=>{
      const z=validZone(id)&&region(id,worldEntry(world,id))
      if(!z)throw new Error('兽谱含无法核实的地域编号。')
      return {...z,shared:true}
    })
    return {name:row.name,shared:true,zones}
  })
  return merge(records)
}
