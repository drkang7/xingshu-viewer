// Optional real-browser Web Audio checks. Run with playwright-core and a local Chromium.
// All requests are fulfilled from an explicit fixture list. No game endpoint or account is used.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {writeFileSync} from 'node:fs'
import cp from 'node:child_process'

if(process.platform==='win32')for(const method of ['spawn','spawnSync']){
  const run=cp[method]
  cp[method]=(command,args,options)=>run(command,args,{...options,windowsHide:true})
}
const {chromium}=createRequire(import.meta.url)('playwright-core')
const executablePath=process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)
const browser=await chromium.launch({headless:true,executablePath,args:['--disable-background-networking','--mute-audio']})
try{
  const errors=[],requests=[],scores=[],base='http://127.0.0.1:28406'
  const page=await browser.newPage()
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',route=>{
    const {origin,pathname:p}=new URL(route.request().url())
    if(origin===base){
      if(p==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><title>音景离线验收</title><button>开关音景</button><span id="notice"></span></html>'})
      if(/^\/static\/(audio\/[a-z]+(?:-pulse)?\.mp3|(audio|core|breeze|soundBank|soundscape|soundScene|soundScore|regions|interior|vista|mailbox|theatreEvents|battleReport|eventLedger|settlement)\.js)$/.test(p)){
        const sound=p.endsWith('.mp3')
        if(sound)(/\/(?:lantern|range|stillness|tempest)(?:-pulse)?\.mp3$/.test(p)?scores:requests).push(p)
        return route.fulfill({contentType:sound?'audio/mpeg':'text/javascript',path:fileURLToPath(new URL('../src'+p,import.meta.url))})
      }
      if(p==='/favicon.ico')return route.fulfill({status:204})
    }
    errors.push('unlisted request '+p)
    return route.abort()
  })
  await page.goto(base)
  await page.evaluate(async record=>{
    const emitters=window.emitters=[],contexts=window.contexts=[],decodes=window.decodes=[]
    window.oscillators=0
    window.activeTracks=0
    window.previews=[]
    const Native=window.AudioContext
    window.AudioContext=class extends Native{
      constructor(o){super(o);contexts.push(this)}
      createOscillator(){window.oscillators++;return super.createOscillator()}
      createWaveShaper(){
        const n=super.createWaveShaper()
        const a=window.meter=super.createAnalyser()
        a.fftSize=2048
        n.connect(a)
        const samples=new Float32Array(2048)
        window.peak=0
        setInterval(()=>{a.getFloatTimeDomainData(samples);for(const f of samples)window.peak=Math.max(peak,Math.abs(f))},16)
        if(record){
          const dst=this.createMediaStreamDestination()
          n.connect(dst)
          const rec=window.recorder=new MediaRecorder(dst.stream)
          window.parts=[]
          rec.ondataavailable=e=>parts.push(e.data)
          rec.start()
        }
        return n
      }
      createBufferSource(){
        const src=super.createBufferSource(),start=src.start
        src.start=function(...args){
          if(this.loop&&this.buffer.duration>50){
            window.activeTracks++
            this.addEventListener('ended',()=>window.activeTracks--)
          }
          if(!this.loop&&args.length===2){
            const entry={offset:args[1],rate:this.playbackRate.value,ended:false}
            previews.push(entry)
            this.addEventListener('ended',()=>{entry.ended=true})
          }else emitters.push({loop:this.loop,at:args[0],channels:this.buffer?.numberOfChannels,duration:this.buffer?.duration,offset:args[1],length:args[2]})
          return start.apply(this,args)
        }
        return src
      }
      async decodeAudioData(x){const a=await super.decodeAudioData(x);decodes.push(a.duration);return a}
    }
    const {S,emit}=await import('/static/core.js')
    const {sound,level,toggleSound,currentTheme,listenToStage,renderMovieSound,audition}=await import('/static/audio.js')
    const {themes}=await import('/static/soundScore.js')
    const {samples,beds}=await import('/static/soundBank.js')
    const {ledger}=await import('/static/mailbox.js')
    Object.assign(window,{S,emit,sound,level,samples,beds,themes,currentTheme,listenToStage,renderMovieSound,audition,box:ledger(()=>''),voices:()=>emitters.filter(x=>!x.loop),
      backdrops:()=>emitters.filter(x=>x.loop&&x.duration<50),stems:()=>emitters.filter(x=>x.loop&&x.duration>50)})
    S.zone='spirit_market'
    document.querySelector('button').onclick=async()=>{window.success=await toggleSound()}
    emit('ready')
    emit('foley','open')
    emit('foleyWarm',{cues:['sword','step','cast']})
  },Boolean(process.env.SOUND_MIX))
  assert.deepEqual(await page.evaluate(()=>[sound.enabled,contexts.length,emitters.length]),[false,0,0])
  assert.equal(await page.evaluate(()=>renderMovieSound({durationMs:1000})),null)
  assert.equal(await page.evaluate(()=>listenToStage()),null)
  assert.equal(requests.length,0)
  assert.equal(scores.length,0)
  await page.click('button')
  await page.waitForFunction(()=>window.success&&decodes.length===3&&backdrops().length===2&&currentTheme()===themes.lantern)
  assert.equal(scores.length,2)
  assert.deepEqual(requests.sort(),['/static/audio/grove.mp3','/static/audio/jade.mp3','/static/audio/town.mp3'])
  const capture=await page.evaluate(async()=>{
    const a=listenToStage(),b=listenToStage()
    const one=a.stream.getTracks(),two=b.stream.getTracks()
    const parts=[],rec=new MediaRecorder(b.stream)
    rec.ondataavailable=e=>parts.push(e.data)
    rec.start()
    a.close();a.close()
    const isolated=one.length===1&&one[0].readyState==='ended'&&two.length===1&&two[0].kind==='audio'&&two[0].readyState==='live'
    // A headless renderer under load may advance the audio thread more
    // slowly than wall time. Capture a measured amount of audio.
    const at=contexts[0].currentTime,deadline=performance.now()+12000
    while(contexts[0].currentTime<at+.96&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,40))
    await new Promise(resolve=>{rec.onstop=resolve;rec.stop()})
    b.close()
    const copy=await new OfflineAudioContext(2,1,48000).decodeAudioData(await new Blob(parts).arrayBuffer())
    let signal=0
    for(const sample of copy.getChannelData(0))signal=Math.max(signal,Math.abs(sample))
    return [isolated,two[0].readyState,copy.duration>.4,signal>.001&&signal<1]
  })
  assert.deepEqual(capture,[true,'ended',true,true])
  await page.evaluate(()=>{
    emit('view')
    emit('me')
    emit('foleyWarm',{cues:['sword','hit','cast','step','cast','../bad','toString']})
    emit('foley',{cue:'__proto__'})
    emit('foley','select')
    emit('foley','open')
    emit('foley','mail')
    emit('foley','mail')
  })
  await page.waitForFunction(()=>voices().length===1&&decodes.length===6)
  assert.equal(requests.length,6)
  assert.equal(await page.evaluate(()=>voices()[0].offset),await page.evaluate(()=>samples.mail[1][0]))
  assert.equal(await page.evaluate(()=>backdrops().length),2)
  await page.evaluate(async()=>{
    const wait=n=>new Promise(resolve=>setTimeout(resolve,n))
    const act=(cue,pan,extra={})=>emit('foley',{cue,pan,gain:.89,family:'battle',...extra})
    act('drum',0)
    await wait(460)
    act('step',-.4)
    await wait(270)
    act('sword',-.5)
    await wait(235)
    act('shield',.5)
    await wait(510)
    act('claw',.4)
    await wait(296)
    act('hit',-.45)
    await wait(360)
    act('cast',-.35,{element:'fire'})
    await wait(480)
    act('hit',.37,{element:'thunder'})
  })
  await page.waitForFunction(()=>voices().length===9&&peak>.002)
  await page.waitForFunction(()=>currentTheme()===themes.tempest)
  const v=await page.evaluate(()=>({peak,flame:samples.flame[1][0],thunder:samples.thunder[1][0],offsets:voices().slice(-2).map(x=>x.offset)}))
  assert.deepEqual(v.offsets,[v.flame,v.thunder])
  assert.ok(v.peak<.93)
  await page.evaluate(()=>{
    level('music',0)
    level('ui',-9)
    level('fx',0)
    level('ambience',1.7)
    level('enabled',2)
    emit('foley','map')
    emit('foley',{cue:'step'})
    S.away='thunder_eye'
    emit('view')
    S.away='whale_deep'
    emit('view')
  })
  await page.waitForFunction(()=>backdrops().length===4)
  assert.equal(requests.length,8)
  assert.ok(requests.includes('/static/audio/abyss.mp3'))
  assert.ok(!requests.includes('/static/audio/rain.mp3'))
  assert.deepEqual(await page.evaluate(()=>[sound.enabled,sound.music,sound.fx,sound.ui,sound.ambience,voices().length]),[true,0,0,0,1,9])
  await page.evaluate(()=>{level('music',.32);level('ui',.32);level('fx',.4);level('ambience',.26)})
  await page.waitForFunction(()=>currentTheme()===themes.range)
  await page.evaluate(()=>{S.away='';S.me.cult=true;emit('me')})
  await page.waitForFunction(()=>currentTheme()===themes.stillness)
  const layers=await page.evaluate(()=>stems())
  assert.equal(layers.length,8)
  for(let i=0;i<layers.length;i+=2){
    const a=layers[i],b=layers[i+1]
    assert.deepEqual([a.channels,b.channels],[2,1])
    assert.equal(a.duration,b.duration)
    assert.equal(a.at,b.at)
    assert.equal(a.offset,b.offset)
  }
  assert.equal(scores.length,8)
  if(process.env.SOUND_LONG){
    await page.waitForTimeout(3500)
    for(let i=0;i<14;i++){
      await page.evaluate(()=>{emit('ready');emit('world');emit('phase');emit('view')})
      await page.waitForTimeout(10000)
      assert.deepEqual(await page.evaluate(()=>[oscillators,activeTracks,stems().length]),[0,2,8])
    }
    assert.equal(scores.length,8)
    console.log('PASS · two complete score cycles, no duplicate layers after repeated refreshes')
  }
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{get:()=>window.testHidden,configurable:true})
    window.testHidden=true
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForFunction(()=>contexts[0].state==='suspended')
  assert.equal(await page.evaluate(()=>listenToStage()),null)
  await page.evaluate(()=>{
    emit('foley',{cue:'hit'})
    emit('sound','battle')
    emit('foley','mail')
    window.testHidden=false
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForFunction(()=>contexts[0].state==='running')
  assert.equal(await page.evaluate(()=>voices().length),9)
  await page.evaluate(()=>{box.flip();setTimeout(()=>box.alert(),55)})
  await page.waitForFunction(()=>voices().length===10)
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(()=>voices().length),10)
  const movie=await page.evaluate(async()=>{
    const before=[emitters.length,contexts.length,currentTheme()]
    const cfg={...sound}
    const make=(values,cues)=>{Object.assign(sound,{music:0,ambience:0,fx:0,ui:0},values)
      return renderMovieSound({durationMs:2410,cues,event:{zone_id:'thunder_eye'}})}
    const signal=(buffer,from=0,to=2.41)=>Math.max(...[0,1].map(channel=>{
      const x=buffer.getChannelData(channel)
      let peak=0
      for(let i=Math.floor(48000*from);i<Math.floor(48000*to);i++)peak=Math.max(peak,Math.abs(x[i]))
      return peak
    }))
    try{
      const cues=[{timeMs:720,cue:'sword',gain:.9,pan:-.4,family:'battle'},{timeMs:1450,cue:'hit',family:'battle',element:'thunder'}]
      const fx=await make({fx:.75},cues)
      const ui=await make({ui:.52},[{timeMs:330,cue:'confirm'}])
      const scene=await make({music:.54,ambience:.46,fx:.5,ui:.32},cues)
      window.take=scene
      const muted=await make({},cues)
      Object.assign(sound,cfg)
      const clean=JSON.stringify(before)===JSON.stringify([emitters.length,contexts.length,currentTheme()])
      return {rate:scene.sampleRate,len:scene.length,ch:scene.numberOfChannels,clean,muted:muted===null,
        pre:signal(fx,0,.7),fx:signal(fx,.72,1.2),ui:signal(ui),ambience:signal(scene,.28,.62),mix:signal(scene),exit:signal(scene,2.409)}
    }finally{Object.assign(sound,cfg)}
  })
  assert.deepEqual([movie.rate,movie.len,movie.ch,movie.clean,movie.muted],[48000,115680,2,true,true])
  assert.ok(movie.pre===0&&movie.fx>.01&&movie.ui>.01&&movie.ambience>.001&&movie.mix<.93&&movie.exit<.002,JSON.stringify(movie))
  console.log('PASS · independent offline recording',movie)
  const startScene=requests.length,startMusic=scores.length
  await page.evaluate(()=>renderMovieSound({durationMs:940,event:{zone_id:'spirit_market',sky_phase:'day'},
    soundSetting:{base:'room_sanctuary',sky:'night'}}).then(buffer=>buffer.duration))
  assert.deepEqual(requests.slice(startScene).sort(),['/static/audio/chamber.mp3','/static/audio/fire.mp3'])
  assert.deepEqual(scores.slice(startMusic).sort(),['/static/audio/stillness-pulse.mp3','/static/audio/stillness.mp3'])
  const startSky=requests.length
  await page.evaluate(()=>renderMovieSound({durationMs:680,event:{zone_id:'spirit_market',sky_phase:'night'}}).then(buffer=>buffer.duration))
  assert.deepEqual(requests.slice(startSky).sort(),['/static/audio/dusk.mp3','/static/audio/town.mp3'])
  console.log('PASS · recorded indoor ambience takes precedence over the outdoor zone, with historical time of day')
  if(process.env.SOUND_STORY){
    // Optional listening reel. Render synthetic timestamps through the production
    // mixer, including reading duck, companion position and elemental contact.
    const reel=await page.evaluate(async()=>{
      const parts=[
        ['room_brook_lantern',6700,[
          [240,'step','move','in',-.53],[660,'familiar','move','in',-.38,'','sparrow'],
          [1350,'paper','letter','room',.1],[2950,'flame','forge','brew',-.24],
          [3740,'cast','forge','brew',-.21],[4800,'chime','forge','brew',.29]]],
        ['bamboo_mist_slope',7800,[
          [250,'step','move','',-.46],[640,'step','move','',-.31],[950,'familiar','move','',-.22,'','squirrel'],
          [1280,'leaves','harvest','gather',-.18],[2120,'chime','harvest','gather',.27],
          [3500,'paper','train','create_manual',-.13],[4750,'spirit','break','through',.08],
          [5420,'familiar','break','through',.37,'','cat']]],
        ['thunder_eye',9700,[
          [135,'drum','battle','ambush',0],[790,'claw','battle','ambush',.53,'','','fang'],
          [1140,'shield','battle','ambush',-.17],[1980,'cast','battle','cast',-.41,'ice'],
          [2400,'hit','battle','cast',.22,'ice'],[3300,'claw','battle','attack',.61,'','','raptor'],
          [3690,'miss','battle','dodge',-.19],[4300,'cast','battle','cast',-.23,'wood'],
          [4850,'hit','battle','cast',.46,'wood'],[5900,'sword','battle','attack',-.44,'metal'],
          [6310,'hit','battle','attack',.24,'metal'],[6880,'cast','battle','cast',-.16,'thunder'],
          [7410,'hit','battle','cast',.41,'thunder'],[8430,'chime','harvest','ground',.09]]]
      ]
      let peak=0,binary=''
      for(const [zone_id,durationMs,events] of parts){
        const cues=events.map(([timeMs,cue,family,mode,pan,element,pet,beast])=>({
          timeMs,cue,family,mode,pan,element,pet,beast,gain:cue==='familiar'?.52:mode==='brew'&&cue==='cast'?.49:.85
        }))
        const audio=await renderMovieSound({event:{zone_id,phase:'day'},cues,durationMs})
        const out=new Int16Array(audio.length*2)
        for(let i=0;i<2;i++){
          const values=audio.getChannelData(i)
          for(let j=0;j<values.length;j++){
            peak=Math.max(peak,Math.abs(values[j]))
            out[j*2+i]=Math.round(values[j]*32767)
          }
        }
        const bytes=new Uint8Array(out.buffer)
        for(let j=0;j<bytes.length;j+=16384)binary+=String.fromCharCode(...bytes.subarray(j,j+16384))
      }
      return {peak,data:btoa(binary)}
    })
    assert.ok(reel.peak>.01&&reel.peak<.93)
    const pcm=Buffer.from(reel.data,'base64'),header=Buffer.alloc(44),rate=48000
    header.write('RIFF')
    header.writeUInt32LE(pcm.length+36,4)
    header.write('WAVEfmt ',8)
    header.writeUInt32LE(16,16)
    header.writeUInt16LE(1,20)
    header.writeUInt16LE(2,22)
    header.writeUInt32LE(rate,24)
    header.writeUInt32LE(rate*4,28)
    header.writeUInt16LE(4,32)
    header.writeUInt16LE(16,34)
    header.write('data',36)
    header.writeUInt32LE(pcm.length,40)
    writeFileSync(process.env.SOUND_STORY,Buffer.concat([header,pcm]),{flag:'wx'})
    console.log('PASS · companion calls, letter, distillation, gathering, breakthrough, encounters and five battle textures',reel.peak)
  }
  await page.evaluate(()=>{
    audition(null)()
    audition(take,3)()
    audition(take,0,0)()
    const first=audition(take,.43,.72)
    const second=audition(take,.57,1.25)
    first();first()
    window.stopSecond=second
  })
  await page.waitForFunction(()=>previews[0]?.ended)
  assert.deepEqual(await page.evaluate(()=>previews),[{offset:.43,rate:Math.fround(.72),ended:true},{offset:.57,rate:1.25,ended:false}])
  await page.evaluate(()=>{
    stopSecond();stopSecond()
    audition(take)
    dispatchEvent(new Event('blur'))
    audition(take)
    emit('reset')
  })
  await page.waitForFunction(()=>previews.length===4&&previews.every(p=>p.ended))
  await page.evaluate(()=>{audition(take,2.2,1.5)})
  await page.waitForFunction(()=>previews[4]?.ended)
  await page.evaluate(()=>{audition(take)})
  await page.click('button')
  await page.waitForFunction(()=>!sound.enabled&&contexts[0].state==='suspended')
  await page.waitForFunction(()=>previews[5]?.ended)
  assert.equal(await page.evaluate(()=>{audition(take)();return previews.length}),6)
  console.log('PASS · offset audition, rate, replacement, idempotent stop, blur, reset, natural end and audio off')
  assert.equal(await page.evaluate(()=>listenToStage()),null)
  assert.equal(await page.evaluate(()=>oscillators),0)
  // Mail alone stays available after the main sound slider is switched off.
  await page.waitForTimeout(1820)
  await page.evaluate(()=>{box.alert();box.alert()})
  await page.waitForFunction(()=>voices().length===11)
  await page.waitForTimeout(180)
  assert.deepEqual(await page.evaluate(()=>[oscillators,voices().length,voices().at(-1).offset,voices().at(-1).length]),
    [0,11,...await page.evaluate(()=>samples.mail[1])])
  await page.evaluate(()=>box.flip())
  // The background alert is independent. An overheard room message on
  // the stage should make only a light paper sound, never a private bell.
  await page.click('button')
  await page.waitForFunction(()=>sound.enabled&&contexts[0].state==='running')
  await page.evaluate(()=>{emit('foleyWarm',{cues:['paper']})})
  await page.waitForTimeout(240)
  await page.evaluate(()=>emit('sound','letter'))
  await page.waitForFunction(()=>voices().length===12)
  assert.equal(await page.evaluate(()=>voices()[11].offset),await page.evaluate(()=>samples.paper[1][0]))
  // Even a cached bank resumes after a microtask. Interrupt the old action
  // in that gap. Both room water and mail should survive the interruption,
  // as should the final hammer blow of a normally completed action.
  const boundary=await page.evaluate(async()=>{
    const {stageCut}=await import('/static/soundscape.js')
    const action={staged:true,family:'forge',mode:'forge'}
    emit('foley',{...action,cue:'flame'})
    emit('foley',{cue:'water'})
    emit('foley','mail')
    emit('stageEnd',{cancelled:true})
    emit('foley',{...action,cue:'metal'})
    emit('stageEnd',{replay:false})
    return [samples.water[1][0],samples.mail[1][0],stageCut('metal',0,samples.metal[1],action)[0]]
  })
  await page.waitForFunction(()=>voices().length>=15)
  assert.deepEqual(await page.evaluate(()=>voices().slice(12).map(v=>v.offset).sort()),boundary.sort())
  console.log('PASS · interrupted stage decode, room and mail isolation, natural final cue')
  await page.click('button')
  await page.waitForFunction(()=>!sound.enabled&&contexts[0].state==='suspended')
  const audit=await page.evaluate(async()=>{
    const keys=new Set([...beds,...Object.values(samples).map(v=>v[0])])
    const ctx=new OfflineAudioContext(2,44100,44100)
    let loudest=0,clips=0,loops=0
    for(const key of keys){
      const data=await fetch('/static/audio/'+key+'.mp3').then(r=>r.arrayBuffer())
      const audio=await ctx.decodeAudioData(data)
      const y=audio.getChannelData(0)
      const z=audio.getChannelData(1)
      const hz=audio.sampleRate
      if(audio.numberOfChannels!==2)throw Error('stereo '+key)
      for(let i=0;i<y.length;i++)loudest=Math.max(loudest,Math.abs(y[i]),Math.abs(z[i]))
      if(beds.includes(key)){
        loops++
        if(y.length<hz*10||Math.abs(y.at(-1)-y[0])>.08||Math.abs(z.at(-1)-z[0])>.08)throw Error('seam '+key)
      }
      for(const [name,[bank,...takes]] of Object.entries(samples)){
        if(bank!==key)continue
        for(const [start,duration] of takes){
          const begin=Math.floor(start*hz),end=Math.floor((start+duration)*hz)
          if(begin<0||end>y.length)throw Error('outside '+name)
          let peak=0
          for(let i=begin;i<end;i++)peak=Math.max(peak,Math.abs(y[i]),Math.abs(z[i]))
          if(peak<.02)throw Error('silent '+name)
          clips++
        }
      }
    }
    return {clips,loops,stems:stems().length,loudest,maxMix:peak}
  })
  assert.ok(audit.loudest<1)
  assert.equal(audit.clips,133)
  assert.equal(audit.loops,16)
  if(process.env.SOUND_MIX){
    const clip=await page.evaluate(async()=>{
      const rec=window.recorder
      await new Promise(resolve=>{rec.onstop=resolve;rec.stop()})
      return Array.from(new Uint8Array(await new Blob(window.parts).arrayBuffer()))
    })
    writeFileSync(process.env.SOUND_MIX,Buffer.from(clip),{flag:'wx'})
  }
  assert.deepEqual(errors,[])
  console.log('PASS · muted start, gesture, two-layer ambience, cue timing, room changes, mute sliders, mail, tab pause and all MP3 decodes',audit)
}finally{await browser.close()}
