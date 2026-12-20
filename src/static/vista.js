import {isResident} from './regions.js'
// A zone census is not a roster. A vista slot belongs only to the renderer:
// it has no actor ID, name, gender, cultivation, gear or presence in people().
export function census(world,zone,local,visible){
  if(local)return null
  const n=world.zone_counts?.[zone]?.players
  if(!Number.isSafeInteger(n)||n<0)return null
  const known=new Set(visible.filter(p=>p.id&&!isResident(p)).map(p=>p.id)).size
  const unlisted=Math.max(0,n-known)
  const count=world.zone_counts[zone].npcs
  const npcs=Number.isSafeInteger(count)&&count>=0?count:null
  const visibleNPCs=new Set(visible.filter(p=>p.id&&p.kind==='npc').map(p=>p.id)).size
  const unlistedNpcs=npcs==null?0:Math.max(0,npcs-visibleNPCs)
  const slots=Math.min(48,unlisted),npcSlots=Math.min(48-slots,unlistedNpcs)
  return {players:n,unlisted,slots,npcs,unlistedNpcs,npcSlots}
}

// The central foreground is available only when the camera is away from home.
// Progress from a pair on the path to small groups on two more distant terraces.
const path=[
  [-.045,.819,.255],[.067,.792,.222],[-.129,.748,.186],
  [.128,.733,.164],[.008,.692,.133],[-.082,.682,.14],
  [.238,.692,.131],[-.246,.712,.147],[.184,.667,.115],
  [-.176,.656,.112],[.086,.65,.103],[-.028,.636,.09]
]
// On the riverfront the middle distance is water. Put large parties on
// the quay or the arched bridge, leaving the foreground shop unobstructed.
const quay=[
  [-.046,.828,.25],[.069,.783,.212],[-.139,.757,.177],
  [.13,.742,.167],[.009,.702,.135],[-.089,.689,.128],
  [.236,.711,.137],[-.25,.727,.144],[.176,.683,.115],
  [-.19,.666,.103],[.093,.65,.088],[-.021,.648,.092],
  [-.325,.786,.182],[-.277,.715,.131],[.381,.66,.119],
  [.288,.652,.091],[-.372,.687,.115],[.398,.693,.133],
  [-.12,.653,.091],[.025,.653,.087],[-.337,.673,.099],
  [.197,.667,.117],[-.406,.714,.142],[.14,.659,.086],
  [-.209,.682,.115],[.337,.652,.083],[-.058,.659,.092],
  [.044,.69,.121]
]
const bridge=[
  [-.079,.464,.055],[-.045,.438,.049],[.031,.43,.05],
  [.051,.437,.05],[.083,.453,.052],[.118,.482,.053],
  [.001,.432,.048],[-.101,.49,.053]
]
export function vistaSlot(i,zone,compact,occupied,aspect){
  const river=zone==='lingxi_town'&&!compact
  const bank=river?(quay[i]||bridge[i-quay.length]):null
  let [u,v,size]=bank||path[i]||[
    (i%2===0?-1:1)*(.026+Math.floor((i-12)%12/2)*.055+Math.floor((i-12)/12)%2*.024),
    .602-.047*Math.floor((i-12)/12)+.009*Math.sin(i*1.81),
    .086-.014*Math.floor((i-12)/12)
  ]
  // Keep heads on the walking plane even in tall phone viewports.
  if(!bank&&i>=12){
    if(river){
      const n=i-quay.length-bridge.length
      u=(n%2?1:-1)*(.263+.028*Math.floor(n/2))
      v=.612+.022*Math.sin(n*1.9)
      size=.071+.009*Math.cos(n*2.2)
    }else{
      u+=.011*Math.sin(i*2.2)
      v+=.018*Math.sin(.83*i)
      size*=1+.089*Math.cos(1.07*i)
    }
  }
  if(zone==='taixu_leyline')v+=i<4?.017:.035
  if(occupied){u=u*.88-.033;v-=.043;size*=.84}
  if(compact){
    const fit=Math.min(1,aspect/.66)
    u*=fit
    v-=.086
    size*=Math.max(.7,fit)
  }
  return {u,v,size}
}
