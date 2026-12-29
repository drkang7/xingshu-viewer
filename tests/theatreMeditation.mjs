import test from 'node:test'
import assert from 'node:assert/strict'
import {compose} from '../src/static/theatreEvents.js'
import {pose} from '../src/static/theatrePoses.js'
import {dancerFrame} from '../src/static/theatreDancer.js'
import {wardrobe} from '../src/static/theatreWardrobe.js'

const plan=(mode,result)=>compose({kind:'train_'+mode,actor_id:'pilot',result},{self:'pilot'}).beats[0]

test('a failed seat releases the hands before the actor returns to the street',()=>{
  for(const mode of ['meditate','stop'])for(const result of [{success:false},{ok:false},{pending:true}]){
    const b=plan(mode,result)
    assert.equal(b.mode,mode)
    assert.ok(b.failed||b.rejected||b.pending)
    const start=pose(b,0)
    const halfway=pose(b,.425)
    assert.ok(halfway.hip[1]>start.hip[1]+15)
    assert.ok(halfway.hip[1]<start.hip[1]+120)
    for(let n=0;n<=120;n++){
      const p=pose(b,n/120)
      assert.equal(p.cross,0)
      assert.equal(p.fLift+p.rLift,0)
      assert.ok(Math.abs(p.tr[2][0]-start.tr[2][0])<.01)
      assert.ok(Math.abs(p.lf[2][0]-start.lf[2][0])<.01)
    }
    for(const u of [.89,.973,.996,1]){
      const end=pose(b,u)
      for(const key of ['hip','neck','near','far','lf','tr'])assert.deepEqual(end[key],start[key])
    }
  }
})
test('both facings and every suit are upright across the end handoff',()=>{
  const beat=plan('meditate',{success:false})
  for(const [name,s] of Object.entries(wardrobe))for(const sign of [-1,1]){
    const stand=dancerFrame(s,0,0,1000,sign,beat,1,'actor',0,null,0,1)
    for(const u of [.97,.973,.976,.98]){
      const a=dancerFrame(s,0,0,1000,sign,beat,u,'actor',0,null,0,.92)
      assert.ok(Math.abs(a.face.y-stand.face.y)<9,name)
      assert.ok(Math.abs(a.face.x-stand.face.x)<11,name)
    }
  }
})
test('confirmed meditation and continuous practice still reach their seat',()=>{
  const seat=plan('meditate',{success:true})
  const leave=plan('stop',{success:true})
  assert.equal(pose(seat,0).cross,0)
  assert.equal(pose(seat,1).cross,1)
  assert.equal(pose(leave,0).cross,1)
  assert.equal(pose(leave,1).cross,0)
  for(const occupation of ['trial','meditate']){
    const active={family:'train',mode:'meditate',occupation,pending:true}
    assert.equal(pose(active,1).cross,1)
  }
})
