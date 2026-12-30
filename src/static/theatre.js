import {ScenePrint} from './theatrePrint.js'
import {drawEye,warmHand} from './theatreEye.js'
import {buildFrame,chapterFor} from './theatreWords.js'
import {$,S,limit,asset,artReady,emit,hash,local,here,zone,look,equipped} from './core.js'
import {warmItem} from './itemArt.js'
import {oldSites} from './battleReport.js'
import {CutQueue,compose,castName,roundOf} from './theatreEvents.js'
import {stations,stance,pairPlans,impactTime,stillBeat} from './theatreBlocking.js'
import {pose,env,phase,unit,mix,battleStep,passingStep} from './theatrePoses.js'
import {directAttention,dancerPosition,drawDancer,fitSuit,prepareHands,actorScale,dressRoom,costumeArt} from './theatreDancer.js'
import {wildSprite,drawWild,beastVoice,warmWild,leadingPaw} from './theatreWild.js'
import {wornPet,companion,petVoice} from './theatrePets.js'
import {paintGround,paintAction,workContact,careLink} from './theatreRites.js'
import {battleGround,battleStrike,offensive,useResolved} from './theatreFight.js'
import {vec,lightOf,vignette,warmBrushes,warmSpells,shadow,haze} from './theatreLight.js'

const {sin,PI,abs,min,max}=Math
const rows=x=>Array.isArray(x)?x:[]
const isBeast=d=>d?.type==='beast'||d?.kind==='beast'||d?.beast===true||d?.side==='beast'
const memo=new Map()
export function rememberCast(d){
  if(!d)return
  for(const p of [...rows(d.here?.people),...rows(d.here?.pools),...rows(d.combat?.members)]){
    if(!p?.id||typeof p.id!=='string')continue
    // Retain just the identity and appearance across a room crossing or final round.
    const e={id:p.id,name:castName(p),type:p.type,kind:p.kind,beast:isBeast(p),gender:p.gender,resource:p.resource}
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
  for(const a of [S.world.actors,S.world.places,here().people,here().pools,here().places,here().ground,S.d.bag,S.d.me_detail?.manuals,S.d.manuals,S.d.combat?.members])for(const p of rows(a))add(p)
  for(const a of rows(here().arrays))if(a)add({...a,id:a.id||a.item_id,array:true})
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
function cues(b){
  if(b.rejected)return [[.12,'miss',.52]]
  if(b.family==='battle'){
    const impact=b.blocked||b.defenders?.length?'shield':'hit'
    if(b.mode==='open'||b.mode==='ambush'||b.aim)return [[.08,'drum',.66]]
    if(b.mode==='end')return b.won?[[.12,'chime',.72]]:b.failed?[[.21,'drum',.49]]:[]
    if(b.mode==='use')return useResolved(b)?[[.49,'heal']]:b.failed?[[.49,'miss',.52]]:[]
    if(b.mode==='death')return [[.44,'break'],[.66,'wind',.55]]
    if(b.mode==='escape'||b.mode==='move')return [[.26,'step'],[.4,b.escape===false?'shield':'wind']]
    if(b.mode==='guard'||b.mode==='defend')return [[.24,'shield',.73]]
    if(b.mode==='sacrifice')return [[.36,'spirit']]
    if(b.mode==='tame')return [[.35,'cast',.52]]
    if(!offensive(b))return []
    const out=b.actorBeast?[[.367,'claw']]:b.grip?.key==='bow'||b.weapon?.key==='bow'?[[.358,'wind',.78]]:b.range==='far'?[[.11,'cast'],[.35,'wind',.59]]:
      ['trap','array','siphon','seize'].includes(b.mode)?[[.196,'cast']]:[[.157,'step',.56],[.363,'sword']]
    if(b.hit)out.push([.5,impact])
    else if(b.missed)out.push([.457,'miss',.56])
    return out
  }
  const sound={
    move:b.mode==='portal'?[[.18,'cast'],[.42,'wind']]:[[.16,'step',.61],[.36,'step',.78],[.55,'step',.74],[.77,'step',.64]],
    harvest:b.mode==='mine'?[[.478,'metal'],[.756,'metal',.77]]:
      b.mode==='array'?[[.229,'cast',.48],[.56,'chime',.74]]:
      ['retrieve','ground','vault'].includes(b.mode)?[[.45,'wind',.34],[.661,'chime',.48]]:[[.49,'leaves'],[.74,'chime',.55]],
    sect:[[.36,'paper']],trade:b.pending||b.mode==='offer'?[[.31,'paper',.61]]:[[.54,'coin']],market:[[.21,'paper'],[.59,'coin',.74]],letter:[[.31,'paper',.57]],
    sight:[[.34,'cast',.56]],gift:b.mode==='ground'?[[.608,b.stones>0?'coin':'wood',.5]]:[[.54,b.mode==='heal'?'heal':'chime',.65]],
    build:b.mode==='demolish'?[[.49,'break']]:b.intent==='plant'?[[.429,'leaves'],[.53,'water',.61]]:
      ['stele','plot','manage','access'].includes(b.mode)?[[.27,'paper',.69],[.73,'chime',.55]]:[[.478,'wood'],[.756,'wood',.83]],
    smoke:[[.13,'flame'],[.465,'break']],soul:[[.22,'wind'],[.51,'spirit']],
    break:b.mode==='bottleneck'?[[.39,'drum']]:[[.18,'cast'],[.54,'spirit']],
    rift:[[.16,'wind'],[.56,'spirit']],world:[[.224,'paper',.36]]
  }
  const act={
    hammer:[[.15,'flame',.6],[.478,'metal'],[.756,'metal',.9]],pages:[[.30,'paper'],[.54,'paper',.56]],
    sky:[[.224,'wind',.45],[.548,'cast',.48]],inspect:[[.182,'wind',.37],[.524,'cast',.42]],
    circulate:[[.263,'cast',.68],[.674,'wind',.69]],separate:[[.251,'flame',.49],[.428,'cast',.63],[.86,'chime',.74]],
    drink:[[.443,'water'],[.66,'heal',.66]],engrave:[[.27,'paper'],[.68,'chime',.68]],
    lotus:[[.33,'heal',.61]],temper:[[.226,'wind'],[.487,'wind',.79]],open:[[.24,'cast'],[.57,'chime',.66]]}
  const parts=sound[b.family]||(b.mode==='breed'?[[.29,'water'],[.54,'leaves']]:b.mode==='brew'?[[.19,'flame'],[.414,'cast',.49],[.854,'chime']]:
    act[pose(b,.5).action]||[[.34,'cast',.66]])
  if(b.failed&&b.family!=='smoke')return [...parts.filter(([u,k])=>u<.45&&k!=='chime'&&(k!=='heal'||b.occupation)),[.52,'miss',.62]]
  if(b.pending||!b.confirmed&&['harvest','trade','gift','forge'].includes(b.family))
    return parts.filter(([,k])=>k!=='chime'&&k!=='coin'&&k!=='heal')
  return parts
}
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
function viewport(w,h){
  let left=0,right=w,floor=h,deskBelow=false
  const desk=$('playDesk')
  if(desk&&!desk.hidden){
    const a=desk.getBoundingClientRect()
    const tray=desk.classList.contains('xp-compact')
    if((a.width>.68*w||tray&&a.left<294)&&a.top>0&&a.bottom>h*.84){
      floor=Math.min(floor,a.top);deskBelow=true
    }
    else if(a.left>w*.32&&(a.height>h*.36||tray&&a.top<h*.84))right=Math.min(right,a.left)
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
  const rail=deskBelow&&floor<342?'hand':!deskBelow&&!S.guest&&w<h&&h<=690&&span<=540?'short':''
  const y=rail==='hand'?floor*.926:floor*(compact&&h>535?.688:.767)
  const size=min(floor*(rail==='hand'?.589:compact?.38:.402),span*(compact?.442:.39))
  return {left,right,span,compact,x,y,size,floor,rail,thin:deskBelow&&floor<124}
}
function onFloor(b,id){
  return b&&id&&!stillBeat(b)&&combatRole(b,id)
}
function kine(plan,id,x,y,sign,role,frame,h,clock,hidden,contact,travel=0){
  const {beat:b,u,shot,index}=frame
  const p=shot.known.get(id)||{}
  const art=plan.art.get(id)
  const beast=role==='actor'&&b.actorBeast||isBeast(p)
  const mark=frame.marks.get(id)
  const prominent=mark&&(mark.main||mark.whale)
  const scale=beast?.801:role==='defender'?.91:!prominent&&role==='recipient'&&b.defenders?.length?.91:1
  let size=h*scale*(beast?1:actorScale(art))
  const start=frame.joined!==id&&!onFloor(shot.beats[index-1],id),finish=!onFloor(shot.beats[index+1],id)
  const coming=start?phase(u,0,beast?.249:.139):1
  const going=finish?phase(u,beast?.837:.899,1):0
  const leave=b.family==='battle'&&role==='actor'&&(b.escape===true||b.escapable===true||b.mode==='death')
  const edge=frame.calm?1:coming*(leave?1:1-going)
  // The actor's y already includes a jump or stride. Each other participant
  // arrives at a separate ground plane, including the one across the wrist.
  let floor=role==='actor'?frame.stage.places.y:y
  // Approaching from a named map pool changes depth. Heroes at the front
  // stay life-size and turn on the spot. A departing actor never backslides.
  if(mark&&edge<1){
    floor=mix(mark.y,floor,edge)
    const approach=beast?sin(PI*edge)*.049*h:0
    x=mix(mark.x,x,edge);y=mix(mark.y,y,edge)-approach
    size=mix(mark.h*(beast?1.14:1),size,edge)
  }
  const blend=!frame.calm&&frame.inWorld&&!frame.shot.replay?
    (start?phase(u,.004,.044):1)*(finish?1-phase(u,.953,.996):1):1
  // An anchored figure changes pose on a frame boundary. Never expose
  // the standing and articulated heads at the same time.
  const opacity=mark&&!beast&&!leave?Number(blend>=.46):blend
  const transition={blend:opacity,mark,leave,floor,hidden:hidden||!id||frame.notice}
  const wildcard=beast&&wildSprite(castName(p))
  if(!hidden&&id&&!beast&&art){
    const resting=mark&&b.mode!=='death'?1-edge:0
    const a=dancerPosition(art,x,y,size,sign,b,u,role,clock,contact,travel*h/size,resting)
    // A strike without an identified weapon uses a brief projected blade.
    // Let it leave the hand before an empty-handed reaction (or vice versa).
    if(a?.kind==='blade'&&role==='actor'&&!b.weapon){
      const before=shot.beats[index-1],after=shot.beats[index+1]
      if(before?.target===id&&!before.replyWeapon&&u<.108)a.p.drawn=phase(u,0,.108)
      if(after?.target===id&&!after.replyWeapon&&u>.891)a.p.drawn=1-phase(u,.891,.993)
    }
    if(a)return {...a,id,art,role,...transition}
  }
  const at=(dx,dy)=>({x:x+size*sign*dx,y:y+size*dy})
  const chest=at(beast?.084:.025,beast?-.469:-.54),hand=at(.185,-.514),tip=at(.29,-.558)
  const face=wildcard?at((50-wildcard.ex)/100,(wildcard.ey-wildcard.ground)/100):at(.23,-.704)
  return {x,y,h:size,id,role,sign,chest,face,hand,tip,art,wild:wildcard,beast,...transition}
}
function partners(plan,f,v,t,q){
  const {beat:b,u}=f,{sign,h,first,duo}=v
  const target=duo?kine(plan,b.target,q.tx,q.ty,-sign,'recipient',f,h,t,first&&b.target===f.self,null,q.receive):null
  const guards=(b.defenders||[]).slice(0,4).map(({id},i)=>{
    const travel=f.calm?0:.186+min(i,2)*.018
    const {dx}=battleStep(b,u,'defender',travel)
    const flank=i%2===0?1:-1
    const space=i?flank*(.26+.052*i):.267
    const o=vec(q.adverse,-h*sign*(space+(f.calm?.186:dx)),h*(.044-.125*i))
    return kine(plan,id,o.x,o.y,-sign,'defender',f,h,t,first&&id===f.self,null,travel)
  })
  const front=guards[0]||target
  let contact=null
  if(front){
    const parry=!guards.length&&b.blocked&&front.kind==='blade'&&b.range!=='far'&&!b.actorBeast&&b.grip?.key!=='bow'&&b.weapon?.key!=='bow'
    if(first&&front.hidden){
      // The near ward is lifted above the wrist. A distant caster or
      // archer should send their projectile past the floor towards us.
      const distance=b.range==='far'||b.grip?.key==='bow'
      const dx=guards.length?.149:distance?.601:b.actorBeast?.402:.557
      contact={x:min(v.right-.09*h,v.x+dx*h),y:v.y-(distance?.141:.262)*h}
      for(const other of v.lookouts||[]){
        if(other.h<.54*h||contact.y<other.y-other.h||contact.y>other.y)continue
        const clear=other.h*.295
        if(abs(other.x-contact.x)<clear){
          const low=q.x+(distance?.452:b.actorBeast?.25:.40)*h
          const edge=other.x-clear
          if(edge>=low)contact.x=edge
          else if(distance&&other.x+clear<v.right-.08*h)contact.x=other.x+clear
          else contact.x=max(low,edge)
        }
      }
    }else if(parry)contact={x:mix(front.hand.x,front.tip.x,.286),y:mix(front.hand.y,front.tip.y,.286)}
    else{
      const offset=guards.length||b.blocked?.159:front.beast?.048:b.actorBeast?.102:.024
      const height=b.actorBeast&&!front.beast?.205:front.beast?-.03:.047
      contact=vec(front.chest,-sign*h*offset,height*h)
      if(b.actorBeast&&b.range!=='far'&&!front.hidden){
        const animal=wildSprite(castName(f.shot.known.get(b.actor)))
        const toe=animal?.reach&&leadingPaw(animal,h*.801,sign,t,1,0,0)
        if(toe)contact.y=max(front.chest.y+.035*h,min(front.y-.294*h,q.home.y+toe.y-.1*h))
      }
    }
  }
  return {target,guards,contact}
}
// Only an ally explicitly named as the next interceptor can take the
// supporting step. Onlookers do not move. At the cut, the guard already
// occupies the rear foot of the blocking stance and faces the attacker.
function atShoulder(open,reply,self){
  if(!open||!reply||open.family!=='battle'||reply.family!=='battle'||open.defenders?.length||
      open.actor!==self||open.target!==reply.actor||reply.target!==self||open.pending||
      !reply.hit||!reply.defenders?.length)return
  const id=reply.defenders[0].id
  if(id!==self&&id!==open.target)return id
}
function stepToGuard(f,plan,origin,id){
  const {h,u,clock,sign,home}=f
  const lane=env(u,.04,.251,.832,.973)
  const cover=env(u,.072,.27,.812,.977)
  const size=mix(origin.h,h*.91,phase(u,.024,.235))-.03*h*lane
  const stride=(home.x+sign*h*.267-origin.x)*sign
  const passing=passingStep((u-.055)/.493,stride/(h*.91))
  const x=origin.x+passing.dx*sign*h*.91
  const y=mix(origin.y,home.y+h*.044,phase(u,.048,.278))+.043*h*lane
  const b={...f.beat,mode:'defend',aim:true,hit:false,blocked:false,replyWeapon:null,replyGrip:null,cover,passing}
  const now={...f,u:phase(u,.06,1)*.08,joined:id,beat:b,marks:new Map()}
  const p=kine(plan,id,x,y,sign,'recipient',now,size,clock,false,null,0)
  p.role='reserve';p.mark=origin;p.blend=u>=.052?1:0;p.floor=y
  return p
}
function sampleActor(plan,f,v,t,u,position){
  const now={...f,u},b=f.beat
  const q=position||stance(now,v,offensive(b))
  const contact=f.impactPoint||f.contact||null
  const a=kine(plan,b.actor,q.x,q.y,v.sign,'actor',now,v.h,t,v.first&&b.actor===f.self,contact,q.travel)
  if(!a.wild?.reach||!contact||!b.hit||b.range==='far'||!offensive(b))return a
  const toe=leadingPaw(a.wild,a.h,a.sign,t,env(u,.25,.476,.544,.734),env(u,.055,.18,.28,.372),f.calm?0:1)
  if(!toe)return a
  // Drive off the hind legs. Resolve the final distance to the actual
  // guard's shield, including the rotation of the outstretched foreleg.
  const push=env(u,.28,.492,.542,.71)
  const reach=a.h*(v.first?.533:.246)
  const dx=max(-reach,min(reach,contact.x-a.x-toe.x))*push
  const dy=max(-a.h*.17,min(0,contact.y-a.y-toe.y))*push
  for(const pt of [a,a.hand,a.tip,a.chest,a.face]){pt.x+=dx;pt.y+=dy}
  a.paw=vec(a,toe.x,toe.y)
  return a
}
// A sleeve, face and hair are several overlapping cutouts. Fading each
// individually shows the back of the head through the face. Flatten just
// the entering or departing figure, reusing a single bounded work surface.
let silhouette,lastBlend=0
function paintBody(c,a,alpha){
  if(alpha<=0)return
  if(alpha>=.999){drawDancer(c,a);return}
  const raster=c.getTransform()
  const scale=min(1.75,Math.hypot(raster.a,raster.b),960/a.h)
  const side=Math.ceil(a.h*2.84*scale/64)*64
  let left=Math.floor(a.x*scale-side*.5),top=Math.floor(a.y*scale-side*.684)
  let width=side,height=side
  // Clip in the existing offscreen pixel grid. Never change the pose,
  // scale or sampling phase. A reflected view reverses the two limits.
  if(!raster.b&&!raster.c&&raster.a&&raster.d&&!c.shadowBlur&&!c.shadowOffsetX&&!c.shadowOffsetY&&
    (!c.filter||c.filter==='none')&&c.globalCompositeOperation==='source-over'){
    const sx=scale/raster.a,sy=scale/raster.d
    const x0=-raster.e*sx,x1=(c.canvas.width-raster.e)*sx
    const y0=-raster.f*sy,y1=(c.canvas.height-raster.f)*sy
    const pad=Math.ceil(2+2*max(abs(sx),abs(sy)))
    const right=min(left+side,Math.ceil(max(x0,x1))+pad)
    const bottom=min(top+side,Math.ceil(max(y0,y1))+pad)
    left=max(left,Math.floor(min(x0,x1))-pad)
    top=max(top,Math.floor(min(y0,y1))-pad)
    width=right-left;height=bottom-top
    if(width<=0||height<=0)return
  }
  lastBlend=performance.now()
  if(!silhouette)silhouette=document.createElement('canvas').getContext('2d')
  const g=silhouette,canvas=g.canvas
  if(canvas.width<width)canvas.width=Math.ceil(width/64)*64
  if(canvas.height<height)canvas.height=Math.ceil(height/64)*64
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,width,height)
  g.setTransform(scale,0,0,scale,-left,-top)
  drawDancer(g,a)
  c.globalAlpha*=alpha
  c.drawImage(canvas,0,0,width,height,left/scale,top/scale,width/scale,height/scale)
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
  const opacity=a.wild&&a.mark&&!a.leave?1:a.blend
  const alpha=opacity*(1-fade*.82)
  if(!a.p)c.globalAlpha*=alpha
  if(a.wild)drawWild(c,a.wild,a.x,a.y,a.h,a.sign,f.clock,{lunge:swing,recoil:shock,coil:load,impact:swing+shock,defeat:fade,breath:f.calm?0:1})
  else if(a.p)paintBody(c,a,alpha)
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
    this.stage=$('scene')
    this.ink=new ScenePrint(this.stage,$('interlude'))
    this.score=null;this.frame=null
    this.cueHead=0;this.snapshotId=''
    this.view=null;this.lastMeasure=0
  }
  close(reset=false){
    if(reset){this.queue.reset();memo.clear();this.snapshotId=''}
    else this.queue.cancel()
    this.clear()
  }
  endTake(cancelled=false){
    if(!this.take)return
    const {replay}=this.take
    this.take=null
    emit('stageEnd',cancelled?{replay,cancelled:true}:{replay})
  }
  clear(complete=false,now=performance.now()){
    const keep=complete&&!this.take?.replay
    this.endTake(!complete)
    this.ink.finish(keep,now)
    this.stage.classList.remove('theatre-on')
    for(const name of ['theatre','beat','exchange','progress'])delete this.stage.dataset[name]
    this.score=null;this.frame=null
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
    this.queue.pace=S.actionPace
    if(!this.queue.push(shot,performance.now(),replay))return false
    if(this.take&&this.take.run!==this.queue.run)this.endTake(true)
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
  update(now,w,hgt,quiet=false,project,watchers){
    // Reclaim the high-water surface after a burst, not between strikes.
    if(silhouette&&!this.queue.current&&now-lastBlend>5000){silhouette.canvas.height=1;silhouette=null}
    this.ink.trim(now)
    const current=this.queue.present(now)
    if(!current){
      if(this.score)this.clear(!this.queue.discarded,now)
      if(this.ink.holding&&(this.w!==w||this.h!==hgt||now-this.lastMeasure>480)){
        this.w=w;this.h=hgt;this.lastMeasure=now
        const v=viewport(w,hgt),old=this.ink.heldView
        if(this.ink.moved(v,old))this.ink.settle(v)
      }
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
    const refining=changed&&this.frame?.run===current.run&&this.frame.index===index
    if(changed){
      this.score=b
      this.cueHead=refining?b.sounds.filter(([t])=>t<=this.frame.raw).length:0
      this.stage.classList.add('theatre-on')
      this.stage.dataset.theatre=b.family;this.stage.dataset.beat=b.mode
      this.stage.dataset.exchange=String(index)
    }
    const refresh=changed||!this.view||this.w!==w||this.h!==hgt||now-this.lastMeasure>380
    let layout=changed
    if(refresh){
      this.w=w;this.h=hgt;this.lastMeasure=now
      const v=viewport(w,hgt),prior=this.view
      if(this.ink.moved(v,prior))layout=true
      this.view=v
    }
    const f=sampleFrame(current,this.view,w,hgt,quiet,S.me.id,S.first&&local()&&look()!=='veil',project,watchers)
    const {raw}=f
    this.frame=f
    while(this.cueHead<b.sounds.length&&b.sounds[this.cueHead][0]<=raw){
      const [when,cue,gain=1]=b.sounds[this.cueHead++]
      // An overdue frame must never collapse an entire footstep, swing
      // and impact into one burst. A simultaneous accent can still play.
      const next=b.sounds[this.cueHead]
      if((raw-when)*current.duration>176||
          next&&next[0]<=raw&&(next[0]-when)*current.duration>72)continue
      const pet=petVoice(f.pet)
      if(cue==='familiar'&&!pet)continue
      emit('foley',soundAt(f,cue,gain,pet))
    }
    const part=String(Math.floor(raw*20))
    if(this.stage.dataset.progress!==part)this.stage.dataset.progress=part
    if(changed)this.ink.start(f,key=>briefName(shot,key,'recipient'),refining)
    if(layout)f.observers=f.notice?[...f.marks.values(),...(f.stage.lookouts||[])]:f.stage.lookouts
    this.ink.step(f,now,layout)
    return f
  }
  claims(id){return !!this.frame?.hidden.has(id)&&this.standing(id)===0}
  standing(id){
    const f=this.frame
    if(!f?.hidden.has(id))return 1
    const p=f.cast.find(v=>v.id===id)
    if(!p?.mark||p.wild||p.leave&&f.u>.81||p.hidden)return 0
    return p.blend>=.46?0:1
  }
  draw(c,pos){
    const f=this.frame
    if(!f)return
    paintFrame(c,f,pos)
  }
}

function rehearse(shot,replay,artFor,wait=null,fixedCast=false,self=S.me.id){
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
        (beat.target===self||beat.family==='battle'||isBeast(entry)||entry?.kind==='player'||entry?.kind==='npc'||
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
  pairPlans(shot.beats)
  return {cues:[...cueList],pet:petKey,beast:shot.beats.find(b=>b.beastVoice)?.beastVoice||'',
    tags:shot.beats.map(({family,mode,element})=>({family,mode,element}))}
}

function quietPose(b){
  if(b.rejected)return 0
  if(b.family==='forge'&&b.confirmed&&!b.failed&&b.prizes?.length&&['brew','forge','refine'].includes(b.mode))return .89
  if(b.family==='build'&&b.intent||b.family==='use'&&b.mode==='inscribe')return b.intent==='plant'?.82:.855
  if(b.family==='build')return buildFrame(b)||.529
  if(b.family==='forge'&&b.intent)return b.mode==='ready'?.72:.855
  if(b.family==='harvest'&&b.confirmed&&!b.failed)return b.mode==='mine'?.89:b.mode==='array'?.82:.71
  if(b.studyForm==='energy'||b.family==='use'&&b.intent||b.family==='gift'&&b.mode==='ground')return .70
  return .529
}
function sampleFrame(current,view,w,hgt,quiet,self,firstPerson,project,watchers){
  const {shot,beat:b,index}=current,plan=b.plan
  const raw=current.u
  const u=quiet?quietPose(b):b.rejected?Math.min(.28,raw*.56):impactTime(b,raw,current.duration)
  let sign=ownSide(shot,b,self)
  const first=!!(firstPerson&&combatRole(b,self))
  const duo=!!(movable(b)&&b.actor!==b.target&&b.target&&plan.active.has(b.target))
  // The viewer's visible wrist enters from the lower right. Face a
  // partner toward that hand even when the initiative changes sides.
  if(first&&duo)sign=b.actor===self?-1:1
  const v={...view,first,duo}
  // In the world, start from real feet. A shot has no authority over
  // the user's camera, scenery, HUD, or anybody absent from this beat.
  const marks=new Map()
  if(first&&project&&!shot.replay)v.lookouts=(watchers?.()||[]).filter(p=>!combatRole(b,p.id))
  if(project&&!first&&!shot.replay){
    for(const id of [b.actor,duo&&b.target,...(b.defenders||[]).map(g=>g.id)]){
      const p=id&&project(id)
      if(p&&p.x>v.left&&p.x<v.right&&p.y-p.h*.5<v.floor&&p.y>0)marks.set(id,p)
    }
    v.foreground=watchers?.()||[]
    const a=marks.get(b.actor),z=duo&&marks.get(b.target)
    const centre=marks.get(self)||a||z
    if(centre){
      const maxSize=min(v.floor*.53,v.span*(duo?.535:.66))
      v.size=min(maxSize,max(v.size*.74,centre.h))
      v.y=min(v.floor-v.size*.078,max(v.size*1.08,centre.y))
      if(duo&&a&&z&&abs(a.x-z.x)>v.size*.28)sign=z.x>a.x?1:-1
      if(!duo&&a&&a.x>v.right-v.size*.81)sign=-1
      v.from=a;v.to=z
    }
    const upcoming=atShoulder(b,shot.beats[index+1],self)
    const ready=atShoulder(shot.beats[index-1],b,self)
    const anchor=marks.get(self)
    if(!quiet&&duo&&anchor&&(upcoming||ready)){
      const witness=v.foreground.find(q=>q.id===(upcoming||ready))
      if(witness&&witness.h>v.size*.66&&witness.x>v.left&&witness.x<v.right&&witness.y<=v.floor){
        const ahead=(witness.x-anchor.x)*sign*(ready?-1:1)/v.size
        if(ahead>.35&&ahead<1.32&&abs(witness.y-anchor.y)<.24*v.size){
          if(upcoming&&plan.active.has(upcoming))v.cover=witness
          if(ready)v.joined=ready
        }
      }
    }
    v.lookouts=v.foreground.filter(p=>!marks.has(p.id)&&p!==v.cover)
  }
  v.sign=sign
  const side=shot.replay&&!duo&&plan.station
  const pair=side?.pair||plan.pair
  if(v.rail==='short'){
    const bottom=max(v.y,v.floor*.686)
    v.size=min(v.size,max(v.span*.31,bottom-258))
    v.y=bottom
  }
  const needsRoom=(duo||side)&&!first&&pair?.bow&&pair.shield
  const h=v.h=min(needsRoom?v.span/2.21:Infinity,v.size*(first?1.023:(duo||side)&&v.compact?.978:1))
  v.places=side?stations({...b,target:side.target},{...v,duo:true},self,pair):stations(b,v,self,pair)
  const clock=quiet?1:current.clock??(((current.offset??0)+u*current.duration)/1000)
  const f={...current,self,u,w,H:hgt,h,clock,sign,duo,calm:quiet,stage:v,raw,light:lightOf(b),hidden:new Set(),marks,inWorld:!!project}
  f.joined=v.joined
  f.notice=f.inWorld&&(v.thin||!shot.replay&&stillBeat(b))
  const p=stance(f,v,offensive(b))
  f.home=p.home;f.away=p.adverse;f.recoil=p.recoil
  Object.assign(f,partners(plan,f,v,clock,p))
  if(!f.contact&&b.family!=='battle')f.contact=workContact(f)
  if(b.family==='battle'&&f.contact&&offensive(b)&&b.hit){
    // Pick one impact point, on the defender's contact pose. Sparks and
    // ribbons must not follow their torso after it has recoiled.
    const hit={...f,u:.5},at=clock+(.5-u)*current.duration/1000
    f.impactPoint=partners(plan,hit,v,at,stance(hit,v,true)).contact
    f.contact=f.impactPoint
  }
  f.actor=sampleActor(plan,f,v,clock,u,p)
  f.cast=[f.target,f.actor,...f.guards].filter(Boolean)
  if(v.cover&&duo&&!f.notice&&!f.calm)f.cast.push(stepToGuard(f,plan,v.cover,v.cover.id))
  if(side?.keep&&plan.active.has(side.target)){
    const rest={...f,beat:{...b,mode:'round',replyGrip:side.grip,hit:false,defenders:[],blocked:false}}
    const partner=kine(plan,side.target,p.tx,p.ty,-sign,'recipient',rest,h,clock,first&&side.target===self,null)
    f.cast.unshift(partner)
  }
  for(const k of f.cast)if(k.id&&!f.notice)f.hidden.add(k.id)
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
  const b=f.beat,w=f.w
  const origin=f.stage.first&&f.actor.id===f.self?f.stage.right-f.stage.span*.17:f.actor.x
  const impact=cue==='hit'||cue==='shield'&&offensive(b)
  const point=impact?(f.impactPoint||f.contact):cue==='shield'?f.actor.hand:
    cue==='familiar'?f.hero:undefined
  const x=(point?.x??origin)/w*2-1
  const bow=cue==='wind'&&(b.grip?.key==='bow'||b.weapon?.key==='bow')
  return {cue,gain,bow,staged:true,pan:Math.min(.79,Math.max(-.79,x)),element:b.element,family:b.family,mode:b.mode,pet,beast:b.beastVoice}
}

function paintFrame(c,f,pos){
  const {stage:v,h,beat:b,actor:a,light:l,w,H,u}=f
  c.save()
  const battle=b.family==='battle'
  if(!f.inWorld)vignette(c,w,H,{x:v.x,y:v.y-h*.5},f.shade,l,battle||b.family==='break'||b.family==='smoke')
  const ground=battle?battleGround:paintGround,front=battle?battleStrike:paintAction
  if(!b.rejected&&!f.notice)ground(c,f)
  for(const p of f.cast){
    if(p.hidden)continue
    const floor=p.floor??p.y
    const lift=unit((floor-p.y)/(h*.26))
    if(p.blend>0||p.wild&&p.mark)shadow(c,{x:p.x,y:floor},p.h*(1-.14*lift),(1-.38*lift)*(p.wild&&p.mark?1:p.blend))
    if(p.id&&pos)pos.set(p.id,{id:p.id,x:p.x,y:p.y,h:p.h,kind:p.beast?'beast':'actor',main:p.id===f.self,acting:true})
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
  directAttention(f, battle && offensive(b))
  // The eyes pick up the approaching light before the shoulder yields.
  const z=f.target
  if(z?.p&&!z.hidden&&!z.attention&&!f.calm&&!f.notice&&careLink(b,a,z,v.first&&f.handLayer)){
    const look=env(u,.386,.573,.741,.898),catching=env(u,.488,.643,.67,.829),settle=env(u,.599,.731,.792,.941)
    z.attention={cue:'receive',pitch:.061*catching+.032*settle,lean:.006*catching,
      near:2.5*catching-3.6*settle,far:-1.5*catching,lid:.27*look,attend:.84*look,squeeze:0,tension:.14*catching}
  }
  for(const p of f.cast)fighter(c,p,f)
  f.handLayer?.()
  if(!b.rejected&&!v.thin&&(!f.notice||b.mode==='end'))front(c,f)
  else if(b.rejected)haze(c,a.hand,h*.23,h*.23,'#f17145',sin(PI*f.raw)*.38)
  c.restore()
}

// Export is random-access. Actors, props and the timing of every cue are
// resolved once. There is no live queue, HUD, observer or timer in this path.
export async function planMovie(ev,artFor,w,h,cast,lens={}){
  const actors=cast||context(),self=actors.self
  const shot=compose(ev,actors)
  if(!shot?.beats.length)throw Error('这条记录没有可重演的动作')
  shot.replay=true
  const wait=[dressRoom(),warmSpells()]
  rehearse(shot,true,artFor,wait,!!cast,self)
  // This eye belongs to a participant in this receipt. A shared story
  // and a masked appearance never inherit the current holder's hands.
  const hasRole=!!self&&!ev.anonymous&&shot.beats.some(b=>combatRole(b,self)&&!b.rejected&&
    ['battle','forge','harvest','gift','trade','build','use','sect','train','sight','smoke'].includes(b.family)&&
    !['round','death','end','meditate','stop','timeout'].includes(b.mode)&&!b.timeout&&b.plan.art.get(self)&&b.plan.art.get(self)!=='veil')
  const hands=hasRole&&(lens.first||lens.readings)?Promise.all([warmHand('handblade'),warmHand('palm')]):null
  const trim=['waveFx3','embersFx2','embersFx3','tools1','tools2','tools7']
  for(const b of shot.beats){
    if(b.family==='build'||b.key==='world_complete')trim.push('props0','props1','props2','props3','props8','town3')
    if(b.family==='harvest'){
      trim.push('props3','props5','props6')
      if(b.minted)wait.push(warmItem({key:'stones'}))
    }
    if(b.family==='move')trim.push('props1')
    if(b.mode==='trap')trim.push('props7')
    if(b.family==='forge'||b.family==='smoke')wait.push(warmItem({key:'fine_iron'}))
    if(b.family==='build')wait.push(warmItem({key:'land_deed'}))
    if(['trade','gift','market','sect'].includes(b.family)||b.family==='harvest'&&b.mode==='vault')wait.push(warmItem({key:'coffer'}))
    for(const mount of [b.grip,b.replyGrip])if(mount)wait.push(warmItem({key:mount.key}))
  }
  await Promise.all([...wait,...[...new Set(trim)].map(artReady)])
  const canFirst=!!(hands&&(await hands).every(Boolean))
  let first=canFirst&&!!lens.first
  const compact=w/h<1.11
  const x=w*.5,y=h*(compact?.725:.79)
  const view={left:0,right:w,floor:h,span:w,compact,x,y,size:min(h*(compact?.492:.558),w*(compact?.477:.406))}
  let cursor=285
  const spans=shot.beats.map((beat,index)=>{
    const duration=Math.round(beat.duration*1.24)
    const start=cursor
    cursor+=duration
    return {shot,beat,index,start,end:cursor,duration,first:index===0,last:index===shot.beats.length-1}
  })
  const durationMs=cursor+410
  function sample(t,floorRatio=0,eye=first){
    const span=spans.find(s=>t<s.end)||spans.at(-1)
    let u=unit((t-span.start)/span.duration)
    const b=span.beat
    // In a finished crafting replay, let the viewer inspect the thing
    // that was made through the last frame, with the hand still moving.
    if(span.last&&b.family==='forge'&&b.confirmed&&b.prizes.length&&
        ['forge','refine','brew'].includes(b.mode)&&u>.867)
      u=.867+.054*phase(t,span.start+span.duration*.867,durationMs)
    // Keep the foreground above the review scrubber. Neither an export
    // nor an unobstructed replay inherits the controls of the last take.
    let room=view
    if(eye&&floorRatio>0){
      const floor=h*(1-min(.45,floorRatio))
      const y=min(view.y,floor-h*.024)
      room={...view,floor,y,size:min(view.size,y-h*.184)}
    }
    return sampleFrame({...span,u,clock:t/1000},room,w,h,false,self,eye)
  }
  function soundCues(eye=first){
    const cues=[]
    for(const s of spans)for(const [at,cue,gain=1] of s.beat.sounds){
      const timeMs=s.start+at*s.duration
      cues.push({timeMs,...soundAt(sample(timeMs,0,eye),cue,gain)})
    }
    return cues
  }
  function paint(c,f){
    if(f.stage.first)f.handLayer=drawEye(c,f,{self,width:w,height:h,small:compact,floor:f.stage.floor,night:lens.sky==='night'})
    paintFrame(c,f)
  }
  // The review UI can ask for text. Encoded movies and sound renders
  // don't request it, so names never become part of their raster frames.
  function chapters(){
    const find=id=>castName(shot.known.get(id))||(!cast&&S.names.get(id))||''
    return spans.map(step=>{
      const note=chapterFor(step,self,find)
      const f=sample(note.at),field=note.copy.field
      const source=f.home
      const target=field?.role==='guard'?f.guards[0]:field?.role==='target'?f.away:source
      return {...note,source:source.x/w,target:(target||source).x/w}
    })
  }
  return {durationMs,soundCues,sample,chapters,paint,canFirst,start:spans[0].start,end:cursor,
    get first(){return first},
    setFirst(want){first=canFirst&&!!want;return first}}
}
