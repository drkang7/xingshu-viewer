import {$,S,h,btn,on,emit,icon,src,limit,plain,where,ugc} from './core.js'
import {pilot} from './pilot.js'
import {attachTrace} from './tracePanel.js'
import {attachBattles} from './battleBook.js'
import {attachWatch} from './witness.js'
import {peek,inspect} from './data.js'
import './roles.js'
import './spirit.js'
import './play.js'
import './compose.js'

const dock=h('div','')
dock.id='mode-dock'
const roleText=h('span','','切换角色'),seal=h('span','pilotSeal','人')
const role=btn('pilotLaunch','切换角色 · A',()=>emit('roles'),seal,roleText)
role.id='actor-entry'
const launch=btn('pilotLaunch','行令 · X',()=>emit('play',{}),h('span','pilotSeal','行'),h('span','','行令'))
launch.id='action-entry'
function redraw(){
  const current=pilot.current()
  roleText.textContent=S.demo?'演练中':S.playing?'真人号':'切换角色'
  role.title=(current?current.name+' · ':'')+'切换角色 · A'
  seal.textContent=S.demo?'演':S.playing?'驭':'人'
  launch.hidden=!!S.guest
  dock.classList.toggle('guest',!!S.guest)
}
dock.append(role,launch)
if($('soul-switch'))dock.insertBefore($('soul-switch'),role)
document.body.append(dock)
attachWatch(dock);attachTrace(dock);attachBattles(dock)
for(const type of ['ready','pilot','status','reset'])on(type,redraw)
redraw()
const viewer=h('dialog','paint-preview')
const drawing=h('img','')
const caption=h('figcaption','')
const close=btn('icon-btn','收起绘卷',()=>viewer.close(),icon('close'))
const layer=h('div','placeLayer'),scroll=h('section','seal-scroll scroll')
let viewSerial=0
viewer.append(h('figure','',drawing,layer,caption,close),scroll)
function plaque(item,name){
  const district=item.zone_id||S.zone
  const peers=(S.world.places||[]).filter(p=>p.zone_id===district&&p.kind==='stele')
  const slot=Math.max(0,peers.map(p=>p.id).sort().indexOf(item.id))%12
  const stone=h('div','stele-block',h('span','stele-script',limit(name,13)))
  stone.setAttribute('aria-hidden','true')
  stone.style.backgroundImage='url("/static/art/rooms/jade_face'+Math.floor(slot/4)+'.webp")'
  stone.style.backgroundPosition=(slot%2)*100+'% '+(Math.floor(slot/2)%2)*100+'%'
  layer.append(stone)
  const turn=viewSerial
  const open=btn('seal-toggle','拓读碑文',async()=>{
    if(!scroll.hidden){
      scroll.hidden=true;open.textContent='拓读碑文'
      viewer.classList.remove('with-stone');return
    }
    scroll.hidden=false;open.textContent='收起碑文'
    viewer.classList.add('with-stone')
    const body=h('p','','正在取回铭文…')
    scroll.replaceChildren(h('small','',where(district)+'　·　公开碑文'),h('h2','',name),body)
    scroll.scrollTop=0
    scroll.tabIndex=0;scroll.focus({preventScroll:true})
    emit('foley','page')
    const data=peek(item.id)||await inspect(item.id).catch(()=>null)
    if(turn!==viewSerial||!viewer.open)return
    body.textContent=ugc(data?.note_ugc||item.note_ugc)||(!data?'暂时没能取回铭文。':'碑身未见公开铭文。')
  })
  caption.append(open)
}
function clearPlate(){
  ++viewSerial;layer.replaceChildren();scroll.hidden=true;scroll.replaceChildren()
  viewer.classList.remove('with-stone')
}
clearPlate()
viewer.setAttribute('aria-label','场所绘卷')
viewer.addEventListener('click',ev=>{if(ev.target===viewer)viewer.close()})
viewer.addEventListener('close',()=>{if(!viewer.open){clearPlate();drawing.removeAttribute('src');caption.replaceChildren()}})
document.body.append(viewer)
on('placeArt',({item,key})=>{
  if(!key?.startsWith('room_')||!src(key))return
  const name=limit(item.name||item.title||'无名建筑',42)
  clearPlate()
  drawing.alt=name;drawing.src=src(key)
  caption.replaceChildren(h('b','',name),h('small','',where(item.zone_id||S.zone)+' · 风物绘卷'))
  if(item.kind==='stele')plaque(item,name)
  if(!viewer.open)viewer.showModal()
})
on('reset',()=>{if(viewer.open)viewer.close()})

// Semantic UI sounds. One surface change, one short cue. A closeAll used
// internally to replace panels shouldn't also sound like a user dismissal.
const ui=cue=>emit('foley',cue)
on('panel',({key}={})=>ui(key==='bag'?'bag':key==='market'?'coin':key==='book'||key==='detail'?'page':'open'))
on('roles',()=>ui('link'))
on('play',()=>ui('open'))
on('placeArt',()=>ui('page'))
// Only an actual incoming DM may ring the notification bell. Opening a
// letter, searching it or reading it again uses the light panel sound.
on('mail',()=>ui('open'))
on('openChat',()=>ui($('mail').hidden?'close':'open'))
on('unreadMail',()=>ui('page'))
on('map',show=>{if(show)ui('map')})
on('toggleMap',()=>{if($('atlas').hidden)ui('close')})
on('compose',()=>ui('page'))
on('moved',()=>ui('travel'))
document.addEventListener('click',ev=>{
  const button=ev.target.closest('button,a')
  if(!button||button.disabled||button.closest('dialog.passport')&&button.matches('button[type=submit]'))return
  if(button.matches('.close, [aria-label^="收起"], [aria-label^="关闭"], .passportClose, [aria-label^="返回"]'))return ui('close')
  if(button.matches('#home,.zoneTab'))return ui('map')
  if(button.matches('#expandChat,#chatActions button:not(.write-in),#letters .line'))return ui('open')
  if(button.closest('.dm-contact,#channels,.choices,.tabs,.tabRow,.chips,.pageNav,.pager,#lens,.passportTabs')||
      button.matches('#clock,#pure,#costume,#petals,.chapter,.choice,.petalTrip,.post-switch'))ui('select')
},true)
document.addEventListener('change',ev=>{if(ev.target.matches('select,input[type=checkbox],input[type=radio]'))ui('select')})
