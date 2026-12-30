// No network traffic or audio context until the listener turns sound on.
import {S,on,emit,local,painting,toast} from './core.js'
import {setMailTone} from './mailbox.js'
import {Soundscape,bus} from './soundscape.js'
import {Score,themeFor} from './soundScore.js'
import {soundScene} from './soundScene.js'

let ctx,master,output,stage,score,offTimer,toggling
const channels=['music','ambience','fx','ui']
const store='jing.sound.v1'
export const sound={enabled:false,music:.32,ambience:.26,fx:.4,ui:.32}
export const currentTheme=()=>sound.enabled&&sound.music>0?score?.title||'':''
// An offline take is already mixed to the listener's four channel levels.
// Audition it before the stereo ceiling without changing any saved level.
let preview,film
const fading=new Set()
const silent=()=>{}
function balance(){
  if(!sound.enabled||!stage?.active||document.hidden)return
  const target=film?.playing?0:preview?.016:.74
  master.gain.setTargetAtTime(target,ctx.currentTime,target<.74?.011:.105)
}
// The native video player owns the finished soundtrack, including deliberate
// silence. Keep the live scene out of it without touching the video file.
export function monitorRecording(video){
  film?.close()
  const take=film={playing:false,close,pause,switchSound}
  const events=['play','playing','pause','ended','emptied','error']
  let mutedHere=false
  function sync(){
    if(take!==film)return
    take.playing=!video.paused&&!video.ended&&!video.error
    if(take.playing&&document.hidden){pause();return}
    balance()
  }
  function switchSound(enabled){
    if(!enabled&&!video.muted){video.muted=true;mutedHere=true}
    else if(enabled&&mutedHere){video.muted=false;mutedHere=false}
    sync()
  }
  function pause(){
    video.pause()
    sync()
  }
  function close(){
    if(film!==take)return
    film=null
    for(const name of events)video.removeEventListener(name,sync)
    video.pause()
    balance()
  }
  for(const name of events)video.addEventListener(name,sync)
  switchSound(sound.enabled)
  return close
}
on('audioSwitch',enabled=>film?.switchSound(enabled))
function stopAuditions(){
  for(const take of fading)take.close(true)
}
export function audition(buffer,offsetSeconds=0,rate=1){
  if(!sound.enabled||!stage?.active||ctx?.state!=='running'||document.hidden||
     document.hasFocus?.()===false||!buffer?.duration||!Number.isFinite(offsetSeconds)||
     offsetSeconds>=buffer.duration||!Number.isFinite(rate)||rate<=0)return silent
  const start=Math.max(0,offsetSeconds),now=ctx.currentTime
  const length=(buffer.duration-start)/rate
  if(length<.006||!channels.some(c=>sound[c]>0))return silent
  let src,fade
  const take={close}
  function release(){
    if(preview!==take)return
    preview=null
    balance()
  }
  function cleanup(){
    release()
    fading.delete(take)
    src?.disconnect()
    fade?.disconnect()
  }
  function close(hard=false,ring=0){
    if(!fading.has(take)||!hard&&take.done)return
    take.done=true
    release()
    const at=ctx.currentTime
    if(hard){
      cleanup()
      src.stop()
    }else{
      const gain=fade.gain,cut=at+ring
      if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(cut)
      else gain.cancelScheduledValues(cut)
      gain.setTargetAtTime(0,cut,.008)
      src.stop(cut+.044)
      return Math.min(buffer.duration,start+(cut-now)*rate)
    }
  }
  try{
    src=ctx.createBufferSource()
    src.buffer=buffer
    src.playbackRate.value=rate
    fade=bus(ctx,0,output)
    src.connect(fade)
    src.onended=cleanup
    fade.gain.setValueAtTime(0,now)
    fade.gain.linearRampToValueAtTime(1,now+Math.min(.027,length*.25))
    fade.gain.setValueAtTime(1,now+length-Math.min(.06,length*.25))
    fade.gain.linearRampToValueAtTime(0,now+length)
    src.start(now,start)
    preview?.close()
    fading.add(take)
    preview=take
    balance()
    return (ring=0)=>close(false,ring)
  }catch{
    cleanup()
    return silent
  }
}
function stopPreviews(){
  stopAuditions()
  film?.pause()
}
on('reset',()=>{stopPreviews();stage?.cancelStage()})
// Let the last strike ring through a normal boundary between rounds.
on('stageEnd',event=>{if(event?.cancelled)stage?.cancelStage()})
window.addEventListener('blur',stopPreviews)
window.addEventListener('pagehide',stopPreviews)
// Explicit recording tap. This is a copy of the game's limited stereo mix,
// with no microphone, tab or device capture. Each caller owns its own tracks.
export function listenToStage(){
  if(!sound.enabled||!stage?.active||document.hidden||ctx?.state!=='running'||!ctx.createMediaStreamDestination)return null
  const masterOut=output
  let tap
  try{
    tap=ctx.createMediaStreamDestination()
    masterOut.connect(tap)
  }catch{
    for(const track of tap?.stream?.getTracks()||[])track.stop()
    return null
  }
  const stream=tap.stream
  return {stream,close(){
    if(!tap)return
    try{masterOut.disconnect(tap)}catch{}
    for(const track of stream.getTracks())track.stop()
    tap=null
  }}
}
const fraction=n=>Math.max(0,Math.min(1,n))
try{
  const prefs=JSON.parse(localStorage.getItem(store))
  for(const key of channels)if(Number.isFinite(prefs?.[key]))sound[key]=fraction(prefs[key])
}catch{}

function makeMix(ctx,settings,out){
  const comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-13
  comp.knee.value=8
  comp.ratio.value=6
  comp.attack.value=.004
  comp.release.value=.22
  // Leave quiet sounds untouched. Round off any coincident transients past -4 dBFS.
  const ceiling=ctx.createWaveShaper()
  ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
    const x=i/2048-1,a=Math.abs(x)
    return a<.63?x:Math.sign(x)*(.63+.29*Math.tanh((a-.63)/.29))
  })
  comp.connect(ceiling)
  ceiling.connect(out)
  const master=bus(ctx,0,comp)
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.65),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
    const data=impulse.getChannelData(ch)
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3
  }
  return {master,stage:new Soundscape(ctx,master,settings,impulse),output:ceiling}
}
function make(){
  ctx=new AudioContext({latencyHint:'interactive'})
  const mix=makeMix(ctx,sound,ctx.destination)
  master=mix.master
  stage=mix.stage
  output=mix.output
  score=new Score(ctx,stage.music,title=>emit('score',title))
}
// While stepping through adjacent chapters, only the decoded samples are
// reusable. A one-frame decoder must never pin a completed recording, its
// automation, or its audio graph. The viewer discards the shelf on exit.
function borrowSounds(track,shelf,rate){
  if(!shelf.library){
    const library=track.library
    library.ctx=ctx?.sampleRate===rate?ctx:new OfflineAudioContext(2,1,rate)
    if(stage?.ctx.sampleRate===rate)library.neighbor=stage.library
    shelf.library=library
  }
  track.library=shelf.library
}
function takeTheme(player,key,shelf){
  if(!shelf)return player.fetch(key)
  if(shelf.theme?.key===key)return shelf.theme.audio
  const playing=score?.track?.key===key&&score.track.voices.map(v=>v.buffer)
  const audio=playing?.length===2&&playing.every(Boolean)?Promise.resolve(playing):
    score?.pending.get(key)||player.fetch(key)
  shelf.theme={key,audio}
  audio.then(v=>{if(!v&&shelf.theme?.audio===audio)shelf.theme=null})
  return audio
}
// Render on a separate audio graph and fixed clock. No source or gain is
// connected to, paused on or borrowed from the presentation being watched.
export async function renderMovieSound({cues=[],durationMs,event,soundSetting,shelf,signal}={}){
  const settings={...sound}
  if(!settings.enabled||!channels.some(k=>settings[k]>0)||!Number.isFinite(durationMs)||durationMs<=0)return null
  const events=cues.filter(v=>v&&Number.isFinite(v.timeMs)&&v.timeMs>=0&&v.timeMs<durationMs)
    .sort((a,b)=>a.timeMs-b.timeMs)
  const rate=48000,seconds=durationMs/1000
  const ac=new OfflineAudioContext(2,Math.ceil(durationMs*48),rate)
  const edges=bus(ac,0,ac.destination)
  const mix=makeMix(ac,settings,edges)
  const track=mix.stage
  if(shelf)borrowSounds(track,shelf,rate)
  // The scene has already resolved nested rooms, arrival destinations and
  // historical daylight. Keep recordings on that shot even if the live
  // character moves while an action or background is still loading.
  const id=typeof soundSetting?.base==='string'&&soundSetting.base||
    typeof event?.zone_id==='string'&&event.zone_id||painting()
  const phase=[soundSetting?.sky,event?.sky_phase,event?.phase].find(p=>['dawn','day','dusk','night'].includes(p))||S.phase
  const scene=soundScene(id,phase)
  track.active=true
  track.scene=scene
  track.room.gain.value=scene.space
  mix.master.gain.value=.74
  // Fade the final stereo stream after the compressor and reverb as well.
  edges.gain.setValueAtTime(0,0)
  edges.gain.linearRampToValueAtTime(1,Math.min(.035,seconds*.10))
  edges.gain.setValueAtTime(1,seconds-Math.min(.52,seconds*.24))
  edges.gain.linearRampToValueAtTime(0,Math.max(.001,seconds-1/rate))
  const tasks=[]
  if(settings.ambience>0)tasks.push(track.change(scene.layers,phase,track.revision))
  if(settings.music>0){
    const fighting=events.some(c=>c.family==='battle')||event?.family==='battle'
    const meditating=events.some(c=>['rest','meditate','cultivate'].includes(c.mode))
    const key=themeFor(id,phase,{fighting,meditating})
    const score=new Score(ac,track.music,()=>{})
    tasks.push(takeTheme(score,key,shelf).then(data=>{if(data&&!signal?.aborted)score.start(key,data)}))
  }
  tasks.push(track.sequenceMovie(events))
  await Promise.all(tasks)
  if(signal?.aborted)return null
  return ac.startRendering()
}
function follow(){
  if(!stage?.active)return
  const id=painting()
  stage.follow(id,S.phase)
  const fighting=local()&&!!(S.d.combat||S.d.beast_ambush?.combat)
  score.follow(id,S.phase,{fighting,meditating:local()&&S.me.cult},sound.music>0)
}
function run(){
  if(!sound.enabled||document.hidden||stage.active)return
  clearTimeout(offTimer)
  stage.enable()
  balance()
  follow()
}
function pause(){
  stopAuditions()
  clearTimeout(offTimer)
  const hidden=document.hidden
  master.gain.setTargetAtTime(0,ctx.currentTime,.022)
  stage.pause(hidden?0:.026)
  score.pause(hidden)
  const suspend=()=>{if(!sound.enabled||document.hidden)ctx.suspend().catch(()=>{})}
  if(hidden)suspend()
  else offTimer=setTimeout(suspend,210)
}
export function level(channel,v){
  if(!channels.includes(channel)||!Number.isFinite(v))return
  sound[channel]=fraction(v)
  if(!channels.some(k=>sound[k]>0))stopAuditions()
  try{
    localStorage.setItem(store,JSON.stringify(Object.fromEntries(channels.map(k=>[k,sound[k]]))))
  }catch{}
  if(!stage)return
  stage.level(channel)
  if(channel==='ambience'||channel==='music')follow()
}
async function switchAudio(){
  try{
    if(sound.enabled){
      sound.enabled=false
      pause()
    }else{
      if(!stage)make()
      if(ctx.state!=='running')await ctx.resume()
      sound.enabled=true
      run()
    }
    return true
  }catch{
    sound.enabled=false
    toast('当前浏览器暂未开放音景')
    return false
  }
}
export function toggleSound(){
  toggling??=switchAudio().finally(()=>{toggling=null;emit('audioSwitch',sound.enabled)})
  return toggling
}
on('foley',value=>{score?.act(value);stage?.receive(value)})
on('foleyWarm',value=>{score?.warm(value);stage?.warm(value)})
on('sound',kind=>{
  // An overheard exchange can be visualised without an incoming direct
  // message. Reserve the two-note alert for the opt-in mailbox below.
  if(kind==='letter')stage?.receive({cue:'paper',family:'letter',mode:'room',gain:.38})
  else stage?.legacy(kind)
})
for(const event of ['ready','me','world','view','phase'])on(event,follow)
setMailTone(()=>{
  if(!stage?.active||preview||film?.playing||document.hidden||ctx.state!=='running')return false
  stage.receive('mail')
  return true
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)film?.pause()
  if(!stage||!sound.enabled)return
  if(document.hidden)pause()
  else ctx.resume().then(run).catch(()=>{})
})
