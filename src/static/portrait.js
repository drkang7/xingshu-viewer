// The live viewer and the offline art proof use the same camera and the same actors.
// The camera can move closer, but never changes an actor's aspect ratio.
import {clamp,frac} from './core.js'
import {gleam,star} from './effects.js'

export function framing(W,H,view,zoom=0,dx=0,dy=0){
  const narrow=W/H<.96,pair=view==='pair',cat=view==='cat'
  const full=Math.min(H*(narrow?.656:.803),W*(pair?(narrow?.742:.546):(narrow?1.265:.81)))
  const foot0=narrow?Math.min(H*.895,H*.556+full*.5):H*.879
  const center0=W*(narrow?.5:.638)
  const max=pair?Math.min(3.25*H,W*1.75):Math.min(H*3.45,W*3.32)
  const z=clamp(zoom,0,1.42),k=Math.min(1,z),ease=k*k*(3-2*k)
  const height=full*Math.pow(max/full,z),eyeLine=pair?.107:cat?.101:.111
  const lift=clamp((z-1)*1.1,0,.48)
  const eyeY=(foot0-full*(1-eyeLine))*(1-k)+H*(narrow?.37:cat?.431:.387)*k+H*lift*.15
  const focusX=(pair?.5:narrow?(cat?.44:.56):cat?.50:.591)*W
  const center=center0*(1-ease)+(focusX-height*(pair?.013:cat?.121:-.093))*ease
  const panX=Math.max(0,height*.41-full*.31),panY=Math.max(0,height-full)
  return {height,foot:eyeY+height*(1-eyeLine)+clamp(dy,-panY,.26*panY),
    center:center+clamp(dx,-panX,panX),shift:pair?height*(.283-.052*ease):0}
}
function ripple(base,x,y,h,t,col){
  gleam(base,x,y,h*.4,h*.054,col,.48)
  base.save();base.translate(x,y);base.scale(1,.118)
  base.lineCap='round'
  for(let i=0;i<4;i++){
    const k=frac(t*.172+i/4)
    base.lineWidth=2.1+(1-k)*1.6
    base.strokeStyle=col
    base.globalAlpha=Math.sin(k*Math.PI)*.37
    const r=(.105+.34*k)*h
    for(let n=0;n<6;n++){
      const start=n*1.047+t*.117+1.3*i
      base.beginPath();base.arc(0,0,r,start,start+.77);base.stroke()
    }
  }
  base.restore()
}

export function paintPortrait({rig,base,lights,W,H,view,arts,ids,t,zoom=0,panX=0,panY=0,entry=1}){
  const {height,foot,center,shift}=framing(W,H,view,zoom,panX,panY)
  const characters=[]
  if(view!=='whale')characters.push({art:arts[0],x:center-shift,y:foot,h:height,mode:1,phase:3.1,col:'#f3be7a'})
  if(view!=='cat')characters.push({art:arts[1],x:center+shift,y:foot,h:height,mode:3,phase:.1,col:'#79deff'})
  base.clearRect(0,0,W,H);lights.clearRect(0,0,W,H)
  rig.begin(t,'day',Math.sin(t*.93)*.68)
  base.globalCompositeOperation='screen'
  lights.globalCompositeOperation='screen'
  for(const p of characters){
    const {art,x,y,h,mode,phase,col}=p
    const flip=art==='whale'&&mode===1||art.startsWith('hero')&&mode===3?-1:1
    const origin=(mode===3?-.093:.121),eye=flip*(art==='veil'?.026:art==='whale'?-.093:art.startsWith('hero')?.121:0)
    const cx=x+(origin-eye)*h+(1-entry)*h*(mode===3?.06:-.06),cy=y-h*.5
    const body={art,flip,x:cx,y:cy,h,mode,actorId:mode===3?ids[1]:ids[0],glow:.022}
    gleam(base,cx,cy,h*.54,h*.59,col,.193)
    if(y<H*1.12)ripple(base,cx+(mode===3?-.072:.057)*h,y-h*.011,h,t+phase,col)
    if(y<H*1.12)rig.draw({...body,alpha:.44,mirrorLine:y-h*.009})
    rig.draw(body)
    for(let j=0;j<48;j++){
      const z=frac(j*.368+t*(.053+.025*Math.sin(6.117*j))),amp=Math.sin(Math.PI*z)
      const a=t*.345+j*6.993+phase
      const px=cx+h*(.31+.118*Math.sin(j*2.473))*Math.cos(a)
      const py=y-h*(.014+z*.88)
      if(px<0||px>W||py<0||py>H)continue
      const sz=.0043*Math.min(H*1.4,h)*(.7+.35*Math.cos(14.67*j))
      gleam(lights,px,py,sz*2.2,sz*2.2,col,amp*.42)
      if(j%3===0)star(lights,px,py,sz*1.87,'#fffcea',amp*.9)
      if(mode===3&&j%2===0){
        lights.beginPath();lights.arc(px,py,sz*.94,0,Math.PI*2)
        lights.strokeStyle='#d3f9ff';lights.lineWidth=.8;lights.globalAlpha=amp*.65;lights.stroke()
      }
    }
  }
  lights.globalAlpha=1
  for(let i=0;i<114;i++){
    const x=frac(i*.381966+t*.00052)*W,y=frac(i*.6874+.01)*H*.548
    star(lights,x,y,i%8===0?3.6:1.45,'#f3f9ff',.5+.42*Math.cos(17.743*i+t*1.81))
  }
}
