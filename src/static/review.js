// Scrubbing a reconstruction never moves the live camera or resubmits a game action.
import {S,h,btn,icon,on,emit,stamp,where,toast,limit,clamp} from './core.js'
import {takeMovie} from './scene.js'
import * as audio from './audio.js'
import {sourceName,journalTitle} from './witness.js'
import {sevenScenes,takeSample} from './showcase.js'

const glass=h('dialog','memory-film')
glass.setAttribute('aria-label','剧场复看')
document.body.append(glass)
const end=btn('icon-btn','退出复看',()=>finish(),icon('close'))
const theater=h('canvas','memory-scene')
const title=h('b'),meta=h('small'),detail=h('p'),caption=h('div','memory-caption',title,meta,detail)
const progress=h('input','memory-progress')
progress.type='range';progress.min=0;progress.step=1;progress.value=0
progress.setAttribute('aria-label','拖动回放进度')
const timecode=h('span','memory-time'),busy=h('span','memory-busy','正在布景…')
const prior=btn('chip','上一幕',()=>switchShot(-1),'上一幕')
const next=btn('chip','下一幕',()=>switchShot(1),'下一幕')
const toggle=btn('chip','暂停或播放',()=>{running?pause():resume()},'播放')
const rate=btn('chip','播放速度',()=>{
  const moving=running
  pause()
  speed=speed===1?.5:speed===.5?.25:speed===.25?1.5:1
  rate.textContent=speed+'×'
  if(moving)resume()
},'1×')
const clean=btn('chip','收起画面文字',()=>{caption.hidden=!caption.hidden;clean.textContent=caption.hidden?'显字':'净画'},'净画')
const volume=btn('chip memory-audio','音景',()=>audio.toggleSound())
volume.setAttribute('aria-keyshortcuts','V')
const prevFrame=btn('chip','上一帧',()=>stepFrame(-1),'−1 帧')
const nextFrame=btn('chip','下一帧',()=>stepFrame(1),'+1 帧')
const picker=h('select','film-jump')
picker.setAttribute('aria-label','选择观摩场景')
picker.hidden=true
picker.addEventListener('change',()=>{
  const at=picker.selectedIndex-1
  picker.selectedIndex=0
  toggle.focus({preventScroll:true})
  if(sample&&at>=0)show(at)
})
const bar=h('div','memory-controls',h('div','film-scrub',prevFrame,progress,nextFrame),
  h('div','memory-row',timecode,prior,toggle,next,rate,clean,volume))
glass.append(theater,caption,end,picker,busy,bar)
const c=theater.getContext('2d',{alpha:false})
let job=0,scene,buffer,raf,index,speed=1,origin=0,cursor=0,queue=[],running=false,silence,cycle
let rendering,unfocused=false,sample=false
function volumeIcon(){
  volume.title=(audio.sound.enabled?'关闭音景':'开启音景')+' · V'
  volume.setAttribute('aria-pressed',String(audio.sound.enabled))
  volume.replaceChildren(icon(audio.sound.enabled?'note':'mute',17))
}
function soundtrack(){
  if(!scene||!audio.sound.enabled||buffer)return
  const token=job
  rendering??=audio.renderMovieSound({event:queue[index],soundSetting:scene.soundSetting,cues:scene.cues,durationMs:scene.durationMs})
    .then(track=>{if(token===job)buffer=track})
    .catch(()=>{})
    .finally(()=>{if(token===job)rendering=null})
  return rendering
}
function syncSound(){
  if(running&&!silence&&buffer&&audio.sound.enabled)
    silence=audio.audition(buffer,cursor/1000,speed)
}
on('audioSwitch',async enabled=>{
  volumeIcon()
  if(!glass.open)return
  silence?.();silence=null
  if(!enabled)return
  const token=job
  await soundtrack()
  // Turning on sound during a silent shot must not restart it or carry a
  // delayed decode into a different shot. Use the current displayed frame.
  if(token===job)syncSound()
})
const seconds=ms=>(ms/1000).toFixed(1)
function draw(t){
  if(!scene)return
  cursor=clamp(t,0,scene.durationMs)
  scene.draw(c,cursor)
  progress.value=String(Math.round(cursor))
  timecode.textContent=seconds(cursor)+' / '+seconds(scene.durationMs)+'s'
}
function stepFrame(sign,ms=1000/30){
  if(!scene||progress.disabled)return
  pause();draw(cursor+sign*ms)
}
function pause(){
  cancelAnimationFrame(raf);clearTimeout(cycle);running=false
  silence?.();silence=null
  toggle.textContent=scene&&cursor>=scene.durationMs?'重放':'播放'
}
function resume(){
  if(!scene||!glass.open||document.hidden||document.hasFocus?.()===false)return
  pause()
  if(cursor>=scene.durationMs-1)draw(0)
  origin=performance.now()-cursor/speed
  running=true;toggle.textContent='暂停'
  syncSound()
  raf=requestAnimationFrame(tick)
}
function tick(now){
  if(!running||!scene)return
  draw((now-origin)*speed)
  if(cursor<scene.durationMs){raf=requestAnimationFrame(tick);return}
  pause()
  if(index+1<queue.length)cycle=setTimeout(()=>switchShot(1),350)
}
function clear(){
  ++job;pause()
  scene?.dispose();scene=buffer=rendering=null
}
function finish(message=''){
  if(!glass.open)return
  glass.close();clear();queue=[]
  S.reviewing=false;sample=false;picker.hidden=true;picker.replaceChildren()
  glass.classList.remove('film-sample','film-opening')
  theater.width=theater.height=1
  title.textContent=detail.textContent=meta.textContent=''
  if(message)toast(message)
}
async function show(n){
  if(n<0||n>=queue.length)return
  clear();index=n;cursor=0;unfocused=false
  const token=job,e=queue[n]
  const vertical=innerHeight>innerWidth*1.13
  const width=vertical?720:innerWidth>=1150?1280:960,height=vertical?1152:width*9/16
  const count=(n+1)+' / '+queue.length+'　'
  if(sample){
    title.textContent=count+e.title
    meta.textContent='离线示例 · '+e.place
    detail.textContent=n===0?'轻点画面暂停，点音符切换原声。':n+1===queue.length?'想亲自出招？退出后试试三回合斗法演练。':''
  }else{
    title.textContent='回看  '+count+limit(journalTitle(e)||e.summary||e.kind,25)
    detail.textContent=e.summary&&e.summary!==journalTitle(e)?limit(e.summary,110):''
    meta.textContent=[stamp(e.created_at||e.at),e.recordedPlace||(e.zone_id?where(e.zone_id):'地点未载'),sourceName(e)].filter(Boolean).join(' · ')
  }
  busy.hidden=false;busy.textContent='正在布景…'
  progress.disabled=toggle.disabled=prevFrame.disabled=nextFrame.disabled=true
  timecode.textContent='';progress.value=0
  prior.disabled=n===0;next.disabled=n+1===queue.length
  try{
    const loaded=await (sample?takeSample:takeMovie)(e,{width,height})
    if(token!==job){loaded.dispose();return}
    scene=loaded;progress.max=String(Math.ceil(scene.durationMs))
    // Keep the last frame through loading. Resizing a canvas clears it,
    // so resize and paint together, before the browser can composite it.
    if(theater.width!==width)theater.width=width
    if(theater.height!==height)theater.height=height
    draw(0)
    glass.classList.remove('film-opening')
    await soundtrack()
    if(token!==job)return
    cursor=0;progress.disabled=toggle.disabled=prevFrame.disabled=nextFrame.disabled=false
    busy.hidden=true
    if(!document.hidden&&!unfocused&&document.hasFocus?.()!==false)resume()
    else{draw(0);pause()}
  }catch{
    if(token!==job)return
    clear()
    busy.hidden=false
    busy.textContent='这条记录暂不能演绎，可以翻到下一幕。'
  }
}
function switchShot(delta){show(index+delta)}
const battleOf=d=>d?.combat||d?.beast_ambush?.combat||d?.me?.combat
function start(list,offline=false){
  if(!list.length||glass.open)return
  const battle=battleOf(S.d)
  if(offline&&S.playing&&!S.demo&&battle)return toast('正在交锋，结束后再来观摩。')
  if(battle&&!S.demo&&!battle.submitted&&S.playing)return toast('斗法正在等你出招，结算后再回看。')
  queue=list.slice()
  sample=offline
  picker.hidden=!sample
  glass.classList.toggle('film-sample',sample)
  if(sample){
    const label=h('option','','选幕');label.disabled=true
    picker.replaceChildren(label,...queue.map((e,i)=>h('option','',(i+1)+' · '+e.title)))
    picker.selectedIndex=0
  }
  S.reviewing=true
  volumeIcon()
  caption.hidden=false;clean.textContent='净画';speed=1;rate.textContent='1×'
  glass.classList.add('film-opening')
  glass.showModal()
  show(0)
}
on('showcase',()=>start(sevenScenes(),true))
on('roundReview',list=>start(list))
theater.addEventListener('click',()=>{if(!toggle.disabled)toggle.click()})
progress.addEventListener('input',()=>{pause();draw(+progress.value)})
glass.addEventListener('cancel',e=>{e.preventDefault();finish()})
glass.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
  if(e.target===picker)return
  if(e.key.toLowerCase()==='v'){
    e.preventDefault()
    if(!e.repeat)volume.click()
    return
  }
  if(e.key===' '&&e.target!==volume){e.preventDefault();if(!toggle.disabled)toggle.click()}
  if(!scene||progress.disabled)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();stepFrame(e.key==='ArrowLeft'?-1:1,e.shiftKey?500:1000/30)
  }
})
function loseFocus(){
  if(!glass.open)return
  unfocused=true;pause()
}
window.addEventListener('blur',loseFocus)
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()})
for(const key of ['reset','pilot','moved','gallery','roles','play'])on(key,()=>finish())
on('me',({previous}={})=>{
  if(!glass.open||S.demo)return
  const battle=battleOf(S.d),prior=battleOf(previous)
  if(battle&&(sample&&S.playing||!prior||prior.id!==battle.id||prior.round!==battle.round))
    finish('交锋有新动向，已回到实景。')
})
function threat(e){
  if(!glass.open||S.demo||!S.me.id||!e)return
  if((e.actor_id===S.me.id||e.target_id===S.me.id||e.visibility==='private')&&
    (battleOf(e.result)||/ambush|attack|rob|assault|combat|battle|death|fight|siege|^pk_|pounce|raid|^(array|trap)_triggered/.test(e.kind)))
    finish('有新的交锋，已回到实景。')
}
on('event',threat)
on('eventDetail',threat)
export function reviewTools(){
  const mine=btn('chip','连看最近六幕亲历',()=>start(selected.filter(e=>S.me.id&&(e.actor_id===S.me.id||e.target_id===S.me.id)).slice(0,6).reverse()),'亲历连看')
  const recent=btn('chip','按发生顺序连看当前筛选下的最近六幕',()=>start(selected.slice(0,6).reverse()),'连看最近六幕')
  let selected=[]
  return {bar:h('div','memory-tools',mine,recent,h('small','','可拖动进度，左右键逐帧，空格暂停。')),update(list){
    selected=list
    recent.disabled=!list.length
    mine.hidden=!S.me.id||!list.some(e=>e.actor_id===S.me.id||e.target_id===S.me.id)
  }}
}
export const reviewButton=e=>btn('memory-jump','慢看这段记录',()=>start([e]),icon('eye',14),h('span','','慢看'))
