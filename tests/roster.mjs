// node tests/roster.mjs · offline only
import assert from 'node:assert/strict'
import {mergeDirect} from '../src/static/direct.js'
import {contacts,subset,packNotes,unpackNotes} from '../src/static/roster.js'
const me='p_self',peer='p_hello',world='testing'
const orgs=[{id:'org_npc_demo',name:'老字号'},{id:'org_club',name:'试炼门'}]
const echo={channel:'dm',id:12,from_id:me,to_id:peer}
const rows=mergeDirect([echo],[
  echo,{id:11,channel:'dm',from_id:peer,from_name:'同名'},
  {id:10,channel:'dm',from_id:'p_unknown',anonymous:true},
  {id:9,channel:'dm',from_id:me},
  {id:8,channel:'dm',from_id:'p_foreign',to_id:'p_other'}
],new Map(),me)
const s={me:{id:me,orgs},names:new Map(),
  messages:new Map([['dm',rows],['org#org_club',[{from_id:'p_hidden',anonymous:true}]]]),
  d:{here:{people:[{id:me},{id:'npc_store',kind:'shop'},{id:'p_another',name:'同名',realm:'筑基'},{id:peer,name:'同名'}]}},
  detail:new Map(orgs.map(o=>[o.id,{members:[{actor_id:me},{actor_id:peer,title:'长老'},{actor_id:peer,title:'长老'},{actor_id:'p_remote',name:'远客'}]}]))}
const note={name:'同名',text:'<img onerror="1">试炼'}
const notes=new Map([[peer,note]])
const book=contacts(s,notes)
assert.deepEqual(book.map(r=>r.id).sort(),['p_another','p_hello','p_remote'])
assert.equal(book[0].count,2)
assert.equal(book[0].out,1)
assert.equal(book[0].links[0].name,'试炼门')
assert.equal(book[0].shared.size,2)
assert.equal(subset(book,'here','同名').length,2)
assert.equal(subset(book,'all','同名 筑基')[0].id,'p_another')
assert.equal(subset(book,'dm','试炼门 长老')[0].id,peer)
assert.equal(subset(book,'notes','试炼')[0].note.text,note.text)
assert.equal(book[0].affinity,undefined)
assert.equal(contacts({...s,guest:true},notes).length,0)
assert.equal(contacts({...s,d:{here:{people:[]}}},notes)[0].here,false)
const file=packNotes(me,world,notes)
assert.deepEqual(unpackNotes(file,me,world),notes)
assert.throws(()=>unpackNotes(file,'p_different',world))
assert.throws(()=>unpackNotes(file,me,'newWorld'))
const old=JSON.parse(file)
old.format='xingshu-notes-1';old.rows[0].score=100
old.rows.push({id:'p_another',name:'同名',score:98,text:''})
assert.deepEqual(unpackNotes(JSON.stringify(old),me,world),notes)
assert.equal(file.includes('score'),false)
for(const values of [{id:'__proto__'},{id:me},{text:'A'.repeat(501)}]){
  const doc=JSON.parse(file)
  Object.assign(doc.rows[0],values)
  assert.throws(()=>unpackNotes(JSON.stringify(doc),me,world))
}
console.log('PASS · 角色隔离、同名、同门、双向传音、匿名保护、搜索、手记与导入校验')
