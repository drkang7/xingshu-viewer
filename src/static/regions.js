// Public geography and art registry. Only these keys may resolve to files.
export const original=["spirit_market","central_plaza","tea_house","herb_garden","alchemy_hall","qingyun_gate","azure_sword_peak","spirit_valley","ancient_sword_tomb","craft_valley","sunken_port","misty_forest","abyss_ruins","taixu_leyline","tribulation_altar"]
export const frontier=["singing_wash","cinnabar_fault","glass_dunes","star_kiln","aurora_bridge","hanging_glacier","polar_sea","thunder_eye","root_cliff","mist_grove","amber_lake","ironwood_isle","shell_strand","vent_bay","red_smokers","whale_deep"]
export const added=[...frontier,
  'west_courier_town','star_observatory','redstone_quarry','gale_wasteland','wild_bazaar_ruin',
  'broken_star_crater','lingxi_town','jade_creek_mine','pine_ridge','bamboo_mist_slope',
  'cloud_step_town','starfall_gorge','emerald_ridge','thousand_blade_cliff','celestial_herb_abyss',
  'anvil_town','black_reef_shoal','crimson_mangrove','coral_market_isle','miasma_marsh',
  'abyss_outskirts','sunken_ship_grave','venom_canyon','maelstrom_trench','beiguan_post',
  'frost_steppe','snow_pine_hollow','cold_iron_ridge','ice_harbor_camp','glacial_pass',
  'snow_canyon','shattered_glacier','howling_peak','frozen_sanctum','storm_ridge'
]
export const regions=[...original,...added]
export const landmarks=added.map(id=>'pin_'+id)
export function landmark(id){
  const ix=original.indexOf(id)
  if(ix!==-1)return ix<9?'town'+ix:'mount'+(ix-9)
  return added.includes(id)?'pin_'+id:'tools0'
}
export const isShop=p=>p.kind==='shop'
export const isResident=p=>isShop(p)||p.kind==='npc'
