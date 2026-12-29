// Art hints only. Never infer effects, authenticity, quantity or price from a name.
// Scene, inventory and trading pickers share the same fixed, local atlas whitelist.
import {itemCatalog} from './itemArtCatalog.js'
import {frames,sealAnchors} from './itemArtFrames.js'
import {bindManuals} from './itemArtManual.js'
export {itemCatalog}

// Re-indexed on world refresh. Only local illustration identifiers are cached.
let manualIndex=new Map()
let manualRevision=''
export function indexManualArt(manuals){
  if(!Array.isArray(manuals))return
  const groups=new Map(),stamp=[]
  for(const m of manuals){
    const group=manualClass(m),title=field(m?.name)
    if(!group||!title)continue
    const id=group+'#'+design(title),level=Number(m.difficulty)||0
    if(!groups.has(group))groups.set(group,new Map())
    groups.get(group).set(id,{id,title,level})
    stamp.push(id+'@'+level)
  }
  const revision=stamp.sort().join('|')
  if(revision===manualRevision)return
  manualIndex=bindManuals(groups,design)
  manualRevision=revision
}

const keys=new Map(itemCatalog.map(p=>[p.key,p]))
const labels=new Map(itemCatalog.map(p=>[p.label,p.key]))
const alias=new Map(Object.entries({
  herb:'spirit_herb',wood:'firewood',tea:'tea_leaf',ore:'spirit_ore',iron:'spirit_ore',iron_ore:'spirit_ore',
  kelp:'glow_kelp',pearl:'low_tide_pearl',stone:'stones',spirit_stone:'stones',ground_stones:'stones',
  rune_paper:'talisman_paper',blank_slip:'jade_slip',deed:'land_deed',saber_iron:'iron_knife',cauldron:'pill_furnace',
  nimbus_grass:'spirit_herb',nourish:'recovery_pill',guard:'guard_talisman',purity_pill:'calm_pill',
  fire_ore:'fire_crystal',moon_flower:'moon_lotus',resin:'amber_resin',pine_resin:'amber_resin',
  amber_pollen:'pine_pollen',frost_bloom:'frost_flower',ray_skin:'ray_hide',crab_paste:'crab_roe',
  blood_drop:'blood',beast_blood:'blood',demon_blood:'blood',spirit_blood:'blood',
  waste_metal:'metal_slag',waste_ore:'metal_slag',waste_pill:'ruined_pill',waste_herb:'spent_herb',
  waste_talisman:'waste_paper',slag:'metal_slag',waste_jade:'jade_fragment',broken_jade:'jade_fragment',
  hide:'leather',beast_hide:'leather',hide_scrap:'leather',beast_fur:'fur',beast_flesh:'flesh',
  beast_bone:'bone',beast_viscera:'viscera',offal:'viscera',tendon:'sinew',bile:'gall',
  silk_robe:'gauze_robe',silk_gown:'gauze_robe',silk_armor:'gauze_robe',gauze:'gown',
  teleport:'gate_route',toll_fee:'toll',land_plot:'plot',yard:'crop_patch',cargo:'wrapped_goods',
  prime_land:'prime_plot',travel_map:'road_map',lesson_train:'lesson_meditate',paper_charm:'talisman_paper',
  '茶叶':'tea_leaf','灵茶叶':'tea_leaf','灵矿石':'spirit_ore','灵矿':'spirit_ore','玄青铁矿':'spirit_ore',
  '灵石脉':'stones','破妄符':'truth_talisman','基础丹炉':'pill_furnace','紫铜丹炉':'pill_furnace',
  '基础炼器台':'forge_table','基础符笔':'rune_brush','符纸':'talisman_paper','空简':'jade_slip',
  '草药':'spirit_herb','朱砂纸':'talisman_paper','赤铜矿':'red_copper','铁矿':'spirit_ore',
  '玄铁':'fine_iron','玄铁锭':'fine_iron','玄铁矿':'spirit_ore',
  '月莲':'moon_lotus','妖兽内丹':'demon_core','灵藻':'glow_kelp','储物袋':'pouch','灯盏':'lantern'
}))
const read=v=>typeof v==='string'?v.slice(0,192).normalize('NFKC').trim().toLowerCase():''
const field=v=>read(v)||read(v?.text)||read(v?.fenced)
const code=v=>read(v).replace(/^~/,'').split('#',1)[0]
const names=v=>[v?.name,v?.display_name,v?.display_name_ugc,v?.name_ugc,v?.item_name,v?.product,v?.material_name,v?.species].map(field).filter(Boolean)
const resolve=v=>alias.get(v)||labels.get(v)||(keys.has(v)?v:'')
const match=(text,rules)=>rules.find(([re])=>re.test(text))?.[1]||''
const elements=['metal','wood','water','fire','earth','ice','thunder','wind']
const byElement=new Map(elements.flatMap((key,i)=>[[key,key],['金木水火土冰雷风'[i],key]]))
function manualClass(row){
  if(!row||!['xinfa','gongfa'].includes(row.slot))return ''
  const el=byElement.get(read(row.element))
  return el?row.slot+'_'+el:''
}
function elementOf(...rows){
  for(const row of rows){
    let element=byElement.get(read(row?.element))
    if(element)return element
    const mix=row?.flow_elements||row?.elements
    if(!mix)continue
    const order=elements.filter(k=>Number(mix[k])>0).sort((a,b)=>Number(mix[b])-Number(mix[a]))
    if(order.length&&Number(mix[order[0]])!==Number(mix[order[1]]))return order[0]
  }
  return ''
}
const material=[
  [/炽云母|烬云母|烬火母|云母|mica/,'ember_mica'],[/内脏|兽脏|脏器|兽杂|viscera|offal/,'viscera'],
  [/胆汁|蛇胆|兽胆|beast_gall|bile/,'gall'],[/兽筋|筋腱|龙筋|蛇筋|sinew|tendon/,'sinew'],
  [/霜鳞|雪鳞|冰鳞|寒鳞|(?:frost|ice)_scale/,'frost_scale'],[/龙鳞|火鳞|炎鳞|(?:dragon|fire|flame)_scale/,'flame_scale'],
  [/翎束|羽束|quills/,'quills'],[/虎皮|虎毛|虎裘|tiger_pelt/,'tiger_pelt'],[/水银|汞|mercury/,'mercury'],
  [/化石|化骨|fossil/,'fossil'],[/蜂蜡|beeswax/,'beeswax'],[/粉珠|粉色珍珠|pink_pearl/,'pink_pearl'],
  [/参果|ginseng_berry/,'ginseng_berry'],[/芦苇|芦花|芦草|reed/,'reed'],[/花蜜|nectar/,'nectar'],
  [/雪兰|白兰|snow_orchid/,'snow_orchid'],
  [/药渣|残药材|spent_herb|waste_herb/,'spent_herb'],[/炉渣|矿渣|焦铁|废铁|废金属|slag|waste_(metal|ore)/,'metal_slag'],
  [/废符|残纸|废纸|废张|waste_(talisman|paper)/,'waste_paper'],[/碎阵|废阵|毁阵|waste_array/,'waste_array'],
  [/碎玉简|碎简|碎玉片|jade_fragment/,'jade_fragment'],[/瓷碎|碎瓶|碎瓷/,'broken_flask'],[/废笔|残笔|坏笔/,'worn_brush'],
  [/虚空晶|空冥晶|虚晶|虚空结晶|虚空灵晶|void_crystal/,'void_crystal'],[/冰苔|霜苔|寒苔|冰原苔|ice_moss|frost_moss/,'ice_moss'],
  [/火心花|火绒花|烈焰花|火焰花|fire_bloom/,'fire_bloom'],[/竹笋|bamboo_shoot/,'bamboo_shoot'],
  [/蛇牙|毒牙|毒蛇牙|venom_fang|snake_fang/,'venom_fang'],[/鱼鳍|鱼翅|鱼翼|fish_fin/,'fish_fin'],
  [/虎牙|虎齿|tiger_fang/,'tiger_fang'],[/狐绒|狐毛|fox_fur/,'fox_fur'],
  [/月纹石|月石|月矿|moon_ore/,'moon_ore'],[/木炭|火炭|炽炭|煤块|煤矿|charcoal|coal/,'ember_coal'],
  [/鹤羽|鹤翎|crane_feather/,'crane_feather'],[/灵稻|灵谷米|spirit_rice/,'spirit_rice'],
  [/灵种|种荚|spirit_seed/,'spirit_seed'],[/双色果|阴阳果|twin_berry/,'twin_berry'],
  [/蜂王浆|蜂乳|royal_jelly/,'royal_jelly'],[/灵膏|凝露膏|balm/,'balm'],
  [/猞猁须|山猫须|兽须|lynx_whisker|_whisker/,'lynx_whisker'],[/鹮油|朱鹭油|ibis_oil/,'red_ibis_oil'],
  [/血髓|血晶|blood_crystal/,'blood_crystal'],[/兽血|妖血|鲜血|兽之血|原血|血液|_blood\b/,'blood'],
  [/蚕丝|蚕茧|raw_silk|silkworm/,'raw_silk'],[/蚌珠|shell_pearl/,'shell_pearl'],
  [/星光蕈|星蘑|star_mushroom/,'star_mushroom'],[/原胚|晶簇原石|晶洞|geode/,'geode'],
  [/劫后雷霜|雷霜|storm_rime/,'storm_rime'],[/长明寒灯芯|寒灯芯|cold_wick/,'cold_wick'],
  [/天泉芝髓|芝髓|spring_reishi/,'spring_reishi'],[/精血|血粹|blood_essence/,'blood_essence'],
  [/妖丹|内丹|beast_core|demon_core/,'demon_core'],[/灵石|矿脉|ground_stone/,'stones'],
  [/铁虫颚|虫颚|borer_jaw|mandible/,'borer_jaw'],[/青篁髓|竹髓|bamboo_pith/,'bamboo_pith'],
  [/竹沥|bamboo_frost/,'bamboo_frost'],[/赤松脂|松脂|pine_resin|amber_resin/,'amber_resin'],
  [/丹漆|漆脂|树脂|lac_resin/,'lac_resin'],[/蛾粉|鳞粉|moth_dust/,'moth_dust'],[/花粉|松粉|pollen/,'pine_pollen'],
  [/盐芽|brine_shoot/,'brine_shoot'],[/雉距|鸡距|pine_spur/,'pine_spur'],[/火石砂|flint_gizzard/,'flint_gizzard'],
  [/鹿角|麂角|鹿茸|antler/,'cloud_antler'],[/蝉蜕|虫蜕|slough/,'cicada_slough'],
  [/蛛丝|蛛网|mist_silk|web_silk/,'mist_silk'],[/蟹膏|蟹黄|crab_roe|crab_paste/,'crab_roe'],
  [/獭油|鱼油|动物油|兽油|油脂|_oil/,'otter_oil'],[/鳐皮|鱼皮|ray_(skin|hide)/,'ray_hide'],
  [/龙骨木|阴沉木|沉木|sunken_wood|driftwood/,'sunken_wood'],[/树皮|玉皮|bark/,'jade_bark'],
  [/雾伞|蘑菇|蕈|菌|dew_cap|mushroom/,'dew_cap'],[/苔纹玛瑙|玛瑙|agate/,'moss_agate'],
  [/石墨|graphite/,'graphite'],[/镜砂|mirror_sand/,'mirror_sand'],[/坩泥|陶泥|黏土|粘土|clay/,'kiln_clay'],
  [/星髓|星晶|星核|星辰砂|star_crystal/,'star_crystal'],[/玉髓|玉液|琼浆|jade_marrow/,'jade_marrow'],
  [/朱砂|丹砂|辰砂|cinnabar/,'cinnabar'],[/硫磺|石硫|sulph?ur/,'sulfur'],[/琥珀|amber/,'amber'],
  [/晶盐|岩盐|海盐|精盐|salt/,'salt'],[/铜锭|铜条|精铜|copper_(bar|ingot)/,'copper_bar'],
  [/铜|copper|bronze/,'red_copper'],[/霜纹铁|寒铁|冰铁|雪铁|frost_iron|cold_iron/,'frost_iron'],
  [/陨铁|陨石|陨晶|天外奇石|meteor/,'meteor'],[/精铁|铁锭|精钢|钢锭|铁条|iron_(bar|ingot)|steel/,'fine_iron'],
  [/黑曜|黑晶|黑石|玄岩|obsidian/,'obsidian'],[/铁砂|铁沙|黑沙|磁砂|iron_sand/,'iron_sand'],
  [/金砂|金沙|金粉|矿砂|黄沙|沙砾|sand/,'gold_sand'],[/金矿|金精|赤金|黄金|gold_ore/,'gold_ore'],
  [/银矿|秘银|银锭|银精|寒银|silver_ore/,'silver_ore'],[/玄青铁|灵矿|铁矿|铁精|矿石|spirit_ore|_ore\b/,'spirit_ore'],
  [/石英|水晶簇|quartz/,'quartz'],[/冰髓|冰晶|冰块|雪晶|霜晶|寒晶|寒玉|ice_crystal/,'ice_crystal'],
  [/火晶|火石|炎晶|炎髓|火髓|火精|焰晶|熔岩|fire_crystal/,'fire_crystal'],
  [/白玉|羊脂|玉石|玉料|白石|玉璧|white_jade/,'white_jade'],[/碧玉|青玉|翡翠|绿晶|jade/,'jade'],
  [/珍珠|明珠|潮痕珠|夜明珠|pearl/,'low_tide_pearl'],[/逆潮鳞|鱼鳞|鳞片|龙鳞|鳞甲|scale/,'tide_scale'],
  [/螺|conch/,'conch'],[/贝壳|蚌|珠母|oyster/,'shell'],[/珊瑚|coral/,'coral'],
  [/蟹壳|虫壳|龟甲|兽甲|外壳|甲片|甲壳|carapace|chitin|shell/,'carapace'],
  [/毒囊|毒液|蛇毒|venom/,'venom'],[/獠牙|尖牙|兽牙|兽齿|狼牙|象牙|fang|tooth|tusk/,'fang'],
  [/兽爪|利爪|钩爪|鹰爪|兽甲钩|爪尖|爪|爪刃|claw|talon/,'claw'],[/兽骨|骨骼|骨片|龙骨|骨粉|骨髓|骨刺|bone/,'bone'],
  [/羊角|独角|犀角|角尖|兽角|牛角|horn/,'horn'],[/蛋|卵|egg/,'egg'],[/兽肉|鲜肉|生肉|肉块|flesh|raw_meat/,'flesh'],
  [/毛皮|皮毛|皮草|兽毛|短绒|绒毛|鬃毛|白绒|狼毫|皮裘|fur|pelt|wool/,'fur'],
  [/兽皮|鹿皮|兽革|皮革|虎皮|蛇皮|狼皮|熊皮|皮料|hide|leather/,'leather'],
  [/凰羽|凤羽|赤羽|火羽|红羽|金羽|朱羽|赤翎|红翎|red_feather/,'red_feather'],
  [/翅|蝶翼|蝉翼|虫翼|wing/,'wing'],[/羽|翎|feather|plume/,'snow_feather'],
  [/云雾灵茶|茶芽|茶叶|灵茶|茶青|茶梗|茶树|茶园|茶圃|tea_leaf/,'tea_leaf'],[/灵木薪|柴薪|薪柴|木薪|firewood/,'firewood'],
  [/灵藻|水藻|海藻|藻|kelp|seaweed/,'glow_kelp'],[/月华莲|月莲|moon_lotus/,'moon_lotus'],
  [/雪莲|冰莲|寒莲|snow_lotus/,'snow_lotus'],[/莲花|莲蓬|莲子|莲心|荷花|莲|lotus/,'lotus'],
  [/开锋花|刃花|edge_flower/,'edge_flower'],[/雾心兰|兰花|幽兰|兰草|orchid/,'hush_orchid'],
  [/霜息花|霜花|冰花|雪花|寒花|frost_bloom/,'frost_flower'],[/穿风刺草|针草|剑草|刺草|needle_grass/,'needle_grass'],
  [/人参|灵参|神参|血参|山参|参须|ginseng/,'ginseng'],[/灵芝|云芝|神芝|雪芝|芝草|reishi/,'reishi'],
  [/花蜜|蜂蜜|蜜蜡|蜂巢|honey|wax/,'honey'],[/苔|moss/,'moss'],[/藤|vine/,'vine'],[/荆|藤刺|刺木|thorn/,'thorn'],
  [/种子|种籽|种苗|育苗|谷种|seed/,'seed'],[/葡萄|紫果|葡果|grape/,'grape'],
  [/桃|peach/,'peach'],[/草莓|红果|朱果|灵果|浆果|果实|果子|berry|fruit/,'berry'],
  [/稻|谷粒|麦穗|谷穗|灵米|grain/,'grain'],[/白露|朝露|凝露|露水|露珠|仙露|dew/,'dew'],
  [/菊|chrysanthemum/,'chrysanthemum'],[/梅花|桃花|红花|花朵|花瓣|花蕊|梨花|blossom|flower/,'blossom'],
  [/树根|灵根须|须根|老根|root/,'root'],[/枝叶|薄荷|新叶|嫩叶|草叶|灵叶|灵芽|leaf/,'mint'],
  [/聚灵草|草药|药草|青草|灵草|herb|grass/,'spirit_herb'],[/原木|木材|木料|树枝|木板|柴木|松木|wood_log|timber/,'wood_log'],
  [/丝绸|丝帛|布帛|绸缎|绢帛|锦缎|silk/,'silk'],[/丝线|红线|绳线|thread/,'thread'],
  [/结晶|晶体|灵晶|水晶|crystal/,'quartz']
]
const gear=[
  [/天戟|云戟|sky_halberd/,'sky_halberd'],[/翠玉双刀|玉双刃|jade_knives/,'jade_knives'],[/鹤羽扇|云鹤扇|crane_fan/,'crane_fan'],
  [/山门图|门楼图|山门式样|gate_plan/,'gate_plan'],[/鉴宝镜|放大镜|loupe/,'loupe'],[/磨玉轮|打磨轮/,'wheel'],
  [/撕破|破卷|破书|残书|破损古卷|torn_book/,'torn_book'],[/墨锭|墨条|ink_stick/,'ink_stick'],
  [/绢衣|纱袍|丝衣|丝袍|薄绢|silk_(robe|armor|gown)/,'gauze_robe'],[/羽衣|羽袍|翠衫|翠羽|青衫/,'jade_robe'],
  [/飞舟|飞船|楼船|airship/,'airship'],[/御剑|飞行剑|sword_flight/,'sword_flight'],
  [/药图|百草图|草本志|草药图|药典/,'lesson_herb'],[/游历图|路引图|驿路图|舆图|地图|road_map/,'road_map'],
  [/通行符|通行证|通行令|路引|travel_pass/,'travel_pass'],[/门匙|钥匙|room_key/,'room_key'],
  [/纸鹤|信笺|书信|传音|crane|letter/,'paper_crane'],[/信物|令牌|令符|令箭|腰牌|令印|badge/,'badge'],
  [/图纸|图谱|设计图|阵图|蓝图|图样|blueprint/,'blueprint'],[/契约|契书|合约|契据|contract/,'contract'],
  [/宝匣|宝箱|木匣|秘匣|coffer/,'coffer'],[/礼盒|礼包|礼物|礼匣|gift/,'gift'],
  [/香炉|香鼎|熏炉|incense/,'incense'],[/星门|传送门|portal/,'portal'],[/阵盘|罗盘|星盘|compass/,'compass'],
  [/药杵|石臼|药臼|药钵|mortar/,'mortar'],[/药篓|药篮|竹篓|basket/,'basket'],[/锄|矿镐|铁镐|pickaxe/,'pickaxe'],
  [/镰|sickle/,'sickle'],[/木刨|刨刀|plane/,'plane'],[/砚|墨锭|inkstone/,'inkstone'],[/绳索|长绳|rope/,'rope'],
  [/酒葫芦|葫芦|gourd/,'gourd'],[/敛息衣|斗篷|斗蓬|兜帽|披风|披挂|蓑衣|cloak/,'cloak'],
  [/披帛|披巾|丝带|绫罗|绫带|披纱|stole/,'stole'],[/纱衣|纱裳|霓裳|罗裳|长裙|裙袂|罗裙|轻衣|轻纱|gown/,'gown'],
  [/护腕|护臂|腕甲|臂甲|铁腕|bracer/,'bracer'],[/铠|盔|战甲|护甲|鳞甲|软甲|锁甲|衣甲|armor|armour/,'armor'],
  [/袍|法衣|外衣|衣裳|上衣|长衫|道服|布衣|robe/,'robe'],[/靴|履|鞋|足具|boot|shoe/,'boots'],
  [/腰带|腰封|腰链|束带|belt/,'belt'],[/项链|项圈|项坠|颈链|璎珞|necklace|collar/,'necklace'],
  [/镯|镣铐|手链|腕链|手环|腕环|手铐|bangle|bracelet/,'bangle'],[/脚链|踝|脚环|细链|anklet/,'anklet'],
  [/发簪|珠钗|钗|簪|发饰|头饰|hairpin/,'hairpin'],[/面具|面纱|面罩|mask/,'mask'],[/发冠|宝冠|玉冠|凤冠|crown/,'crown'],
  [/指环|戒指|戒子|扳指|纳戒|ring/,'ring'],[/铃|chime/,'bell'],[/月.*灯|星.*灯|寒灯|银灯|灯.*月|moon_lamp/,'moon_lamp'],
  [/灯|lantern|lamp/,'lantern'],[/镜|mirror/,'mirror'],[/塔|pagoda/,'tower'],[/扇|fan/,'fan'],[/伞|umbrella/,'parasol'],
  [/笛|箫|flute/,'flute'],[/琴|筝|瑟|zither/,'zither'],[/古钟|铜钟|钟|bronze_bell/,'bronze_bell'],[/宝印|玉印|天印|法印|镇印|印章|玺|seal/,'seal'],
  [/阴阳|太极|珠|orb/,'orb'],[/拂尘|whisk/,'whisk'],[/香囊|锦囊|储物|袋|pouch/,'pouch'],
  [/佩|玉坠|挂坠|挂饰|pendant/,'pendant'],[/杖|棍|staff/,'staff'],[/碎片|残片|断剑|残刃|断刃|shard/,'shards'],
  [/机关雷|地雷|陷阱|伏雷|trap/,'trap'],[/星魂|器灵|灵魄|魂晶|魂石|soul/,'soul'],[/瓶|壶|罐|flask/,'flask']
]
const pet=[
  [/松鼠|squirrel/,'squirrel'],[/狐|fox/,'fox'],[/狼|犬|狗|wolf|hound/,'wolf'],[/雪鸮|猫头鹰|鸮|owl/,'owl'],
  [/虎|豹|狮|tiger|leopard/,'tiger'],[/兔|rabbit|hare/,'rabbit'],[/凤|凰|鸾|朱雀|金乌|phoenix/,'phoenix'],
  [/雀|鸟|燕|雁|鹰|鹤|鸽|鹭|鹏|雕|鸡|雉|鸦|隼|鹞|sparrow|bird|crane|eagle/,'sparrow'],
  [/鹿|麂|獐|麒麟|deer|fawn/,'deer'],[/龙|蛟|dragon/,'dragon'],[/蛇|蟒|snake/,'snake'],
  [/龟|玄武|鳖|turtle/,'turtle'],[/猫|狸|cat/,'cat'],[/鲤|鱼|鲲|koi|fish/,'koi'],
  [/蛾|蝶|蜂|虫|蝉|moth|butterfly/,'moth'],[/貂|獭|鼬|鼠|marten|otter/,'marten']
]
const food=[
  [/汤圆|元宵|团子|圆子|dumpling/,'dumpling'],[/茶壶|茶具|teapot/,'tea_pot'],[/茶|茗|tea/,'tea_cup'],
  [/酒|酿|wine/,'wine'],[/粥|糜|porridge/,'porridge'],[/羹|汤|煲|broth|soup/,'broth'],
  [/蔬|炒菜|素菜|清炒|greens/,'greens'],[/烤|串|炙|roast|skewer/,'skewers'],[/肉|排骨|meat|braise/,'braise'],
  [/酥|馅饼|月饼|糕|点心|饴|cake/,'cake'],[/包子|馒头|饺|蒸笼|包点|bun/,'bun'],[/面|粉丝|noodle/,'noodles'],
  [/鱼|鲤|鲫|fish/,'fish'],[/粮|干饼|面饼|干馍|ration/,'rations'],[/脯|干果|蜜饯|枣|果干|nut/,'dried_fruit'],
  [/菌|菇|笋|蕈|mushroom/,'mushroom_dish'],[/米|饭|rice/,'rice']
]
const pills=[
  [/金匣丹|金匣|镶金|gold_pill/,'gold_pill'],[/灵膏|凝露膏|balm/,'balm'],
  [/废丹|乱丹|败丹|残渣|药渣|丹渣|焦丹|ruined|waste/,'ruined_pill'],[/毒|瘴|煞丸|poison/,'poison'],
  [/膏|外敷|ointment/,'cream'],[/散|药粉|止血|和络|powder/,'bruise_powder'],[/静心|定神|清心|安神|凝神|净心|养魂|醒神|calm/,'calm_pill'],
  [/破境|冲关|筑基|越阶|冲境|突破|破障|破关|雷|break/,'gate_pill'],[/气|元灵|灵力|聚元|聚灵|修为|吐纳|qi_pill/,'qi_pill'],
  [/回元|回春|还阳|还魂|补元|复元|养元|回体|heal|recover/,'recovery_pill'],[/养血|赤血|气血|血|赤丸|blood/,'blood_pill'],
  [/莲|粉黛|桃花|玉露|月华|lotus/,'lotus_pill'],[/寒|霜|冰|雪|ice|frost/,'ice_pill'],
  [/淬体|益寿|延寿|人参|温补|锻体|参|体魄|nourish/,'root_pill'],[/火|炎|烈|阳|凤|fire/,'fire_pill'],
  [/木|草|药|翠|碧|绿|青|herb/,'herb_pill']
]
const tools=[
  [/符笔|灵笔|朱笔|神笔|制符笔|画笔|brush/,'rune_brush'],[/炼器台|锻造台|铸台|炼器炉|铁砧|炉台|器台|锻台|锻炉|forge_table|anvil/,'forge_table'],
  [/丹炉|药炉|炼丹|炼炉|宝炉|药鼎|炉鼎|炉|丹鼎|鼎|cauldron|furnace/,'pill_furnace']
]
const blades=[
  [/戟|偃月|halberd/,'halberd'],[/枪|矛|长槊|spear|lance/,'spear'],[/刀|斩马|长刃|saber|sabre/,'saber'],
  [/匕首|短刃|双刃|短剑|双剑|飞刃|dagger/,'dagger'],[/战锤|巨锤|重锤|金锤|warhammer/,'warhammer'],
  [/锤|槌|锻锤|hammer/,'hammer'],[/斧|钺|axe/,'axe'],[/弓|弩|箭|bow/,'bow']
]
const charms=[
  [/破妄|鉴宝|透视|明鉴|照真|辨真|truth/,'truth_talisman'],[/隐|匿|敛|匿名|veil/,'veil_talisman'],
  [/引雷|雷|电|thunder/,'thunder_talisman'],[/炎|火|焰|燃|fire/,'fire_talisman'],
  [/冰|寒|霜|雪|ice/,'ice_talisman'],[/缚|木|藤|禁锢|束缚|wood/,'wood_talisman'],
  [/剑|斩|金锋|sword/,'sword_talisman'],[/防|守|护|灵盾|guard/,'guard_talisman']
]
const arrays=[
  [/阵旗|旗帜|战旗|阵幡|幡|旗|flag/,'flags'],[/杀|戮|攻|屠|灭|kill/,'kill_array'],[/隐|迷|匿|雾|幻|veil/,'veil_array'],
  [/护|防|山门|卫|守|盾|ward|guard|def/,'ward_array'],[/聚灵|聚气|修炼|周天|聚元|qi_array/,'qi_array']
]
function physical(v){
  const keys=['reach','mass','focus']
  const [r,m,f]=keys.map((k,i)=>Number(v?.[k]??v?.[i]))
  if(![r,m,f].every(n=>Number.isFinite(n)&&n>=0))return ''
  if(r>Math.max(m,f))return 'spear'
  if(m>Math.max(r,f))return 'warhammer'
  if(f>Math.max(r,m))return 'thunder_sword'
  return r>0?'metal_sword':''
}
const bladeOf=new Map(Object.entries({ice:'ice_sword',water:'ice_sword',fire:'fire_sword',wood:'wood_sword',earth:'earth_sword',metal:'metal_sword',thunder:'thunder_sword',wind:'wood_sword'}))
const pillOf=new Map(Object.entries({ice:'ice_pill',water:'calm_pill',fire:'fire_pill',wood:'herb_pill',earth:'root_pill',metal:'qi_pill',thunder:'gate_pill',wind:'recovery_pill'}))
const charmOf=new Map(Object.entries({ice:'ice_talisman',water:'ice_talisman',fire:'fire_talisman',wood:'wood_talisman',earth:'guard_talisman',metal:'sword_talisman',thunder:'thunder_talisman',wind:'veil_talisman'}))
const trackOf=new Map(Object.entries({alchemy:'pill_furnace',forging:'forge_table',talisman:'rune_brush'}))
const grandTool=new Map(Object.entries({pill_furnace:'jade_furnace',forge_table:'silver_table',rune_brush:'plume_brush'}))
const lessons=new Map(Object.entries({
  alchemy:'lesson_alchemy',brew:'lesson_alchemy',forging:'lesson_forging',forge:'lesson_forging',
  talisman:'lesson_talisman',array:'lesson_array',building:'lesson_building',gardening:'lesson_gardening',
  husbandry:'lesson_husbandry',breed:'lesson_husbandry',cooking:'lesson_cooking',research:'lesson_research',
  meditate:'lesson_meditate',sword:'lesson_sword',herb:'lesson_herb',orbit:'lesson_orbit'
}))
const transport=[
  [/星门|传送|挪移|portal|teleport/,'gate_route'],[/飞舟|飞船|楼船|airship/,'airship'],
  [/渡船|舟|船|渡口|水路|ferry|boat|ship/,'ferry'],[/马车|驿车|车驾|carriage/,'carriage'],
  [/马匹|驿马|骑马|horse/,'horse'],[/御剑|御空|飞行|fly|sword_flight/,'sword_flight'],
  [/通行|路引|pass/,'travel_pass'],[/费用|路费|过路费|toll/,'toll'],[/舆图|地图|map/,'road_map']
]
const estate=new Map(Object.entries({
  shop:'shop_stall',hall:'sect_gate',cave:'cave_home',room:'quiet_room',venue:'guild_hall',stele:'stone_stele',
  garden:'herbal_garden',greenhouse:'greenhouse',extension:'quiet_room',mine:'ore_vein',workshop:'artisan_yard',portal:'portal'
}))
const pools=[
  [/温室|暖棚|暖房|greenhouse/,'greenhouse'],[/茶树|茶园|茶圃|茶田|tea_?field/,'tea_field'],
  [/药圃|药田|药园|药栏|herb_?(patch|garden)/,'herbal_garden'],[/矿脉|矿床|矿场|矿井|采掘|露天矿|mine|vein/,'ore_vein'],
  [/冶金|冶炼|金工|铁匠|冶坊|铸坊|锻坊|熔炉|熔炼|炼器坊|foundry|forge/,'foundry'],
  [/渔|莲池|池塘|鱼塘|灵池|湖畔|溪潭|fishery|pond/,'fish_pond'],[/泉|灵井|潭水|spring|well/,'spirit_spring'],
  [/古迹|废墟|遗藏|遗迹|遗址|废城|ruin/,'ruin_cache'],[/灵兽栏|兽栏|兽园|牧场|兽舍|barn/,'beast_pen'],
  [/木场|林场|伐木|木材场|木坊|lumber/,'lumberyard'],[/树|林地|树林|forest|tree/,'resin_tree'],
  [/坊|作场|匠场|工场|工房|workshop|mill/,'artisan_yard']
]
const seals=itemCatalog.filter(t=>t.sheet==='seals')
const cords=itemCatalog.filter(t=>t.sheet==='cords')
function design(text){
  // Decorative motif only. No inferred rarity, strength or magic effects.
  let h=2166136261
  for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  return (h^(h>>>15))>>>0
}
function deedArt(row,d,name){
  const value=d?.deed||row.deed||row
  if(value.org_id||value.org||/宗门地契|宗产|公产地契/.test(name))return 'sect_deed'
  if(value.tier==='prime'||value.prime===true||/黄金地契|黄金地块|黄金空地/.test(name))return 'prime_deed'
  return 'land_deed'
}
function arrayArt(row,d,name){
  const sigils=[d?.array?.tags,row?.array?.tags,row?.tags,d?.tags].flatMap(t=>Array.isArray(t)?t.map(read):[])
  const tag=match(sigils.join(' '),arrays)
  return tag||match(name,arrays)||'tablets'
}
function swordFor(name,element){
  if(/血|魔|煞|冥|暗|黑|弑|渊|夜|黯/.test(name))return 'blood_sword'
  if(/雷|霆|电|霄|轰|紫/.test(name))return 'thunder_sword'
  if(/炎|火|燃|烈|炽|赤|红|烛|焰|阳/.test(name))return 'fire_sword'
  if(/霜|雪|冰|水|寒|月|蓝|潮|海|澜/.test(name))return 'ice_sword'
  if(/木|松|竹|玉|翠|碧|青|柳|风|花|春/.test(name))return 'wood_sword'
  if(/巨|阔|重|镇|山|峰|岳|坤|岩/.test(name))return 'earth_sword'
  return bladeOf.get(element)||'metal_sword'
}

// Keep unauthenticated details out of the identity choice. Names from players
// can suggest artwork, never resource paths or HTML.
function identify(input,detail){
  if(typeof input==='string'){
    const id=resolve(code(input))
    if(id)return {key:id,source:'key'}
  }
  const obj=typeof input==='object'&&input?input:{name:read(input)}
  const row=obj.item&&typeof obj.item==='object'?obj.item:obj
  const d=detail?.data??detail
  const meta=d?.meta||row.meta
  const ids=[d?.inspected&&d?.true_item_key,d?.key,d?.item_key,row.key,row.item_key,obj.terms?.item_key,obj.item_key,row.material_key,row.resource_key,row.crop,obj.target_key,typeof obj.item==='string'?obj.item:''].map(code).filter(Boolean)
  const title=[...names(d),...names(row),...names(meta),field(obj.terms?.item_name),field(row.pet?.species),field(d?.pet?.species)].filter(Boolean)
  const name=title.join(' ')
  const forms=[d?.kind,row.kind,row.type,row.typeKey,d?.type,meta?.kind,row.item_kind].map(read)
  const kind=[...forms,...ids].join(' ')
  const all=name+' '+kind
  const pick=(key,source='form')=>({key,source})
  const element=elementOf(d,meta,row)
  const custom=/自制|自铸|自创|炼制|custom|craft|mystery_/.test(kind)
  const tool=trackOf.get(read(d?.dedicated_track||row.dedicated_track))||(!/香炉|香鼎|熏炉/.test(name)&&match(name,tools))
  const item=ids.map(resolve).find(Boolean)
  const manual=read(d?.slot||row.slot||meta?.slot)
  if(!item&&!manual&&!custom&&!forms.some(Boolean)){
    const exact=title.map(t=>labels.get(t)).find(Boolean)
    if(exact)return pick(exact,'name')
  }
  if(forms.includes('lesson')||forms.includes('course'))return pick(lessons.get(read(row.track))||'lesson','track')
  if(forms.includes('route')||forms.includes('travel')){
    const route=[row.mode,row.via,row.method,row.transport,...ids].map(read).join(' ')
    return pick(row.link_id?'gate_route':match(route,transport)||match(name,transport)||'route','route')
  }
  if(forms.includes('plot'))return pick(row.tier==='prime'||row.prime===true?'prime_plot':'plot','land')
  if(d?.deed||row.deed||forms.includes('deed')||item==='land_deed'||row.plot_id&&!item)
    return pick(deedArt(row,d,name),'key')
  // Concrete kinds outrank incidental words in names (e.g. an array named after a furnace).
  if(forms.includes('array')||row.array||d?.array)return pick(arrayArt(row,d,name),'array')
  if(forms.includes('armor')||forms.includes('armour'))
    return pick(match(name,gear)||(/silk|纱|绢/.test(all)?'gauze_robe':match(kind,gear)||'armor'),'armor')
  const place=forms.map(k=>estate.get(k)).find(Boolean)
  if(place)return pick(place,'place')
  if(forms.includes('resource')||forms.includes('pool')){
    const pool=match(name,pools)||match(kind,pools)
    if(pool)return pick(pool,'pool')
  }
  if(item&&!grandTool.has(item)&&!['book','paper','armor'].includes(item))return pick(item,'key')
  if(!item&&row.item_id&&!name&&!kind.trim())return pick('wrapped_goods','wrapped')
  if(!item&&/废|碎|残纸|矿渣|药渣|炉渣|破书|破卷/.test(name)){
    const remnant=match(name,material)||match(name,gear)
    if(remnant&&keys.get(remnant)?.sheet==='salvage')return pick(remnant,'salvage')
  }
  if(/地契|田契|不动产契/.test(name))return pick(deedArt(row,d,name),'land')
  const isCharm=/talisman|charm/.test(kind)
  const secret=ids.some(k=>k.startsWith('mystery_'))
  if(isCharm&&secret&&!d?.inspected){
    const flavor=field(row.display_name_ugc)||field(row.name)||field(row.display_name)||ids[0]
    return pick(seals[design(flavor)%seals.length].key,'seal')
  }
  if(isCharm&&forms.includes('talisman')){
    return pick(match(all,charms)||charmOf.get(element)||seals[design(name)%seals.length].key,'kind')
  }
  if(manual==='xinfa'||manual==='gongfa'||/manual|xinfa|gongfa|scroll|功法|心法|功诀|法诀|剑诀|剑谱|残卷|抄本/.test(all)){
    const slot=manual==='xinfa'||(!manual&&/心法|xinfa/.test(all))?'xinfa':'gongfa'
    const hint=element||match(name,[[/雷|电|霆/,'thunder'],[/冰|霜|雪|寒/,'ice'],[/风|凌空|步法|凌虚/,'wind'],[/木|青云|竹|春/,'wood'],[/火|炎|阳|赤/,'fire'],[/土|山|石|地/,'earth'],[/金|刀|剑|斩/,'metal'],[/水|海|潮|波|溪/,'water']])
    return pick(hint?slot+'_'+hint:'book',element?'element':'form')
  }
  if(/(^|[\s_])(pet|beast|familiar)([\s_]|$)/.test(kind)||row.pet||d?.pet||/灵宠|灵兽|幼兽|妖宠/.test(name))return pick(match(all,pet)||'egg','kind')
  if(/(^|[\s_])(food|dish|meal|cook|cuisine)([\s_]|$)/.test(kind)||/药膳|灵膳|羹|炖|清蒸|汤圆|蜜饯|蒸鱼|粥|炒菜/.test(name))return pick(match(all,food)||'broth','kind')
  if(tool||grandTool.has(item)){
    const base=tool||item
    return pick(/玉炉|神炉|天炉|仙炉|玉鼎|龙砧|神笔|翎笔|高阶|精制|极品|天工|镇世|凤羽/.test(name)||custom?grandTool.get(base):base,'tool')
  }
  if(/符纸|符箓纸|朱砂纸|黄纸/.test(name))return pick('talisman_paper','name')
  const direct=title.map(t=>resolve(code(t))).find(Boolean)
  if(direct&&!custom)return pick(direct,'name')
  if(/阵眼|阵旗|阵幡|布阵|聚灵阵|护阵|杀阵|隐阵|阵基|阵石|阵器/.test(name)||/array/.test(kind)||row.track==='array')
    return pick(arrayArt(row,d,name),'array')
  if(/talisman|charm|符|符箓/.test(all))return pick(match(all,charms)||charmOf.get(element)||'talisman_paper','kind')
  if(/药丹|灵药|[散丸丹膏]$|汤药|废丹|乱丹/.test(name)||/pill|potion|medicine/.test(kind)||d?.medicine||row.medicine){
    if(/妖丹|内丹|丹砂/.test(name))return pick(match(name,material)||'demon_core')
    const med=d?.medicine||row.medicine
    const formula=med?.break_bonus>0?'gate_pill':med?.healing>0?'recovery_pill':med?.stamina>0?'root_pill':med?.qi_pct>0?'qi_pill':''
    if(secret&&!d?.inspected&&!formula)return pick('sealed_elixir','sealed')
    return pick(match(all,pills)||formula||pillOf.get(element)||'recovery_pill','kind')
  }
  if(/material|resource|refined/.test(kind)){
    const raw=match(all,material)
    if(raw)return pick(raw,'material')
  }
  if(/玉简|简牍|书简|书卷|竹简|纸卷/.test(name))return pick(/玉简/.test(name)?'jade_slip':'paper')
  if(/武器|兵器|weapon|blade|sword|甲|equipment|artifact|relic|法器|饰品|神兵|gear/.test(kind)||/戟|枪|剑|刀|杖|刃|斧|神兵|戈|戚|兵器|灵兵/.test(name)){
    const specific=match(name,gear)||match(all,blades)
    if(specific)return pick(specific==='spear'&&(/冰|寒|雪|霜|水/.test(name)||element==='ice'||element==='water')?'ice_spear':specific)
    if(/剑|剑锋|sword/.test(all))return pick(swordFor(name,element))
  }
  const shaped=physical(d?.shape||row.shape||meta?.shape)
  if(shaped)return pick(shaped==='spear'&&['ice','water'].includes(element)?'ice_spear':shaped,'shape')
  const named=match(name,gear)||match(name,blades)
  if(named)return pick(named)
  if(/weapon|sword|blade|兵器|武器|神兵|镇世/.test(all))return pick(swordFor(name,element),'kind')
  if(item||direct)return pick(item||direct,'key')
  const raw=match(all,material)
  if(raw)return pick(raw,'material')
  if(/material|resource|refined/.test(kind)){
    const hint=match(all,[[/草|叶|芽|花|苗|根|药|植物|种/,'spirit_herb'],[/铁|矿|钢/,'spirit_ore'],[/木|薪/,'wood_log'],[/石|砂|岩|晶/,'quartz'],[/皮/,'leather']])
    return pick(hint||'basket','kind')
  }
  const known=match(all,gear)||match(all,blades)||match(all,food)||match(name,pet)
  if(known)return pick(known)
  if(/book|图鉴|书页|法典|文献|藏经|书册/.test(all))return pick('book','kind')
  if(/防具|armor/.test(kind))return pick('armor','kind')
  if(/tool|工具|器具/.test(kind))return pick('hammer','kind')
  if(/artifact|relic|法宝|法器/.test(kind))return pick(secret&&!d?.inspected?'sealed_relic':'orb','kind')
  if(/equipment|gear|饰品/.test(kind))return pick('pendant','kind')
  if(/soul|spirit_vessel/.test(kind))return pick('soul','kind')
  if(row.item_key&&(row.qty!=null||row.item_id))return pick('wrapped_goods','wrapped')
  return pick('coffer','unknown')
}

export function itemInfo(item,detail=null){
  const {key,source}=identify(item,detail)
  const entry={...(keys.get(key)||keys.get('coffer')),source}
  // Pick a stable cord and knot position from the displayed title only. No
  // player ids or arbitrary strings are persisted or sent to the DOM.
  const row=item?.item&&typeof item.item==='object'?item.item:item
  if(!row||typeof row!=='object'||source==='unknown')return entry
  const d=detail?.data??detail
  const title=field(row.display_name_ugc)||field(row.name_ugc)||names(row)[0]||names(d)[0]
  if(!title)return entry
  if(/^(xinfa|gongfa)_/.test(key)){
    const known=manualIndex.get(key+'#'+design(field(row.name)||title))
    if(known&&keys.has(known.key)){
      const cover={...keys.get(known.key),source:'motif',classKey:key}
      if(!known.mark)return cover
      Object.assign(entry,cover)
    }
  }
  if(labels.has(title))return entry
  const kind=[row.kind,row.key,row.item_key,row.slot,d?.kind,d?.slot].map(read).join(' ')
  if(entry.sheet==='seals'||source==='array'||source==='pool'||/^(xinfa|gongfa)_/.test(entry.key)
    ||/manual|gongfa|xinfa|mystery_|custom|craft/.test(kind)||row.display_name_ugc||row.name_ugc){
    const stamp=design(key+'·'+title)
    entry.knot=cords[stamp%cords.length]
    entry.mount=(stamp>>>8)&15
  }
  return entry
}
export function itemKey(item,detail=null){return itemInfo(item,detail).key}

const path=sheet=>'/static/art/items/'+sheet+'.webp'
const pct=n=>Number((n*100).toFixed(5))+'%'
function sprite({sheet,index},mount,base){
  const [W,H,cells]=frames[sheet]
  const [x,y,w,h]=cells[index],long=Math.max(w,h)
  const scale=mount==null?1:(mount&8 ? .49 : .39)
  const width=w/long*scale,height=h/long*scale
  const inset=mount&4 ? .165 : .025
  let left=mount&1 ? inset : 1-inset-width
  let top=mount&2 ? .03 : .97-height
  if(base?.sheet==='seals'){
    const [a,b,y0]=sealAnchors[base.index][mount&2 ? 0 : 1]
    const x0=mount&1 ? a+(b-a)*inset : b-(b-a)*inset
    left=Math.min(1-width,Math.max(0,x0-width/2))
    top=Math.min(1-height,Math.max(0,y0-height*.08))
  }
  return {W,H,x,y,w,h,width,height,left,top}
}
function paint(node,entry,mount,base){
  const {W,H,x,y,w,h,width,height,left,top}=sprite(entry,mount,base)
  const image=document.createElement('span')
  image.className=mount==null?'item-paint':'item-knot'
  image.style.width=pct(width)
  image.style.height=pct(height)
  if(mount!=null){
    image.style.left=pct(left)
    image.style.top=pct(top)
  }
  image.style.backgroundImage='url("'+path(entry.sheet)+'")'
  image.style.backgroundSize=pct(W/w)+' '+pct(H/h)
  image.style.backgroundPosition=pct(x/(W-w))+' '+pct(y/(H-h))
  node.append(image)
}
export function itemPic(item,cls='',detail=null){
  const entry=itemInfo(item,detail)
  const node=document.createElement('span')
  node.className='item-art'+(cls?' '+cls:'')
  node.dataset.itemArt=entry.key
  node.setAttribute('aria-hidden','true')
  paint(node,entry)
  if(entry.knot)paint(node,entry.knot,entry.mount,entry)
  return node
}

// Animation only keeps recent atlas handles. Repeated requests share the same
// browser resource as the CSS, without retrying a failed image on every frame.
const images=new Map()
const art=sheet=>{
  if(!images.has(sheet)){
    if(typeof Image!=='function')return null
    const image=new Image()
    image.decoding='async'
    image.src=path(sheet)
    if(images.size>=6)images.delete(images.keys().next().value)
    images.set(sheet,image)
  }
  return images.get(sheet)
}
// A sword, axe, pick or brush can enter the frame immediately. Decode
// just these hand-held atlases away from the first synchronous draw.
const racks=new Map()
async function warmSheet(sheet){
  if(typeof Image!=='function')return false
  const rack=racks.get(sheet)
  if(rack&&!rack.fallback)return rack.ready
  if(!rack&&globalThis.createImageBitmap&&['blades','workshop','salvage'].includes(sheet)){
    const slot={}
    racks.set(sheet,slot)
    slot.ready=fetch(path(sheet),{credentials:'omit'})
      .then(r=>r.blob()).then(data=>createImageBitmap(data))
      .then(bitmap=>{slot.bitmap=bitmap;return true})
      .catch(()=>{slot.fallback=true;return art(sheet).decode().then(()=>true,()=>false)})
    return slot.ready
  }
  return art(sheet).decode().then(()=>true,()=>false)
}
function drawable(sheet){
  const slot=racks.get(sheet)
  if(slot&&!slot.fallback)return slot.bitmap
  const image=art(sheet)
  return image?.complete&&image.naturalWidth?image:null
}
export async function warmItem(item,detail=null){
  const entry=itemInfo(item,detail)
  const parts=[warmSheet(entry.sheet)]
  if(entry.knot)parts.push(warmSheet(entry.knot.sheet))
  return (await Promise.all(parts)).every(Boolean)
}
// At different camera distances a thin sword or a flower may occupy only
// a few dozen pixels. Filter the isolated sprite to a stable scale first,
// keeping interpolation away from the adjacent cells of the atlas.
const details=new Map()
function closeUp(sheet,index,source,sw,sh,u,v,ratio){
  let level=0
  while(level<4&&ratio<.59){level++;ratio*=2}
  const key=sheet+':'+index+':'+level
  if(details.has(key))return details.get(key)
  const sprite=document.createElement('canvas')
  sprite.width=Math.ceil(sw/2**level);sprite.height=Math.ceil(sh/2**level)
  const ctx=sprite.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(source,u,v,sw,sh,0,0,sprite.width,sprite.height)
  if(details.size>=20)details.delete(details.keys().next().value)
  details.set(key,sprite)
  return sprite
}
export function drawItem(ctx,item,x,y,w,h,detail=null){
  const {sheet,index,knot,mount}=itemInfo(item,detail),image=drawable(sheet)
  if(!ctx||!image||!(w>0&&h>0))return false
  const [u,v,sw,sh]=frames[sheet][2][index]
  const size=Math.min(w/sw,h/sh)
  const filter=ctx.imageSmoothingQuality
  const t=ctx.getTransform()
  const tile=closeUp(sheet,index,image,sw,sh,u,v,size*Math.hypot(t.a,t.b))
  if(filter!=='low')ctx.imageSmoothingQuality='low'
  ctx.drawImage(tile,x+(w-sw*size)/2,y+(h-sh*size)/2,sw*size,sh*size)
  if(filter!=='low')ctx.imageSmoothingQuality=filter
  if(knot){
    const decoration=drawable(knot.sheet)
    if(decoration){
      const p=sprite(knot,mount,{sheet,index}),side=Math.min(w,h)
      ctx.drawImage(decoration,p.x,p.y,p.w,p.h,x+(w-side)/2+side*p.left,y+(h-side)/2+side*p.top,side*p.width,side*p.height)
    }
  }
  return true
}
