// Hand-registered cutout pieces in the pixel coordinates of the original paintings.
// The paths are clipping stencils only. No drawing is ever stretched to fit a pose.
// The extra paint along the joint is hidden behind the next overlapping layer.
const surfaces=new Map()
function surface(w,h){
  const n=document.createElement('canvas')
  n.width=w;n.height=h
  return n
}
class Stack{
  constructor(img,straight=false){
    this.W=img.naturalWidth||img.width;this.H=img.naturalHeight||img.height;this.original=img
    this.layers=[]
    this.by={}
    // A full-width horizontal joint can copy each strip directly from the
    // painting. Only the curved stencils need a mutable, full-sized parent.
    if(straight)return
    const bitmap=surface(this.W,this.H)
    bitmap.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0)
    this.by.base={img:bitmap,x:0,y:0,key:'base'}
  }
  split(key,source,svg,seam=0,lock=null){
    const parent=this.by[source]
    const path=new Path2D(svg)
    const pts=svg.match(/-?\d+(?:\.\d+)?/g).map(Number)
    const xs=pts.filter((_,i)=>!(i%2)),ys=pts.filter((_,i)=>i%2)
    const pad=seam+2
    const x=Math.max(parent.x,Math.floor(Math.min(...xs)-pad)),y=Math.max(parent.y,Math.floor(Math.min(...ys)-pad))
    const w=Math.ceil(Math.min(parent.x+parent.img.width,Math.max(...xs)+pad)-x)
    const h=Math.ceil(Math.min(parent.y+parent.img.height,Math.max(...ys)+pad)-y)
    if(w<=0||h<=0)throw Error('empty layer '+key)
    const img=surface(w,h),c=img.getContext('2d',{willReadFrequently:true})
    c.translate(-x,-y)
    c.fill(path)
    if(seam>0){
      c.save()
      if(lock){c.beginPath();c.rect(...lock);c.clip()}
      c.lineJoin='round';c.lineWidth=seam*2;c.stroke(path)
      c.restore()
    }
    c.globalCompositeOperation='source-in'
    c.drawImage(parent.img,parent.x,parent.y)
    const b=parent.img.getContext('2d')
    b.save();b.resetTransform()
    b.translate(-parent.x,-parent.y)
    b.globalCompositeOperation='destination-out';b.fill(path)
    b.restore()
    this.by[key]={key,x,y,img}
  }
  // Restore only the strip that must stay with the supporting bone when locks
  // lift off a sleeve. The fringe is behind it, so the overlap is never doubled.
  support(key,svg,feather=12){
    const p=this.by[key],c=p.img.getContext('2d')
    const pts=svg.match(/-?\d+(?:\.\d+)?/g).map(Number)
    const xs=pts.filter((_,i)=>!(i%2)),ys=pts.filter((_,i)=>i%2)
    const x=Math.min(...xs)-2*feather,y=Math.min(...ys)-2*feather
    const matte=surface(Math.max(...xs)-x+2*feather,Math.max(...ys)-y+2*feather)
    const m=matte.getContext('2d')
    // Feather the stencil once. The painting itself stays sharp, even up close.
    m.translate(-x,-y)
    m.filter='blur('+feather+'px)';m.fill(new Path2D(svg))
    m.filter='none';m.globalCompositeOperation='source-in';m.drawImage(this.original,0,0)
    c.save();c.globalCompositeOperation='destination-over'
    c.drawImage(matte,x-p.x,y-p.y);c.restore()
    matte.width=matte.height=1
  }
  cel(key,rect,paint){
    const [x,y,w,h]=rect,img=surface(w,h),c=img.getContext('2d')
    c.translate(-x,-y);paint(c)
    return {key,img,x,y}
  }
  arrange(order){this.layers=order.split(' ').map(k=>this.by[k]).filter(Boolean)}
}

function fox(a){
  a.split('tail','base','M776 333 L1073 93 L1540 0 L1540 1012 L988 885 L891 767 L861 731 L827 698 L807 654 L801 625 Q781 553 776 416Z',18,[752,389,94,232])
  a.split('middle','tail','M1047 934 Q1053 537 1118 372 L1111 43 L1542 -2 L1541 904Z',24,[1011,433,148,439])
  a.split('tip','middle','M1077 -1 L1541 0 L1542 451 Q1381 416 1071 427Z',21,[1080,367,444,149])
  a.split('head','base','M-5 -4 L543 -4 L467 382 Q382 314 279 397 L128 413 L-3 359Z',27,[102,273,406,181])
  a.split('leftEar','head','M120 -4 L182 -4 L238 127 L154 182Z',13,[120,118,111,90])
  a.split('rightEar','head','M221 152 L225 55 L264 -12 L331 114 L329 163 L290 184Z',14,[197,121,144,96])
  a.arrange('tail middle tip base head leftEar rightEar')
}
// Head, eyes and independent appendages in each field painting. Only anatomy
// protruding from the silhouette is articulated. Feet and ground contacts stay on the base.
const animals={
  beasts0:{eye:[246,95],head:[215,133,'M124 0 L333 0 L326 116 L286 115 L271 140 L248 158 L223 154 L192 142 L174 79Z']},
  beasts1:{eye:[70,166],head:[108,159,'M0 82 L106 78 L124 134 L144 163 L126 212 L66 232 L47 234 L2 211Z'],
    tail:[230,113,'M175 0 L334 0 L334 162 L272 152 L240 127 L222 95Z']},
  beasts2:{eye:[82,77],head:[92,113,'M0 0 L275 0 L250 105 L157 110 L122 102 L118 124 Q74 122 42 156 L0 115Z'],
    tail:[219,193,'M202 182 L244 133 L334 128 L334 300 L269 293 L242 223 L211 211Z']},
  beasts3:{eye:[264,177],head:[235,166,'M213 122 L273 125 L320 163 L301 221 L244 194 L208 182Z'],
    tail:[170,192,'M0 149 L114 182 L166 163 L190 201 L149 230 L159 243 L216 253 L257 301 L223 336 L0 335Z'],
    wing:[175,156,'M0 0 L178 0 L181 116 L195 145 L174 176 L0 168Z'],
    feather:[222,142,'M165 0 L335 0 L335 141 L279 160 L236 139 L220 119 L187 112Z']},
  beasts4:{eye:[112,82],head:[212,75,'M5 0 L202 0 L215 55 L203 96 L185 103 L154 100 L142 127 L17 146Z'],
    trinket:[229,181,'M215 180 L242 180 L244 230 L212 230Z']},
  beasts5:{eye:[155,195],head:[181,171,'M126 182 L162 145 L175 141 L217 168 L200 190 L155 210 L127 233 L115 209Z'],
    tail:[258,127,'M107 0 L333 0 L340 137 L285 143 L262 152 L239 122 L215 101 L169 112 L110 106Z'],
    claw:[79,171,'M0 143 L69 149 L101 183 L84 239 L97 297 L61 321 L0 305Z']},
  beasts6:{eye:[279,148],head:[230,159,'M196 72 L268 90 L310 88 L328 122 L328 217 L269 221 L229 200 L197 176Z'],
    tail:[63,103,'M0 0 L163 0 L146 48 L119 78 L70 104 L47 132 L0 113Z']},
  beasts7:{eye:[152,68],head:[100,93,'M1 0 L174 0 L206 77 L194 121 L128 125 L90 116 L30 92 L0 95Z'],
    tail:[286,126,'M175 0 L332 0 L328 137 L292 146 L274 117 L226 100Z']},
  beasts8:{eye:[244,142],head:[218,152,'M169 38 L283 24 L333 54 L332 232 L269 240 L204 215 L168 173Z']}
}
function animal(a,art){
  const stats=a.animal=animals[art]
  for(const key of ['head','tail','wing','feather','claw','trinket']){
    if(stats[key])a.split(key,'base',stats[key][2],key==='trinket'?2:7)
  }
  a.arrange('tail wing feather base claw head trinket')
}
function beastPose(a,p,d){
  const {head,tail,wing,feather,claw,trinket}=a.animal
  d.head=joint(unit,head[0],head[1],p.neck*.88,0,-p.rise*.34)
  if(tail)d.tail=joint(unit,tail[0],tail[1],p.tail*(wing?.49:.89)+p.tip*.13)
  if(wing)d.wing=joint(unit,wing[0],wing[1],p.cloth*1.4+p.tail*.21-p.lean,-.15*p.drift,p.rise*.26)
  if(feather)d.feather=joint(unit,feather[0],feather[1],-.44*p.lace-.17*p.tail,.24*p.drift,-p.rise*.26)
  if(claw)d.claw=joint(unit,claw[0],claw[1],p.tail*.61-p.paws)
  if(trinket)d.trinket=joint(unit,trinket[0],trinket[1],p.jewel)
  return d
}
function palm(a,blade){
  if(blade){
    a.split('grip','base','M0 0 L921 0 L1002 327 L994 436 Q915 414 910 558 L870 681 L852 753 L771 841 L-2 841Z',11,[877,423,134,121])
    a.split('knot','grip','M816 522 L879 530 L863 606 L819 759 L788 842 L588 842 L631 640Z',4,[835,505,26,40])
    a.split('fringe','knot','M732 636 L854 648 L833 802 L791 847 L587 847 L628 674Z',5,[792,625,41,33])
    a.arrange('knot fringe grip base')
  }else{
    a.split('grip','base','M0 0 L906 0 L855 428 Q782 451 756 531 L460 556 L-6 507Z',9,[721,406,168,162])
    a.split('thumb','grip','M570 126 L664 117 L747 283 Q676 288 657 334 L600 268Z',6,[621,268,103,74])
    a.split('ring','grip','M376 182 L389 154 L449 179 L443 241 L421 267 L430 339 L391 346 L385 271 L403 230Z',5,[390,271,45,82])
    a.split('little','grip','M453 202 L498 224 L479 299 L486 352 L446 365 L442 315Z',6,[440,271,49,102])
    a.arrange('grip thumb ring little base')
  }
}
function handPose(a,p,d){
  const blade=a.kind==='blade'
  const swing=p.lean+p.neck*.27+p.paws*.73+.00316*p.reach
  d.grip=joint(unit,blade?953:806,blade?476:483,swing,0,-.2*p.rise)
  if(blade){
    d.knot=joint(d.grip,851,530,-swing+.96*p.jewel-.47*p.lace)
    d.fringe=joint(d.knot,811,641,p.lace+1.62*p.cloth-.39*p.jewel)
  }else{
    const bend=.0031*p.reach-.22*p.neck+.75*p.paws+.0019*p.rise
    d.thumb=joint(d.grip,688,293,-.53*bend)
    d.ring=joint(d.grip,409,298,.82*bend+.32*p.cloth)
    d.little=joint(d.grip,465,321,bend+.22*p.locks)
  }
  return d
}
const humanJoints={
  maple:[.526,.15,.317],pine:[.43,.148,.354],
  veil:[.565,.153,.426],
  people0:[.61,.14,.313],people1:[.60,.141,.321],people2:[.554,.14,.316],people3:[.573,.146,.33],
  visitors0:[.57,.133,.312],visitors1:[.56,.168,.33],visitors2:[.48,.15,.308],visitors3:[.57,.163,.32],
  guests0:[.54,.149,.313],guests1:[.50,.132,.325],guests2:[.454,.143,.319],guests3:[.672,.205,.371],
  adepts0:[.477,.133,.303],adepts1:[.590,.146,.306],adepts2:[.476,.143,.327],adepts3:[.57,.161,.318],
  crowd0:[.55,.149,.321],crowd1:[.568,.16,.318],crowd2:[.628,.17,.334],crowd3:[.611,.158,.312],
  npc0:[.55,.168,.361],npc1:[.402,.147,.32],npc2:[.544,.196,.373],npc3:[.494,.148,.344]}
export function anatomy(art){
  if(art==='palm')return 'hand'
  if(art==='handblade')return 'blade'
  if(art==='fox')return art
  if(Object.hasOwn(animals,art))return 'beast'
  if(Object.hasOwn(humanJoints,art))return 'human'
  return ''
}
function passer(a,art){
  if(art==='veil'){
    // Hood turns from the clasp. The two silk pendants move on separate pivots.
    a.split('upper','base','M0 0 L756 0 L756 974 Q430 877 0 975 Z',14)
    a.split('head','upper','M165 0 L610 0 L610 317 Q515 277 443 329 Q337 345 164 290Z',10)
    a.split('leftCord','upper','M424 388 L449 389 L463 860 L415 860Z',4)
    a.split('rightCord','upper','M493 382 L516 386 L537 863 L485 861Z',4)
    a.human=[430,317,885]
    a.arrange('base upper leftCord rightCord head')
    return
  }
  const [cx,ny,waist]=humanJoints[art],x=Math.round(cx*a.W),y=Math.round(ny*a.H),v=Math.round(waist*a.H)
  // Match the old rectangular stencil exactly. Its 12 px stroke extended
  // six rows below the belt, then two clear rows protected the mip edge.
  const strip=(key,top,bottom,from,to)=>{
    const img=surface(a.W,bottom-top),n=to-from
    img.getContext('2d',{willReadFrequently:true}).drawImage(a.original,0,from,a.W,n,0,from-top,a.W,n)
    a.by[key]={key,x:0,y:top,img}
  }
  const skip=a.H%64===0?Math.max(0,Math.floor((v-32)/64)*64):0
  strip('base',skip,a.H,v,a.H)
  if(skip)a.by.base.trim=skip
  strip('upper',0,Math.min(a.H,v+8),0,Math.min(a.H,v+6))
  // Umbrellas, spears and fans must not jump along with a hat.
  const half=Math.round(a.H*.083)
  const noHead=['guests3','adepts0','npc0'].includes(art)
  if(!noHead)a.split('head','upper',`M${x-half} 0 L${x+half} 0 L${x+half} ${y+2} Q${x} ${y-10} ${x-half} ${y+4}Z`,6)
  a.human=[x,y,v]
  a.arrange('base upper head')
}

export function getLayers(art,img){
  if(surfaces.has(art))return surfaces.get(art)
  const kind=anatomy(art),a=new Stack(img,kind==='human'&&art!=='veil')
  if(kind==='beast')animal(a,art)
  if(kind==='hand'||kind==='blade')palm(a,kind==='blade')
  if(kind==='human')passer(a,art)
  if(kind==='fox')fox(a)
  a.kind=kind
  surfaces.set(art,a)
  return a
}
// Rotation and translation only. A matrix here always has a unit determinant.
const unit={x:0,y:0,c:1,s:0,r:0}
function joint(parent,x,y,angle=0,dx=0,dy=0){
  const r=parent.r+angle,s=Math.sin(r),c=Math.cos(r)
  return {c,s,r,
    x:parent.x+parent.c*(x+dx)-parent.s*(y+dy)-c*x+s*y,
    y:parent.y+parent.s*(x+dx)+parent.c*(y+dy)-s*x-c*y}
}
export function solve(a,p){
  const d={base:unit},k=a.kind
  if(k==='beast')return beastPose(a,p,d)
  if(k==='hand'||k==='blade')return handPose(a,p,d)
  if(k==='human'){
    const [x,y,v]=a.human
    d.upper=joint(unit,a.W*.5,v,p.lean*.94,p.drift*.41,-p.rise*.46)
    if(a.by?.leftCord){
      d.upper=joint(unit,x,v,p.lean*.45,p.drift*.3,-p.rise*.4)
      d.leftCord=joint(d.upper,436,390,p.jewel*.16)
      d.rightCord=joint(d.upper,502,390,p.jewel*.12)
    }
    d.head=joint(d.upper,x,y,p.neck*(a.by?.leftCord ? .60 : .97))
    return d
  }
  if(k==='fox'){
    d.tail=joint(unit,793,544,p.tail)
    d.middle=joint(d.tail,1082,695,p.middle)
    d.tip=joint(d.middle,1325,434,p.tip)
    d.head=joint(unit,282,355,p.neck,0,-p.rise*.61)
    d.leftEar=joint(d.head,193,145,p.listenL)
    d.rightEar=joint(d.head,276,156,p.listenR)
    return d
  }
  return d
}
export function paintLayers(a,p,draw,bones=solve(a,p)){
  const submit=part=>{
    const {x,y,s,c,r}=bones[part.key]
    const midX=part.x+part.img.width/2,midY=part.y+part.img.height/2
    draw(part.img,x+c*midX-s*midY-a.W/2,y+s*midX+c*midY-a.H/2,r)
  }
  for(const part of a.layers)submit(part)
}

// A small per-piece alpha map is built lazily, never from the whole viewport.
// Transform the contact point back through the live joint, so the empty crescent
// inside a moving tail and transparent space above the head remain empty.
function covered(part,x,y){
  // Keep the hit-test grid anchored to the original pixels after a trim.
  const trim=part.trim||0,w=part.img.width,h=part.img.height+trim
  y+=trim
  if(x<0||y<0||x>=w||y>=h)return false
  if(!part.mask){
    const m=surface(Math.max(1,Math.ceil(w/5)),Math.max(1,Math.ceil(h/5)))
    const c=m.getContext('2d',{willReadFrequently:true})
    c.drawImage(part.img,0,trim*m.height/h,m.width,part.img.height*m.height/h)
    const rgba=c.getImageData(0,0,m.width,m.height).data
    const bits=new Uint8Array(m.width*m.height)
    for(let i=0;i<bits.length;i++)bits[i]=rgba[4*i+3]
    part.mask={bits,w:m.width,h:m.height}
  }
  const mask=part.mask
  return mask.bits[Math.floor(y*mask.h/h)*mask.w+Math.floor(x*mask.w/w)]>41
}
export function partAt(sheet,bones,x,y){
  for(let i=sheet.layers.length-1;i>=0;i--){
    const l=sheet.layers[i],m=bones[l.key]
    const dx=x-m.x,dy=y-m.y
    if(covered(l,m.c*dx+m.s*dy-l.x,m.c*dy-m.s*dx-l.y))return l.key
  }
  return ''
}
