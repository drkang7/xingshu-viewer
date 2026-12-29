// Synthetic receipts and recorded drawing commands. No live scene, audio or assets.
import test from 'node:test'
import assert from 'node:assert/strict'
import {activityContacts,compose} from '../src/static/theatreEvents.js'
import {buildFrame} from '../src/static/theatreWords.js'
import {paintGround,paintAction} from '../src/static/theatreRites.js'
import {planMovie} from '../src/static/theatre.js'

const self='self',doctor='doctor'
const context={self,get:id=>({id,kind:'player',name:id==='book'?'观水诀':id})}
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
async function chapter(ev){
  const plan=await planMovie(ev,()=> 'dummy',864,480,context)
  const note=plan.chapters()[0]
  return {note,f:plan.sample(note.at)}
}
function trace(f,painter=paintGround){
  const images=[],clips=[],fills=[],alpha=[]
  const gradient={addColorStop(){}}
  const c=new Proxy({globalAlpha:1,
    save(){alpha.push(this.globalAlpha)},restore(){this.globalAlpha=alpha.pop()},
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    drawImage(img){images.push(img.src)},rect(...args){clips.push(args)},
    fillRect(...args){fills.push([this.globalAlpha,...args])},
    fill(){fills.push([this.globalAlpha])}
  },{get(obj,key){return obj[key]??(()=>{})}})
  painter(c,f)
  return {images,clips,fills}
}

for(const kind of ['qi_infusion_received','manual_imparted']){
  const ref={from_id:doctor,to_id:self,...kind==='manual_imparted'?{manual_id:'book'}:{qi_gained:120}}
  test(kind+' keeps the sender and beneficiary distinct through casting and replay',async()=>{
    for(const envelope of [
      {},{actor_id:self,actor_name:'听雨'},
      {actor_id:self,actor_name:'听雨',target_id:doctor,target_name:'明月'},
      {actor_id:doctor,actor_name:'明月',target_id:self,target_name:'听雨'}
    ]){
      const ev={kind,ref,...envelope}
      const route=activityContacts(ev,self)
      assert.deepEqual([route.actor,route.target],[doctor,self])
      const {note,f}=await chapter(ev)
      assert.deepEqual([f.actor.id,f.target.id],[doctor,self])
      if(envelope.actor_name)assert.equal(f.shot.known.get(self).name,'听雨')
      if(envelope.target_name)assert.equal(f.shot.known.get(doctor).name,'明月')
      assert.notEqual(note.source,note.target)
      assert.equal(note.copy.field.role,'target')
      assert.equal(note.copy.field.word,kind==='manual_imparted'?'观水诀':'修为+120')
      assert.ok(trace(f,paintAction).fills.length>trace({...f,target:null},paintAction).fills.length)
    }
  })
  test(kind+' never promotes an anonymous, incomplete or unrelated sender',()=>{
    const roles=e=>{
      const b=compose({kind,...e},context).beats[0]
      return [b.actor,b.target]
    }
    assert.deepEqual(roles({actor_id:self,ref,anonymous:true}),['',''])
    assert.deepEqual(roles({actor_id:self,ref:{from_id:doctor}}),[self,''])
    assert.deepEqual(roles({ref:{from_id:doctor}}),['',''])
    assert.deepEqual(roles({actor_id:self,target_id:'other',ref}),[self,'other'])
    assert.deepEqual(roles({actor_id:'other',target_id:self,ref}),['other',self])
    assert.deepEqual(roles({actor_id:doctor,target_id:self}),[doctor,self])
    assert.deepEqual(roles({target_id:self,ref:{from_id:doctor}}),[doctor,self])
    const split=compose({kind,actor_id:self,ref:{...ref,actor_id:doctor,actor_name:'明月'}},context)
    assert.equal(split.known.get(doctor).name,'明月')
    assert.notEqual(split.known.get(self).name,'明月')
    assert.deepEqual(roles({kind:'meditation_started',actor_id:self,ref}),[self,''])
  })
}

const build=(kind,result)=>({source:'action',path:'build',kind:'build_'+kind,actor_id:self,body:{kind},result})
test('construction text, replay and reduced motion meet at the finished building',async()=>{
  for(const [kind,key] of Object.entries({garden:'props3',portal:'props1',room:'props2',cave:'props2',hall:'props8',org:'props8',venue:'town3'})){
    const {note,f}=await chapter(build(kind,{built:true}))
    assert.equal(note.copy.field.word,'建成')
    assert.equal(note.at,note.resultAt)
    assert.equal(note.copy.field.at,buildFrame(f.beat))
    const early=trace({...f,u:.49}),done=trace(f)
    assert.ok(early.clips[0][1]>done.clips[0][1])
    assert.ok(early.fills.length>done.fills.length)
    assert.equal(done.clips[0][1],-653)
    assert.deepEqual(done.images,['/static/art/'+key+'.webp'])
    assert.deepEqual(trace({...f,u:buildFrame(f.beat),calm:true}),done)
    const notice=await chapter({kind:'building_finished',ref:{kind}})
    assert.equal(notice.note.copy.what,'竣工')
    assert.equal(notice.note.copy.site,key)
    assert.ok(notice.note.copy.subject)
    assert.deepEqual(trace(notice.f),done)
  }
})
test('unknown structures and unfinished work never show a completed cave or a finished roof',async()=>{
  for(const result of [{},{built:false},{under_construction:true,built:false},{pending:true,built:true}]){
    const {note,f}=await chapter(build('garden',result))
    assert.notEqual(note.copy.field?.word,'建成')
    assert.equal(buildFrame(f.beat),0)
    assert.ok(trace({...f,u:.85}).clips[0][1]>-653)
  }
  for(const ref of [{},{kind:'unknown'},{kind:'garden',pending:true}]){
    const {f}=await chapter({kind:'construction_completed',ref})
    assert.deepEqual(trace(f).images,[])
  }
})
test('a failed meditation has no healing cue or sustained gathering light',async()=>{
  for(const mode of ['meditate','stop']){
    const ev={source:'action',path:'train',actor_id:self,kind:'train_'+mode,body:{action:mode}}
    const {f:good}=await chapter({...ev,result:{success:true}})
    assert.ok(good.beat.sounds.some(([,key])=>key==='heal'))
    for(const result of [{success:false},{ok:false}]){
      const {f}=await chapter({...ev,result})
      assert.ok(f.beat.sounds.every(([,key])=>key!=='heal'))
      assert.ok(trace({...f,u:.148},paintAction).fills.every(([alpha])=>alpha<=.16))
      assert.deepEqual(trace({...f,u:.45},paintAction).fills,[])
      assert.deepEqual(trace({...f,u:.45,beat:{...f.beat,occupation:true}},paintAction),trace({...good,u:.45},paintAction))
    }
  }
})

test('a distant notice can name the completed site without relocating it',async()=>{
  const ev={kind:'building_finished',ref:{place:{id:'site',name:'听松圃',kind:'garden'}}}
  const {note}=await chapter(ev)
  assert.equal(note.copy.subject,'听松圃')
  assert.equal(note.copy.site,'props3')
  for(const bad of [{pending:true},{success:false},{ok:false}]){
    const latent=await chapter({...ev,ref:{...ev.ref,...bad}})
    assert.notEqual(latent.note.copy.what,'竣工')
    assert.equal(latent.note.copy.site,undefined)
  }
  for(const kind of ['constructor','__proto__','../../foo']){
    const odd=await chapter({kind:'building_finished',ref:{kind}})
    assert.equal(odd.note.copy.site,undefined)
    assert.deepEqual(trace(odd.f).images,[])
  }
})
