import test from 'node:test'
import assert from 'node:assert/strict'
import {placement,handling,channeling,drawChannel} from '../src/static/theatreFlow.js'
import {compose} from '../src/static/theatreEvents.js'
import {lightOf} from '../src/static/theatreLight.js'

function captured(body,result,path='use'){
  const ev={source:'action',path,kind:path,actor_id:'sample',body,result}
  return compose(ev,{self:'sample'}).beats[0]
}

test('an offer never performs the proposed ceremony, and a drop has no recipient',()=>{
  for(const service of ['heal','soul','inscribe']){
    const promise=captured({action:'offer',partner_id:'a',[service]:true},{status:'open'},'trade')
    assert.ok(handling(promise))
    assert.equal(promise.pending,true)
    assert.equal(promise.confirmed,false)
    assert.equal(promise.family,'trade')
  }
  const drop=captured({target_id:'ground',stones:30},{success:true},'give')
  assert.equal(drop.target,'')
  assert.ok(handling(drop))
  assert.equal(handling(captured({target_id:'a',stones:30},{success:true},'give')),false)
})
test('the hand lifts away after placing goods, not while awaiting confirmation',()=>{
  for(const viewer of [true,false]){
    const palmAt=u=>({x:140+210*u,y:-560+408*Math.sin(u*Math.PI)})
    const at=(u,ok=true,calm=false)=>placement({u,calm,actor:{viewer,hand:palmAt(u)},palmAt},ok)
    assert.deepEqual(at(.46),at(.46,false))
    assert.ok(Math.abs(at(.46).p.x-at(.460001).p.x)<.01)
    assert.equal(at(.61,false).p.x,palmAt(.61).x)
    const a=at(.68,true,true)
    assert.ok(Math.abs(a.p.y+a.size*.4)<.001)
    assert.equal(a.p.x,316)
    assert.deepEqual(at(.711),at(.946))
    assert.ok(at(.65).p.y<at(.615).p.y)
    assert.ok(Math.abs(at(.93).p.y-at(.93,false).p.y)>150)
    for(const v of [.8,.3,.74,.56,.4])
      assert.equal(at(v).size,viewer?213:153)
  }
})
function channel(beat,u,viewer=false,calm=false){
  const heads=[],stack=[]
  const c=new Proxy({globalAlpha:1,
    save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
    createRadialGradient(){return {addColorStop(){}}},
    ellipse(x,y,r,v){if(r===19&&v===11)heads.push({x,y})}
  },{get(obj,k){return obj[k]??((...args)=>{
    for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x))
  })}})
  const actor={hand:{x:267,y:-631},viewer,chest:{x:5,y:-551},face:{x:18,y:-806}}
  drawChannel(c,{actor,beat:{...beat,item:null},light:lightOf(beat),calm,u},{
    finished:b=>b.confirmed&&!b.pending&&!b.failed,anchor:()=>{}
  })
  assert.equal(stack.length,0)
  return heads
}
test('the lit fronts follow the requested direction only on a settled channel',()=>{
  for(const sign of [-1,1]){
    const b=captured({mode:'auto',item_id:'test',qi:33*sign},{success:true})
    assert.ok(channeling(b))
    for(const viewer of [true,false]){
      assert.ok((channel(b,.42,viewer)[0].x-channel(b,.28,viewer)[0].x)*sign>42)
      for(const blocked of [{confirmed:false},{failed:true},{pending:true}]){
        assert.deepEqual(channel({...b,...blocked},.4,viewer),[])
      }
      assert.equal(channel(b,.67,viewer,true).length,1)
    }
  }
  assert.equal(channeling(captured({mode:'eat',item_id:'test'},{success:true})),false)
})
