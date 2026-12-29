import {$,S,h,limit,asset,artReady,emit,hash,where,stamp,local,here,zone,look,equipped} from './core.js'
import {warmItem} from './itemArt.js'
import {oldSites} from './battleReport.js'
import {CutQueue,compose,castName,roundOf} from './theatreEvents.js'
import {pose,env,phase,unit,mix} from './theatrePoses.js'
import {dancerPosition,drawDancer,fitSuit,prepareHands,actorScale,dressRoom,costumeArt} from './theatreDancer.js'
import {wildSprite,drawWild,beastVoice,warmWild,leadingPaw} from './theatreWild.js'
import {wornPet,companion,petVoice} from './theatrePets.js'
import {paintGround,paintAction,workContact} from './theatreRites.js'
import {battleGround,battleStrike,offensive} from './theatreFight.js'
import {vec,lightOf,vignette,warmBrushes,warmSpells,shadow,haze} from './theatreLight.js'

const {sin,PI,abs,min,max}=Math
const pct=n=>Number.isFinite(n)?Math.round(n*1000)/10+'%':''
const rows=x=>Array.isArray(x)?x:[]
const isBeast=d=>d?.type==='beast'||d?.kind==='beast'||d?.beast===true||d?.side==='beast'
const memo=new Map()
export function rememberCast(d){
  if(!d)return
  for(const p of [...rows(d.here?.people),...rows(d.here?.pools),...rows(d.combat?.members)]){
    if(!p?.id||typeof p.id!=='string')continue
    // Retain just the identity and appearance across a room crossing or final round.
    const e={id:p.id,name:castName(p),type:p.type,kind:p.kind,beast:isBeast(p),gender:p.gender}
    if(!e.name&&!e.kind&&!e.type&&!e.beast)continue
    memo.delete(e.id);memo.set(e.id,e)
    if(memo.size>360)memo.delete(memo.keys().next().value)
  }
}
function context(){
  const known=new Map()
  const add=p=>{
    if(!p||typeof p!=='object')return
    if(p.id)known.set(p.id,p)
    if(p.key)known.set(p.key,p)
  }
  for(const a of [S.world.actors,S.world.places,here().people,here().pools,here().places,here().ground,S.d.bag,S.d.manuals,S.d.combat?.members])for(const p of rows(a))add(p)
  add(S.me)
  return {self:S.me.id,drill:!!(S.demo||S.d.combat?.drill||S.d.demo||S.playing?.demo||S.world.version==='演练'),
    get:key=>known.get(key)||S.detail.get(key)||memo.get(key)||(S.names.has(key)?{id:key,name:S.names.get(key)}:undefined),
    zone:id=>id&&(zone(id)?.name||oldSites.get(id))}
}
function briefName(shot,id,role){
  if(!id)return ''
  const e=shot.known.get(id),name=castName(e)||S.names.get(id)
  if(typeof name==='string'&&name)return limit(name,9)
  if(id===S.me.id)return limit(S.me.name||'自己',9)
  return isBeast(e)?'妖兽':role==='recipient'&&shot.family!=='battle'?'':'修士'
}
function tag(shot,b){
  const player=briefName(shot,b.actor,'actor')
  const target=briefName(shot,b.target,'recipient')
  const title=b.rejected?'未能'+b.label:b.label
  const sender=b.family==='letter'&&b.sender&&b.channel==='dm'?'发信':title
  const name=b.mode==='end'&&b.family==='battle'||shot.focus&&!shot.isBattle&&b.actor===S.me.id?'':player
  const fires={low:'文火',mid:'中火',high:'武火'}
  const fire=Object.hasOwn(fires,b.fire)?fires[b.fire]:''
  const subject=b.key==='combat_end'?'':b.manual?.[0]||b.subject||castName(b.item)||''
  const route=b.family==='move'&&subject?subject:target
  const leading=[shot.replay?'回映':'',shot.drill?'演练':'',b.round!=null?'第 '+b.round+' 回':'',
    b.range==='far'?'远距':b.range==='near'?'近身':'',b.pursuit?'追击':'',fire,
    b.aim||b.pending?'待结算':'',b.perfect?'完美':'',b.exposed?'破绽':''].filter(Boolean)
  const tokens=[name,sender,b.family==='battle'&&b.mode!=='end'&&target&&b.actor!==b.target?'› '+target:
    b.family==='move'?route:subject||target].filter(Boolean)
  return {leading,tokens}
}
function reveal(shot,b){
  const list=[]
  if(b.rejected)list.push('未执行')
  else if(b.mode==='death')list.push('肉身陨落')
  else if(b.mode==='end')list.push(...(b.ward!=null?['护体 '+pct(b.ward)]:[]),...b.details,...b.prizes.map(castName).filter(Boolean))
  else if(b.family==='battle'){
    if(b.timeout)list.push('超时')
    if(b.escape!=null)list.push(b.escape?'突围成功':'突围受阻')
    if(b.hit){
      if(b.blocked===true)list.push('格挡')
      if(b.blocked===false)list.push('破防')
      if(b.impact!=null)list.push('冲击 '+pct(b.impact))
    }
    if(!b.aim&&!b.hit&&b.won!=null)list.push(b.won?'取胜':'失利')
    if(b.routed)list.push('震退至 '+where(b.routed))
    if(b.broken)list.push('耗尽')
    if(b.charges!=null)list.push('余 '+b.charges+' 次')
    if(b.injury!=null)list.push('负伤 '+b.injury)
    for(const d of b.defenders||[])list.push(briefName(shot,d.id)+'代挡 '+pct(d.amount))
    if(b.ward!=null)list.push('护体 '+pct(b.ward))
    if(b.targetWard!=null&&b.hit)list.push('对方护体 '+pct(b.targetWard))
    if(b.dice?.length)list.push('成功 '+(b.successes??b.dice.filter(Boolean).length)+'/'+b.dice.length+' 槽')
    if(b.manual?.length)list.push(...b.manual.slice(0,2))
    if(!b.dice?.length&&!b.aim)list.push(...b.details)
  }else{
    if(b.failed&&!['smoke','harvest'].includes(b.family))list.push('未成')
    if(b.quantity!=null)list.push('数量 '+b.quantity)
    list.push(...b.details)
  }
  if(!list.length&&shot.replay&&shot.hint&&(shot.beats.length===1||b.mode==='end'))list.push(limit(shot.hint,54))
  return list
}
function cues(b){
  if(b.rejected)return [[.12,'miss',.52]]
  if(b.family==='battle'){
    const impact=b.blocked||b.defenders?.length?'shield':'hit'
    if(b.mode==='open'||b.mode==='ambush'||b.aim)return [[.08,'drum',.66]]
    if(b.mode==='end')return b.won?[[.12,'chime',.72]]:b.failed?[[.21,'drum',.49]]:[]
    if(b.mode==='use')return [[.49,'heal']]
    if(b.mode==='death')return [[.44,'break'],[.66,'wind',.55]]
    if(b.mode==='escape'||b.mode==='move')return [[.26,'step'],[.4,b.escape===false?'shield':'wind']]
    if(b.mode==='guard'||b.mode==='defend')return [[.24,'shield',.73]]
    if(b.mode==='sacrifice')return [[.36,'spirit']]
    if(b.mode==='tame')return [[.35,'cast',.52]]
    if(!offensive(b))return []
    const out=b.actorBeast?[[.319,'claw']]:b.range==='far'?[[.11,'cast'],[.35,'wind',.59]]:
      ['trap','array','siphon','seize'].includes(b.mode)?[[.196,'cast']]:[[.157,'step',.56],[.351,'sword']]
    if(b.hit)out.push([.51,impact])
    return out
  }
  const sound={
    move:b.mode==='portal'?[[.18,'cast'],[.42,'wind']]:[[.16,'step',.61],[.36,'step',.78],[.55,'step',.74],[.77,'step',.64]],
    harvest:b.mode==='mine'?[[.48,'metal'],[.76,'metal',.77]]:[[.41,'leaves'],[.74,'chime',.55]],
    sect:[[.36,'paper']],trade:[[.43,'coin']],market:[[.21,'paper'],[.59,'coin',.74]],letter:[[.31,'paper',.57]],
    sight:[[.34,'cast',.56]],gift:[[.21,'wind',.63],[.63,b.mode==='heal'?'heal':'chime',.65]],
    build:b.mode==='demolish'?[[.49,'break']]:[[.48,'wood'],[.76,'wood',.83]],
    smoke:[[.13,'flame'],[.48,'break']],soul:[[.22,'wind'],[.51,'spirit']],
    break:b.mode==='bottleneck'?[[.39,'drum']]:[[.18,'cast'],[.54,'spirit']],
    rift:[[.16,'wind'],[.56,'spirit']],world:[[.224,'paper',.36]]
  }
  const act={
    hammer:[[.15,'flame',.6],[.478,'metal'],[.756,'metal',.9]],pages:[[.31,'paper'],[.61,'paper',.56]],
    drink:[[.443,'water'],[.66,'heal',.66]],engrave:[[.27,'paper'],[.68,'chime',.68]],
    lotus:[[.33,'heal',.61]],temper:[[.226,'wind'],[.487,'wind',.79]],open:[[.24,'cast'],[.57,'chime',.66]]}
  const parts=sound[b.family]||(b.mode==='breed'?[[.29,'water'],[.54,'leaves']]:b.mode==='brew'?[[.19,'flame'],[.431,'cast',.49],[.74,'chime']]:
    act[pose(b,.5).action]||[[.34,'cast',.66]])
  if(b.failed&&b.family!=='smoke')return [...parts.filter(([u,k])=>u<.45&&k!=='chime'),[.52,'miss',.62]]
  return parts
}
const FOCAL=new Set(['trade','gift','battle'])
function combatRole(b,id){
  return b.actor===id?'actor':b.target===id?'recipient':b.defenders?.some(x=>x.id===id)?'defender':''
}
function ownSide(shot,b,self){
  if(b.actor===self)return 1
  if(b.target===self||b.defenders?.some(g=>g.id===self))return -1
  const team=shot.known.get(self)?.side,leader=shot.known.get(b.actor)?.side
  if(team&&leader)return team===leader?1:-1
  const same=shot.beats.find(v=>v.actor===b.actor&&v.target===self||v.actor===self&&v.target===b.actor)
  return same||b.actorBeast?-1:1
}
function movable(b){
  return b.family==='battle'||b.family==='gift'||b.family==='trade'||b.family==='train'&&b.mode==='impart'||
    b.family==='soul'&&b.mode==='impart'||b.family==='sight'&&b.mode==='probe'||b.family==='world'&&b.mode==='guard'
}
function caption(n,shot,b,at,total){
  const {leading,tokens}=tag(shot,b)
  const top=[...leading]
  if(shot.replay&&shot.at&&stamp(shot.at)!=='—')top.push(stamp(shot.at))
  if(total>1)top.push((at+1)+' / '+total)
  const title=h('div','t-title',tokens.join('  ')||limit(shot.hint,38))
  const stampBar=h('div','t-chapter',top.join('　'))
  const result=h('div','t-result')
  for(const label of reveal(shot,b))result.append(h('span','',limit(label,48)))
  const bar=h('i','t-progress')
  n.replaceChildren(...(top.length?[stampBar]:[]),title,...(result.textContent?[result]:[]),bar)
  n.classList.add('visible','stage-title')
  n.classList.toggle('t-battle',b.family==='battle')
  n.dataset.tone=b.failed?'red':b.mode==='guard'||b.mode==='defend'?'gold':b.actorBeast?'rose':'jade'
  return {result,bar}
}
function viewport(w,h){
  let left=0,right=w,floor=h
  const desk=$('playDesk')
  if(desk&&!desk.hidden){
    const a=desk.getBoundingClientRect()
    if(a.width>.68*w&&a.top>h*.31)floor=Math.min(floor,a.top)
    else if(a.left>w*.33&&a.height>h*.36)right=Math.min(right,a.left)
  }
  for(const id of ['shelf','mail']){
    const el=$(id)
    if(!el||el.hidden)continue
    const r=el.getBoundingClientRect()
    if(r.width<.72*w&&r.height>h*.49){
      if(r.x<w*.21)left=max(left,r.right)
      if(r.x>w*.25)right=min(right,r.left)
    }else if(r.top>h*.32)floor=min(floor,r.top)
  }
  if(right-left<w*.246){left=0;right=w}
  const span=right-left
  const compact=span<690||floor/span>1.25
  const x=left+span*(compact?.5:.528)
  const y=floor*(compact&&h>535?.688:.767)
  const size=min(floor*(compact?.38:.402),span*(compact?.442:.39))
  return {left,right,span,compact,x,y,size,floor}
}
// Fit the text around the actual HUD. A drawer or long name can leave a
// very different visible stage at the same window width.
function anchorCaption(node,v,h){
  node.classList.toggle('t-small',v.compact)
  node.style.setProperty('--theatre-w',Math.round(min(v.span*.974,616))+'px')
  const width=node.offsetWidth,height=node.offsetHeight
  const base=h<=535?10:v.compact?min(122,h*.162):min(182,h*.158)
  const avoid=[]
  for(const id of ['vitals','place','mode-dock','watch-action','clash-ticket','utility','lens']){
    const el=$(id)
    if(!el||el.hidden)continue
    const rect=el.getBoundingClientRect()
    if(rect.width&&rect.height&&rect.left<v.right&&rect.right>v.left&&getComputedStyle(el).visibility==='visible')
      avoid.push(rect)
  }
  const candidates=[base,9,...avoid.map(r=>r.bottom+6)]
  const centreBattle=node.classList.contains('t-battle')&&v.compact&&h>600&&v.floor===h
  let best=Infinity,tx=v.x,ty=base
  for(const y of candidates){
    const blockers=avoid.filter(r=>r.bottom+5>y&&r.top-5<y+height)
    const centers=[v.x,...blockers.flatMap(r=>[r.left-6-width/2,r.right+6+width/2])]
    for(let x of centers){
      x=min(v.right-3-width/2,max(v.left+3+width/2,x))
      const occluded=blockers.some(r=>r.left-4<x+width/2&&r.right+4>x-width/2)
      const down=max(0,y+height-(v.y-v.size*1.066-5))
      const cost=abs(x-v.x)*(centreBattle?6:.65)+abs(y-base)+down*4+(occluded?1e4:0)+(y+height>v.floor?1e5:0)
      if(cost<best){best=cost;tx=x;ty=y}
    }
  }
  node.style.setProperty('--theatre-x',Math.round(tx)+'px')
  node.style.top=Math.round(ty)+'px'
}
function kine(plan,id,x,y,sign,role,frame,h,clock,hidden,contact){
  const {beat:b,u,shot}=frame
  const p=shot.known.get(id)||{}
  const art=plan.art.get(id)
  const beast=role==='actor'&&b.actorBeast||isBeast(p)
  const scale=beast?1.03:role==='defender'?.905:role==='recipient'&&b.defenders?.length?.86:.988
  let size=h*scale*(beast?1:actorScale(art))
  const mark=frame.marks.get(id)
  if(mark&&!frame.calm){
    const k=(frame.first?phase(u,0,.185):1)*(frame.last?1-phase(u,.812,1):1)
    x=mix(mark.x,x,k);y=mix(mark.y,y,k);size=mix(mark.h*(beast?1.14:1),size,k)
  }
  const wildcard=beast&&wildSprite(castName(p))
  if(!hidden&&id&&!beast&&art){
    const a=dancerPosition(art,x,y,size,sign,b,u,role,clock,contact)
    if(a)return {...a,id,art,role}
  }
  const at=(dx,dy)=>({x:x+h*sign*dx,y:y+h*dy})
  const chest=at(.025,-.54),hand=at(.185,-.514),tip=at(.29,-.558)
  const face=wildcard?at((50-wildcard.ex)/100*scale,(wildcard.ey-wildcard.ground)/100*scale):at(.23,-.704)
  return {x,y,h:size,id,role,sign,chest,face,hand,tip,art,wild:wildcard,hidden:hidden||!id,beast}
}
// The hunter and the prey keep their stage sides through turn reversal.
function stance(f,v,t){
  const {beat:b,u}=f
  const {sign,h,duo,first,compact}=v
  const battle=b.family==='battle',action=offensive(b)
  const lightStep=b.family==='move'&&!b.rejected
  const rise=b.family==='soul'||b.family==='break'||b.family==='rift'
  const flight=rise?env(u,.24,.52,.75,.99):0
  const leap=battle&&action&&b.range!=='far'&&!['siphon','seize','trap','array'].includes(b.mode)
  const stab=leap?env(u,.278,.493,.563,.917):0
  const hit=!!b.hit&&!!b.target&&!b.blocked&&!b.defenders?.length
  const recoil=hit?env(u,.496,.617,.688,.976):0
  const run=battle&&(b.mode==='escape'||b.mode==='move')
  const disp=lightStep?(phase(u,.02,.982)-.5)*.87:run?-.57*env(u,.23,.54,.67,.98):0
  const edge=min(v.x-v.left,v.right-v.x)
  const safeSpan=2*max(v.span*.212,edge-h*(battle&&b.range==='far'?.556:.493))
  const reach=min(safeSpan,v.span*(compact?b.range==='far'?.559:.46:.59),h*(battle?b.range==='far'?1.72:1.53:1.22))
  const between=duo&&v.from&&v.to?abs(v.from.x-v.to.x):0
  const sep=between?min(reach,max(between,h*(battle?b.range==='far'?1.27:.94:.78))):reach
  const front=duo?sep*.5:h*(b.family==='build'?.298:FOCAL.has(b.family)?.118:b.family==='train'||rise?.04:.223)
  const pin=v.from&&v.to?(v.from.x+v.to.x)*.5:v.from?v.from.x+sign*front:v.to?v.to.x-sign*front:null
  const gap=duo?front+h*.31:h*.35
  const center=pin==null?v.x:max(v.left+gap,min(v.right-gap,pin))
  const homeX=center-sign*front
  const destX=center+sign*(duo?sep*.5:h*.391)
  const guardSpan=b.defenders?.length?.598:b.blocked?.185:0
  const steel=(b.actorBeast?.639:.789)+guardSpan
  const rush=stab*max(.03,sep/h-steel)*h
  const coil=leap?env(u,.03,.216,.278,.43):0
  const startX=homeX+sign*(rush+(disp-.044*coil)*h)
  const footY=v.y-h*(flight*.177+sin(PI*unit((u-.279)/.218))*(leap?(b.actorBeast?.173:.098):run?.21:0))
  const travel=lightStep?-env(u,.01,.14,.84,.976)*abs(sin(PI*u*4.8))*h*.025:0
  let x=startX,y=footY+travel
  let tx=destX+sign*h*.14*recoil,ty=v.y-(b.defenders?.length?.053:0)*h-recoil*h*.057
  if(!duo&&action)x=(v.from?v.from.x:v.x-sign*h*.241)+sign*h*.29*stab
  if(first){
    if(b.actor===S.me.id){x=v.x+h*.19;y=v.floor*.743+.36*h;tx=v.x-h*.131;ty=v.y-.088*h}
    else if(b.target===S.me.id){
      x=v.x-sign*(.19-stab*.15)*h;y=v.y-.018*h
      tx=v.x+.14*h;ty=v.y+.416*h
    }
  }
  return {x,y,tx,ty,stab,recoil,home:{x:homeX,y:v.y},adverse:{x:destX,y:v.y}}
}
function partners(plan,f,v,t,q){
  const {beat:b,u}=f,{sign,h,first,duo}=v
  const target=duo?kine(plan,b.target,q.tx,q.ty,-sign,'recipient',f,h,t,first&&b.target===S.me.id):null
  const guards=(b.defenders||[]).slice(0,4).map(({id},i)=>{
    const shift=env(u,0,.36,.683,.95)
    const o=vec(q.adverse,-h*sign*(.41+.073*i)*shift+h*sign*.36*(1-shift),h*(.042+.064*i)-h*.111*sin(shift*PI))
    return kine(plan,id,o.x,o.y,-sign,'defender',f,h,t,first&&id===S.me.id)
  })
  const front=guards[0]||target
  const contact=front?vec(front.chest,-sign*h*(guards.length||b.blocked?.19:.025),.055*h):null
  return {target,guards,contact}
}
function sampleActor(plan,f,v,t,u,position){
  const now={...f,u},b=f.beat
  const q=position||stance(now,v,t)
  const contact=position?f.contact:u>.391&&u<.608?partners(plan,now,v,t,q).contact:null
  const a=kine(plan,b.actor,q.x,q.y,v.sign,'actor',now,v.h,t,v.first&&b.actor===S.me.id,contact)
  if(!a.wild?.reach||!contact||b.range==='far'||!offensive(b))return a
  const toe=leadingPaw(a.wild,a.h,a.sign,t,env(u,.25,.476,.544,.734),env(u,.055,.18,.28,.372),f.calm?0:1)
  if(!toe)return a
  // Drive off the hind legs. Resolve the final distance to the actual
  // guard's shield, including the rotation of the outstretched foreleg.
  const push=env(u,.326,.503,.554,.762)
  const dx=max(-a.h*.192,min(a.h*.192,contact.x-a.x-toe.x-a.sign*a.h*.018))*push
  const dy=max(-a.h*.255,min(0,contact.y-a.y-toe.y+a.h*.021))*push
  for(const pt of [a,a.hand,a.tip,a.chest,a.face]){pt.x+=dx;pt.y+=dy}
  a.paw=vec(a,toe.x,toe.y)
  return a
}
function fighter(c,a,f){
  if(!a||a.hidden)return
  const {beat:b,u}=f
  const charge=a.role==='actor'&&b.family==='battle'&&offensive(b)
  const swing=charge?env(u,.25,.476,.544,.734):0
  const load=charge?env(u,.055,.18,.28,.372):0
  const shock=a.role==='recipient'&&b.hit?env(u,.501,.602,.667,.949)*(b.blocked?.38:1):0
  const death=a.role==='actor'&&b.mode==='death'||a.role==='recipient'&&['array','trap'].includes(b.mode)&&b.dead
  const fade=death?phase(u,.564,.97):0
  c.save()
  const opacity=!f.inWorld||f.calm||f.marks.has(a.id)?1:(f.first?phase(f.raw,0,.069):1)*(f.last?1-phase(f.raw,.92,1):1)
  c.globalAlpha*=opacity*(1-fade*.82)
  if(a.wild)drawWild(c,a.wild,a.x,a.y,a.h,a.sign,f.clock,{lunge:swing,recoil:shock,coil:load,impact:swing+shock,defeat:fade,breath:f.calm?0:1})
  else if(a.p)drawDancer(c,a)
  else if(a.art){
    const im=asset(a.art)
    if(im){
      const size=a.h*(a.beast?.83:1)
      c.save();c.translate(a.x,a.y)
      c.scale(a.beast?-a.sign:a.sign,1);c.rotate(-a.sign*.093*shock)
      c.drawImage(im,-size*im.naturalWidth/im.naturalHeight/2,-size,size*im.naturalWidth/im.naturalHeight,size)
      c.restore()
    }
  }
  c.restore()
}
export class Theatre{
  constructor(){
    this.queue=new CutQueue()
    this.title=$('interlude')
    this.stage=$('scene')
    this.score=null;this.frame=null;this.bar=null
    this.cueHead=0;this.snapshotId=''
    this.view=null;this.lastMeasure=0
  }
  close(reset=false){
    if(reset){this.queue.reset();memo.clear();this.snapshotId=''}
    else this.queue.cancel()
    this.clear()
  }
  endTake(){
    if(!this.take)return
    const {replay}=this.take
    this.take=null
    emit('stageEnd',{replay})
  }
  clear(complete=false){
    // Let a reader finish the last line without holding a pose or the queue.
    const keep=complete&&this.score?.family==='battle'&&this.score.mode==='end'&&!this.take?.replay
    this.endTake()
    // Leave the caption's last coordinates intact while it fades out.
    this.heldUntil=keep?performance.now()+10400:0
    this.title.classList.toggle('t-held',keep)
    if(!keep)this.title.classList.remove('visible')
    this.stage.classList.remove('theatre-on')
    for(const name of ['theatre','beat','exchange','progress'])delete this.stage.dataset[name]
    this.bar=null;this.score=null;this.frame=null
  }
  get replay(){return !!this.queue.current?.replay}
  get running(){return !!this.queue.current}
  get arrivalBattle(){
    const shot=this.queue.current
    return shot?.isBattle&&(shot.verb==='move'||shot.zone===S.zone||!shot.zone)
  }
  submit(ev,replay,artFor){
    if(!ev)return false
    const shot=compose(ev,context())
    // Keep the full ledger and opt-in film intact. On the live canvas, a
    // journey can still contain an ambush, a trap or a round settlement.
    if(!replay)shot.beats=shot.beats.filter(b=>b.family!=='letter'&&b.family!=='move')
    if(!this.queue.push(shot,performance.now(),replay))return false
    emit('foleyWarm',rehearse(shot,replay,artFor))
    return true
  }
  snapshot(previous,play){
    rememberCast(previous);rememberCast(S.d)
    const report=roundOf(S.d)
    const signature=rows(report.actions).length?JSON.stringify([S.d.combat?.id,report.round,report.actions]):''
    const old=this.snapshotId
    this.snapshotId=signature
    if(!previous?.me?.id||!signature||signature===old)return
    const before=roundOf(previous)
    if(before.round===report.round&&JSON.stringify(before.actions)===JSON.stringify(report.actions))return
    play({kind:'combat_round',id:'stage-report-'+hash(signature),actor_id:S.me.id,zone_id:S.zone,
      source:'snapshot',result:{round_report:report,combat:S.d.combat||previous.combat,combat_id:S.d.combat?.id||previous.combat?.id}})
  }
  update(now,w,hgt,quiet=false,project){
    const current=this.queue.step(now)
    if(!current){
      if(this.score)this.clear(true)
      if(this.heldUntil&&now>=this.heldUntil){this.heldUntil=0;this.title.classList.remove('visible','t-held')}
      return
    }
    const {shot,beat:b,index}=current,plan=b.plan
    if(!plan)return
    if(this.take?.run!==current.run){
      this.endTake()
      this.take={run:current.run,replay:!!shot.replay}
      const durationMs=shot.beats.reduce((sum,beat)=>sum+this.queue.length(beat),0)
      emit('stageStart',{replay:!!shot.replay,beats:shot.beats.length,durationMs})
    }
    const changed=this.score!==b
    if(changed){
      this.heldUntil=0;this.title.classList.remove('t-held')
      this.score=b;this.cueHead=0
      this.bar=caption(this.title,shot,b,index,shot.beats.length)
      this.stage.classList.add('theatre-on')
      this.stage.dataset.theatre=b.family;this.stage.dataset.beat=b.mode
      this.stage.dataset.exchange=String(index)
    }
    const refresh=changed||!this.view||this.w!==w||this.h!==hgt||now-this.lastMeasure>380
    if(refresh){
      this.w=w;this.h=hgt;this.lastMeasure=now
      this.view=viewport(w,hgt)
      anchorCaption(this.title,this.view,hgt)
    }
    const f=sampleFrame(current,this.view,w,hgt,quiet,S.me.id,S.first&&local(),project)
    const {raw}=f
    this.frame=f
    while(this.cueHead<b.sounds.length&&b.sounds[this.cueHead][0]<=raw){
      const [,cue,gain=1]=b.sounds[this.cueHead++]
      const pet=petVoice(f.pet)
      if(cue==='familiar'&&!pet)continue
      emit('foley',soundAt(f,cue,gain,pet))
    }
    const part=String(Math.floor(raw*20))
    if(this.stage.dataset.progress!==part)this.stage.dataset.progress=part
    const resultVisible=quiet||b.rejected||b.family==='battle'||raw>.49
    this.bar.result.classList.toggle('is-shown',resultVisible)
    this.bar.bar.style.transform='scaleX('+((index+raw)/shot.beats.length)+')'
    return f
  }
  claims(id){return !!this.frame?.hidden.has(id)}
  draw(c,pos){
    const f=this.frame
    if(!f)return
    paintFrame(c,f,pos)
  }
}

function rehearse(shot,replay,artFor,wait=null,fixedCast=false){
  // Warm clips on arrival, not at the frame of contact.
  const cueList=new Set()
  const pet=!replay&&shot.focus&&wornPet(equipped())
  const petKey=pet?.id?petVoice(pet):''
  let greeted=false
  const art=new Map(),active=new Set()
  const register=id=>{
    if(!id||active.has(id)||id==='stop')return
    const entity=shot.known.get(id)||{id}
    let key=artFor(isBeast(entity)?{...entity,type:'beast'}:entity)
    if(!fixedCast&&id===S.me.id&&key!=='veil')key=look()
    if(!key)return
    art.set(id,key);active.add(id)
    if(isBeast(entity)){
      if(wait)wait.push(warmWild(castName(entity)))
      else wildSprite(castName(entity))
    }
    const ready=Promise.all(costumeArt(key).map(artReady)).then(([img])=>{if(img&&!isBeast(entity))fitSuit(key)})
    if(wait)wait.push(ready)
  }
  for(const beat of shot.beats){
    if(beat.family==='letter'&&beat.actor!==S.me.id&&beat.target===S.me.id){
      beat.letterFrom=beat.actor;beat.actor=S.me.id;beat.target=''
    }
    if(movable(beat)&&beat.target&&beat.actor!==beat.target&&beat.target!=='stop'){
      const entry=shot.known.get(beat.target)
      if(!/^(pl_|it_|org_|ct_|trd_)/.test(beat.target)&&
        (beat.family==='battle'||isBeast(entry)||entry?.kind==='player'||entry?.kind==='npc'||
         /^p_|^npc_|^demo/.test(beat.target)||S.names.has(beat.target)))register(beat.target)
    }
    if(beat.actor)register(beat.actor)
    for(const d of beat.defenders||[])register(d.id)
    beat.variant=hash(String(shot.id||shot.at)+beat.actor+(beat.round||0)+beat.mode)%2
    prepareHands(beat)
    const beast=[shot.known.get(beat.actor),shot.known.get(beat.target)].find(isBeast)
    beat.beastVoice=beast||beat.actorBeast?beastVoice(castName(beast)):''
    beat.sounds=cues(beat)
    if(petKey&&!greeted&&!beat.rejected){
      const arrival=beat.family==='move'&&beat.actor===S.me.id&&!beat.failed
      const startled=beat.mode==='ambush'||beat.actorBeast&&beat.target===S.me.id
      const cheer=beat.family==='break'&&beat.mode==='through'&&!beat.failed&&!beat.pending
      if(arrival||startled||cheer){
        beat.sounds.push([arrival?.31:startled?.42:.68,'familiar',.52])
        greeted=true
      }
    }
    beat.sounds.sort((a,b)=>a[0]-b[0])
    for(const [,cue] of beat.sounds)cueList.add(cue)
    warmBrushes(beat,wait)
  }
  // Attach computed appearances to the beat, which also survives when the
  // queue upgrades a bare announcement to the corresponding full report.
  for(const b of shot.beats)b.plan={art,active}
  return {cues:[...cueList],pet:petKey,beast:shot.beats.find(b=>b.beastVoice)?.beastVoice||'',
    tags:shot.beats.map(({family,mode,element})=>({family,mode,element}))}
}

function sampleFrame(current,view,w,hgt,quiet,self,firstPerson,project){
  const {shot,beat:b,index}=current,plan=b.plan
  const raw=current.u
  const u=quiet?.576:b.rejected?Math.min(.28,raw*.56):raw
  let sign=ownSide(shot,b,self)
  const first=!!(firstPerson&&combatRole(b,self))
  const duo=!!(movable(b)&&b.actor!==b.target&&b.target&&plan.active.has(b.target))
  const v={...view,first,duo}
  // In the world, start from real feet. A shot has no authority over
  // the user's camera, scenery, HUD, or anybody absent from this beat.
  const marks=new Map()
  if(project&&!first&&!shot.replay){
    for(const id of [b.actor,duo&&b.target,...(b.defenders||[]).map(g=>g.id)]){
      const p=id&&project(id)
      if(p&&p.x>v.left&&p.x<v.right&&p.y-p.h*.5<v.floor&&p.y>0)marks.set(id,p)
    }
    const a=marks.get(b.actor),z=duo&&marks.get(b.target)
    const centre=marks.get(self)||a||z
    if(centre){
      const maxSize=min(v.floor*.53,v.span*(duo?.454:.66))
      v.size=min(maxSize,max(v.size*.74,centre.h))
      v.y=min(v.floor-v.size*.078,max(v.size*1.08,centre.y))
      if(duo&&a&&z&&abs(a.x-z.x)>v.size*.28)sign=z.x>a.x?1:-1
      if(!duo&&a&&a.x>v.right-v.size*.81)sign=-1
      v.from=a;v.to=z
    }
  }
  v.sign=sign
  const h=v.h=v.size*(first?1.023:duo&&v.compact?.948:1)
  const clock=quiet?1:current.clock??((index+u)*current.duration/1000)
  const f={...current,self,u,w,H:hgt,h,clock,sign,duo,calm:quiet,stage:v,raw,light:lightOf(b),hidden:new Set(),marks,inWorld:!!project}
  const p=stance(f,v,clock)
  f.home=p.home;f.away=p.adverse;f.recoil=p.recoil
  Object.assign(f,partners(plan,f,v,clock,p))
  if(!f.contact&&b.family!=='battle')f.contact=workContact(f)
  f.actor=sampleActor(plan,f,v,clock,u,p)
  f.cast=[f.target,f.actor,...f.guards].filter(Boolean)
  for(const k of f.cast)if(k.id)f.hidden.add(k.id)
  // Never ascribe a currently equipped companion to a historical event.
  f.hero=f.cast.find(p=>p.id===self&&!p.hidden)
  const pet=!f.shot.replay&&f.hero&&wornPet(equipped())
  if(pet?.id&&!f.hidden.has(pet.id))f.pet=pet
  f.sample=dt=>sampleActor(plan,f,v,clock+(dt-u)*current.duration/1000,dt)
  const open=quiet?.85:(current.first?phase(raw,0,.14):1)*(current.last?1-phase(raw,.818,1):1)
  f.shade=project?0:.16*open
  const tight=b.family==='battle'||b.family==='break'||b.family==='soul'
  f.rim=quiet?0:open
  f.lens=quiet||project?0:(tight?.052:.022)*open+(offensive(b)&&b.family==='battle'?env(u,.29,.55,.61,.85)*.019:0)
  return f
}

function soundAt(f,cue,gain,pet=''){
  const b=f.beat,w=f.w,cueSpot=f.actor.x/w*2-1
  const x=cue==='familiar'?f.hero.x/w*2-1:cueSpot*(cue==='hit'||cue==='shield'?-1:1)
  return {cue,gain,pan:Math.min(.79,Math.max(-.79,x)),element:b.element,family:b.family,mode:b.mode,pet,beast:b.beastVoice}
}

function paintFrame(c,f,pos){
  const {stage:v,h,beat:b,actor:a,light:l,w,H,u}=f
  c.save()
  const battle=b.family==='battle'
  if(!f.inWorld)vignette(c,w,H,{x:v.x,y:v.y-h*.5},f.shade,l,battle||b.family==='break'||b.family==='smoke')
  const ground=battle?battleGround:paintGround,front=battle?battleStrike:paintAction
  if(!b.rejected)ground(c,f)
  for(const p of f.cast){
    if(p.hidden)continue
    const origin=vec(p,0,0)
    const floor=v.y
    const k=unit(1-abs(floor-origin.y)/(h*.346))
    shadow(c,{x:origin.x,y:floor},p.h,.68+k*.32)
    if(p.id&&pos)pos.set(p.id,{id:p.id,x:p.x,y:p.y,h:p.h,kind:p.beast?'beast':'actor',main:p.id===f.self})
  }
  f.cast.sort((a,b)=>a.y-b.y)
  const {hero,pet}=f
  if(pet){
    const moving=b.family==='move'&&hero===a
    const size=h*.214
    const origin=moving?hero:hero===a?f.home:f.away
    const x=Math.max(v.left+size*.56,Math.min(v.right-size*.56,origin.x-hero.sign*h*.373))
    const y=v.y+size*.122
    const cue=battle?env(u,.332,.46,.523,.753):b.family==='break'&&!b.failed?env(u,.494,.685,.756,.946):0
    const step=moving?env(u,.105,.279,.746,.935):0
    if(companion(c,pet,x,y,size,hero.sign,f.clock,{quiet:f.calm,alert:cue,travel:step})){
      const hit=pos?.get(hero.id)
      if(hit)hit.pet={x,y,h:size}
    }
  }
  for(const p of f.cast)fighter(c,p,f)
  f.handLayer?.()
  if(!b.rejected)front(c,f)
  else haze(c,a.hand,h*.23,h*.23,'#f17145',sin(PI*f.raw)*.38)
  c.restore()
}

// Export is random-access. Actors, props and the timing of every cue are
// resolved once. There is no live queue, HUD, observer or timer in this path.
export async function planMovie(ev,artFor,w,h,cast){
  const actors=cast||context(),self=actors.self
  const shot=compose(ev,actors)
  if(!shot?.beats.length)throw Error('这条记录没有可重演的动作')
  shot.replay=true
  const wait=[dressRoom(),warmSpells()]
  rehearse(shot,true,artFor,wait,!!cast)
  const trim=['waveFx3','embersFx2','embersFx3','tools1','tools2','tools7']
  for(const b of shot.beats){
    if(b.family==='build')trim.push('props0','props1','props2','props3','props8','town3')
    if(b.family==='harvest')trim.push('props3','props5','props6')
    if(b.family==='move')trim.push('props1')
    if(b.mode==='trap')trim.push('props7')
    if(b.family==='forge'||b.family==='smoke')wait.push(warmItem({key:'fine_iron'}))
    if(b.family==='build')wait.push(warmItem({key:'land_deed'}))
    if(['trade','gift','market','sect'].includes(b.family))wait.push(warmItem({key:'coffer'}))
    for(const mount of [b.grip,b.replyGrip])if(mount)wait.push(warmItem({key:mount.key}))
  }
  await Promise.all([...wait,...[...new Set(trim)].map(artReady)])
  const compact=w/h<1.11
  const x=w*.5,y=h*(compact?.676:.79)
  const view={left:0,right:w,floor:h,span:w,compact,x,y,size:min(h*(compact?.492:.558),w*(compact?.477:.406))}
  let cursor=285
  const spans=shot.beats.map((beat,index)=>{
    const duration=Math.round(beat.duration*1.24)
    const start=cursor
    cursor+=duration
    return {shot,beat,index,start,end:cursor,duration,first:index===0,last:index===shot.beats.length-1}
  })
  const durationMs=cursor+410
  function sample(t){
    const span=spans.find(s=>t<s.end)||spans.at(-1)
    return sampleFrame({...span,u:unit((t-span.start)/span.duration),clock:t/1000},view,w,h,false,self,false)
  }
  const cues=[]
  for(const s of spans)for(const [at,cue,gain=1] of s.beat.sounds){
    const timeMs=s.start+at*s.duration
    cues.push({timeMs,...soundAt(sample(timeMs),cue,gain)})
  }
  return {durationMs,cues,sample,paint:paintFrame,start:spans[0].start,end:cursor}
}
