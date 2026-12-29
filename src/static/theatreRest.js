// Ongoing activities are poses for the current observation. They have no
// event ID, clock callbacks, rewards, history, audio or command side-effects.
import {actorScale,dancerPosition,drawDancer,prepareHands} from './theatreDancer.js'
import {paintGround,workContact} from './theatreRites.js'
import {lightOf,shadow,warmBrushes,haze} from './theatreLight.js'

import {phase,env} from './theatrePoses.js'

const {sin,cos}=Math
const rows=v=>Array.isArray(v)?v:[]
function live(task,age){
  return !!task&&!task.finished&&!task.cancelled&&!task.interrupted&&
    (!Number.isFinite(task.remaining)||task.remaining>age)
}
export function occupation(d,me,age=0){
  if(!d||!me?.id||me.body_dead||me.spirit_vessel||d.me?.id&&d.me.id!==me.id)return ''
  if(live(d.combat,age))return d.combat.submitted?'waiting':'ready'
  if(live(me.trial,age))return 'trial'
  const g=d.gathering
  if(live(g,age)){
    const key=g.pool_id||g.target_id
    const pool=key&&rows(d.here?.pools).find(p=>p?.id===key)
    const resource=pool?.resource||pool?.name||g.pool_name||g.name||g.resource
    return /铁矿|矿脉|矿场|矿石|晶矿|石脉|灵矿|(?:^|_)(?:mine|ore|iron|stone)(?:_|$)/i.test(resource)?'ore':'gather'
  }
  if(live(d.dismantling,age))return 'dismantle'
  if(live(d.preparing_org,age))return 'prepare'
  if(me.cult)return 'meditate'
  return ''
}
const marks={
  ready:['battle','aim'],waiting:['battle','aim'],trial:['train','meditate'],meditate:['train','meditate'],
  gather:['harvest','started'],ore:['harvest','mine'],dismantle:['build','demolish'],prepare:['sect','offer']
}
// Three unequal strokes. The worker repositions the head of the tool
// on the rock between swings, then rests before the next set. Never
// crosses the result frame. Only a receipt can show a finished job.
function strokes(t){
  const a=t%7.67
  const [s,force]=a<2.38?[a,1]:a<4.30?[a-2.38,.69]:[a-4.30,.87]
  const up=phase(s,.07,.71)*force
  const down=phase(s,.75,.99)
  const back=env(s,.996,1.145,1.174,1.48)
  return .478-.147*up*(1-down)-.037*back-.018*env(s,1.56,2.08,3.03,3.36)
}
function movement(key,t,quiet){
  const a=quiet?0:t+.23*sin(t*.69)+.19*sin(t*.19)
  const breath=quiet?0:sin(t*1.46-.33*cos(t*.81))
  const press=quiet?.63:((1-cos(a*2.38))*.5)**2
  switch(key){
    case 'ready':return .52+.17*breath
    case 'waiting':return .45+.22*breath
    case 'gather':return .373+.104*press+.018*breath-.123*env(a%9.83,7,7.87,8.32,9.80)
    case 'ore':
    case 'dismantle':return quiet?.452:strokes(a)
    case 'prepare':return .36+.242*press+.042*breath
    default:return 1
  }
}
export class Activity{
  clear(){
    this.key='';this.actor='';this.beat=null
  }
  set(key,id,gear){
    const weapon=key==='ready'||key==='waiting'?rows(gear).find(x=>x?.eq&&
      (x.kind==='weapon'||x.type==='weapon'||/剑|刀|戟|枪|斧|弓/.test(x.name))):null
    const token=weapon?.key||weapon?.name||weapon?.id
    if(key===this.key&&id===this.actor&&this.gear===token)return
    this.clear()
    if(!key)return
    const [family,mode]=marks[key]
    this.actor=id;this.key=key;this.gear=token
    const b=this.beat={actor:id,family,mode,occupation:key,weapon,prizes:[],matter:[],defenders:[],pending:true,
      hit:false,confirmed:false,aim:family==='battle',element:key==='trial'?'thunder':'none'}
    prepareHands(b)
    if(!['ready','waiting','meditate','trial'].includes(key))warmBrushes(b)
  }
  frame(t,h,sign,home,quiet,first=false){
    const b=this.beat
    const f={beat:b,u:movement(this.key,t,quiet),clock:quiet?1:t,home,h,sign,
      self:this.actor,light:lightOf(b),calm:quiet,stage:{first},actor:{...home,face:home,chest:home,id:this.actor,hidden:first},guards:[]}
    f.contact=workContact(f)
    return f
  }
  pose(under,over,art,q,t,quiet,width){
    if(!this.beat)return false
    const sign=q.x>width*.61?-1:1
    const f=this.frame(t,q.h,sign,q,quiet)
    const person=dancerPosition(art,q.x,q.y,q.h*actorScale(art),sign,f.beat,f.u,'actor',f.clock,f.contact)
    if(!person)return false
    f.actor=person
    shadow(under,q,q.h,.79)
    if(f.beat.family!=='battle')paintGround(under,f)
    drawDancer(over,person)
    if(this.key==='trial'){
      const k=quiet?.45:.42+sin(t*2.17+.41*sin(t))*.16
      haze(over,person.hand,q.h*.19,q.h*.14,'#cdacff',k)
    }
    return true
  }
}
