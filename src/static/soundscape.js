import {beds,samples} from './soundBank.js'
import {soundScene,cueFor} from './soundScene.js'

const files=new Set([...beds,...Object.values(samples).map(x=>x[0])])
const number=(n,def=0)=>Number.isFinite(n)?n:def
const bound=(x,a,b)=>Math.min(b,Math.max(a,x))
// Trim only the measured lead-in on stage cues. The bundled Sound
// takes contain up to 168 ms of room between a cut and the transient.
// Keep the original bank boundaries for navigation and ambient audio.
const trimMs={
  sword:[64,70,81],hit:[24,12],shield:[1,23],miss:[48,48],claw:[18,27],
  wind:[0,158],step:[26,22,11,24,9,35],metal:[9,15,12,9],pick:[9,12,4],
  boards:[15,18,48],soil:[48,20,42],leaves:[138,0,58],harvestbell:[87],
  bottle:[9],wood:[6,15,12],steelHit:[18,3],crash:[37],gustHit:[24],
  frostHit:[18,0],flareHit:[36],bramble:[15],thunder:[35],coin:[24,9],
  ink:[45,100],slip:[29,73],swoop:[20,99],gust:[170,43],flame:[117,14]
}
export function stageCut(cue,index,slice,event){
  if(!event.staged||event.family==='letter'||event.family==='move')return slice
  const leading=(trimMs[cue]?.[index]||0)*.001
  const length=slice[1]-leading
  return [slice[0]+leading,event.bow?Math.min(.369,length):length]
}
const footsteps=new Set(['step','soil','boards','shore'])
const quiet=new Set([...footsteps,'select','page','paper','leaves','water','wood','close','slip','ink','sleeve','sip'])
const power=new Set(['drum','crash','spirit','tremor','thunder','portal','claw','swoop','frostHit','steelHit','flareHit','surge'])
const uiPriority={select:0,close:1,open:2,page:2,bag:3,coin:3,map:3,link:3,travel:4,confirm:5,error:6,mail:7,gift:7}
const legacy={letter:'mail',gift:'gift',smoke:'crash',break:'spirit',forge:'metal',rift:'portal',battle:'drum',wind:'wind'}
const hasSample=k=>typeof k==='string'&&Object.hasOwn(samples,k)
const levelOf=(n,d=1)=>bound(number(n,d),0,1)

export function bus(ctx,gain,to){
  const node=ctx.createGain()
  node.gain.value=gain
  if(to)node.connect(to)
  return node
}
function smooth(param,value,now,tau){
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now)
  else param.cancelScheduledValues(now)
  param.setTargetAtTime(value,now,tau)
}

// Names are resolved exclusively from the bundled registry. The game never provides a URL.
// Decode each action bank once and keep only the three most recently used landscapes in cache.
class Library {
  constructor(ctx){
    this.ctx=ctx
    this.ready=new Map()
    this.pending=new Map()
    this.retry=new Map()
  }
  load(key){
    if(!files.has(key))return Promise.resolve(null)
    if(this.ready.has(key)){
      const value=this.ready.get(key)
      this.ready.delete(key)
      this.ready.set(key,value)
      return Promise.resolve(value)
    }
    if(this.pending.has(key))return this.pending.get(key)
    // An open review borrows already decoded live samples without changing
    // live eviction order, scene placement or gain.
    if(this.neighbor?.ready.has(key))return Promise.resolve(this.neighbor.ready.get(key))
    if(this.neighbor?.pending.has(key))return this.neighbor.pending.get(key)
    if(this.retry.get(key)>performance.now())return Promise.resolve(null)
    const job=fetch('/static/audio/'+key+'.mp3',{mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer'})
      .then(r=>{if(!r.ok)throw Error('音景资源未载入');return r.arrayBuffer()})
      .then(data=>this.ctx.decodeAudioData(data))
      .then(buffer=>{
        this.ready.set(key,buffer)
        const scenes=[...this.ready.keys()].filter(x=>beds.includes(x))
        if(scenes.length>(this.neighbor?4:3))this.ready.delete(scenes[0])
        this.retry.delete(key)
        return buffer
      })
      .catch(()=>{this.retry.set(key,performance.now()+8000);return null})
      .finally(()=>this.pending.delete(key))
    this.pending.set(key,job)
    return job
  }
}

export class Soundscape {
  constructor(ctx,master,settings,impulse){
    this.ctx=ctx
    this.settings=settings
    this.library=new Library(ctx)
    this.active=false
    this.epoch=0
    this.revision=0
    this.scene=soundScene('')
    this.gains={}
    for(const key of ['music','ambience','fx','ui'])this.gains[key]=bus(ctx,settings[key],master)
    this.music=bus(ctx,1,this.gains.music)
    this.atmosphere=bus(ctx,1,this.gains.ambience)
    this.wet=ctx.createConvolver()
    this.impulse=impulse
    this.wet.buffer=impulse
    this.wet.connect(this.gains.fx)
    this.room=bus(ctx,.12,this.wet)
    this.tracks=new Map()
    this.voices=new Map()
    this.last=new Map()
    this.sequence=new Map()
    this.signature=''
  }
  enable(){
    if(!this.wet.buffer)this.wet.buffer=this.impulse
    this.active=true
    if(this.settings.ui>0)this.library.load('jade')
  }
  stopVoices(stageOnly,delay){
    const now=this.ctx.currentTime
    for(const [source,{gain,staged}] of this.voices){
      if(stageOnly&&!staged)continue
      // A quick unmute can beat the master fade. Quiet each outgoing
      // source independently so it cannot come back with the new scene.
      if(delay>0)smooth(gain,0,now,.004)
      source.stop(now+delay)
      this.voices.delete(source)
    }
  }
  cancelStage(){
    // A pending decode belongs to the specific cue request, not its bank.
    // Leave other users of that bank (room chatter, mail, UI) uninterrupted.
    for(const [cue,request] of this.last)if(request.staged)this.last.delete(cue)
    this.stopVoices(true,.026)
  }
  pause(delay=0){
    this.active=false
    this.epoch++
    this.revision++
    clearTimeout(this.sceneTimer)
    clearTimeout(this.uiTimer)
    this.request=null
    this.last.clear()
    this.readUntil=0
    this.stopVoices(false,delay)
    // A suspended context would otherwise replay the old reverberation
    // on return. Only a global mute or hidden page clears the shared room.
    this.wet.buffer=null
    this.signature=''
    const now=this.ctx.currentTime
    smooth(this.music.gain,1,now,.04)
    smooth(this.atmosphere.gain,1,now,.04)
  }
  level(key){
    if(Object.hasOwn(this.gains,key))
      smooth(this.gains[key].gain,this.settings[key],this.ctx.currentTime,.055)
    if(key==='fx'&&!this.settings.fx)this.cancelStage()
    if(key==='ui'&&this.active&&this.settings.ui>0)this.library.load('jade')
  }
  follow(id,phase){
    if(!this.active)return
    const next=soundScene(id,phase)
    this.scene=next
    const desired=this.settings.ambience>0?next.layers:[]
    const key=JSON.stringify([desired,phase,next.space])
    if(key===this.signature)return
    this.signature=key
    smooth(this.room.gain,next.space,this.ctx.currentTime,.22)
    // A map drag may pass several places. Only request the settled view.
    clearTimeout(this.sceneTimer)
    const at=++this.revision
    this.sceneTimer=setTimeout(()=>this.change(desired,phase,at),this.tracks.size?120:0)
  }
  async change(layers,phase,at){
    const available=await Promise.all(layers.map(([name])=>this.tracks.get(name)?.source.buffer||this.library.load(name)))
    if(!this.active||at!==this.revision)return
    const ctx=this.ctx,now=ctx.currentTime
    const targets=new Map(layers)
    // An optional sound can be absent during a partial update. Retry on the next normal refresh.
    if(available.some(v=>!v))this.signature=''
    for(const [name,t] of this.tracks){
      if(targets.has(name))continue
      smooth(t.gain.gain,0,now,.24)
      t.source.stop(now+1.6)
      this.tracks.delete(name)
    }
    const energy=Math.max(1,Math.hypot(...targets.values()))
    layers.forEach(([name,amount],i)=>{
      if(!available[i])return
      let t=this.tracks.get(name)
      if(!t){
        const source=ctx.createBufferSource(),gain=bus(ctx,0,this.atmosphere)
        source.buffer=available[i]
        source.loop=true
        source.connect(gain)
        source.onended=()=>{source.disconnect();gain.disconnect()}
        // Independent starts and loop lengths keep the beds from repeating as one short phrase.
        source.start(now,Math.random()*available[i].duration)
        t={source,gain}
        this.tracks.set(name,t)
      }
      const pitch=phase==='night'?.956:phase==='dawn'?1.032:phase==='dusk'?.979:1
      smooth(t.source.playbackRate,pitch*(i?.984:1),now,1.54)
      smooth(t.gain.gain,amount/energy,now,.35)
    })
  }
  warm(value){
    if(!this.active||this.settings.fx<=0||!Array.isArray(value?.cues))return
    const seen=new Set()
    const tags=Array.isArray(value.tags)&&value.tags.length?value.tags:[{}]
    for(const cue of value.cues)if(hasSample(cue)){
      for(const tag of tags){
        const key=cueFor({...tag,cue,pet:value.pet,beast:value.beast},this.scene.ground)
        if(hasSample(key))seen.add(samples[key][0])
        if(cue==='step'&&['in','out'].includes(tag?.mode))seen.add('tales')
      }
    }
    for(const bank of seen)this.library.load(bank)
  }
  legacy(kind){
    if(!Object.hasOwn(legacy,kind))return
    this.play({cue:legacy[kind],gain:.58})
  }
  receive(value){
    if(!this.active)return
    if(typeof value!=='string')return this.play(value)
    if(!hasSample(value))return
    if(!Object.hasOwn(uiPriority,value))return this.play({cue:value})
    if(this.settings.ui<=0)return
    // A click can synchronously emit both the button event and the opened panel.
    // Prefer the most informative accent. Animation events take a separate immediate path.
    if(this.request&&uiPriority[this.request]>uiPriority[value])return
    this.request=value
    clearTimeout(this.uiTimer)
    this.uiTimer=setTimeout(()=>{
      const cue=this.request
      this.request=null
      this.play({cue},'ui')
    },22)
  }
  duck(amount,hold,now=this.ctx.currentTime,read=false){
    if(read)this.readUntil=now+2.7
    if(now<this.readUntil){
      amount=Math.max(.39,amount)
      hold=Math.max(hold,this.readUntil-now)
    }
    for(const [gain,factor] of [[this.music.gain,1],[this.atmosphere.gain,.76]]){
      smooth(gain,1-amount*factor,now,read?.096:.024)
      gain.setTargetAtTime(1,now+hold,read?.54:.29)
    }
  }
  async sequenceMovie(events){
    const channel=e=>e.channel==='ui'||(!e.family&&Object.hasOwn(uiPriority,e.cue))?'ui':'fx'
    const resolve=e=>cueFor(e,this.scene.ground)
    const active=events.filter(e=>this.settings[channel(e)]>0&&hasSample(resolve(e)))
    const banks=new Set(active.map(e=>samples[resolve(e)][0]))
    if(active.some(e=>e.cue==='step'&&['in','out'].includes(e.mode)))banks.add('tales')
    await Promise.all([...banks].map(name=>this.library.load(name)))
    this.ends=new Map()
    for(const event of active)await this.play(event,channel(event),event.timeMs)
  }
  async play(value,channel='fx',clock){
    if(!this.active||!value||!hasSample(value.cue)||this.settings[channel]<=0)return
    const movie=clock!=null,now=movie?clock:performance.now(),epoch=this.epoch,ui=channel==='ui'
    const since=k=>now-(this.last.get(k)?.at??-Infinity)
    const doorway=value.cue==='step'&&['in','out'].includes(value.mode)&&since('gate')>1650
    const cue=doorway?'gate':cueFor(value,this.scene.ground)
    if(!hasSample(cue))return
    const companion=value.cue==='familiar'
    const gap=cue==='mail'?900:cue==='travel'?640:ui?80:power.has(cue)?195:footsteps.has(cue)?62:45
    if(since(cue)<gap||value.family==='letter'&&since('mail')<950||companion&&since('pet')<3100)return
    const gain=levelOf(value.gain)
    if(!gain)return
    const request={at:now,staged:!movie&&!!value.staged}
    this.last.set(cue,request)
    if(companion)this.last.set('pet',request)
    const [name,...slices]=samples[cue]
    const audio=await this.library.load(name)
    if(!audio||!this.active||epoch!==this.epoch||this.settings[channel]<=0)return
    // Never play a late burst after an inactive tab, slow first decode or missed frame.
    if(!movie&&(performance.now()-now>(ui?420:265)||this.last.get(cue)!==request))return
    const n=this.sequence.get(cue)||0
    this.sequence.set(cue,(n+1)%slices.length)
    const [offset,duration]=stageCut(cue,n,slices[n],value)
    let rate=ui?1:.961+Math.random()*.078, volume=gain
    if(value.bow)rate*=1.29
    if(footsteps.has(cue)){
      const softer=['snow','sand','earth'].includes(this.scene.ground)
      rate*=softer?.9:this.scene.ground==='wood'?1.07:1
      volume*=since('travel')<1800?.58:softer?.79:.91
    }
    if(cue==='swoop'||cue==='strike'||cue==='spark')volume*=.81
    if(cue==='chirp'||cue==='curious')volume*=.85
    // A quiet companion beside the road should still be audible through a
    // breakthrough swell or ambush. Keep it below the cast itself.
    if(companion&&['battle','break'].includes(value.family))volume*=cue==='mew'?1.52:1.28
    if(cue==='gate'&&value.mode==='out')rate*=.90
    if(value.family==='letter'&&value.mode==='room')volume*=.68
    if(value.mode==='bottleneck')rate*=.85
    if(value.mode==='death')rate*=.77
    if(value.family==='world')volume*=.64
    const ctx=this.ctx,time=(movie?now/1000:ctx.currentTime)+.003
    if(movie)for(const [voice,end] of this.ends){
      if(end>time)continue
      this.ends.delete(voice)
      this.voices.delete(voice)
    }
    if(this.voices.size>=10&&quiet.has(cue))return
    if(this.voices.size>=12){
      const first=this.voices.keys().next().value
      first.stop(time+.015)
      this.voices.delete(first)
    }
    const source=ctx.createBufferSource(),g=ctx.createGain()
    source.buffer=audio
    source.playbackRate.value=rate
    source.connect(g)
    const pan=bound(number(value.pan),-.88,.88)
    const p=pan&&ctx.createStereoPanner?ctx.createStereoPanner():null
    if(p){g.connect(p);p.pan.value=pan}
    const output=p||g
    output.connect(this.gains[channel])
    if(!ui)output.connect(this.room)
    const strength=power.has(cue)?1:quiet.has(cue)||companion?0:ui?.2:.5
    const reading=value.family==='letter'||cue==='mail'||ui&&cue==='page'
    if(reading||strength>0)this.duck(strength*.49*gain,Math.min(.8,duration*.63),time,reading)
    const end=time+duration/rate
    if(movie)this.ends.set(source,end)
    g.gain.setValueAtTime(0,time)
    g.gain.linearRampToValueAtTime(volume,time+.002)
    g.gain.setValueAtTime(volume,end-(value.bow?.104:.017))
    g.gain.linearRampToValueAtTime(0,end)
    this.voices.set(source,{gain:g.gain,staged:request.staged})
    source.onended=()=>{
      this.voices.delete(source)
      source.disconnect()
      g.disconnect()
      p?.disconnect()
    }
    source.start(time,offset,duration)
    source.stop(end+.004)
  }
}
