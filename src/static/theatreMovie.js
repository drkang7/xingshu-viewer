// A shot rendered at a requested timestamp. It owns a camera, an optical
// plate and a small wind simulation. Live stage clocks and DOM stay untouched.
import {S,active,painting,zone,places,src,artReady,zones,nights} from './core.js'
import {interiors,interior,landscape} from './interior.js'
import {Breeze} from './breeze.js'
import {climate} from './effects.js'
import {glass,tintSky} from './theatreStage.js'
import {planMovie} from './theatre.js'
import {unit,phase} from './theatrePoses.js'

const keyOf=x=>typeof x==='string'?x:typeof x?.id==='string'?x.id:''
const worldZone=id=>!!id&&(zones.includes(id)||Object.hasOwn(S.world.zones||{},id))
const raw=x=>typeof x==='object'&&x?x:{}
const plate=id=>zones.includes(id)||interiors.includes(id)||id==='cave'
const times=['dawn','day','dusk','night']
function setting(event){
  const r=raw(event.result),data={...raw(event.ref),...raw(r.data||r)}
  const report=data.round_report||data.last_round||data.combat?.last_round||{}
  const walk=event.path==='move'||/^move($|_)/.test(event.kind||'')
  const dest=walk&&!event.failed&&!event.pending&&!event.body?.plan?keyOf(data.dest||event.body?.dest):''
  const destRoom=dest&&!worldZone(dest)?(S.world.places||[]).find(p=>p.id===dest):null
  const locations=[report.zone_id,report.zone,data.combat?.zone_id,data.zone_id,data.zone,data.location?.zone_id,
    destRoom?.zone_id,worldZone(dest)&&dest,event.zone_id,event.zone].map(keyOf).filter(Boolean)
  const loc=locations.find(id=>worldZone(id)||plate(id))||locations[0]
  const id=loc||active()
  const infos={...zone(id),...raw(data.zone),id}
  const sky=times.includes(event.sky_phase)?event.sky_phase:times.includes(S.phase)?S.phase:'day'
  const group=places(id)
  const here=id===S.zone
  const room=report.inside??data.zone?.inside??data.inside??destRoom?.id??
    (walk&&worldZone(dest)?'':event.inside??event.inside_id)
  const roomId=keyOf(room)||(room!==false&&dest.startsWith('pl_')?dest:'')
  let base=id
  if(roomId){
    const entry=group.find(v=>v.id===roomId)||S.detail.get(roomId)||
      {...raw(room),id:roomId,kind:room?.kind||data.inside_kind||event.inside_kind}
    base=interior(entry,id,group)
  }else if(!loc&&room==null)base=painting()
  else if(room==null&&here&&id===active()&&event.actor_id===S.me.id&&!event.at&&!event.created_at)base=painting()
  if(!plate(base))base=landscape(infos)
  const picture=sky==='night'&&nights.includes(base)?base+'_night':base
  return {base,picture,sky,protectedArea:base==='room_sanctuary',petals:S.petals}
}

async function backdrop({picture,base}){
  // Loading a film must not evict an in-flight live panorama from its LRU.
  const image=new Image()
  image.decoding='async'
  image.src=src(picture)
  try{await image.decode();return image}catch{
    if(picture!==base){
      image.src=src(base)
      await image.decode()
      return image
    }
    throw Error('事件所在地域的原画尚未就绪')
  }
}
const grades={
  day:'saturate(.98) contrast(1.025)',
  dawn:'saturate(.92) brightness(1.055) sepia(.1) hue-rotate(-9deg)',
  dusk:'saturate(1.19) brightness(.91) sepia(.21) hue-rotate(-16deg) contrast(1.05)',
  night:'saturate(1.03) brightness(.63) hue-rotate(14deg)'
}
function layer(w,h){
  const surface=document.createElement('canvas')
  surface.width=w;surface.height=h
  return surface.getContext('2d')
}
function plates(w,h,env,bg,frame){
  // Crop the actual painting without stretching it. Reserve overscan for
  // the moving camera, instead of magnifying a screenshot of the viewport.
  const iw=bg.naturalWidth,ih=bg.naturalHeight
  const cover=Math.max(w/iw,h/ih)
  const bw=Math.ceil(w*1.14),bh=Math.ceil(h*1.14)
  const bgScale=cover*1.14
  const back=layer(bw,bh),front=layer(w,h)
  if('filter' in back)back.filter=env.picture.endsWith('_night')?grades.day:grades[env.sky]||grades.day
  back.imageSmoothingQuality='high'
  back.drawImage(bg,(bw-iw*bgScale)/2,(bh-ih*bgScale)*.56,iw*bgScale,ih*bgScale)
  back.filter='none'
  tintSky(back,bw,bh,env.sky)
  if(frame){
    front.save()
    front.shadowColor='#0003';front.shadowOffsetY=6;front.shadowBlur=20
    const scale=Math.max(w/frame.naturalWidth,h/frame.naturalHeight)*1.024
    const fw=frame.naturalWidth*scale,fh=frame.naturalHeight*scale
    front.drawImage(frame,(w-fw)/2,0,fw,fh)
    front.restore()
  }
  glass(front,w,h,.85)
  return {back:back.canvas,front:front.canvas}
}

function renderer(plan,env,w,h,bg,frame){
  const {back,front}=plates(w,h,env,bg,frame)
  let ticks=0
  const atmosphere={phase:env.sky,painting:env.base,wind:new Breeze()}
  function seek(ms){
    // Fixed steps make a seek, a slow machine and a 60 Hz preview agree.
    const target=Math.round(ms*.09)+112
    if(target<ticks){atmosphere.wind=new Breeze();ticks=0}
    while(ticks<target){
      atmosphere.wind.advance(1/90,w,h,env.base,env.petals)
      ++ticks
    }
  }
  function draw(c,ms){
    const t=Math.max(0,Math.min(Number(ms)||0,plan.durationMs))
    const f=plan.sample(t),progress=unit(t/plan.durationMs)
    const approach=phase(progress,0,.69)
    const shoulder=Math.sin(Math.PI*progress)
    const drift=f.beat.family==='move'?-1:1
    const cam={dx:drift*.042*shoulder,dy:.012*approach}
    const zoom=1+f.lens+.021*approach
    const x=w*(.5+cam.dx*.46)-.5*zoom*back.width
    const y=h*(.5-.25*f.lens+cam.dy)-.5*zoom*back.height
    seek(t)
    c.save()
    try{
      c.setTransform(1,0,0,1,0,0)
      c.globalCompositeOperation='source-over';c.globalAlpha=1
      c.imageSmoothingEnabled=true
      if('filter' in c)c.filter='none'
      c.drawImage(back,x,y,back.width*zoom,back.height*zoom)
      climate(c,w,h,t/1000,cam,false,env.protectedArea,false,atmosphere)
      if(t>=plan.start&&t<plan.end)plan.paint(c,f)
      climate(c,w,h,t/1000,cam,true,env.protectedArea,false,atmosphere)
      c.drawImage(front,0,0)
      const close=phase(t,plan.durationMs-380,plan.durationMs)
      const open=1-phase(t,0,212)
      if(open||close){
        c.globalAlpha=Math.max(open,close)*.92
        c.fillStyle='#08111a';c.fillRect(0,0,w,h)
      }
    }finally{c.restore()}
    return true
  }
  function release(){
    back.width=back.height=front.width=front.height=1
    atmosphere.wind.leaves.length=0
  }
  return {draw,release}
}
export async function prepareMovie(event,artFor,{width=1280,height=720,cast,backdrop:plate}={}){
  const w=Math.round(width),h=Math.round(height)
  if(!event||!Number.isFinite(w+h)||w<=0||h<=0)throw Error('缺少事件或有效画幅')
  const scene=plate||setting(event)
  const wings=scene.base==='spirit_market'||scene.base==='central_plaza'
  const [plan,bg,frame]=await Promise.all([
    planMovie(event,artFor,w,h,cast),backdrop(scene),wings?artReady('sprays'):null
  ])
  let take=renderer(plan,scene,w,h,bg,frame)
  return {
    durationMs:plan.durationMs,cues:plan.cues,
    soundSetting:{base:scene.base,sky:scene.sky},
    draw(c,elapsedMs){return take?.draw(c,elapsedMs)??false},
    dispose(){take?.release();take=null}
  }
}
