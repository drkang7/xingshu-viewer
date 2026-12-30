"""Offline checks for reel ownership. No devices, real account or video files."""
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from theatre_ui import virtual

# Keep the viewer's events, controls and capture lifecycle. A held encoder
# models a frame already submitted when a cancellation reaches the UI.
FIXTURES = {
    '/static/scene.js': """
        export function observeStage(fn){
          window.receiveFrame=fn
          return ()=>{window.receiveFrame=null}
        }
        export function play(){window.started=true}
        export async function takeMovie(event,{first}){
          return {durationMs:2000,first,dispose(){window.disposed++}}
        }
    """,
    '/static/reelCodec.js': """
        export function encodeTimeline({take,signal,progress}){
          return new Promise(resolve=>window.jobs.push({first:take.first,signal,progress,resolve}))
        }
        export async function writer(){
          return {put(){},async finish(abort){window.finished.push(abort)}}
        }
    """
}


def route(r):
    u = urlsplit(r.request.url)
    if u.hostname != 'stage.invalid' or r.request.method != 'GET':
        raise AssertionError('unexpected request')
    if u.path in FIXTURES:
        return r.fulfill(body=FIXTURES[u.path], content_type='text/javascript')
    return virtual(r)


CHECK = r"""async () => {
  const {S,emit}=await import('/static/core.js')
  S.guest=true
  window.VideoEncoder??=class{}
  window.jobs=[];window.finished=[];window.disposed=0
  await import('/static/reelCodec.js')
  await import('/static/reel.js')
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
  const halt=document.querySelector('.reel-stop')
  const state=()=>[halt.hidden,halt.textContent,halt.style.getPropertyValue('--progress')].join('|')
  const settle=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const tails=[],later=window.setTimeout
  window.setTimeout=(fn,ms,...args)=>{
    if(ms===470){tails.push(fn);return -tails.length}
    return later(fn,ms,...args)
  }
  const launch=async(id,liveOnly=false)=>{
    const count=jobs.length
    emit('reel',{event:{id},liveOnly})
    if(!liveOnly)for(let i=0;i<60&&jobs.length===count;i++)await settle()
    await settle()
  }
  const replay=()=>{
    emit('stageStart',{replay:true})
    emit('stageEnd',{replay:true,cancelled:true})
  }

  S.first=true
  await launch('one')
  const old=jobs[0]
  assert(old?.first,'first-person preference lost')
  replay()
  assert(!tails.length&&!old.signal.aborted,'independent export follows an unrelated stage')
  halt.click()
  assert(old.signal.aborted&&halt.hidden,'cancel did not stop the first export')
  S.first=false
  await launch('two')
  const current=jobs[1]
  assert(current&&!current.first,'new export inherited the previous camera')
  current.progress(.32)
  const own=state()
  old.progress(.87);old.resolve()
  await settle()
  assert(state()===own&&!current.signal.aborted&&disposed===1,'late frame touched the new export')
  emit('reset')
  current.progress(1);current.resolve()
  await settle()
  assert(current.signal.aborted&&halt.hidden&&!halt.style.getPropertyValue('--progress')&&disposed===2,'frame survived reset')

  await launch('fallback',true)
  replay()
  assert(!tails.length,'stage event before the fallback was armed')
  receiveFrame(document.createElement('canvas'))
  for(let i=0;i<60&&!window.started;i++)await settle()
  assert(window.started,'live fallback did not start')
  replay()
  assert(tails.length===1,'fallback did not register a tail')
  const tail=tails[0]
  tail()
  await settle()
  assert(halt.hidden&&!receiveFrame&&finished.length===1&&!finished[0],'fallback did not finish')
  await launch('newer')
  tail()
  assert(!jobs[2].signal.aborted&&!halt.hidden,'stale fallback timer cancelled a newer export')
  emit('reset');jobs[2].resolve()
  await settle()
  assert(disposed===3&&!document.querySelector('.reel-sheet').open,'export leaked after reset')

  // An interrupted photo still belongs to its viewer. Use real canvas data,
  // and verify that the very same file survives an asynchronous close event.
  const dialog=document.querySelector('.reel-sheet')
  S.demo=false;S.playOpen=false;S.postOpen=false;S.d={me:{id:'local'}}
  const frame=document.createElement('canvas')
  frame.width=900;frame.height=480
  const ctx=frame.getContext('2d')
  for(let i=0;i<900;i++){ctx.fillStyle='hsl('+i+' 70% 52%)';ctx.fillRect(i,0,1,480)}
  emit('reel',{photo:true})
  receiveFrame(frame)
  for(let i=0;i<90&&!dialog.open;i++)await settle()
  assert(dialog.open,'missing snapshot')
  const file=dialog.querySelector('a[download]').href
  const waitClose=()=>new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}))
  const closed=waitClose()
  S.d.beast_ambush={combat:{id:'f1',round:1}}
  emit('me',{previous:{}})
  assert(!dialog.open&&!halt.hidden,'preview obscures ambush')
  await closed
  halt.click()
  assert(dialog.open&&halt.hidden,'preview not restored')
  emit('me',{previous:{beast_ambush:{combat:{id:'f1',round:1}}}})
  assert(dialog.open,'unchanged combat interrupts viewing')
  assert(dialog.querySelector('a[download]').href===file,'lost the original file')
  assert((await (await fetch(file)).blob()).size>1500,'file revoked too early')
  const closeAgain=waitClose()
  S.d.beast_ambush.combat.round=2
  emit('me',{previous:{beast_ambush:{combat:{id:'f1',round:1}}}})
  assert(!dialog.open&&!halt.hidden,'new round covered')
  await closeAgain
  emit('reset')
  assert(!dialog.open&&halt.hidden&&!dialog.querySelector('a[download]'),'parked file crossed a role reset')
}"""


def run():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True,
            executable_path=os.getenv('CHROME_BIN','C:/Program Files/Google/Chrome/Application/chrome.exe'),
            args=['--disable-gpu','--disable-webgl','--mute-audio','--disable-background-networking',
                  '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx = browser.new_context(viewport={'width':568,'height':360}, service_workers='block')
            ctx.route('**/*', route)
            p = ctx.new_page()
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto('http://stage.invalid/')
            p.evaluate(CHECK)
            assert not errors,errors
        finally:
            browser.close()
    print('PASS · isolated export, cancellation, stale progress, live capture tail and role reset')


if __name__=='__main__':
    run()
