// Send real frames to WebCodecs. Some Windows display drivers accept a
// MediaRecorder canvas track but produce only a header. No DOM capture here.
import {Output,BufferTarget,CanvasSource,AudioBufferSource,MediaStreamAudioTrackSource,Mp4OutputFormat,WebMOutputFormat,
  canEncodeAudio,canEncodeVideo} from './reelWriter.js'
export async function writer(canvas,track){
  const ac=track?.getSettings()||{}, options={width:canvas.width,height:canvas.height,bitrate:9800000,hardwareAcceleration:'prefer-software',latencyMode:'realtime'}
  const has=async (v,a)=>await canEncodeVideo(v,options)&&(!track||await canEncodeAudio(a,{
    numberOfChannels:ac.channelCount||2,sampleRate:ac.sampleRate||48000,bitrate:160000}))
  const mp4=await has('avc','aac')
  if(!mp4&&!await has('vp8','opus'))throw Error('No supported codec')
  const target=new BufferTarget()
  const output=new Output({target,format:mp4?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat()})
  const frames=new CanvasSource(canvas,{codec:mp4?'avc':'vp8',bitrate:options.bitrate,hardwareAcceleration:'prefer-software',latencyMode:'realtime',keyFrameInterval:1.5})
  output.addVideoTrack(frames)
  let fault=null,recorded=0
  if(track){
    const audio=new MediaStreamAudioTrackSource(track,{codec:mp4?'aac':'opus',bitrate:160000},{timestampBase:'zero'})
    output.addAudioTrack(audio)
    audio.errorPromise.catch(e=>{fault=e})
  }
  try{await output.start()}catch(e){await output.cancel().catch(()=>{});throw e}
  const started=performance.now()
  let outstanding=0,last=-Infinity,flushed=false
  const pending=new Set()
  // Keep one 30 Hz clock on 60/90/120/144 Hz displays. Measuring each
  // interval from the previous accepted frame would accumulate refresh jitter.
  const period=1000/30
  let next=started
  const due=at=>!flushed&&!fault&&at>=next-1&&at-last>=21&&outstanding<3
  return {
    due,
    put(at=performance.now()){
      if(!due(at))return
      const time=(at-started)*.001
      next=(at-next>=period?at:next)+period
      last=at;outstanding++
      // add() takes the current canvas state now, even if the encoder has a queue.
      const op=frames.add(recorded++?time:0,1/30).catch(e=>{fault=e})
        .finally(()=>{outstanding--;pending.delete(op)})
      pending.add(op)
    },
    async finish(cancel=false){
      flushed=true
      if(cancel){await output.cancel().catch(()=>{});return}
      await Promise.all([...pending])
      if(!recorded||fault){await output.cancel().catch(()=>{});throw fault||Error('No frames')}
      await output.finalize()
      return new Blob([target.buffer],{type:mp4?'video/mp4':'video/webm'})
    }
  }
}

// Timeline export. One rendered frame per tick regardless of display refresh, GPU load,
// or encoder queue depth. Offline audio uses the same score clock as the choreography.
export async function encodeTimeline({canvas,take,mix,progress,signal}){
  const fps=30
  const {width,height}=canvas,bitrate=width*height>=1600000?14800000:8800000
  const av={width,height,bitrate,hardwareAcceleration:'prefer-software',latencyMode:'quality'}
  const supports=async (codec,audio)=>await canEncodeVideo(codec,av)&&(!mix||await canEncodeAudio(audio,
    {sampleRate:mix.sampleRate,numberOfChannels:mix.numberOfChannels,bitrate:160000}))
  const mp4=await supports('avc','aac')
  const codec=mp4?'avc':await supports('vp9','opus')?'vp9':await supports('vp8','opus')?'vp8':null
  if(!codec)throw Error('No supported codec')
  signal.throwIfAborted()
  const target=new BufferTarget(),output=new Output({target,format:mp4?
    new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat()})
  const frames=new CanvasSource(canvas,{codec,bitrate,hardwareAcceleration:av.hardwareAcceleration,
    latencyMode:av.latencyMode,keyFrameInterval:1.2})
  const audio=mix?new AudioBufferSource({codec:mp4?'aac':'opus',bitrate:160000}):null
  output.addVideoTrack(frames,{frameRate:fps})
  if(audio)output.addAudioTrack(audio)
  const count=Math.ceil(take.durationMs*fps/1000)
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  let failed=null,write
  try{
    await output.start()
    if(audio)write=audio.add(mix).then(()=>audio.close()).catch(e=>{failed=e})
    let yielded=performance.now()
    for(let i=0;i<count;i++){
      if(failed)throw failed
      signal.throwIfAborted()
      c.save()
      try{take.draw(c,i*1000/fps)}finally{c.restore()}
      await frames.add(i/fps,1/fps)
      if(i%3===0)progress((i+1)/count)
      // Yield even on a browser with fast synchronous canvas readback.
      if(performance.now()-yielded>22){
        await (globalThis.scheduler?.yield?.()||new Promise(resolve=>setTimeout(resolve,0)))
        yielded=performance.now()
      }
    }
    frames.close()
    await write
    if(failed)throw failed
    signal.throwIfAborted()
    await output.finalize()
    return new Blob([target.buffer],{type:mp4?'video/mp4':'video/webm'})
  }catch(e){
    await output.cancel().catch(()=>{})
    throw e
  }
}
