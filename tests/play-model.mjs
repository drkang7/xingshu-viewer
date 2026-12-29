// Node 24. All data is created in memory. The imported protocol's only calls
// here are local examples and rehearsals, never the API or saved accounts.
import assert from 'node:assert/strict'
import test from 'node:test'
import {examples,demoRead,demoWrite,startPractice} from '../src/static/pilotProtocol.js'
import {beginShowcase,stepShowcase} from '../src/static/playPractice.js'
import {normalizeWorld,normalizeScene,roomId} from '../src/static/playEnvelope.js'
import {burstFacts,conduitPlan,ownBurstSources} from '../src/static/playConduit.js'
import {
  verbs,fields,canDraw,budget,land,estateReceipt,latestReceipt,fieldLines,custody,roundKey
} from '../src/static/playRules.js'
import {
  makeRole,updateRole,initial,record,change,choicesFor,optionRows,pathList,actionLabel,appendTargets,
  preflight,checkCurrent,verify,quote,teamCommand,orders,roleKey,remaining,harvest,readPlan,
  authenticity, identify, checkExit, repeatLabel, repeatCommand, harvestSummary, contractRows, lookupPages, catalogue, fromWorkshop
} from '../src/static/playModel.js'

const actor=()=>makeRole(examples()[0])
const compose=(r,path,v={})=>preflight(r,path,initial(r,path,v))
const demoField=(r,k,kind,path='look',v={},data=null)=>optionRows(r,[],{key:k,kind,path},v,{data})
test('every official game action and resolved picker has a native path',()=>{
  const r=actor(),modes=[],types=new Set()
  assert.deepEqual([...pathList].sort(),Object.keys(verbs).filter(k=>!k.startsWith('account/')).sort())
  for(const path of pathList){
    const [,key,options]=verbs[path]
    for(const mode of options.length?options:[null]){
      const v=initial(r,path,key?{[key]:mode}:{})
      assert.ok(actionLabel(path,v))
      modes.push(path+'/'+(mode||''))
      for(const f of fields(path,v)){
        const attr={...f,path}
        types.add(f.kind)
        assert.ok(Array.isArray(optionRows(r,[],attr,v)))
        const request=readPlan(f,v,r)
        if(request)assert.ok(['look','contracts'].includes(request[0]))
      }
    }
  }
  assert.equal(modes.length,82)
  assert.equal(types.size,44)
  assert.throws(()=>initial(r,'account/register'),/未知操作/)
  assert.throws(()=>initial(r,'move-to-secret'),/未知操作/)
  assert.throws(()=>initial(r,'fight',{mode:'bogus'}),/未知操作/)
})
test('real destinations, reachable rifts and character-specific contacts only',()=>{
  const r=actor()
  r.look.zone.ancient_realm={paths:{rift2:'石林横桥'}}
  r.snap.actors=[{id:'p_other',kind:'human',name:'远方',zone_id:'lingxi_town'}]
  const opts=demoField(r,'dest','dest','move')
  assert.ok(opts.some(o=>o.id==='rift2'))
  assert.ok(opts.some(o=>o.id==='pl_cloud'))
  assert.ok(opts.some(o=>o.id==='outside'))
  assert.ok(demoField(r,'target_id','contact').some(o=>o.id==='p_other'))
  const remote=choicesFor(r,r.snap.actors[0])
  assert.ok(remote.some(o=>o.path==='move'&&o.body.dest==='lingxi_town'))
  assert.ok(remote.some(o=>o.path==='say'))
  assert.equal(remote.some(o=>o.path==='fight'),false)
  assert.deepEqual(choicesFor(r,{kind:'resource'}),[])
  assert.match(compose(r,'move',{dest:'rift2'}).risk,/古秘境/)
})
test('a role, world, live mode or position switch invalidates prior confirmation',()=>{
  const r=actor(),cmd=compose(r,'move',{dest:'lingxi_town'})
  checkCurrent(r,cmd)
  assert.throws(()=>checkCurrent(makeRole(examples()[1]),cmd),/角色/)
  r.look.zone.inside='pl_cloud'
  assert.throws(()=>checkCurrent(r,cmd),/位置/)
  const copy=examples()[0]
  assert.notEqual(roleKey(copy),roleKey({...copy,observer:true}))
  assert.notEqual(roleKey(copy),roleKey({...copy,demo:false}))
  copy.snap.world_epoch='next'
  assert.throws(()=>updateRole(r,copy),/改变/)
})
test('typed recipient supplements preserve prior choices and room drafts are stable on reselection',()=>{
  assert.equal(appendTargets('p_1,p_2','p_2， p_3,p_1','contact'),'p_1,p_2,p_3')
  assert.throws(()=>appendTargets('p_1,p_2','p_3,p_4,p_5,p_6,p_7','contact'),/六位/)
  assert.equal(appendTargets('p_1','stop','guard'),'stop')
  assert.equal(appendTargets('stop','p_2','guard'),'p_2')
  assert.throws(()=>appendTargets('p_1','stop,p_2','guard'),/解除护卫/)
  const r=actor(),draft=initial(r,'say',{channel:'org',target_id:'org_1',text:'试言',evidence_id:'ev_2'})
  assert.deepEqual(change(r,'say',draft,'channel','org'),draft)
  const item={id:'it_test_pill',kind:'pill',name:'试丹'}
  r.look.bag.push(item)
  const menu=choicesFor(r,item),auto=menu.find(o=>o.name==='用物'),force=menu.find(o=>o.name==='服食')
  assert.equal(auto.body.mode,'auto')
  assert.equal(force.body.mode,'eat')
  assert.match(compose(r,'use',auto.body).risk,/尚未确认/)
})
test('all craft families serialize visible lots, settings, amounts and pages',()=>{
  const r=actor(),mats={it_spirit_herb:3,'@it_jade':12}
  for(const mode of ['brew','forge','refine','talisman','breed']){
    const cmd=compose(r,'make',{mode,fire_mode:'high',mats,tool_id:'it_cauldron',
      base:'it_sword',recast:true,shape:'2,3,1.5',separate:'water',catalyst:'it_spirit_herb'})
    assert.deepEqual({...cmd.body.mats},mats)
    assert.equal(cmd.body.fire_mode,'high')
    assert.equal(!!cmd.body.shape,mode==='forge')
    assert.equal(!!cmd.body.separate,mode==='refine')
    assert.equal(!!cmd.body.catalyst,mode!=='breed')
  }
  assert.equal(compose(r,'make',{mode:'copy',manual_id:'man_1',pages:'2-4'}).body.pages,'2-4')
  assert.throws(()=>compose(r,'make',{mode:'copy',manual_id:'man_1',route:'pl_road'}),/功法/)
  assert.throws(()=>compose(r,'make',{mode:'forge',mats,shape:'1,0,3'}),/正数/)
  assert.throws(()=>compose(r,'make',{mode:'brew',mats:{it_spirit_herb:999}}),/库存/)
  assert.deepEqual({...compose(r,'train',{action:'meditate',mats:{'@it_jade':25}}).body.mats},{'@it_jade':25})
  assert.throws(()=>compose(r,'train',{action:'meditate',mats:{it_spirit_herb:1}}),/引灵/)
  assert.throws(()=>compose(r,'train',{action:'study',mats:{'@stones':1}}),/流通灵石/)
  assert.match(compose(r,'train',{action:'forget',manual_id:'man_1'}).risk,/清零/)
  assert.match(compose(r,'use',{mode:'auto',item_id:'it_jade',qi:30}).risk,/折寿/)
  assert.throws(()=>compose(r,'use',{mode:'auto',item_id:'it_jade',qi:30,mats}),/同时/)
})
test('economy, multi-recipient messages, organization rights and consent carry over safely',()=>{
  const r=actor()
  assert.equal(compose(r,'say',{channel:'dm',target_id:'p_a,p_b,p_a',text:'一起看月亮'}).body.target_id,'p_a,p_b')
  assert.throws(()=>compose(r,'say',{channel:'anonymous_dm',target_id:'p_a,p_b',text:'好'}),/单人/)
  assert.throws(()=>compose(r,'say',{channel:'dm',target_id:'1,2,3,4,5,6,7',text:'好'}),/6/)
  const moving=change(r,'trade',{partner_id:'p_ning',action:'offer',my_stones:5,want_items:{it_foo:2}},'partner_id','p_su')
  assert.deepEqual(moving.want_items,{})
  const soul=change(r,'trade',moving,'soul',true)
  assert.equal(soul.my_stones,0)
  const contact=compose(r,'trade',{action:'offer',partner_id:'p_ning',my_items:{it_spirit_herb:2},want_stones:4})
  assert.deepEqual(contact.body.my_items,[{item_id:'it_spirit_herb',qty:2}])
  assert.throws(()=>compose(r,'trade',{action:'offer',partner_id:'p_ning',heal:true,my_qi:10}),/50/)
  const trade=compose(r,'trade',{action:'npc_buy',partner_id:'npc_yun',goods:'it_shelf',goodsType:'lot',qty:1})
  assert.equal(trade.body.item_id,'it_shelf')
  const d=demoRead(r,'look',{target:'npc_yun'})
  assert.equal(quote(r,trade.body,d).unit,50)
  assert.throws(()=>quote(r,{...trade.body,qty:2},d),/交易/)
  assert.equal(compose(r,'join',{action:'retract',target_id:'app_herb_demo_1'}).body.action,'leave')
  assert.deepEqual(compose(r,'join',{action:'unelect',org_id:'org_cloud'}).body,{action:'elect',org_id:'org_cloud'})
  assert.deepEqual(compose(r,'join',{action:'grant',org_id:'org_cloud',title:'执事',target_id:'p_su',perms:'can_build,can_array'}).body.perms,['can_build','can_array'])
  assert.deepEqual(compose(r,'join',{action:'grant',org_id:'org_cloud',title:'执事',target_id:'p_su',perms:''}).body.perms,[])
})
test('read-only verification checks capability, real quote, changed trade and lots',async()=>{
  const r=makeRole({...examples()[0],demo:false})
  const signal=new AbortController().signal
  const onlyRead=async(path,q)=>{
    if(path==='health')return {contract_lots:true}
    if(q.target==='ct_cut')return {contract:{id:'ct_cut',status:'open',template:'sell',terms:{qty:6,lot_qty:2,total_price:90,item_key:'jade'}}}
    if(q.target==='trd_d')return {trade:{id:q.target,status:'open',party_a:'p_ning',party_b:'p_wrong'}}
    return demoRead(r,path,q)
  }
  const opts={signal,read:onlyRead}
  const prep=await verify(r,compose(r,'trade',{action:'npc_buy',partner_id:'npc_yun',goods:'tea_leaf',qty:5}),opts)
  assert.equal(prep.expectedUnit,6)
  assert.equal(prep.proof.合计,'30 石')
  const deal=fill_qty=>compose(r,'contract',{action:'accept',contract_id:'ct_cut',fill_qty})
  const partial=await verify(r,deal(4),opts)
  assert.equal(partial.proof.我需支付,'60 灵石')
  await assert.rejects(()=>verify(r,deal(3),opts),/每手/)
  await assert.rejects(()=>verify(r,compose(r,'trade',{action:'accept',trade_id:'trd_d'}),opts),/已失效/)
  const gate=await verify(r,compose(r,'train',{action:'breakthrough'}),{signal,preview:async()=>({prep:{requires_essence:true},at_bottleneck:true})})
  assert.match(gate.block,/灵髓/)
})
test('land ledger distinguishes deed purchase, independent build and attached garden',async()=>{
  const r=actor(),plot=land(r).sites.find(o=>o.tier==='prime')
  const cmd=compose(r,'build',{kind:'plot',plot_id:plot.id})
  assert.equal(budget(r,cmd.body).total,plot.price)
  const cave=compose(r,'build',{kind:'cave',plot_id:plot.id,name:'新居'})
  assert.equal(budget(r,cave.body).total,plot.price+180)
  r.look.here.plots.free_prime[0].price+=3
  assert.throws(()=>checkCurrent(r,cmd),/地价/)
  r.look.zone.inside='pl_cloud'
  r.look.here.plots.extension={parent_id:'pl_cloud',owner:'actor:'+r.id,build_items:{wood:1},build_stones:10,daily_upkeep:1,build_sec:20}
  const herb=compose(r,'build',{kind:'garden',parent_id:'pl_cloud',crop:'spirit_herb',name:'药圃甲',root_id:'it_spirit_herb'})
  const q=budget(r,herb.body)
  assert.equal(q.total,130);assert.equal(q.seconds,110)
  assert.equal(q.landCost,0)
  assert.equal(herb.body.mats.it_spirit_herb,1)
  assert.throws(()=>compose(r,'build',{kind:'manage',name:'pl_cloud',allow_add:'p_ning',allow_clear:true}),/单独/)
})
test('round lock, charge slots, no synthetic victory, and exact final receipt',()=>{
  const raw=examples()[0],r=makeRole(raw)
  startPractice(raw);updateRole(r,raw,Date.now())
  const c=r.look.combat
  assert.ok(remaining(r)>58)
  const until=r.until
  updateRole(r,raw,Date.now()+9000)
  assert.equal(r.until,until)
  const hunt=()=>compose(r,'fight',{mode:'hunt',target_id:'sample_wolf',manual_id:'sample_breeze',focus:3})
  assert.throws(()=>compose(r,'fight',{mode:'hunt',target_id:'sample_wolf',focus:3}),/专注/)
  assert.throws(()=>compose(r,'fight',{mode:'guard',target_id:'sample_friend'}),/入场/)
  for(let i=1;i<=3;i++){
    const cmd=hunt()
    const response=demoWrite(raw,cmd.path,cmd.body)
    record(r,cmd.path,cmd.body,response)
    updateRole(r,raw)
    assert.throws(()=>checkCurrent(r,cmd),/轮次/)
    if(i<3)assert.equal(latestReceipt(r),undefined)
  }
  assert.equal(r.reports.length,3)
  assert.equal(latestReceipt(r).won,true)
  assert.equal(latestReceipt(r).target,'霜牙狼')
  assert.ok(latestReceipt(r).rewards.some(v=>v.label==='霜狼皮'))
  assert.ok(latestReceipt(r).rewards.some(v=>v.label==='灵石'&&v.value==='+12'))
  assert.ok(fieldLines({kind:'array_triggered',ref:{killed:false,ward:.5,charges_left:2}})[0].includes('余 2 次'))
})
test('real multi-actor order set has no accidental infinite or unsupported actions',()=>{
  const r=actor()
  assert.equal(Object.keys(orders).length,9)
  for(const op of ['meditate','stop','study','temper'])assert.equal(teamCommand(r,op,{}).body.action,op)
  assert.equal(teamCommand(r,'guard',{leader:'demo_2'}).body.target_id,'demo_2')
  assert.equal(teamCommand(r,'release',{}).body.target_id,'stop')
  assert.throws(()=>teamCommand(r,'defend',{}),/交锋/)
  assert.throws(()=>teamCommand(r,'move',{dest:r.look.zone.id}),/已抵达/)
  assert.throws(()=>teamCommand(r,'take',{pool:'pool_ore'}),/已采空/)
  assert.throws(()=>teamCommand(r,'loop',{}),/未知/)
})
test('harvest budget and field hazards only use supplied observations',()=>{
  const r=actor(),b={target_id:'pool_ore',qty:3}
  r.look.here.pools=[{id:b.target_id,type:'resource',stock:2,work_sec:28,stamina_per_unit:23,disturbs:'狼',one_trip:{return_cost:25,shelter:'central_plaza'}}]
  const q=harvest(r,b)
  assert.match(q.工时,/84/)
  assert.match(q.提醒,/余量不足/)
  assert.match(q.提醒,/返程/)
  assert.equal(q.单次税前,undefined)
  assert.equal(custody([{role:'repair',state:'定形',remaining:0}])[0].ready,true)
})

test('leaving a room cannot silently become abandoning a spirit vessel',()=>{
  const r=actor()
  r.look.zone.inside='pl_test'
  const room=compose(r,'move',{dest:'out'})
  const v=r.look.me.spirit_vessel={holder_type:'actor',holder_id:'p_first',item_id:'it_original',zone_id:r.look.zone.id}
  assert.throws(()=>checkCurrent(r,room),/位置/)
  const exit=compose(r,'move',{dest:'out'})
  assert.match(exit.risk,/自行离器/)
  assert.doesNotThrow(()=>checkExit(r,structuredClone(r.look)))
  for(const [k,value] of [['item_id','it_modified'],['holder_id','p_changed'],['holder_type','ground'],['zone_id','different']]){
    const changed=structuredClone(r.look)
    changed.me.spirit_vessel[k]=value
    assert.throws(()=>checkExit(r,changed),/持有者/)
  }
  v.holder_id='p_second'
  assert.throws(()=>checkCurrent(r,exit),/位置/)
  assert.throws(()=>teamCommand(r,'move',{dest:'out'}),/地域/)
  assert.equal(repeatLabel(r,exit),'')
})
test('unappraised objects, ephemeral IDs, and sparse map snapshots keep their semantics',()=>{
  const raw=examples()[0]
  raw.snap.zones.extra={name:'未知远方',safety:'wild'}
  raw.messages=[{channel:'dm',outgoing:true,target_id:'p_past',to_name:'曾见道友'}]
  const r=makeRole(raw)
  assert.ok(demoField(r,'dest','dest','move').some(o=>o.id==='extra'))
  assert.ok(demoField(r,'target_id','contact','say',{channel:'dm'}).some(o=>o.id==='p_past'))
  assert.equal(authenticity({authenticity:'unknown'}),'未鉴')
  assert.equal(authenticity({inspected:true}),'真伪未显')
  assert.equal(authenticity({authenticity:false}),'赝品')
  assert.equal(authenticity({}, {authenticity:true}),'真品')
  const item=r.look.bag[0]
  assert.ok(choicesFor(r,item).some(o=>o.name==='鉴识'&&o.path==='look'))
  assert.ok(!choicesFor(r,{...item,authenticity:'genuine'}).some(o=>o.name==='鉴识'))
  for(const key of ['contract_id','trade_id','item_id','actor_id','org_id','place_id','pool_id'])
    assert.equal(identify({[key]:'correct'}).id,'correct')
  assert.equal(identify({id:'chosen',target_id:'other'}).id,'chosen')
})
test('repeat shortcuts re-prepare current inventory and round without reusing one-time actions',()=>{
  const raw=examples()[0],r=makeRole(raw)
  const craft=compose(r,'make',{mode:'brew',mats:{it_spirit_herb:2}})
  assert.equal(repeatLabel(r,craft),'沿方再制')
  assert.deepEqual(repeatCommand(r,craft).body.mats,craft.body.mats)
  r.look.bag[0].qty=1
  assert.throws(()=>repeatCommand(r,craft),/库存/)
  for(const path of ['give','trade','contract','join','say','build','use','move']){
    assert.equal(repeatLabel(r,{...craft,path}),'')
  }
  startPractice(raw);updateRole(r,raw)
  const order=compose(r,'fight',{mode:'hunt',target_id:'sample_wolf',manual_id:'sample_breeze',focus:2})
  assert.equal(repeatLabel(r,order),'')
  demoWrite(raw,'fight',order.body,[raw]);updateRole(r,raw)
  const again=repeatCommand(r,order)
  assert.notEqual(again.roundKey,order.roundKey)
  assert.equal(again.body.focus,2)
  assert.equal(again.body.target_id,'sample_wolf')
  raw.look.combat.id='different';updateRole(r,raw)
  assert.equal(repeatLabel(r,order),'')
})
test('multi-leg route danger is visible, not-ready and empty routes remain previews',async()=>{
  const r=actor()
  const cmd=compose(r,'move',{dest:'lingxi_town'})
  const review=async response=>verify(r,cmd,{read:async()=>({}),preview:async()=>response,signal:new AbortController().signal})
  assert.ok((await review({ready:false,note:'体力不够'})).block)
  assert.ok((await review({ready:true,route:[]})).block)
  assert.match((await review({ready:true,route:[{id:'pass',safety:'wild'},{id:'lingxi_town',safety:'safe'}]})).risk,/荒野/)
  const trade=compose(r,'trade',{action:'npc_buy',partner_id:'npc_yun',goods:'tea_leaf',qty:''})
  assert.equal(trade.body.qty,1)
  assert.equal(quote(r,trade.body,demoRead(r,'look',{target:'npc_yun'})).合计,'6 石')
})

test('contract desk separates issuer, auction bidder and recipient and sorts imminent deadlines',()=>{
  const r=actor()
  const now=Date.parse('2026-01-01T00:00:00Z')
  const common={creator_id:'demo_3',zone_id:'central_plaza',terms:{qty:1},template:'auction'}
  const entries=[
    {...common,id:'ct_unknown'},
    {...common,id:'ct_expired',expires_at:now-1000},
    {...common,id:'ct_own',creator_id:r.id,expires_at:(now+3500000)/1000},
    {...common,id:'ct_remote',zone_id:'lingxi_town',expires_at:now+3300000},
    {...common,id:'ct_new',expires_at:'2026-01-01T00:10:00Z'},
  ]
  const all=contractRows(r,entries,{},now)
  assert.deepEqual(all.map(o=>o.id),['ct_expired','ct_new','ct_remote','ct_own','ct_unknown'])
  assert.deepEqual(contractRows(r,entries,{zone:'central_plaza',template:'soon'},now).map(o=>o.id),['ct_new','ct_own'])
  assert.deepEqual(contractRows(r,entries,{mine:true},now).map(o=>o.id),['ct_own'])
  const choices=id=>choicesFor(r,all.find(o=>o.id===id)).filter(o=>o.path==='contract').map(o=>o.body.action)
  assert.deepEqual(choices('ct_own'),['claim','settle','cancel'])
  assert.deepEqual(choices('ct_new'),['bid','claim'])
  const target={trade_id:'trd_offer',id:'trd_offer',from_id:'demo_2',to_id:r.id,heal:true}
  assert.equal(choicesFor(r,target).find(o=>o.path==='trade').body.action,'accept')
})
test('the desk keeps the two harvest stacks and taxes distinct without inventing quantities',()=>{
  const r=actor()
  const data={item:{name:'灵草'},plain_item:{key:'spirit_herb',name:'普通灵草',gained_qty:3},qty:4,
    stored_qi:6,stamina_cost:2,stamina_returned:1,leyline_tithe:3,leyline_org_name:'青山',stock_left:0}
  let x=harvestSummary(r,data)
  assert.equal(x.采得,'灵草')
  assert.equal(x.另得,'普通灵草 × 3')
  assert.equal(x.采集总量,'4 份')
  assert.equal(x.控脉税,'3 石 · 青山')
  assert.equal(x.采后余量,'0 份')
  x=harvestSummary(r,{...data,item:{name:'灵草',gained_qty:1}})
  assert.equal(x.采得,'灵草 × 1')
  assert.equal(harvestSummary(r,{...data,interrupted:true}).采集总量,undefined)
  assert.equal(harvestSummary(r,{...data,pending:true}),null)
})
test('target page count cannot be confused with the length of a skill manual',()=>{
  assert.deepEqual(lookupPages({pages:9},'man_demo',1),{count:1,more:false})
  assert.deepEqual(lookupPages({pages:9},'',1),{count:9,more:true})
  assert.deepEqual(lookupPages({vault_items_pages:7},'pl_test',7),{count:7,more:false})
  assert.equal(lookupPages({more:{bag:7}},'',2).more,true)
})

test('all action variants remain searchable and all mode transitions still resolve',()=>{
  const r=actor()
  for(const path of pathList){
    const [,key,options]=verbs[path]
    for(const from of options)for(const to of options){
      const next=change(r,path,initial(r,path,{[key]:from}),key,to)
      assert.equal(next[key],to)
      assert.ok(Array.isArray(fields(path,next)))
    }
  }
  const all=catalogue(r)
  assert.equal(all.length,91)
  assert.equal(catalogue(makeRole({id:'',observer:true})).length,91)
  assert.ok(all.some(o=>o.search.includes('疗伤')&&o.body.heal&&o.body.my_qi===50))
  assert.ok(all.some(o=>o.search.includes('买地')&&o.body.kind==='plot'))
  assert.ok(all.some(o=>o.search.includes('功法')&&o.body.action==='impart'))
})
test('local crop catalogue and player-selected sale lot survive shop selection',()=>{
  const r=actor()
  r.look.here.plots={crops:{wild_mint:'野薄荷'}}
  const seeds=demoField(r,'crop','key','build',{kind:'garden'})
  assert.equal(seeds.length,1)
  assert.equal(seeds[0].name,'野薄荷')
  const item_id=r.look.bag[0].id
  const next=change(r,'trade',initial(r,'trade',{action:'npc_sell',item_id}),'partner_id','npc_yun')
  assert.equal(next.item_id,item_id)
})

test('showcase rounds only mutate the local drill, never real stats, items, effects, contacts or any other role',()=>{
  const live={...examples()[0],demo:false},before=structuredClone(live)
  assert.throws(()=>beginShowcase(live,'duel'))
  assert.equal(stepShowcase(live,'fight',{mode:'spar'}),undefined)
  assert.deepEqual(live,before)
  for(const key of ['duel','phoenix','tiger']){
    const r=examples()[0],copy=structuredClone(r.look)
    assert.throws(()=>beginShowcase(r,'constructor'))
    beginShowcase(r,key)
    const c=r.look.combat
    assert.throws(()=>beginShowcase(r,'duel'))
    assert.throws(()=>stepShowcase(r,'fight',{mode:c.source,target_id:'foreign'}))
    assert.equal(stepShowcase(r,'look'),undefined)
    assert.equal(stepShowcase(r,'move',{dest:'out',preview:true}),undefined)
    assert.equal(c.round,1)
    const target=c.members[1]
    for(let i=0;i<3;i++){
      const manual=c.manuals[i],a=makeRole(r)
      const cmd=compose(a,'fight',{mode:c.source,target_id:target.id,manual_id:manual.id,focus:i})
      assert.equal(cmd.body.manual_id,manual.id)
      const res=stepShowcase(r,cmd.path,cmd.body),round=res.last_round
      assert.equal(round.finished,i===2)
      assert.equal(round.round,i+1)
      assert.equal(round.combat_id,c.id)
      assert.equal(round.showcase,key)
      assert.equal(round.actions.find(a=>a.id===r.id).element,manual.element)
      assert.equal(round.drill,true)
      if(!i){
        if(key==='duel'){
          assert.equal(round.range,'near')
          assert.deepEqual(round.actions.map(a=>a.weapon.key),['fire_sword','ice_sword'])
          assert.equal(round.actions[0].hits[0].blocked,true)
          assert.equal(round.actions[1].hits[0].impact,.23)
        }else if(key==='phoenix'){
          assert.equal(round.range,'far')
          assert.equal(round.actions[0].element,'fire')
        }else{
          assert.equal(round.actions[0].mode,'pounce')
          assert.equal(round.actions[0].hits[0].intercepted.p_ning,.18)
        }
      }
    }
    assert.equal(r.look.combat,undefined)
    assert.equal(r.battleUntil,undefined)
    assert.equal(r.look.practiceHistory.length,3)
    assert.ok(r.look.practiceHistory.at(-1).members[1].ward>0)
    assert.equal(r.look.last_round.members[1].ward,0)
    for(const field of Object.keys(copy).filter(x=>!['combat','practiceHistory','last_round'].includes(x)))assert.deepEqual(r.look[field],copy[field])
  }
})

test('all eight elements, timeout, protection, defense, use and retreat work separately',()=>{
  const r=examples()[0]
  for(const element of ['fire','water','metal','wood','earth','wind','thunder','ice']){
    beginShowcase(r,'phoenix')
    const res=stepShowcase(r,'fight',{mode:'spar',target_id:'p_ning',manual_id:'show_'+element})
    assert.equal(res.last_round.actions[0].element,element)
    assert.equal(stepShowcase(r,'move',{dest:'out'}).last_round.finished,true)
  }
  beginShowcase(r,'tiger')
  const guard=stepShowcase(r,'fight',{mode:'guard',target_id:'p_ning'})
  assert.equal(guard.last_round.actions[0].hits[0].intercepted[r.id],.12)
  const timed=stepShowcase(r,'fight',{mode:'timeout'})
  assert.equal(timed.last_round.actions[1].timeout,true)
  const defense=stepShowcase(r,'fight',{mode:'defend'})
  assert.equal(defense.last_round.actions[0].hits[0].impact,0)
  assert.equal('won' in defense,false)
  beginShowcase(r,'duel')
  const bag=structuredClone(r.look.bag)
  assert.equal(stepShowcase(r,'use',{item_id:'my_pill'}).last_round.actions[0].item_id,'my_pill')
  assert.deepEqual(r.look.bag,bag)
})

test('direct actions preserve the selected actor, estate, creature, pool, steward or contract',()=>{
  const r=actor(),h=r.look.here
  const beast={id:'foe_test',type:'beast',name:'演练兽'},pool={id:'sample_pool',type:'resource',stock:0}
  h.pools.push(beast,pool)
  assert.deepEqual(choicesFor(r,beast).filter(o=>o.path==='fight').map(o=>o.body.mode),['hunt','tame','siphon','seize'])
  assert.ok(choicesFor(r,pool).some(o=>o.name==='搜寻'))
  const raw=examples()[0]
  raw.look.zone.inside={id:'pl_cloud',name:'旧门牌'}
  const desk=makeRole(raw)
  assert.equal(desk.look.zone.inside,'pl_cloud')
  assert.equal(raw.look.zone.inside.name,'旧门牌')
  assert.ok(choicesFor(desk,{id:'pl_cloud'}).some(o=>o.body.dest==='out'))
  assert.doesNotThrow(()=>checkExit(desk,{...raw.look,zone:{...raw.look.zone,inside:{id:'pl_cloud',name:'新门牌'}}}))
  assert.throws(()=>checkExit(desk,{...raw.look,zone:{...raw.look.zone,inside:'pl_other'}}))
  const stele=h.places.find(o=>o.kind==='stele')
  for(const [o,mode] of [[stele,'guard'],[pool,'spar'],[beast,'seize'],[{id:'p_ning'},'spar']]){
    const action=choicesFor(r,o).find(a=>a.path==='fight'&&a.body.mode===mode)
    assert.equal(compose(r,action.path,action.body).body.target_id,o.id)
  }
  const contact=choicesFor(r,{id:'npc_yun',kind:'shop',steward_id:'p_ning'}).find(a=>a.path==='say')
  assert.deepEqual(contact.body,{channel:'dm',target_id:'p_ning'})
  const incoming=choicesFor(r,{id:'opaque_proposal',from:'p_ning',to:r.id,heal:true})
  assert.equal(incoming.find(a=>a.path==='trade')?.body.action,'accept')
  assert.ok(!choicesFor(r,{id:'trd_guest',from:'p_a',to:'p_b'}).some(a=>a.path==='trade'))
  const heal=change(r,'trade',initial(r,'trade',{action:'offer'}),'heal',true)
  assert.equal(heal.my_qi,50)
  assert.equal(change(r,'trade',heal,'inscribe',true).my_qi,0)
  const card=choicesFor(r,{id:'ct_example',template:'auction',creator_id:'p_ning'})
  assert.ok(card.some(a=>a.body.action==='bid'&&a.body.contract_id==='ct_example'))
  assert.ok(!card.some(a=>a.body.action==='cancel'))
})

test('going from a workshop through materials planning preserves mode and chosen equipment',()=>{
  const r=actor()
  for(const mode of verbs.make[2]){
    const seed={mode,mats:{it_jade:1},custom_name:'试制',...(mode==='copy'?{pages:'1-2',manual_id:'man_1'}:
      {fire_mode:'high',tool_id:'it_cauldron',catalyst:'it_jade'})}
    const next=fromWorkshop(r,seed,{mats:{it_spirit_herb:2},target:'herb'})
    assert.equal(next.mode,mode)
    assert.equal(next.custom_name,'试制')
    assert.deepEqual(next.mats,{it_spirit_herb:2})
    if(mode==='copy'){
      assert.equal(next.manual_id,'man_1')
      assert.equal(next.pages,'1-2')
      assert.equal(next.target_key,undefined)
    }else{
      assert.equal(next.fire_mode,'high')
      assert.equal(next.tool_id,'it_cauldron')
      assert.ok(!next.catalyst)
      assert.equal(next.target_key,'herb')
    }
    assert.deepEqual(seed.mats,{it_jade:1})
  }
})

test('serialize every game action mode and every contract kind against in-memory fixtures',()=>{
  const r=actor()
  r.look.me.stones=10_000
  r.snap.orgs.push({id:'org_demo',name:'演练山门',pending:'ticket_demo'})
  let total=0
  const cases=[]
  for(const path of pathList){
    const [,key,modes]=verbs[path]
    for(const mode of modes.length?modes:['']){
      const v=key?{[key]:mode}:{}
      if(path==='move')v.dest='spirit_market'
      if(path==='look')v.target='p_ning'
      if(path==='take')v.target_id='sample_pool'
      if(path==='give')Object.assign(v,{target_id:'p_ning',item_id:'it_spirit_herb',qty:1})
      if(path==='use')Object.assign(v,{item_id:'it_sword',host_id:'self'})
      if(path==='train')Object.assign(v,{manual_id:'man_1',name:'演练剑法',target_id:'p_ning'})
      if(path==='make')Object.assign(v,mode==='copy'?{manual_id:'man_1'}:{mats:{it_spirit_herb:1}})
      if(path==='fight')Object.assign(v,{target_id:'p_ning',into_item_id:'it_sword'})
      if(path==='trade')Object.assign(v,{partner_id:mode.startsWith('npc_')?'npc_yun':'p_ning',
        goods:'spirit_herb',goodsType:'key',trade_id:'trd_demo',item_id:'it_spirit_herb',my_stones:2})
      if(path==='contract')Object.assign(v,{contract_id:'ct_demo',stones:2,item_id:'it_spirit_herb'})
      if(path==='build')Object.assign(v,{plot_id:'central_plaza_std_1',name:mode==='manage'?'pl_cloud':'演练阁',target_zone:'spirit_market',
        ...(mode==='hall'?{org_id:'org_cloud'}:{})})
      if(path==='join')Object.assign(v,{org_id:['dismiss','steward'].includes(mode)?'npc_yun':'org_cloud',title:'演练掌柜',target_id:mode==='retract'?'ticket_demo':'p_ning'})
      if(path==='say')Object.assign(v,{target_id:mode==='org'?'org_cloud':'p_ning',text:'离线断言'})
      cases.push({path,mode,v})
      total++
    }
  }
  assert.equal(total,82)
  const templates=fields('contract',{action:'offer'}).find(f=>f.key==='template').choices
  assert.equal(templates.length,6)
  for(const template of templates){
    cases.push({path:'contract',mode:'offer',v:{action:'offer',template,item_key:'spirit_herb',item_id:'it_spirit_herb',stones:3}})
  }
  for(const {path,mode,v} of cases){
    let cmd
    try{cmd=compose(r,path,v)}catch(e){throw Error(path+' / '+(mode||'default')+' '+e.message)}
    assert.equal(cmd.path,path)
    assert.ok(cmd.title)
    const k=verbs[path][1]
    if(k)assert.equal(cmd.body[k],mode==='retract'?'leave':mode==='unelect'?'elect':mode)
    if(v.template)assert.equal(cmd.body.template,v.template)
    assert.doesNotThrow(()=>checkCurrent(r,cmd))
  }
})

test('mapped rosters, nested organizations and rooms survive a change of encoding without polluting later pages',()=>{
  const mapped={world_epoch:'demo',zones:{one:{name:'云堂'}},actors:{
    p_one:{name:'甲',orgs:{org_left:{title:'门人'}}},p_two:'乙'},
    orgs:[{org_id:'org_left',name:'鹤剑门',treasury:3}],
    pools:{pool_one:{stock:3}},places:{pl_hall:{kind:'hall'}},manuals:{man_1:'明心诀'}}
  const x=normalizeWorld(mapped)
  assert.equal(x.actors[0].orgs[0].id,'org_left')
  assert.equal(x.actors[1].name,'乙')
  assert.equal(x.orgs[0].id,'org_left')
  assert.equal(x.orgs[0].treasury,3)
  assert.equal(x.zones.one.name,'云堂')
  assert.equal(x.places[0].id,'pl_hall')
  assert.equal(x.pools[0].stock,3)
  assert.equal(x.manuals[0].id,'man_1')
  assert.deepEqual(normalizeWorld(x),x)
  assert.equal(mapped.actors.p_one.orgs.org_left.id,undefined)
  const raw={me:{id:'p_one',orgs:{org_left:{title:'门人'}}},here:{
    places:{pl_hall:{name:'云堂',owner:'p_one'}},people:{p_two:{name:'乙'}}},
    zone:{id:'one',inside:{place_id:'pl_hall',kind:'hall',gate_broken:true}}}
  const v=normalizeScene(raw)
  assert.equal(v.me.orgs[0].title,'门人')
  assert.equal(v.here.people[0].name,'乙')
  assert.equal(v.zone.inside,'pl_hall')
  assert.equal(v.zone.inside_detail.gate_broken,true)
  assert.equal(v.here.places.length,1)
  assert.equal(v.here.places[0].kind,'hall')
  assert.equal(v.here.places[0].owner,'p_one')
  assert.equal(roomId(v),roomId(raw))
  const sparse={me:v.me,here:{},zone:{id:'one',inside:'pl_hall'}}
  assert.equal(normalizeScene(sparse,v).zone.inside_detail.kind,'hall')
  assert(!normalizeScene({...sparse,me:{id:'p_two'}},v).zone.inside_detail)
  assert(!normalizeScene({...sparse,zone:{id:'one',inside:'pl_other'}},v).zone.inside_detail)
  assert(!normalizeScene({...sparse,more:{places:1}},v).here.places)
  assert(!normalizeScene(sparse,v,2).here.places)
  assert.equal(raw.zone.inside.kind,'hall')
})

test('grouped world places survive normalization and remote gates omit same-zone addresses',()=>{
  const raw=structuredClone(examples()[0]),here=raw.look.zone.id
  const remote=Object.keys(raw.snap.zones).find(id=>id!==here)
  raw.snap.places={
    [here]:[{id:'pl_same',name:'同区'}],
    [remote]:[{place_id:'pl_there',kind:'portal',name:'彼岸'},{id:'pl_here',zone_id:here,name:'此岸'}],
    pl_trade:{zone_id:remote,name:'商会'}
  }
  const world=normalizeWorld(raw.snap),r=makeRole(raw)
  assert.equal(world.places.length,4)
  assert.equal(world.places.find(x=>x.id==='pl_there').zone_id,remote)
  assert.equal(world.places.find(x=>x.id==='pl_here').zone_id,here)
  assert.deepEqual(normalizeWorld(world),world)
  assert(!raw.snap.places[remote][0].zone_id)
  const links=optionRows(r,[],{kind:'link'},{name:'pl_gate'}).map(x=>x.id)
  assert(links.includes('pl_there')&&links.includes('pl_trade'))
  assert(!links.includes('pl_same')&&!links.includes('pl_here'))
})

test('mapped bag preserves variants, arrays, and nondefault parent seeds for existing gardens',()=>{
  const r=actor(),raw={bag:{it_green:{item_key:'sprout',qty:2},it_blue:{item_key:'sprout',qty:1},it_herb:{key:'spirit_herb',qty:1}},
    here:{arrays:{it_array:{name:'阵眼'}},ground:[{item_id:'it_ground',name:'拾遗'}]}}
  const l=normalizeScene(raw)
  assert.deepEqual(l.bag.map(it=>it.id),['it_green','it_blue','it_herb'])
  assert.equal(l.here.arrays[0].id,'it_array')
  assert.equal(l.here.ground[0].id,'it_ground')
  r.look.bag=l.bag
  const roots=v=>optionRows(r,[],{key:'root_id',kind:'bag'},v).map(it=>it.id)
  assert.deepEqual(roots({kind:'manage'}),['it_green','it_blue','it_herb'])
  assert.deepEqual(roots({kind:'manage',crop:'sprout'}),['it_green','it_blue'])
  assert.deepEqual(roots({kind:'garden'}),['it_herb'])
})

test('burst preparation never equates slots, elemental dominance or a shape value with a settlement multiplier',()=>{
  const r=actor()
  r.look.bag.push({id:'it_s',kind:'weapon',name:'纸剑',shape:{focus:0.24},eq:true})
  r.look.me.weapon_id='it_s'
  const plan=conduitPlan(r,'@stones:2')
  assert.equal(plan.selected,true)
  assert(plan.rows.some(([k,v])=>k==='兵器导流'&&v==='0.24'))
  assert(!plan.rows.some(([k])=>k.includes('倍率')))
  assert.deepEqual(burstFacts({focus:4,shape:{focus:0.24},overflow:8,ugc:{text:'聚束'}}),{rows:[],notes:[]})
  assert.deepEqual(burstFacts({main_weapon_focus:0.7,focus_effort_multiplier:2,focus_ratio:0.4}).rows,[])
  const d=burstFacts({dominance:1.4,focus:5})
  assert.deepEqual(d.rows.map(o=>o.caption),['五行相克系数'])
  const result={id:r.id,receipt:{note:'借用主武导流器，余灵溢散。',focus_multiplier:1.375,borrowed_weapon_name:'纸剑',qi_overflow:0}}
  const sources=ownBurstSources({round_report:{actions:[{id:'p_other',qi_overflow:222},result]}},r.id)
  const facts=sources.map(burstFacts)
  assert.deepEqual(facts.flatMap(f=>f.notes),['借用主武导流器，余灵溢散。'])
  assert.deepEqual(facts.flatMap(f=>f.rows.map(x=>x.value)),['×1.375','纸剑','0'])
  assert.deepEqual(burstFacts({note:'聚束倍率已列在回执中'}).rows,[])
})
