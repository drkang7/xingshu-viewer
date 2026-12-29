// Goods have one position. A proposed exchange remains on the offerer's
// palm. A signed charge has a direction, but its amount is never inferred.
import {env,mix,unit,phase} from './theatrePoses.js'
import {drawObject,point,vec,arc,sweep,dot,haze,ring,shine,shadow,line} from './theatreLight.js'

const {PI,sin,atan2}=Math
const lift=(a,n)=>vec(a.hand,0,-n)
const charge=b=>b.family==='use'&&['store','withdraw','charge'].includes(b.intent)
const study=b=>b.family==='train'&&b.studyForm==='energy'
export const channeling=b=>charge(b)||study(b)
export const handling=b=>b.family==='gift'&&b.mode==='ground'||b.family==='harvest'&&b.mode==='retrieve'||
  b.family==='trade'&&['offer','accept'].includes(b.mode)&&!!b.intent

// The parcel leaves its supporting hand only once. Sample the release pose,
// not the hand's current position, so standing up cannot lift it again.
export function placement({actor:a,palmAt,u,calm},ok){
  const size=a.viewer?213:153
  const land={x:316,y:-size*.4}
  const leave=.46,arrive=.614
  const part=ok?unit((u-leave)/(arrive-leave)):0
  const at=vec(part<=0?a.hand:palmAt(leave),0,-size*.38)
  const p=point(at,land,part)
  p.y=mix(at.y,land.y,part*part)
  const bounce=ok&&!calm?unit((u-arrive)/.089):0
  p.y-=13*sin(PI*bounce);p.x+=9*bounce
  return {p,size,turn:-.27*(1-part)+.068*sin(PI*bounce)}
}
function setDown(c,f,ok,stock){
  const {p,size,turn}=placement(f,ok)
  const k=env(f.u,.058,.222,.844,.977)
  shadow(c,{x:p.x,y:0},size*(1.17+unit(-p.y/317)*.56),k*(.95-.77*unit(-p.y/352)))
  drawObject(c,stock,p,size,turn,k)
}
function present(c,{actor:a,beat:b,u,calm,light:l}){
  // A waiting offer may hold an object, never a second soul or an
  // already completed inscription. The other person's palm stays empty.
  const k=env(u,.108,.306,.751,.935)
  const size=a.viewer?218:177
  const p=lift(a,.42*size)
  if(b.mode==='accept'&&(!b.confirmed||b.pending)){
    drawObject(c,'jade_slip',p,size,-.14,k)
    return
  }
  drawObject(c,b.item||'jade_slip',p,size,-.12,k)
  const light=b.intent==='heal'?'#8ef7be':b.intent==='inscribe'?'#ffcd86':l[2]
  const q=vec(p,size*.32,-size*.21)
  const glow=calm?.47:env(u,.18,.413,.612,.73)
  haze(c,q,39,39,light,glow*.34)
  shine(c,q,13,light,glow,.31)
}
export function handleThing(c,f,kit){
  const {beat:b,actor:a,u}=f
  if(b.family==='trade')return present(c,f)
  if(b.family==='gift'){
    const gift=b.item||(b.stones>0?'stones':'gift')
    return setDown(c,f,kit.finished(b)&&!(Number.isFinite(b.quantity)&&b.quantity<=0),gift)
  }
  // No information about the source: neither a garden nor a chest.
  const item=kit.product(b)
  if(!item)return
  const size=a.viewer?234:175
  drawObject(c,item,lift(a,size*.38),size,-.12*phase(u,.49,.65),env(u,.495,.601,.81,.972))
}

function source(c,q,s,k,anchor){
  if(s.kind==='array')anchor(c,q,false,k)
  else if(s.kind==='stones'||s.item)drawObject(c,s.kind==='stones'?'stones':s.item,q,123,.03,k)
  else if(s.kind!=='self')haze(c,q,47,35,'#9dbddd',k*.5)
}
// All strands run one way, with a narrow lit front and a trailing wisp.
// Deposits travel out from the caster. Withdrawals draw back towards them.
export function drawChannel(c,{u,actor:a,beat:b,light:l,calm},kit){
  const k=env(u,.064,.247,.803,.952)
  if(!k)return
  const learning=study(b),fromVessel=b.intent==='withdraw'
  const accepting=kit.finished(b)
  const near=a.viewer
  const target=lift(a,near?103:91)
  const heart=near?vec(a.hand,-238,71):vec(a.chest,-8,31)
  if(!learning&&b.item)drawObject(c,b.item,target,near?204:174,-.14,k)
  const raw=b.energy?.length?b.energy:b.matter?.length?b.matter.map(item=>({item,kind:'item'})):[]
  const origins=raw.length?raw.slice(0,3):[{kind:b.intent==='charge'?'source':'self'}]
  for(let i=0;i<origins.length;i++){
    const s=origins[i]
    const base=s.kind==='self'?heart:vec(target,202+53*i,91-124*i)
    const dest=learning&&s.kind!=='self'?heart:target
    const start=fromVessel?target:base,end=fromVessel?heart:dest
    const hue=s.kind==='self'?fromVessel?'#79d9ef':'#efc080':s.kind==='stones'?'#99d6ff':l[1]
    if(!fromVessel)source(c,base,s,k*.97,kit.anchor)
    const span=env(u,.164,.282,.689,.821)*k
    haze(c,start,54,48,hue,.53*span)
    if(!accepting)continue
    const rise=83+18*i
    // Keep a cool ink edge on pale terraces. The knot's short counter-
    // sweeping threads give the eye a direction even at normal speed.
    const beam=env(u,.161,.329,.637,.813)
    if(beam){
      const way=Array.from({length:12},(_,k)=>arc(start,end,k/11,rise))
      line(c,way,'#15292f',10,beam*.38)
      line(c,way,hue,5.1,beam*.78)
      line(c,way,'#fffdeb',2.6,beam*.87)
    }
    const steps=calm?1:2
    for(let j=0;j<steps;j++){
      const pos=calm?.72:unit((u-.164-.033*i-j*.131)/.443)
      if(pos<=0||pos>=1)continue
      const life=Math.min(1,9*pos,6*(1-pos))
      const q=arc(start,end,pos,rise)
      const tail=arc(start,end,pos-.04,rise),angle=atan2(q.y-tail.y,q.x-tail.x)
      dot(c,q,19,11,'#123649',.66*life,angle)
      sweep(c,start,end,pos,rise,hue,15,.32,.87*life)
      sweep(c,start,end,pos,rise-3,'#fffbe9',4,.21,life)
      haze(c,q,37,31,hue,.57*life)
      dot(c,q,16,8,hue,life,angle)
      dot(c,q,11,5,'#fffcdc',life,angle)
      shine(c,q,21,hue,life*.88,pos*PI)
    }
    if(learning&&s.kind==='self'){
      // Observing one's own energy turns the current toward the brow.
      const brow=near?vec(target,18,-231):vec(a.face,38,4)
      const p=phase(u,.55,.812)
      if(p>0&&p<1)sweep(c,target,brow,p,38,hue,8,.38,.91*sin(p*PI))
    }
    const echo=env(u,.538,.669,.733,.906)
    const where=end
    haze(c,where,81,69,hue,echo*.54)
    ring(c,where,47+49*phase(u,.513,.898),.37,hue,echo*.85,3,-.98,4.84,-.19)
    if(echo>.02)shine(c,vec(where,17,3),25,'#fffde9',echo,.31)
  }
}
