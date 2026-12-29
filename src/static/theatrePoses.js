// Kinematic model in 1000 units per standing body. The hip and the ankles are
// separate constraints. A planted foot is a world contact, not a torso child.
export const unit=x=>Math.max(0,Math.min(1,x))
export const ease=x=>(x=unit(x))*x*(3-2*x)
export const phase=(u,a,b)=>ease((u-a)/(b-a))
export const env=(u,on,full,hold,off)=>phase(u,on,full)*(1-phase(u,hold,off))
export const mix=(a,b,f)=>a+(b-a)*f
export const polar=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r]
const {sin,cos,PI,sqrt,hypot}=Math
export function chain(root,tip,first,next,pole){
  const x=tip[0]-root[0],y=tip[1]-root[1],r=hypot(x,y)
  const dx=r?x/r:0,dy=r?y/r:1,d=Math.min(first+next-.001,Math.max(Math.abs(first-next)+.01,r))
  const along=(first*first-next*next+d*d)/(2*d)
  const across=sqrt(Math.max(0,first*first-along*along))*pole
  return [root,[root[0]+dx*along-dy*across,root[1]+dy*along+dx*across],[root[0]+dx*d,root[1]+dy*d]]
}
const lerp=(keys,u)=>{
  for(let i=1;i<keys.length;i++){
    const [k,...p]=keys[i-1],[e,...q]=keys[i]
    if(u<=e)return p.map((v,j)=>mix(v,q[j],phase(u,k,e)))
  }
  return keys.at(-1).slice(1)
}
// Reach point relative to the shoulder, blade pitch, off hand, spine, stance
// compression, front and rear foot placements. Rotation is in radians.
const idle=[104,237,-.91,121,124,.025,0,80,-83]
const ready=[169,119,-1.04,137,74,.085,32,146,-142]
const readyHigh=[134,-130,-1.62,240,-31,.06,49,154,-177]
const arrest=[85,68,-1.44,94,35,-.07,58,173,-155]
const defense=[180,-38,-1.65,200,-110,.023,83,158,-161]
const sweep=[307,42,.34,-85,27,.37,103,231,-190]
const forms={
  sword:[[0,...ready],[.112,206,8,-1.57,154,112,-.05,49,161,-146],
    [.219,115,-163,-2.53,208,6,-.155,86,169,-161],[.315,64,-208,-2.83,253,-70,-.132,119,192,-204],
    [.382,170,-215,-2.081,209,-95,.03,72,211,-181],[.452,258,-126,-.96,91,51,.226,66,224,-183],
    [.518,317,26,.109,-38,119,.352,98,231,-193],[.571,...sweep],[.69,240,160,.691,-144,105,.43,130,245,-225],
    [.83,228,129,.16,47,65,.187,96,197,-218],[1,...ready]],
  spear:[[0,...ready],[.151,45,140,-.67,182,31,-.078,61,151,-133],[.248,-75,148,-.4,219,15,-.178,98,171,-160],
    [.338,-86,148,-.21,235,-12,-.151,113,175,-179],[.403,105,102,-.13,135,57,.054,86,209,-161],
    [.49,337,12,-.06,71,51,.34,98,221,-211],[.61,341,17,.02,-73,92,.39,109,234,-220],[.8,245,96,-.4,109,65,.21,75,208,-181],[1,...ready]],
  cast:[[0,...ready],[.21,...readyHigh],[.33,29,-254,-1.93,113,-112,-.1,43,125,-127],[.48,286,-75,-.16,175,-101,.15,76,192,-143],
    [.57,307,-3,.015,125,-27,.22,62,212,-158],[.76,277,27,.21,180,38,.25,65,199,-151],[1,...ready]],
  parry:[[0,...ready],[.22,...arrest],[.41,...defense],[.54,222,-82,-1.15,171,-100,.03,98,162,-185],
    [.6,139,-15,-1.33,190,-115,-.14,106,195,-162],[.72,207,-63,-1.62,176,-91,.09,85,178,-174],[1,...ready]],
  guard:[[0,...ready],[.16,...readyHigh],[.34,184,-119,-1.48,35,36,.17,82,203,-136],[.5,267,-47,-1.31,180,46,.18,68,195,-167],
    [.62,233,-26,-1.45,156,54,-.03,88,204,-181],[.78,...defense],[1,...ready]],
  recoil:[[0,...ready],[.225,124,108,-1.21,194,34,.073,71,149,-152],[.392,139,-21,-1.44,216,-69,.063,55,178,-133],
    [.492,91,-41,-1.61,183,-79,.01,62,180,-149],[.562,32,-108,-1.73,169,-101,-.196,42,166,-134],[.63,-56,-97,-2.03,56,-93,-.315,76,173,-120],
    [.71,-53,145,-2.67,150,35,-.18,125,179,-192],[.82,90,172,-.52,121,55,.22,163,166,-199],[1,...ready]],
  fall:[[0,...ready],[.3,...arrest],[.47,-186,50,-2.65,-4,71,-.29,76,176,-146],[.69,153,279,.51,132,177,.56,242,207,-246],
    [1,252,225,.67,176,184,.95,301,160,-281]],
  dodge:[[0,...ready],[.24,...arrest],[.42,28,-109,-2.01,202,-39,.05,135,193,-152],[.57,-228,162,-3.22,139,82,.41,36,129,-188],
    [.76,63,210,-.26,161,48,.27,156,218,-174],[1,...ready]],
  step:[[0,...idle],[.26,-50,141,-2.43,182,-94,.33,35,116,-151],[.45,99,143,-1.66,211,69,.24,77,118,-182],
    [.68,96,157,-1.25,97,213,.12,64,123,-140],[1,...idle]],
  reach:[[0,...idle],[.26,95,103,-.2,146,51,.06,31,105,-111],[.47,260,-9,-.14,192,58,.155,32,116,-115],
    [.65,250,-22,-.11,133,28,.108,22,132,-118],[.83,182,25,-.42,172,43,.077,24,110,-108],[1,...idle]],
  open:[[0,...idle],[.18,78,52,-.49,147,42,-.04,39,98,-98],[.39,144,-146,-1.16,208,-87,-.12,15,133,-120],
    [.58,279,-78,-.61,216,-209,.018,8,156,-130],[.79,174,11,-.34,238,-67,.051,25,114,-120],[1,...idle]],
  // Draw the flame up with both hands, feed each side of the vessel in
  // turn, pull the finished bead out, then receive it on an open palm.
  brew:[[0,...idle],[.115,105,84,-.11,175,93,.131,52,118,-127],[.218,153,-73,-.46,139,34,-.048,26,130,-136],
    [.335,234,-29,-.33,241,101,.111,52,151,-142],[.447,272,125,.35,173,-43,.201,88,157,-151],
    [.584,157,-72,-.49,262,109,.038,33,149,-136],[.668,196,8,-.06,172,27,.036,37,123,-111],
    [.726,272,101,.376,241,96,.219,73,143,-154],[.808,242,36,.049,174,-107,.109,37,124,-128],
    [.892,229,108,-.067,114,38,.039,28,119,-103],[.955,188,85,-.136,99,50,-.008,21,107,-101],[1,...idle]],
  bow:[[0,...idle],[.24,109,24,-.17,112,36,.07,27,108,-118],[.5,118,82,.47,155,72,.423,63,118,-116],
    [.67,121,65,.44,147,55,.38,64,116,-112],[1,...idle]],
  gather:[[0,...idle],[.22,102,189,-.04,167,170,.28,104,162,-145],[.42,107,284,.87,143,203,.58,257,149,-234],
    [.5,142,286,1.02,122,208,.65,275,161,-252],[.62,170,124,-.25,184,139,.36,213,156,-230],
    [.76,198,101,-.2,171,115,.174,108,142,-168],[1,...idle]],
  hammer:[[0,...idle],[.22,74,-129,-1.49,209,88,-.06,35,132,-108],[.34,-30,-253,-2.07,235,96,-.115,72,136,-132],
    [.48,240,180,.23,212,83,.363,103,187,-148],[.51,227,153,.14,214,82,.3,97,187,-148],
    [.63,102,-56,-1.5,193,104,.02,49,154,-138],[.76,235,175,.18,222,83,.34,109,191,-156],[1,...idle]],
  drink:[[0,...idle],[.28,137,77,-.16,126,94,.06,18,97,-88],[.46,88,-77,-.45,94,88,.02,16,99,-87],
    [.59,72,-105,-.81,37,73,-.09,22,99,-87],[.72,96,-31,-.48,148,115,.08,24,102,-89],[1,...idle]],
  pages:[[0,...idle],[.22,117,93,-.35,109,121,.06,24,116,-102],[.35,215,57,-.1,214,93,.144,38,128,-115],
    [.49,162,18,-.13,230,63,.112,33,123,-113],[.66,247,25,-.03,209,75,.098,29,130,-104],[.84,154,72,-.46,162,92,.091,33,127,-115],[1,...idle]],
  engrave:[[0,...idle],[.18,92,-36,-.95,196,86,.15,39,126,-119],[.36,205,117,-1.31,188,99,.31,72,154,-123],
    [.51,148,160,-1.23,168,118,.3,93,155,-124],[.68,238,110,-1.43,174,123,.16,87,153,-121],[.84,154,72,-.46,162,92,.091,33,127,-115],[1,...idle]],
  rise:[[0,...idle],[.24,96,96,-1.71,143,35,.07,58,92,-99],[.39,137,19,-1.3,123,-63,.02,93,98,-100],
    [.473,37,236,-1.49,220,-91,-.074,36,110,-116],[.632,-249,123,-2.35,277,-46,-.14,8,124,-155],
    [.819,-118,196,-1.58,231,91,-.072,28,110,-136],[1,...idle]],
  lotus:[[0,...idle],[.27,139,157,-.71,176,106,.06,131,116,-123],[.55,113,203,.18,129,191,.02,225,110,-112],
    [.76,113,202,.19,130,193,.02,225,110,-112],[1,...idle]],
  temper:[[0,...idle],[.16,35,41,-1.28,181,10,.02,33,131,-134],[.32,315,-13,-.05,81,39,.22,97,217,-171],
    [.45,41,32,-.84,174,29,-.05,89,188,-156],[.57,87,112,-.56,303,-41,.27,119,213,-202],
    [.77,138,64,-.42,148,77,.05,86,164,-151],[1,...idle]],
  signal:[[0,...idle],[.18,118,131,-1.06,78,124,.08,12,89,-91],[.37,169,-17,-.58,133,67,.04,26,121,-113],
    [.58,184,-98,-.76,127,64,-.026,15,103,-98],[.75,129,-68,-.51,146,66,.043,24,125,-119],[1,...idle]]
}
function bodyMotion(b,role){
  if(role==='defender')return 'guard'
  if(role==='recipient'){
    if(b.family!=='battle')return b.family==='gift'||b.family==='trade'?'bow':'reach'
    return b.blocked||b.defenders?.length?'parry':b.hit?'recoil':'ready'
  }
  if(b.family==='battle'){
    if(b.dead||b.mode==='death')return 'fall'
    if(b.mode==='guard')return 'guard'
    if(b.mode==='defend')return 'parry'
    if(b.mode==='move'||b.mode==='escape')return 'dodge'
    if(b.mode==='use')return 'drink'
    if(b.mode==='sacrifice')return 'rise'
    if(b.mode==='tame')return 'reach'
    if(b.mode==='siphon'||b.mode==='seize')return 'cast'
    if(['end','aim','open','ambush','timeout','round','stolen'].includes(b.mode)||b.aim||b.timeout)return 'ready'
    if(b.range==='far')return 'cast'
    return b.variant===1?'spear':'sword'
  }
  if(b.family==='harvest')return b.mode==='mine'?'hammer':'gather'
  if(b.family==='smoke')return b.mode==='burst'?'recoil':'arrest'
  if(b.family==='build')return ['plot','access','manage','stele'].includes(b.mode)?'engrave':'hammer'
  if(b.family==='forge')return ['forge','refine'].includes(b.mode)?'hammer':['copy','talisman'].includes(b.mode)?'engrave':b.mode==='brew'?'brew':'gather'
  if(b.family==='gift')return b.mode==='heal'?'cast':'reach'
  if(b.family==='trade')return 'reach'
  if(b.family==='market'||b.family==='sect')return ['offer','bid','accept','approve','grant','transfer'].includes(b.mode)?'engrave':'bow'
  if(b.family==='sight')return 'signal'
  if(b.family==='letter')return b.sender?'signal':'pages'
  if(b.family==='move')return 'step'
  if(b.family==='soul'||b.family==='break'||b.family==='rift')return b.mode==='death'?'fall':'rise'
  if(b.family==='train'){
    if(b.mode==='temper')return 'temper'
    if(b.mode==='meditate'||b.mode==='stop')return 'lotus'
    if(b.mode==='study'||b.mode==='forget'||b.mode==='equip')return 'pages'
    if(b.mode==='create_manual')return 'engrave'
    if(b.mode==='impart')return 'cast'
    return 'open'
  }
  if(b.family==='use'){
    if(b.mode==='eat')return 'drink'
    if(b.mode==='inscribe'||b.mode==='erase')return 'engrave'
    if(b.mode==='trap')return 'gather'
    return 'open'
  }
  return 'signal'
}

export function pose(beat,u,role='actor',clock=0){
  const action=bodyMotion(beat,role)
  const keys=forms[action]
  const seated=action==='lotus'
  const clockPose=seated?beat.mode==='stop'?.64+.36*u:.67*u:u
  let [ax,ay,angle,bx,by,lean,crouch,front,rear]=keys?lerp(keys,clockPose):action==='arrest'?arrest:ready
  const walking=action==='step',jumping=action==='dodge',sitting=action==='lotus'
  const stance=phase(u,.06,.21)*(1-phase(u,.78,.96))
  const footwork=walking?(u*2.4-.29)*2*PI:0
  const step=walking?sin(footwork)*stance:0
  let fLift=walking?Math.max(0,cos(footwork))*stance*124:0
  let rLift=walking?Math.max(0,-cos(footwork))*stance*124:0
  const dash=action==='sword'||action==='spear'||jumping||action==='guard'||action==='temper'
  if(dash)fLift+=env(u,.23,.34,.39,.49)*96
  if(dash)rLift+=env(u,.34,.41,.51,.64)*62
  if(walking){
    front=mix(front,172*step,stance);rear=mix(rear,-172*step,stance)
    crouch+=22*Math.abs(step);ax-=137*step;bx+=143*step
  }
  const cross=sitting?env(clockPose,.21,.53,.77,1):0
  if(sitting){front-=184*cross;rear+=184*cross;fLift+=93*cross;rLift+=79*cross}
  const combat=beat.family==='battle'
  const load=(action==='sword'||action==='spear'||action==='cast')?env(u,.043,.218,.313,.457):0
  const pain=action==='recoil'?env(u,.495,.558,.663,.801):action==='fall'?phase(u,.254,.542):0
  const sway=sin(clock*3.8)*3.5
  // Shift weight over the rear foot before pushing off. Shoes are still
  // solved against the ground; the shoulder and hip do not slide together.
  const hip=[(front+rear)*.29+lean*51-43*load,-533+crouch+sway-4]
  const [hx,hy]=hip
  const shoulders=[hx+Math.sin(lean)*259,hy-Math.cos(lean)*259]
  const [sx,sy]=shoulders
  const neck=[sx+Math.sin(lean)*37,sy-Math.cos(lean)*37]
  const left=[sx-45*Math.cos(lean),sy-45*Math.sin(lean)]
  const right=[sx+45*Math.cos(lean),sy+45*Math.sin(lean)]
  const near=chain(left,[left[0]+ax,left[1]+ay],177,155,1)
  const far=chain(right,[right[0]+bx,right[1]+by],174,155,1)
  const lf=chain([hx+36,hy+5],[front,-42-fLift],252,250,-1)
  const tr=chain([hx-36,hy-4],[rear,-42-rLift],249,255,-1)
  const wind=(walking?.8*stance:0)+(dash?env(u,.303,.468,.56,.87):0)-.17*load-.32*pain+.27*lean+.067*sin(clock*3.14)
  const head=-.64*lean+.143*load-.18*pain+(action==='drink'?-.23*stance:action==='gather'||action==='pages'?+.1*stance:action==='rise'?-.17*stance:action==='brew'?.17*stance+.109*env(u,.804,.891,.936,1):0)
  const pour=action==='brew'?env(u,.102,.23,.95,1):0
  return {action,lean,angle,hip,shoulders,neck,near,far,lf,tr,fLift,rLift,cross,wind,head,sway,clock,stance,step,combat,load,pain,pour}
}
