// The primary sound follows the picture being viewed, including remote visits.
// A quieter secondary layer follows time of day, shelter and the surrounding biome.
import {snowFields,stormFields,sandFields} from './breeze.js'
import {interiors} from './interior.js'
const rooms=new Set(interiors)
const ports=new Set(['sunken_port','coral_market_isle','ice_harbor_camp'])
const streets=new Set(['spirit_market','central_plaza','lingxi_town','cloud_step_town','west_courier_town','beiguan_post'])
const sanctums=new Set(['qingyun_gate','star_observatory','ancient_sword_tomb','frozen_sanctum','azure_sword_peak'])
const smithies=new Set(['star_kiln','alchemy_hall','vent_bay','red_smokers'])
const streams=new Set(['herb_garden','spirit_valley','mist_grove','jade_creek_mine'])
const groves=new Set(['misty_forest','root_cliff','bamboo_mist_slope','pine_ridge','emerald_ridge'])
const shore=new Set(['shell_strand','black_reef_shoal','ironwood_isle'])
const deeps=new Set(['whale_deep','sunken_ship_grave','abyss_outskirts','abyss_ruins','taixu_leyline'])
const ravines=new Set(['starfall_gorge','venom_canyon','broken_star_crater','celestial_herb_abyss','thousand_blade_cliff'])
const terrain=(a,b,mix=.38,space=.11,ground='stone')=>({layers:[[a,1],[b,mix]],space,ground})

export function soundScene(id,phase='day'){
  const night=phase==='night',late=night||phase==='dusk'
  const wild=late?'dusk':'grove'
  if(rooms.has(id)){
    const k=id.slice(5)
    if(k.startsWith('ink_')){
      const outside=/desert|gale/.test(k)?'sand':/sea|docks|reef|coral/.test(k)?'coast':
        /north|steppe|hollow|pass/.test(k)?'snow':/iron|splinter|clay/.test(k)?'forgeyard':
        k==='ink_observatory'?'bells':/forest|pine/.test(k)?'canes':k==='ink_market'?'town':
        k==='ink_brook'?'brook':'chamber'
      return terrain('library',outside,late?.27:.54,.16,'wood')
    }
    if(k.startsWith('bed_')){
      if(/pond|wheel|spring|valley/.test(k))return terrain('brook',wild,.54,.11,'earth')
      if(/bamboo|peach/.test(k))return terrain('canes',wild,.73,.09,'earth')
      if(/meteor|eclipse|cloud|moon/.test(k))return terrain(late?'dusk':'bells',late?'bells':'grove',.48,.17,'earth')
      if(/house|court|gold|roof/.test(k))return terrain(wild,late?'chamber':'town',.26,.13,'wood')
      if(/lagoon|canal/.test(k))return terrain('brook','coast',.64,.13,'shore')
      if(/greenhouse|thaw/.test(k))return terrain('chamber','brook',.68,.13,'earth')
      if(/pine/.test(k))return terrain('snow','canes',.48,.11,'snow')
      if(/shell|ship|cliff|light|tide/.test(k))return terrain('coast',wild,.43,.12,'shore')
      if(/winter|glacier|wreck|frost/.test(k))return terrain('snow','chamber',.56,.13,'snow')
      if(/oasis|cactus/.test(k))return terrain('sand',wild,.43,.08,'sand')
      if(/bridge|geode|comet|crag/.test(k))return terrain('grotto',wild,.48,.23,'earth')
      return terrain(wild,'chamber',.47,.1,'earth')
    }
    if(/rift|portal_stars|wreck_cave/.test(k))return terrain('grotto','abyss',.73,.31)
    if(/market_library|north_scroll|stele|sea_chart/.test(k))return terrain('library',k==='north_scroll'?'snow':k==='sea_chart'?'coast':'chamber',.44,.15,'wood')
    if(/north_bell|orrery|plaza_harp|sword_valley|hall_blade/.test(k))return terrain('bells',k==='north_bell'?'snow':'chamber',.46,.27)
    if(/quiet_lotus|brook_lantern|hall_river|hall_fall|lab_herb/.test(k))return terrain('brook','chamber',.72,.16,'wood')
    if(/forest_bamboo|plaza_ginkgo|hall_root/.test(k))return terrain('canes',wild,.61,.13,'wood')
    if(/hall_iron|hall_smith/.test(k))return terrain('forgeyard','fire',.68,.19)
    if(/sanctuary|north_hearth|quiet_ember|inn_west/.test(k))return terrain('fire','chamber',.58,.16,'wood')
    if(/sea_storm/.test(k))return terrain('chamber','rain',.52,.17,'wood')
    if(/sea_|hall_harbor|venue_sea|hall_reef|north_pool/.test(k))return terrain('chamber','coast',.54,.19,'wood')
    if(/north_|snow|quiet_frost/.test(k))return terrain('chamber','snow',.56,.19,'wood')
    if(/market_(lights|jade|kite)|venue|brook_dyer/.test(k))return terrain('chamber','town',late?.21:.55,.16,'wood')
    if(/hall_(mist|apothecary)/.test(k))return terrain('chamber',wild,.52,.15,'wood')
    if(k.startsWith('hall_'))return terrain('chamber','grotto',.42,.26)
    return terrain('chamber',night?'dusk':'snow',.27,.18,'wood')
  }
  if(ports.has(id))return terrain('coast',id==='ice_harbor_camp'?'snow':'town',night?.29:.69,.11,'shore')
  if(streets.has(id)){
    const air=sandFields.has(id)?'sand':snowFields.has(id)?'snow':wild
    return night?terrain(air,'town',.29):terrain('town',air,phase==='day'?.33:.54)
  }
  if(stormFields.has(id))return terrain('rain',id==='maelstrom_trench'?'abyss':'snow',.49,.22)
  if(sanctums.has(id))return terrain('bells',snowFields.has(id)?'snow':wild,.49,.21)
  if(id==='tea_house')return terrain('chamber',late?'dusk':'town',.41,.19,'wood')
  if(id==='craft_valley'||id==='anvil_town')return terrain('forgeyard',id==='anvil_town'?'town':'fire',.54,.17)
  if(smithies.has(id))return terrain('fire',/vent|smokers/.test(id)?'coast':id==='star_kiln'?'forgeyard':'grotto',.47,.17)
  if(streams.has(id))return terrain('brook',id==='jade_creek_mine'?'grotto':wild,.67,.12,'earth')
  if(groves.has(id))return terrain('canes',wild,.76,.08,'earth')
  if(snowFields.has(id)){
    const air=id==='polar_sea'?'coast':id==='snow_pine_hollow'?'canes':id==='aurora_bridge'?'bells':
      /steppe|peak|pass/.test(id)?'chamber':'grotto'
    return terrain('snow',air,.37,/hollow|canyon|cliff/.test(id)?.25:.15,'snow')
  }
  if(sandFields.has(id)){
    const air=id==='singing_wash'?'bells':id==='gale_wasteland'?'snow':id==='wild_bazaar_ruin'?'chamber':'grotto'
    return terrain('sand',air,.29,.08,'sand')
  }
  if(id==='amber_lake'||id==='miasma_marsh')return terrain('brook',id==='miasma_marsh'?'dusk':wild,.54,.12,'shore')
  if(id==='crimson_mangrove')return terrain('coast','canes',.69,.1,'shore')
  if(shore.has(id))return terrain('coast',wild,.54,.085,'shore')
  if(deeps.has(id)){
    const air=id==='sunken_ship_grave'?'coast':id==='taixu_leyline'?'bells':id==='abyss_ruins'?'chamber':'grotto'
    return terrain('abyss',air,.42,.32)
  }
  if(ravines.has(id))return terrain('grotto',wild,.41,.24,'earth')
  if(!id)return terrain('chamber','snow',.23,.14)
  return terrain(wild,'snow',phase==='dawn'?.24:.42,.085,'earth')
}

// Audio follows the animation's verified tags only. Strings from chat,
// item captions and character names never choose a source or a URL.
const kin=new Map([
  ['sparrow','chirp'],['fox','familiar'],['rabbit','familiar'],['wolf','familiar'],
  ['cat','mew'],['squirrel','curious'],['marten','curious'],['snake','scales'],['koi','fins'],
  ['owl','wings'],['dragon','wings'],['phoenix','wings'],['moth','wings']
])
const wildlife=new Map([['fish','splash'],['raptor','swoop'],['fang','strike'],['shell','pincer']])
const spells=new Map([
  ['fire',['flame','flareHit']],['water',['rainfall','surge']],['ice',['frost','frostHit']],
  ['wood',['roots','bramble']],['earth',['stone','tremor']],['metal',['keen','steelHit']],
  ['thunder',['spark','thunder']],['wind',['gust','gustHit']]
])
const foot=new Map([['wood','boards'],['shore','shore'],['earth','soil'],['snow','soil'],['sand','soil']])
export function cueFor({cue,family,mode,element,pet,beast},ground='stone'){
  if(cue==='familiar')return pet?kin.get(pet)||'familiar':null
  if(cue==='claw')return wildlife.get(beast)||cue
  if(cue==='step')return foot.get(ground)||cue
  if(cue==='break'&&family==='smoke')return 'crash'
  if(cue==='break'&&mode==='death')return 'tremor'
  if(cue==='cast'&&mode==='portal'||cue==='spirit'&&family==='rift')return 'portal'
  if(cue==='heal'&&['lotus','meditate','rest','cultivate'].includes(mode))return 'still'
  if(family==='battle'){
    if(cue==='cast'&&['array','trap','tame'].includes(mode))return 'bind'
    if(cue==='cast'||cue==='hit')return spells.get(element)?.[cue==='hit'?1:0]||cue
  }
  if(family==='soul'&&cue==='spirit')return 'fate'
  if(family==='sight'&&cue==='cast')return 'observe'
  if(family==='gift'&&cue==='chime')return 'gift'
  if(family==='harvest'){
    if(cue==='metal'&&mode==='mine')return 'pick'
    if(cue==='chime')return mode==='ground'||mode==='vault'?'gather':'harvestbell'
  }
  if(family==='forge'){
    if(cue==='cast'&&mode==='brew')return 'gust'
    if(cue==='paper')return mode==='copy'||mode==='talisman'?'ink':'slip'
    if(cue==='chime'&&mode==='brew')return 'bottle'
    if(cue==='chime'&&mode==='talisman')return 'bind'
  }
  if(family==='use'){
    if(cue==='water')return 'sip'
    if(cue==='paper'&&['inscribe','erase'].includes(mode))return 'ink'
    if(cue==='cast'&&['trap','array','refuel'].includes(mode))return 'bind'
    if(cue==='cast'&&['equip','unequip'].includes(mode))return 'sleeve'
    if(cue==='chime'&&['array','refuel'].includes(mode))return 'castbell'
  }
  if(family==='train'&&cue==='paper')return mode==='create_manual'?'ink':'slip'
  if(family==='train'&&mode==='temper'&&cue==='wind')return 'sleeve'
  if(family==='build'&&mode==='access'&&cue==='wood')return 'gate'
  if(family==='sect'&&cue==='paper'&&['join','transfer','grant'].includes(mode))return 'slip'
  if(family==='world'&&cue==='paper'&&mode==='skill')return 'castbell'
  return cue
}
