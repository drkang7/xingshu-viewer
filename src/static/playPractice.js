// Additional scripted scenes operate on an offline demonstration role only.
// No world API, storage, account access, game rules or battle predictions.
export const showcases={
  duel:{title:'双剑问道',name:'切磋',hint:'近战交刃 · 破招与反击',element:'fire',range:'near'},
  phoenix:{title:'丹凤朝阳',name:'切磋',hint:'远距施法 · 八系变招',element:'fire',range:'far'},
  tiger:{title:'白虎截道',name:'猎妖',hint:'兽袭近身 · 同伴代挡',element:'wind',range:'near'}
}
const names={
  fire:'丹凤朝阳诀',water:'灵潮归海诀',metal:'太白分光诀',wood:'青萝缚影诀',
  earth:'重山抱岳诀',wind:'流风逐月诀',thunder:'紫霄引雷诀',ice:'白露凝霜诀'
}
function manual(element){
  return {id:'show_'+element,name:names[element],slots:3,effort:0,charge:0,element,elements:{[element]:1}}
}
export function beginShowcase(r,scenario){
  if(!r?.demo||!Object.hasOwn(showcases,scenario))throw Error('仅支持本地演练角色选取此场景。')
  if(r.look.combat)throw Error('请先结束当前交锋。')
  const scene=showcases[scenario],tiger=scenario==='tiger',l=r.look
  const me={id:r.id,name:l.me.name,gender:l.me.gender,ward:1}
  const friend=l.here?.people?.find(p=>p.id==='p_ning')
  const peer={id:'p_ning',name:friend?.name||'宁晚棠',gender:friend?.gender||'female',ward:1}
  const beast={id:'show_tiger',name:'啸风白虎',beast:true,type:'beast',ward:1}
  const elements=[scene.element,...Object.keys(names).filter(k=>k!==scene.element)]
  l.combat={
    drill:true,showcase:scenario,id:'practice_'+crypto.randomUUID(),submitted:false,round:1,remaining:60,
    source:tiger?'hunt':'spar',range:scene.range,momentum:0,effort_paid:0,focus_effort:0,
    members:tiger?[me,beast,peer]:[me,peer],manuals:elements.map(manual)
  }
  r.battleUntil=Date.now()+60000
  delete l.last_round
  l.practiceHistory=[]
}
// Fictional beats for choreography preview. No role stats, items, effects or
// relationships are ever advanced. Live actions are handled separately by pilot.
function hit(member,power){
  const impact=Math.min(member.ward,power)
  member.ward=Math.round((member.ward-impact)*100)/100
  return {target:member.id,impact,blocked:!impact}
}
export function stepShowcase(r,path,body={}){
  if(!r?.demo||body.preview||!['fight','move','use'].includes(path))return
  const l=r.look,c=l.combat
  if(!c?.drill||!Object.hasOwn(showcases,c.showcase))return
  const mode=path==='fight'?body.mode:path
  const attack=mode===c.source,guard=mode==='guard',escape=mode==='move',timeout=mode==='timeout'
  const [self,foe,peer]=c.members,scene=showcases[c.showcase]
  if(!attack&&!['guard','defend','use','move','timeout'].includes(mode))throw Error('当前演练可'+scene.name+'、守御、用物或突围。')
  if(attack&&body.target_id!==foe.id)throw Error('请选当前演练对手。')
  if(guard&&body.target_id!==(peer||foe).id)throw Error('请点选演练修士再援护。')
  const art=c.manuals.find(m=>m.id===body.manual_id)
  const dice=Array.from({length:art?.slots||2},(_,i)=>!timeout&&(i!==1||i<body.focus))
  const element=art?.element||scene.element
  const player={id:self.id,mode,timeout,targets:body.target_id?[body.target_id]:[],element,
    weapon:{key:'fire_sword'},manuals:art?[art.name]:[],dice,successes:dice.filter(Boolean).length,
    perfect:dice.every(Boolean),hits:[],item_id:body.item_id}
  const enemy={id:foe.id,mode:peer?'pounce':'spar',element:peer?'wind':'ice',dice:[true,false,true],successes:2}
  if(!peer)enemy.weapon={key:'ice_sword'}
  if(escape)Object.assign(player,{escape:true,chance:1})
  const i=c.round-1
  if(attack){
    const power=c.showcase==='duel'?[0,.42,.58]:[.34,.37,.29]
    player.hits.push(hit(foe,power[i]))
  }
  const target=guard&&peer?peer:self
  const block=guard||escape||mode==='defend'||(peer&&attack&&!i)
  const incoming=hit(target,block?0:timeout?0.27:[.23,.13,0][i])
  if(escape)incoming.pursuit=true
  if(peer&&attack&&!i)incoming.intercepted={[peer.id]:hit(peer,.18).impact}
  if(guard&&peer)incoming.intercepted={[self.id]:hit(self,.12).impact}
  enemy.targets=[target.id]
  enemy.hits=[incoming]
  player.ward=self.ward
  enemy.ward=foe.ward
  const finished=c.round===3||escape
  const summary=scene.title+' · '+(escape?'已突围':timeout?'本轮未出招':mode==='defend'?'守御蓄势':guard?'援护':
    mode==='use'?'用物':peer&&!i?peer.name+' 代挡':player.hits[0]?.blocked?'首剑被挡':art?.name||scene.name+'常式')
  const last={round:c.round,combat_id:c.id,zone_id:l.zone.id,showcase:c.showcase,drill:true,range:c.range,finished,summary,
    members:structuredClone(c.members),actions:peer?[enemy,player]:[player,enemy]}
  l.last_round=last
  l.practiceHistory=[last,...l.practiceHistory]
  if(finished){
    delete l.combat
    delete r.battleUntil
  }else{
    c.last_round=last
    c.round++
    c.remaining=60
    if(c.showcase==='duel')c.range=c.round===2?'far':'near'
    c.momentum=mode==='defend'?2:1
    r.battleUntil=Date.now()+60000
  }
  return {note:'演练 · '+summary+(finished?' · 已结束':''),last_round:last,...(foe.ward===0?{won:true}:{})}
}
