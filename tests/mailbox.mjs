import assert from 'node:assert/strict'
import {ledger} from '../src/static/mailbox.js'
globalThis.window={addEventListener(){}}
const values=new Map()
globalThis.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
let scope='worldA:person1'
const box=ledger(()=>scope),a={id:'9007199254740993',mine:false,text:'not-for-storage'},b={id:'9007199254740994',mine:false}
assert.equal(box.sound(),false)
assert.equal(box.count('p',[a]),0)
assert.equal(box.count('p',[a,b]),1)
assert.equal(box.count('p',[a,b,{id:'9007199254740995',mine:true}]),1)
assert.equal(box.count('p',[a,b]),1)
box.toggle('p')
assert.equal(ledger(()=>scope).pinned('p'),true)
assert.equal(ledger(()=>scope).count('p',[a,b]),1)
assert.equal(box.count('p',[a,b],true),0)
scope='worldB:person1'
assert.equal(box.pinned('p'),false)
scope='worldA:person2'
assert.equal(box.pinned('p'),false)
box.start('new')
assert.equal(box.count('new',[a]),1)
assert.ok(!JSON.stringify([...values]).includes(a.text))
console.log('PASS · unread, replies, pinning, role isolation, no message bodies')
