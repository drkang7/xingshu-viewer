// Each original theme has a stereo body and a separately mixed attack layer.
// Matching sample positions keep ringing strings, plucks and drums in phase.
export const themes=Object.freeze({
  lantern:'花灯渡',range:'遥岫',stillness:'一灯入定',tempest:'破阵风'
})
const lively=new Set(['spirit_market','central_plaza','tea_house','lingxi_town','anvil_town',
  'cloud_step_town','west_courier_town','beiguan_post','ice_harbor_camp','alchemy_hall',
  'craft_valley','coral_market_isle','sunken_port','herb_garden'])
export function themeFor(id,phase,{fighting,meditating}={}){
  if(fighting)return 'tempest'
  if(meditating)return 'stillness'
  if(/^room_(?:rift|portal|wreck|bed_)/.test(id))return 'range'
  if(/^room_(?:venue|market|brook|inn)/.test(id)||lively.has(id))
    return phase==='night'?'stillness':'lantern'
  if(/^room_/.test(id)||phase==='night'&&['qingyun_gate','spirit_valley','star_observatory'].includes(id))return 'stillness'
  return 'range'
}

const axis=(ctx,target,value)=>{
  const n=ctx.createGain()
  n.gain.value=value
  n.connect(target)
  return n
}
const ramp=(param,value,time,tau)=>{
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(time)
  else param.cancelScheduledValues(time)
  param.setTargetAtTime(value,time,tau)
}
const home={lantern:.86,range:.78,stillness:.52,tempest:1.04}

export class Score {
  constructor(ctx,to,notify){
    this.ctx=ctx
    this.to=to
    this.notify=notify
    this.pending=new Map()
    this.pos=new Map()
    this.active=false
    this.title=''
    this.wanted=''
    this.base=''
    this.live=false
    this.encounter=false
  }
  follow(id,phase,conditions,enabled){
    if(!enabled){this.pause(false);return}
    if(!this.active||this.place!==id){
      this.encounter=false
      clearTimeout(this.endTimer)
    }
    this.place=id
    this.active=true
    this.live=conditions.fighting
    this.base=themeFor(id,phase,conditions)
    this.choose()
  }
  warm(value){
    if(!this.active||this.track?.key==='tempest'||!Array.isArray(value?.cues))return
    if(!value.cues.some(k=>['sword','claw','shield','hit'].includes(k)))return
    // The first hit can occur within one frame of the scene entering the queue.
    if(!this.preload){
      this.preload=this.fetch('tempest')
      this.preloadTimer=setTimeout(()=>{this.preload=null},6600)
    }
  }
  act(event){
    if(!this.active||!event||typeof event!=='object')return
    if(event.family==='battle'){
      const exit=event.mode==='end'||event.mode==='death'
      if(!exit||this.encounter||this.live){
        this.encounter=true
        clearTimeout(this.endTimer)
        this.endTimer=setTimeout(()=>{
          this.encounter=false
          this.choose()
        },exit?1350:6200)
        this.choose()
      }
    }
    const track=this.track
    if(!track||!event.family||event.family==='world')return
    const t=this.ctx.currentTime
    const intensity=track.key==='tempest'?1.25:track.key==='stillness'?.79:1.1
    ramp(track.pulse.gain,intensity,t,.10)
    track.pulse.gain.setTargetAtTime(home[track.key],t+1.25,1.05)
  }
  choose(){
    const key=this.encounter?'tempest':this.base
    if(!this.active||this.wanted===key)return
    clearTimeout(this.pickTimer)
    this.wanted=key
    if(this.track?.key===key)return
    const urgent=key==='tempest'
    const start=async()=>{
      const audio=await (urgent&&this.preload||this.fetch(key))
      // Rapid A → B → A transitions can share an unfinished decode for A.
      // Only its first still-relevant continuation may start a pair of stems.
      if(this.wanted!==key||!this.active||this.track?.key===key)return
      if(!audio){
        // Old local copies may be missing a bank. Keep the previous sound until another scene is chosen.
        if(!this.track)this.label('')
        return
      }
      if(urgent)this.releaseWarm()
      this.start(key,audio)
    }
    if(urgent||!this.track)start()
    else this.pickTimer=setTimeout(start,145)
  }
  async fetch(key){
    if(!Object.hasOwn(themes,key))return null
    if(this.pending.has(key))return this.pending.get(key)
    // Native-rate decoding saves roughly a third of the working set on a 48 kHz device.
    if(!this.decoder){
      try{this.decoder=new OfflineAudioContext(2,1,32000)}catch{this.decoder=this.ctx}
    }
    const load=async suffix=>{
      const r=await fetch('/static/audio/'+key+suffix+'.mp3',{mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer'})
      if(!r.ok)throw Error('曲目未载入')
      return this.decoder.decodeAudioData(await r.arrayBuffer())
    }
    const pending=Promise.all([load(''),load('-pulse')]).catch(()=>null).finally(()=>this.pending.delete(key))
    this.pending.set(key,pending)
    return pending
  }
  start(key,buffers){
    const ctx=this.ctx,t=ctx.currentTime+.018,urgent=key==='tempest'
    const duration=Math.min(...buffers.map(buffer=>buffer.duration))
    const group=axis(ctx,this.to,0),pulse=axis(ctx,group,home[key])
    const offset=urgent?0:(this.pos.get(key)||0)%duration
    let remaining=buffers.length
    const voices=buffers.map((buffer,i)=>{
      const source=ctx.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.loopEnd=duration
      source.connect(i?pulse:group)
      source.onended=()=>{
        source.disconnect()
        if(!--remaining){pulse.disconnect();group.disconnect()}
      }
      source.start(t,offset)
      return source
    })
    this.retire(t,urgent?.09:.46)
    group.gain.setTargetAtTime(urgent?.96:.9,t,urgent?.062:.56)
    this.track={key,group,pulse,voices,offset,t,duration}
    this.label(themes[key])
  }
  retire(t,tau){
    const old=this.track
    if(!old)return
    this.pos.set(old.key,(old.offset+Math.max(0,t-old.t))%old.duration)
    if(tau)ramp(old.group.gain,0,t,tau)
    for(const voice of old.voices)voice.stop(t+tau*6)
    this.track=null
  }
  label(v){
    if(v===this.title)return
    this.title=v
    this.notify(v)
  }
  releaseWarm(){
    clearTimeout(this.preloadTimer)
    this.preload=null
  }
  pause(hold){
    this.active=false
    this.encounter=false
    this.wanted=''
    clearTimeout(this.pickTimer)
    clearTimeout(this.endTimer)
    this.releaseWarm()
    if(!hold){
      this.retire(this.ctx.currentTime,.042)
      this.label('')
    }
  }
}
