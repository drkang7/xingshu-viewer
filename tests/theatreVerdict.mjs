// Fictional reports, the public replay planner and a command-only canvas.
// No live scene, network access, renderer or audio device is needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {planMovie} from '../src/static/theatre.js'
import {compose} from '../src/static/theatreEvents.js'
import {battleGround,battleStrike} from '../src/static/theatreFight.js'
import {nearbyAction} from '../src/static/theatreWords.js'

const self='self',target='target'
const cast={self,get:id=>({id,name:id,kind:'player'})}
const mocks={
  document:{createElement:()=>({complete:true,naturalWidth:1200,naturalHeight:1200,async decode(){},append(){}})},
  Image:class{complete=true;naturalWidth=1024;async decode(){}},
  fetch:()=>assert.fail('Unexpected network request'),createImageBitmap:undefined
}
const original=new Map()
test.before(()=>{
  for(const [key,value] of Object.entries(mocks)){original.set(key,globalThis[key]);globalThis[key]=value}
})
test.after(()=>{
  for(const [key,value] of original)if(value===undefined)delete globalThis[key];else globalThis[key]=value
})

function marks(f,paint){
  let count=0
  const gradient={addColorStop(){}},stack=[]
  const c=new Proxy({globalAlpha:1,
    save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    fill(){count++},fillRect(){count++}
  },{get(obj,key){return obj[key]??(()=>{})}})
  paint(c,f)
  assert.equal(stack.length,0)
  return count
}
const action=(mode,result)=>({source:'action',path:'fight',kind:'fight_'+mode,body:{mode},result})
const round=a=>({kind:'combat_round',ref:{round_report:{actions:[{id:self,...a}]}}})
async function play(ev){
  const plan=await planMovie({actor_id:self,...ev},()=> 'dummy',864,480,cast)
  return plan.chapters().map(note=>{
    const f=plan.sample((note.start+note.end)/2)
    return {f,b:f.beat,cues:f.beat.sounds.map(([,key])=>key),text:note.copy,near:nearbyAction(f.shot,id=>id)}
  })
}

test('a pending or failed device cannot confirm a kill, project a fall or announce loot',async()=>{
  for(const kind of ['array_triggered','trap_triggered']){
    const run=async extra=>(await play({kind,target_id:target,ref:{killed:true,ground_stones:5,...extra}}))[0]
    const good=await run({})
    assert.equal(good.b.dead,true)
    assert.match(good.text.what,/击毙/)
    const active=marks(good.f,battleGround)
    for(const extra of [{dud:true},{triggered:false},{success:false},{failed:true}]){
      const bad=await run(extra)
      assert.equal(bad.b.failed,true)
      assert.equal(bad.b.dead,false)
      assert.equal(bad.b.confirmed,false)
      assert.match(bad.text.what,/未能发动/)
      assert.equal(bad.text.field,undefined)
      assert.ok(marks(bad.f,battleGround)<active)
    }
    const wait=await run({pending:true})
    assert.equal(wait.b.pending,true)
    assert.equal(wait.b.dead,false)
    assert.equal(wait.b.confirmed,false)
    assert.equal(wait.text.detail,'待结算')
    assert.equal(wait.near?.what,undefined)
    assert.deepEqual(wait.cues,[])
    assert.equal(marks(wait.f,battleGround),0)
  }
  // A separate encounter can already be final while the enclosing work continues.
  const s=compose({kind:'harvest_started',pending:true,ref:{encounters:[
    {beast_id:'a',intercept:{kind:'array',killed:true}},
    {beast_id:'b',intercept:{kind:'trap',killed:true,pending:true}}
  ]}},cast)
  assert.deepEqual(s.beats.slice(0,2).map(b=>[b.target,b.dead,b.pending]),[['a',true,false],['b',false,true]])
})

test('battle use follows the individual action for both light and sound',async()=>{
  const [good]=await play(action('use',{success:true}))
  const bright=marks(good.f,battleStrike)
  assert.ok(good.cues.includes('heal'))
  for(const ev of [action('use',{pending:true}),action('use',{}),action('use',{success:false}),
    round({mode:'use',success:false}),round({mode:'use',pending:true})]){
    const [x]=await play(ev)
    assert.ok(!x.cues.includes('heal'))
    assert.ok(marks(x.f,battleStrike)<bright)
    if(x.b.failed)assert.equal(x.text.field?.word,'未成')
    if(x.b.pending)assert.equal(x.text.detail,'待结算')
  }
  const bare=compose(action('use',{item:{key:'pill'}}),cast).beats[0]
  assert.equal(bare.confirmed,false)
  for(const ev of [round({mode:'use',success:true}),action('use',{used:true})]){
    const [ok]=await play(ev)
    assert.ok(ok.cues.includes('heal'))
    assert.equal(marks(ok.f,battleStrike),bright)
  }
})

test('one failed attack can have individually confirmed hits, blocks, interceptions and misses',async()=>{
  const hits=[{target:'a'},{target:'b',hit:true},{target:'c',blocked:true,impact:0},
    {target:'d',intercepted:{guard:.2}},{target:'e',impact:.17},{target:'f',hit:false},{target:'g',evaded:true}]
  const rows=await play(round({mode:'attack',success:false,hits}))
  assert.deepEqual(rows.map(x=>x.text.field?.word),['未成','命中','格挡','guard代挡','命中','未中','闪避'])
  assert.deepEqual(rows.map(x=>x.cues.find(k=>['hit','shield','miss'].includes(k))),[undefined,'hit','shield','shield','hit','miss','miss'])
  assert.deepEqual(rows.map(x=>!!x.f.impactPoint),[false,true,true,true,true,false,false])
  assert.deepEqual(rows.map(x=>x.f.target.id),hits.map(h=>h.target))
  assert.equal(rows[3].f.guards[0].id,'guard')
  const [short]=await play(round({mode:'attack',hits:[{target}]}))
  assert.equal(short.b.hit,true)
})

test('a compact breakout receipt agrees with the full round in replay and nearby text',async()=>{
  for(const mode of ['move','escape'])for(const escape of [true,false]){
    const word=escape?'突围成功':'突围受阻'
    for(const ev of [action(mode,{escape}),action(mode,{escaped:escape}),round({mode,escape})]){
      const [x]=await play(ev)
      assert.equal(x.b.escape,escape)
      assert.equal(x.text.field?.word,word)
      assert.equal(x.near?.what,word)
      assert.ok(x.cues.includes(escape?'wind':'shield'))
    }
  }
  const [wait]=await play(action('move',{pending:true,escape:true}))
  assert.equal(wait.b.escape,undefined)
  assert.equal(wait.text.detail,'待结算')
  assert.equal(wait.text.field,undefined)
})
