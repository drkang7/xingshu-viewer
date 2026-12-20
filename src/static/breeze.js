// Weather has its own bounded clock. A tab left open for hours, a drag or
// a dropped frame cannot multiply the displacement by the age of the page.
const {sin,cos,PI}=Math
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const fract=v=>v-Math.floor(v)
const random=i=>fract(Math.sin(i*192.517+13.5)*58387.382)
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const foliage={
  spirit_market:'peach',central_plaza:'peach',lingxi_town:'peach',
  herb_garden:'wisteria',spirit_valley:'wisteria',emerald_ridge:'gold',celestial_herb_abyss:'lotus',
  tea_house:'maple',ancient_sword_tomb:'maple',crimson_mangrove:'maple',
  bamboo_mist_slope:'bamboo',root_cliff:'bamboo',mist_grove:'bamboo',amber_lake:'gold',ironwood_isle:'maple'
}
// At the top edge, detach most petals beneath a real branch in the painting.
// A few start higher up aloft. These normalized spans are independent of pixels.
const canopy={
  root_cliff:[0,.37],mist_grove:[0,.39],amber_lake:[0,.58],ironwood_isle:[0,.43],
  spirit_market:[0,.42],central_plaza:[.63,.99],lingxi_town:[.68,.99],
  herb_garden:[0,.24],spirit_valley:[.015,.62],emerald_ridge:[0,.32],
  tea_house:[.055,.57],ancient_sword_tomb:[0,.53],celestial_herb_abyss:[.015,.54]
}
const tones={
  peach:['#fff4f0','#ffc9d3','#e897a5'],wisteria:['#fff7fd','#e7cfff','#ab8bdd'],gold:['#fff8c6','#ffdd92','#e4a75b'],
  lotus:['#ffc3c4','#ee788f','#c24c66'],maple:['#ffd085','#df8240','#ad5129'],
  bamboo:['#edf4b2','#abce7b','#568846']
}
export const leafFor=z=>Object.hasOwn(foliage,z)?foliage[z]:''
export const snowFields=new Set(['aurora_bridge','hanging_glacier','polar_sea','azure_sword_peak','beiguan_post','frost_steppe','snow_pine_hollow',
  'cold_iron_ridge','ice_harbor_camp','glacial_pass','snow_canyon','shattered_glacier',
  'howling_peak','frozen_sanctum','thousand_blade_cliff'])
export const stormFields=new Set(['thunder_eye','storm_ridge','tribulation_altar','maelstrom_trench'])
export const sandFields=new Set(['singing_wash','glass_dunes','cinnabar_fault','gale_wasteland','west_courier_town','redstone_quarry','wild_bazaar_ruin'])
export function density(width,height,level){
  if(level===0)return 0
  return Math.round(clamp(Math.sqrt(width*height/1200000)*10,5,13)*(level===2?1.85:1))
}

// Each leaf follows a slow common wind with individual drag, sway and roll.
// Dimensions are in CSS pixels, velocities are pixels per second.
export class Breeze{
  constructor(){
    this.t=0;this.wind=.24;this.distance=0
    this.width=this.height=0;this.style='';this.zone='';this.leaves=[];this.cycle=0
  }
  spawn(index,initial){
    const k=73+index*89+997*this.cycle++
    const r=n=>random(k+n*57)
    const depth=.21+.79*r(1),front=depth>.77
    const scale=clamp(this.height/860,.67,1.38)
    const y=initial?(.038+fract(.612*index+.327+r(7)*.115)*.81)*this.height:-16-38*r(3)
    const land=this.height*(front?.92+r(12)*.12:.62+.25*r(10))
    const span=canopy[this.zone]
    const nearBranch=span&&r(28)<.63&&this.width/this.height>.96
    const origin=nearBranch?span[0]+r(4)*(span[1]-span[0]):.018+.964*r(4)
    return {
      age:0,x:initial?this.width*(.025+.95*fract(index*.382+.028+r(5)*.16)):this.width*origin,
      y:Math.min(y,land*.93),depth,land,front,
      size:(2.1+depth*4.15+r(20)*1.36)*(front?1.1:1)*scale,
      fall:(21+25*depth+8*r(8))*scale,vx:0,
      shy:r(11)*2*PI,drift:r(10)*2*PI,
      sway:.78+r(9)*.61,spin:.5+r(15)*.63,
      alpha:.50+.37*depth,variant:Math.floor(r(22)*3),roll:0,angle:0,opacity:0
    }
  }
  advance(seconds,width,height,location,level){
    const dt=clamp(Number.isFinite(seconds)?seconds:0,0,.065)
    this.t+=dt
    const t=this.t
    const right=location==='lingxi_town'||location==='central_plaza'
    const target=(right?-.23:.23)+.31*sin(.253*t+.9)+.19*cos(.477*t-.73)+.08*sin(.871*t)
    this.wind+=(target-this.wind)*(1-Math.exp(-dt*1.9))
    this.distance+=dt*this.wind
    const style=leafFor(location)
    if(this.width&&this.height&&(width!==this.width||height!==this.height)){
      const sx=width/this.width,sy=height/this.height
      for(const p of this.leaves){
        p.x*=sx;p.y*=sy;p.land*=sy
        const stretch=clamp(height/860,.67,1.38)/clamp(this.height/860,.67,1.38)
        p.size*=stretch;p.fall*=stretch
      }
    }
    this.width=width;this.height=height
    if(location!==this.zone){this.leaves.length=0;this.style=style;this.zone=location}
    const count=style?density(width,height,level):0
    if(count<this.leaves.length)this.leaves.length=count
    while(this.leaves.length<count)this.leaves.push(this.spawn(this.leaves.length,true))
    for(let i=0;i<count;i++){
      let p=this.leaves[i]
      if(p.y>=p.land||p.x>width+24||p.x< -width*.2)p=this.leaves[i]=this.spawn(i,false)
      const sweep=sin(p.shy+t*p.sway)
      const roll=cos(p.drift+t*p.spin+.36*sweep)
      const vx=p.fall*(this.wind*.62+.24*sweep+.085*cos(p.drift+t*.46))
      p.vx+=(vx-p.vx)*(1-Math.exp(-dt*(1.55+p.depth*.9)))
      p.x+=p.vx*dt
      p.y+=p.fall*(.88+.085*sweep+.09*(1-roll*roll))*dt
      p.angle=.44*sweep+.43*sin(p.drift+.61*t)-.34+p.vx/p.fall*.65
      p.roll=roll
      p.age+=dt
      p.opacity=p.alpha*smooth(p.age/.85)*smooth((p.y+4)/47)*smooth((p.land-p.y)/54)*
        smooth((p.x+8)/32)*smooth((width-p.x+8)/32)
    }
  }
  paint(ctx,front,night){
    if(!this.leaves.length)return
    const palette=tones[this.style],long=this.style==='bamboo'
    ctx.save()
    for(const p of this.leaves){
      if(p.front!==front||p.opacity<.004)continue
      ctx.save()
      ctx.translate(p.x,p.y);ctx.rotate(p.angle)
      ctx.scale((.30+.70*Math.abs(p.roll))*(long?.45:1),long?1.35:1)
      ctx.globalAlpha=p.opacity*(night?.92:1)
      const r=p.size
      // Tip, double lobe, central fold. Light shifts subtly as the petal rolls.
      ctx.beginPath();ctx.moveTo(-r*.36,r)
      if(this.style==='maple'){
        ctx.lineTo(-r*.3,r*.5)
        ctx.quadraticCurveTo(-r*.85,r*.4,-r*1.08,-r*.24)
        ctx.lineTo(-r*.51,-r*.11);ctx.lineTo(-r*.66,-r*.77)
        ctx.lineTo(-r*.18,-r*.45);ctx.lineTo(r*.23,-r*1.27)
        ctx.lineTo(r*.34,-r*.34);ctx.lineTo(r*.99,-r*.7)
        ctx.lineTo(r*.7,r*.03);ctx.lineTo(r*1.22,r*.2)
        ctx.quadraticCurveTo(r*.65,r*.63,-r*.18,r*.53)
      }else{
        ctx.bezierCurveTo(-r*1.2,r*.07,-r*.46,-r*1.16,r*.17,-r*.86)
        if(!long)ctx.quadraticCurveTo(r*.32,-r*.63,r*.56,-r*.94)
        ctx.bezierCurveTo(r*1.08,-r*.13,r*.48,r*.51,-r*.36,r)
      }
      ctx.closePath()
      ctx.fillStyle=palette[p.roll<-.48?2:p.variant===0?0:1];ctx.fill()
      ctx.globalAlpha*=.51
      ctx.beginPath();ctx.moveTo(-r*.36,r)
      ctx.quadraticCurveTo(r*.11,r*.25,r*.15,-r*.83)
      ctx.quadraticCurveTo(-r*.48,r*.03,-r*.36,r)
      ctx.fillStyle=palette[p.roll<0?1:0];ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
}
