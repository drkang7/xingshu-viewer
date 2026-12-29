// Offline and dependency-free. The catalogue describes illustrations, not
// item availability, secret effects or the contents of any real inventory.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {itemCatalog,itemKey,itemInfo,itemPic,drawItem,warmItem,indexManualArt} from '../src/static/itemArt.js'
import {covers} from '../src/static/itemArtManual.js'
import {frames} from '../src/static/itemArtFrames.js'

const root=new URL('../src/static/art/items/',import.meta.url)
const assets=readdirSync(root).sort()
const sheets=Object.keys(frames).sort()
assert.deepEqual(assets,sheets.map(k=>k+'.webp'))
assert.equal(itemCatalog.length,16*sheets.length)
assert.equal(new Set(itemCatalog.map(x=>x.key)).size,itemCatalog.length)
assert.equal(new Set(itemCatalog.map(x=>x.label)).size,itemCatalog.length)
const families=Array.from(covers.keys())
const roster=families.flatMap(group=>{
  const [slot,element]=group.split('_')
  return covers.get(group).map((c,i)=>({slot,element,name:'试读·'+(i+1),difficulty:i%3+1}))
})
indexManualArt(roster)
const bound=roster.map(row=>itemInfo(row))
assert.equal(bound.length,64)
assert.equal(new Set(bound.map(a=>a.key)).size,64)
for(const [i,art] of bound.entries()){
  assert.equal(art.source,'motif')
  assert.equal(art.knot,undefined)
  assert.ok(covers.get(roster[i].slot+'_'+roster[i].element).some(c=>c.key===art.key))
}
indexManualArt([...roster].reverse())
assert.deepEqual(roster.map(row=>itemInfo(row)),bound)
const firebooks=['捧日掌','双剑式','星芒枪'].map(name=>({name,element:'fire',slot:'gongfa'}))
indexManualArt(firebooks)
assert.deepEqual(firebooks.map(b=>itemKey(b)),['flame_palm','flame_cross','flame_comet'])
const many=Array.from({length:31},(_,i)=>({name:'新卷第'+(i+1)+'式',element:'fire',slot:'gongfa'}))
indexManualArt(many)
assert.equal(many.filter(row=>itemInfo(row).knot).length,19)
indexManualArt([])
for(const key of sheets){
  assert.match(key,/^[a-z][a-z_]+$/)
  const b=readFileSync(new URL(key+'.webp',root))
  assert.equal(b.toString('ascii',0,4),'RIFF')
  assert.equal(b.toString('ascii',8,16),'WEBPVP8X')
  assert.ok((b[20]&16)!==0,'missing transparency '+key)
  const [width,height,cells]=frames[key]
  assert.equal(b.readUIntLE(24,3)+1,width)
  assert.equal(b.readUIntLE(27,3)+1,height)
  assert.equal(cells.length,16)
  const group=itemCatalog.filter(c=>c.sheet===key)
  assert.equal(group.length,16)
  for(const [i,[x,y,w,h]] of cells.entries()){
    assert.equal(group[i].index,i)
    assert(w>80&&h>80&&x>=0&&y>=0&&x+w<=width&&y+h<=height,key+' bounds')
    for(const [u,v,a,d] of cells.slice(0,i)){
      assert(u+a<=x||x+w<=u||v+d<=y||y+h<=v,key+' overlap '+i)
    }
  }
}

for(const entry of itemCatalog){
  for(const v of [entry.label,entry.key,{name:entry.label},{key:entry.key},{item_key:entry.key},{terms:{item_key:entry.key}}]){
    assert.equal(itemKey(v),entry.key,JSON.stringify(v))
  }
}
const publicBasics=('amber_resin borer_jaw brine_shoot cloud_antler demon_core dew_cap firewood flint_gizzard frost_iron glow_kelp hush_orchid jade_marrow lac_resin low_tide_pearl mist_silk moon_lotus moss_agate otter_oil red_copper spirit_herb spirit_ore stones sunken_wood talisman_paper tea_leaf tide_scale').split(' ')
assert.equal(new Set(publicBasics.map(key=>itemKey({key,kind:'material'}))).size,publicBasics.length)
for(const [input,key,detail] of [
  [{name:'三阶霜息花',kind:'material'},'frost_flower'],
  [{name:'赤松脂',kind:'material'},'amber_resin'],
  [{key:'blood',kind:'material'},'blood'],
  [{item_key:'ice_moss'},'ice_moss'],
  [{item_key:'viscera'},'viscera'],
  [{item_key:'ember_mica'},'ember_mica'],
  [{item_key:'hide'},'leather'],
  [{item_key:'waste_paper'},'waste_paper'],
  [{name:'皱掉的废符纸'},'waste_paper'],
  [{item_key:'sky_halberd'},'sky_halberd'],
  [{item_key:'unknown_product',qty:2},'wrapped_goods'],
  [{item_key:'void_crystal'},'void_crystal'],
  [{item_key:'lynx_whisker'},'lynx_whisker'],
  [{item_key:'red_ibis_oil'},'red_ibis_oil'],
  [{item_key:'new_crystal'},'quartz'],
  [{item_id:'opaque'},'wrapped_goods'],
  [{item_key:'mystery_relic'},'sealed_relic'],
  [{item_key:'mystery_pill'},'sealed_elixir'],
  [{kind:'armor',key:'mist_silk'},'gauze_robe'],
  [{kind:'route',mode:'walk'},'route'],
  [{kind:'route',mode:'boat'},'ferry'],
  [{kind:'route',mode:'horse'},'horse'],
  [{kind:'route',mode:'fly'},'sword_flight'],
  [{kind:'route',mode:'boat',link_id:'link'},'gate_route'],
  [{kind:'deed',tier:'prime'},'prime_deed'],
  [{kind:'deed',org_id:'group'},'sect_deed'],
  [{kind:'deed'},'land_deed'],
  [{key:'land_deed',deed:{tier:'prime'}},'prime_deed'],
  [{kind:'plot',prime:true},'prime_plot'],
  [{kind:'lesson',track:'alchemy'},'lesson_alchemy'],
  [{kind:'lesson',track:'array'},'lesson_array'],
  [{kind:'lesson',track:'forging'},'lesson_forging'],
  [{kind:'lesson',track:'talisman'},'lesson_talisman'],
  [{kind:'lesson',track:'new'},'lesson'],
  [{type:'resource',name:'云雾茶园'},'tea_field'],
  [{type:'resource',name:'竹制工坊'},'artisan_yard'],
  [{type:'resource',name:'灵石矿脉'},'ore_vein'],
  [{type:'resource',name:'药圃'},'herbal_garden'],
  [{type:'resource',name:'温室药圃'},'greenhouse'],
  [{kind:'cave'},'cave_home'],
  [{kind:'room'},'quiet_room'],
  [{kind:'array',name:'丹炉护阵'},'ward_array'],
  [{name:'散落的灵木薪'},'firewood'],
  [{name:'炼制中的空白玉简'},'jade_slip'],
  [{key:'mist_silk#aaa',name:'可疑的丹药'},'mist_silk'],
  [{name:'素羽',kind:'mystery'},'frost_iron',{inspected:true,true_item_key:'frost_iron'}],
  [{name:'封印',kind:'mystery'},'coffer',{inspected:false,true_item_key:'frost_iron'}],
  [{name:'炼丹炉'},'pill_furnace'],
  [{name:'传世金玉鼎',kind:'tool'},'jade_furnace'],
  [{key:'mystery_tool',name:'祥云',kind:'tool'},'silver_table',{dedicated_track:'forging'}],
  [{name:'雀羽符笔'},'rune_brush'],
  [{name:'雕花铜香炉'},'incense'],
  [{name:'青云心法',kind:'manual'},'xinfa_wood'],
  [{name:'青云心法',slot:'xinfa',element:'earth'},'xinfa_earth'],
  [{name:'风云剑诀',slot:'gongfa',element:'fire'},'gongfa_fire'],
  [{name:'手抄本',kind:'manual'},'book'],
  [{name:'雪玉狐',kind:'pet'},'fox'],
  [{name:'可爱的松鼠',kind:'pet'},'squirrel'],
  [{name:'霜华灵狼',key:'pet'},'wolf'],
  [{name:'雀鸟',kind:'pet'},'sparrow'],
  [{name:'卧雪煮秋',kind:'food'},'broth'],
  [{name:'大枣药膳粥'},'porridge'],
  [{name:'灵藻煨鱼',kind:'food'},'fish'],
  [{name:'鱼汤',kind:'food'},'broth'],
  [{name:'金丹台',kind:'food'},'broth'],
  [{name:'一转归元',kind:'pill',medicine:{break_bonus:2}},'gate_pill'],
  [{name:'无名丹',kind:'pill',element:'fire'},'fire_pill'],
  [{name:'雷火符',kind:'talisman'},'thunder_talisman'],
  [{name:'月下迷踪阵眼'},'veil_array'],
  [{name:'护体阵眼',kind:'array'},'ward_array'],
  [{name:'榴花',kind:'weapon',shape:{mass:7,focus:2,reach:1}},'warhammer'],
  [{name:'封印',kind:'weapon'},'spear',{shape:{mass:1,focus:2,reach:8}}],
  [{name:'新月寒冰枪',kind:'weapon'},'ice_spear'],
  [{name:'长风·清雪剑',kind:'weapon'},'ice_sword'],
  [{name:'飞絮',kind:'artifact',shape:[2,2,5]},'thunder_sword'],
  [{name:'墨水',kind:'artifact',shape:[0,0,0]},'orb'],
  [{name:'守夜镇世',kind:'weapon'},'blood_sword'],
  [{key:'armor',name:'轻纱衣'},'gown'],
  [{name:'天青·轻纱衣',kind:'artifact'},'gown'],
  [{name:'照月灯',kind:'artifact'},'moon_lamp'],
  [{name:'铜铃',kind:'equipment'},'bell'],
  [{name:'隐月面具'},'mask'],
  [{name:'银丝镯'},'bangle'],
  [{name:'孔雀羽扇'},'fan'],
  [{name:'飞剑残片'},'shards'],
  [{name:'镇山阵旗'},'flags'],
  [{name:'生机',kind:'pill'},'herb_pill',{flow_elements:{wood:0.67,fire:0.33}}],
  [{item:{name:'故纸'},terms:{item_key:'tea_leaf'}},'tea_leaf'],
  [{name:'未名',kind:'tool'},'hammer'],
  [{name:'天灯',id:'p_not_a_key'},'lantern'],
  [{name:'<img src="https://example.invalid" onerror="alert(1)">'},'coffer'],
  ['__proto__','coffer'],
  [{key:'constructor',name:{fenced:'封存'}},'coffer'],
  [null,'coffer']
])assert.equal(itemKey(input,detail),key,JSON.stringify(input))

const before=JSON.stringify(itemCatalog)
globalThis.document={createElement:tag=>({tag,children:[],style:{},dataset:{},setAttribute(){},append(node){this.children.push(node)}})}
for(const raw of ["../foo.webp","url(https://example.invalid)","<script>alert(1)</script>","__proto__",null,'',{},[],1337]){
  const p=itemPic({key:raw,name:raw},'test')
  assert.equal(p.tag,'span')
  assert.equal(p.children.length,1)
  assert.match(p.children[0].style.backgroundImage,/^url\("\/static\/art\/items\/[a-z_]+\.webp"\)$/)
  assert.ok(itemCatalog.some(e=>e.key===p.dataset.itemArt))
}
assert.equal(JSON.stringify(itemCatalog),before)
const signatures=new Set()
for(let i=0;i<64;i++){
  const title='待鉴定灵符第'+i+'枚'
  const sample={key:'mystery_talisman',name:title}
  const info=itemInfo(sample)
  assert.deepEqual(info,itemInfo({...sample,id:'other'}))
  assert.equal(info.sheet,'seals')
  assert.equal(info.knot.sheet,'cords')
  const icon=itemPic(sample)
  assert.equal(icon.children.length,2)
  assert.equal(icon.children[1].className,'item-knot')
  assert.ok(!JSON.stringify(icon).includes(title))
  signatures.add([info.key,info.knot.key,info.mount].join('/'))
}
assert.ok(signatures.size>56)
assert.equal(itemInfo({slot:'gongfa',name:'火行第三式',element:'fire'}).knot.sheet,'cords')
const farms=['谷雨茶园','明前茶园'].map(name=>itemInfo({name,type:'resource'}))
assert.ok(farms.every(x=>x.key==='tea_field'&&x.knot.sheet==='cords'))
assert.notDeepEqual(farms[0],farms[1])
assert.equal(itemInfo('unfamiliar').source,'unknown')
assert.equal(drawItem({},'tea_leaf',0,0,100,100),false)
assert.equal(await warmItem('tea_leaf'),false)
console.log('item art OK · '+itemCatalog.length+' sprites · '+sheets.length+' transparent atlases')
