import assert from 'node:assert/strict'
import {mergeDirect,groups} from '../src/static/direct.js'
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
