// Local scene captures only. Never request display, tab, microphone or camera access.
// The renderer provides the clean scene at the end of the frame, before DOM overlays.
import {S,h,btn,icon,on,emit,toast} from './core.js'
import * as scene from './scene.js'
import {battleOf,interruptsFilm} from './eventLedger.js'
import * as audio from './audio.js'

const stage=document.createElement('canvas')
const preview=h('dialog','reel-sheet'),content=h('div','reel-content'),foot=h('div','reel-tools')
const halt=btn('reel-stop','结束留影',()=>stop(),h('span','reel-light'),h('span','','留影中'))
halt.hidden=true
preview.setAttribute('aria-label','留影预览')
preview.append(content,foot)
document.body.append(halt,preview)
let run=null,generation=0,url='',reveal=null,releaseMix
const even=n=>Math.max(2,Math.floor(n/2)*2)
const fileLabel=()=>new Date(Date.now()+28800000).toISOString().slice(0,19).replaceAll('-','').replace('T','-').replaceAll(':','')
function cleanup(){
  releaseMix?.();releaseMix=null
  for(const el of content.querySelectorAll('video')){el.pause();el.removeAttribute('src');el.load()}
  content.replaceChildren();foot.replaceChildren()
  if(url){URL.revokeObjectURL(url);url=''}
  reveal=null
}
// A still from this take lets the player save immediately without needing
// the graphics driver to present a decoded video frame over the live scene.
function still(source){
  if(!source.width||!source.height)return
  try{
    const picture=document.createElement('canvas')
    const k=Math.min(1,1280/Math.max(source.width,source.height))
    picture.width=Math.round(k*source.width);picture.height=Math.round(k*source.height)
    picture.getContext('2d',{alpha:false}).drawImage(source,0,0,picture.width,picture.height)
    return picture
  }catch{return undefined}
}
function cover(video,picture){
  const start=btn('reel-cover','播放这段留影',()=>{
    if(!preview.open||!content.contains(video))return
    video.play().catch(()=>{
      if(preview.open&&content.contains(start)&&video.paused)toast('浏览器未能播放，可存到本机观看。')
    })
  },picture,h('span','',icon('play',22),'播放留影'))
  video.hidden=true
  function showPlayer(){
    if(!preview.open||!content.contains(video)){video.pause();return}
    const focus=document.activeElement===start
    video.hidden=false
    start.remove()
    if(focus)video.focus({preventScroll:true})
    video.removeEventListener('playing',showPlayer)
  }
  video.addEventListener('playing',showPlayer)
  content.append(start)
}
function openPreview(){
  if(preview.open||!url)return
  reveal=null;halt.hidden=true;preview.showModal()
}
function park(){
  content.querySelector('video')?.pause()
  reveal=openPreview
  if(preview.open)preview.close()
  halt.lastChild.textContent='查看留影'
  halt.setAttribute('aria-label','查看留影')
  halt.classList.add('reel-ready');halt.hidden=false
}
function show(blob,label,picture){
  cleanup()
  if(!blob||blob.size<1500){toast('没有录到可用画面，请重试。');return}
  const photo=blob.type.startsWith('image/'),ext=photo?'png':blob.type.includes('mp4')?'mp4':'webm'
  const file='星枢留影-'+fileLabel()+'.'+ext
  url=URL.createObjectURL(blob)
  const visual=h(photo?'img':'video')
  if(!photo){visual.controls=true;visual.playsInline=true;visual.loop=true;visual.preload=picture?'metadata':'auto';visual.setAttribute('aria-label','留影播放器')}
  else visual.alt='本机实景留影'
  if(!photo&&picture)cover(visual,picture)
  visual.src=url;content.append(visual)
  if(!photo)releaseMix=audio.monitorRecording(visual)
  const save=h('a','passportBtn preferred','存到本机')
  save.href=url;save.download=file
  foot.append(h('span','','星枢留影',h('small','',label+' · '+ext.toUpperCase()+' · '+(blob.size/1048576).toFixed(1)+' MB')),save)
  const clip=new File([blob],file,{type:blob.type.split(';')[0]})
  if(navigator.canShare?.({files:[clip]})){
    foot.append(btn('passportBtn','系统分享',async()=>{
      try{await navigator.share({files:[clip]})}
      catch(e){if(e.name!=='AbortError')toast('请先存到本机再分享。')}
    }))
  }
  foot.append(btn('passportBtn','关闭留影预览',()=>preview.close(),'关闭'))
  // Don't cover a battle, a new review or incoming mail to show a recording.
  if((battleOf(S.d)&&!S.demo)||S.postOpen||S.playOpen||document.hidden||document.querySelector('dialog[open]'))park()
  else openPreview()
}
function discard(){
  ++generation
  if(run)stop(true)
  if(preview.open)preview.close()
  halt.hidden=true;cleanup()
}
preview.addEventListener('close',()=>{if(!preview.open&&!reveal)cleanup()})
on('me',({previous}={})=>{
  if(!preview.open||S.demo)return
  const battle=battleOf(S.d),prior=battleOf(previous)
  if(battle&&(!prior||prior.id!==battle.id||prior.round!==battle.round))park()
})
function liveContact(e){
  if(preview.open&&!S.demo&&interruptsFilm(e,S.me?.id))park()
}
on('event',liveContact)
on('battleData',({events,live})=>{
  if(preview.open&&document.hidden&&live)for(const e of events)liveContact(e)
})
preview.addEventListener('click',e=>{if(e.target===preview)preview.close()})
preview.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.key.toLowerCase()!=='v'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  e.preventDefault()
  if(!e.repeat)audio.toggleSound()
})
function formats(hasAudio){
  return (hasAudio?['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/mp4;codecs=avc1.42E02A,mp4a.40.2']:
    ['video/webm;codecs=vp8','video/webm;codecs=vp9','video/mp4;codecs=avc1.42E02A'])
    .concat(['video/webm','video/mp4']).filter(f=>MediaRecorder.isTypeSupported(f))
}
function endStreams(r){
  for(const track of r.stream?.getTracks()||[])track.stop()
  r.sound?.close();r.sound=null
}
function finish(r){
  endStreams(r)
  if(r.gen!==generation||r.cancelled)return
  const type=r.parts[0]?.type||r.recorder.mimeType
  const blob=new Blob(r.parts,{type})
  show(blob,(r.audio?'游戏音景':'静音')+' · '+r.W+'×'+r.H,r.picture)
}
function stop(abort=false){
  if(!run){
    if(reveal){halt.hidden=true;reveal()}
    return
  }
  const r=run;run=null
  halt.hidden=true;delete halt.dataset.running;r.cancelled=abort
  clearTimeout(r.limit);clearInterval(r.clock);clearTimeout(r.tail)
  if(r.job){
    r.job.abort();halt.classList.remove('reel-crafting')
    halt.style.removeProperty('--progress');return
  }
  r.off?.()
  if(!abort&&!r.photo&&r.frames)r.picture=still(stage)
  if(r.encoder){
    r.encoder.finish(abort).then(blob=>{
      if(!abort&&generation===r.gen)show(blob,(r.audio?'游戏音景':'静音')+' · '+r.W+'×'+r.H,r.picture)
    }).catch(()=>{if(generation===r.gen)toast('未能完成编码，请重试或改用截帧。')}).finally(()=>endStreams(r))
  }else if(r.recorder){
    if(r.recorder.state!=='inactive')try{r.recorder.stop()}catch{endStreams(r)}
    // This is the final stage frame, not a wall-clock sample.
  }else if(r.photo&&r.frames&&!abort){
    const size=stage.width+'×'+stage.height
    stage.toBlob(blob=>{if(generation===r.gen)show(blob,size)},'image/png')
  }else{
    endStreams(r)
    if(!abort)toast(r.ready?'没有录到可用画面。':'留影已取消。')
  }
}
async function prepare(r){
  r.W=stage.width;r.H=stage.height
  if(window.VideoEncoder&&(!audio.sound.enabled||window.AudioEncoder&&window.MediaStreamTrackProcessor)){
    try{
      const {writer}=await import('./reelCodec.js')
      if(run!==r)return
      r.sound=audio.listenToStage?.()||null
      const track=r.sound?.stream.getAudioTracks()[0]
      r.audio=!!track
      r.encoder=await writer(stage,track)
      if(run!==r){await r.encoder.finish(true);endStreams(r);return}
    }catch{
      endStreams(r)
    }
  }
  if(run!==r)return
  if(!r.encoder)record(r)
  halt.classList.remove('reel-preparing');halt.lastChild.textContent='结束留影 · 0s'
  clearTimeout(r.limit);r.limit=setTimeout(()=>stop(),r.event?16000:30000)
  r.ready=true;r.began=performance.now()
  // Wait for the movie track before starting the replay, so even the wind-up is kept.
  if(r.event)scene.play(r.event,true)
}
function record(r){
  r.stream=stage.captureStream(0)
  const track=r.stream.getVideoTracks()[0]
  if(typeof track.requestFrame==='function')r.sample=()=>track.requestFrame()
  else{track.stop();r.stream=stage.captureStream(30)}
  r.sound=audio.listenToStage?.()||null
  for(const track of r.sound?.stream.getAudioTracks()||[])r.stream.addTrack(track)
  r.audio=r.stream.getAudioTracks().length>0
  for(const mimeType of formats(r.audio).concat([''])){
    try{
      const rec=new MediaRecorder(r.stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:9800000,audioBitsPerSecond:160000})
      rec.ondataavailable=e=>{if(e.data.size>0)r.parts.push(e.data)}
      rec.onstop=()=>finish(r)
      rec.onerror=()=>{if(run===r){stop(true);toast('浏览器未能录制短片，请改用截帧。')}}
      rec.start()
      r.recorder=rec
      return
    }catch{}
  }
  throw Error('media')
}
async function reprise(event){
  const r={gen:++generation,job:new AbortController(),event,first:!!S.first}
  const signal=r.job.signal
  run=r
  halt.hidden=false;halt.classList.remove('reel-ready','reel-preparing')
  halt.setAttribute('aria-label','取消制作留影');halt.classList.add('reel-crafting')
  halt.lastChild.textContent='准备场景 · 取消'
  halt.style.setProperty('--progress','0%')
  const width=(navigator.deviceMemory&&navigator.deviceMemory<=4)||matchMedia('(max-width:600px)').matches?1280:1920
  const height=width*9/16
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  let movie,picture
  const reset=()=>{
    if(run!==r)return
    halt.hidden=true;halt.classList.remove('reel-crafting')
    halt.style.removeProperty('--progress');run=null
  }
  try{
    const {encodeTimeline}=await import('./reelCodec.js')
    signal.throwIfAborted()
    movie=await scene.takeMovie(event,{width,height,first:r.first})
    signal.throwIfAborted()
    if(!movie?.durationMs)throw Error('Missing scene')
    halt.lastChild.textContent='编排声轨 · 取消'
    const mix=audio.sound.enabled?await audio.renderMovieSound({
      event,cues:movie.cues,durationMs:movie.durationMs,soundSetting:movie.soundSetting}):null
    signal.throwIfAborted()
    const blob=await encodeTimeline({canvas,take:movie,mix,signal,progress:n=>{
      // A submitted frame can finish after cancellation and a new export.
      if(run!==r||signal.aborted)return
      if(!picture&&n>=.52)picture=still(canvas)
      const pct=Math.round(n*100)
      halt.style.setProperty('--progress',pct+'%')
      halt.lastChild.textContent='制作留影 '+pct+'% · 取消'
    }})
    signal.throwIfAborted()
    if(run!==r)return
    reset()
    show(blob,(movie.first?'第一视角 · ':r.first?'全景 · ':'')+(mix?'游戏音景':'静音')+' · '+width+'×'+height+' · 30 帧/秒',picture)
  }catch{
    if(signal.aborted||run!==r)return
    reset()
    toast('本机无法逐帧输出，改为实时录制。')
    begin({event,liveOnly:true})
  }finally{
    movie?.dispose?.()
    canvas.width=canvas.height=1
    reset()
  }
}
function begin({photo=false,event,liveOnly=false}={}){
  if(run){stop();return}
  if(reveal){halt.hidden=true;reveal();return}
  if(document.hidden||!scene.observeStage)return toast('请在实景就绪后重试。')
  if(!photo&&!window.VideoEncoder&&(!stage.captureStream||!window.MediaRecorder))return toast('这个浏览器仅支持截帧。')
  if(event&&!liveOnly&&window.VideoEncoder&&scene.takeMovie&&(!audio.sound.enabled||window.AudioEncoder&&audio.renderMovieSound)){
    reprise(event)
    return
  }
  const r={gen:++generation,photo,event,parts:[],frames:0,began:performance.now(),startSeen:false}
  const ctx=stage.getContext('2d',{alpha:false})
  run=r
  if(!photo){
    halt.hidden=false
    halt.classList.remove('reel-ready')
    halt.setAttribute('aria-label','结束留影')
    halt.classList.add('reel-preparing');halt.lastChild.textContent='准备留影 · 取消'
    r.clock=setInterval(()=>{
      if(!r.ready)return
      halt.lastChild.textContent='结束留影 · '+Math.floor((performance.now()-r.began)/1000)+'s'
    },500)
  }
  r.limit=setTimeout(()=>stop(),photo?4600:event?16000:30000)
  r.off=scene.observeStage((canvas,seconds,at)=>{
    if(run!==r||!canvas.width||!canvas.height)return
    const W=canvas.width,H=canvas.height
    if(!r.preparing){
      r.preparing=true
      const k=photo?1:Math.min(1,1920/Math.max(W,H),1080/Math.min(W,H))
      stage.width=even(W*k);stage.height=even(H*k)
      ctx.imageSmoothingQuality='medium'
      if(!photo)prepare(r).catch(()=>{if(run===r){stop(true);toast('浏览器未能录制短片，请改用截帧。')}})
    }
    if(!photo&&!r.ready)return
    if(stage.width===W&&stage.height===H)ctx.drawImage(canvas,0,0)
    else{
      const k=Math.min(stage.width/W,stage.height/H)
      ctx.fillStyle='#07151c';ctx.fillRect(0,0,stage.width,stage.height)
      ctx.drawImage(canvas,(stage.width-W*k)/2,(stage.height-H*k)/2,W*k,H*k)
    }
    r.encoder?.put(at)
    r.sample?.()
    r.frames++
    if(photo){stop();return}
    halt.dataset.running='1'
    if(r.event&&!r.startSeen&&performance.now()-r.began>5300)stop()
  },at=>!r.preparing||r.ready&&(!r.encoder?.due||r.encoder.due(at)))
  if(S.panel&&!photo)emit('closeAll')
}
// Only the live capture fallback follows stage boundaries. A separate
// frame-by-frame export can outlast any number of unrelated replays.
on('stageStart',e=>{
  if(!e.replay||!run?.event||run.job||!run.ready)return
  clearTimeout(run.tail);run.startSeen=true
})
on('stageEnd',e=>{
  const r=run
  if(!e.replay||!r?.startSeen)return
  clearTimeout(r.tail)
  r.tail=setTimeout(()=>{if(run===r)stop()},470)
})
on('reel',begin)
on('reset',discard)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run&&!run.job)stop()})
window.addEventListener('pagehide',discard)
export function photoTools(){
  const box=h('div','photoTools',btn('chip','存一张实景留影',()=>begin({photo:true}),'实景截帧'),
    btn('chip','录制实景短片',()=>begin(),'录短片'),h('small','','最多 30 秒 · 仅收录画面与已开启的游戏音景'))
  return box
}
export function reelButton(event){
  return btn('reel-action','将回演录为本机短片，跟随实景视角。无本人动作时使用全景。',()=>begin({event}),icon('download',14),h('span','','留影'))
}
