// Stage callouts live outside the drawing surface. The primary line stays
// over the source, the consequence over its actual recipient. No frame can
// steal focus or block the controls underneath.
import {$,h,clamp,pic} from './core.js'
import {itemPic} from './itemArt.js'
import {actionWords,reading} from './theatreWords.js'

const {abs,min,max,round}=Math
const panels=['vitals','place','mode-dock','utility','lens','jade','jadeMini','nav','mobileBag','battle-book']
const collision=(b,l,t,w,h)=>b.left<l+w+4&&b.right>l-4&&b.bottom>t-4&&b.top<t+h+4
function visibleBoxes(view,nodes){
  const avoid=[]
  for(const el of nodes){
    if(!el||el.hidden)continue
    const r=el.getBoundingClientRect()
    if(r.width&&r.height&&r.left<view.right&&r.right>view.left&&getComputedStyle(el).visibility==='visible')avoid.push(r)
  }
  return avoid
}
// These absolute children can move without changing the dock's own box.
function dockBoxes(view){
  return visibleBoxes(view,[$('watch-action'),$('clash-ticket'),document.querySelector('#mode-dock .stock-tick:not([hidden])')])
}
function obstructions(view){
  return visibleBoxes(view,panels.map($)).concat(view.dock||dockBoxes(view))
}
const area=(x,y,r,h)=>({left:x-r,right:x+r,top:y,bottom:y+h})
function bounds(f){
  const actors=[]
  for(const p of f.cast){
    if(p.hidden)continue
    // Anchor to the original line rather than chasing a swinging sleeve.
    const h=p.h,base=p.role==='actor'?f.home:p.role==='recipient'?f.away:p
    if(p.role==='reserve'){
      actors.push(area(p.x,p.y-h*1.27,h*.274,h*.942))
      continue
    }
    const size=p.wild?.72:.99
    actors.push(area(base.x,base.y-h*size,h*(p.wild?.39:.238),h*(p.wild?.59:.79)))
  }
  for(const p of f.observers||[]){
    actors.push(area(p.x,p.y-p.h*1.044,p.h*.222,p.h*.557))
  }
  return actors
}

// The same search is used when the drawer opens during the held result.
// Prefer a short unbroken read over the character. A face, the status rail
// or the player's input always has priority over the exact decoration spot.
export function placeWords(view,size,spot,avoid,actors){
  const w=size.w,h=size.h
  const l=view.left+4,r=view.right-4-w,t=6,b=view.floor-h-7
  const x0=spot.x-w*.5,y0=spot.y-h
  let best=Infinity,pt
  const levels=[y0,spot.alt??y0,view.floor*.157,view.floor*.09,t,b]
  for(const a of [...avoid,...actors])levels.push(a.bottom+6,a.top-6-h)
  for(const raw of levels){
    const y=round(clamp(raw,t,max(b,t)))
    const barriers=avoid.filter(a=>a.top<y+h+5&&a.bottom+5>y)
    const faces=actors.filter(a=>a.top<y+h+5&&a.bottom+5>y)
    const xs=[x0,view.x-w*.5]
    for(const a of [...barriers,...faces])xs.push(a.left-w-6,a.right+6)
    for(const proposed of xs){
      const x=round(clamp(proposed,l,max(r,l)))
      const hard=barriers.some(a=>collision(a,x,y,w,h))
      const covers=faces.some(a=>collision(a,x,y,w,h))
      const cost=abs(x-x0)*.88+abs(y-y0)*(y>y0?1.24:1)+(hard?100000:0)+(covers?620:0)
      if(cost<best){
        best=cost
        pt={left:x,top:y,right:x+w,bottom:y+h,x:x+w*.5,y,hard,covers}
      }
    }
  }
  return pt
}

function setPoint(n,r){
  n.style.setProperty('--theatre-x',round(r.x)+'px')
  n.style.top=r.y+'px'
}
function stamp(node,v,compact){
  node.classList.toggle('t-small',compact)
  node.classList.toggle('t-rail',!!v.rail)
  node.style.setProperty('--theatre-w',max(1,min(472,Math.floor(v.span-10)))+'px')
}
// A portrait action sheet sometimes leaves only a few lines of sky.
// Reserve a steady pair of lines there. Nothing covers the user's buttons.
function railAt(view,title,note){
  const hand=view.rail==='hand'
  const top=hand?max(2,min(9,(view.floor-51)*.5)):210
  const right=view.right-5
  let left=hand?max(57,($('vitals')?.getBoundingClientRect().right||0)+9):view.left+5
  if(!hand)for(const r of view.dock||dockBoxes(view)){
    if(r.bottom>top-4&&r.top<top+(note?47:25))left=max(left,r.right+6)
  }
  const x=left+(right-left)*.5
  for(const el of [title,note?.el]){
    if(!el)continue
    const y=top+(el===title?0:22)
    el.style.setProperty('--theatre-w',max(1,Math.floor(right-left))+'px')
    setPoint(el,{x,y})
    if(el===note?.el)note.rect={left,right,top:y,bottom:y+21}
  }
}
function line(n){
  return {w:n.offsetWidth,h:n.offsetHeight}
}
function anchor(f,field){
  const v=f.stage
  const target=field?.role==='target'&&f.target
  const guard=field?.role==='guard'&&f.guards[0]
  const obj=guard||target||f.actor
  const h=f.h
  const point=target?f.away:guard?guard:f.home
  const actor=f.actor
  if(v.first&&obj?.hidden){
    return {x:v.x+v.span*(field?.role==='target'?.21:.02),y:v.floor*(field?.role==='target'?.72:.29)}
  }
  if(!field){
    if(f.beat.mode==='end'||f.notice||v.first)return {x:v.x,y:v.floor*(v.compact?.324:.283)}
    const high=actor?.wild?.875:1.021
    return {x:point.x,y:min(v.floor*.52,point.y-h*high-12)}
  }
  if(f.beat.mode==='end')return {x:v.x,y:v.floor*.385}
  if(f.beat.family==='battle'){
    const dir=field.role==='actor'?-f.sign:f.sign
    const x=point.x+dir*h*(obj?.wild?.075:.113)
    return {x,y:point.y-h*(obj?.wild?.805:.964)-16,alt:point.y-h*.7}
  }
  const side=target?0:v.duo?.28:.45
  return {x:point.x+side*f.sign*h,y:point.y-h*(target?1.035:.821),alt:point.y-h*.69}
}

export class ScenePrint{
  constructor(stage,title){
    this.stage=stage
    this.title=title
    this.floats=[]
    title.setAttribute('role','status')
    title.setAttribute('aria-atomic','true')
    title.setAttribute('aria-live','polite')
  }
  // Only called on an existing viewport measurement, never on each tick.
  moved(v,old){
    const rects=v.dock=dockBoxes(v)
    return !old||v.left!==old.left||v.right!==old.right||v.floor!==old.floor||v.rail!==old.rail||
      rects.length!==old.dock?.length||rects.some((r,i)=>['left','right','top','bottom'].some(k=>round(r[k])!==round(old.dock[i][k])))
  }
  get holding(){return !!(this.heldUntil||this.heldNote)}
  close(){
    this.active=null;this.heldUntil=0;this.fadeUntil=0;this.heldView=null;this.heldNote=null
    this.title.removeAttribute('aria-label')
    this.title.replaceChildren()
    this.title.classList.remove('visible','t-held')
    for(const n of this.floats)n.el.remove()
    this.floats=[]
  }
  finish(keep,now){
    const a=this.active
    if(!keep||!a){this.close();return}
    this.heldUntil=now+a.copy.hold
    this.heldView=a.view
    this.title.classList.add('t-held')
    this.update(a,true,true)
    if(a.note&&!a.note.until)this.showNote(a.note,now)
    this.heldNote=this.floats.find(n=>n===a.note)
    this.active=null
  }
  trim(now){
    if(this.heldUntil&&now>=this.heldUntil){
      this.fadeUntil=now+270
      this.heldUntil=0
      this.title.classList.remove('visible')
      this.title.removeAttribute('aria-label')
    }
    if(this.fadeUntil&&now>=this.fadeUntil){
      this.fadeUntil=0
      this.title.classList.remove('t-held')
    }
    for(let i=this.floats.length-1;i>=0;i--){
      const n=this.floats[i]
      if(n.until&&now>=n.until){
        if(n===this.heldNote)this.heldNote=null
        n.el.remove();this.floats.splice(i,1)
      }else if(n.until&&n.until-now<=270)n.el.classList.remove('is-live')
    }
    if(!this.holding)this.heldView=null
  }
  start(f,find,refining=false){
    const {shot,beat:b}=f
    const copy=actionWords(shot,b,f.self,find)
    this.heldUntil=0;this.fadeUntil=0;this.heldView=null;this.heldNote=null
    this.floats=this.floats.filter(n=>{
      if(n.until&&!copy.end&&this.floats.length<=2&&(!refining||n!==this.active?.note))return true
      n.el.remove();return false
    })
    const name=copy.actor?h('bdi','t-name',copy.actor):null
    const subject=copy.subject?h('bdi','t-noun',copy.subject):null
    const verb=h('strong','',copy.what)
    // A completed site may be far away. Its seal belongs to the notice,
    // never to an open patch of ground next to the person watching.
    const seal=f.notice&&copy.site?pic(copy.site,'t-seal'):null
    const action=h('div','t-title',seal,name,verb,subject)
    const detail=h('div','t-result',copy.detail)
    const prefix=copy.prefix?[h('div','t-chapter',copy.prefix)]:[]
    const n=this.title
    n.replaceChildren(...prefix,action,detail)
    n.classList.remove('t-held')
    n.classList.add('visible','stage-title')
    n.classList.toggle('t-battle',b.family==='battle')
    n.classList.toggle('t-settled',copy.end)
    n.dataset.tone=copy.ink
    let note
    if(copy.field&&!copy.inline){
      const {word,value,tone,item}=copy.field
      const el=h('div','field-note',item?itemPic(item,'field-item'):null,h('bdi','',word),value?h('span','',value):null)
      el.dataset.tone=tone
      el.setAttribute('aria-hidden','true')
      this.stage.append(el)
      note={el,copy:copy.field,until:0}
      this.floats.push(note)
    }
    this.active={copy,n,verb,detail,note}
  }
  update(a,detailDue,fieldDue){
    if(detailDue===a.detailDue&&fieldDue===a.fieldDue)return false
    a.detailDue=detailDue
    a.fieldDue=fieldDue
    const {copy,n,detail,verb}=a
    const current=reading(copy,detailDue,fieldDue),field=current.field
    const inline=copy.inline&&fieldDue
    if(copy.inline){
      verb.textContent=current.what
      detail.textContent=current.detail
      n.dataset.tone=current.ink
    }
    detail.classList.toggle('is-shown',!!(inline||detailDue))
    n.setAttribute('aria-label',[copy.prefix,copy.actor,current.what,copy.subject,current.detail,field?.word,field?.value].filter(Boolean).join('，'))
    return !!inline
  }
  showNote(note,now){
    note.until=now+2280
    note.el.classList.add('is-live','t-reserved')
  }
  step(f,now,layout){
    const a=this.active
    if(!a)return
    const detailDue=f.calm||f.raw>=(a.copy.after||0)
    const fieldDue=!!a.copy.field&&(f.calm||f.raw>=a.copy.field.at)
    if(this.update(a,detailDue,fieldDue)||layout||!a.view){
      const view=f.stage
      const {n,note}=a
      a.view=view
      stamp(n,view,view.compact)
      n.classList.remove('t-tight')
      if(view.rail){
        if(note)stamp(note.el,view,true)
        railAt(view,n,note)
        for(const older of this.floats)if(older!==note){older.el.remove();older.until=now}
      }else this.free(f,n,note,view,now)
    }
    if(a.note&&!a.note.until&&fieldDue)this.showNote(a.note,now)
  }
  free(f,n,note,view,now){
    const avoid=obstructions(view),faces=bounds(f)
    let primary=placeWords(view,line(n),anchor(f),avoid,faces)
    if(primary.hard||primary.covers){
      n.classList.add('t-tight')
      primary=placeWords(view,line(n),anchor(f),avoid,faces)
    }else if(view.compact&&f.beat.mode==='end'&&primary.top>view.floor*.45){
      // The two-line seal can miss the clear strip above the hair by a
      // few pixels. Keep the compact reading only when it actually fits.
      n.classList.add('t-tight')
      const above=placeWords(view,line(n),{x:view.x,y:view.floor*.385},avoid,faces)
      if(!above.hard&&!above.covers&&above.bottom<primary.top)primary=above
      else n.classList.remove('t-tight')
    }
    setPoint(n,primary)
    avoid.push(primary)
    if(note){
      stamp(note.el,view,view.compact)
      const p=placeWords(view,line(note.el),anchor(f,note.copy),avoid,faces)
      setPoint(note.el,p)
      avoid.push(p)
      note.rect=p
    }
    for(const older of this.floats)if(older!==note&&older.rect){
      const r=older.rect
      if(avoid.some(q=>collision(q,r.left,r.top,r.right-r.left,r.bottom-r.top)))older.until=now
    }
  }
  settle(v){
    if(!this.holding)return
    // Reflow the final receipt in place. A drawer or rotation must not
    // discard it, restart its animation or reset its original expiry.
    const note=this.heldNote
    for(const n of this.floats)if(n!==note)n.el.remove()
    this.floats=note?[note]:[]
    stamp(this.title,v,v.compact)
    this.title.classList.remove('t-tight')
    if(note)stamp(note.el,v,v.compact)
    if(v.rail)railAt(v,this.title,note)
    else{
      const avoid=obstructions(v)
      const primary=placeWords(v,line(this.title),{x:v.x,y:v.floor*.277},avoid,[])
      setPoint(this.title,primary)
      if(note){
        const size=line(note.el)
        note.rect=placeWords(v,size,{x:primary.x,y:primary.bottom+6+size.h},[...avoid,primary],[])
        setPoint(note.el,note.rect)
      }
    }
    this.heldView=v
  }
}
