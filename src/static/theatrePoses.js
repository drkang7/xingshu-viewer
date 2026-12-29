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
const forms={
  cast:[[0,...ready],[.21,...readyHigh],[.33,29,-254,-1.93,113,-112,-.1,43,125,-127],[.48,286,-75,-.16,175,-101,.15,76,192,-143],
    [.57,307,-3,.015,125,-27,.22,62,212,-158],[.76,277,27,.21,180,38,.25,65,199,-151],[1,...ready]],
  recoil:[[0,...ready],[.225,124,108,-1.21,194,34,.073,71,149,-152],[.392,139,-21,-1.44,216,-69,.063,55,178,-133],
    [.492,91,-41,-1.61,183,-79,.01,62,180,-149],[.562,32,-108,-1.73,169,-101,-.196,42,166,-134],[.63,-56,-97,-2.03,56,-93,-.315,76,173,-120],
    [.71,-53,145,-2.67,150,35,-.18,125,179,-192],[.82,90,172,-.52,121,55,.22,163,166,-199],[1,...ready]],
  fall:[[0,...ready],[.3,...arrest],[.47,-186,50,-2.65,-4,71,-.29,76,176,-146],[.69,153,279,.51,132,177,.56,242,207,-246],
    [1,252,225,.67,176,184,.95,301,160,-281]],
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
    [.573,178,16,-.35,245,102,.062,46,149,-136],[.671,206,53,-.06,184,23,.163,73,128,-120],
    [.726,272,101,.376,179,51,.219,73,143,-154],[.819,228,35,.049,152,-38,.099,39,124,-128],
    [.892,229,108,-.067,154,31,.039,28,119,-103],[.955,188,85,-.136,146,61,-.008,21,107,-101],[1,...idle]],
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
  // Trace the sky with one hand. The other stays low to catch the light.
  sky:[[0,...idle],[.148,166,61,-.54,164,147,.048,39,99,-105],
    [.303,223,-85,-.79,123,169,-.09,25,113,-106],[.431,141,-178,-1.33,164,155,-.13,15,116,-105],
    [.546,237,-133,-.81,124,132,-.084,11,111,-115],[.707,218,-22,-.42,102,114,.037,27,109,-107],
    [.795,161,54,-.33,137,124,.065,45,101,-117],[.883,99,98,-.41,92,109,.066,34,97,-119],[1,...idle]],
  // Hold a specimen to eye level, rotate it and examine the reverse.
  inspect:[[0,...idle],[.142,119,145,-.2,171,168,.133,51,102,-114],
    [.312,232,38,-.18,149,112,.116,35,117,-111],[.474,209,-11,-.41,198,61,.058,26,115,-107],
    [.581,250,11,.02,109,53,.131,37,119,-108],[.711,205,23,-.31,155,72,.097,25,110,-102],
    [.843,173,93,-.46,128,156,.119,32,99,-97],[1,...idle]],
  // Push a seal out, turn both wrists, then draw it back to the sternum.
  circulate:[[0,...idle],[.151,136,96,-.52,71,91,.044,55,97,-108],
    [.311,288,-12,-.06,109,53,.172,77,153,-131],[.418,247,-78,-.74,169,115,.09,39,143,-139],
    [.528,164,-49,-1.03,203,134,-.054,21,116,-131],[.678,116,64,-.89,62,134,-.076,34,107,-119],
    [.761,126,96,-.4,66,121,.043,63,107,-112],[.854,169,139,-.49,121,132,.083,47,111,-105],[1,...idle]],
  // Separate the suspended material with opposed hands. Pull the clear
  // fraction upward as sediment drops. A finished piece lands at .86.
  separate:[[0,...idle],[.105,119,124,-.36,136,87,.116,44,113,-109],
    [.212,255,146,.23,173,46,.252,96,154,-130],[.303,214,81,.14,222,150,.15,69,141,-126],
    [.437,265,-87,-.56,201,171,.041,32,131,-115],[.534,209,-107,-.66,249,72,-.047,15,132,-118],
    [.678,171,24,-.26,144,111,.021,31,122,-130],[.752,257,122,.08,165,26,.203,69,125,-137],
    [.862,243,99,-.17,136,144,.081,32,119,-110],[.932,203,80,-.13,124,101,.044,23,107,-103],[1,...idle]],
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
// Travel is the requested change of station along the performer's facing,
// in standing heights. The stage applies dx once. Subtract it from the two
// separately timed world-space footsteps so the supporting sole stays put.
export function battleStep(b,u,role='actor',travel=0){
  const d=Number.isFinite(travel)?travel:0
  const actor=role==='actor',intercept=role==='defender'
  const retreat=actor&&(b.mode==='escape'||b.mode==='move')
  const leaving=retreat&&(b.escape===true||b.escapable===true)
  const close=actor&&!retreat&&b.range!=='far'&&!['siphon','seize','trap','array'].includes(b.mode)
  const beast=close&&d!==0&&(b.actorBeast||b.mode==='pounce')
  const released=!b.hit?0:b.blocked||b.defenders?.length?-.035:.012
  const [take,plant,back,rest]=intercept?[.061,.398,.691,.958]:
    !actor?[.519,.685,.755,.969]:
    retreat?leaving?[.153,.788,1,1]:[.125,.488,.574,.949]:
    beast?[.265,.504,.594+released,.887]:[.124,.469,.628+released,.961]
  const inStep=unit((u-take)/(plant-take)),outStep=leaving?0:unit((u-back)/(rest-back))
  const t=inStep-outStep
  // The pelvis trails the reaching foot until the rear foot pushes off.
  // The time curve must be independent of travel: the stage and each
  // costume measure the same distance in slightly different heights.
  const delay=close&&!beast&&d>0?9*t**5*(1-t)**2:0
  const dx=d*(ease(t)-delay)
  if(beast){
    // The hind legs push once. A smaller bound takes the animal back home.
    const lift=sin(PI*inStep)*.086+sin(PI*outStep)*.052
    return {dx,lift}
  }
  // Gather the trailing leg first, then reach for the attack. A recipient
  // catches their weight on the back foot before drawing the lead foot in.
  const amount=Math.abs(d)
  const buffer=unit((amount-.025)/.12)
  const spread=(intercept?.04:retreat?.009:actor?.054:.019)*buffer
  const lead=amount<=.025?0:d+spread,trail=amount<=.025?0:d-spread
  // A longer advance needs one more weight transfer. Bring the rear foot
  // in only as far as the heel of the planted foot. Finish the step after
  // the lead foot has landed. Reverse the sequence when withdrawing.
  const gather=Math.min(.195,trail)
  const follow=trail-gather
  const long=phase(trail,.094,.31)
  const first=phase(t,0,.464-.236*long)
  const forward=phase(t,.47-.236*long,1-.238*long)
  const last=long?phase(t,1-.23*long,1):0
  const stride=(n,dist)=>sin(PI*n)*Math.min(101,Math.abs(dist)*322,29+Math.abs(dist)*113)
  const front=146+1000*(lead*forward-dx)
  const rear=-142+1000*(gather*first+follow*last-dx)
  const fLift=stride(forward,lead),rLift=stride(first,gather)+stride(last,follow)
  return {dx,lift:0,front,rear,fLift,rLift}
}

// A teammate changing file behind the striker advances the leading
// foot first. During the catch-up the planted foot stays at one world
// coordinate, not a fixed offset from the moving pelvis.
export function passingStep(t,distance){
  const count=Math.max(1,Math.ceil(Math.abs(distance)/.346))
  const progress=unit(t)*count
  const i=Math.min(count-1,Math.floor(progress))
  const stride=distance/count,r=progress-i
  const first=phase(r,0,.528),last=phase(r,.492,1)
  const front=distance>0?first:last,rear=distance>0?last:first
  const body=(front+rear)*.5
  const lift=Math.min(64,Math.abs(stride)*227)
  return {dx:(i+body)*stride,front:146+1000*stride*(front-body),rear:-142+1000*stride*(rear-body),
    fLift:lift*sin(PI*front),rLift:lift*sin(PI*rear),weight:sin(PI*r)}
}

// Only the main poses carry timing. Interpolate the in-betweens with a
// continuous slope, stopping at actual changes of direction. Easing each
// segment separately causes the blade to brake halfway through its swing.
function motion(keys,u){
  let i=1
  while(i<keys.length-1&&u>keys[i][0])i++
  const a=keys[i-1],b=keys[i],p=keys[i-2],q=keys[i+1]
  const span=b[0]-a[0],t=unit((u-a[0])/span),f=t*t*(3-2*t)
  const tangent=(x,y)=>x*y>0?2*x*y/(x+y):0
  const out=[]
  for(let j=1;j<=7;j++){
    const speed=(b[j]-a[j])/span
    const l=p?tangent((a[j]-p[j])/(a[0]-p[0]),speed):0
    const r=q?tangent(speed,(q[j]-b[j])/(q[0]-b[0])):0
    out.push(mix(a[j],b[j],f)+span*t*(1-t)*(l*(1-t)-r*t))
  }
  return out
}
const poised=ready.slice(0,7)
const begin=[0,...poised],finish=[1,...poised]
const cut=[307,27,.052,24,119,.306,84]
const thrust=[320,49,.016,168,71,.27,84]
const lower=[227,161,.23,119,52,.142,71]
// The last loaded frame also starts the contact path. Keep one source
// for the wrist location and weapon pitch on either side of this seam.
const chamber={
  sword:[.337,157,-144,-2.49,215,-22,-.101,87],
  heavy:[.37,158,-161,-2.52,171,-71,-.089,93],
  spear:[.368,-44,149,-.135,235,51,-.061,89]
}
const weaponForm=(b,action)=>['axe','warhammer'].includes(b.grip?.key||b.weapon?.key)?'heavy':action
const battleForms={
  sword:[begin,[.136,202,60,-1.34,154,101,.018,43],
    [.271,173,-122,-2.35,204,1,-.128,91],chamber.sword,
    [.411,214,-108,-1.82,178,1,.077,59],[.50,...cut],
    [.514,...cut],[.617,283,121,.52,16,134,.35,107],[.767,...lower],finish],
  heavy:[begin,[.128,181,48,-1.47,168,86,-.02,60],
    [.277,146,-147,-2.44,165,-54,-.171,114],chamber.heavy,
    [.432,223,-99,-1.67,224,5,.131,69],[.50,...cut],
    [.524,...cut],[.647,249,166,.612,156,155,.398,145],[.805,...lower],finish],
  spear:[begin,[.14,86,163,-.6,214,56,.014,58],
    [.289,-53,161,-.222,238,54,-.122,97],chamber.spear,
    [.435,119,104,-.076,206,56,.112,78],[.50,...thrust],
    [.511,...thrust],[.598,295,61,.049,218,62,.29,105],
    [.746,99,143,-.247,197,78,.083,72],finish],
  // A checked weapon springs back toward its owner. A miss follows
  // through without the short shared moment of stillness at contact.
  bounce:[[.514,...cut],[.599,209,-49,-.898,121,54,.035,99],
    [.674,162,-49,-1.167,148,66,-.071,87],[.818,182,91,-.77,131,73,.038,57],finish],
  pull:[[.511,...thrust],[.596,161,82,-.299,201,77,.059,115],
    [.681,77,118,-.365,216,66,-.029,73],[.815,135,136,-.49,184,54,.054,57],finish],
  cast:[begin,[.151,113,92,-1.229,199,43,-.048,58],
    [.249,92,21,-1.464,202,11,-.113,77],[.344,279,-8,-.203,144,44,.16,64],
    [.411,296,23,-.081,111,69,.204,78],[.548,271,57,-.01,131,66,.172,71],
    [.705,184,109,-.294,172,46,.062,56],finish],
  parry:[begin,[.204,147,100,-1.204,191,42,.043,61],
    [.396,199,46,-1.255,154,27,.155,86],[.5,224,39,-1.294,168,39,.123,77],
    [.537,217,39,-1.292,163,38,.116,81],[.605,142,24,-1.496,92,19,-.064,116],
    [.728,194,34,-1.185,142,29,.084,79],finish],
  guard:[begin,[.176,112,85,-1.48,176,19,-.04,54],
    [.376,223,25,-1.278,178,88,.19,92],[.49,249,33,-1.24,184,61,.136,78],
    [.535,247,34,-1.238,184,61,.127,81],[.61,209,53,-1.45,143,90,.018,114],
    [.729,222,57,-1.35,174,91,.109,87],finish],
  recoil:[begin,[.305,177,84,-1.15,155,58,.05,54],
    [.502,159,72,-1.19,171,59,.077,49],[.535,135,49,-1.255,151,44,.014,49],
    [.612,47,71,-1.539,95,14,-.264,78],[.699,89,152,-.726,102,49,-.114,138],
    [.797,132,169,-.511,81,108,.153,122],finish],
  evade:[begin,[.283,148,71,-1.221,145,52,.047,61],
    [.48,97,118,-1.374,129,42,-.196,106],[.571,101,171,-1.09,145,55,-.208,92],
    [.717,139,138,-.724,154,81,.022,73],finish],
  dodge:[begin,[.123,187,55,-1.181,132,58,.196,82],
    [.306,118,77,-1.19,188,19,-.096,54],[.548,114,124,-.958,188,39,-.143,102],
    [.778,199,122,-.624,117,97,.017,83],finish],
  stopped:[begin,[.145,191,52,-1.143,147,41,.13,74],
    [.42,114,79,-1.194,177,31,-.15,58],[.495,83,119,-1.35,148,58,-.114,71],
    [.582,178,119,-.926,108,87,.163,127],[.729,201,117,-.7,121,78,.078,88],finish],
  // A held stance must not read as either an attack or a parry.
  watch:[[0,127,131,-1.01,167,117,.053,47],[1,174,82,-1.14,193,54,.08,68]],
  rest:[[0,112,216,-.393,132,178,.012,24],[1,139,201,-.312,147,139,.039,31]],
  settle:[begin,[.17,173,101,-1.089,149,61,.109,49],
    [.387,183,71,-1.227,177,28,.063,68],[.618,188,79,-1.189,159,54,.046,51],finish],
  yield:[begin,[.247,125,82,-1.11,122,65,-.064,73],[.529,125,171,-.411,95,145,.146,99],
    [.748,141,214,.024,117,173,.255,151],[1,149,221,.146,119,181,.271,163]],
  fall:[begin,[.203,151,75,-1.26,142,35,-.158,54],[.39,101,116,-1.14,72,71,-.249,98],
    [.666,177,235,.234,152,191,.44,226],[.801,204,213,.37,191,194,.783,282],
    [1,203,201,.43,182,191,.832,291]]
}

function bodyMotion(b,role){
  if(role==='defender')return 'guard'
  if(role==='recipient'){
    if(b.family!=='battle')return b.family==='gift'||b.family==='trade'?'bow':'reach'
    if(b.dead&&(b.mode==='array'||b.mode==='trap'))return 'fall'
    if(b.aim||b.rejected||b.timeout||b.pending)return 'ready'
    if(b.defenders?.length)return !b.blocked&&b.impact>0?'recoil':'ready'
    if(b.blocked)return 'parry'
    if(b.hit)return 'recoil'
    return b.evaded?'evade':'ready'
  }
  if(b.family==='battle'){
    if(b.occupation==='ready')return 'watch'
    if(b.occupation==='waiting')return 'rest'
    if(b.mode==='death')return 'fall'
    if(b.mode==='surrender')return 'yield'
    if(b.mode==='trap'||b.mode==='array'||b.timeout||b.rejected||b.mode==='timeout')return 'ready'
    if(b.aim||b.pending||['aim','open','ambush'].includes(b.mode))return 'settle'
    if(b.mode==='guard')return 'guard'
    if(b.mode==='defend')return 'parry'
    if(b.mode==='move'||b.mode==='escape')return 'dodge'
    if(b.mode==='use')return 'drink'
    if(b.mode==='sacrifice')return 'rise'
    if(b.mode==='tame')return 'reach'
    if(['end','round','stolen'].includes(b.mode))return 'ready'
    const weapon=b.grip?.key||b.weapon?.key
    if(b.range==='far'||weapon==='bow'||b.mode==='siphon'||b.mode==='seize')return 'cast'
    if(weapon)return ['spear','ice_spear','halberd','sky_halberd'].includes(weapon)?'spear':'sword'
    return b.variant===1?'spear':'sword'
  }
  if(b.family==='harvest')return b.mode==='mine'?'hammer':b.mode==='retrieve'?'reach':'gather'
  if(b.family==='build'&&b.intent==='plant'||b.family==='gift'&&b.mode==='ground')return 'gather'
  if(b.family==='forge'&&b.mode==='ready')return 'pages'
  if(b.family==='use'&&b.mode==='auto'&&b.intent)return b.intent==='withdraw'?'circulate':'inspect'
  if(b.studyForm==='energy')return 'circulate'
  if(b.family==='smoke')return b.mode==='burst'?'recoil':'arrest'
  if(b.family==='build')return ['plot','access','manage','stele'].includes(b.mode)?'engrave':'hammer'
  if(b.family==='forge')return b.mode==='forge'?'hammer':b.mode==='refine'?'separate':['copy','talisman'].includes(b.mode)?'engrave':b.mode==='brew'?'brew':'gather'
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
    if(b.mode==='study')return b.studyForm==='sky'?'sky':b.studyForm==='material'?'inspect':b.studyForm==='book'?'pages':'open'
    if(b.mode==='equip')return 'circulate'
    if(b.mode==='forget')return 'pages'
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

// A glancing cut keeps its velocity through the contact frame. A guard
// unloaded by an attack stays braced, instead of flinching at empty air.
const missed=Object.fromEntries(['sword','heavy','spear'].map(k=>[k,
  battleForms[k].filter(row=>row[0]<=.5||row[0]>.55)]))
const brace=battleForms.guard.filter(row=>row[0]!==.61)
function battlePose(b,role,action,u){
  if(action==='sword'||action==='spear'){
    const k=weaponForm(b,action)
    if(!b.hit){
      // Keep a sliver of negative space between the tip and the other
      // fighter's weapon. An unconfirmed strike should never read as a bind.
      const p=motion(missed[k],u)
      const short=env(u,.364,.466,.595,.749)*(b.evaded?.53:1)
      p[0]-=short*(action==='spear'?87:72)
      p[1]+=short*32
      p[5]-=short*.105
      return p
    }
    if(b.blocked||b.defenders?.length){
      const check=action==='spear'?battleForms.pull:battleForms.bounce
      if(u>=check[0][0])return motion(check,u)
    }
    return motion(battleForms[k],u)
  }
  if(action==='dodge'&&(b.escape===false||b.escapable===false))return motion(battleForms.stopped,u)
  if(action==='fall'&&role==='recipient')return motion(battleForms.fall,unit((u-.5)/.5))
  if(action==='recoil'){
    const delay=b.defenders?.length?.041:0
    const t=unit((u-delay)/(1-delay))
    const strength=.63+.43*unit((b.impact??.21)/.36)
    return motion(battleForms.recoil,t).map((x,i)=>mix(poised[i],x,strength))
  }
  if(action==='guard'||action==='parry'){
    if(role==='actor')return motion(brace,u)
    const p=motion(battleForms[action],u)
    // A forepaw strikes lower than a sword. Bring the leading hand down
    // to meet it and brace the ward with the other hand at chest height.
    if(b.actorBeast&&b.range!=='far'){
      const k=env(u,.173,.395,.546,.768)
      p[0]-=k*34;p[1]+=k*133;p[3]-=k*74;p[4]+=k*29
    }
    return p
  }
  if(battleForms[action])return motion(battleForms[action],u)
  if(!forms[action])return poised
  const blend=env(u,0,.15,.84,1)
  return lerp(forms[action],u).slice(0,7).map((x,i)=>mix(poised[i],x,blend))
}
export function pose(beat,u,role='actor',clock=0,travel=0){
  const action=bodyMotion(beat,role)
  const combat=beat.family==='battle'
  const keys=forms[action]
  const seated=action==='lotus'
  // A failed attempt shifts the knees, then releases the hands. Neither
  // ankle crosses. A continuing occupation already has its own seated pose.
  const interrupted=seated&&!beat.occupation&&(beat.failed||beat.rejected||beat.pending)
  const clockPose=!seated?u:interrupted?
    (beat.rejected||beat.mode==='stop'?.091:.191)*env(u,.048,.398,.472,.864):
    beat.mode==='stop'?.64+.36*u:.67*u
  const joints=combat?battlePose(beat,role,action,u):keys?lerp(keys,clockPose):action==='arrest'?arrest:ready
  let [ax,ay,angle,bx,by,lean,crouch,front=146,rear=-142]=joints
  // Keep an idle blade below an incoming shot. A raised weapon on that
  // same line would make an unobstructed flight look like a second parry.
  if(combat&&role==='recipient'&&beat.replyWeapon&&!beat.blocked&&!beat.defenders?.length&&
     !beat.pending&&!beat.aim&&!beat.rejected&&!beat.timeout&&
     (beat.range==='far'||beat.grip?.key==='bow'||beat.weapon?.key==='bow'||beat.mode==='siphon'||beat.mode==='seize')){
    const watch=env(u,.063,.311,.508,beat.hit?.794:.762)
    ax=mix(ax,78,watch);ay=mix(ay,254,watch)
    bx=mix(bx,93,watch);by=mix(by,158,watch)
    angle=mix(angle,-.385,watch)
  }
  const walking=action==='step',sitting=action==='lotus'
  const stance=phase(u,.06,.21)*(1-phase(u,.78,.96))
  const footwork=walking?(u*2.4-.29)*2*PI:0
  const step=walking?sin(footwork)*stance:0
  let fLift=walking?Math.max(0,cos(footwork))*stance*124:0
  let rLift=walking?Math.max(0,-cos(footwork))*stance*124:0
  const dash=action==='temper'
  if(dash)fLift+=env(u,.23,.34,.39,.49)*96
  if(dash)rLift+=env(u,.34,.41,.51,.64)*62
  if(combat){
    const feet=beat.passing||battleStep(beat,u,role,travel)
    if(beat.passing){
      // Stay low while the ally's blade crosses the line of sight.
      crouch+=feet.weight*18+beat.cover*98
      lean-=beat.cover*.116
      ay+=beat.cover*14
      bx+=beat.cover*38
    }
    if(feet.front!=null)({front,rear,fLift,rLift}=feet)
  }
  if(walking){
    front=mix(front,172*step,stance);rear=mix(rear,-172*step,stance)
    crouch+=22*Math.abs(step);ax-=137*step;bx+=143*step
  }
  const cross=sitting?env(clockPose,.21,.53,.77,1):0
  if(interrupted){front=idle[7];rear=idle[8]}
  if(sitting){front-=184*cross;rear+=184*cross;fLift+=93*cross;rLift+=79*cross}
  const swing=action==='sword'||action==='spear'
  const load=swing?env(u,.068,.259,.326,.451):action==='cast'?env(u,.043,.218,combat?.239:.313,combat?.37:.457):0
  const pain=action==='recoil'?env(u,combat?.516:.495,.558,.663,.801):
    action==='fall'?phase(u,combat&&role==='recipient'?.501:.254,combat&&role==='recipient'?.68:.542):0
  const sway=sin(clock*3.8)*3.5
  // Constrain pelvis height instead of letting the IK clamp an ankle
  // above the ground when the forward foot is planted at full extension.
  const hip=[(front+rear)*(combat?.13:.29)+lean*51-(combat?29:43)*load,-533+crouch+sway-4]
  if(combat){
    const left=front-36,right=rear+36
    // Centre the weight as the legs open. A vertical correction alone
    // produces a sudden dip on the longest steps.
    hip[0]=mix(hip[0],(left+right)*.5,phase(left-right,310,610))
    const vertical=(r,x)=>sqrt(Math.max(0,r*r-(x-hip[0])**2))
    hip[1]=Math.max(hip[1],-47-fLift-vertical(501,left),-38-rLift-vertical(503,right))
  }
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
  const trail=swing?.67*env(u,.315,.492,.564,.84)-.16*env(u,.674,.813,.854,.977):
    !combat?0:role==='recipient'?-.24*pain:
    Math.max(-.48,Math.min(.48,travel*1.4))*env(u,.148,.377,.506,.784)
  const wind=(walking?.8*stance:0)+(dash?env(u,.303,.468,.56,.87):trail)-.17*load-.32*pain+.27*lean+.067*sin(clock*3.14)
  const gaze=action==='sky'?-.36*env(u,.145,.355,.535,.781)+.126*env(u,.701,.804,.897,1):
    action==='inspect'?.145*stance-.151*env(u,.305,.475,.569,.722):
    action==='circulate'?.18*env(u,.504,.666,.796,.932):
    action==='separate'?.198*stance-.257*env(u,.226,.438,.544,.719):0
  const head=-.64*lean+.143*load-.18*pain+gaze+(action==='drink'?-.23*stance:action==='gather'||action==='pages'?+.1*stance:action==='rise'?-.17*stance:action==='brew'?.17*stance+.109*env(u,.804,.891,.936,1):0)
  const pour=action==='brew'?env(u,.102,.23,.95,1):0
  const loaded=swing&&combat&&beat.hit?chamber[weaponForm(beat,action)]:null
  return {action,lean,angle,hip,shoulders,neck,near,far,lf,tr,fLift,rLift,cross,wind,head,sway,clock,stance,step,combat,loaded,load,pain,pour}
}
