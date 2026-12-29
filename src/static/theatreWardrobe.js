// Registration marks are in the artist's own coordinates at a 350-pixel
// reference width. The articulated stunt costume retains the live face, collar,
// embroidery and palette. Coordinates are never taken from player input.
export const sampleCostumes=['maple','pine']
export const wardrobe={
  maple:{
    palette:'3b181b 7d221d c64c22 f59040 ffe4b8 ffc468 24121c',
    neck:[172,83],head:'M88 0 H235 V76 L191 83 Q173 93 149 87 L119 104 L93 139 L107 79 Z',
    chest:[165,84,197,170,128],silk:[139,242,79,223],hair:1,bows:true
  },
  pine:{
    palette:'14202a 213934 3f6056 7b9d87 f4ecd6 dabc80 142128',
    neck:[157,83],face:-1,head:'M70 0 H260 V67 L218 76 L192 81 L180 95 L139 88 L112 68 Z',
    chest:[164,84,158,185,163],silk:[165,262,68,199],hair:.47,high:true,armor:true
  },
  people0:{
    palette:'1d1c37 313156 56547b 8b84a2 d8dbf0 eae4d7 262434',
    neck:[197,135],head:'M111 0 H286 V103 L218 136 L204 151 L155 143 L116 165 L95 160 L132 78 Z',
    chest:[197,135,201,320,140],silk:[180,472,85,280],hair:.63,armor:true
  },
  people1:{
    palette:'354c46 607f68 9dac85 c6d8b5 fff8e6 ecdcac 31242b',
    neck:[205,135],face:-1,head:'M117 0 H312 V100 L276 120 L245 143 L216 135 L193 140 L136 112 Z',
    chest:[201,136,148,302,137],silk:[136,501,84,253],hair:1,bows:true
  },
  adepts2:{
    palette:'2b1623 621423 88303a c04a4a e09a67 dec69a 35232a',
    neck:[207,124],head:'M0 0 H288 V100 L212 131 L173 118 L140 128 L91 127 L0 209 Z',
    chest:[206,125,191,300,150],silk:[80,480,76,245],hair:0,armor:true,helmet:true
  },
  visitors3:{
    palette:'131f42 353059 755889 9891b5 e5e3fd e6cbb5 1f1728',
    neck:[190,135],face:-1,head:'M112 5 H292 V119 L246 159 L195 138 L181 134 L130 126 Z',
    chest:[192,137,175,298,147],silk:[146,436,62,302],hair:.72,high:true
  },
  veil:{
    palette:'0d111f 1f2634 3e4858 72778a c1c3be b8a580 161626',
    neck:[192,152],head:'M41 0 H290 V166 L226 170 L190 195 L142 173 L50 190 Z',
    chest:[185,154,181,364,184],silk:[129,501,86,289],hair:0,hood:true
  }
}
const common=[
 ['people2',106,77,-1,'pine',.87],['people3',117,70,1,'maple',1],
 ['visitors0',115,75,1,'pine',0],['visitors1',112,79,-1,'maple',1],['visitors2',96,76,1,'maple',0],
 ['guests0',110,83,-1,'people0',.47],['guests1',139,91,1,'maple',.87],['guests2',137,63,1,'visitors3',.84],['guests3',104,66,-1,'people1',1],
 ['adepts0',93,84,1,'pine',.76],['adepts1',128,74,-1,'people1',.92],['adepts3',109,76,-1,'people0',1],
 ['crowd0',112,43,1,'pine',.71],['crowd1',112,48,1,'visitors3',.84],['crowd2',122,40,1,'veil',.91],['crowd3',123,45,1,'people1',.9],
 ['npc0',125,71,1,'people0',.3],['npc1',92,75,-1,'people1',.87],['npc2',116,95,1,'adepts2',.91],['npc3',99,76,1,'maple',0]
]
for(const [key,x,y,face,design,hair] of common){
  const r=350/209,u=x*r,v=y*r
  const wide=key==='guests0'||key==='crowd2'
  wardrobe[key]={...wardrobe[design],face,hair,helmet:false,neck:[u,v],
    head:'M'+(u-v*(wide?1.05:.56))+' 0 h'+v*(wide?2.1:1.12)+' v'+(.81*v)+' L'+u+' '+(v*1.04)+' L'+(u-v*(wide?1.05:.56))+' '+v+' Z',
    chest:[u,v,u,v*2.1,145],silk:[u-v*.32,v*2.7,v*.5,v*1.15]}
}


// Swatches and cuts follow each portrait. Height changes the entire articulated
// frame; the grip and the impact solver therefore use the same body dimensions.
const tailoring={
  maple:[0,.976],pine:[3,1.026],people0:[1,1.008],people1:[2,.974],adepts2:[5,1.041],
  visitors3:[0,.996],veil:[3,1.012],
  people2:[3,1.017,'27344f 547696 a0bace d6deeb fffffa dec092 d9ddf0',1],
  people3:[2,.949,'210f1a 4e1420 86283a b95353 f7b79c e29d65 33171d'],
  visitors0:[3,1.005,'0b1717 1d3228 355643 839684 d0d6bb c8a975 302227'],
  visitors1:[0,.934,'632f29 b56b50 e69c7c ffc8a4 fff5e8 eec28d 4b2422'],
  visitors2:[4,.969,'321b16 6b3524 a55224 c8823a e9c47f d89b5f 41252d'],
  guests0:[5,.981,'211923 44343b 594f58 938b8c ddbe87 e1ae74 24111a'],
  guests1:[2,.947,'5b1c2b 963440 c76564 e59e95 ffdacc ebc088 35201a'],
  guests2:[3,1.045,'1b0c23 38203f 613e70 a47c9b e9d9dd d4a598 1d1429'],
  guests3:[2,.936,'394328 889053 c7b872 edda96 fffbd8 fcd883 433034'],
  adepts0:[4,1.004,'3f4130 7c7d59 a4a47b d7d2af fff9df d5b46e 241c1d'],
  adepts1:[0,.984,'0f2335 184651 347886 79a8a9 d4dfd4 dab67a 181926'],
  adepts3:[3,1.019,'665548 a18668 d3bb9c f7e4c5 fff8e2 d4ac6f e5ddd2',1],
  crowd0:[3,.995,'12232b 2d484b 567875 92aca3 d2e5d5 bca879 241518'],
  crowd1:[2,.939,'48344f 784f7a a580b5 dbb0d7 fbe1ff d6af96 44213e'],
  crowd2:[1,1.022,'120f1d 221e29 413744 807084 b3a6bd b3966d bac4e9',1],
  crowd3:[0,.956,'304373 5878a6 98b5df c5d6fb f5ffff cddaff d6e5ff',1],
  npc0:[4,.917,'241d29 54423c 796a56 bba07d f6dec1 d8a867 ddd7d1',1],
  npc1:[2,.956,'432b20 77513d 93754c d4af7c f8d7b4 d9af7a 39201c'],
  npc2:[5,1.012,'2b141e 512328 863839 a56a54 dabb87 d6b465 211622'],
  npc3:[4,.985,'3c2017 764327 ab6731 d79b43 f2d98a d89e57 331c17']
}
for(const [key,[cut,height,palette,silver]] of Object.entries(tailoring)){
  Object.assign(wardrobe[key],{cut,height,silver})
  if(palette)wardrobe[key].palette=palette
  if(cut===4)wardrobe[key].armor=false
}
Object.assign(wardrobe.people2,{neck:[149,108],chest:[154,108,159,226,145],
  head:'M94 9 H201 L185 51 Q207 101 235 122 L184 109 L137 105 L111 134 L120 94 Q88 79 94 9Z'})
Object.assign(wardrobe.guests1,{neck:[227,156],headTop:60,chest:[225,156,235,244,128],
  head:'M167 107 Q153 66 196 60 L212 75 Q254 66 258 109 L247 150 L217 161 L188 176 L185 130 L162 117Z'})
