// Review uses receipt times, not timers. Going back one frame restores the
// exact text at that frame, even while scrubbing backwards on a phone.
import {h,btn,clamp} from './core.js'
import {itemPic} from './itemArt.js'
import {chapterAt} from './theatreWords.js'
import {placeWords} from './theatrePrint.js'

const label=(...p)=>p.filter(Boolean).join(' · ')
const bounds=n=>({w:n.offsetWidth,h:n.offsetHeight})
const small=n=>n?Math.round(n):0

export class ReviewNotes{
  constructor(glass,rail,controls,jump,readMode){
    this.readMode=readMode
    this.glass=glass;this.controls=controls
    this.ink=h('div','film-notes')
    this.ink.setAttribute('aria-hidden','true')
    this.active=h('div','film-action')
    this.result=h('div','film-result')
    this.ink.append(this.active,this.result)
    this.rail=rail
    // Touch screens cannot reliably select very close ticks. Keep a
    // native single-tap list with the same time anchors as the diamonds.
    this.choose=h('select','film-pick')
    this.choose.setAttribute('aria-label','逐招定格')
    this.choose.addEventListener('change',()=>{
      if(this.choose.value==='each'){
        this.choose.selectedIndex=0
        this.readMode()
        this.glass.focus({preventScroll:true})
        return
      }
      const at=this.chapters[this.choose.selectedIndex-1]?.at
      this.choose.selectedIndex=0
      if(at!=null){
        this.jump(at)
        this.glass.focus({preventScroll:true})
      }
    })
    controls.querySelector('.memory-time').after(this.choose)
    this.keys=h('div','film-beats')
    this.keys.setAttribute('role','group')
    this.keys.setAttribute('aria-label','定格到动作关键帧')
    rail.append(this.keys)
    this.jump=jump
    glass.append(this.ink)
    this.reset()
  }
  reset(){
    this.chapters=[]
    this.choose.hidden=true;this.choose.replaceChildren()
    this.choose.removeAttribute('title')
    this.rail.querySelector('input').removeAttribute('aria-valuetext')
    this.keys.replaceChildren()
    this.ink.hidden=true
    for(const node of [this.active,this.result]){
      node.replaceChildren();node.removeAttribute('data-tone');node.removeAttribute('style')
    }
    this.last=''
  }
  stopAtEach(enabled,ms){
    this.each=enabled
    const option=this.choose.querySelector('[value="each"]')
    if(option)option.textContent=enabled?'恢复连播':'从头逐招看'
    this.last=''
    this.paint(ms)
  }
  mount(scene,canvas,hidden){
    this.reset()
    this.canvas=canvas;this.chapters=scene.chapters||[]
    this.ink.hidden=hidden||!this.chapters.length
    this.choose.hidden=!this.chapters.length||!this.readMode&&this.chapters.length<2
    if(!this.choose.hidden){
      const label=h('option','','逐招');label.disabled=true
      this.choose.replaceChildren(label,...this.chapters.map((c,i)=>h('option','',(i+1)+' · '+c.label)))
      if(this.readMode){
        const option=h('option','',this.each?'恢复连播':'从头逐招看')
        option.value='each'
        this.choose.append(option)
      }
      this.choose.selectedIndex=0
    }
    for(const [i,c] of this.chapters.entries()){
      const key=btn('film-key','定格第 '+(i+1)+' 个动作 · '+c.label,()=>this.jump(c.at),h('i'))
      const gap=Math.min(c.at-(this.chapters[i-1]?.at??-c.at),
        (this.chapters[i+1]?.at??2*scene.durationMs-c.at)-c.at)
      key.style.left=c.at*100/scene.durationMs+'%'
      key.style.width='min(25px, '+Math.max(.001,gap*99.5/scene.durationMs)+'%)'
      key.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown')
      this.keys.append(key)
    }
  }
  nudge(step,t){
    const list=this.chapters
    if(!list.length)return
    const next=step>0?list.find(q=>q.at>t+1)||list.at(-1):[...list].reverse().find(q=>q.at<t-1)||list[0]
    this.jump(next.at)
  }
  show(visible,t){
    this.ink.hidden=!visible
    this.last=''
    if(visible)this.paint(t)
  }
  paint(ms){
    const answer=chapterAt(this.chapters,ms)
    if(!answer)return
    const {current:q,index,field,detail,what,ink}=answer
    const key=[index,!!field,detail,what,innerWidth,innerHeight].join('|')
    if(this.last===key)return
    this.last=key
    const {copy}=q
    if(!this.choose.hidden){
      const count=(index+1)+'/'+this.chapters.length
      this.choose.options[0].textContent=this.each?'停 '+count:this.chapters.length===1?'定格':this.chapters.length<10?'逐招 '+count:'第 '+(index+1)+' 招'
      this.choose.title='逐招定格 · '+count+' · '+q.label+(this.each?' · J 恢复连播':' · J 从头逐招看')
    }
    for(const [i,n] of Array.from(this.keys.children).entries()){
      if(i===index)n.setAttribute('aria-current','step')
      else n.removeAttribute('aria-current')
    }
    const words=label(copy.actor,what,copy.subject,detail,field?.word,field?.value)
    this.rail.querySelector('input').setAttribute('aria-valuetext',words)
    if(this.ink.hidden)return
    this.active.replaceChildren(...[
      copy.actor?h('bdi','',copy.actor):null,h('strong','',what),copy.subject?h('bdi','',copy.subject):null,
      detail?h('em','',detail):null
    ].filter(Boolean))
    this.active.dataset.tone=ink
    this.result.hidden=!field
    if(field){
      this.result.dataset.tone=field.tone
      this.result.replaceChildren(h('bdi','',field.word))
      if(field.item)this.result.prepend(itemPic(field.item,'field-item'))
      if(field.value)this.result.append(h('em','',field.value))
    }
    this.locate(q)
  }
  locate(q){
    const w=innerWidth,h=innerHeight
    const ratio=Math.min(w/this.canvas.width,h/this.canvas.height)
    const width=ratio*this.canvas.width,height=ratio*this.canvas.height
    const left=(w-width)*.5,top=(h-height)*.5
    const rules=[this.controls,...this.glass.querySelectorAll(':scope > :is(.icon-btn,.film-jump,.film-return,.memory-caption)')]
    const avoid=rules.filter(n=>!n.hidden).map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.height)
    // Leave the occupied band (helm, weapon and shoulders) clear. There
    // is more room in the letterbox above a vertical presentation.
    const tall=h>w*1.19
    const mid=w*.5
    const view={x:mid,left:3,right:w-3,floor:Math.min(h,top+height*(tall?.381:.249))}
    const spot=(x,y)=>({x:clamp(left+width*x,view.left,view.right),y})
    const put=(n,hint)=>{
      let point=placeWords(view,bounds(n),hint,avoid,[])
      if(point.hard){
        // Prefer an empty side of a short landscape frame. Keep both
        // texts separate even if the opened caption includes a long name.
        const faces=[{left:left+width*.16,right:left+width*.84,top:top+height*.232,bottom:top+height*.774}]
        point=placeWords({...view,floor:h},bounds(n),hint,avoid,faces)
      }
      n.style.left=small(point.x)+'px';n.style.top=small(point.y)+'px'
      avoid.push(point)
    }
    const center=!q.copy.field||q.copy.end
    put(this.active,spot(center?.5:q.source,top+height*(tall?.248:.191)))
    if(!this.result.hidden){
      const same=Math.abs(q.target-q.source)<.126
      const x=same?q.target<.53?.72:.28:q.target
      put(this.result,spot(x,top+height*(tall?.312:.196)))
    }
  }
}
