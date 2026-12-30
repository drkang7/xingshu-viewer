import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compose,CutQueue} from '../src/static/theatreEvents.js'
import {impactTime} from '../src/static/theatreBlocking.js'

function report(round=1,n=1){
  const id='self',target='guest'
  const actions=Array.from({length:n},()=>({id,mode:'spar',hits:[{target,impact:.23}]}))
  return compose({source:'action',kind:'combat_round',id:'turn-'+round,actor_id:id,
    result:{round_report:{round,combat_id:'court',actions,finished:true}}},{self:id})
}
const queue=(pace,review=false)=>{
  const q=new CutQueue()
  q.pace=pace
  q.push(report(),0,review)
  return q
}
for(const pace of ['swift','natural','linger']){
  test(pace+' · recover from an interrupted stroke without skipping contact or paying a second blow',()=>{
    for(const delay of [150,320,1275,4250,8000]){
      const q=queue(pace)
      const duration=q.duration
      let stamp=0,f=q.present(stamp)
      while(f.u<.44)f=q.present(stamp+=17)
      assert.equal(f.index,0)
      let hits=0,changes=0,last=0
      const prior=f.u
      for(stamp+=delay;f;stamp+=16){
        f=q.present(stamp)
        if(!f)break
        if(f.index===0){
          assert.ok(f.u>=prior)
          if(impactTime(f.beat,f.u,duration)===.5)hits++
          if(f.u>=.5&&last<.5)changes++
          last=f.u
        }
        assert.ok(stamp<delay+14000)
      }
      assert.ok(hits>0)
      assert.equal(changes,1)
    }
  })
  test(pace+' · a new round stays timely and a long task switch leaves only its outcome',()=>{
    const q=queue(pace)
    const d=q.duration
    q.present(0)
    for(let i=30;i<d*.41;i+=30)q.present(i)
    q.push(report(2),d*.42)
    const after=q.present(d*.42+900)
    assert.equal(after.u,.5)
    assert.equal(after.index,0)
    const recovery=q.present(45000)
    assert.equal(recovery.shot.round,2)
    assert.equal(recovery.beat.key,'combat_end')
    assert.equal(recovery.u,0)
    for(let t=45000;t<53000;t+=16)q.present(t)
    assert.equal(q.current,null)
  })
  test(pace+' · a deterministic seek still lands on its absolute time and normal frames stay the same',()=>{
    const q=queue(pace),a=queue(pace)
    for(let t=0;t<9000;t+=48){
      const b=q.present(t),c=a.step(t)
      assert.equal(b?.index,c?.index)
      assert.equal(b?.u,c?.u)
    }
    const seek=queue(pace)
    assert.equal(seek.step(seek.duration*.75).u,.75)
    const watch=queue(pace,true)
    const prev=watch.present(22).u
    assert.equal(watch.present(72000).u,prev)
  })
}
