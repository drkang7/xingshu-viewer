// Day-to-day actions use their own props and paths. A decorative prop
// describes a technique; only values present in the receipt can fly out as loot.
import {spell} from './theatreLight.js'
import {mix,unit,ease,phase,env} from './theatrePoses.js'
import {drawObject,drawArt,seal,point,vec,arc,gust,sweep,sparks,haze,ring,linear,line,dot,shine,seed,shadow,tau,palette} from './theatreLight.js'
const {PI,sin,cos,hypot}=Math
const workshops=new Set(['forge','smoke'])
const ink=new Set(['talisman','copy','inscribe','erase','create_manual','stele'])
const hammer=new Set(['forge','refine'])
const tools={stele:'props0',portal:'props1',cave:'props2',room:'props2',garden:'props3',hall:'props8',venue:'town3',org:'props8'}
const ribbon=(c,from,to,h,u,col,lift,k=1)=>{
  const x=phase(u,0,.87)
  if(!x||u>=1)return
  c.save();c.globalCompositeOperation='lighter'
  for(let j=0;j<3;j++){
    const points=[]
    const r=h*(.011+j*.027)
    for(let i=0;i<=32;i++){
      const v=i/32*x
      const a=arc(from,to,v,lift)
      const p=vec(a,0,r*sin(2.3+v*8-u*7+j*2)*sin(v*PI))
      points.push(p)
    }
    line(c,points,col[j],h*(j===0?.013:.004),sin(PI*u)*k*.76)
    shine(c,points.at(-1),h*.019,col[2],k,u)
  }
  c.restore()
}
function comet(c,o,end,h,u,size,lift,light,thing,alpha=1,fallback=''){
  if(alpha<=0)return
  const q=arc(o,end,u,lift)
  sweep(c,o,end,u,lift,light[1],h*.021,.29,alpha*.54)
  sweep(c,o,end,u,lift,light[2],h*.007,.26,alpha)
  haze(c,q,size*.96,size*.77,light[1],alpha*.63)
  drawObject(c,thing,q,size,sin(PI*u)*-.49,alpha,fallback)
  shine(c,vec(q,size*.3,-size*.25),size*.162,light[2],alpha,u*2)
}
function forgeStation(f){
  const {home,h,sign,stage:v}=f
  return {x:home.x+sign*h*.583,y:v.y-.135*h}
}
function writingDesk(f){return vec(f.home,f.sign*f.h*.432,-f.h*.411)}
export function workContact(f){
  const {beat:b,h,u,sign,home}=f
  if(b.mode==='mine')return vec(home,h*.607*sign,-h*.298)
  if(hammer.has(b.mode))return vec(forgeStation(f),-h*.033*sign,-h*.202)
  if(ink.has(b.mode)){
    const writing=b.mode==='copy'||b.mode==='create_manual'
    const time=phase(u,.192,.754)
    const dx=writing?(.5-time)*.192:.033*sin(time*PI*12)
    const dy=writing?-.081+.145*(.5-.5*cos(PI*11*time)):(time-.5)*.24
    return vec(writingDesk(f),dx*h,dy*h)
  }
}
function ember(c,o,h,u,alpha,fire){
  if(!alpha)return
  const heat=fire==='low'?.65:fire==='high'?1.4:1
  const k=alpha*heat
  const left=h*.106
  haze(c,o,h*.421,h*.269,'#fe4a16',.71*k)
  const glow=vec(o,0,-.016*h)
  haze(c,glow,h*.18,h*.083,'#ffb321',k*.87)
  spell(c,'flame',vec(o,0,-h*.117),h*(.251+.038*sin(u*37)),.5*PI+.17*sin(u*12),1,k*.9)
  c.save();c.globalCompositeOperation='screen';c.globalAlpha*=unit(alpha)
  for(let i=0;i<15;i++){
    const time=u*(13+seed(i)*4)
    const wave=cos(time+i*3.19)
    const t=unit(.29+.3*wave)
    const r=h*(.013+.024*seed(i+7))
    const q=vec(o,(seed(i+19)*2-1)*left,0)
    const height=h*(.069+.139*t)*k
    c.beginPath();c.moveTo(q.x-r,q.y)
    c.quadraticCurveTo(q.x-2*r,q.y-height*.48,q.x+wave*r*2,q.y-height)
    c.quadraticCurveTo(q.x+r*.5,q.y-height*.53,q.x+r,q.y)
    c.bezierCurveTo(q.x+r,q.y+r,q.x-r,q.y+r,q.x-r,q.y)
    c.fillStyle=linear(c,q.x,q.y+r,q.x,q.y-height,['#ffc02a00','#fff9a2c2','#ffa52a7a','#f0410a01']);c.fill()
    const t2=(u*2+seed(i))%1
    const pt=vec(q,cos(i+u*17)*h*.057,-t2*h*.383*k)
    shine(c,pt,h*.016*(.66+seed(i)),i%2?'#ffa533':'#ffdd78',1-t2,u*.61)
  }
  c.restore()
}
// Tangents at the wrists turn with the palms. The two threads meet at
// opposite points on the rim and orbit it as the heat builds.
function handFire(c,f,o,heat){
  const {actor:a,beat:b,h,u,sign}=f
  const failed=b.family==='smoke'||b.failed
  const tone=b.fire==='low'?['#ec6540','#ffba71','#fff9d5']:['#fe4a0c','#ffab32','#fff49a']
  const timing=failed?env(u,.11,.243,.399,.494):env(u,.105,.258,.706,.806)
  const pulse=env(u,.276,.434,.453,.569)+env(u,.621,.721,.747,.825)
  if(timing<.001)return
  const hands=[a.hand,a.other]
  for(let j=0;j<2;j++){
    const hand=hands[j]
    if(!hand)continue
    const angle=j?.17:a.p?.angle||0
    const start=vec(hand,sign*h*(j?.032:.021)*cos(angle),h*.027*sin(angle))
    const tip=j?u*15+Math.PI:u*15
    const end=vec(o,cos(tip)*h*.077,sin(tip)*h*.026)
    const begin=phase(u,.112+j*.05,.344+j*.068)
    const spent=failed?0:phase(u,.7+j*.013,.803)
    const k=timing*(.8+.14*cos(28*u+j*PI)+pulse*.111)
    const contact=vec(start,-sign*h*.034,-h*.008)
    haze(c,contact,h*.124,h*.113,tone[0],k*.58)
    haze(c,start,h*.062,h*.057,tone[1],k*.81)
    shine(c,start,h*.022,tone[2],k*.79,u*1.71)
    if(begin<=spent)continue
    const cubic=t=>{
      const r=1-t,s=sin(t*PI)
      return {
        x:r**3*start.x+3*r*r*t*(start.x+sign*h*.151)+3*r*t*t*(end.x-sign*h*(j?-.028:.056))+t**3*end.x,
        y:r**3*start.y+3*r*r*t*(start.y+h*(.34*angle+(j?-.086:.088)))+
          3*r*t*t*(end.y-h*.151)+t**3*end.y+h*.032*s*sin(9*t+u*18+j*6)
      }
    }
    const spine=[],trim=[]
    for(let i=0;i<=23;i++){
      const t=mix(spent,begin,i/23),p=cubic(t)
      spine.push(p)
      trim.push(vec(p,0,h*.031*sin(t*PI)*sin(11*t-34*u+j*PI)))
    }
    c.save();c.globalCompositeOperation='screen'
    line(c,spine,tone[0],h*(.024+.01*pulse),k*.45)
    line(c,spine,tone[1],h*(.009+.002*pulse),k*.92)
    line(c,trim,tone[2],h*.0031,k*.79)
    line(c,spine,tone[2],h*.003,k)
    for(let i=0;i<5;i++){
      const t=(i/5+u*3.3+j*.47)%1
      if(t>spent&&t<begin)shine(c,cubic(t),h*(i%2?.008:.014),tone[2],k,u*tau)
    }
    c.restore()
    const tail=spine.at(-1)
    haze(c,tail,h*.091,h*.056,tone[1],k*.69)
    shine(c,tail,h*.023,tone[2],k*.97,u*1.2)
  }
  haze(c,vec(a.chest,sign*h*.103,.109*h),h*.239,h*.121,tone[0],heat*.241)
  if(pulse>.008){
    ring(c,o,h*(.171+.04*pulse),.314,tone[2],pulse*.81,h*.003)
    sparks(c,o,h*.306,phase(u,u>.59?.673:.384,u>.59?.891:.564),tone,{n:21,angle:-1.37,spread:1.83,gravity:.358})
  }
}
function crafts(c,f){
  const {actor:a,beat:b,h,u,light:l,sign}=f
  const forge=hammer.has(b.mode)||b.craftMode==='forge'
  const o=forgeStation(f)
  const leaving=b.family==='smoke'
  const enter=env(u,0,.18,leaving?.55:.819,leaving?.74:.99)
  const heat=env(u,.15,.34,leaving?.449:.665,leaving?.531:.91)
  const centre=vec(o,0,-h*(forge?.178:.204))
  shadow(c,vec(o,0,h*.108),h*.85,enter)
  const gear=b.tool|| (forge?'forge_table':'pill_furnace')
  const spin=leaving?phase(u,.475,.68):0
  const size=forge?h*.453:h*.496
  drawObject(c,gear,vec(o,sign*h*.031*sin(spin*6),-h*.065),size,spin*sign*-.23,enter,forge?'tools2':'tools1')
  const mats=b.matter.slice(0,6)
  for(let i=0;i<mats.length;i++){
    const start=vec(o,sign*h*(.151+seed(i)*.22),-h*(.37+seed(i+5)*.224))
    const t=phase(u,.054+i*.041,.306+i*.036)
    if(t>0&&t<1)comet(c,start,centre,h,t,h*.126,h*.18,l,mats[i],env(t,0,.19,.85,1))
  }
  if(forge){
    const fire=vec(centre,0,-h*.024)
    haze(c,fire,h*.213,h*.065,'#ff6f0d',heat*.76)
    drawObject(c,b.item&&!b.prizes.length?b.item:'fine_iron',fire,h*.185,-.26,enter*.92)
    for(const t of [.478,.756]){
      if(u>t&&(!leaving||t<.55)){
        const k=phase(u,t,t+.21)
        const hit=vec(fire,-h*.033*sign,0)
        const amount=env(u,t-.02,t+.022,t+.039,t+.14)
        haze(c,hit,.26*h,.08*h,'#fff776',amount*.85)
        sparks(c,hit,h*.399,k,palette('fire'),{n:46,spread:PI*1.18,angle:-PI*.5,gravity:.73})
      }
    }
  }else{
    const rim=vec(o,0,-h*.157)
    const stoke=env(u,.354,.438,.46,.568)+env(u,.677,.741,.766,.83)
    ember(c,rim,h,u,heat*(.93+.27*stoke),b.fire)
    handFire(c,f,rim,heat)
    const dist=h*.162
    for(let i=0;i<8;i++){
      const t=u*11+i*tau/8
      const radius=dist*(.53+.52*heat)
      const x=radius*cos(t)
      const s=vec(centre,x,radius*.29*sin(t)-h*(.037+heat*.094))
      const p=vec(s,-h*.034*sin(t),h*.017*cos(t))
      line(c,[s,p],i%2?l[2]:l[1],h*.005,heat*.91)
      shine(c,s,h*.021,l[2],heat*.94,t)
    }
  }
  if(leaving){
    const t=phase(u,.45,.995),flash=env(u,.427,.5,.52,.623)
    if(t>0){
      haze(c,centre,h*.481,h*.465,'#ff622b',flash*.86)
      shine(c,centre,h*.176,'#fef7ac',flash,.233)
      spell(c,'cloud',vec(centre,0,-h*(.12+.43*t)),h*(.39+.36*t),-.09+.23*t,1,sin(PI*t)*.81)
      sparks(c,centre,h*.7,t,palette('fire'),{n:61,gravity:.79})
      for(let i=0;i<13;i++){
        const age=unit((t-i*.03)/.669)
        const x=h*(seed(i+1)-.5)*(.31+age*.43)
        const y=-h*age*(.42+seed(i)*.32)
        const r=h*(.092+age*.23)
        const p=vec(centre,x,y)
        haze(c,p,r,r,i%2?'#1c1b2d':'#413246',sin(age*PI)*.67,0,'source-over')
        drawArt(c,'embersFx3',p,r*2,r*2,seed(i+5)*tau+age*2.61,sin(age*PI)*.21)
      }
    }
    return
  }
  const item=b.prizes[0]
  if(item&&!b.failed){
    const catchPalm=b.mode==='brew'&&!forge&&!b.pending
    const to=vec(a.hand,sign*h*(catchPalm?.027:.115),-h*(catchPalm?.057:.118))
    const t=phase(u,catchPalm?.748:.703,catchPalm?.891:.925)
    const width=catchPalm?.049+t*.113:.058+t*.214
    comet(c,centre,to,h,t,h*width,h*(catchPalm?.314:.263),l,item,env(u,catchPalm?.743:.69,.782,.945,.996))
    if(catchPalm){
      const catchLight=env(u,.837,.887,.923,.989)
      haze(c,a.hand,h*.132,h*.088,'#ffa131',catchLight*.74)
      ring(c,to,h*(.051+.069*phase(u,.85,.989)),.39,'#ffe178',catchLight*.84,1.44)
    }
    sparks(c,centre,h*.285,phase(u,catchPalm?.735:.68,.97),l,{n:21})
  }
}
function calligraphy(c,f,ground=false){
  const {actor:a,beat:b,h,u,light:l,sign}=f
  const k=env(u,.045,.199,.846,.967)
  const copying=b.mode==='copy'||b.mode==='create_manual'
  const start=b.family==='forge'||b.family==='use'||b.mode==='create_manual'
  const p=writingDesk(f)
  if(ground&&copying){
    const painted=phase(u,.192,.754)
    const width=h*.146,height=h*.168
    c.save();c.translate(p.x,p.y);c.rotate(-.096*sign);c.globalAlpha*=k
    c.fillStyle=linear(c,-width,0,width,0,['#b98a4b','#f5da99','#f2ddaf','#d5ab76'])
    c.fillRect(-width,-height,width*2,height*2)
    c.strokeStyle='#825635';c.lineWidth=.78;c.strokeRect(-width*.89,-height*.917,width*1.78,height*1.834)
    for(const y of [-height,height]){
      c.fillStyle=linear(c,0,y-3,0,y+3,['#3d241e','#d38b4e','#fee597','#824125'])
      c.fillRect(-width*1.14,y-3,width*2.28,6)
    }
    let last
    for(let i=0;i<Math.min(48,Math.ceil(painted*48));i++){
      const x=width*(.69-.272*Math.floor(i/8)),y=height*(-.756+.206*(i%8))
      const brush=width*.109
      last={x,y}
      // Wet ink lines suggest the copy's progress without inventing text.
      const ink=seed(i+31)>.8?'#933523':'#33221f'
      const cuts=3+Math.floor(4*seed(i))
      for(let j=0;j<cuts;j++){
        const id=132+i*9+j,dx=brush*(seed(id)-.5)*1.3,dy=brush*(seed(id+561)-.5)*1.22
        const dir=sin(id*27),length=brush*(.33+.68*seed(id+976))
        line(c,[{x:x+dx,y:y+dy},{x:x+dx+length*dir,y:y+dy+length*(j%3===0?-.17:.71)}],
          ink,brush*(.16+.129*seed(id+317)),.83)
      }
    }
    if(last)shine(c,last,h*.032,l[2],sin(PI*painted),u)
    c.restore()
  }else if(ground&&start){
    c.save();c.globalAlpha*=k
    c.translate(p.x,p.y);c.rotate(-.116*sign)
    const r=h*.111
    const inkSheet=linear(c,0,-r*1.75,0,r*1.75,['#b27a3a','#ffe489','#ffe990','#e9ba63','#c28a42'])
    c.fillStyle=inkSheet;c.fillRect(-r*.68,-r*1.77,r*1.36,r*3.54)
    c.strokeStyle='#953d22';c.lineWidth=1.39;c.strokeRect(-r*.59,-r*1.68,r*1.18,r*3.36)
    c.strokeStyle='#be7532';c.lineWidth=.69;c.strokeRect(-r*.543,-r*1.613,r*1.087,r*3.217)
    const axes=[[-.4,-1.36],[.37,-1.38],[.01,-.87],[-.369,-1.16],[.433,-.72],[-.32,-.64],[.26,-.19],
      [-.27,.28],[.12,-.341],[.4,.35],[-.4,.29],[-.226,.774],[.015,.13],[.238,1.19],[-.22,1.06],[0,.855],[0,1.47]]
    const d=phase(u,.224,.724),time=b.mode==='erase'?1-d:d
    const count=Math.floor(time*(axes.length-1))
    const path=axes.slice(0,count+1).map(([x,y])=>({x:x*r,y:y*r}))
    if(count<axes.length-1)path.push(point(path.at(-1),{x:axes[count+1][0]*r,y:axes[count+1][1]*r},time*(axes.length-1)-count))
    line(c,path,'#72201b',h*.008,k)
    line(c,path,'#ba3e1c',h*.004,k)
    if(d>0&&d<1)shine(c,path.at(-1),h*.052,'#fffcc3',.89,u)
    c.restore()
  }
  if(ground){
    if(b.mode==='stele')drawArt(c,'props0',p,h*.5,h*.5,0,k)
    return
  }
  if(a.tip&&u>.19&&u<.75){
    shine(c,a.tip,.037*h,l[2],.85,u*2)
    const q=f.contact||vec(p,0,h*(phase(u,.2,.73)-.5)*.24)
    ribbon(c,a.tip,q,h,phase(u,.185,.77),l,h*.069,.58)
  }
  if(!b.failed&&b.prizes.length)comet(c,p,a.hand,h,phase(u,.731,.95),h*.205,h*.237,l,b.prizes[0],env(u,.702,.762,.92,1))
}
function harvest(c,f){
  const {actor:a,beat:b,home,h,u,sign,light:l}=f
  const ore=b.mode==='mine',herb=!ore&&['','started','harvest','finished','empty','interrupted','breed'].includes(b.mode)
  const grow=b.mode==='breed'
  const q=vec(home,sign*h*(ore?.607:.362),-h*(ore?.124:.087))
  const opacity=env(u,.045,.2,.75,.937)
  shadow(c,vec(q,0,h*.102),h*.57,opacity)
  const prop=ore?'props6':herb?'props3':'props5'
  const n=phase(u,.19,.55)
  drawArt(c,prop,q,h*(ore?.47:.385),h*(ore?.47:.385),0,opacity*(grow?.5+n*.5:.96))
  if(ore){
    for(const k of [.483,.758])sparks(c,vec(q,0,-.174*h),h*.319,phase(u,k,k+.24),palette('metal'),{angle:-PI/2,spread:PI*1.45,gravity:.83})
  }
  if(herb){
    const v=phase(u,.227,.724)
    for(let j=0;j<10;j++){
      const d=unit(v*1.25-.24*seed(j+1))
      const p=vec(q,h*(seed(j)-.49)*(.22+d*.29),-h*sin(d*PI)*(.22+.139*seed(j+6)))
      dot(c,p,h*.022,h*.0068,j%2?'#69ac6b':'#ced370',sin(PI*d),d*3.53+j*.61)
    }
    if(grow)for(let i=0;i<6;i++){
      const t=phase(u,.171+.043*i,.426+.043*i)
      const p=arc(a.hand,vec(q,(seed(i)-.49)*h*.23,0),t,h*.138)
      dot(c,p,h*.007,h*.021,'#9ff8fc',sin(t*PI),-.19)
    }
  }
  if(b.failed||['started','interrupted','empty'].includes(b.mode))return
  const item=b.prizes[0]||b.item
  if(item){
    const start=ore?.708:.468
    const t=phase(u,start,.806)
    comet(c,q,vec(a.hand,sign*h*.071,-h*.052),h,t,h*(.111+.08*t),h*.173,l,item,env(u,start-.024,start+.045,.876,.998))
  }
}
function structure(c,f){
  const {beat:b,h,u,home,sign,actor:a,light:l}=f
  const paper=['plot','access','manage'].includes(b.mode)
  if(paper){
    const o=vec(home,sign*h*.49,-h*.43)
    drawObject(c,b.item||'land_deed',o,h*.364,.084,env(u,.081,.22,.769,.936),'tools7')
    const t=phase(u,.49,.71)
    drawArt(c,'daoSeal',o,h*(.1+.126*(1-t)),h*(.1+.126*(1-t)),-.11,sin(PI*t),'screen')
    return
  }
  const resource=Object.hasOwn(tools,b.mode)?tools[b.mode]:'props2'
  const origin=vec(home,sign*h*.692,-h*.04),height=h*.701
  const demolished=b.mode==='demolish'
  const t=demolished?1-phase(u,.416,.864):phase(u,.119,.806)
  const alpha=env(u,.035,.148,.83,.994)
  shadow(c,origin,h*.9,alpha)
  const top=vec(origin,0,-height*t)
  c.save();c.beginPath();c.rect(origin.x-height*.51,top.y,height*1.02,height*t)
  c.clip()
  drawArt(c,resource,vec(origin,0,-height*.45),height,height,0,alpha*.95)
  c.restore()
  const stars=alpha*sin(PI*t)
  haze(c,top,height*.57,h*.071,l[1],stars*.83)
  for(let i=-3;i<=3;i++){
    const x=h*i*.089
    const p=vec(top,x,0)
    line(c,[p,vec(origin,x,0)],l[2],h*.003,stars*.41)
    shine(c,p,h*.021,l[2],stars,u*2)
  }
  for(const k of [.472,.761])sparks(c,a.tip,h*.216,phase(u,k,k+.19),l,{gravity:.62,n:16})
}
function commerce(c,f){
  const {beat:b,actor:a,target:other,h,u,sign,light:l}=f
  const treasury=b.family==='sect',store=b.mode==='npc_buy'||b.mode==='npc_sell'
  const take=b.mode==='npc_buy'||b.mode==='withdraw'
  const bank=other?.hand||vec(f.home,sign*h*.654,-.407*h)
  const from=take?bank:a.hand,to=take?a.hand:bank
  const t=phase(u,.216,.694),alpha=env(u,.101,.231,.766,.98)
  if(!other)drawObject(c,treasury?'coffer':'jade_slip',bank,h*.285,.037,alpha*.86)
  if(!b.failed){
    comet(c,from,to,h,t,h*.178,h*.26,l,treasury?'stones':b.item||'gift',alpha)
    if(store){
      const k=phase(u,.312,.803)
      comet(c,to,from,h,k,h*.145,-h*.108,l,'stones',env(u,.228,.317,.81,.955))
    }
  }
  if(!b.failed)sparks(c,to,h*.169,phase(u,.655,.974),l,{n:16,gravity:.42})
}
function actorBond(c,f){
  const {beat:b,h,u,sign,actor:a,target:other,light:l}=f
  const letter=b.family==='letter',incoming=letter&&!b.sender
  const good=b.mode==='heal'||b.mode==='impart'
  const gift=b.family==='gift'||b.family==='trade'
  const ledger=b.family==='market'||b.family==='sect'||b.family==='world'||b.family==='trade'&&['offer','cancel'].includes(b.mode)
  const withdraw=['cancel','retract','reject','leave','dismiss','unelect','kick','unguard'].includes(b.mode)
  const o=vec(a.hand,sign*h*.486,-h*.138)
  const out=other?.hand||o
  const from=incoming?vec(o,sign*h*.445,-h*.42):a.hand,to=incoming?a.hand:out
  const item=ledger?'jade_slip':letter?'jade_slip':b.item|| (gift?'gift':'jade_slip')
  if(good){
    const q=other?.chest||out
    ribbon(c,a.hand,q,h,phase(u,.182,.961),l,h*.166)
    haze(c,q,h*.221,h*.356,l[1],sin(PI*phase(u,.39,.904))*.73)
    return
  }
  const progress=withdraw?1-phase(u,.253,.711):phase(u,.182,.722)
  const end=ledger?vec(a.chest,sign*h*.308,.036*h):to
  const x=arc(from,end,progress,h*(letter?.168:.217))
  const alpha=env(u,.083,.247,.817,.975)
  comet(c,from,end,h,progress,h*(letter?.138:.147+.049*progress),h*(letter?.168:.217),l,item,alpha,'tools7')
  if(ledger){
    const k=withdraw?1-phase(u,.214,.663):phase(u,.433,.796)
    const p=vec(x,h*.037,-h*.039)
    if(b.mode==='bid'||b.mode==='pay')comet(c,a.hand,p,h,k,h*.139,h*.271,l,'stones',env(u,.287,.447,.748,.846))
    if(b.mode==='offer'&&b.item)drawObject(c,b.item,vec(p,h*.123*sign,-h*.079),h*.185,-.053,alpha)
    const stamp=env(u,withdraw?.035:.413,withdraw?.122:.572,withdraw?.245:.786,withdraw?.521:.947)
    drawArt(c,'daoSeal',p,h*(.23-.081*k),h*(.23-.081*k),.27,stamp,'screen')
    sparks(c,p,h*.168,k,withdraw?palette('mist'):l,{n:16,gravity:withdraw?-.7:.54})
  }
  if(letter){
    for(let i=0;i<5;i++){
      const t=unit(progress-.041*i),p=arc(from,to,t,h*.168)
      shine(c,vec(p,0,sin(i+u*14)*h*.021),h*.019,l[2],alpha,t)
    }
  }
}
function pageTurn(c,f){
  const {actor:a,beat:b,h,u,sign,light:l}=f
  const alpha=env(u,.05,.24,b.mode==='forget'?.421:.8,b.mode==='forget'?.775:.988)
  const o=vec(a.hand,h*.128*sign,h*.001),w=h*.117
  const half=w*.71
  c.save();c.translate(o.x,o.y);c.rotate(-.104*sign);c.globalAlpha*=alpha
  const tone=['#d5b26a','#eecc8f','#fff3c9','#a47341']
  for(const d of [-1,1]){
    const page=linear(c,0,0,d*w,0,tone)
    c.beginPath();c.moveTo(0,-half*.84);c.quadraticCurveTo(d*w*.53,-half*1.27,d*w,-half)
    c.lineTo(d*w,half);c.quadraticCurveTo(d*w*.46,half*.91,0,half*1.29);c.closePath()
    c.fillStyle=page;c.fill();c.strokeStyle='#673c26';c.lineWidth=h*.004;c.stroke()
    for(let i=0;i<6;i++){
      const y=-half*.71+half*i*.267
      line(c,[{x:d*w*.191,y:y+half*.071},{x:d*w*.79,y}],'#6e5438',h*.003,.65)
    }
  }
  const flutter=cos(phase(u,.281,.77)*PI*3)
  c.fillStyle='#fff8df'
  c.beginPath();c.moveTo(0,-half*.84);c.lineTo(w*flutter,-half*1.19);c.lineTo(w*flutter,half*.852);c.lineTo(0,half*1.29);c.closePath();c.fill()
  c.restore()
  if(b.mode==='forget'){
    sparks(c,o,h*.301,phase(u,.52,.965),palette('mist'),{n:17,gravity:-.66})
  }else{
    for(let i=0;i<4;i++){
      const t=phase(u,.258+i*.102,.523+i*.109)
      const q=arc(o,a.face,t,h*.12)
      shine(c,q,h*.023,l[2],sin(t*PI),t)
    }
  }
}
function starRoots(c,f){
  const {u,h,actor:a}=f
  const v=env(u,.09,.236,.796,.964)
  if(v<=0)return
  const o=vec(a.hand,.11*h*f.sign,-.126*h)
  const w=h*.232*v
  const peaks=[]
  for(const [i,key] of ['metal','water','wood','fire','earth'].entries()){
    const l=palette(key)
    const p=vec(o,cos(u*1.38+tau*i/5)*w,sin(u*1.38+tau*i/5)*w)
    peaks.push(p)
    haze(c,p,h*.101,h*.101,l[1],v)
    shine(c,p,h*.047,l[2],v,u)
  }
  line(c,[peaks[0],peaks[2],peaks[4],peaks[1],peaks[3]],'#fff9cc',h*.004,.81*v,true)
}
function sight(c,f){
  const {u,h,actor:a,target:o,beat:b,light:l,sign}=f
  const centre=o?.face||vec(a.hand,h*.326*sign,-h*.046)
  const radius=h*(.245+.058*cos(u*5.69))
  const active=env(u,.046,.26,.68,.947)
  if(!active)return
  ribbon(c,a.face,centre,h,u,l,h*.096,.624)
  if(b.item)drawObject(c,b.item,centre,h*.264,u*.34,active)
  for(let i=0;i<4;i++){
    const phi=u*1.3+i*PI*.5
    ring(c,centre,radius,.89,l[1],active*.61,1.45,phi,phi+.74)
  }
  const y=sin(u*PI*2.8)*radius*.73
  haze(c,vec(centre,0,y),radius,radius*.11,l[1],active*.78)
  const g=linear(c,centre.x-radius,0,centre.x+radius,0,[l[1]+'00',l[2],l[1]+'00'])
  line(c,[vec(centre,-radius,y),vec(centre,radius,y)],g,1.3,active*.91)
}
function wearing(c,f){
  const {u,h,actor:a,light:l,beat:b,sign}=f
  const pos=vec(a.chest,h*.377*sign,h*.184)
  const t=phase(u,.17,.694),opacity=env(u,.041,.18,.752,.937)
  if(b.mode==='eat'){
    if(b.item)drawObject(c,b.item,a.hand,h*.12,.32,env(u,.078,.168,.501,.585))
    const q=point(a.face,a.chest,phase(u,.48,.642))
    haze(c,q,.151*h,.158*h,l[1],env(u,.419,.517,.665,.847)*.75)
  }else if(b.mode==='array'||b.mode==='trap'||b.mode==='refuel'){
    const q=vec(pos,0,h*.467)
    if(b.item)comet(c,a.hand,q,h,t,h*.153,h*.111,l,b.item,opacity)
    if(b.mode==='trap'&&t>.61)drawArt(c,'props7',q,h*.261,h*.261,0,opacity*t)
    if(b.mode!=='trap'&&t>.42)seal(c,q,h*.34*t,u,l,opacity*t)
  }else if(b.item){
    const take=b.mode==='unequip'
    comet(c,take?a.chest:pos,take?pos:a.chest,h,t,h*.263,h*.171,l,b.item,opacity)
    haze(c,a.chest,h*.241,h*.376,l[1],sin(PI*t)*.58)
  }
  if(!b.failed)sparks(c,a.chest,h*.351,phase(u,.486,.973),l,{gravity:-.63,n:21})
}
function bodywork(c,f){
  const {actor:a,h,u,light:l,sign}=f
  const moves=[a.hand,a.other||a.hand]
  for(const [i,t] of [.316,.568].entries()){
    const p=moves[i],k=env(u,t-.104,t-.014,t+.034,t+.188)
    if(k<=0)continue
    const theta=phase(u,t-.088,t+.139)
    const q=vec(p,sign*h*.142*theta,0)
    haze(c,q,h*.174,h*.105,l[1],k*.83)
    ring(c,q,theta*h*.069,2.17,l[2],k,1.67)
    sparks(c,p,h*.323,theta,l,{angle:sign===1?0:PI,spread:.88*PI,n:20})
  }
}
function lotus(c,f){
  const {actor:a,h,u,light:l,beat:b}=f
  const k=env(u,.095,.366,.779,.986)
  if(!k)return
  const core=vec(a.chest,0,h*.126)
  spell(c,'lotus',vec(core,0,.032*h),h*(.233+.109*k),-.214,1,k*.94)
  for(let i=0;i<32;i++){
    const phase=(seed(i+3)+u*.96)%1
    const z=PI*2*seed(i)+u*tau*.73
    const j=(b.mode==='stop'?1-phase:phase)
    const r=h*(.085+.477*(1-j))
    const q=vec(core,cos(z)*r,h*(.38-j*.42)+sin(z)*r*.263)
    const opacity=sin(phase*PI)*k
    dot(c,q,h*.0048,h*.011,l[i%3],opacity,z+.36)
    if(i%3===0)shine(c,q,h*.019,l[2],opacity,z)
  }
  haze(c,core,h*.138,h*.154,l[1],.81*k)
  for(let i=0;i<6;i++){
    const p=i*tau/6+u*.77
    const r=h*(.082+.061*cos(u*2.4))
    const o=vec(core,cos(p)*r*.42,sin(p)*r*.42)
    dot(c,o,r*.81,r*.24,l[1+i%2],k*.23,p)
  }
}
function passage(c,f,back){
  const {beat:b,h,actor:a,u,light:l,sign,stage:v}=f
  const travel=b.family==='move'
  const gate=b.mode==='portal'||b.family==='rift'
  const fade=env(u,.035,.267,.712,.988)
  if(back){
    if(travel)for(const [i,t] of [.159,.358,.551,.74].entries()){
      const q=vec(f.home,(t-.48)*h*sign,h*.016)
      gust(c,q,h*.47,phase(u,t,t+.236),sign,'#fff2ca')
      const wave=phase(u,t,t+.284)
      if(wave>0&&wave<1)ring(c,q,h*.145*wave,.29,l[1],1-wave,1.52)
    }
    if(gate){
      const o=vec(f.home,h*sign*.398,-h*.45)
      drawArt(c,'props1',o,h*.927,h*.927,0,fade)
      const r=h*(.4+.053*sin(u*3))
      haze(c,o,r*.78,r*1.23,l[0],fade*.68)
      drawArt(c,'daoSeal',o,r*1.44,r*1.44,u*2,fade*.78,'screen')
      for(let i=0;i<4;i++){
        const t=PI*.5*i+u*3
        ring(c,o,r*.59,1.43,l[2],fade*.85,1.73,t,t+.98)
      }
    }
    return
  }
  if(travel){
    const opacity=env(u,.118,.357,.719,.889)
    for(let i=0;i<10;i++){
      const x=((i*.469+u*1.24)%1)*h,y=(.41+seed(i+4)*.46)*h
      const q=vec(a,-sign*x,-y+sin(i*3+u*9)*h*.026)
      line(c,[q,vec(q,-h*(.068+.148*seed(i))*sign,h*.014)],l[i%2+1],h*.0027,opacity*.68*(1-x/h))
    }
    if(gate)sparks(c,a.chest,h*.69,phase(u,.487,.935),l,{n:51,gravity:-.174})
  }
}
function ascension(c,f,back){
  const {actor:a,h,u,beat:b,sign,light:l}=f
  const cloud=b.mode==='bottleneck'||b.failed
  const death=b.mode==='death'
  const start=env(u,.08,.334,.779,.957)
  const o=vec(a,0,h*.04)
  if(back){
    seal(c,o,h*(.26+.27*start),u,l,start)
    const ribbon=env(u,.217,.436,.66,.946)
    for(let j=0;j<8;j++){
      const q=vec(a,h*(j-3.5)*.097,-h*.51)
      const lift=h*(.61+.87*seed(j))
      haze(c,q,h*(j%2?.031:.12),lift,l[j%3],ribbon*(j%2?.56:.347),.03*cos(j))
    }
    if(b.family==='break'&&!cloud){
      const k=env(u,.36,.473,.519,.65)
      // Let the discharge start beyond the frame, even in portrait. A
      // rotated square edge in open sky breaks the sense of distance.
      const length=a.y+h*.241
      const centre={x:mix(a.x,a.other?.x??a.x,.45),y:a.y+h*.074-length/2}
      drawArt(c,'waveFx3',centre,Math.min(length,h*1.47),length,sign*.062*sin(9*u),k*.68,'screen')
      if(a.other){
        haze(c,a.other,h*.135,h*.081,l[1],k*.77)
        shine(c,a.other,h*.033,l[2],k*.81,u)
      }
    }
    return
  }
  if(b.family==='soul'){
    const anchor=vec(a,h*sign*.399,-h*.48)
    if(b.item)drawObject(c,b.item,anchor,h*.31,.27,env(u,.123,.3,.777,.923))
    const out=b.mode==='leave'||b.mode==='expel'
    const dest=death?vec(a.face,0,-h*.62):out?a.chest:anchor
    const source=out?anchor:a.chest
    const t=phase(u,.295,.786)
    const q=arc(source,dest,t,h*.24)
    sweep(c,source,dest,t,h*.24,l[1],h*.028,.37,start)
    haze(c,q,h*.08,h*.156,l[1],start)
    shine(c,q,h*.044,l[2],start,u)
    if(!death&&b.mode==='reincarnate')bodywork(c,f)
  }else{
    const expansion=phase(u,.429,.905)
    const lock=env(u,.139,.303,.485,cloud?.84:.538)
    const r=h*(.211+.28*(cloud?1-expansion:expansion))
    if(lock>0){
      for(let i=0;i<5;i++){
        const q=vec(a.chest,0,.172*h)
        ring(c,q,h*(.216+i*.042),.33,l[i%3],lock*.86,1.59,u*6+i,u*6+i+4.95,-.42+i*.172)
      }
    }
    const core=vec(a.chest,sign*h*.034,h*.112)
    sparks(c,core,h*(cloud?.435:1.079),expansion,l,{n:cloud?35:60,gravity:cloud?.573:-.2})
    if(!cloud){
      const bright=env(u,.408,.512,.555,.782)
      haze(c,core,h*.913,h*.063,l[2],bright*.75)
      shine(c,core,h*.085,l[2],bright*.7,u*.36)
      ring(c,core,r*1.38,.96,l[1],bright*.81,1.48)
    }
  }
}
export function paintGround(c,f){
  const b=f.beat
  if(ink.has(b.mode))calligraphy(c,f,true)
  if(b.family==='break'||b.family==='soul'&&b.mode!=='impart')ascension(c,f,true)
  if(b.family==='move'||b.family==='rift')passage(c,f,true)
  if(b.family==='train'&&['meditate','stop'].includes(b.mode))seal(c,f.actor,f.h*.387,f.u,f.light,env(f.u,.142,.419,.741,.984))
}
export function paintAction(c,f){
  const {beat:b}=f
  if(b.family==='move'||b.family==='rift')passage(c,f,false)
  else if(b.family==='soul'&&b.mode==='impart')actorBond(c,f)
  else if(b.family==='break'||b.family==='soul')ascension(c,f,false)
  else if(b.family==='sight')sight(c,f)
  else if(b.family==='train'){
    if(['study','equip','forget'].includes(b.mode))pageTurn(c,f)
    else if(b.mode==='test_root')starRoots(c,f)
    else if(b.mode==='temper')bodywork(c,f)
    else if(b.mode==='impart')actorBond(c,f)
    else if(b.mode==='create_manual')calligraphy(c,f)
    else lotus(c,f)
  }else if(ink.has(b.mode))calligraphy(c,f)
  else if(b.family==='harvest'||b.mode==='breed')harvest(c,f)
  else if(workshops.has(b.family))crafts(c,f)
  else if(b.family==='build'||b.mode==='complete')structure(c,f)
  else if(b.family==='use')wearing(c,f)
  else if(['npc_buy','npc_sell','deposit','withdraw'].includes(b.mode))commerce(c,f)
  else if(['guard','unguard'].includes(b.mode)){
    const {target,actor:a,h,u}=f
    const o=target||a
    const k=b.mode==='guard'?phase(u,.106,.562):1-phase(u,.283,.859)
    if(target)ribbon(c,a.hand,o.chest,h,phase(u,.136,.747),f.light,h*.115,.85)
    const p=vec(o.chest,h*f.sign*.182,.013*h)
    spell(c,'guard',p,h*(.19+.469*k),0,f.sign,k*env(u,.04,.165,.777,.974))
    sparks(c,p,h*.294,phase(u,.42,.884),f.light,{n:19,gravity:-.37})
  }
  else actorBond(c,f)
}
