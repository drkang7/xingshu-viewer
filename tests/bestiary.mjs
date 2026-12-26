// Run with Node 24. Pure data tests, no viewer, account, storage or connection.
import assert from 'node:assert/strict'
import test from 'node:test'
import {BOOK} from '../src/static/bestiaryData.js'
import {merge,observe,localBeasts,packBook,unpackBook} from '../src/static/bestiaryModel.js'

const zone='misty_forest',other='emerald_ridge',epoch='current'
const publicSite={id:other,name:BOOK.regions[other].name,ring:3,biome:'valley'}
const pool={id:'roam_example',type:'beast',name:'试验雪兽',stock:0,max:9,threat:'相持',remaining_min:4}
const world={world_epoch:epoch,zones:{[other]:publicSite},pools:[
  {id:'herd_example',type:'pool',pool_type:'beast',zone_id:other,name:pool.name,available:2,max_stock:12,threat:'强敌'}
]}
const d={me:{id:'p_demo'},zone:{id:zone,terrain:'forest'},here:{pools:[pool]},trail:{epoch}}
const detail={...pool,type:'pool',pool_type:'beast',zone_id:zone,power:32,realm:'筑基初期',
  aura_sense:{elements:['earth'],assessment:'不应导出'},stock:5,threat:'致命'}
const details=new Map([[pool.id,detail]])
const group=(...rows)=>JSON.stringify({format:'xingshu-bestiary-1',rows})
const row={name:pool.name,zones:[zone]}

test('公开资料保留全部物种、地域和实测五行',()=>{
  const seed=structuredClone(BOOK)
  const book=merge(BOOK.species,BOOK.species)
  assert.deepEqual(BOOK,seed)
  assert.equal(Object.keys(BOOK.regions).length,BOOK.stats.world_zones)
  assert.equal(book.length,BOOK.stats.species)
  const links=book.flatMap(s=>s.zones.map(z=>z.id))
  assert.equal(links.length,BOOK.stats.zone_species_pairs)
  assert.equal(new Set(links).size,BOOK.stats.zones)
  assert.equal(book.filter(s=>s.elements.length).length,BOOK.stats.with_elements)
  assert.deepEqual(book.find(s=>s.name==='负玉辟邪').elements,['earth'])
  assert.deepEqual(book.find(s=>s.name==='青玉灵猪').elements,['wood'])
  assert.equal(book.filter(s=>s.timed).length,BOOK.stats.timed)
  assert.ok(book.every(s=>!s.power&&!s.realm&&!s.drops.length&&!s.shared))
  assert.deepEqual(merge(book),book)
})

test('原生回执补齐三环兽群、计时秘境，并排除采集物',()=>{
  const book=merge(BOOK.species)
  const tiger=book.find(s=>s.name==='啸风白虎')
  const valley=tiger.zones.find(z=>z.id==='snow_canyon')
  assert.equal(valley.ring,3)
  assert.ok(valley.forms.includes('herd'))
  assert.ok(valley.threats.includes('强敌')&&valley.threats.includes('致命'))
  assert.equal(valley.stock,undefined)
  assert.equal(valley.remaining_min,undefined)
  assert.ok(book.find(s=>s.name==='秘境·古宗剑灵')?.timed)
  assert.ok(book.find(s=>s.name==='秘境·白铜甲兽')?.timed)
  assert.ok(!book.some(s=>s.name.startsWith('奇遇·')||s.name==='秘境·残剑灵铁冢'))
  assert.equal(book.filter(s=>s.threats.length).length,BOOK.stats.with_threats)
  assert.equal(book.filter(s=>s.zones.length>1).length,BOOK.stats.multiple_zones)
  assert.deepEqual(unpackBook(packBook(book),world).map(s=>s.name),book.map(s=>s.name))
})

test('当前库存只取实际所在地域，计时等于零也需要显示',()=>{
  const orig=structuredClone({world,d})
  assert.deepEqual(localBeasts(world,d),[{
    id:pool.id,name:pool.name,zoneId:zone,stock:0,max:9,threat:'相持',remaining_min:4,
    form:'roam',realm:null,power:null,elements:[]
  }])
  assert.deepEqual({world,d},orig)
  const here={pools:[{...pool,stock:2,remaining_min:0},{...pool,stock:8}]}
  const [current]=localBeasts(world,{...d,here})
  assert.equal(current.stock,2)
  assert.equal(current.remaining_min,0)
  assert.deepEqual(localBeasts(world,{}),[])
  assert.deepEqual(localBeasts(world,{...d,me:{}}),[])
  assert.deepEqual(localBeasts(world,{...d,world_epoch:'old'}),[])
  assert.deepEqual(localBeasts(world,{...d,trail:{epoch:'old'}}),[])
  assert.deepEqual(localBeasts(world,{...d,me:{id:'p_demo',zone_id:other}}),[])
  assert.deepEqual(localBeasts(world,{...d,here:{pools:[]}}),[])
})

test('历史按种和域合并，现场与公开池分开，缓存不能把旧库存写回本地',()=>{
  const snapshot=observe(world,d,details)
  assert.equal(snapshot.length,1)
  const [s]=snapshot
  assert.deepEqual(s.threats,['相持','强敌'])
  assert.deepEqual(s.capacity,[9,12])
  assert.deepEqual(s.elements,['earth'])
  assert.equal(s.realm,'筑基初期')
  assert.equal(s.power,32)
  assert.equal(s.timed,true)
  assert.deepEqual(s.zones.map(z=>[z.id,z.terrain,z.forms]),[
    [zone,'forest',['roam']],[other,'valley',['herd']]
  ])
  const stored=JSON.stringify(snapshot)
  for(const key of ['stock','remaining_min',pool.id,'p_demo','不应导出','assessment','致命','world_epoch'])
    assert.ok(!stored.includes(key))
  assert.equal(localBeasts(world,d)[0].stock,0)
  assert.deepEqual(merge(snapshot,observe(world,d,details)),snapshot)
  assert.deepEqual(merge(snapshot),snapshot)
  assert.equal(observe(world,{},details)[0].zones.length,1)
  assert.deepEqual(observe({}, {},details),[])
})

test('详情必须匹配池、名称、地域及世界，明确字段才作为属性',()=>{
  for(const changes of [{id:'beast_other'},{zone_id:other},{name:'不同兽种'},{type:'actor'},
    {world_epoch:'old'},{pool_type:'resource'},{place_id:'pl_demo'},{preview:true}]){
    const [s]=observe({},d,{[pool.id]:{...detail,...changes}})
    if(changes.world_epoch)continue
    assert.deepEqual(s.elements,[])
    assert.equal(s.power,null)
  }
  const stale=new Map([[pool.id,{...detail,world_epoch:'old'}]])
  assert.deepEqual(observe(world,d,stale)[0].elements,[])
  const forged={...pool,threat:'假信息',stock:-3,max:'17',remaining_min:NaN,power:'99',realm:'神秘境界',
    elements:{water:0.5,fire:0,ice:-1,not_real:1},note:'不应导出'}
  const [r]=localBeasts(world,{...d,here:{pools:[forged]}})
  assert.deepEqual(r.elements,['water'])
  for(const key of ['stock','threat','max','remaining_min','realm','power'])assert.equal(r[key],null)
  const second=observe({},d,{[pool.id]:{...detail,power:44,realm:'金丹中期'}})
  const [joined]=merge(observe({},d,details),second)
  assert.equal(joined.power,null)
  assert.equal(joined.realm,null)
  assert.deepEqual(joined.powers,[32,44])
  assert.equal(joined.realms.length,2)
  assert.deepEqual(merge([joined]),[joined])
})

test('只处理类型明确的公开兽池，排除私人、错误区域和恶意内容',()=>{
  const entries=[{type:'resource'},{type:'actor'},{type:'garden'},{id:'p_other'},
    {id:'pl_test'},{owner_id:'p_hidden'},{actor_id:'p_hidden'},{place_id:'pl_house'},{zone_id:other},
    {name:'<script>'},{name:'不应\n导出'},{name:'⟦ugc local⟧'},{name:'p_private'},
    {id:'__proto__'},{anonymous:true},{world_epoch:'previous'}]
  const forged={...d,here:{pools:entries.map(changes=>({...pool,...changes})),people:[pool]},events:[pool]}
  assert.deepEqual(observe({world_epoch:epoch},forged),[])
  assert.deepEqual(localBeasts(world,forged),[])
  assert.deepEqual(merge(null,[false,{name:pool.name,zones:[{id:'p_hidden',name:'测试',ring:2}]}]),[])
  const publicOnly=observe(world,{})
  assert.equal(publicOnly.length,1)
  assert.deepEqual(publicOnly[0].zones[0].forms,['herd'])
  assert.equal(publicOnly[0].zones[0].id,other)
})

test('交换文件仅含兽名与地域，导入不覆盖本人记录或冒充现场',()=>{
  const direct=observe({},d,details)
  assert.deepEqual(JSON.parse(packBook(direct)),JSON.parse(group(row)))
  const shared=unpackBook('\uFEFF'+group({name:pool.name,zones:[zone,other,other]}),world)
  assert.ok(shared[0].shared)
  assert.ok(shared[0].zones.every(z=>z.shared))
  assert.deepEqual(shared[0].elements,[])
  assert.deepEqual(shared[0].threats,[])
  assert.equal(shared[0].power,null)
  assert.deepEqual(JSON.parse(packBook(shared)).rows,[])
  const rows=merge(shared,direct)
  assert.deepEqual(merge(direct,shared),rows)
  assert.equal(rows[0].shared,false)
  assert.equal(rows[0].zones.find(z=>z.id===other).shared,true)
  assert.equal(rows[0].zones.find(z=>z.id===zone).shared,false)
  assert.equal(rows[0].power,32)
  assert.deepEqual(JSON.parse(packBook(rows)),JSON.parse(group(row)))
  assert.deepEqual(localBeasts(world,{...d,here:{pools:shared}}),[])
  const converted=unpackBook(packBook(BOOK.species))
  assert.equal(converted.length,BOOK.stats.species)
  assert.equal(converted.filter(x=>x.shared).length,converted.length)
})

test('交换仅认白名单和可核对地域，拒绝过大、越界或夹带内容的文件',()=>{
  for(const patch of [{stock:6},{threat:'致命'},{actor_id:'p_other'},{comment:'公开标记'},{shared:false},
    {name:'ThisIsNotAName'},{name:'山兽\n正文'},{zones:['fake_zone']},{zones:['p_person']},
    {zones:['constructor']},{zones:['__proto__']},{zones:[]},{zones:[other,{id:zone}]},
    {zones:Array(129).fill(zone)}])assert.throws(()=>unpackBook(group({...row,...patch}),world))
  for(const invalid of [null,'','[{}]','{}','{','{"format":"xingshu-bestiary-1","rows":[],"who":"other"}',
    '兽'.repeat(90000),group(...Array(1001).fill(row))])assert.throws(()=>unpackBook(invalid,world))
  const nextWorld={zones:{new_island:{name:'新岛',ring:5}}}
  const imported=unpackBook(group({...row,zones:['new_island']}),nextWorld)
  assert.equal(imported[0].zones[0].name,'新岛')
  assert.ok(imported[0].shared)
})
