import {asset,S,clamp,frac,active,eventKind,emit,painting} from './core.js'
import {Breeze,snowFields,stormFields,sandFields} from './breeze.js'
export const breeze=new Breeze()

const tau=Math.PI*2, {sin,cos}=Math
const glows=new Map()
function sprite(c,k,x,y,w,h,opacity,angle=0,blend='source-over'){
  if(opacity<=0||w<=0||h<=0)return
  const image=asset(k)
  if(!image)return
  c.save()
  c.globalAlpha=clamp(opacity,0,1)
  c.globalCompositeOperation=blend
  c.translate(x,y);c.rotate(angle)
  c.drawImage(image,-w*.5,-h*.5,w,h)
  c.restore()
}
export function gleam(ctx,x,y,rx,ry,color,opacity=1){
  if(!glows.has(color)){
    const node=document.createElement('canvas')
    node.width=node.height=160
    const c=node.getContext('2d')
    const g=c.createRadialGradient(80,80,0,80,80,80)
    g.addColorStop(0,color);g.addColorStop(.38,color+'85');g.addColorStop(.7,color+'28');g.addColorStop(1,color+'00')
    c.fillStyle=g;c.fillRect(0,0,160,160)
    glows.set(color,node)
  }
  if(opacity<=0||rx<=0||ry<=0)return
  ctx.globalAlpha=clamp(opacity,0,1);ctx.drawImage(glows.get(color),x-rx,y-ry,rx*2,ry*2);ctx.globalAlpha=1
}
function line(ctx,col,alpha,w=1){
  ctx.strokeStyle=col;ctx.globalAlpha=clamp(alpha,0,1)
  ctx.lineWidth=w;ctx.stroke();ctx.globalAlpha=1
}
export function star(c,x,y,r,color,alpha){
  if(r<=0||alpha<=0)return
  c.save();c.translate(x,y)
  c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(.04*r,0,.63*r,0);c.quadraticCurveTo(0,0,0,r)
  c.quadraticCurveTo(0,0,-.63*r,0);c.quadraticCurveTo(0,0,0,-r)
  c.fillStyle=color;c.globalAlpha=clamp(alpha,0,1);c.fill();c.restore()
}
export function orbit(c,x,y,r,t,color,tilt=.22,intensity=1){
  if(!(r>0))return
  c.save();c.translate(x,y);c.scale(1,tilt)
  c.beginPath();c.arc(0,0,r,0,tau)
  line(c,color,.38*intensity,1.1)
  c.beginPath();c.arc(0,0,.92*r,0,tau);line(c,color,.3*intensity,.9)
  c.rotate(t*.12)
  for(let j=0;j<8;j++){
    c.rotate(tau/8)
    c.beginPath()
    c.arc(0,0,r*1.08,.06,.67)
    for(let n=0;n<9;n++){
      const a=.07*n+.12,u=cos(a),v=sin(a)
      c.moveTo(r*.82*u,r*.82*v);c.lineTo(r*(.85+.05*(n%2))*u,r*(.85+.05*(n%2))*v)
    }
    line(c,color,.62*intensity,.88)
    c.beginPath();c.moveTo(r*.74,0);c.lineTo(r,.11*r);c.lineTo(r*1.2,0);c.lineTo(r,-.11*r);c.closePath()
    line(c,color,.7*intensity,1.2)
  }
  c.restore()
  for(let i=0;i<5;i++){
    const a=t*.59+i*tau/5
    const xx=x+cos(a)*r,yy=y+sin(a)*r*tilt
    gleam(c,xx,yy,r*.12,r*.06,color,.62*intensity)
    star(c,xx,yy,r*.044,'#fffdea',intensity)
  }
}
const rng=i=>frac(Math.sin(i*13.760+1.117)*34812.181)
const dust=Array.from({length:212},(_,i)=>[rng(i+9),rng(i+215),rng(i+530),rng(i+900)])
let cloudLayer=null,softPlate=null,lastCloud=null
export function climate(c,w,h,t,cam,front,protectedArea,software=false,sample=null){
  const z=sample?.painting??painting(),skyPhase=sample?.phase??S.phase
  const wind=sample?.wind??breeze
  const night=skyPhase==='night',snow=snowFields.has(z),rain=stormFields.has(z)
  const indoors=z==='cave'||z?.startsWith('room_')
  const sand=sandFields.has(z),deep=z==='whale_deep'||z==='red_smokers',kiln=z==='star_kiln'
  t=wind.t
  const ratio=Math.min(1.6,h/820)
  c.save()
  if(!front){
    c.globalCompositeOperation='screen'
    if((night&&!deep&&!rain&&!indoors&&z!=='jade_creek_mine')||z==='taixu_leyline'){
      for(let i=0;i<185;i++){
        const [x,y,b,s]=dust[i]
        const px=frac(x+t*.0007+cam.dx*.02)*w,py=(1-y*y)*h*.43
        const a=(.52+.4*sin(4*s*t+b*12))*Math.min(1,y*2)
        if(i%11===0)star(c,px,py,2.5+s*3,'#efedff',a)
        else{c.fillStyle='#eeeaff';c.globalAlpha=a;c.fillRect(px,py,s+1.1,s+1.1)}
      }
      if((t%14)<1.1){
        const k=(t%14)/1.1,x=w*(.86-.42*k),y=h*(.01+.315*k)
        const g=c.createLinearGradient(x,y,x+120,y-46)
        g.addColorStop(0,'#edfeff');g.addColorStop(1,'#d0f6ff00')
        c.beginPath();c.moveTo(x,y);c.lineTo(x+120,y-46);line(c,g,sin(k*Math.PI),1.3)
        star(c,x,y,5,'#ffffff',sin(k*Math.PI))
      }
    }
    // Rays and cloud banks have no sharp edges. Group those broad washes
    // on the software canvas, keeping stars, weather, wards and leaves on
    // the full-resolution layer. The GPU path stays unchanged.
    const sky=c
    const cache=software&&!indoors
    const refresh=!cache||!lastCloud||lastCloud.zone!==z||lastCloud.phase!==skyPhase||
      lastCloud.width!==c.canvas.width||lastCloud.height!==c.canvas.height||
      Math.abs(cam.dx-lastCloud.dx)>.006||Math.abs(cam.dy-lastCloud.dy)>.024||
      Math.abs(t-lastCloud.t)>.147
    if(cache&&refresh){
      const s=Math.min(1,526/Math.max(w,h)),x=Math.ceil(s*w),y=Math.ceil(s*h)
      cloudLayer??=document.createElement('canvas').getContext('2d')
      softPlate??=document.createElement('canvas').getContext('2d')
      c=cloudLayer
      if(c.canvas.width!==x||c.canvas.height!==y){c.canvas.width=x;c.canvas.height=y}
      c.setTransform(x/w,0,0,y/h,0,0);c.clearRect(0,0,w,h)
      c.globalCompositeOperation='screen';c.globalAlpha=1
    }
    if(refresh&&!night&&!rain&&!indoors){
      const ox=w*(skyPhase==='dusk'?.75:.36)+cam.dx*100
      const sun=deep?'#72f6ff':kiln?'#ff7a36':skyPhase==='dusk'?'#ffa348':skyPhase==='dawn'?'#ffd3aa':'#fff3cb'
      for(let i=0;i<7;i++){
        const x=ox+w*(.1*sin(t*.08+i*.9)),end=x-w*(.36+.05*sin(.08*t+i))
        const d=w*(.008+rng(i)*.06)
        const beam=c.createLinearGradient(ox,0,end,h*.88)
        beam.addColorStop(0,sun+'19');beam.addColorStop(1,sun+'00')
        c.beginPath();c.moveTo(x,0);c.lineTo(x+d,0);c.lineTo(end+d*2,h*.86);c.lineTo(end,h*.86);c.closePath()
        c.fillStyle=beam;c.globalAlpha=.74;c.fill()
      }
      gleam(c,ox,h*.24,w*.34,h*.55,sun,.135)
    }
    for(let i=0;i<(indoors||!refresh?0:9);i++){
      const [x,y,b,s]=dust[i+94]
      const px=frac(x+t*(.006+.005*b)+cam.dx*.07)*w*1.42-w*.21
      gleam(c,px,h*(.47+y*.18+.03*sin(t*.33+s*9)+cam.dy*.08),w*.28,h*(.034+.06*b),night?'#96ccff':'#bfe5e3',.08+b*.076)
    }
    for(let i=0;i<(indoors||!refresh?0:4);i++){
      const x=(frac(t*.007+i*.255+cam.dx*.13)*1.67-.32)*w
      const y=h*(.43+.038*sin(t*.17+i*3.2)+i*.035)
      sprite(c,'embersFx3',x,y,w*.57,h*.156,night?.09:.114,0,'screen')
    }
    if(c!==sky){
      const {width,height}=sky.canvas
      if(softPlate.canvas.width!==width||softPlate.canvas.height!==height){
        softPlate.canvas.width=width;softPlate.canvas.height=height
      }
      softPlate.globalCompositeOperation='copy'
      softPlate.drawImage(c.canvas,0,0,width,height)
      lastCloud={zone:z,phase:skyPhase,dx:cam.dx,dy:cam.dy,width,height,t}
      c=sky
    }
    if(cache){
      c.save();c.resetTransform()
      if(!night&&z!=='taixu_leyline')c.globalCompositeOperation='source-over'
      c.globalAlpha=1;c.drawImage(softPlate.canvas,0,0);c.restore()
    }
    if(z==='vent_bay'||deep||kiln){
      for(let i=0;i<15;i++){
        const [x,y,b,s]=dust[i+51],k=frac(y+t*(.019+.045*b))
        const left=frac(x+cam.dx*.07+.016*sin(t*.62+7*s))*w
        const lift=h*((deep?.91:.76)-k*(deep?.82:.28))
        const alpha=sin(k*Math.PI)
        if(deep){
          c.beginPath();c.arc(left,lift,ratio*(.5+2.25*b),.25,5.5)
          line(c,'#a2f8ff',alpha*.38,.85)
        }else if(kiln)gleam(c,left,lift,1.4+b*4,3+b*7,'#ff893d',alpha*.88)
        else gleam(c,left,lift,w*.068,h*(.022+k*.06),'#fffafa',alpha*.15)
      }
    }
    if(protectedArea){
      const x=w*.5+cam.dx*w*.1,y=h*.8,r=w*.46,ry=Math.min(h*.64,r*.72)
      gleam(c,x,y,r*1.44,ry*1.56,'#ffab45',.115)
      for(let i=0;i<3;i++){
        c.beginPath();c.ellipse(x,y,r-6*i,Math.max(1,ry-6*i),0,3.26,6.16)
        line(c,'#ffde91',.17+.095*cos(t+i),i===0?1.5:.65)
      }
      for(let i=0;i<28;i++){
        const a=Math.PI+frac(i/28+.006*t)*Math.PI
        star(c,x+cos(a)*r,y+sin(a)*ry,4+sin(t+i)*2,'#ffdc8a',.72)
      }
    }
    if(rain&&sin(t*1.34)>.986)gleam(c,w*.54,h*.23,w*.57,h*.76,'#d4bfff',(sin(t*1.34)-.986)*19)
  }
  const count=rain?(front?48:96):snow?(front?29:67):front?10:29
  for(let i=0;i<count;i++){
    const [x,y,b,s]=dust[i+(front?32:0)],k=(front?1.03:.54)*(.45+b)
    const px=(frac(x+cam.dx*.04*k+(rain?-.064*t:.006*t+wind.distance*(sand?.024:.008))*k+.008*cos(s*42+t*.37)))*w
    const py=frac(y+cam.dy*.08*k+t*(rain?.37:snow?.042:sand?-.003:-.014)*k)*h
    const a=(.54+.39*sin(3*x+t*(.75+2*s)))*Math.min(1,py/120,(h-py)/110)
    if(rain){c.beginPath();c.moveTo(px,py);c.lineTo(px-6*k,py+17*k);line(c,'#cadeff',a*.31,.82);continue}
    {
      const col=deep?'#7afcff':kiln?'#ff9136':sand?'#efcd98':snow?'#ffffff':protectedArea&&i%2?'#ffce70':i%3?'#fff0aa':'#88ffef'
      const r=(front?8:5)*(.44+b)*ratio
      gleam(c,px,py,r,r,col,a*.65)
      if(i%7===0)star(c,px,py,r*.76,'#fff6d5',a)
      else{c.fillStyle='#fff8df';c.globalAlpha=a;c.fillRect(px,py,1.15+k,1.15+k)}
    }
  }
  if(!indoors)wind.paint(c,front,night)
  c.restore()
}
export function link(c,a,b,t){
  c.save();c.globalCompositeOperation='screen'
  const dy=a.h*.53,dx=b.x-a.x
  for(let i=0;i<4;i++){
    const phase=t*1.1+i*1.55
    const point=k=>[a.x+k*dx,(a.y-dy)*(1-k)+(b.y-b.h*.5)*k+sin(k*Math.PI)*(dy*.43+sin(phase+6*k)*22)]
    const g=c.createLinearGradient(a.x,a.y,b.x,b.y)
    g.addColorStop(0,'#79ffb8');g.addColorStop(1,'#8acaff')
    c.beginPath()
    for(let j=0;j<=48;j++)c.lineTo(...point(j/48))
    line(c,g,.56,1.25)
    const p=point(frac(t*.32+i*.25));star(c,...p,7,'#fcffe8',.92);gleam(c,...p,24,24,'#98feed',.7)
  }
  c.restore()
}
export function aura(c,p,t,front){
  const {x,y,h,kind,main,whale}=p
  const col=whale?'#8cdeff':main?'#6bffdf':p.color||'#e4c67a'
  const size=main&&S.me.cult?.52:whale?.34:.25
  const fy=y-h*.015
  if(!front){
    gleam(c,x,fy,h*(main||whale?.53:.32),h*.062,'#0a1a23',.87)
    if(kind==='object'||kind==='beast')return
    if(main||whale||p.focus){
      gleam(c,x,fy,h*size*1.6,h*.26,col,.27)
      orbit(c,x,fy,h*size,t,col,.2)
      if(main&&S.me.cult){
        c.save();c.globalCompositeOperation='screen'
        sprite(c,'daoSeal',x,fy-h*.45,h*.94,h*.94,.24+.04*sin(t*.6),-t*.057,'screen')
        sprite(c,'daoSeal',x,fy,h*1.38,h*.278,.56,0,'screen')
        orbit(c,x,fy-h*.45,h*.38,-t,'#ffdc8c',1,.45)
        const g=c.createLinearGradient(x,y,x,y-h*1.19)
        g.addColorStop(0,'#b0fbdd51');g.addColorStop(.93,'#7feae500')
        c.fillStyle=g
        for(let j=0;j<13;j++){
          const s=frac(rng(j)+.25*t)
          c.globalAlpha=.7*sin(s*Math.PI)
          c.fillRect(x+h*.41*sin(j*49.91+.36*t),fy-h*s,h*.007,h*s)
        }
        c.restore()
      }
    }else if(p.color)gleam(c,x,fy,h*.33,h*.087,col,.56)
  }else if(main||whale||p.focus){
    c.save();c.globalCompositeOperation='screen'
    for(let i=0;i<26;i++){
      const [u,v,b]=dust[i]
      const f=frac(v+t*(.14+b*.19)),a=t*(.6+b*.46)+u*tau
      const px=x+h*size*cos(a)*(.64+.56*b),py=fy-h*f*(main?1.05:.77)
      const alpha=sin(Math.PI*f)*(.48+.52*b)
      gleam(c,px,py,6,6,i%2?col:'#ffd984',.81*alpha)
      star(c,px,py,3+b*3,'#fff9e5',alpha)
    }
    if(whale||main&&S.me.veiled){
      for(let k=0;k<3;k++){
        c.beginPath()
        const width=h*size
        for(let j=0;j<=40;j++){
          const a=j/40*Math.PI*1.32+t*.49+k*2.1
          c.lineTo(x+cos(a)*width*(.92+.2*sin(.87*a)),fy-h*(.035+.61*j/40)+h*.08*sin(a))
        }
        line(c,whale?'#94dbff':'#b6fff3',.28,1.45)
      }
    }
    c.restore()
  }
}
const theatre=[]
export function showEvent(ev,anchor,replay=false){
  if(!ev)return
  const kind=eventKind(ev)
  const need={smoke:['embersFx0','embersFx1'],break:['daoSeal','waveFx3','embersFx2'],
    forge:['daoSeal','embersFx2','waveFx2'],battle:['waveFx0','waveFx1'],rift:['daoSeal','waveFx1','waveFx3'],gift:['tools1','waveFx2'],letter:['tools7']}
  for(const key of need[kind]||[])asset(key)
  if(replay)theatre.length=0
  const duration=kind==='letter'?2300:replay?4850:3650
  theatre.push({kind,ev,start:performance.now(),anchor,replay,duration})
  if(theatre.length>5)theatre.shift()
  emit('sound',kind)
  return duration
}
export function endReplay(){theatre.length=0}
export function spectacle(c,w,h,now,positions){
  for(let i=theatre.length-1;i>=0;i--){
    const {start,kind,anchor,duration,ev}=theatre[i]
    const t=clamp((now-start)/duration,0,1)
    if(t>=1){theatre.splice(i,1);continue}
    const site=positions.get(anchor),focused=site&&site.x>0&&site.x<w&&site.y>0&&site.y<h
    const sky=(kind==='rift'||kind==='forge'||kind==='break')&&!focused
    const p=focused?site:{x:w*.5,y:sky?h*.485:h*.65,h:h*.24},x=p.x,y=p.y-p.h*.47,r=Math.min(h,w)*.275
    const a=Math.max(0,sin(Math.PI*t))
    c.save();c.globalCompositeOperation='screen'
    if(kind==='letter'||kind==='gift'){
      const sending=kind==='letter'&&ev.outgoing
      const f=sending?1-t*t:1-Math.pow(1-t,4),sx=x<w*.55?w*1.04:-w*.04
      const path=j=>[sx+(x-sx)*j,h*.19*(1-j)+y*j-sin(j*Math.PI)*h*.13]
      const pos=path(f)
      for(let j=1;j<40;j++){
        const k=path(clamp(f+(sending?1:-1)*j*.003,0,1))
        gleam(c,...k,12-j*.18,9,kind==='gift'?'#ffbb46':'#a5eefe',a*(1-j/40)*.38)
      }
      gleam(c,...pos,r*.45,r*.45,'#ffdb92',a*.59)
      if(kind==='gift'){
        sprite(c,'waveFx2',pos[0],pos[1],r*(.46+a),r*(.48+a),a*.9,-t*.78)
        sprite(c,'embersFx2',x,y,r*1.4,r*.58,Math.max(0,a*(t-.42)*3))
      }
      const ob=asset(kind==='gift'?'tools1':'tools7')
      if(ob){
        c.globalCompositeOperation='source-over';c.translate(...pos);c.rotate(-.15+.24*sin(t*12))
        const s=r*(.28+.27*a);c.globalAlpha=Math.min(1,a*3);c.drawImage(ob,-s/2,-s/2,s,s)
      }
    }else if(kind==='smoke'){
      c.globalCompositeOperation='source-over'
      sprite(c,'embersFx1',x,y,r*(.46+a),r*(.36+a),clamp(1-t*1.6,0,1)*1.82)
      sprite(c,'embersFx0',x+r*.24*t,y-r*t*.73,r*(.28+t*1.85),r*(.24+t*1.37),a*.96,t*.25)
      for(let j=0;j<26;j++){
        const [u,v,b]=dust[j],s=r*(.06+t*.39)
        gleam(c,x+(u-.5)*r*t*2,y+r*.19-t*r*(v+1.5),s,s,'#394253',a*.75)
        gleam(c,x+(v-.5)*r,y+r*.3-t*r*(b+1),4,7,'#ff9f48',a)
      }
      gleam(c,x,y,r*(.8-t),r*(.8-t),'#ff862d',.8-t)
    }else if(kind==='battle'){
      const s1=clamp(t*1.53,0,1),s2=clamp((t-.29)*1.52,0,1)
      sprite(c,'waveFx0',x-r*.25*(1-s1),y,r*(.25+1.78*s1),r*(.24+1.5*s1),Math.sin(s1*Math.PI),s1*1.45-.4)
      sprite(c,'waveFx1',x+r*.23*(1-s2),y,r*(.45+s2*1.69),r*(.5+s2*1.69),Math.sin(s2*Math.PI),.7-s2)
      c.translate(x,y)
      for(let i=0;i<6;i++){
        const k=clamp(t*2.65-i*.24,0,1)
        if(!k||k===1)continue
        c.rotate(i%2?1.56:-1.21)
        c.beginPath();c.moveTo(-r*1.4,0);c.quadraticCurveTo(0,-r*.45*k,r*1.6,k*r*.5)
        line(c,i%2?'#ffbd7d':'#d5f5ff',sin(k*Math.PI),6*(1-k)+.5)
        gleam(c,0,0,r*.65,r*.18,'#ff7736',sin(k*Math.PI))
      }
    }else{
      const col=kind==='break'?'#ffda76':kind==='forge'?'#f6b265':kind==='rift'?'#ce8bff':'#9efcef'
      if(kind==='forge'||kind==='break'||kind==='rift'){
        const s=1-Math.pow(1-t,4),cx=x,cy=y-r*.04
        const size=r*(.44+s*1.2+.08*sin(t*12))
        gleam(c,cx,cy,size*.66,size*.66,'#160f2a',a*.54)
        sprite(c,'daoSeal',cx,cy,size,size,a*.79,t*1.36)
        sprite(c,'embersFx2',cx,cy+r*.27,r*(.7+1.94*s),r*1.12,a*.94)
        if(kind==='forge')sprite(c,'waveFx2',cx,cy,size*.86,size*.86,a*1.23,.8-t*1.72)
        if(kind==='rift')sprite(c,'waveFx1',cx,cy,size*.92,size*.92,a,.8-t*1.64)
        if(kind==='break')sprite(c,'waveFx3',cx,y*.46,r*1.2,Math.max(12,y*1.22),a*(.78+.2*sin(49*t)))
      }
      gleam(c,x,y,r*(.32+t),r*1.2,col,a*.49)
      if(kind==='break'||kind==='rift'){
        gleam(c,x,y,r*.66*a,h,col,a*.91)
        gleam(c,x,y,r*.125*a,h,'#ffffff',a*.91)
      }
      for(let j=0;j<3;j++){
        const k=frac(t*1.3+j/3)
        orbit(c,x,y+r*.31,r*k*1.82,now/90+j,col,kind==='forge'?.46:.22,(1-k)*a)
      }
      for(let j=0;j<46;j++){
        const [u,v,b]=dust[j],q=t*r*(.6+v)
        const px=x+q*cos(u*tau),py=y+q*sin(u*tau)-r*t*t*1.1
        gleam(c,px,py,8,8,col,a);star(c,px,py,5+b*8,'#fff8cf',a)
      }
    }
    c.restore()
  }
}
