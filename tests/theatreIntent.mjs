import {involves} from '../src/static/eventLedger.js'
// Snapshot → local receipt bus → stage → paused frame. Fictional data and
// an in-memory DOM. No timers, services, account state, or external calls.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {compose,classify} from '../src/static/theatreEvents.js'
import {actionWords,chapterFor,chapterAt} from '../src/static/theatreWords.js'
import {harvestStacks,inProgress,unsuccessful as isFailure,workFacts,workIntent,workLots,lotTitle} from '../src/static/settlement.js'
import {newHarvest} from '../src/static/traces.js'
import {takeOrigin,vaultChoice,record,outcome} from '../src/static/playModel.js'
import {normalizeScene} from '../src/static/playEnvelope.js'

const self='maker',peer='visitor',room='court'
const hall={id:room,name:'听泉别院'},gate={id:'remote',name:'鹤归亭'}
const old={id:'blade',name:'旧剑',key:'iron_knife',kind:'weapon',qty:23}
const tea={id:'twig',name:'茶枝',key:'tea_leaf'}
const ink={id:'jar',name:'阵墨',key:'ink'},deer={id:'fawn',type:'beast',name:'灵鹿'}
const array={id:'it_coil',item_key:'array',name:'七星阵',qty:45}
const lot={id:old.id,item_key:old.key,state:'定形中',role:'repair',remaining:120,ready_at:1700000120}
const world=()=>normalizeScene({zone:{id:'port'},bag:[old,ink,tea],here:{
  pools:[deer,{id:'it_vein',type:'resource',resource:'fine_iron',name:'山壁'}],
  places:[hall],arrays:[array],ground:[{id:'it_branch',item_key:tea.key,name:tea.name,qty:99}]
}})
const get=id=>[hall,gate,old,ink,tea,deer,{...array,array:true},{id:peer,name:'入画'}].find(v=>v.id===id)
const noop=()=>{}
const witness=new vm.Script(readFileSync(new URL('../src/static/witness.js',import.meta.url),'utf8')
  .replace(/^\s*import [^\n]+$/gm,'').replace(/^export /gm,''),{filename:'witness.js'})
function observer(start=world()){
  const seen=[],listeners={},on=(k,fn)=>listeners[k]=fn
  const S={me:{id:self},world:{places:[gate]},initial:true,playing:true,d:start,zone:'port',events:[],names:new Map([[peer,'入画']])}
  const node=()=>({dataset:{},replaceChildren:noop,setAttribute:noop})
  const document={hidden:false,addEventListener:noop}
  function events(rows,live){for(const e of rows){seen.push({e,live});S.events.unshift(e)}listeners.history()}
  witness.runInNewContext({S,on,events,emit:noop,btn:node,h:node,setInterval:noop,plain:String,limit:(s,n)=>s.slice(0,n),
    document,pilot:{current:noop},stockChanges:()=>[],newHarvest,harvestStacks,isFailure,inProgress,workFacts,
    workIntent,workLots,lotTitle,receiptRound:noop,eventRound:noop,involves})
  return {seen,document,
    receipt(path,body,data={},origin){listeners.receipt({id:self,path,body,data,origin});return seen.at(-1).e},
    snapshot(d,before=S.me){const previous=S.d;S.d=d;listeners.me({previous,before})}}
}
function read(e,lookup=get){
  const shot=compose(e,{self,get:lookup}),b=shot.beats[0],label=id=>lookup(id)?.name
  const c=actionWords(shot,b,self,label)
  const chapter=chapterFor({shot,beat:b,start:0,duration:1000,end:1000},self,label)
  assert.ok(chapter.at>=chapter.resultAt&&chapter.at<1000)
  if(c.field)assert.equal(chapterAt([chapter],chapter.at).field?.word,c.field.word)
  return {e,b,c,at:chapter.at}
}
const order=(path,body,data={},origin,lookup=get)=>read(observer().receipt(path,body,data,origin),lookup)
test('link, unlink, gates and planting retain the original site after moving',()=>{
  const action=body=>order('build',{kind:'manage',name:room,...body},{},undefined,noop)
  for(const [body,intent,what,detail] of [
    [{link_id:gate.id},'link','连接阵路',gate.name],[{link_id:'off'},'unlink','断开阵路',''],
    [{allow_add:peer},'allow','准许通行',''],[{allow_remove:peer},'deny','收回通行',''],
    [{allow_clear:true},'clear','清空通行名单',''],[{crop:'tea_leaf',root_id:tea.id},'plant','改种药圃',tea.name]]){
    const {e,b,c,at}=action(body)
    assert.equal(e.title,what)
    assert.deepEqual([b.intent,b.location,c.what,c.subject,c.detail],[intent,room,what,hall.name,detail])
    assert.equal(b.confirmed,false)
    assert.equal(c.field,undefined)
    assert.ok(at>=(b.mode==='link'?840:820))
    if(['allow','deny'].includes(intent))assert.equal(b.target,peer)
  }
  const final=order('build',{kind:'manage',name:room,link_id:'off'},{success:true,built:true})
  assert.equal(final.b.built,false)
  assert.equal(final.c.field.word,'已断开')
  assert.equal(order('build',{kind:'manage',name:room,entry_policy:'private'}).b.intent,undefined)
  assert.equal(read({kind:'build_link',ref:{place_id:room,link_id:'off'}}).b.intent,'unlink')
  assert.equal(read({kind:'build_access',ref:{allow_remove:peer}}).b.target,peer)
  assert.equal(read({kind:'build_manage',ref:{place_id:room,link_id:'off'}}).b.intent,undefined)
})
test('a proposal is not possession, healing or a tattoo, even with a transport success',()=>{
  for(const [intent,fields,key] of [['soul',{item_id:old.id},'soul_enter'],
    ['heal',{my_qi:50},'give_heal'],['inscribe',{my_items:[{item_id:ink.id,qty:1}]},'use_inscribe']]){
    const body={action:'offer',partner_id:peer,[intent]:true,...fields}
    for(const data of [{},{status:'open',settled:false,success:true,item:old},{ok:true,trade_id:'proposal'}]){
      const {e,b,c}=order('trade',body,data)
      assert.deepEqual([e.pending,e.failed,b.key,b.intent,b.pending,b.confirmed,b.target],[true,false,'trade_offer',intent,true,false,peer])
      assert.equal(c.field,undefined)
      assert.equal(c.detail,'待签收')
      assert.equal(b.prizes.length,0)
    }
    const waiting={action:'accept',trade_id:'proposal',[intent]:true}
    assert.equal(order('trade',waiting,{success:true}).b.key,'trade_accept')
    const bad=order('trade',waiting,{status:'rejected'})
    assert.ok(bad.b.failed&&!bad.b.pending&&!bad.b.confirmed)
    const ok=order('trade',waiting,{settled:true,trade:{party_a:peer,party_b:self}})
    assert.deepEqual([ok.b.key,ok.b.confirmed,ok.b.pending],[key,true,false])
    assert.equal(ok.b.actor,intent==='soul'?self:peer)
    assert.equal(ok.b.target,intent==='soul'?peer:self)
  }
  assert.equal(classify({kind:'trade_accepted',ref:{trade:{soul:true}}}).key,'soul_enter')
  assert.equal(classify({kind:'trade_cancelled',ref:{trade:{soul:true}}}).key,'trade_cancel')
  assert.equal(classify({kind:'trade_completed',ref:{item:{name:'接引入器'}}}).key,'trade_settled')
})
test('a resolved acceptance can retain the matching parties, never stale terms, open status or private text',()=>{
  const proposal={id:'deal',party_a:peer,party_b:self,soul:true,vessel_id:old.id,status:'open',note:'private'}
  const sign=(t,data={settled:true})=>read(observer({...world(),pending:{trades:[t]}})
    .receipt('trade',{action:'accept',trade_id:'deal',soul:true},data))
  const {b,e}=sign(proposal)
  assert.deepEqual([b.key,b.actor,b.target,b.item.id,b.confirmed],['soul_enter',self,peer,old.id,true])
  assert.equal(JSON.stringify(e).includes(proposal.note),false)
  for(const diff of [{id:'other'},{party_b:'other'},{soul:false},{stale:true}])assert.equal(sign({...proposal,...diff}).e.parties,undefined)
  assert.equal(sign(proposal,{}).b.pending,true)
  assert.equal(sign(proposal,{settled:true,party_a:'other'}).b.target,'other')
})
test('origin picks the prop before it vanishes, never its settlement',()=>{
  const o=observer(),r={look:world()},vault={vault_items:[{item_id:'it_box',item_key:'chest',name:'铜匣',qty:410}]}
  for(const [id,mode] of [['it_coil','array'],['it_branch','ground'],['it_vein','mine'],['it_box','vault'],[room,'retrieve'],['it_missing','retrieve']]){
    const body=Object.freeze({target_id:id,qty:1}),origin=takeOrigin(r,body,vaultChoice(id,room,vault))
    const {e,b,c,at}=read(o.receipt('take',body,{},origin),noop)
    assert.equal(b.mode,mode)
    assert.equal(c.field,undefined)
    assert.equal(b.confirmed,false)
    assert.deepEqual(Object.keys(e.body),['target_id','qty'])
    if(mode==='array')assert.ok(at>=820&&b.item.name===array.name)
    if(mode==='retrieve')assert.ok(at>=730)
    if(mode==='vault')assert.equal(b.location,room)
    if(origin?.item)assert.equal(b.item.qty,undefined)
  }
  const body={target_id:'it_coil'},origin=takeOrigin(r,body)
  assert.equal(order('take',{target_id:'it_unknown'}, {},origin).b.key,'take_retrieve')
  assert.equal(order('take',body,{picked:true},origin).b.key,'take_ground')
  assert.equal(order('take',body,{vault_id:room},origin).b.key,'take_vault')
  assert.equal(order('take',body,{stock_left:0,item:tea},origin).b.key,'take_finished')
  const done=order('take',body,{success:true,item:{key:'spirit_herb',qty:1,gained_qty:2}})
  assert.deepEqual([done.b.mode,done.b.quantity,done.c.field.word],['retrieve',2,'聚灵草 ×2'])
  const picked=order('take',body,{item:{name:'阵石',gained_qty:1}},origin)
  assert.deepEqual([picked.b.mode,picked.c.field.word],['array','阵石'])
  assert.equal(order('take',body,{array_id:body.target_id,qty:99},origin).b.confirmed,false)
})
test('qi direction is signed and sources of energy are never raw ingredients',()=>{
  for(const [qi,intent] of [[10,'store'],[-10,'withdraw']]){
    const {b,c,at}=order('use',{mode:'auto',item_id:old.id,qi},{stored_qi:100,eq:true})
    assert.deepEqual([b.mode,b.intent,b.qi,c.field.word],['auto',intent,qi,'蕴真元 100'])
    assert.ok(at>=700)
    assert.equal(b.confirmed,false)
  }
  const mats={'@self':4,'@stones':5,'@it_coil':6,'@blade':7,'@missing':8}
  const {b}=order('use',{mode:'auto',item_id:tea.id,mats},{},undefined,noop)
  assert.deepEqual(b.energy.map(x=>[x.kind,x.amount]),[['self',4],['stones',5],['array',6],['item',7],['source',8]])
  assert.equal(b.intent,'charge')
  assert.equal(b.matter.length,0)
  const study=order('train',{action:'study',mats})
  assert.deepEqual([study.b.studyForm,study.c.what,study.e.title],['energy','引灵参悟','引灵参悟'])
  assert.ok(study.at>=700)
  const raw=order('train',{action:'study',mats:{...mats,twig:1}})
  assert.deepEqual([raw.b.studyForm,raw.b.energy.length,raw.b.matter.length],['material',5,1])
})
test('repair and recasting retain the old item, brewing or cooling never awards the base',()=>{
  const body={mode:'forge',base:old.id,tool_id:'hammer',mats:{ore:1}}
  for(const role of ['repair','recast']){
    const {b,c,at}=order('make',{...body,recast:role==='recast'},
      {item:old,forming:[{...lot,role}]},undefined,noop)
    assert.deepEqual([b.intent,b.baseItem.name,b.item.name,c.detail,b.pending,b.confirmed],[role,old.name,old.name,'退火中',true,false])
    assert.equal(c.field,undefined)
    assert.equal(b.prizes.length,0)
    assert.ok(at>=855)
  }
  const complete=order('make',body,{item:{key:'iron_knife',name:'修好的剑',gained_qty:1},forming:[]})
  assert.equal(complete.c.field.word,'修好的剑')
  assert.equal(order('make',{...body,shape:'blade'}).b.intent,'recast')
  assert.equal(order('make',{...body,catalyst:'other'}).b.intent,'recast')
  assert.ok(complete.at>=890)
  assert.equal(inProgress({forming:[]}),false)
  assert.equal(inProgress({forming:true}),true)
  assert.equal(inProgress({forming:{...lot,remaining:0}}),false)
  assert.equal(inProgress({forming:[{...lot,remaining:0},lot]}),true)
  assert.equal(order('make',{mode:'breed'},{forming:{...lot,role:'parent'}}).c.detail,'留养中')
})
test('same-lot transition triggers once, hidden completion is archived, absence does not mean ready',()=>{
  const done={...lot,remaining:0}
  const o=observer({forming:[lot]})
  o.snapshot({forming:[done]})
  o.snapshot({forming:[done]})
  o.snapshot({forming:[lot]})
  o.snapshot({forming:[done]})
  o.snapshot({forming:[]})
  assert.equal(o.seen.length,1)
  const {b,c,at}=read(o.seen[0].e)
  assert.deepEqual([b.key,b.intent,b.confirmed,b.pending,b.prizes.length,c.field.word],['make_ready','repair',true,false,0,'可取回'])
  assert.ok(at>=720)
  assert.equal(b.item.name,old.name)
  for(const replacement of [[],[{...done,id:'other'}],[{...done,ready_at:123}],[{...done,role:'parent'}]]){
    const changed=observer({forming:[lot]})
    changed.snapshot({forming:replacement})
    assert.equal(changed.seen.length,0)
  }
  const switched=observer({forming:[lot]})
  switched.snapshot({forming:done},{id:peer})
  assert.equal(switched.seen.length,0)
  const hidden=observer({forming:lot})
  hidden.document.hidden=true
  hidden.snapshot({forming:done})
  assert.deepEqual(hidden.seen.map(x=>x.live),[false])
})
test('the ink and its host are different even without the current map or inventory',()=>{
  for(const [host_id,intent,label] of [['self','self','自身'],[old.id,'item',old.name],[deer.id,'beast',deer.name],['it_missing','','']]){
    const {b,c,at}=order('use',{mode:'inscribe',host_id,item_id:ink.id},{success:true},undefined,noop)
    assert.deepEqual([b.intent,b.item.name,b.host.name,c.detail],[intent,ink.name,label,ink.name])
    assert.ok(at>=820)
  }
  const failed=order('use',{mode:'inscribe',host_id:'self',item_id:ink.id},{failed:true})
  assert.notEqual(failed.c.field?.word,'落纹完成')
})
test('placing goods is not a present to a person. A requested number is not proof of payment',()=>{
  const floor={target_id:'ground',item_id:tea.id,qty:20}
  const pending=order('give',floor)
  assert.deepEqual([pending.b.key,pending.b.target,pending.c.field],['give_ground','',undefined])
  const done=order('give',floor,{given:true})
  assert.equal(done.c.field.word,tea.name)
  assert.ok(done.at>=695)
  const cash=order('give',{target_id:peer,stones:11,qty:1},{given:true,stones:800})
  assert.deepEqual([cash.b.stones,cash.c.detail,cash.c.field],[11,'拟交 11 灵石',undefined])
  assert.equal(order('give',{target_id:peer,item_id:tea.id},{given:true}).c.field.role,'target')
})
test('compact and expanded desk receipts agree with the stage and keep explicit refusals',()=>{
  const role={logs:[]},offer={action:'offer',soul:true,partner_id:peer,item_id:old.id}
  const accept={action:'accept',soul:true,trade_id:'deal'}
  for(const [body,data,ok,waitLabel] of [
    [offer,{},true,'待签收'],[offer,{status:'open',trade_id:'deal',settled:false},true,'待签收'],
    [offer,{success:false,status:'open',settled:false},false,''],
    [accept,{status:'open',settled:false},true,'待交割'],[accept,{status:'rejected'},false,''],
    [accept,{receipt:{settled:true}},true,''],[accept,{receipt:{ok:false}},false,'']
  ]){
    const entry=record(role,'trade',body,data)
    const {e,b}=order('trade',body,data)
    assert.deepEqual([entry.ok,entry.waitLabel||'',entry.pending],[ok,waitLabel,!!waitLabel])
    assert.deepEqual([e.title,e.pending,e.failed,b.pending,b.failed],[entry.title,entry.pending,!ok,entry.pending,!ok])
    assert.equal(outcome(role,'trade',data),entry)
  }
  for(const [data,ok,pending] of [[{pending:true,settled:false},true,true],[{settled:false},false,false],
    [{pending:true,settled:false,rejected:true},false,false],[{settled:true},true,false]]){
    const entry=record(role,'contract',{action:'accept'},data)
    assert.deepEqual([entry.ok,entry.pending],[ok,pending])
  }
  const t=record(role,'take',{target_id:array.id},{},{id:array.id,kind:'array'})
  assert.equal(t.title,'收阵')
  assert.doesNotMatch(record(role,'give',{target_id:'ground',item_id:tea.id},{given:true,item:tea}).message,/获得/)
  assert.doesNotMatch(record(role,'trade',accept,{settled:true,item:old}).message,/获得/)
  const forge=record(role,'make',{mode:'forge',base:old.id},{forming:lot})
  assert.deepEqual([forge.title,forge.waitLabel],['修补','退火中'])
})
