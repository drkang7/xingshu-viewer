import {$,S,h,btn,pic,icon,on,emit,txt,bind,zone,where,local,vista,inside,shelter,painting,clamp,clock,BJ,toast,limit,pageKeys} from './core.js'
import {leafFor} from './breeze.js'
import {start,refresh} from './data.js'
import {startScene,scenery,travel,home,perspective,toggleNames} from './scene.js'
import {toggleSound,sound,level} from './audio.js'
import './appearance.js'
import './worldmap.js'
import './bestiary.js'
import './shelf.js'
import './chat.js'
import './gallery.js'
import './spirit.js'

const periods=[
  ['auto','随天时','clock','北京时间'],['dawn','晨曦','dawn','05—08'],['day','晴昼','sun','08—17'],
  ['dusk','暮霞','dawn','17—19'],['night','玄夜','moon','19—05']
]
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)')
const petalNames=['关闭','疏落','轻盈']
const preference=history.state?.petals
S.petals=[0,1,2].includes(preference)?preference:motionPreference.matches?0:1
let lastLevel=S.petals||([1,2].includes(history.state?.petalLevel)?history.state.petalLevel:1)
const petalSites={peach:'桃花',maple:'红叶',bamboo:'竹叶',wisteria:'藤花',gold:'金瓣',lotus:'莲瓣'}
function petalHint(){
  const info=document.querySelector('#popover .petalNote')
  if(!info)return
  const leaf=leafFor(painting()),name=petalSites[leaf]
  info.textContent=!S.petals?'已关闭飘花与落叶，雨雪不受影响。':name?'此地飘落'+name+'。风过时，轻轻打个旋。':'此地不飘花。可去灵溪赏花，只切换镜头。'
  const trip=document.querySelector('#popover .petalTrip')
  if(trip)trip.hidden=!!leaf||!S.petals||!S.world.zones?.lingxi_town||S.zone==='lingxi_town'&&!!inside()
  if(trip?.hidden&&!name&&S.petals)info.textContent='此地不飘花。到有花木的地方才会看到。'
}
function petalIcon(){
  const button=$('petals')
  button.setAttribute('aria-pressed',String(S.petals>0))
  petalHint()
  button.title='花瓣飘落 · '+petalNames[S.petals]+' · Y'
  for(const [i,b] of [...document.querySelectorAll('.petalChoice button')].entries()){
    b.setAttribute('aria-pressed',String(i===S.petals))
  }
}
function petals(level,save=true){
  S.petals=level
  if(level)lastLevel=level
  if(save){
    // Only this tab's display preference, never a profile field or game data.
    try{history.replaceState({petals:level,petalLevel:lastLevel},'')}catch{}
  }
  petalIcon()
}
function togglePetals(){
  petals(S.petals?0:lastLevel)
  if(!S.clean)toast(S.petals?(leafFor(painting())?'花瓣与落叶 · '+petalNames[S.petals]:'已开启 · 此地不飘花，按 T 选赏花处'):'已关闭花瓣与落叶',2000)
}
motionPreference.addEventListener('change',e=>{if(history.state?.petals==null)petals(e.matches?0:1,false)})
let popup=''
function time(){
  const hour=BJ().getUTCHours()
  const v=S.mode==='auto'?(hour<5?'night':hour<8?'dawn':hour<17?'day':hour<19?'dusk':'night'):S.mode
  if(v!==S.phase){S.phase=v;emit('phase')}
  const [,title,ic]=periods.find(([key])=>key===v)
  if($('period').textContent!==title){
    txt('period',title);$('sunIcon').replaceChildren(icon(ic,23))
  }
  txt('time',clock())
}
function progress(){
  if(S.me.qi==null){txt('qi','未显');$('qibar').style.width='0%';return}
  const [q,cap]=String(S.me.qi).split('/').map(Number)
  if(!Number.isFinite(q)||!(cap>0)){txt('qi',S.me.qi);return}
  const sec=clamp((Date.now()-S.readAt)/1000,0,50)
  const delta=S.me.cult&&!S.me.bn?(Number(S.me.rate_h)||0)*sec/3600:0
  const val=Math.min(cap,q+delta)
  const n=$('qi')
  txt('qi',(delta>0?'≈ ':'')+val.toFixed(2)+' / '+cap)
  n.title='实测 '+S.me.qi+'　推演上限 50 秒'
  $('qibar').style.width=clamp(val/cap*100,0,100)+'%'
}
function status(){
  const healthy=S.live&&!S.bad.has('world')&&!S.bad.has('me')
  const ver=String(S.world.version||'').replace(/^v/,'')
  const control=S.demo?'离线演练':S.playing?'本人操控':'只读观测'
  $('signal').title=(ver?'星枢仙界 v'+ver+' · ':'')+control
  txt('linkstate',S.playing?control+(S.demo?'':healthy?' · 实时':' · 快照'):S.guest?'公开山河 · 只读':healthy?'天音相连 · 只读':S.live?'快照待刷新':S.lastSuccess?'快照观测 · 只读':'等待天音')
  $('signal').classList.toggle('live',healthy);$('linkstate').classList.toggle('ok',healthy)
}
function overview(){
  const {me,fx}=S
  txt('name',me.name||'星枢仙界')
  txt('rank',me.realm||'公开视角')
  txt('rate',me.rate_h!=null?((+me.rate_h>=0?'+':'')+me.rate_h+'/时'):'')
  $('stats').replaceChildren(...[['sword','战力',me.power],['flame','精力',me.stamina],['crystal','灵石',me.stones]].map(([i,l,v])=>{
    const item=h('span','',icon(i,15),v??'—');item.title=i==='flame'&&me.max_stamina>0?l+'上限 '+me.max_stamina:l;return item
  }))
  const label=[
    [me.bn?'瓶颈':me.cult?'闭关吐纳':'','vitals'],
    [me.veiled?'敛息 '+(fx.veil_tier||me.veiled)+' 阶':'','vitals'],
    [fx.resonance?.some(x=>x.includes('大周天'))?'大周天':fx.resonance?.some(x=>x.includes('小周天'))?'小周天':fx.resonance?.length?'内循环':'','skills'],
    [fx.injured_min_left?'受伤':'','vitals']
  ]
  $('buffs').replaceChildren(...label.filter(([v])=>v).map(([l,key])=>btn('',l,()=>emit('panel',{key}))))
  progress();status();locationInfo()
}
function locationInfo(){
  const z=zone()
  if(popup==='clock')petalHint()
  const area=S.world.domains?.[z.domain]?.name
  txt('district',local()?(area||'星枢观景台'):'山河远眺')
  txt('region',inside()?.name||z.name||'山河未显')
  const safe=local()?S.d.zone.protected:z.safety==='safe'
  const population=vista()
  const meta=local()?inside()&&z.name||S.d.zone?.qi_feel||'':population?
    population.players+' 位修士'+(population.npcs?' · '+population.npcs+' 游历':population.unlisted?' · 遥见身影':''):(area||'公开风物')
  const label=shelter()?'结界庇护':safe?'天道护持':'荒野'
  $('where').replaceChildren(icon(safe?'shield':'wind',15),h('span','',label+(meta?' · '+limit(meta,15):'')))
  $('home').hidden=local()||!S.zone
  $('look').classList.toggle('lit',S.first)
  document.title=[z.name,S.away?'山河远眺':'星枢观景台','星枢仙界'].filter(Boolean).join(' · ')
}
function closePop(){$('popover').hidden=true;popup=''}
function timeMenu(){
  if(popup==='clock'){closePop();return}
  const pop=$('popover')
  popup='clock';pop.hidden=false
  pop.replaceChildren(h('h3','','观天候时'),...periods.map(([key,name,i,span])=>btn('choice'+(S.mode===key?' active':''),name,()=>{
    S.mode=key;time();closePop()
  },icon(i,17),name,h('small','',span))))
  const choices=h('div','petalChoice',petalNames.map((name,i)=>btn('',name,()=>petals(i))))
  choices.setAttribute('role','group')
  choices.setAttribute('aria-label','花瓣和落叶密度')
  pop.append(h('div','petalHead',icon('flower',17),'花瓣与落叶',h('kbd','','Y')),choices,
    h('small','petalNote',''),btn('petalTrip','去灵溪赏花',()=>travel('lingxi_town'),icon('flower',16),'去灵溪赏花'))
  petalIcon()
}
function soundIcon(){
  const label=sound.enabled?'调整音景':'开启音景'
  $('audio').replaceChildren(icon(sound.enabled?'note':'mute'))
  $('audio').setAttribute('aria-label',label)
  $('audio').setAttribute('aria-pressed',String(sound.enabled))
}
async function soundMenu(){
  if(popup==='sound'){closePop();return}
  if(!sound.enabled)await toggleSound()
  soundIcon()
  const pop=$('popover');popup='sound';pop.hidden=false
  pop.replaceChildren(h('h3','','弦歌听泉'))
  for(const [key,name] of [['music','山水弦音'],['ambience','四时风物'],['fx','行动音效'],['ui','传音与界面']]){
    const input=h('input',''),num=h('small','',Math.round(sound[key]*100)+'%')
    input.type='range';input.min=0;input.max=100;input.value=Math.round(sound[key]*100)
    input.oninput=()=>{level(key,+input.value/100);num.textContent=input.value+'%'}
    input.setAttribute('aria-label',name)
    pop.append(h('p','',name,num),input)
  }
  const music=h('small','themeNow','');music.id='current-theme'
  pop.append(music)
  import('./audio.js').then(a=>{music.textContent=a.currentTheme?.()?'此刻 · '+a.currentTheme():''})
  pop.append(btn('choice','关闭音景',async()=>{await toggleSound();soundIcon();closePop()},icon('mute',16),sound.enabled?'关闭音景':'开启音景'))
}
function clean(){
  $('notice').classList.remove('on')
  S.clean=!S.clean
  if(S.clean)emit('closeAll')
  document.body.classList.toggle('clean',S.clean)
  emit('clean')
}
function center(){
  S.first=false;home();emit('view')
}
const entries=[
  ['map','山河图','M'],['bag','行囊','B'],['skills','周天','J'],['orgs','宗门','O'],
  ['market','集市','K'],['book','格物志','G'],['events','剧场','R'],['roster','人物录','U'],['bestiary','妖兽谱','Q']
]
function go(key){
  if(S.clean)clean()
  if(key==='bestiary')emit('bestiary')
  else if(key==='map')emit('toggleMap')
  else if(S.panel===key)emit('closeAll')
  else emit('panel',{key})
}
function navigation(){
  $('nav').replaceChildren(...entries.map(([key,name,k],i)=>{
    const node=btn('navItem',name+' · '+k,()=>go(key),h('span','medallion',pic(key==='bestiary'?'beasts6':'tools'+i)),h('b','',name))
    node.dataset.panel=key;return node
  }))
  for(const [id,action,ic] of [
    ['face',()=>go('vitals')],['values',()=>go('vitals')],['location',()=>emit('gazette',S.away||S.zone)],
    ['home',()=>travel(S.zone)],['clock',timeMenu],['petals',togglePetals,'flower'],['audio',soundMenu],['pure',clean,'hide'],['help',()=>go('guide'),'help'],
    ['center',center,'focus'],['look',perspective,'eye'],['nearby',()=>go('near'),'folk'],['tags',toggleNames,'tags'],
    ['retry',()=>S.guest==null?location.reload():refresh(true)]
  ]){
    if(ic)$(id).append(icon(ic))
    bind(id,action)
  }
  soundIcon();time();petalIcon()
}
function keys(e){
  if(S.playOpen||S.rolesOpen||S.postOpen||document.querySelector('dialog[open]')||document.body.classList.contains('sp-active'))return
  if(document.querySelector('.wardrobe[open],.sp-login[open]')||S.gallery||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.isComposing)return
  if(e.key==='Escape'&&document.querySelector('#battle-book:not([hidden])')){emit('battleClose');return}
  if(e.key==='Escape'){
    if(S.clean){clean();return}
    if(popup){closePop();return}
    if(!$('modal').hidden){emit('closeModal');return}
    if(S.panel||!$('atlas').hidden||!$('mail').hidden){emit('closeAll');return}
    if(S.away||S.first)center()
    return
  }
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||!$('modal').hidden)return
  const key=e.key.toUpperCase()
  if(key==='A'&&!S.clean){emit('roles');return}
  if(key==='X'&&!S.clean){emit('play',{});return}
  if(key==='H'){clean();return}
  if(key==='Y'){togglePetals();return}
  if(key==='Z'){e.preventDefault();emit('reel',{photo:!e.shiftKey});return}
  if(key==='V'){toggleSound().then(soundIcon);closePop();return}
  if(key===' '&&(e.target.tagName!=='BUTTON'||!e.target.matches(':focus-visible'))){
    e.preventDefault();emit('closeAll');center();return
  }
  if(S.clean)return
  if(S.guest&&'CBKIOJGDPU'.includes(key))return
  if(key==='W'&&!S.guest){emit('battleBook');return}
  if(key==='M'){go('map');return}
  if(key==='C'){emit('openChat');return}
  if(key==='T'){emit('closeAll');timeMenu();return}
  if(key==='?'){go('guide');return}
  if(key==='D'){emit('wardrobe');return}
  if(key==='P'){closePop();emit('gallery','cat');return}
  if(key==='I'){go('vitals');return}
  if(key==='N'){go('near');return}
  if(key==='F'){emit('closeAll');perspective();return}
  if(key==='L'){toggleNames();return}
  const target=entries.find(v=>v[2]===key)
  if(target)go(target[0])
}
document.addEventListener('keydown',keys)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#popover,#audio,#clock'))closePop()})
on('score',name=>{const n=$('current-theme');if(n)n.textContent=name?'此刻 · '+name:''})
on('audioSwitch',soundIcon)
on('toggleClean',clean)
on('view',locationInfo)
on('world',locationInfo)
on('me',overview)
on('ready',overview)
on('status',status)
on('offline',()=>{txt('loading','暂未接通星枢，请稍候重试');$('retry').hidden=false})
on('closeAll',closePop)
on('backdrop',()=>{if(popup)closePop();else if(S.panel||!$('mail').hidden)emit('closeAll')})
navigation()
startScene()
async function boot(){
  try{
    const r=await fetch('/api/health',{redirect:'error',credentials:'omit',cache:'no-store'})
    if(!r.ok)throw Error()
    S.guest=(await r.json()).guest===true
    S.spectatorGuest=S.guest
    if(S.guest){
      document.body.classList.add('visitor')
      for(const n of $('nav').children)if(!['map','events','bestiary'].includes(n.dataset.panel))n.hidden=true
    }
    start()
  }catch{
    txt('loading','观景台未连接，请重新打开启动程序')
    $('retry').hidden=false

  }
}
boot()
setInterval(()=>{if(!document.hidden){time();progress()}},1000)
