// Registry consistency, arrival of visual events and route coverage. No game connection.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {soundScene,cueFor} from '../src/static/soundScene.js'
import {Soundscape,stageCut} from '../src/static/soundscape.js'
import {samples,beds} from '../src/static/soundBank.js'
import {regions} from '../src/static/regions.js'
import {interiors} from '../src/static/interior.js'
import {Score,themes,themeFor} from '../src/static/soundScore.js'

const cues='sword cast hit shield miss claw step metal flame break chime paper leaves water wind heal coin wood drum spirit open close select confirm error mail gift map bag page travel link'
for(const name of cues.split(' '))assert.ok(samples[name],name)
const assets=new URL('../src/static/audio/',import.meta.url)
const banks=new Set([...beds,...Object.values(samples).map(s=>s[0])])
const songs=Object.keys(themes).flatMap(key=>[key,key+'-pulse'])
assert.deepEqual(new Set(readdirSync(assets)),new Set([...banks,...songs].map(k=>k+'.mp3')))
let size=0,clips=0
for(const key of [...banks,...songs]){
  assert.match(key,/^[a-z]+(?:-pulse)?$/)
  const data=readFileSync(new URL(key+'.mp3',assets))
  assert.equal(data[0],255)
  assert.equal(data[1]&224,224)
  assert.ok(data.length>10000)
  size+=data.length
}
const ranges=new Map()
for(const [key,[bank,...variants]] of Object.entries(samples)){
  assert.ok(!beds.includes(bank))
  assert.ok(variants.length>=1)
  for(const [start,length] of variants){
    assert.ok(length>.1&&length<5&&start>=.025,key)
    const prev=ranges.get(bank)||0
    assert.ok(start>prev+.02,key+' overlaps previous cue')
    ranges.set(bank,start+length)
    clips++
  }
}
{
  // Every staged trim stays inside its own recorded take. Room messages
  // and ordinary travel keep the original slice, even if marked staged.
  for(const [cue,[,...takes]] of Object.entries(samples))for(const [i,take] of takes.entries()){
    for(const family of ['move','letter'])assert.equal(stageCut(cue,i,take,{staged:true,family}),take)
    assert.equal(stageCut(cue,i,take,{}),take)
    const [start,duration]=stageCut(cue,i,take,{staged:true,family:'battle'})
    assert.ok(start>=take[0]&&duration>0&&Math.abs(start+duration-take[0]-take[1])<1e-7,cue)
  }
}
{
  // Simulate a shared decode finishing after a cut. No audio device,
  // timer, network request or scheduler precision is required.
  const starts=[]
  const node=()=>({connect(){},disconnect(){}})
  const param=()=>({cancelAndHoldAtTime(){},setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}})
  const ctx={
    currentTime:1,createConvolver:node,createGain:()=>({...node(),gain:param()}),
    createBufferSource:()=>({...node(),playbackRate:{},stops:[],
      start(at,offset){this.offset=offset;starts.push(this)},stop(at){this.stops.push(at)}})
  }
  const settings={music:0,ambience:0,ui:1,fx:1}
  const stage=new Soundscape(ctx,null,settings,{})
  let resolve
  const decoding=new Promise(done=>{resolve=done})
  stage.library.load=()=>decoding
  stage.enable()
  const action={cue:'sword',family:'battle',staged:true}
  const pending=[stage.play(action),stage.play({cue:'paper',family:'letter'}),stage.play({cue:'mail'},'ui')]
  stage.cancelStage()
  pending.push(stage.play(action))
  resolve({})
  await Promise.all(pending)
  assert.deepEqual(starts.map(s=>s.offset),[samples.paper[1][0],samples.mail[1][0],
    stageCut('sword',0,samples.sword[1],action)[0]])
  stage.cancelStage()
  stage.cancelStage()
  assert.deepEqual(starts.map(s=>s.stops.length),[1,1,2])
  assert.ok(starts[2].stops[1]>1&&starts[2].stops[1]<1.05)
  const muted=stage.play(action)
  settings.fx=0;stage.level('fx')
  settings.fx=1;stage.level('fx')
  await muted
  assert.equal(starts.length,3)
  assert.equal(stage.voices.size,2)
}
const seen=new Set()
for(const place of [...regions,...interiors]){
  for(const phase of ['dawn','day','dusk','night']){
    const {layers,space}=soundScene(place,phase)
    assert.ok(themes[themeFor(place,phase)])
    assert.equal(themeFor(place,phase,{meditating:true}),'stillness')
    assert.equal(themeFor(place,phase,{fighting:true,meditating:true}),'tempest')
    assert.ok(space>=0&&space<.5,place)
    assert.equal(layers.length,2)
    assert.notEqual(layers[0][0],layers[1][0],place)
    for(const [key,level] of layers){
      assert.ok(beds.includes(key),place+' '+key)
      assert.ok(level>0&&level<=1)
      seen.add(key)
    }
  }
}
assert.deepEqual(seen,new Set(beds))
assert.equal(soundScene('spirit_market').layers[0][0],'town')
assert.equal(soundScene('spirit_market','night').layers[0][0],'dusk')
assert.equal(soundScene('thunder_eye').layers[0][0],'rain')
assert.equal(soundScene('frost_steppe').layers[0][0],'snow')
assert.equal(soundScene('room_sanctuary').layers[0][0],'fire')
assert.equal(soundScene('glass_dunes').layers[0][0],'sand')
assert.equal(soundScene('whale_deep').layers[0][0],'abyss')
assert.equal(soundScene('room_bed_bamboo').layers[0][0],'canes')
assert.equal(soundScene('room_north_bell').layers[0][0],'bells')
assert.equal(soundScene('room_market_library').layers[0][0],'library')
assert.equal(soundScene('room_hall_iron').layers[0][0],'forgeyard')
assert.equal(soundScene('spirit_valley').layers[0][0],'brook')
assert.equal(soundScene('room_ink_desert').layers[1][0],'sand')
assert.equal(soundScene('room_ink_coral').layers[1][0],'coast')
assert.equal(soundScene('room_ink_iron').layers[1][0],'forgeyard')
assert.equal(soundScene('room_ink_steppe').layers[1][0],'snow')
assert.equal(themeFor('spirit_market','day'),'lantern')
assert.equal(themeFor('spirit_market','night'),'stillness')
assert.equal(themeFor('thunder_eye','day'),'range')
assert.equal(themeFor('room_quiet_ember','day'),'stillness')
{
  // Three location updates land before any of the three decode callbacks.
  const started=[]
  const score=new Score(null,null,()=>{})
  score.fetch=()=>Promise.resolve([{},{}])
  score.start=key=>{started.push(key);score.track={key}}
  for(const place of ['spirit_market','thunder_eye','spirit_market'])score.follow(place,'day',{},true)
  await new Promise(r=>setTimeout(r,0))
  assert.deepEqual(started,['lantern'])
}
assert.equal(cueFor({cue:'break',family:'smoke'}),'crash')
assert.equal(cueFor({cue:'cast',mode:'portal'}),'portal')
assert.equal(cueFor({cue:'heal',mode:'meditate'}),'still')
assert.equal(cueFor({cue:'spirit',family:'rift'}),'portal')
assert.equal(cueFor({cue:'familiar'}),null)
for(const [pet,voice] of Object.entries({cat:'mew',sparrow:'chirp',squirrel:'curious',owl:'wings',koi:'fins',snake:'scales',rabbit:'familiar'})){
  assert.equal(cueFor({cue:'familiar',pet}),voice)
  assert.ok(samples[voice])
}
for(const [beast,attack] of Object.entries({fish:'splash',raptor:'swoop',fang:'strike',shell:'pincer',beast:'claw'})){
  assert.equal(cueFor({cue:'claw',beast}),attack)
  assert.ok(samples[attack])
}
assert.equal(cueFor({cue:'cast',mode:'brew',family:'forge'}),'gust')
assert.equal(cueFor({cue:'chime',mode:'brew',family:'forge'}),'bottle')
const arts=new Set()
for(const element of ['water','ice','wood','fire','earth','thunder','metal','wind']){
  const names=['cast','hit'].map(cue=>cueFor({cue,element,family:'battle'}))
  assert.ok(names.every(n=>samples[n]))
  assert.notDeepEqual(names,['cast','hit'])
  for(const name of names)arts.add(name)
}
assert.equal(arts.size,16)
for(const name of ['../path','toString','__proto__','data:text/plain,ignored'])assert.ok(soundScene(name).layers.every(([k])=>beds.includes(k)))
console.log('PASS', {clips,cues:Object.keys(samples).length,banks:ranges.size,ambiences:beds.length,places:regions.length+interiors.length,scores:Object.keys(themes).length,bytes:size})
