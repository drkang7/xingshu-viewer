// A building is a landmark outdoors and a space around us indoors. Its
// furnishings are scenery and reuse the original place's interaction.
import {hash,asset} from './core.js'
import {drawItem,itemKey,warmItem} from './itemArt.js'
import {palette,shadow,shine,haze,drawArt,ring} from './theatreLight.js'
const {sin,cos,PI}=Math
const rooms={}
export function warmFurnishings(){
  if(rooms.start)return rooms.start
  const image=rooms.image=new Image()
  image.decoding='async';image.src='/static/art/theatre-interior.webp'
  return rooms.start=image.decode().then(()=>rooms.ready=true).catch(()=>false)
}
// Only authored regions of the transparent 4x4 plate are sampled.
const crop=[[0,20,320,248],[323,20,305,244],[630,14,312,232],[943,30,310,223],[0,275,343,296],[346,292,284,270],[706,246,169,331],[969,249,276,323],[0,577,332,305],[340,575,272,309],[622,584,332,297],[957,582,295,305],[0,895,338,326],[359,884,228,356],[610,906,345,312],[956,888,298,337]]
function furniture(c,n,x,y,size){
  if(!rooms.ready){warmFurnishings();return false}
  const image=rooms.image,d=image.naturalWidth/4
  const [l,t,w,h]=crop[n]||[(n%4)*d,Math.floor(n/4)*d,d,d]
  const k=size/Math.max(w,h)
  c.drawImage(image,l,t,w,h,x-w*k/2,y-h*k,w*k,h*k)
  return true
}
const stations={hall:15,shop:5,cave:7,room:6,venue:5,garden:11,portal:13,stele:4,shelter:6,ground:11}
const design=[
  [/sword|blade|smith/,9], [/scroll|library|chart|ink/,4],
  [/bed_|herb|apothecary|valley/,11], [/hearth|ember|hide|sanctuary/,6],
  [/frost|aurora|winter|ice|lagoon|pool|snow|lotus/,14], [/orrery|star|sun/,12], [/jade/,8],
  [/root|pine|bamboo|garden|ginkgo/,8], [/tea|venue|inn|caravan/,5], [/bell/,15]
]
function station(key,theme,p,room){
  if(!room||!Object.hasOwn(stations,key))return null
  if(key==='ground')return 11
  if(key==='room'&&p.id!==room)return 10
  if(p.id!==room&&p.parent_id!==room)return key==='garden'?11:6
  return design.find(([rx])=>rx.test(theme))?.[1]??stations[key]
}
function arrayCore(p){
  const kind=itemKey({...p,kind:'array'})
  const type=/^(kill_array|ward_array|qi_array|veil_array|flags|tablets)$/.test(kind)?kind:'tablets'
  const item={key:type}
  const col=palette(({kill_array:'red',ward_array:'metal',qi_array:'wind',veil_array:'shade',flags:'wood'})[type]||'ice')
  warmItem(item)
  return {item,col,seed:hash(p.id||p.name||'array')%87,
    dormant:p.paused===true||p.active===false||p.charges===0||p.array?.charges===0}
}
export function makeProp(key,p,items,room,theme){
  if(key==='garden'&&p.stock!=null&&p.place_id)return
  if(key==='array'){
    warmFurnishings();asset('daoSeal')
    return {cores:items.slice(0,3).map(arrayCore),width:.99}
  }
  if(key==='ground'){
    const goods=items.slice(0,3).map(v=>v.item||v)
    for(const item of goods)warmItem(item)
    return {goods,width:.67}
  }
  const n=station(key,theme,p,room)
  if(n==null)return
  warmFurnishings()
  return {n,width:.55}
}
export function meditationSeat(c,q,key,phase){
  const seed=/bamboo|bed_|farm|pine|garden/.test(key)?3:/hearth|red|bell|ember|gold/.test(key)?2:
    /snow|jade|ice|moon|lotus|frost|sea/.test(key)?0:phase==='night'?1:hash(key)%4
  const size=q.h*.627
  shadow(c,q,size*1.29,.69)
  furniture(c,seed,q.x,q.y+size*.149,size)
}
function array(c,core,x,y,h,t){
  const {col,seed,dormant,item}=core
  const theta=t*.35+seed
  const alpha=dormant?.28:1
  const root={x,y}
  c.save()
  shadow(c,root,h*1.73,.78)
  c.save()
  c.translate(x,y);c.scale(1,.298)
  const center={x:0,y:0}
  haze(c,center,h*.94,h*.94,col[0],.32*alpha)
  drawArt(c,'daoSeal',center,h*1.67,h*1.67,theta*.46,alpha*.65,'screen')
  ring(c,center,h*.88,1,col[1],alpha*.84,1.8)
  for(let i=0;i<4;i++){
    const a=i*PI/2+theta
    ring(c,center,h*.936,1,col[2],alpha*.78,1.6,a,a+1.21)
  }
  c.restore()
  furniture(c,12,x,y+h*.061,h*.73)
  c.globalAlpha*=.53+.47*alpha
  const vy=y-h*(.557+(dormant?0:sin(t*1.6+seed)*.038))
  haze(c,{x,y:vy},h*.39,h*.547,col[0],.62*alpha)
  drawItem(c,item,x-h*.276,vy-h*.276,h*.552,h*.552)
  if(!dormant){
    for(let i=0;i<6;i++){
      const a=i*PI/3+theta
      const k=(t*.33+i*.315)%1
      const q={x:x+h*cos(a)*(.644-.142*k),y:y+h*(.175*sin(a)-k*.61)}
      shine(c,q,h*.061,col[2],sin(k*PI)*.86,a)
    }
  }
  c.restore()
}
export function drawProp(c,prop,q,clock,quiet){
  const {x,y,h}=q
  const t=quiet?0:clock
  if(prop.cores){
    const n=prop.cores.length
    for(let i=0;i<n;i++){
      const off=i-(n-1)*.5
      array(c,prop.cores[i],x+off*h*(n===3?.535:.684),y+(i%2?.035:-.031)*h,h*(n===1?.99:n===2?.796:.625),t)
    }
    return
  }
  if(prop.goods){
    const n=prop.goods.length
    for(let i=0;i<n;i++){
      const s=h*(n===1?.84:.641)
      const x0=x+(i-(n-1)*.5)*h*.363,y0=y-(i%2)*.093*h
      shadow(c,{x:x0,y:y0},s,.92)
      drawItem(c,prop.goods[i],x0-s/2,y0-s,s,s)
    }
    return
  }
  shadow(c,q,h*.944,.67)
  const n=prop.n
  const height=[6,9,10,13,15].includes(n)?h:h*1.09
  if(n===6)haze(c,{x,y:y-height*.662},h*.621,h*.732,'#ffb149',.46+.043*sin(t*2.87))
  if(n===14)haze(c,{x,y:y-height*.364},h*.737,h*.576,'#87cfee',.31+.068*sin(t*1.33))
  furniture(c,n,x,y,height)
  if(n===7){
    for(let i=0;i<5;i++){
      const r=(.2*i+.189*t)%1
      haze(c,{x:x+sin(6*r-t*.606)*h*(.015+.085*r),y:y-h*(.619+.448*r)},h*(.044+.085*r),h*(.096+.085*r),'#ffeecb',sin(PI*r)*.23)
    }
  }
}
