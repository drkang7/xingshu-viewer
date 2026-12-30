// Scrubbing a reconstruction never moves the live camera or resubmits a game action.
import {S,compatible,h,btn,icon,on,emit,stamp,where,toast,limit,clamp} from './core.js'
import {receiptRound,battleOf,interruptsFilm,involves} from './eventLedger.js'
import {ReviewNotes} from './theatreReview.js'
import {takeMovie} from './scene.js'
import * as audio from './audio.js'
import {sourceName,journalTitle} from './witness.js'
import {sevenScenes,craftScenes,takeSample} from './showcase.js'
import {paceOptions} from './lensSettings.js'

const glass=h('dialog','memory-film film-view')
glass.setAttribute('aria-label','剧场复看')
document.body.append(glass)
const end=btn('icon-btn','退出复看',()=>finish('',true),icon('close'))
const book=btn('film-return','回到战报',()=>{
  if(book.hidden||!glass.open)return
  finish();emit('battleBook')
},'回战报',h('kbd','','W'))
book.hidden=true
book.title='回到战报 · W'
book.setAttribute('aria-keyshortcuts','W')
const theater=h('canvas','memory-scene')
const title=h('b'),meta=h('small'),detail=h('p'),caption=h('div','memory-caption',title,meta,detail)
const progress=h('input','memory-progress')
progress.type='range';progress.min=0;progress.step=1;progress.value=0
progress.setAttribute('aria-label','拖动回放进度')
const timecode=h('span','memory-time'),busy=h('span','memory-busy','正在布景…')
const prior=btn('chip','上一幕',()=>switchShot(-1),'上一幕')
const next=btn('chip','下一幕',()=>switchShot(1),'下一幕')
const toggle=btn('chip','暂停或播放',()=>{running?pause():resume()},'播放')
for(const [button,key,word] of [[prior,'PageUp','Page Up'],[next,'PageDown','Page Down'],[toggle,'Space','空格']]){
  button.setAttribute('aria-keyshortcuts',key)
  button.title+=' · '+word
}
const rate=btn('chip','播放速度',()=>{
  const moving=running
  pause()
  speed=speed===1?.5:speed===.5?.25:speed===.25?1.5:1
  rate.textContent=speed+'×'
  if(moving)resume()
},'1×')
const clean=btn('chip','收起画面文字',()=>{
  caption.hidden=!caption.hidden
  clean.textContent=caption.hidden?'显字':'净画'
  clean.setAttribute('aria-pressed',String(caption.hidden))
  notes.show(!caption.hidden,cursor)
  fitControls()
},'净画')
const volume=btn('chip memory-audio','音景',()=>{
  const before=performance.now()
  audio.toggleSound()
  // The browser opens the output device synchronously on first gesture.
  // That setup time must not spend the viewer's wind-up or contact frame.
  const delay=performance.now()-before
  if(running&&delay>18)origin+=delay
})
volume.setAttribute('aria-keyshortcuts','V')
const cameraLabel=h('span','','第一视角')
const camera=btn('chip film-camera','第一视角',changeCamera,cameraLabel,h('kbd','','F'))
camera.hidden=true
camera.setAttribute('aria-keyshortcuts','F')
const prevFrame=btn('chip','上一帧',()=>stepFrame(-1),'−1 帧')
const nextFrame=btn('chip','下一帧',()=>stepFrame(1),'+1 帧')
prevFrame.title='上一帧 · ←　Shift + ← 后退半秒'
nextFrame.title='下一帧 · →　Shift + → 前进半秒'
const picker=h('select','film-jump')
picker.setAttribute('aria-label','选择观摩场景')
picker.hidden=true
picker.addEventListener('change',()=>{
  const at=picker.selectedIndex-1
  picker.selectedIndex=0
  glass.focus({preventScroll:true})
  if(sample&&at>=0)show(at)
})
const rail=h('div','film-track',progress)
const shortcuts=h('span','film-shortcuts','空格 暂停　↑↓ 逐招　J 每招停')
const bar=h('div','memory-controls',h('div','film-scrub',prevFrame,rail,nextFrame),
  h('div','memory-row',timecode,camera,shortcuts,prior,toggle,next,rate,clean,volume))
glass.append(theater,caption,end,picker,book,busy,bar)
const notes=new ReviewNotes(glass,rail,bar,t=>{
  if(progress.disabled||!scene)return
  seekFrame(t)
},readMode)
progress.title='点菱标定格，↑↓ 逐招，←→ 逐帧。按 J 从头逐招看，再按一次恢复连播。'
progress.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight')
const c=theater.getContext('2d',{alpha:false,willReadFrequently:compatible||undefined})
const framing={floorRatio:0}
let job=0,scene,buffer,raf,index,speed=1,origin=0,cursor=0,queue=[],running=false,silence,cycle
let rendering,shelf,renderJob,unfocused=false,sample=false,wantsFirst=false
let fitTimer,fitting,heardUntil=0
let pointerButton,returnKey
const origins=new WeakMap()
function filmSize(){
  const vertical=innerHeight>innerWidth*1.13
  const width=vertical?720:innerWidth>=1150?1280:960
  return {width,height:vertical?1152:width*9/16,readings:true,first:wantsFirst}
}
// An unsupported shot shows the wide view without changing the preference
// for later shots. A rotation can finish decoding after another F press.
function applyCamera(take){
  if(take.canFirst&&take.first!==wantsFirst)take.setFirst(wantsFirst)
}
// object-fit: contain leaves variable letterboxing. Reserve only the
// part of the film actually covered by the controls, in film coordinates.
function floorRatio(frame=theater){
  if(!glass.open||bar.hidden)return 0
  const box=theater.getBoundingClientRect(),controls=bar.getBoundingClientRect()
  const height=Math.min(box.height,box.width*frame.height/frame.width)
  // The sleeve enters from the lower right. On wide screens the centered
  // controls end before the arm, so the real bottom edge stays visible.
  const width=height*frame.width/frame.height
  if(controls.right<box.left+box.width/2+width*.32)return 0
  const bottom=box.top+(box.height+height)/2
  return controls.height&&height?clamp((bottom-controls.top)/height,0,.45):0
}
function fitControls(){
  if(!glass.open||!scene)return
  const ratio=floorRatio()
  if(ratio===framing.floorRatio)return
  framing.floorRatio=ratio
  if(scene.first&&!running)scene.draw(c,cursor,framing)
}
new ResizeObserver(fitControls).observe(bar)
function presentCamera(){
  const old=document.activeElement
  camera.hidden=!scene.canFirst
  camera.disabled=!scene.canFirst
  const label=scene.first?'回到全景':'第一视角'
  cameraLabel.textContent=label
  camera.setAttribute('aria-label',label)
  camera.title=label+' · F'
  const focused=[...notes.keys.children].indexOf(old)
  notes.mount(scene,theater,caption.hidden)
  framing.floorRatio=floorRatio()
  notes.paint(cursor)
  if(focused>=0){
    const next=notes.keys.children[focused]||glass
    next.focus({preventScroll:true})
    if(pointerButton===old)pointerButton=next
  }else if(old===camera&&camera.hidden)glass.focus({preventScroll:true})
}
function changeCamera(){
  if(!glass.open||!scene?.canFirst)return
  wantsFirst=!scene.first
  applyCamera(scene)
  presentCamera()
  // Keep the playing audio source and its clock on this same take.
  draw(cursor)
}
function scheduleFit(){
  clearTimeout(fitTimer)
  if(glass.open&&scene&&scene!==fitting&&theater.width!==filmSize().width)
    fitTimer=setTimeout(refit,110)
}
// Rebuild only the picture. The playhead, animation clock and audio continue
// to belong to the same shot, including when the user scrubs during a turn.
async function refit(){
  const previous=scene,token=job,frame=filmSize()
  if(!glass.open||!previous||frame.width===theater.width)return
  fitting=previous
  const next=document.createElement('canvas')
  let take
  try{
    take=await (sample?takeSample:takeMovie)(queue[index],frame)
    if(token!==job||scene!==previous||!glass.open||frame.width!==filmSize().width){
      take.dispose();return
    }
    applyCamera(take)
    next.width=frame.width;next.height=frame.height
    take.draw(next.getContext('2d',{alpha:false,willReadFrequently:compatible||undefined}),cursor,{floorRatio:floorRatio(next)})
  }catch{
    // A failed image decode must not interrupt a working replay.
    take?.dispose()
    return
  }finally{
    if(fitting===previous){
      fitting=null
      if(frame.width!==filmSize().width)scheduleFit()
    }
  }
  // Keep the current frame on screen until its replacement is complete.
  theater.width=frame.width;theater.height=frame.height
  c.drawImage(next,0,0)
  next.width=next.height=1
  scene=take
  previous.dispose()
  presentCamera()
}
function volumeIcon(){
  volume.title=(audio.sound.enabled?'关闭音景':'开启音景')+' · V'
  volume.setAttribute('aria-pressed',String(audio.sound.enabled))
  volume.replaceChildren(icon(audio.sound.enabled?'note':'mute',17))
}
function soundtrack(){
  if(!scene||!audio.sound.enabled||buffer)return
  const token=job
  if(rendering)return rendering
  shelf??={}
  renderJob=new AbortController()
  rendering=audio.renderMovieSound({event:queue[index],soundSetting:scene.soundSetting,
    cues:scene.monitorCues||scene.cues,durationMs:scene.durationMs,shelf,signal:renderJob.signal})
    .then(track=>{if(token===job)buffer=track})
    .catch(()=>{})
    .finally(()=>{if(token===job)rendering=null})
  return rendering
}
function syncSound(){
  if(running&&!silence&&buffer&&audio.sound.enabled&&cursor>=heardUntil){
    heardUntil=0
    silence=audio.audition(buffer,cursor/1000,speed)
  }
}
function seekFrame(t){
  pause();heardUntil=0;draw(t)
}
function readMode(){
  if(!scene||progress.disabled)return
  const each=!notes.each
  pause()
  if(each){heardUntil=0;draw(0)}
  notes.stopAtEach(each,cursor)
  shortcuts.textContent=each?'空格 继续　←→ 逐帧　J 连播':'空格 暂停　↑↓ 逐招　J 每招停'
  resume()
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
  scene.draw(c,cursor,framing)
  notes.paint(cursor)
  progress.value=String(Math.round(cursor))
  timecode.textContent=seconds(cursor)+' / '+seconds(scene.durationMs)+'s'
}
function stepFrame(sign,ms=1000/30){
  if(!scene||progress.disabled)return
  seekFrame(cursor+sign*ms)
}
function pause(tail=0){
  cancelAnimationFrame(raf);clearTimeout(cycle);running=false
  endVoice(tail)
  toggle.textContent=scene&&cursor>=scene.durationMs?'重放':notes.each?'继续':'播放'
}
// A deliberate stop keeps the attack of the sound that belongs to this
// frame. Resume only after that short tail, never on the same attack again.
function endVoice(tail){
  const through=silence?.(tail)
  silence=null
  if(tail&&through>0)heardUntil=Math.max(heardUntil,through*1000)
}
function resume(){
  if(!scene||!glass.open||document.hidden||document.hasFocus?.()===false)return
  pause()
  if(cursor>=scene.durationMs-1){heardUntil=0;draw(0)}
  origin=performance.now()-cursor/speed
  running=true;toggle.textContent='暂停'
  syncSound()
  raf=requestAnimationFrame(tick)
}
function tick(now){
  if(!running||!scene)return
  // A stale frame timestamp can predate a keypress that reopened audio.
  // Keep a cold decode from swallowing the cut. The audio clock can
  // advance while painting is stalled. Rejoin it past the part already
  // heard instead of starting the hit sound a second time.
  const gap=now-origin-cursor/speed
  if(gap>(silence&&!notes.each?240:165)){
    origin+=gap-65
    if(silence)endVoice(.008)
  }
  const next=Math.max(cursor,(now-origin)*speed)
  if(notes.each){
    const beat=scene.chapters?.find(c=>c.at>cursor&&c.at<=next)
    if(beat){
      draw(beat.at)
      pause(Math.min(.12,Math.max(0,(beat.end-next-48)/(speed*1000))))
      return
    }
  }
  draw(next)
  if(heardUntil&&cursor>=heardUntil)syncSound()
  if(cursor<scene.durationMs){raf=requestAnimationFrame(tick);return}
  pause()
  if(index+1<queue.length)cycle=setTimeout(()=>switchShot(1),350)
}
function clear(){
  clearTimeout(fitTimer);fitting=null
  camera.disabled=true
  ++job;pause();heardUntil=0;notes.reset()
  renderJob?.abort();renderJob=null
  progress.value='0';progress.removeAttribute('max')
  timecode.textContent=''
  scene?.dispose();scene=buffer=rendering=null
}
let pendingThreat=null
function finish(message='',restore=false){
  if(!glass.open)return
  pendingThreat=null
  glass.close();clear();queue=[];shelf=null
  S.reviewing=false;sample=false;picker.hidden=true;picker.replaceChildren()
  book.hidden=camera.hidden=true;pointerButton=null;wantsFirst=false
  glass.classList.remove('film-sample','film-book','film-opening')
  theater.width=theater.height=1
  title.textContent=detail.textContent=meta.textContent=''
  // A live event may have rebuilt the history list while the film was
  // open. Restore the same launch button, never a newly focused input.
  if(restore&&returnKey!=null&&S.panel==='events'&&(document.activeElement===document.body||glass.contains(document.activeElement))){
    const target=[...document.querySelectorAll('#shelf .memory-jump,#shelf .memory-tools button')]
      .find(b=>origins.get(b)===returnKey&&!b.hidden&&!b.disabled)
    target?.focus({preventScroll:true})
    target?.scrollIntoView({block:'nearest'})
  }
  // The battle book removes its launch button. Chromium can leave focus
  // on the closed dialog until the next paint, eating an immediate W.
  if(glass.contains(document.activeElement))document.activeElement.blur()
  returnKey=null
  if(message)toast(message)
}
async function show(n){
  if(n<0||n>=queue.length)return
  clear();index=n;cursor=0;unfocused=false
  const token=job,e=queue[n]
  const frame=filmSize(),{width,height}=frame
  const count=(n+1)+' / '+queue.length+'　'
  if(sample){
    title.textContent=count+e.title
    meta.textContent='离线示例 · '+e.place
    detail.textContent=e.lesson||(n===0?'点画面暂停，点 ◇ 定格':n+1===queue.length?'想亲自出招？退出后试试三回合斗法演练。':'')
  }else{
    const name=journalTitle(e),summary=typeof e.summary==='string'?e.summary.trim():''
    const fight=receiptRound(e)
    const header=fight?'斗法'+(Number.isInteger(fight.round)?' · 第 '+fight.round+' 轮':''):name||summary||e.kind
    title.textContent=book.hidden?'回看  '+count+limit(header,25):
      (queue.length>1?(n+1)+'/'+queue.length+'　':'')+header
    detail.textContent=!fight&&name&&summary&&summary!==name?
      limit(summary.startsWith(name+' · ')?summary.slice(name.length+3):summary,58):''
    meta.textContent=[stamp(e.created_at||e.at),e.recordedPlace||(e.zone_id?where(e.zone_id):'地点未载'),sourceName(e)].filter(Boolean).join(' · ')
  }
  busy.hidden=false;busy.textContent='正在布景…'
  progress.disabled=toggle.disabled=prevFrame.disabled=nextFrame.disabled=true
  prior.disabled=n===0;next.disabled=n+1===queue.length
  if(document.activeElement===document.body||document.activeElement?.disabled)glass.focus({preventScroll:true})
  try{
    const loaded=await (sample?takeSample:takeMovie)(e,frame)
    if(token!==job){loaded.dispose();return}
    scene=loaded;applyCamera(scene)
    progress.max=String(Math.ceil(scene.durationMs))
    // Keep the last frame through loading. Resizing a canvas clears it,
    // so resize and paint together, before the browser can composite it.
    if(theater.width!==width)theater.width=width
    if(theater.height!==height)theater.height=height
    presentCamera()
    draw(0)
    scheduleFit()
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
    camera.hidden=true
    busy.hidden=false
    busy.textContent='这条记录暂不能演绎，可以翻到下一幕。'
  }
}
function switchShot(delta){show(index+delta)}
function start(list,offline=false,source){
  if(!list.length||glass.open)return
  const battle=battleOf(S.d)
  if(offline&&S.playing&&!S.demo&&battle)return toast('正在交锋，结束后再来观摩。')
  if(battle&&!S.demo&&!battle.submitted&&S.playing)return toast('斗法正在等你出招，结算后再回看。')
  queue=list.slice()
  sample=offline
  returnKey=origins.get(source)
  book.hidden=sample||!document.body.classList.contains('clash-reading')
  glass.classList.toggle('film-book',!book.hidden)
  picker.hidden=!sample
  glass.classList.toggle('film-sample',sample)
  if(sample){
    const label=h('option','','选幕');label.disabled=true
    picker.replaceChildren(label,...queue.map((e,i)=>h('option','',(i+1)+' · '+e.title)))
    picker.selectedIndex=0
  }
  S.reviewing=true
  volumeIcon()
  caption.hidden=false;clean.textContent='净画';clean.setAttribute('aria-pressed','false')
  notes.each=false
  shortcuts.textContent='空格 暂停　↑↓ 逐招　J 每招停'
  speed=1;rate.textContent='1×'
  glass.classList.add('film-opening')
  glass.showModal()
  // Space should initially pause playback, not activate the close button.
  glass.focus({preventScroll:true})
  show(0)
}
on('showcase',series=>start(series==='craft'?craftScenes():sevenScenes(),true))
on('roundReview',list=>start(list))
theater.addEventListener('click',()=>{if(!toggle.disabled)toggle.click()})
progress.addEventListener('input',()=>seekFrame(+progress.value))
glass.addEventListener('cancel',e=>{e.preventDefault();finish('',true)})
glass.addEventListener('pointerdown',e=>{
  pointerButton=e.target.closest('button')
  // Do not auto-advance and replace the options inside a native picker.
  if(e.target===picker||e.target===notes.choose)pause()
})
glass.addEventListener('keydown',e=>{
  if(!glass.open)return
  e.stopPropagation()
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
  if(e.key==='Tab'||e.key==='Enter')pointerButton=null
  if(e.target===picker||e.target===notes.choose){
    if(e.key===' '||e.key==='Enter'||e.key.startsWith('Arrow'))pause()
    return
  }
  if(e.target.isContentEditable||e.target!==progress&&e.target.matches('input,textarea,select'))return
  if(e.key.toLowerCase()==='j'){
    e.preventDefault()
    if(!e.repeat)readMode()
    return
  }
  if(e.key.toLowerCase()==='f'){
    e.preventDefault()
    if(!e.repeat&&!camera.hidden)camera.click()
    return
  }
  if(e.key.toLowerCase()==='w'&&!book.hidden){
    e.preventDefault()
    if(!e.repeat)book.click()
    return
  }
  if(e.key==='PageUp'||e.key==='PageDown'){
    e.preventDefault()
    if(!e.repeat)(e.key==='PageUp'?prior:next).click()
    return
  }
  if(e.key.toLowerCase()==='v'){
    e.preventDefault()
    if(!e.repeat)volume.click()
    return
  }
  // Space after a mouse click is playback. Space after Tab is the native
  // button action, including mute, clean frame and return to the book.
  if(e.key===' '&&(!e.target.closest('button')||pointerButton===e.target)){
    e.preventDefault();if(!e.repeat&&!toggle.disabled)toggle.click()
  }
  if(!scene||progress.disabled)return
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();notes.nudge(e.key==='ArrowDown'?1:-1,cursor);return
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();stepFrame(e.key==='ArrowLeft'?-1:1,e.shiftKey?500:1000/30)
  }
})
window.addEventListener('resize',()=>{
  if(glass.open&&scene){fitControls();notes.paint(cursor);scheduleFit()}
})
function loseFocus(){
  if(!glass.open)return
  unfocused=true;pause()
}
window.addEventListener('blur',loseFocus)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){loseFocus();return}
  if(!pendingThreat)return
  const event=pendingThreat
  pendingThreat=null
  threat(event)
})
for(const key of ['reset','pilot','moved','gallery','roles','play'])on(key,()=>finish())
on('me',({previous}={})=>{
  if(!glass.open||S.demo)return
  const battle=battleOf(S.d),prior=battleOf(previous)
  if(battle&&(sample&&S.playing||!prior||prior.id!==battle.id||prior.round!==battle.round))
    finish('交锋有新动向，已回到实景。')
})
function supplement(e){
  // A richer receipt for a round in this film updates the battle book,
  // not the playhead. Never silence an ambush or the next live round.
  const report=receiptRound(e),d=e.result?.data||e.result
  if(!report?.actions?.length||report.round==null||d?.beast_ambush||battleOf(d)&&!report.finished)return false
  const fight=report.combat_id||report.id||d?.combat_id||e.ref?.combat_id
  return queue.some(entry=>{
    const old=receiptRound(entry)
    if(!old?.actions?.length||old.round!==report.round)return false
    const origin=old.combat_id||old.id||entry.result?.combat_id||entry.ref?.combat_id
    if(fight&&origin)return fight===origin
    return !!e.id&&entry.id===e.id
  })
}
function threat(e){
  if(!glass.open||S.demo||!S.me.id||!e||!sample&&supplement(e))return
  if(interruptsFilm(e,S.me.id)){
    if(document.hidden)pendingThreat=e
    else finish('有新的交锋，已回到实景。')
  }
}
// A hidden tab receives live rows in its book, but no stage animations.
// On return, surface a fresh attack once without playing old shots.
on('battleData',({events,live})=>{
  if(glass.open&&document.hidden&&live)for(const e of events)threat(e)
})
on('event',threat)
on('eventDetail',threat)
export function reviewTools(){
  const personal=e=>involves(e,S.me.id)
  const mine=btn('chip','连看最近六幕亲历',()=>start(selected.filter(personal).slice(0,6).reverse(),false,mine),'亲历连看')
  const recent=btn('chip','按发生顺序连看当前筛选下的最近六幕',()=>start(selected.slice(0,6).reverse(),false,recent),'最近六幕')
  const demo=btn('chip','观摩七幕 · 离线演练',()=>start(sevenScenes(),true,demo),'观摩七幕')
  const craft=btn('chip','百艺演练 · 离线演练',()=>start(craftScenes(),true,craft),'百艺演练')
  const studio=h('div','film-studies',h('span','','离线演练'),demo,craft)
  for(const b of [mine,recent,demo,craft])origins.set(b,b.getAttribute('aria-label'))
  const pace=paceOptions('现场节奏')
  pace.classList.add('film-pace')
  const hint=h('small','film-hint')
  const keys=matchMedia('(pointer:coarse)').matches?'轻触暂停，点「逐招」看清出手。':'J 逐招停，空格继续，←→ 逐帧。'
  let selected=[]
  return {bar:h('div','memory-tools',mine,recent,studio,hint,pace),update(list){
    selected=list
    hint.textContent=(list.length?'慢看时，':'选一组演练。')+keys
    recent.disabled=recent.hidden=!list.length
    mine.hidden=!list.some(personal)
  }}
}
export function reviewButton(e){
  const button=btn('memory-jump','慢看这段记录',()=>start([e],false,button),icon('eye',14),h('span','','慢看'))
  origins.set(button,e.id==null?e:'event/'+e.id)
  return button
}
