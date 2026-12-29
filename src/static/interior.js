// One illustration for each known building in a district. For new construction
// favour unused designs in the same architectural family before reusing.
const rooms={
  cave:{
    spirit_market:'market_jade market_kite market_lights market_library',
    beiguan_post:'north_hearth north_aurora north_bell north_hide north_scroll north_pool',
    sunken_port:'sea_chart sea_glass sea_shell sea_storm',
    central_plaza:'plaza_orrery plaza_ginkgo plaza_harp',
    lingxi_town:'brook_lantern brook_dyer',qingyun_gate:'sword_valley',sunken_ship_grave:'wreck_cave',
    herb_garden:'lab_herb',bamboo_mist_slope:'forest_bamboo',snow_pine_hollow:'cave_snow',west_courier_town:'inn_west'
  },
  room:{beiguan_post:'quiet_frost quiet_ember',spirit_market:'quiet_lotus'},
  venue:{central_plaza:'venue_tea',spirit_market:'venue_gilt',sunken_port:'venue_sea',west_courier_town:'venue_caravan'},
  garden:{
    sunken_port:'bed_shell bed_ship bed_lagoon bed_cliff bed_light bed_tide',
    lingxi_town:'bed_wheel bed_peach bed_house bed_bamboo bed_pond',
    beiguan_post:'bed_greenhouse bed_thaw bed_winter bed_pine',
    starfall_gorge:'bed_comet bed_geode bed_bridge bed_meteor bed_eclipse',
    qingyun_gate:'bed_cloud bed_crag bed_spring',
    ice_harbor_camp:'bed_glacier bed_wreck bed_frost',
    central_plaza:'bed_court bed_gold',spirit_market:'bed_roof bed_canal',
    west_courier_town:'bed_cactus bed_oasis',herb_garden:'bed_valley',spirit_valley:'bed_moon'
  },
  hall:{
    star_observatory:'hall_orrery hall_sun',misty_forest:'hall_root hall_mist',
    jade_creek_mine:'hall_jade',starfall_gorge:'hall_fall',black_reef_shoal:'hall_reef',
    spirit_valley:'hall_river',gale_wasteland:'hall_wind',craft_valley:'hall_smith',
    redstone_quarry:'hall_rock',herb_garden:'hall_apothecary',qingyun_gate:'hall_blade',
    sunken_port:'hall_harbor',anvil_town:'hall_iron'
  },
  shelter:{all:'sanctuary'},portal:{all:'portal_stars'},
  stele:{
    west_courier_town:'ink_desert',beiguan_post:'ink_north',sunken_port:'ink_sea',lingxi_town:'ink_brook',
    pine_ridge:'ink_pine',frost_steppe:'ink_steppe',ice_harbor_camp:'ink_docks',spirit_market:'ink_market',
    redstone_quarry:'ink_clay',cold_iron_ridge:'ink_iron',shattered_glacier:'ink_splinter',
    coral_market_isle:'ink_coral',star_observatory:'ink_observatory',gale_wasteland:'ink_gale',
    black_reef_shoal:'ink_reef',snow_pine_hollow:'ink_hollow',glacial_pass:'ink_pass',central_plaza:'stele',misty_forest:'ink_forest'
  }
}
export const themes={cave:'洞府',room:'静室',hall:'山门',garden:'药圃',venue:'会馆',shelter:'避险堂',portal:'星门',stele:'碑亭'}
const all=Object.fromEntries(Object.entries(rooms).map(([k,v])=>[k,Object.values(v).join(' ').split(' ')]))
export const interiors=['rift',...Object.values(all).flat()].map(k=>'room_'+k)
export const landscape=z=>/秘境|秘地|遗迹|rift|secret|ancient_realm/.test([z?.name,z?.id,z?.biome].join(' '))?'room_rift':
  /雪|冰|ice|snow|frost/.test([z?.name,z?.biome].join(' '))?'snow_pine_hollow':
  /岛|海|sea|ocean/.test([z?.name,z?.biome].join(' '))?'shell_strand':
  z?.safety==='safe'?'central_plaza':'mist_grove'
const aliases={residence:'cave',chamber:'room',shop:'venue',inn:'venue',market:'venue',guild:'hall',farm:'garden',refuge:'shelter'}
const kind=p=>Object.hasOwn(rooms,p?.kind)?p.kind:Object.hasOwn(aliases,p?.kind)?aliases[p.kind]:'room'
function seed(v){let n=5381;for(const c of String(v))n=Math.imul(n,33)^c.codePointAt(0);return n>>>0}
function theme(p,zoneId,group){
  const cat=kind(p),home=p.zone_id||zoneId
  const options=Object.hasOwn(rooms[cat],home)?rooms[cat][home].split(' '):all[cat]
  if(cat==='stele')return options[0]
  if(cat==='portal'||cat==='shelter')return options[0]
  const ids=group.filter(v=>kind(v)===cat&&(v.zone_id||zoneId)===home).map(v=>v.id)
  if(p.id&&!ids.includes(p.id))ids.push(p.id)
  const ordered=[...new Set(ids)].sort()
  const at=ordered.indexOf(p.id)
  if(at>=0&&at<options.length)return options[at]
  // Keep future builds distinct within their own district until that type's collection is exhausted.
  const spare=all[cat].filter(k=>!options.includes(k))
  return at>=options.length&&spare.length?spare[(at-options.length)%spare.length]:all[cat][seed(p.id||home)%all[cat].length]
}
export function interior(p,zoneId,group=[]){
  return 'room_'+theme(p,zoneId,group)
}
export function currentInterior(state){
  const inner=state.d?.zone?.inside
  if(!inner)return ''
  const id=inner?.id||inner
  const here=state.d.here?.places||[], group=(state.world.places||[]).filter(p=>p.zone_id===state.zone)
  const p=here.find(v=>v.id===id)||group.find(v=>v.id===id)||state.detail.get(id)||
    (typeof inner==='object'?inner:{id,kind:state.d.zone.inside_kind})
  return interior(p,state.zone,[...group,...here])
}
