// Capture only the scene's graphic layers. Keeping the WebGL copy in the same
// rendering task avoids readPixels and leaves preserveDrawingBuffer disabled.
const tints={
  dawn:[.8,[[0,'#887ad4'],[.32,'#ffb7a8'],[.58,'#ffdeb6'],[1,'#827896']]],
  dusk:[.97,[[0,'#763783'],[.3,'#ff7848'],[.51,'#ffbe72'],[.76,'#ad493a'],[1,'#2c1a61']]],
  night:[.72,[[0,'#273f8f'],[.33,'#134480'],[.57,'#205481'],[1,'#0f1d56']]]
}
function gradient(ctx,g,stops){
  for(const [p,color] of stops)g.addColorStop(p,color)
  ctx.fillStyle=g;ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height)
}
export function glass(c,w,h,opacity){
  c.save()
  c.globalAlpha=opacity
  gradient(c,c.createLinearGradient(0,0,0,h),
    [[0,'#031121a6'],[.23,'#061b2a04'],[.68,'transparent'],[.73,'#0817240f'],[1,'#03121bc7']])
  c.scale(1,h/w)
  const g=c.createRadialGradient(w*.5,w*.53,0,w*.5,w*.53,w*.73)
  g.addColorStop(.41,'transparent');g.addColorStop(.87,'#040e1830');g.addColorStop(1,'#040e1855')
  c.fillStyle=g;c.fillRect(0,0,w,w)
  c.restore()
}
export function tintSky(c,w,h,phase){
  const tint=tints[phase]
  if(!tint)return
  c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=tint[0]
  gradient(c,c.createLinearGradient(0,0,0,h),tint[1]);c.restore()
}
export class StageOutput{
  constructor(){
    this.listeners=new Map()
    this.ctx=null;this.plate=null
  }
  subscribe(fn,due){
    if(typeof fn!=='function')throw new TypeError('Expected a frame listener')
    this.listeners.set(fn,due)
    return ()=>{
      this.listeners.delete(fn)
      if(!this.listeners.size){
        this.screen?.classList.remove('theatre-preview')
        if(this.screen)this.ctx.canvas.remove()
        this.screen=null;this.ctx=null;this.plate=null;this.foreground=null
      }
    }
  }
  background(c,image,rect,ratio){
    if(!image.complete||!image.naturalWidth)return
    const style=getComputedStyle(image)
    const filter=style.filter
    let sheet=image
    // Apply the stable time-of-day grade once per plate. During transitions
    // use the intermediate CSS filter directly, without allocating sheets.
    if(filter!=='none'&&'filter' in c){
      if(this.plate?.image===image&&this.plate.filter===filter)sheet=this.plate.sheet
      else if(!image.getAnimations().length){
        sheet=document.createElement('canvas')
        sheet.width=image.naturalWidth;sheet.height=image.naturalHeight
        const brush=sheet.getContext('2d')
        brush.filter=filter;brush.drawImage(image,0,0)
        this.plate={image,filter,sheet}
      }else c.filter=filter
    }
    c.globalAlpha=Number(style.opacity)
    c.drawImage(sheet,rect.x*ratio,rect.y*ratio,rect.width*ratio,rect.height*ratio)
    c.globalAlpha=1;c.filter='none'
  }
  draw(seconds,stage,sky,souls,fx,software=false){
    if(!this.listeners.size)return
    const w=fx.width,h=fx.height
    if(!w||!h||!stage.clientWidth)return
    // Decide once, before copying any GPU layers. One timestamp covers the
    // whole sample, so an expensive composite cannot push a 30 Hz clip to 20.
    const at=performance.now(),ready=[]
    for(const [fn,due] of this.listeners){
      try{if(!due||due(at))ready.push(fn)}catch(err){globalThis.reportError?.(err)}
    }
    // On the software path the same canvas is also the visible stage.
    if(!ready.length&&!software)return
    const ratio=w/stage.clientWidth
    const c=this.ctx??=document.createElement('canvas').getContext('2d',{alpha:false})
    if(c.canvas.width!==w||c.canvas.height!==h){
      c.canvas.width=w;c.canvas.height=h
    }
    c.save()
    c.fillStyle='#112537';c.fillRect(0,0,w,h)
    const layer=stage.querySelector('#painting'),area=layer.getBoundingClientRect()
    for(const im of layer.children)this.background(c,im,area,ratio)
    tintSky(c,w,h,document.body.dataset.phase)
    for(const layer of [sky,souls,fx])if(layer.width&&layer.height)c.drawImage(layer,0,0,w,h)
    const wings=stage.querySelector('#wings canvas,#wings img')
    const r=wings&&(wings.tagName==='CANVAS'||wings.complete&&wings.naturalWidth)?wings.getBoundingClientRect():null
    const alpha=Number(getComputedStyle(stage.querySelector('#glass')).opacity)
    // The outer leaves and matte are unchanged when the lens dollies.
    // They are combined at native resolution when the frame actually moves.
    const key=[w,h,alpha,r?.x,r?.y,r?.width,r?.height].join('|')
    if(this.foreground?.key!==key||this.foreground.wings!==wings){
      const image=this.foreground?.image||document.createElement('canvas')
      if(image.width!==w||image.height!==h){image.width=w;image.height=h}
      const layer=image.getContext('2d')
      layer.clearRect(0,0,w,h)
      if(r)layer.drawImage(wings,r.x*ratio,r.y*ratio,r.width*ratio,r.height*ratio)
      glass(layer,w,h,alpha)
      this.foreground={image,wings,key}
    }
    c.drawImage(this.foreground.image,0,0)
    c.restore()
    // On a software rasterizer the browser would composite every graphic
    // layer twice, once for the movie and again for the visible viewport.
    // Present our finished frame behind the untouched interactive HUD.
    if(software&&!this.screen){
      this.screen=stage
      c.canvas.className='theatre-feed'
      c.canvas.setAttribute('aria-hidden','true')
      stage.append(c.canvas)
      stage.classList.add('theatre-preview')
    }
    for(const fn of ready){
      if(!this.listeners.has(fn))continue
      try{fn(c.canvas,seconds,at)}catch(err){globalThis.reportError?.(err)}
    }
  }
}
