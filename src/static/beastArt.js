import {h,pic} from './core.js'

// Hand-checked atlas positions. No player-provided names enter image URLs.
const plates=[
 [
  "窃茶貂",
  "听雨蝉",
  "翠影螳螂王",
  "踏云麂",
  "青竹灵蛇",
  "乌钳潮蟹",
  "暗礁铁螯蟹",
  "逆潮银鲮",
  "黑礁雷鳗",
  "噬铁矿鼠",
  "赤铁傀儡",
  "赤颚蛀铁虫",
  "赤泥水蛭",
  "赤潮沼鳄",
  "踏火赤鹭",
  "伏雾幽狸"
 ],
 [
  "噬舟船蛆",
  "幽渊鬼蟹",
  "沉舟海煞",
  "碧雾毒蛛",
  "秘境·噬药妖蟒",
  "秘境·白丝母蛛",
  "织雾白蛛",
  "采芽雀",
  "雾影妖狼",
  "松岭青熊",
  "松针刺猬妖",
  "青尾松雉",
  "啄火石鸡",
  "秘境·食焰穿山甲",
  "赤岩矿傀",
  "赤岩穿山兽"
 ],
 [
  "幽兰碧鳞蟒",
  "点兰月蛾",
  "青鬃灵猪",
  "碧玉影豹",
  "负玉辟邪",
  "青玉灵猪",
  "啸风白虎",
  "裂云雪鹫",
  "千刃剑鹏",
  "天堑霜犬",
  "鸣甲寒蝉",
  "凛冬冰晶豹",
  "晶谷雪鸮",
  "照日锦雉",
  "古墟镇市魔傀",
  "断崖剑鹫"
 ],
 [
  "玄冰裂峡巨猿",
  "长毛雪象",
  "雪峰啸狼",
  "噬矿寒鼠",
  "寒铁角羊",
  "秘境·白铜甲兽",
  "铁蹄岩羊",
  "九环沼蛭",
  "外礁墨乌贼",
  "沉船骨蟹",
  "秘境·沉船水魇",
  "灵石岩甲怪",
  "矿溪灰狼",
  "衔石玉獭",
  "囊泉沙蜥",
  "戈壁沙豺"
 ],
 [
  "罡风赤羽雕",
  "赤羽风鸢",
  "剑影灵猴",
  "秘境·古宗剑灵",
  "裂云鹰",
  "金羽剑雕",
  "秘境·引泉云麂",
  "食露兔",
  "逐雪香獐",
  "霜原冰兔",
  "霜风雪狼",
  "披沙礁鳐",
  "黑渊铁鳞鲨",
  "",
  "",
  ""
 ]
]
const tiles=new Map()
plates.forEach((row,i)=>row.forEach((name,j)=>{if(name)tiles.set(name,[i+1,j%4,Math.floor(j/4)])}))
export function illustrate(name,mini=false){
  const node=h('span','bg-art '+(mini?'bg-mini':'bg-portrait'))
  const tile=tiles.get(name)
  node.setAttribute('aria-hidden','true')
  if(tile){
    const [n,x,y]=tile
    node.style.backgroundImage='url("/static/art/fauna'+n+'.webp")'
    // A small inset protects against subpixel sampling on fractional screen scales.
    node.style.backgroundSize='406% 406%'
    node.style.backgroundPosition=[x,y].map(i=>(.75+101.5*i)/306*100+'%').join(' ')
  }else{
    const art=/虎|豹/.test(name)?6:/狼|豺/.test(name)?1:/鹿|麂/.test(name)?2:/鹏|鹰|鹤|隼|雀/.test(name)?3:
      /蛇|蟒/.test(name)?4:/蝎|蛛/.test(name)?5:/猿|猴/.test(name)?0:/蛟|龙/.test(name)?7:/猪/.test(name)?8:null
    node.append(pic(art==null?'daoSeal':'beasts'+art))
  }
  return node
}
