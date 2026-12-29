"""Offline DOM checks for mailbox refresh. Run python tests/chat_rows.py."""
import os
from playwright.sync_api import sync_playwright
from theatre_ui import virtual

CHECK = r"""async () => {
  window.__scheduleStage=()=>{}
  const {S,emit,setLook}=await import('/static/core.js')
  Object.assign(S,{demo:true,guest:true,epoch:'test',me:{id:'p_test',name:'阅信人'}})
  await import('/static/chat.js')
  const assert=(test,what)=>{if(!test)throw Error(what)}
  const find=s=>document.querySelector(s), count=s=>document.querySelectorAll(s).length
  const button=title=>find('#mail button[title="'+title+'"]')
  const open=ch=>emit('mail',{ch})
  const update=(ch,rows)=>{
    S.messages.set(ch,rows)
    emit('messages',{ch})
  }
  const select=node=>{
    const range=document.createRange()
    range.selectNodeContents(node)
    const sel=getSelection()
    sel.removeAllRanges();sel.addRange(range)
  }
  const search=text=>{
    const input=find('#mail input.search')
    input.value=text
    input.dispatchEvent(new Event('input'))
  }
  const a={id:'p_fern',name:'青苔'},b={id:'p_river',name:'流水'}
  function message(id,channel,peer=a){
    const mine=channel==='dm'&&id%3===0
    const from=mine?S.me:peer,to=mine?peer:S.me
    return {id,channel,from_id:from.id,to_id:to.id,from_name:from.name,to_name:to.name,
      outgoing:mine,at:'2026-01-0'+(id<100?1:2)+' 12:01:00',ugc:{text:'纸上第'+id+'行'}}
  }
  const series=(n,ch)=>Array.from({length:n},(_,i)=>message(n-i,ch))
  const row=(list,id)=>list.querySelector('[data-mid="'+id+'"]')
  const near=(x,y)=>Math.abs(x-y)<=1
  const y=node=>node.getBoundingClientRect().top
  const oldLine=(list,id,text)=>{
    const el=row(list,id)
    list.scrollTop+=y(el)-y(list)-18
    select(el.querySelector(text))
    return [el,y(el),getSelection().toString()]
  }
  const checkLine=([el,before,text],name)=>{
    assert(el.isConnected,name+' row replaced')
    assert(near(y(el),before),name+' scroll offset '+(y(el)-before))
    assert(getSelection().toString()===text,name+' text selection lost')
  }

  let room=series(220,'room')
  room[109].cited_evidence={id:'paper',name:'纸笺'}
  update('room',room)
  open('room')
  const list=find('#longLetters'),jump=find('.letter-jump')
  const changes=new MutationObserver(()=>{})
  changes.observe(list,{childList:true})
  const note=find('details.slipEvidence')
  note.open=true
  const old=oldLine(list,111,'.quotation')
  update('room',structuredClone(room))
  checkLine(old,'unchanged room')
  assert(!changes.takeRecords().length,'unnecessary channel rebuild')
  for(let i=221;i<=232;i++){
    room=[message(i,'room'),...room.slice(0,-1)]
    update('room',room)
  }
  checkLine(old,'rolling room')
  const inserted=changes.takeRecords().reduce((n,r)=>n+r.addedNodes.length,0)
  changes.disconnect()
  assert(inserted===12,'expected exactly one new node per arrival')
  assert(note.isConnected&&note.open&&!jump.hidden,'evidence or jump was lost')
  const amended=room.find(r=>r.id===111)
  amended.ugc.text='<em>已撤回</em>'
  update('room',room)
  assert(row(list,111).textContent.includes(amended.ugc.text)&&!row(list,111).querySelector('em'),'room correction')
  const neighbour=row(list,110)
  list.scrollTop+=y(row(list,111))-y(list)+2
  const expected=y(neighbour)
  room=room.filter(r=>r.id!==111)
  update('room',room)
  assert(!row(list,111)&&near(y(neighbour),expected),'anchor removal')
  const replacement=Array.from({length:10},(_,i)=>message(800-i,'room',b))
  update('room',replacement)
  assert(neighbour.isConnected&&!jump.hidden,'overwritten while reading')
  jump.click()
  assert(!neighbour.isConnected&&row(list,800)&&list.scrollTop===0,'jump into latest window')
  update('room',[message(801,'room'),...replacement])
  assert(list.scrollTop===0&&list.firstChild.dataset.mid==='801','room follow')
  setLook('people0','pine',a.id)
  S.playing=true
  update('room',S.messages.get('room'))
  assert(row(list,801).classList.contains('whale')&&!row(list,800).classList.contains('whale'),'companion badge')
  assert(row(list,801).querySelector('button[title="私信 青苔"]'),'actor reply affordance')
  S.playing=false
  update('room',S.messages.get('room'))
  assert(!row(list,801).querySelector('button[title="私信 青苔"]'),'spectator reply removal')
  search('#801')
  assert(count('#longLetters .letter')===1,'id search')
  search('')
  button('多选分享').click()
  row(list,801).click()
  update('room',structuredClone(S.messages.get('room')))
  assert(row(list,801).getAttribute('aria-pressed')==='true','room selection')
  let mail=[...series(660,'dm'),message(668,'dm',b)]
  update('dm',mail)
  button('私信传音').click()
  find('.dm-contact[data-mid="p_fern"]').click()
  const log=find('.dm-log'),latest=find('.dm-jump')
  const bottom=()=>near(log.scrollTop+log.clientHeight,log.scrollHeight)
  assert(count('.dm-message')===660&&count('.dm-day')===2&&count('.dm-message.outgoing')===220,'all history, both directions')
  row(log,660).dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
  assert(find('#mailActions').textContent.includes('已选 2 条'),'cross-channel selection')
  S.messages.get('room')[0].ugc.text='原帖已更正'
  update('room',S.messages.get('room'))
  const written=[],ctx=CanvasRenderingContext2D.prototype,original=ctx.fillText
  ctx.fillText=function(text,...args){written.push(text);return original.call(this,text,...args)}
  button('预览分享').click()
  assert(!find('#modal').hidden&&find('#modal .warning'),'sharing private letters')
  for(let i=0;i<120&&!find('canvas.shareImage');i++)await new Promise(requestAnimationFrame)
  ctx.fillText=original
  assert(written.includes('原帖已更正')&&written.includes('纸上第660行')&&!written.includes('纸上第801行'),'updated share preview')
  emit('closeModal')
  button('取消').click()
  button('置顶会话').click()
  assert(find('.dm-contact').dataset.mid===a.id,'pinned conversation')
  button('查看最早一条私信').click()
  assert(log.scrollTop===0&&row(log,1),'oldest message')
  const first=oldLine(log,201,'.dm-text')
  changes.observe(log,{childList:true})
  update('dm',structuredClone(mail))
  checkLine(first,'unchanged DM')
  assert(!changes.takeRecords().length,'unnecessary DM rebuild')
  mail.unshift(message(670,'dm'))
  update('dm',mail)
  checkLine(first,'incoming DM')
  assert(changes.takeRecords().reduce((n,r)=>n+r.addedNodes.length,0)===1,'expected a single DM insertion')
  changes.disconnect()
  assert(!latest.hidden&&find('.dm-contact .dm-dot'),'new message indicator')
  latest.click()
  mail.unshift(message(671,'dm'))
  update('dm',mail)
  assert(bottom()&&latest.hidden&&row(log,671),'DM follow')
  const target=mail[0]
  target.ugc.text='山门旧信';target.verified_owner=true
  target.cited_evidence={id:'stamp',name:'凭信'}
  update('dm',mail)
  assert(row(log,671).querySelector('.dm-special')&&row(log,671).textContent.includes('凭信'),'same-id badge and evidence')
  target.ugc.text='来信已撤回';delete target.verified_owner;delete target.cited_evidence
  update('dm',mail)
  assert(row(log,671).textContent.includes('已撤回')&&!row(log,671).querySelector('.dm-special,details'),'DM withdrawal')
  search('纸上第20')
  assert(count('.dm-message.match')>2&&count('.dm-message.current')===1,'DM highlights')
  const focused=find('.dm-message.current')
  button('上一处').click()
  assert(find('.dm-message.current').dataset.mid!==focused.dataset.mid&&count('.dm-message.current')===1,'next search hit')
  search('')
  find('.dm-contact[data-mid="p_river"]').click()
  assert(count('.dm-message')===1&&row(log,668),'peer switch')
  find('.dm-contact[data-mid="p_fern"]').click()
  assert(count('.dm-message')===662&&!row(log,668),'previous peer')
  const peers=Array.from({length:44},(_,i)=>({id:'p_mail'+i,name:'同游'+i}))
  const older=peers.map((peer,i)=>message(i+800,'dm',peer))
  mail=[...older.reverse(),...mail]
  update('dm',mail)
  const roster=find('.dm-contacts'),witness=find('.dm-contact[data-mid="p_mail20"]')
  roster.scrollTop+=y(witness)-y(roster)-18
  witness.focus({preventScroll:true})
  const held=document.activeElement===witness,above=y(witness)
  changes.observe(roster,{childList:true})
  update('dm',structuredClone(mail))
  assert(!changes.takeRecords().length&&witness.isConnected,'unchanged contacts')
  assert(!held||document.activeElement===witness,'keyboard contact focus')
  update('dm',[message(1001,'dm',peers[0]),...mail])
  assert(changes.takeRecords().reduce((n,r)=>n+r.addedNodes.length,0)===1,'only affected contact refreshed')
  changes.disconnect()
  assert(near(y(witness),above)&&find('.dm-contact.active').dataset.mid===a.id,'contacts retain anchor and peer')
  assert(find('.dm-contact[data-mid="p_mail0"] .dm-dot'),'unread marker')
  S.messages.clear()
  S.me={id:'p_second',name:'新身份'};S.epoch='other'
  emit('reset')
  update('dm',[message(668,'dm',b),message(1,'dm')])
  open('dm')
  assert(!log.isConnected&&find('.dm-contact').dataset.mid===b.id&&count('.dm-message')===1,'identity and pin isolation')
  const signed=message(8,'board'),unsigned={...signed,id:9,anonymous:true,from_id:'',from_name:'匿影来信'}
  update('board',[signed,unsigned])
  open('board')
  assert(count('.letter')===1&&find('.letter').dataset.mid==='8','signed channel')
  open('anonymous_board')
  update('board',[signed,{...unsigned,ugc:{text:'匿名修订'}}])
  assert(count('.letter')===1&&find('.letter').textContent.includes('匿名修订')&&!find('.letter').textContent.includes(a.name),'anonymous correction')
  emit('closeAll')
}"""


def run():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True,
            executable_path=os.getenv('CHROME_BIN','C:/Program Files/Google/Chrome/Application/chrome.exe'),
            args=['--mute-audio','--disable-extensions','--disable-background-networking','--no-proxy-server',
                  '--host-resolver-rules=MAP * ~NOTFOUND','--disable-gpu','--disable-webgl'])
        try:
            for w,h in [(1280,720),(390,844)]:
                ctx = browser.new_context(viewport={'width':w,'height':h}, service_workers='block')
                ctx.route('**/*', virtual)
                p = ctx.new_page()
                p.on('pageerror', lambda e: errors.append(str(e)))
                p.goto('http://stage.invalid/')
                p.evaluate(CHECK)
                ctx.close()
            assert not errors,errors
        finally:
            browser.close()
    print('PASS · rolling channels, full direct history, selection, corrections, search, sharing and account reset')


if __name__=='__main__':
    run()
