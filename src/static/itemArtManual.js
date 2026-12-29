// The catalogue holds illustrations, not spell names. Names are only read
// locally to choose imagery within a verified slot and element. No bonus,
// spell effect or rarity is deduced from an illustration or an item's name.
const layouts={
  gongfa_fire:'flame_palm:2:sun,fist flame_storm:3:sword,thunder flame_star:3:star,sword flame_comet:2:star,spear flame_phoenix:3:bird,sun flame_arc:1:sword,orbit flame_cyclone:2:wind,sword flame_peak:2:mount flame_shower:1:star flame_cross:2:sword,pair flame_fist:3:thunder,fist flame_tiger:2:beast',
  gongfa_metal:'steel_cloud:3:sword,cloud steel_crescent:2:spear,moon steel_claw:1:fist,beast steel_orbit:1:orbit,sword',
  gongfa_wood:'vine_cloud:2:cloud,sword vine_growth:3:life,fist vine_circle:1:orbit,leaf vine_wave:3:wave,leaf vine_dragon:2:beast,life vine_crane:2:lotus,bird',
  gongfa_water:'wave_moon:1:moon,wave wave_cross:2:sword,pair wave_whale:3:beast,wave',
  gongfa_earth:'cliff_peak:1:mount cliff_fist:2:fist cliff_turtle:3:beast',
  gongfa_thunder:'storm_edge:1:sword,thunder storm_ring:1:orbit,sword storm_spear:3:spear,thunder storm_claw:2:fist,beast',
  gongfa_ice:'ice_slash:1:sword,snow ice_wolf:3:snow,beast',
  gongfa_wind:'air_cyclone:2:wind,sword air_crane:1:bird,wind',
  xinfa_wood:'leaf_dawn:2:sun,life leaf_star:1:star,night leaf_bamboo:1:bamboo,leaf leaf_lotus:2:lotus,life leaf_root:3:leaf,orbit leaf_pine:1:mount,cloud leaf_storm:3:thunder,leaf leaf_antler:2:moon,beast',
  xinfa_metal:'gold_mirror:1:orbit,steel gold_shield:1:shield,steel gold_tiger:3:beast,steel gold_crane:2:bird,sun',
  xinfa_earth:'rock_range:2:mount rock_shell:1:shield,beast',
  xinfa_water:'tide_star:3:star,night tide_koi:2:pair,orbit tide_falls:1:mount,water',
  xinfa_wind:'breeze_crane:3:bird,wind breeze_leaf:1:leaf,wind breeze_cloud:3:cloud,wind breeze_swallow:2:bird,wave',
  xinfa_thunder:'bolt_cloud:1:cloud,thunder bolt_wheel:3:orbit,thunder',
  xinfa_ice:'snow_crystal:2:snow,lotus snow_peak:3:moon,mount',
  xinfa_fire:'sun_sea:1:sun,wave sun_lotus:2:lotus,fire sun_dragon:3:beast,fire'
}
const motifs={
  snow:/雪|冰|寒|霜/,night:/夜|影|幽|黑/,water:/泉|河|川|水|江|雨/,wave:/海|浪|潮|涛/,
  moon:/月|阴|朔/,cloud:/云|雾/,sun:/阳|日|光|曦/,sword:/刀|剑|锋|刃|斩|劈|破/,
  spear:/枪|弓|矢|箭|戟/,fist:/拳|掌|手|指|爪/,bird:/翎|雀|羽|凤|凰|燕|鸾|鹤/,
  beast:/龙|虎|狼|鳞|兽|蛟|蛇|麟|鹿|鲲|鹏/,lotus:/莲|荷|花|梅/,star:/星|辰|斗|宿|天/,
  leaf:/木|叶|枝|草|树|林|松|竹/,bamboo:/竹|篁/,life:/生|长|春|复|回|育/,
  steel:/金|玉|铁|锐/,wind:/风|清|旋|飞|虚/,mount:/山|峰|石|岳|岩|地|土|崖/,
  fire:/炎|火|烈|炽|烬|燃|焚|焰/,thunder:/雷|电|霆|霄/,orbit:/转|环|轮|周|玄|极/,
  shield:/护|守|盾|铠|御|定/,pair:/双|对|合|两|并/
}
export const covers=new Map(Object.entries(layouts).map(([group,text])=>[group,
  text.split(' ').map(entry=>{
    const [key,level,hints]=entry.split(':')
    return {key,level:Number(level),tests:hints.split(',').map(h=>motifs[h])}
  })
]))

function score(row,cover){
  const amount=cover.tests.reduce((n,test)=>n+Number(test.test(row.title)),0)
  const difference=row.level>0?Math.min(3,Math.abs(cover.level-row.level)):0
  return amount*8-difference
}

// Rank the best motif matches first. A title with no descriptive words gets
// a remaining design in its own class. When a class outgrows its paint set,
// start a new cycle and add stable, independent page markers to those copies.
export function bindManuals(rows,design){
  const assigned=new Map()
  for(const [group,list] of rows){
    const art=covers.get(group)
    if(!art?.length)continue
    const choices=[]
    for(const row of list.values())for(const entry of art){
      choices.push({id:row.id,key:entry.key,score:score(row,entry),tie:design(row.id+'/'+entry.key)})
    }
    choices.sort((a,b)=>b.score-a.score||a.tie-b.tie||a.key.localeCompare(b.key))
    const used=new Map()
    for(const option of choices){
      if(assigned.has(option.id)||used.has(option.key))continue
      assigned.set(option.id,{key:option.key,mark:false})
      used.set(option.key,1)
    }
    for(const option of choices){
      if(assigned.has(option.id))continue
      const levels=[...used.values()]
      if(used.get(option.key)>Math.min(...levels))continue
      assigned.set(option.id,{key:option.key,mark:true})
      used.set(option.key,used.get(option.key)+1)
    }
    // Overflow may have exhausted a preferred motif earlier in this pass.
    for(const option of choices){
      if(!assigned.has(option.id))assigned.set(option.id,{key:option.key,mark:true})
    }
  }
  return assigned
}
