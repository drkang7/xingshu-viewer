// One action, one consequence. Keep receipt detail in the battle book or
// journal. Neither narration nor user text decides what a move accomplished.
import {pct} from './battleReport.js'
import {castName,siteArt} from './theatreEvents.js'
import {lotTitle} from './settlement.js'
import {itemCatalog} from './itemArtCatalog.js'

const num=Number.isFinite
const simple=x=>String(x??'').replace(/[\u0000-\u001F\u007F\u202a-\u202e\u2066-\u2069]/gi,' ').replace(/\s+/g,' ').trim()
const cut=(s,n)=>{
  const a=Array.from(simple(s))
  return a.length>n?a.slice(0,n-1).join('')+'…':a.join('')
}
const proper=(x,n=9)=>/^(?:p|npc|it|trd|org|ct|pl|f|combat|pool|beast|res)_[a-z\d_-]+$/i.test(simple(x))?'':cut(x,n)
// Exact public item keys have stable labels even once a stack leaves the
// bag. Do not treat a fuzzy artwork match as identification of a reward.
const names=new Map(itemCatalog.map(({key,label})=>[key,label]))
const noun=x=>proper(castName(x)||names.get(x?.key||x?.item_key),12)
const join=(...a)=>a.filter(Boolean).join(' · ')
const itemCount=(x,n)=>!x?'':x+(num(n)&&n>1?' ×'+n:'')
// After the second hammer stroke the roof is in place and the last
// scaffold is gone. Use the same frame for text, chapters and reduced motion.
export const buildFrame=b=>b.family==='build'&&b.confirmed&&!b.pending&&!b.failed&&!b.rejected&&
  ['cave','room','garden','hall','venue','portal','org'].includes(b.mode)?.85:0
// In a paused chapter show the handoff, not the middle of the reach.
function contactAt(b){
  if((b.key==='give_heal'||b.key==='train_impart')&&b.confirmed&&!b.failed&&!b.pending&&
    b.actor&&b.target&&b.actor!==b.target)return .65
  if(b.family==='build'){
    if(b.mode==='link')return .84
    if(b.mode==='access'||b.intent==='plant')return .82
    return buildFrame(b)
  }
  if(b.family==='harvest'){
    if(b.mode==='array')return .82
    if(b.mode==='retrieve')return .73
  }
  if(b.family==='forge'){
    if(b.mode==='ready')return .72
    if(b.mode==='forge'&&['repair','recast'].includes(b.intent))return .855
  }
  if(b.key==='use_inscribe'&&b.intent!=='inscribe')return .82
  if(b.key==='give_ground')return .695
  if(b.studyForm==='energy'||b.key==='use_auto'&&['store','withdraw','charge'].includes(b.intent))return .70
  return 0
}
const work=b=>b.mode==='brew'?.764:b.mode==='forge'||b.mode==='mine'||b.mode==='refine'?.795:
  b.mode==='harvest'||b.family==='harvest'?.558:b.mode==='talisman'||b.mode==='copy'?.704:
  b.family==='smoke'?.456:b.family==='gift'||b.family==='trade'?.537:b.family==='break'?.522:.49
const way={low:'文火',mid:'中火',high:'武火'}
const actionTitle={pounce:'扑击',attack:'出招',move:'突围',escape:'突围',chase:'追击',timeout:'未及出招',aim:'行招'}
const hitStat=b=>num(b.impact)?'冲击 '+pct(b.impact):''
function fact(b,re){return (b.details||[]).find(t=>re.test(t))||''}
function nameLine(k,self,find,other=''){
  if(!k||k===self)return ''
  return proper(find(k),7)||other
}
function battle(shot,b,self,find){
  const whom=k=>nameLine(k,self,find,'道友')
  const title={what:b.label,actor:whom(b.actor),detail:'',after:0,ink:'gold'}
  const ward=num(b.ward)?'护体 '+pct(b.ward):''
  const ground=fact(b,/^地上遗落 /)
  if(b.mode==='end'){
    title.actor=''
    title.ink=b.won===true?'gain':b.failed?'warning':'gold'
    const where=fact(b,/^抵达 /)
    const wound=fact(b,/^负伤/)
    const stone=fact(b,/^灵石/)
    const loot=(b.prizes||[]).map(p=>itemCount(noun(p),p.gained_qty??p.qty)).filter(Boolean)
    title.detail=join(where||wound,ward)
    if(stone||loot[0])title.field={at:0,role:'actor',word:stone||loot[0],value:stone&&loot[0]||'',tone:'gain'}
    if(ground){
      if(title.field)title.detail=join(title.detail,ground)
      else title.field={at:0,role:'target',word:ground,value:'',tone:'silver'}
    }
    return title
  }
  if(b.mode==='death'){
    title.what=b.actor===self?'肉身陨落':b.label
    title.ink='warning'
    return title
  }
  if(b.key==='combat_array'||b.key==='combat_trap'){
    const array=b.mode==='array',device=array?'杀阵':'机关'
    if(b.pending)return {...title,what:device,detail:'待结算'}
    const left=num(b.charges)?'余 '+b.charges+' 次':''
    const damage=fact(b,/^负伤 /),loss=fact(b,/^精力-/),power=fact(b,/^阵威 /)
    const broken=b.broken?(array?'阵眼崩碎':'机关损毁'):''
    const beast=proper(castName(shot.known.get(b.target)),7)||'来兽'
    title.actor=proper(castName(shot.known.get(b.location)),7)||title.actor
    title.what=device+(b.failed?'未能发动':b.killed?'击毙':b.killed===false?'击伤':'触发')
    if(b.killed!=null)title.subject=beast
    title.ink=b.failed||damage||loss?'warning':'gold'
    title.detail=join(left,damage,ward,ground?broken:'',power)
    title.after=.45
    if(!b.failed&&(ground||broken||loss)){
      title.field={role:'target',at:.55,word:ground||broken||loss,value:ground||broken?loss:'',tone:ground?'silver':'warning'}
    }
    return title
  }
  if(b.aim||b.pending){
    title.what=b.label
    title.detail='待结算'
    return title
  }
  if(b.timeout){
    title.what='未及出招'
    title.ink='warning'
    return title
  }
  const manual=(b.manual||[]).map(x=>proper(x,9)).find(Boolean)
  const verb=Object.hasOwn(actionTitle,b.mode)?actionTitle[b.mode]:b.label
  title.what=b.pursuit?'追击':manual&&['spar','hunt','attack','kill','counter','strike','rob'].includes(b.mode)?manual:verb
  if(b.actorBeast&&!title.actor)title.actor='妖兽'
  if(b.target===self&&b.actor!==self)title.ink='warn'
  const roll=b.dice?.length?(b.perfect?'完美 ':'')+(b.successes??b.dice.filter(Boolean).length)+'/'+b.dice.length:''
  // A report's ward is the *remaining* fraction. Impact and interception
  // describe different things. None of these values is a health delta.
  if(b.escape!=null){
    title.inline=title.what==='突围'
    title.field={role:'actor',at:.5,word:b.escape?'突围成功':'突围受阻',value:roll,tone:b.escape?'gain':'warning'}
  }else if(b.missed){
    title.field={role:'target',at:.5,word:b.evaded?'闪避':'未中',value:'',tone:'ward'}
  }else if(b.hit){
    const guards=b.defenders||[]
    const guard=guards[0]
    if(guard){
      if(b.target&&b.target!==self)title.subject=proper(find(b.target),7)
      const who=guard.id===self?'我':whom(guard.id)
      const label=guards.length===1?who+'代挡':'合力代挡'
      title.field={role:'guard',at:.50,word:label,value:guards.length===1?pct(guard.amount):'',tone:'ward'}
      if(num(b.impact)&&b.impact>0)title.detail=hitStat(b)
    }else{
      const blocked=b.blocked===true
      const word=blocked?'格挡':b.blocked===false?'破防':b.pursuit?'追击命中':'命中'
      const value=blocked&&b.impact===0?'':hitStat(b)
      title.field={role:'target',at:.50,word,value,tone:blocked?'ward':b.target===self?'warning':'hit'}
    }
    title.after=.5
  }else if(b.failed&&b.won==null&&b.key==='fight_'+b.mode){
    title.field={role:'actor',at:.5,word:'未成',value:'',tone:'warning'}
  }else if(b.won!=null){
    title.field={role:'actor',at:.55,word:b.won?'取胜':'失利',value:ward,tone:b.won?'gain':'warning'}
  }else{
    title.detail=b.broken?'耗尽':b.exposed?'露出破绽':num(b.charges)?'余 '+b.charges+' 次':roll
    title.after=.45
  }
  if(b.target&&b.target!==self&&!b.actorBeast&&!title.actor&&title.what===verb&&b.target!==b.actor){
    title.subject=proper(find(b.target),7)
  }
  return title
}
function ordinary(b,self,find){
  const me=b.actor===self
  const other=nameLine(b.target,self,find)
  const actor=nameLine(b.actor,self,find)
  const lead={what:b.label,actor,detail:'',after:0,ink:b.failed?'warning':'gold'}
  const subject=proper(b.subject,11)||noun(b.item)
  const product=noun(b.prizes?.[0])||(b.family==='harvest'&&b.prizes?.length&&b.quantity>0?'物品':'')
  const have=product&&b.prizes?.length>1&&b.quantity===1?product+' ×1':itemCount(product,b.quantity)
  const level=fact(b,/^品质 /).replace(/^品质 /,'')
  const skill=fact(b,/^(技艺|炼体|修为|阵艺) ?[+-]/).split(' · ')[0]
  const price=(b.details||[]).filter(t=>/^(?:价格|总价|出价|标价|拟付|拟存|拟取|求) /.test(t)).join(' · ')
  const payment=fact(b,/^实[收付] /)
  const shop=b.mode==='npc_buy'||b.mode==='npc_sell'
  if(shop&&me&&other)lead.actor='向'+other
  const stones=fact(b,/^灵石 ?[+-]/)
  const skillTone=skill.includes('-')?'warning':'gain'
  const declare=(word,value='',tone='gain',role='actor')=>{
    if(word)lead.field={role,at:Math.max(work(b),contactAt(b)),word:cut(word,14),value:cut(value,12),tone}
  }
  if(b.key==='world_complete'){
    lead.subject=subject
    if(!b.confirmed||b.failed||b.pending){
      lead.what='营建'
      lead.detail=b.failed?'未建成':'施工中'
    }else if(siteArt(b.building))lead.site=siteArt(b.building)
    return lead
  }
  if(b.key==='look_plan')return lead
  if(b.pending){
    const special=b.family==='trade'&&b.intent
    const lot=b.forming?.find(x=>x.remaining!==0)
    lead.detail=special?(b.mode==='offer'?'待签收':'待交割'):lot?lotTitle(lot.role):
      b.family==='harvest'?(b.key==='take_started'||b.mode==='mine'?'采集中':'待结算'):b.family==='build'?'施工中':'待结算'
    if(!b.prizes?.length)lead.subject=special?other||subject:subject
    return lead
  }
  if(b.family==='smoke'){
    lead.what=b.arrayBroken?'阵眼崩碎':b.mode==='broken'?'器具损坏':'炸炉'
    lead.ink='warning'
    const broken=fact(b,/^器具 已毁|^原胚 已毁/)
    if(broken)declare(broken,'','warning')
    return lead
  }
  if(b.failed){
    const label=b.key==='take_empty'||b.mode==='empty'?'扑空':b.key==='take_interrupted'||b.mode==='interrupted'?'采集受阻':b.interrupted?'中断':
      b.mode==='trial'?'渡劫受阻':b.family==='break'?'未能突破':'未成'
    if(label!==lead.what)declare(label,'','warning')
    if(b.family==='harvest'&&b.interrupted&&b.prizes?.[0]?.gained_qty>0&&have)declare('已得',have,'silver')
    return lead
  }
  const transfer=b.family==='harvest'||b.family==='gift'||b.family==='trade'||b.mode==='impart'
  const proposed=b.stones?(b.key==='give_ground'?'拟放 ':'拟交 ')+b.stones+' 灵石':''
  if(transfer&&(!b.confirmed||b.quantity<=0)){
    lead.subject=shop?noun(b.item):b.family==='harvest'||b.key==='give_ground'?subject:me&&other?other:subject
    if(b.quantity<=0)lead.detail=b.family==='harvest'&&!['retrieve','ground','vault','array'].includes(b.mode)?'未采得':'数量为零'
    else lead.detail=proposed||price
    return lead
  }
  if(b.tradeRecipient&&b.confirmed&&(have||b.tradeStones)){
    lead.subject=other
    lead.detail=price
    declare(have||'实收 '+b.tradeStones+' 灵石','','gain',b.tradeRecipient)
  }else if(b.family==='forge'){
    if(b.mode==='ready'){
      lead.subject=noun(b.item)
      if(b.confirmed)declare('可取回','','silver')
      return lead
    }
    if(b.baseItem)lead.subject=noun(b.baseItem)
    const fire=Object.hasOwn(way,b.fire)?way[b.fire]:''
    lead.what=fire&&['brew','forge'].includes(b.mode)?fire+b.label:b.label
    if(!b.confirmed){
      if(b.quantity<=0)lead.detail='未得成品'
      return lead
    }
    const grade=fact(b,/^成色 /).replace(/^成色 /,'')||level
    declare(have||grade||skill,have?grade||skill:'',grade==='混乱'?'warning':skillTone)
    if(fact(b,/^器具 已毁/)){lead.detail='器具损坏';lead.after=work(b)}
  }else if(b.family==='harvest'){
    if(b.mode==='finished')lead.what='采收完成'
    const extra=b.prizes?.[1]
    const also=noun(extra)&&extra.gained_qty===1?noun(extra)+' ×1':itemCount(noun(extra),extra?.gained_qty)
    const carrying=have||(b.mode==='ground'?itemCount(noun(b.item),b.quantity):'')
    const stock=fact(b,/^余量 /)
    const award=carrying||stones||skill
    declare(award||stock,carrying?also||stones||skill||stock:stones?skill||stock:'',award?skillTone:'silver')
    if(!carrying&&subject)lead.subject=subject
  }else if(b.family==='gift'||b.mode==='impart'){
    if(me&&other&&b.key!=='give_ground')lead.subject=other
    else if(b.target===self&&b.mode==='gift')lead.what='赠我'
    const receiver=b.target&&b.mode!=='receive'?'target':'actor'
    // A balance or requested amount is not a receipt for that amount.
    if(proposed)lead.detail=proposed
    const handoff=b.tradeRecipient===undefined?itemCount(noun(b.item),b.quantity):''
    declare(have||handoff||skill,'',b.key==='give_ground'?'silver':skillTone,receiver)
  }else if(b.family==='trade'||b.family==='market'||b.family==='sect'){
    lead.detail=price.startsWith(lead.what+' ')?price.slice(lead.what.length+1):price
    lead.subject=shop?(have?'':noun(b.item)):have?other:subject||other
    if(payment)declare(payment,have,payment.startsWith('实收 ')?'gain':'silver')
    else if(have&&b.confirmed&&!['offer','bid','cancel'].includes(b.mode))declare(have,'',b.mode==='npc_buy'?'gain':'silver')
    else if(skill)declare(skill,'',skillTone)
  }else if(b.family==='break'){
    if(b.confirmed&&b.mode==='through'){
      declare('突破成功',skillTone==='gain'?skill:'')
      if(skillTone==='warning'){lead.detail=skill;lead.after=work(b)}
    }
    else if(skill)declare(skill,'',skillTone)
  }else if(b.family==='build'&&b.intent){
    lead.subject=noun(b.site)
    lead.detail=noun(b.destination)||noun(b.seed)||other
    if(b.confirmed)declare(({link:'已连接',unlink:'已断开',allow:'准许通行',deny:'权限已收回',clear:'名单已清空',plant:'已改种'})[b.intent])
  }else if(b.family==='build'&&b.built&&b.confirmed){
    declare('建成')
  }else if(b.key==='use_inscribe'&&b.intent!=='inscribe'){
    lead.subject=noun(b.host)||({beast:'妖兽',item:'物件',self:'自身'})[b.intent]
    lead.detail=noun(b.item)
    if(b.confirmed)declare('落纹完成')
  }else if(b.key==='use_auto'&&b.intent||b.studyForm==='energy'){
    lead.subject=subject
    const energy=b.energy?.[0]
    if(b.qi)lead.detail=(b.qi>0?'拟存 ':'拟取 ')+Math.abs(b.qi)
    else if(energy)lead.detail=({self:'自身真元',stones:'灵石',array:'阵眼',item:'器物',source:'灵源'})[energy.kind]||''
    declare(skill||fact(b,/^(蕴真元|余次) /),'',skill?skillTone:'silver')
  }else{
    if(subject&&subject!==actor)lead.subject=subject
    declare(skill||fact(b,/^(延寿|余次|蕴真元|耗精)/),'',skill?skillTone:'silver')
  }
  return lead
}
// A nearby scene is a gesture in place, never a second copy of our own
// settlement. Pick one visible participant and one legible consequence.
// "visible" only resolves IDs that really have a mark on this screen.
export function nearbyAction(shot,visible){
  let best
  for(const b of shot.beats){
    if(b.rejected||b.key==='look_plan'||b.family==='letter'||b.family==='move')continue
    const device=b.key==='combat_trap'||b.key==='combat_array'
    const duel=b.family==='battle',gift=b.family==='gift'||b.mode==='impart'
    const actor=visible(b.actor),target=visible(b.target)
    const siege=shot.kind==='beast_siege_repelled'&&b.mode==='ambush'
    const site=(device||siege||b.arrayBroken||b.key==='world_complete'||b.built&&b.confirmed)&&visible(b.location)
    let anchor=site?b.location:actor?b.actor:(duel||gift)&&target?b.target:''
    if(!anchor)continue
    let motion='',what='',detail='',tone='silver',weight=0
    if(device){
      if(b.pending)continue
      const word=battle(shot,b,'',()=>undefined)
      what=!site&&!actor&&target&&b.killed!=null?'被'+word.what:word.what
      const stones=fact(b,/^地上遗落 /)
      detail=stones?stones.replace('地上遗落 ','落地 ').replace(' 灵石','石'):
        b.broken?b.mode==='array'?'阵眼崩碎':'机关损毁':num(b.charges)?'余 '+b.charges+' 次':fact(b,/^负伤 /)
      weight=3;tone=b.failed?'silver':'hit';motion=b.failed?'look':'battle'
    }else if(duel){
      if(b.mode==='end'||b.timeout||b.pending&&!b.actorBeast)continue
      motion='battle';tone='hit'
      what=b.mode==='death'?'身陨':siege?b.label:b.mode==='ambush'?(actor&&(b.actorBeast||actor.type==='beast')?'妖袭':'遭妖袭'):
        b.evaded?'闪避':b.missed?(actor?'未中':'未被击中'):b.blocked?'格挡':
        b.escape===true?'突围成功':b.escape===false?'突围受阻':
        actor?(actionTitle[b.mode]||b.label):b.hit?'受击':'交锋'
      weight=b.mode==='death'||b.mode==='ambush'?3:2
      if((b.evaded||b.blocked)&&!target)what=b.evaded?'被闪避':'被格挡'
      // The defender dodged or blocked. The striker did neither.
      if((b.evaded||b.blocked)&&target){anchor=b.target;tone='ward'}
      else if(b.mode==='death'||!actor)tone='warning'
    }else if(gift){
      motion=b.key==='give_ground'?'focus':'gift'
      if(b.confirmed&&!b.failed&&!b.pending){
        const receiving=actor?b.mode==='receive':b.mode!=='receive'
        what=b.key==='give_ground'?'放下':b.mode==='impart'?(receiving?'受传':'传功'):b.mode==='heal'?(receiving?'受疗':'疗伤'):receiving?'收礼':'赠礼'
        weight=1
      }
    }else if(b.family==='break'||b.family==='smoke'||b.family==='soul'){
      motion=b.family==='smoke'?'smoke':'break'
      what=b.arrayBroken?'阵眼崩碎':b.failed&&b.family!=='smoke'?b.label+'受阻':b.label
      weight=b.pending?0:2;tone=b.failed?'warning':'ward'
    }else if(b.family==='forge'||b.family==='harvest'){
      motion=b.family==='forge'&&b.mode!=='ready'?'forge':'focus'
      if(!b.pending&&(b.confirmed||b.interrupted)){
        what=b.interrupted?'采集受阻':b.key==='take_finished'?'采收完成':b.label
        if(!b.failed)detail=proper(noun(b.prizes?.[0]),6)
        weight=1
      }
    }else if(b.key==='world_complete'||b.built&&b.confirmed){
      if(!b.failed&&!b.pending){what='竣工';weight=1;motion='focus'}
    }else if(b.family==='trade'||b.family==='market'){
      motion='greeting'
      if(!b.failed&&!b.pending&&['settled','settle'].includes(b.mode)){what='交割';weight=1}
    }else if(b.family==='rift'){
      motion='rift';what=b.label;weight=1;tone='ward'
    }else if(['train','build','sight','use','sect'].includes(b.family))motion='focus'
    if(motion&&(!best||best.weight<weight))best={anchor,motion,what,detail,tone,weight,actor:b.actor,target:b.target}
  }
  if(!best)return
  const whom=proper(castName(visible(best.anchor)),7)
  return {...best,name:whom}
}
export function actionWords(shot,b,self,find=()=>'',replay=!!shot.replay){
  const fight=b.family==='battle'
  const c=b.rejected?{what:b.label,detail:'未执行',ink:'warning'}:
    fight?battle(shot,b,self,find):ordinary(b,self,find)
  if(b.key==='world_complete'&&b.rejected)c.what='营建'
  c.what=cut(c.what||'见闻',12)
  c.actor=cut(c.actor,7)
  c.subject=cut(c.subject,9)
  c.detail=cut(c.detail,24)
  c.prefix=join(replay?'回看':'',shot.drill?'演练':'',
    fight&&num(b.round)&&b.mode!=='end'?'第 '+b.round+' 轮':'')
  c.end=fight&&b.mode==='end'
  c.hold=c.end?10400:fight?1450:2100
  if(c.field&&!c.field.word)delete c.field
  const product=b.prizes?.[0],item=noun(product)
  if(c.field&&item&&b.confirmed&&!b.failed&&[c.field.word,c.field.value].some(v=>v?.startsWith(item))){
    c.field.item={name:item,key:simple(product.key||product.item_key)}
  }
  return c
}

// A result can finish the verb in place, or belong at the receiver.
// Use the very same reading for visual text and the time slider.
export function reading(copy,showDetail,showField){
  const field=showField?copy.field:null
  if(copy.inline&&field)return {what:field.word,detail:field.value,ink:field.tone,field:null}
  return {what:copy.what,detail:showDetail?copy.detail:'',ink:copy.ink,field}
}

// Keyframe positions are tied to the action, not to the video frame rate.
// In particular, seeking *back* before a hit must hide the later verdict.
export function chapterFor({shot,beat:b,start,duration,end},self,find){
  const copy=actionWords(shot,b,self,find,false)
  const exact=b.family==='battle'?.50:b.mode==='forge'||b.mode==='mine'?.756:
    b.family==='harvest'?.49:b.mode==='drink'||b.mode==='eat'?.443:
    b.mode==='end'?.19:work(b)
  const present=b.family==='forge'&&b.confirmed&&b.prizes?.length&&['forge','refine','brew'].includes(b.mode)
  const hit=Math.max(copy.end?.22:present?.89:exact,contactAt(b))
  const resultAt=Math.ceil(start+duration*(copy.field?.at??0))
  const detailAt=Math.ceil(start+duration*(copy.after||0))
  // Stop on the first frame that shows both the gesture and its receipt.
  // The physical hit may precede a harvest name or a trap's final charge.
  const at=Math.min(end-1,Math.max(Math.ceil(start+duration*hit),resultAt,copy.detail?detailAt:0))
  const label=join(copy.actor,copy.what,copy.subject)
  return {start,end,at,resultAt,detailAt,label,copy}
}

export function chapterAt(list,ms){
  const index=list.findIndex(c=>ms<c.end)
  const i=index===-1?list.length-1:index
  const current=list[i]
  if(!current)return null
  const {detailAt,resultAt,copy}=current
  return {current,index:i,...reading(copy,ms>=detailAt,ms>=resultAt)}
}
