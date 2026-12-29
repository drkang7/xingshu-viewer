// Local illustrations. Keep learned progress distinct from the public catalogue.
import {S,h,btn,on,emit,field,tag,plain,icon} from './core.js'
import {indexManualArt,itemPic} from './itemArt.js'
import {details} from './lensSettings.js'

const tones=new Map(Object.entries({wood:'木',water:'水',metal:'金',earth:'土',fire:'火',wind:'风',ice:'冰',thunder:'雷',lightning:'雷',dark:'暗',light:'光'}))
const group=m=>m.element||'other'
const label=e=>tones.get(e)||(e==='other'?'未标注':plain(e))
const style=m=>({xinfa:'心法',gongfa:'功法'})[m.slot]||m.slot||'未标注'
const shown=x=>x!=null&&x!==''
const values=m=>[
  ['参悟',shown(m.comprehension)?m.comprehension+'%':null],
  ['难度',m.difficulty],['最低阶序',m.min_order],
  ['战力',m.power],['吐纳',shown(m.qi_pct)?m.qi_pct+'%':null],
  ['消耗',m.stamina_cost],['招式位',m.slots],['修炼效率',m.study_factor]
].filter(([,v])=>shown(v)&&['string','number'].includes(typeof v))
const art=(m,c='')=>itemPic({...m,kind:'manual'},c)
let reading
function openBook(shelf,index){
  if(!shelf.length)return
  reading?.close()
  const book=reading=h('dialog','scroll-reader')
  book.setAttribute('aria-label','功法卷册')
  document.body.append(book)
  function leaf(by){
    index=(index+by+shelf.length)%shelf.length
    const m=shelf[index],cover=art(m,'scroll-hero')
    const choice=(name,action)=>btn('chip',name,()=>{
      book.close();emit('play',{path:'train',body:{action,manual_id:m.id}})
    })
    const creator=(S.world.actors||[]).find(a=>a.id===m.creator_id)?.name
    const ar=btn('icon-btn','合卷',()=>book.close(),icon('close'))
    const readingRow=h('div','scroll-value',values(m).map(([key,v])=>h('div','',h('small','',key),h('strong','',v))))
    book.replaceChildren(h('div','scroll-bar',h('span','',label(group(m))+' · '+style(m)),h('small','',index+1+' / '+shelf.length),ar),
      h('div','scroll scroll-paper',cover,h('h2','',m.name||'无题'),m.equipped?tag('运转中','jade'):null,
      creator?h('small','scroll-author','创法者 · '+creator):null,readingRow,
      (m.description||m.desc)?h('p','',m.description||m.desc):null,details(m,'查阅卷册数据')),
      h('nav','scroll-actions',
        btn('chip','上一卷',()=>leaf(-1),'‹'),
        m.known&&m.id?choice('研习','study'):null,
        m.known&&m.id&&!m.equipped?choice('装配','equip'):null,
        !m.known?h('small','','全界收录'):null,btn('chip','下一卷',()=>leaf(1),'›')))
    if(shelf.length===1)for(const el of book.querySelectorAll('.scroll-actions button:first-child,.scroll-actions button:last-child'))el.disabled=true
    if(book.open)ar.focus({preventScroll:true})
    emit('foley','page')
  }
  book.addEventListener('close',()=>{book.remove();if(reading===book)reading=null},{once:true})
  book.addEventListener('click',e=>{if(e.target===book)book.close()})
  book.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();leaf(e.key==='ArrowLeft'?-1:1)}
  })
  let touch
  book.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true})
  book.addEventListener('touchend',e=>{
    if(!touch)return
    const d=e.changedTouches[0],dx=d.clientX-touch.clientX,dy=d.clientY-touch.clientY
    if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.75)leaf(dx>0?-1:1)
    touch=null
  },{passive:true})
  leaf(0);book.showModal()
}
on('reset',()=>reading?.close())

export function library(known,all,element,choose,search='',remember=()=>{}){
  indexManualArt(all)
  const library=h('div','scroll-library'),loaded=new Map(all.map(m=>[m.id,m]))
  // Incomplete public entries do not blank out the study values in the actor's own list.
  for(const m of known)loaded.set(m.id,{...loaded.get(m.id),...m,known:true})
  const list=Array.from(loaded.values()),groups=[...new Set(list.map(group))].sort((a,b)=>[...tones.keys()].indexOf(a)-[...tones.keys()].indexOf(b))
  let q=search.trim().toLowerCase(),active=groups.includes(element)||element==='known'?element:'all'
  const papers=h('div','scroll-grid'),nav=h('div','scroll-nav')
  function draw(){
    const subset=list.filter(m=>(active==='all'||(active==='known'?m.known:group(m)===active))&&
      [m.name,style(m),m.id,label(group(m))].join(' ').toLowerCase().includes(q))
    const tabs=[['all','全部',list.length],['known','已习',known.length],...groups.map(k=>[k,label(k),list.filter(m=>group(m)===k).length])]
    nav.replaceChildren(...tabs.map(([id,t,n])=>{
      const b=btn('chip mini'+(id===active?' active':''),t+' · '+n,()=>{
        active=id;draw();choose(id)
      },t,h('small','',n))
      b.setAttribute('aria-pressed',String(active===id))
      return b
    }))
    papers.replaceChildren(...subset.map((m,i)=>{
      const text=shown(m.comprehension)?'参悟 '+m.comprehension+'%':shown(m.difficulty)?'难度 '+m.difficulty:'未参悟'
      const entry=btn('scroll-focus','翻阅 '+m.name,()=>openBook(subset,i),
        art(m,'scroll-cover'),h('span','scroll-info',h('b','',m.name||'无题'),h('small','',label(group(m))+' · '+style(m)),h('small','',text)),
        m.equipped?h('i','','运'):null)
      return entry
    }))
    if(!subset.length)papers.append(h('small','scroll-empty',q?'没有找到相符的卷册。':'此刻尚无可见卷册。'))
  }
  library.append(h('div','scroll-heading',h('strong','','功法书架'),field('搜卷名、系别',v=>{remember(v);q=v.trim().toLowerCase();draw()},search)),nav,papers)
  draw();return library
}
