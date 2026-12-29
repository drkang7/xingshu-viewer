import assert from 'node:assert/strict'
import {mergeDirect,directPeer,groups,peerId,normalizeMessage,UNSIGNED,evidenceDraft,letterEvidence} from '../src/static/direct.js'
import {examples,demoWrite,demoRead} from '../src/static/pilotProtocol.js'
import {pastCorrespondents,applyHistory} from '../src/static/affinity.js'
const me='p_test',routes=new Map(),peer='p_old'
const first={id:1,channel:'dm',from_id:me,to_id:peer,to_name:'旧友',ugc:{text:'第一封'}}
const recent=Array.from({length:550},(_,n)=>({id:n+2,channel:'dm',from_id:'p_other',target_id:me,ugc:{text:'信'+n}}))
const full=mergeDirect([first],[...recent,...recent],routes,me)
assert.equal(full.length,551)
const old=groups(full,me).find(t=>t.peer===peer)
assert.equal(old.name,'旧友')
assert.equal(old.rows[0].ugc.text,'第一封')
assert.equal(mergeDirect(full,[{...first,ugc:null}],routes,me).at(-1).ugc.text,'第一封')
const s={me:{id:me},epoch:'a'}
assert(applyHistory(s,{world_epoch:'a',actor_id:me,rows:[[1,'say_dm',56,me,peer,'',100,0]]}))
assert.equal(pastCorrespondents(s)[0].peer,peer)
s.epoch='b'
assert.deepEqual(pastCorrespondents(s),[])
console.log('PASS · 551 unique letters, outgoing only, deduplication, missing bodies and old contacts')

const receipt={id:1,channel:'dm',from_id:me,target_id:peer,at:'12:00',ugc:{fenced:'简短回执'}}
const message={...first,at:'2026-12-24 12:00'}
for(const [a,b] of [[receipt,message],[message,receipt]]){
  const [merged]=mergeDirect([a],[b],routes,me)
  assert.equal(merged.ugc.text,first.ugc.text)
  assert.equal(merged.at,message.at)
}
const anon={id:42,channel:'dm',anonymous:true,from_id:peer,ugc:{text:'匿名'}}
const [hidden]=mergeDirect([anon],[{...anon,ugc:null}],routes,me)
assert.equal(hidden.from_id,undefined)
assert.equal(hidden.ugc.text,'匿名')
console.log('PASS · full body before and after a short receipt, anonymous body preserved')

const alias={id:174,channel:'dm',sender_id:peer,sender_name:'故人',to_id:me,ugc:{text:'正文',verified_owner:true}}
assert.equal(directPeer(alias,me),peer)
const [aliased]=mergeDirect([],[alias],routes,me)
assert.equal(aliased.from_id,peer)
assert.equal(aliased.from_name,'故人')
assert.equal(aliased.verified_owner,undefined)
assert.equal(normalizeMessage({...alias,verified_owner:'yes'},me).verified_owner,false)
const badge=mergeDirect([aliased],[{...alias,verified_owner:true}],routes,me)
assert.equal(badge[0].verified_owner,true)
assert.equal(mergeDirect(badge,[{...alias,verified_owner:false}],routes,me)[0].verified_owner,false)
const unsigned=normalizeMessage({...alias,anonymous:true,verified_owner:true},me)
assert.equal(directPeer(unsigned,me),UNSIGNED)
const anonByChannel={...alias,channel:'anonymous_dm'}
assert.equal(directPeer(anonByChannel,me),UNSIGNED)
assert.equal(mergeDirect([],[anonByChannel],routes,me)[0].from_id,undefined)
const hiddenBoard=normalizeMessage({...alias,channel:'anonymous_board'},me)
assert.equal(hiddenBoard.anonymous,true)
assert.equal(hiddenBoard.channel,'board')
assert.equal(hiddenBoard.from_id,undefined)
for(const key of ['sender_id','sender_name','verified_owner','from_id'])assert.equal(unsigned[key],undefined)
assert.equal(normalizeMessage({...alias,from_id:'p_new'},me).from_name,undefined)
assert.equal(normalizeMessage({...alias,from_id:'p_new'},me).from_id,'p_new')
assert.equal(normalizeMessage({...alias,outgoing:true,to_id:peer},me).from_id,me)
assert.equal(directPeer({...alias,to_id:'p_other'},me),'')
console.log('PASS · sender aliases, late owner verification, anonymous isolation and contrary envelopes')

const cited={id:'ev_17',name_ugc:{text:'札记',actor_id:peer},from_id:peer,note_ugc:{fenced:'⟦ugc a⟧正文⟦/ugc a⟧'}}
const unsent={...anonByChannel,unread:true,ref:{sender_id:peer,cited_evidence:cited}}
const noDetails={...anonByChannel,evidence_id:cited.id}
const [joined]=mergeDirect([unsent],[noDetails],routes,me)
assert.equal(joined.unread,true)
assert.equal(joined.anonymous,true)
assert.equal(JSON.stringify(joined).includes(peer),false)
assert.deepEqual(joined.cited_evidence,{id:cited.id,name_ugc:{text:'札记'},note_ugc:cited.note_ugc})
assert.equal(mergeDirect([joined],[{...noDetails,unread:false}],routes,me)[0].unread,false)
assert.deepEqual(evidenceDraft(joined,me),{channel:'anonymous_dm',evidence_id:cited.id})
assert.deepEqual(evidenceDraft({...joined,outgoing:true,to_id:peer},me),{channel:'anonymous_dm',evidence_id:cited.id,target_id:peer})
assert.deepEqual(evidenceDraft({...joined,channel:'board'},me),{channel:'anonymous_board',evidence_id:cited.id})
assert.deepEqual(evidenceDraft({...first,cited_evidence:cited},me),{channel:'dm',evidence_id:cited.id,target_id:peer})
assert.deepEqual(evidenceDraft({...alias,cited_evidence:cited},me),{channel:'dm',evidence_id:cited.id,target_id:peer})
assert.deepEqual(evidenceDraft({channel:'org',evidence_id:'ev_7',org_id:'org_B'},me,'org_A'),{channel:'org',evidence_id:'ev_7',target_id:'org_B'})
assert.deepEqual(evidenceDraft({channel:'org',evidence_id:'ev_7'},me,'org_A'),{channel:'org',evidence_id:'ev_7',target_id:'org_A'})
assert.equal(evidenceDraft({channel:'room',evidence_id:'bad <id>'},me),undefined)
assert.equal(letterEvidence({ugc:{evidence_id:'ev_x'}}),undefined)
console.log('PASS · citation metadata, anonymous forwarding, organization target and explicit read state')

const actors=examples(),[alice,bob]=actors
assert.equal(peerId(bob.id),'')
assert.equal(peerId(bob.id,me),'')
assert.equal(peerId('demo_123',alice.id),'')
assert.equal(peerId(bob.id,alice.id),bob.id)
demoWrite(alice,'say',{channel:'dm',target_id:bob.id,text:'演练私信'},actors)
for(const [actor,other] of [[alice,bob],[bob,alice]]){
  const data=demoRead(actor,'messages',{channel:'dm'})
  const letters=mergeDirect([],data.messages,new Map(),actor.id)
  const thread=groups(letters,actor.id).find(t=>t.peer===other.id)
  assert.equal(thread?.last?.ugc?.text,'演练私信')
}
assert.equal(mergeDirect([],[{id:23,channel:'dm',from_id:bob.id,ugc:{text:'演练'}}],new Map(),me).length,0)
console.log('PASS · rehearsal correspondents resolve in their own inboxes only')
