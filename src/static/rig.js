// One rigid card per bone. All four corners receive exactly the same isometry.
// Vertex coordinates are never displaced by time, wind, breathing or gaze.
import {asset,clamp} from './core.js'
import {Players} from './players.js'

const vertex=`#version 300 es
precision highp float;
uniform vec4 rect;
uniform vec2 viewport;
uniform vec3 axis;
uniform vec2 water;
out vec2 uv;
out float depth;
out float height;
void main(){
  uv=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
  vec2 offset=(uv-.5)*rect.zw;
  offset.x*=axis.z;
  vec2 p=rect.xy+mat2(axis.x,axis.y,-axis.y,axis.x)*offset;
  depth=(water.x-p.y)/water.y;
  height=p.y;
  if(water.x>0.)p.y=water.x+.69*(water.x-p.y);
  vec2 clip=p*2./viewport-1.;
  gl_Position=vec4(clip.x,-clip.y,0.,1.);
}`
const fragment=`#version 300 es
precision mediump float;
in vec2 uv;
in float depth;
in float height;
uniform sampler2D sheet;
uniform vec4 tint;
uniform vec4 fx;
uniform highp vec2 water;
out vec4 color;
void main(){
  vec4 c=texture(sheet,uv);
  if(c.a<.002)discard;
  float l=dot(c.rgb,vec3(.26,.62,.12));
  vec3 m=c.rgb*tint.rgb;
  m=mix(m,vec3(l*.66,l*1.16,l*1.28),fx.z*.25);
  m=mix(m,vec3(.56,.79,.90)*c.a,fx.x);
  m+=vec3(.79,.99,1.)*c.a*fx.y;
  float veil=fx.z*(.5+.5*sin(height*.049-fx.w*1.6));
  color=vec4(m,c.a)*tint.a*(1.-veil*.12);
  if(water.x>0.){
    color*=vec4(.6,.80,1.,1.)*(1.-smoothstep(.01,.31,depth))*(.76+.19*sin(265.*depth-.75*fx.w));
  }
}`
function compile(gl,type,code){
  const s=gl.createShader(type)
  gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('shader')
  return s
}
const phaseColor={day:[1.01,1.01,1],dawn:[1.05,.98,.95],dusk:[1.06,.918,.85],night:[.74,.84,.99]}
export class Rig {
  constructor(canvas,{flat=false}={}){
    this.node=canvas
    this.players=new Players()
    this.map=new Map()
    const gl=flat?null:canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true,powerPreference:'low-power'})
    if(!gl){this.ctx=canvas.getContext('2d',{willReadFrequently:flat||undefined});return}
    this.gl=gl
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.dropShop()})
    canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.init()})
    try{this.init()}catch{
      const next=canvas.cloneNode(false)
      canvas.replaceWith(next);this.node=next;this.gl=null;this.ctx=next.getContext('2d')
    }
  }
  init(){
    const gl=this.gl
    this.map.clear()
    const p=gl.createProgram()
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const sh=compile(gl,type,code)
      gl.attachShader(p,sh);gl.deleteShader(sh)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('link')
    gl.useProgram(p);this.p=p
    this.u=Object.fromEntries(['rect','axis','viewport','water','tint','fx'].map(k=>[k,gl.getUniformLocation(p,k)]))
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  }
  release(){
    this.dropShop()
    if(this.gl&&!this.lost)for(const {texture} of this.map.values())this.gl.deleteTexture(texture)
    this.map.clear();this.players.clear()
    this.resize(1,1,1)
  }
  resize(w,h,r){
    this.w=w;this.h=h
    const width=Math.round(w*r),height=Math.round(h*r)
    if(this.node.width!==width)this.node.width=width
    if(this.node.height!==height)this.node.height=height
    if(this.ctx)this.ctx.setTransform(r,0,0,r,0,0)
    else this.gl.viewport(0,0,width,height)
  }
  begin(t,phase,wind){
    this.t=t;this.wind=wind;this.tone=phaseColor[phase]||phaseColor.day
    this.players.begin(t,wind)
    if(this.lost)return
    if(this.ctx){this.ctx.clearRect(0,0,this.w,this.h);return}
    const gl=this.gl
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(this.u.viewport,this.w,this.h)
    if(!this.sweep||t-this.sweep>3){
      this.sweep=t
      for(const [img,slot] of this.map)if(t-slot.last>9){gl.deleteTexture(slot.texture);this.map.delete(img)}
    }
  }
  dropShop(){
    const job=this.shop
    this.shop=null
    if(job?.bitmap){job.bitmap.close();job.bitmap=null}
  }
  // The large shop is a single HTML image shared by many views. Prepare
  // full premultiplied pixels once per texture. Only a visible frame can
  // claim them, and the original image stays the sole GL cache key.
  shopReady(img){
    if(this.shop?.img===img)return !this.shop.pending
    if(typeof createImageBitmap!=='function'||this.map.has(img))return true
    this.dropShop()
    const job=this.shop={img,pending:true}
    createImageBitmap(img,{premultiplyAlpha:'premultiply'}).then(bitmap=>{
      job.pending=false
      if(job!==this.shop||this.lost){bitmap.close();return}
      job.bitmap=bitmap
      // A focus change may hide the shop before the next frame.
      setTimeout(()=>{if(job.bitmap){job.bitmap.close();job.bitmap=null}},500)
    },()=>{job.pending=false})
    return false
  }
  texture(img){
    const gl=this.gl
    let slot=this.map.get(img)
    if(!slot){
      const texture=gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D,texture)
      const job=this.shop?.img===img?this.shop:null
      try{
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,job?.bitmap||img)
      }finally{
        if(job)this.dropShop()
      }
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
      slot={texture};this.map.set(img,slot)
    }else gl.bindTexture(gl.TEXTURE_2D,slot.texture)
    slot.last=this.t
  }
  draw(o){
    const {art,x,y,h,angle=0,mode=0,flip=1,glow=0,fog=0,veil=0,alpha=1,mirrorLine=0}=o
    const img=asset(art)
    if(!img||this.lost||!(h>0))return
    const w=o.w||h*img.naturalWidth/img.naturalHeight
    if(x+w<0||x-w>this.w||y+h<0||y-h>this.h)return
    const gl=this.gl,u=this.u,c=this.ctx
    if(gl&&art==='counter'&&!this.shopReady(img))return
    if(gl){
      gl.uniform2f(u.water,mirrorLine,h)
      gl.uniform4f(u.tint,...this.tone,alpha)
      gl.uniform4f(u.fx,clamp(fog,0,.75),glow,veil,this.t)
    }
    const paint=(source,cx,cy,width,height,rot)=>{
      if(c){
        c.save()
        if(mirrorLine>0){
          c.beginPath();c.rect(0,mirrorLine,this.w,this.h-mirrorLine);c.clip()
          c.translate(0,1.69*mirrorLine);c.scale(1,-.69)
        }
        c.translate(cx,cy);c.rotate(rot);c.scale(flip,1)
        c.globalAlpha=alpha*(1-fog)*(1-veil*.1)
        c.drawImage(source,-width/2,-height/2,width,height)
        c.restore();return
      }
      this.texture(source)
      gl.uniform4f(u.rect,cx,cy,width,height)
      gl.uniform3f(u.axis,Math.cos(rot),Math.sin(rot),flip)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    if(mode&&this.players.render(o,img,paint))return
    paint(img,x,y,w,h,angle)
  }
}
