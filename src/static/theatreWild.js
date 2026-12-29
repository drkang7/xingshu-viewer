// Atlas cells are original full-body paintings. A report, never this list,
// decides which beasts exist. The world and combat share a single rig per species.
const names=[
  '翠影螳螂王 鸣甲寒蝉 点兰月蛾 碧雾毒蛛 暗礁铁螯蟹 赤颚蛀铁虫 赤潮沼鳄 黑礁雷鳗 黑渊铁鳞鲨 披沙礁鳐 外礁墨乌贼 逆潮银鲮 沉舟海煞 赤铁傀儡 灵石岩甲怪 秘境·古宗剑灵',
  '松岭青熊 长毛雪象 寒铁角羊 松针刺猬妖 霜原冰兔 噬铁矿鼠 窃茶貂 衔石玉獭 啄火石鸡 采芽雀 晶谷雪鸮 踏火赤鹭 囊泉沙蜥 赤岩穿山兽 碧玉影豹 金羽剑雕',
  '青鬃灵猪 食露兔 听雨蝉 秘境·引泉云麂 踏云麂 青竹灵蛇 乌钳潮蟹 噬矿寒鼠 秘境·白铜甲兽 铁蹄岩羊 赤泥水蛭 雾影妖狼 逐雪香獐 霜风雪狼 戈壁沙豺 罡风赤羽雕',
  '赤羽风鸢 矿溪灰狼 伏雾幽狸 噬舟船蛆 幽渊鬼蟹 秘境·噬药妖蟒 秘境·白丝母蛛 织雾白蛛 青尾松雉 秘境·食焰穿山甲 赤岩矿傀 幽兰碧鳞蟒 剑影灵猴 裂云鹰 负玉辟邪 青玉灵猪',
  '凛冬冰晶豹 千刃剑鹏 古墟镇市魔傀 啸风白虎 天堑霜犬 断崖剑鹫 照日锦雉 玄冰裂峡巨猿 裂云雪鹫 雪峰啸狼 九环沼蛭 沉船骨蟹 秘境·沉船水魇 玄霜灵狐 玄龟 幼年麒麟'
].flatMap(x=>x.split(' '))
const tiles=new Map(names.map((name,i)=>[name,i]))
// Only a fixed mixer category leaves the renderer, never the entity's name.
export function beastVoice(name=''){
  if(/蟹|甲壳|甲兽|岩甲|穿山|傀|铜人|岩魔|石人|虾|蚌|龟|剑灵/.test(name))return 'shell'
  if(/鲛|鱼|鳗|鲤|鲮|鲲|鲸|鲨|鳐|水母|海蛇|鳄|海马|海煞|水魇|乌贼/.test(name))return 'fish'
  if(/蛇|蟒|蛛|虫|蝎|蜂|蚁|蜈蚣|蜥|蛾|蝉|蝠|螳|蝶|蛟|蜃|蟾|蛆|蛭/.test(name))return 'fang'
  if(/鸟|鹰|鹏|凤|雀|鹤|鸦|鹫|隼|鸮|雕|禽|翼|鸾|雉|鸡|鸢|鹭/.test(name))return 'raptor'
  return 'beast'
}
const aliases=[[/白虎|虎/,67],[/豹/,64],[/狼|犬|豺/,45],[/熊/,16],[/鹿|麂|獐/,36],[/羊/,18],[/狐狸|灵狐|狐/,77],
  [/兔/,20],[/鼠/,21],[/鹤|鹭/,27],[/雕|鹏|鹰|鸢|鹫/,31],[/鸟|雉|雀|鸡|鸮/,25],[/妖蟒|蛇|蟒|蛟/,37],
  [/蟹/,4],[/蜂|蝉|蛾/,1],[/蛛/,3],[/猪/,32],[/猿|猴/,71],[/魔傀|傀儡|岩甲/,66],[/鲨/,8],[/鱼|鳞/,11],[/玄龟|龟/,78],[/麒麟/,79]]
// eye, neck, planted foot, secondary motion. Percentages of the illustrator's cell.
const joints=[
 [33,34,43,41,90,'claw'],[14,48,29,53,92,'wing'],[12,48,29,50,95,'wing'],[40,62,50,57,92,'spider'],
 [45,48,46,56,91,'claw'],[23,31,37,35,86,'coil'],[19,33,36,48,89,'jaw'],[16,34,31,37,91,'coil'],
 [20,41,42,47,88,'swim'],[19,51,31,51,91,'wing'],[51,47,50,42,93,'swim'],[16,48,36,48,91,'swim'],
 [37,44,56,51,91,'wave'],[29,20,41,32,90,'fist'],[50,22,51,33,89,'fist'],[30,27,38,34,93,'wisp'],
 [24,26,37,37,91,'paw'],[53,31,61,44,90,'charge'],[18,31,34,40,91,'charge'],[14,51,34,50,90,'paw'],
 [25,40,34,48,86,'paw'],[27,50,37,54,81,'paw'],[12,44,31,50,82,'paw'],[28,25,45,39,89,'paw'],
 [16,23,23,36,88,'wing'],[22,42,32,49,76,'wing'],[18,48,34,51,86,'wing'],[16,23,29,32,88,'wing'],
 [12,36,27,44,79,'jaw'],[13,44,29,42,80,'paw'],[17,28,34,38,79,'paw'],[13,49,28,52,82,'wing'],
 [18,47,34,50,86,'charge'],[21,46,32,48,83,'paw'],[23,52,35,54,82,'wing'],[23,30,32,43,95,'charge'],
 [19,24,27,38,88,'charge'],[18,21,34,24,91,'coil'],[52,26,52,37,82,'claw'],[21,49,34,50,77,'paw'],
 [13,52,31,56,81,'paw'],[22,25,41,35,91,'charge'],[20,38,34,38,82,'coil'],[12,42,31,46,80,'paw'],
 [21,23,28,38,89,'charge'],[11,30,31,36,83,'paw'],[13,34,34,39,78,'paw'],[17,54,33,53,91,'wing'],
 [18,58,31,58,97,'wing'],[11,50,29,49,90,'paw'],[15,51,33,53,92,'paw'],[19,42,34,44,93,'coil'],
 [45,52,52,54,81,'claw'],[16,30,32,34,90,'coil'],[39,51,47,48,93,'spider'],[43,49,48,48,80,'spider'],
 [15,44,26,49,95,'wing'],[13,48,34,46,88,'paw'],[36,29,40,38,90,'fist'],[19,19,32,23,88,'coil'],
 [39,36,43,45,89,'fist'],[15,49,34,53,93,'wing'],[14,36,31,46,88,'paw'],[17,48,33,53,80,'charge'],
 [24,49,38,53,86,'paw'],[13,45,30,49,96,'wing'],[42,27,50,39,95,'fist'],[24,43,40,52,83,'paw'],
 [23,27,34,38,84,'paw'],[16,44,35,49,95,'wing'],[10,35,25,44,94,'wing'],[38,21,48,34,90,'fist'],
 [10,48,33,50,95,'wing'],[16,15,33,34,83,'paw'],[17,42,35,45,86,'coil'],[41,42,51,46,88,'claw'],
 [17,31,34,42,91,'wave'],[12,42,27,47,79,'paw'],[12,35,32,46,82,'paw'],[20,36,37,45,76,'paw']
]
// Strike registration, in the same 0–100 cells as joints. The optional
// third entry names the cutout carrying that point (default: head). Mark
// the leading horn, beak, fang, weapon or actual claw, never an empty
// point extrapolated from the eye or the bottom of the illustration.
const strikes=[
  [1.9,42,'claw'],[9.9,48.1],[8,47.1],[2.2,57,'claw'],[2.9,48.1,'claw'],[9.9,34.1],[2.9,29,'body'],[4.1,38.9],
  [2.2,45.9],[1.9,54.1],[1.9,43.9],[2.2,51.9],[4.1,43.9,'body'],[1.6,37.9],[1,30.9],[1.3,29.9],
  [5.1,51.9,'body'],[4.1,45.9],[8,43],[6.1,63.1,'body'],[10.2,65.9,'paw'],[15.3,56.1],[2.9,48.1],[14,27.1],
  [9.6,42.4],[12.4,44.3],[3.5,62.1],[1.9,27.1],[8.6,36.6],[5.1,47.1],[1,43],[7.6,56.1],
  [2.9,54.1],[7.3,65,'paw'],[12.4,51],[11.5,34.4],[13.1,27.1],[4.8,22.3],[1.3,44.9,'claw'],[8.9,56.1],
  [6.4,58.9],[1.6,33.1],[5.1,36],[1.3,45.9],[10.2,29.6],[1,36],[0.6,40.1],[5.4,59.9],
  [13.4,57.6],[1.9,71.7,'paw'],[2.9,73.9,'paw'],[7,44.9],[2.2,52.5,'claw'],[6.1,30.6],[4.8,51.9,'claw'],[3.5,54.1,'claw'],
  [8.3,43.3],[0.3,47.8],[1.3,42.7],[6.4,22.3],[1.9,72,'paw'],[4.1,51.9],[1.9,54.1],[1,51.9],
  [3.2,66.2,'body'],[4.1,50],[3.5,40.1],[4.5,72.3,'paw'],[2.2,56.1,'paw'],[6.1,51.9],[2.9,36.9],[3.2,67.5,'paw'],
  [4.1,51.9],[5.1,69.1,'paw'],[5.4,41.1],[3.2,54.5,'claw'],[3.5,35,'body'],[2.9,62.1,'body'],[3.2,36],[11.5,35]
]
const sheets=new Map(),canvas=()=>document.createElement('canvas')
const layers=new Map(),N=314
const frame=(n,lo,hi)=>{
  // The two side-by-side wings on plates 1 and 4 interlock at different
  // heights. Split the source spans there, so no neighbour's feathers leak.
  const row=(n%16)>>2,col=n%4,y=[0,314,627,940,1254]
  const x=[0,313,627,940,1254]
  if(n<16)x[2]=[625,621,624,lo<150?619:631][row]
  if(n>=28&&n<32)x[2]=619
  if(n>=44&&n<48)x[1]=311
  if(n>=60&&n<64)x[2]=lo<150?619:611
  const top=y[row]+lo,bottom=Math.min(y[row]+hi,y[row+1])
  return [x[col]+1,top,x[col+1]-x[col]-2,bottom-top]
}
function cut(image,n){
  const [ex,ey,nx,ny,ground,kind]=joints[n]
  const base=canvas(),c=base.getContext('2d',{willReadFrequently:true})
  base.width=base.height=N
  for(const [lo,hi] of [[0,150],[150,N]]){
    const [x,y,w,h]=frame(n,lo,hi)
    c.drawImage(image,x,y,w,h,x-Math.round(n%4*313.5),lo,w,h)
  }
  const limbs=[]
  const detach=(type,x,y,points)=>{
    const tile=canvas(),ctx=tile.getContext('2d',{willReadFrequently:true}),shape=new Path2D()
    let left=N,top=N,right=0,bottom=0
    for(let i=0;i<points.length;i+=2){
      const u=points[i]*N/100,v=points[i+1]*N/100
      shape.lineTo(u,v)
      left=Math.min(left,u);right=Math.max(right,u)
      top=Math.min(top,v);bottom=Math.max(bottom,v)
    }
    // The round 19px seam extends 9.5px outside the contour. Leave
    // room for bilinear filtering and keep the original subpixel phase.
    left=Math.max(0,Math.floor(left)-12);top=Math.max(0,Math.floor(top)-12)
    tile.width=Math.min(N,Math.ceil(right)+12)-left
    tile.height=Math.min(N,Math.ceil(bottom)+12)-top
    ctx.translate(-left,-top)
    shape.closePath()
    ctx.lineWidth=19;ctx.lineJoin='round';ctx.fill(shape);ctx.stroke(shape)
    ctx.globalCompositeOperation='source-in';ctx.drawImage(base,0,0)
    c.globalCompositeOperation='destination-out';c.fill(shape)
    limbs.push({tile,type,x,y,left,top})
  }
  const flying=['wing','swim','wisp','wave'].includes(kind)
  if(kind==='wing'){
    const x=Math.max(38,nx+6),y=ny-3
    detach('wing',x,y,[x-8,y-6,x+1,-3,102,-3,102,y-13,x+26,y-3,x+18,y+5,x,y])
  }else if(['fist','paw'].includes(kind)){
    const x=nx+3,y=Math.min(77,ny+15)
    detach('paw',x,y,[0,y+1,x-9,y-3,x+6,y+3,x+10,y+10,x,101,0,101])
  }else if(kind==='claw'||kind==='spider'){
    detach('claw',nx-16,ny,[0,12,nx-19,12,nx-13,ny+3,nx-18,91,0,92])
  }
  if(['charge','paw','jaw','wing','coil','swim','fist','wisp'].includes(kind)){
    const x=nx,y=ny
    const top=kind==='coil'||kind==='jaw'||kind==='swim'?y-17:-2
    detach('head',x,y,[-2,top,x+1,top,x+3,y-4,x-2,y+7,x-20,y+13,-2,y+11])
  }
  const reach=strikes[n]
  const striking=limbs.find(p=>p.type===(reach[2]||'head'))
  return {base,limbs,ex,ey,nx,ny,ground,kind,flying,reach,striking}
}
export function wildIndex(name){
  if(typeof name!=='string')return -1
  return tiles.get(name)??aliases.find(([re])=>re.test(name))?.[1]??-1
}
const pending=new Map()
export async function warmWild(name){
  const ready=wildSprite(name),n=wildIndex(name)
  if(ready||n<0)return ready
  const k=1+Math.floor(n/16),sheet=sheets.get(k)
  if(!pending.has(k)){
    pending.set(k,sheet.decode().then(()=>true,()=>false).finally(()=>pending.delete(k)))
  }
  return await pending.get(k)?wildSprite(name):null
}
export function wildSprite(name){
  const n=wildIndex(name)
  if(n<0)return null
  if(layers.has(n))return layers.get(n)
  const k=1+Math.floor(n/16)
  if(!sheets.has(k)){
    const im=new Image()
    im.decoding='async'
    im.src='/static/art/theatre-wild'+k+'.webp'
    sheets.set(k,im)
  }
  const sheet=sheets.get(k)
  if(!sheet.complete||!sheet.naturalWidth)return null
  const parts=cut(sheet,n)
  layers.set(n,parts)
  // Cutouts are quick to rebuild; avoid retaining every atlas pose after touring.
  if(layers.size>20)layers.delete(layers.keys().next().value)
  return parts
}
function jointsAt(m,time,lunge,recoil,coil,breath){
  const pulse=Math.sin(time*2.92)*breath
  const flutter=m.flying?Math.sin(time*5.66)*breath:0
  // A low forepaw rises from below. High horns and beaks dip into
  // contact. The opposite pitch winds each attack up before launch.
  const reach=m.ground-m.reach[1]
  const pitch=reach<31?.162:reach>53?-.082:.027
  return {turn:.013*pulse+pitch*lunge-.083*recoil-pitch*.52*coil,
    paw:.023*pulse+.111*lunge-.051*recoil-.076*coil,
    head:.024*pulse-.056*lunge+.063*recoil+.038*coil,
    flutter,lift:m.flying?.055+.029*flutter:0}
}
export function leadingPaw(m,h,sign,time,lunge,coil,breath){
  if(!m?.reach)return null
  // Use exactly the attachment rotation, body pivot and hover offset
  // used by drawWild below. The result is relative to the stage anchor.
  const {turn,paw,head,lift}=jointsAt(m,time,lunge,0,coil,breath)
  const joint=m.striking
  const angle=joint?.type==='head'?head:joint?paw:0
  const cx=joint?.x??0,cy=joint?.y??0
  const x=m.reach[0]-cx,y=m.reach[1]-cy
  const xx=x*Math.cos(angle)-y*Math.sin(angle)+cx-50
  const yy=x*Math.sin(angle)+y*Math.cos(angle)+cy-m.ground
  return {x:-sign*h*.01*(xx*Math.cos(turn)-yy*Math.sin(turn)),y:h*(.01*(xx*Math.sin(turn)+yy*Math.cos(turn))-lift)}
}
export function drawWild(ctx,m,x,y,size,dir,time,{lunge=0,recoil=0,coil=0,impact=0,breath=1,defeat=0}={}){
  const {base,limbs,ex,ey,ground}=m
  const {turn:r,paw,head,flutter,lift}=jointsAt(m,time,lunge,recoil,coil,breath)
  ctx.save();ctx.translate(x,y-size*lift);ctx.scale(-dir*size/100,size/100)
  ctx.rotate(r+defeat*.59);ctx.translate(-50,-ground)
  ctx.globalAlpha*=1-defeat*.87
  ctx.drawImage(base,0,0,100,100)
  for(const {type,x,y,tile,left,top} of limbs){
    const angle=type==='wing'?.075*flutter-.095*coil+.1*recoil:
      type==='paw'||type==='claw'?paw:head
    ctx.save();ctx.translate(x,y);ctx.rotate(angle)
    ctx.drawImage(tile,left*100/N-x,top*100/N-y,tile.width*100/N,tile.height*100/N)
    ctx.restore()
  }
  if(impact>0){
    ctx.save();ctx.globalCompositeOperation='screen'
    ctx.translate(m.nx,m.ny);ctx.rotate(head);ctx.translate(-m.nx,-m.ny)
    const glint=ctx.createRadialGradient(ex,ey,0,ex,ey,4.5)
    glint.addColorStop(0,'#ffde89aa');glint.addColorStop(1,'#f4830e00')
    ctx.globalAlpha*=Math.min(1,impact)*.73;ctx.fillStyle=glint
    ctx.fillRect(ex-4.5,ey-4.5,9,9)
    ctx.restore()
  }
  ctx.restore()
}
