// node tests/affinity.mjs · deterministic, offline, synthetic IDs only
import assert from 'node:assert/strict'
import {affinities,observeOrg,resetEvidence} from '../src/static/affinity.js'
import {contacts} from '../src/static/roster.js'
const me='p_me',p='p_peer',q='p_other',r='p_third',org='org_test'
const minute=60000,day=1440*minute,now=Date.parse('2026-01-06T12:00:00+08:00')
const state=(dm=[],events=[])=>({
  me:{id:me,orgs:[{id:org}]},zone:'test',epoch:'first',events,detail:new Map(),names:new Map(),
  messages:new Map([['dm',dm]]),d:{here:{people:[]}},fx:{},self:{}
})
const dm=(id,from,at=now-(100-id)*minute,text=String(id))=>({id,from_id:from,to_id:from===me?p:me,channel:'dm',at,ugc:{text}})
const event=(id,kind,from=me,to=p,at=now)=>({id,kind,actor_id:from,target_id:to,at})
const get=s=>affinities(s,now).get(p)
const score=s=>get(s)?.score
const chat=(speakers,channel='org')=>speakers.map((from,i)=>({...dm(i+1,from),channel}))
const mixed=state()
mixed.messages.set('org#'+org,chat([me,p,q,me]))
mixed.d.here.people.push({id:r,name:'同名'})
assert.ok(score(mixed)>50&&affinities(mixed,now).get(q).score>50)
assert.equal(affinities(mixed,now).has(r),false)
assert.equal(get(mixed).parts[0].label.includes('多人 1 场'),true)
const passive=state()
passive.messages.set('room',chat([p,q,p],'room'))
passive.messages.set('board',chat([me,p,me],'board'))
assert.equal(affinities(passive,now).size,0)
const basic=state()
observeOrg(basic,org,chat([me,p,me]),now)
assert.ok(score(basic)>score(mixed))
const split=state()
split.messages.set('room',chat([me,p],'room'))
split.messages.set('org#'+org,[chat([me,p,me])[2]])
assert.equal(score(split),undefined)
const gap=state()
const separated=chat([me,p,me])
separated[0].at-=20*minute
observeOrg(gap,org,separated,now)
assert.equal(score(gap),undefined)
const nearby=state()
nearby.d.here.people.push({id:p})
nearby.detail.set(org,{members:[{actor_id:p}]})
const malicious=new Map([[p,{name:'同名',text:'假消息',score:100}]])
assert.equal(contacts(nearby,malicious)[0].affinity,undefined)
const one=state([dm(1,p)])
const spam=state(Array.from({length:100},(_,i)=>dm(i+1,p)))
assert.equal(score(one),50)
assert.equal(score(spam),score(one))
const wave=Array.from({length:24},(_,i)=>dm(i+1,i%2?me:p,now-(24-i)*30000))
const both=state(wave)
assert.ok(score(both)>score(one))
const repeated=state(wave.map(x=>({...x,ugc:{text:'好。'}})))
assert.ok(score(repeated)<score(both))
const steady=state(wave.map((x,i)=>({...x,at:x.at-Math.floor((23-i)/8)*day})))
assert.ok(score(steady)>score(both))
assert.ok(affinities(both,now+6*day).get(p).score<score(both))
assert.equal(affinities(both,now+15*day).has(p),false)
const bad=state([{...dm(1,p),anonymous:true},{...dm(2,me),to_id:''},{...dm(3,p),to_id:q}],
  [event(13,'face_give',p,q),event(14,'contract_opened'),{...event(15,'face_give'),anonymous:true},event(16,'trade_accepted')])
assert.equal(affinities(bad,now).size,0)
const dupe=state([dm(1,p),dm(2,me)],[
  {...event(100,'say_dm',p,me),ref:{message_id:1}},
  {...event(101,'say_dm'),ref:{message_id:2}}
])
assert.deepEqual(get(dupe),get(state([dm(1,p),dm(2,me)])))
assert.equal(get(dupe).parts.length,1)
const sale={...event(31,'trade_settled'),ref:{trade_id:'tr_test'}}
assert.deepEqual(get(state([],[sale,{...sale,id:32}])),get(state([],[sale])))
const gift=event(10,'face_give')
assert.ok(score(state([],[gift,event(11,'face_give',p,me)]))>score(state([],[gift])))
assert.equal(score(state([],[gift,{...gift,id:12}])),score(state([],[gift])))
const support=state()
support.me.guarding=p
const guard=score(support)
support.fx.resonance=['小周天']
assert.equal(score(support),guard)
support.d.here.people.push({id:p})
assert.ok(score(support)>guard)
support.self.active_feuds=[{other_id:p,reason:'pk_killed'}]
assert.ok(score(support)<guard)
support.self.active_feuds.push({other_id:p,reason:'trap_triggered'})
assert.equal(score(support),35)
const clock=state([],[{...gift,at:'23:59:15'}])
const midnight=Date.parse('2026-01-06T00:00:30+08:00')
assert.ok(affinities(clock,midnight).get(p).score>50)
assert.equal(score({...both,guest:true}),undefined)
both.messages.clear()
assert.ok(score(both)>50)
both.epoch='second'
assert.equal(score(both),undefined)
resetEvidence(steady)
steady.messages.clear()
assert.equal(score(steady),undefined)
console.log('PASS · 双向、群聊闭环、旁观排除、防刷、时间衰减、赠礼、成交、守护、血仇、去重、手记隔离和换世界')

import {applyHistory} from '../src/static/affinity.js'
const past=state()
const slice={world_epoch:past.epoch,actor_id:me,rows:wave.map((m,i)=>[
  i+1,'say_dm',String(m.id),m.from_id,m.to_id,'',m.at-150*day,0
])}
assert.equal(applyHistory(past,{...slice,actor_id:q}),false)
assert.equal(applyHistory(past,{...slice,world_epoch:'elsewhere'}),false)
assert.equal(score(past),undefined)
assert.equal(applyHistory(past,slice),true)
const oldScore=score(past)
assert.ok(oldScore>50)
assert.equal(get(past).letters,wave.length)
applyHistory(past,slice)
past.messages.set('dm',wave)
assert.equal(score(past),oldScore)
assert.equal(get(past).letters,wave.length)
const reloaded=state()
applyHistory(reloaded,slice)
assert.deepEqual(get(past),get(reloaded))
console.log('PASS · 历史消息跨刷新保留，旧互动保底，重复来源和跨世界回放隔离')
