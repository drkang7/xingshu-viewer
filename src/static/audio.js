// A small plucked-string ensemble. No network resources, no audio until an explicit gesture.
import {S,on,active,toast} from './core.js'
let ctx,master,music,fx,delay,reverb,timer,step=0,air
const notes=[0,2,4,7,9,12,14,16,19,21]
const song=[0,3,5,4,2,3,1,0,3,4,6,8,7,5,3,2,0,1,3,4,5,3,2,0]
export const sound={enabled:false,music:.32,fx:.4}
function bus(level,target){
  const gain=ctx.createGain()
  gain.gain.value=level;gain.connect(target)
  return gain
}
function make(){
  ctx=new AudioContext({latencyHint:'playback'})
  const comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-20;comp.ratio.value=5;comp.connect(ctx.destination)
  master=bus(0,comp)
  music=bus(sound.music,master);fx=bus(sound.fx,master)
  delay=ctx.createDelay(2);delay.delayTime.value=.43
  const echo=bus(.19,delay);delay.connect(echo);delay.connect(bus(.27,master))
  music.connect(delay);fx.connect(delay)
  reverb=ctx.createConvolver()
  const tail=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.8),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
    const data=tail.getChannelData(ch)
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3
  }
  reverb.buffer=tail
  reverb.connect(bus(.32,master));fx.connect(reverb);music.connect(reverb)
  const wind=ctx.createBufferSource(),buf=ctx.createBuffer(1,ctx.sampleRate*7,ctx.sampleRate)
  const d=buf.getChannelData(0)
  let last=0
  for(let i=0;i<d.length;i++){last=.975*last+.025*(2*Math.random()-1);d[i]=last}
  wind.buffer=buf;wind.loop=true
  air=ctx.createBiquadFilter();air.type='bandpass';air.frequency.value=650;air.Q.value=.66
  wind.connect(air);air.connect(bus(.3,music));wind.start()
}
function pluck(base,when,level,len,target){
  const time=ctx.currentTime+when
  for(const [n,g] of [[1,1],[2.002,.31],[3.005,.13],[4.01,.05]]){
    const s=ctx.createOscillator(),gain=bus(0,target)
    s.type='sine';s.frequency.setValueAtTime(base*n*1.007,time)
    s.frequency.exponentialRampToValueAtTime(base*n,time+.17)
    gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(level*g,time+.021)
    gain.gain.exponentialRampToValueAtTime(.00001,time+len/Math.sqrt(n))
    s.connect(gain);s.start(time);s.stop(time+len+.1)
    s.onended=()=>{s.disconnect();gain.disconnect()}
  }
}
function loop(){
  clearTimeout(timer)
  if(!sound.enabled||document.hidden)return
  const root=S.phase==='night'?146.83:164.81,idx=song[step++%song.length]
  air.frequency.setTargetAtTime((active()==='sunken_port'?880:460)+Math.random()*220,ctx.currentTime,1.5)
  if(step%4===1)pluck(root*.5,0,.055,5,music)
  pluck(root*2**(notes[idx]/12),.04,.11,3.8,music)
  if(step%7===0)pluck(root*2**(notes[Math.min(9,idx+2)]/12),.42,.053,3,music)
  timer=setTimeout(loop,step%8===0?4800:step%3===0?2450:1380)
}
export function level(channel,v){
  sound[channel]=v
  if(ctx)(channel==='music'?music:fx).gain.setTargetAtTime(v,ctx.currentTime,.09)
}
export async function toggleSound(){
  try{
    if(!ctx)make()
    if(ctx.state!=='running')await ctx.resume()
    sound.enabled=!sound.enabled
    master.gain.setTargetAtTime(sound.enabled?.69:0,ctx.currentTime,.19)
    loop()
    if(!sound.enabled)setTimeout(()=>{if(!sound.enabled)ctx.suspend()},990)
    return true
  }catch{toast('当前浏览器暂未开放音景');return false}
}
on('sound',kind=>{
  if(!sound.enabled||document.hidden)return
  const seq={letter:[659,987],gift:[440,659,880],battle:[146,110],smoke:[92,69],break:[293,440,587,880],forge:[329,493,659],rift:[196,293,392]}[kind]||[440]
  seq.forEach((freq,i)=>pluck(freq,.18*i,.1,2.2,fx))
})
document.addEventListener('visibilitychange',()=>{
  if(!ctx||!sound.enabled)return
  if(document.hidden){ctx.suspend();clearTimeout(timer)}else ctx.resume().then(loop).catch(()=>{})
})
