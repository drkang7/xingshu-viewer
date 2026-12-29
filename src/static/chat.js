import {enclosure,signThread} from './attachment.js'
import {$,S,h,btn,bind,tag,icon,pic,on,emit,field,select,toast,plain,ugc,limit,stamp,identity,where,asset,artReady,empty,COMPANION} from './core.js'
import {channelKey,loadChannel} from './data.js'
import {play} from './scene.js'
import {createInbox} from './directView.js'
import {peerId,normalizeMessage} from './direct.js'
import {reading} from './reading.js'
const names={room:'同区',dm:'私信',board:'布告',org:'组织',anonymous_dm:'无名私信',anonymous_board:'无名布告',events:'纪事'}
let ch='room',search='',from='',selecting=false,failed=new Set(),currentId=''
const selection=new Map()
let letterReader
const source=id=>id.replace(/^anonymous_/,'')
const rows=()=>{
  if(ch==='events')return S.events
  const channel=source(ch)
  let rows=S.messages.get(channelKey(channel))||[]
  // A public snapshot can carry notices before the channel has loaded.
  // This is display-only. It never raises unread alerts or alters history.
  if(channel==='board'&&!rows.length&&Array.isArray(S.world?.board))
    rows=S.world.board.filter(Boolean).map(r=>normalizeMessage(r,S.me.id,'board'))
  if(ch.startsWith('anonymous_'))return rows.filter(r=>r.anonymous)
  return ch==='board'?rows.filter(r=>!r.anonymous):rows
}
const sender=r=>r.anonymous&&r.from_id!==S.me.id?'匿影来信':r.from_name||identity(r.actor_id||r.from_id)
const message=r=>r.ugc?ugc(r.ugc):plain(r.message||r.summary||r.kind)
const sid=r=>r.anonymous?'':r.from_id||r.actor_id
const key=r=>channelKey(ch)+'/'+r.id
const isPeer=r=>sid(r)===COMPANION
const inbox=createInbox({open,blank,selecting:()=>selecting,selected:r=>selection.has(key(r)),mark,notify:short})
function caption(r){
  return [stamp(r.at),sender(r),message(r)].join('　')
}
function tabs(){
  const nav=h('nav','tabbar')
  for(const [id,name] of Object.entries(names)){
    const label=btn((id===ch?'active ':'')+(S.unread.has(channelKey(id))?'unread':''),name,()=>choose(id))
    label.setAttribute('aria-pressed',String(id===ch))
    label.title=({room:'同区喊话',board:'全界布告栏',dm:'私信传音',org:'组织频道'})[id]||name
    nav.append(label)
  }
  return nav
}
function choose(next){
  ch=next;from='';search='';currentId=''
  if(ch==='dm'&&$('mail').hidden){open({ch});return}
  if(ch!=='dm')S.unread.delete(channelKey(ch))
  short()
  if(!$('mail').hidden)expanded()
  loadChannel(source(ch))
}
function blank(){
  if(ch==='org'&&!S.org)return '还没有可见的宗门传音'
  if(failed.has(source(ch)))return '传音暂未抵达，稍后重试'
  if(ch!=='events'&&!S.messages.has(channelKey(source(ch))))return '正在接取玉简…'
  return '此卷暂时静悄悄的'
}
function short(){
  if($('mail').hidden&&ch!=='dm')S.unread.delete(channelKey(ch))
  $('channels').replaceChildren(...tabs().childNodes)
  const mini=$('jadeMini')
  if(mini)mini.classList.toggle('has-new',S.unread.size>0)
  const bar=$('mail').querySelector('.tabbar')
  if(bar)Object.keys(names).forEach((id,i)=>bar.children[i].classList.toggle('unread',S.unread.has(channelKey(id))))
  if(ch==='dm'){
    const peers=inbox.compact()
    $('letters').replaceChildren(...peers)
    if(!peers.length)$('letters').append(h('small','quiet',blank()))
    return
  }
  const list=rows().slice(0,3)
  $('letters').replaceChildren(...list.map(r=>{
    const n=btn('line'+(isPeer(r)?' whale':''),'展开这条'+names[ch],()=>open({mid:r.id}),
      h('time','',stamp(r.at).slice(0,5)),h('b','',limit(sender(r),7)),h('span','',message(r)))
    return n
  }))
  if(!list.length)$('letters').append(h('small','quiet',blank()))
}
function actionBar(){
  const n=$('mailActions')
  if(!n)return
  n.replaceChildren(h('span','subtle',selecting?'已选 '+selection.size+' 条，可跨频道选择':'仅在此处阅览'))
  if(S.playing&&ch!=='events'&&!selecting){
    const label=ch==='dm'?'写私信':ch==='room'?'同区发言':'写'+names[ch]
    n.replaceChildren(btn('chip solid mailLaunch',label,()=>emit('compose',{channel:ch,to:ch==='dm'?inbox.peer():''})))
    if(ch==='dm'||ch==='anonymous_dm')n.append(btn('chip','游戏内未读来信',()=>emit('unreadMail'),'未读来信'))
  }
  if(selecting){
    const go=btn('chip solid','预览分享',preview,icon('share',15),'预览分享')
    go.disabled=!selection.size
    n.append(btn('chip','取消',()=>{selecting=false;selection.clear();actionBar();renderLetters(true)}),go)
  }else n.append(btn('chip','多选分享',()=>{selecting=true;actionBar();renderLetters(true)},icon('share',16),'多选分享'))
}
function mark(r,node){
  const token=key(r)
  if(selection.has(token))selection.delete(token)
  else selection.set(token,{ch,channel:channelKey(source(ch)),title:names[ch],id:r.id,who:sender(r),at:r.at,body:message(r)})
  node.classList.toggle('selected',selection.has(token))
  node.setAttribute('aria-pressed',String(selection.has(token)))
  actionBar()
}
function item(r){
  const selected=selection.has(key(r))
  const meta=h('div','letter-head',isPeer(r)?tag('关注','blue'):null,
    btn('speaker',sender(r),()=>{from=sid(r)||'';expanded()}),
    h('time','',r.at||''),h('small','','#'+r.id))
  if(ch==='events'){
    meta.append(btn('icon-btn','回放这条纪事',()=>play(r,true),icon('play',16)))
  }else if(ch==='anonymous_dm'&&!selecting){
    const receipt=signThread([r],true)
    if(receipt)meta.append(receipt)
  }else if(!selecting&&S.playing&&!r.anonymous&&!r.outgoing&&['board','room','org'].includes(ch)){
    const me=S.me.id,to=peerId(sid(r),S.demo?me:'')
    if(me&&to&&to!==me)meta.append(btn('chip','私信 '+sender(r),()=>{
      // Only open a draft under the signed-in role. No automatic send.
      if(S.playing&&S.me.id===me)emit('compose',{channel:'dm',to})
    },'私信'))
  }
  const content=h('div','quotation',message(r))
  const line=h('article','letter'+(selected?' selected':'')+(isPeer(r)?' whale':'')+(currentId===r.id?' current':''),
    meta,content,!selecting?enclosure(r,ch!=='events'):null)
  if(ch==='events'&&r.zone_id)line.append(h('small','subtle',where(r.zone_id)))
  if(selecting){
    const box=btn('box','选取此条',()=>{},icon('check',15))
    line.prepend(box)
    line.classList.add('choose')
    line.setAttribute('aria-pressed',String(selected))
    line.onclick=e=>{
      if(e.target.closest('.speaker,.icon-btn'))return
      mark(r,line)
    }
  }
  line.dataset.mid=r.id
  return line
}
function renderLetters(keep=false){
  if(ch==='dm'){inbox.render(true);return}
  const list=$('longLetters')
  if(!list)return
  const q=search.trim().toLowerCase()
  const matching=rows().filter(r=>(!from||sid(r)===from)&&(!q||caption(r).toLowerCase().includes(q)||String(r.id)===q.replace(/^#/,'')))
  const reuse=letterReader.reuse([S.epoch,S.me.id,S.playing,S.demo,S.org,COMPANION,ch,selecting])
  const entries=ch==='events'?matching.map(item):matching.map(r=>
    reuse([r,sender(r),currentId===r.id,selection.has(key(r))],()=>item(r)))
  if(!entries.length)entries.push(empty(rows().length?'未找到相符的玉简':blank()))
  letterReader.show(entries,matching[0]?.id,keep)
  if(!keep&&currentId){
    const current=list.querySelector('.letter.current')
    if(current)list.scrollTop+=current.getBoundingClientRect().top-list.getBoundingClientRect().top
    letterReader.update()
  }
}
function senderOptions(){
  const ids=new Map()
  for(const r of rows())if(sid(r))ids.set(sid(r),sender(r))
  if(from&&!ids.has(from))ids.set(from,identity(from))
  return [['','所有道友'],...[...ids].sort(([a],[b])=>Number(b===COMPANION)-Number(a===COMPANION))]
}
function expanded(){
  const mail=$('mail')
  mail.classList.toggle('dm-panel',ch==='dm')
  const foot=h('footer','actions');foot.id='mailActions'
  const header=h('div','panelTop',pic('tools7'),h('div','',h('small','','星枢观景台'),h('h2','','传音玉简')),
    btn('icon-btn close','收起玉简',()=>emit('closeAll'),icon('close')))
  if(ch==='dm'){
    letterReader=null
    mail.replaceChildren(header,tabs(),inbox.mount(currentId),foot)
    actionBar();inbox.render(false);short()
    return
  }
  inbox.release()
  const filter=field('检索正文、道号、编号',value=>{currentId='';search=value;renderLetters()},search)
  const people=select(senderOptions(),from,v=>{from=v;currentId='';renderLetters()},'按人物筛选')
  people.id='speakers'
  const tools=h('div','toolbar',filter,people)
  if(ch==='org'&&S.me.orgs?.length){
    const group=select(S.me.orgs.map(x=>[x.id,x.name]),S.org,org=>{S.org=org;choose('org')},'切换宗门')
    tools.prepend(group)
  }
  const list=h('div','scroll letters');list.id='longLetters'
  const jump=btn('letter-jump','回到最新消息',null)
  letterReader=reading(list,jump,true)
  mail.replaceChildren(header,tabs(),tools,list,jump,foot)
  actionBar();renderLetters()
}
function open({ch:next,mid='',share=false}={}){
  if($('mail').hidden)emit('closeAll')
  if(next&&Object.hasOwn(names,next))ch=next
  if(ch==='dm'&&mid&&S.messages.get('dm')?.some(r=>String(r.id)===String(mid)&&r.anonymous))ch='anonymous_dm'
  if(share)selecting=true
  currentId=mid;search='';from=''
  if(ch!=='dm')S.unread.delete(channelKey(ch))
  $('mail').hidden=false
  document.body.classList.add('reading')
  short();expanded();loadChannel(source(ch))
}
function closeModal(){
  $('modal').replaceChildren();$('modal').hidden=true
}
function close(){
  closeModal();inbox.release();letterReader=null
  document.body.classList.remove('reading')
  $('mail').hidden=true;$('mail').replaceChildren()
  currentId='';selecting=false;selection.clear()
}
function shareText(data){
  return '星枢仙界 · 传音玉简\n\n'+data.map(v=>'〔'+v.title+'〕 '+(v.at||'')+'　'+v.who+'\n'+v.body).join('\n\n')
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('已复制所选文字')}
  catch{
    const txt=h('textarea','copyText');txt.value=text;txt.readOnly=true
    $('previews').replaceChildren(txt);txt.focus();txt.select()
    toast('浏览器限制了剪贴板，请按 Ctrl + C 复制')
  }
}
function wrap(ctx,s,width){
  const out=[]
  for(const p of String(s).split('\n')){
    let line='',w=0
    for(const char of p){
      const n=ctx.measureText(char).width
      if(line&&w+n>width){out.push(line);line='';w=0}
      line+=char;w+=n
    }
    out.push(line)
  }
  return out
}
async function preview(){
  // A selected post can be corrected while another channel is open.
  // Keep the original selection order and any rows rolled out of the window.
  const data=Array.from(selection.values(),v=>{
    const source=v.ch==='events'?S.events:S.messages.get(v.channel)
    const row=source?.find(r=>String(r.id)===String(v.id))
    return row?{...v,who:sender(row),at:row.at,body:message(row)}:v
  })
  if(!data.length)return
  const list=h('div','scroll');list.id='previews'
  const sensitive=data.some(v=>['dm','org','anonymous_dm'].includes(v.ch))
  const box=h('div','shareBox',h('div','panelTop',h('h2','','玉简外传'),btn('icon-btn close','返回多选',closeModal,icon('close'))),
    h('p',sensitive?'warning':'subtle',sensitive?'含私信或宗门内容，分享前请确认对方同意。只导出所选文字与署名。':'只在本机生成，按点选顺序排版。可复制文字或分张保存。'),
    list,h('footer','actions',btn('chip','返回多选',closeModal),btn('chip solid','复制文字',()=>copy(shareText(data)),icon('copy',16),'复制文字')))
  const modal=$('modal')
  modal.hidden=false;modal.replaceChildren(box)
  modal.onclick=e=>{if(e.target===modal)closeModal()}
  const banner=await artReady('atlas')
  if(modal.hidden)return
  const ctx=document.createElement('canvas').getContext('2d')
  const fonts=['600 28px "Noto Serif SC",serif','29px "Microsoft YaHei",sans-serif']
  const groups=[];let page=[],y=204
  for(const v of data){
    ctx.font=fonts[0]
    const head=wrap(ctx,'〔'+v.title+'〕 '+(v.at||'')+'　'+v.who,892)
    ctx.font=fonts[1]
    const body=wrap(ctx,v.body,892)
    for(const [kind,arr] of [[0,head],[1,body]]){
      for(const line of arr){
        if(y>(kind===0?1500:1580)){groups.push(page);page=[];y=204}
        page.push({kind,line,y});y+=kind?46:45
      }
      y+=kind?38:5
    }
  }
  if(page.length)groups.push(page)
  let index=0
  const draw=()=>{
    const lines=groups[index],canvas=h('canvas','shareImage')
    canvas.width=1024;canvas.height=clampHeight(lines.at(-1)?.y||400)
    const c=canvas.getContext('2d')
    c.fillStyle='#09252e';c.fillRect(0,0,1024,canvas.height)
    if(banner){c.globalAlpha=.28;c.drawImage(banner,0,0,1024,580);c.globalAlpha=1}
    const shade=c.createLinearGradient(0,0,0,430)
    shade.addColorStop(0,'#08202a10');shade.addColorStop(1,'#09252e')
    c.fillStyle=shade;c.fillRect(0,0,1024,canvas.height)
    c.strokeStyle='#b9a978';c.lineWidth=1.4;c.strokeRect(25,25,974,canvas.height-50)
    c.fillStyle='#f7dfb4';c.font='52px "STKaiti",serif';c.fillText('星枢仙界 · 传音玉简',64,112)
    c.font=fonts[0];c.textAlign='right';c.fillText((index+1)+' / '+groups.length,947,108);c.textAlign='left'
    for(const l of lines){c.fillStyle=l.kind?'#fff9e8':'#97e3d5';c.font=fonts[l.kind];c.fillText(l.line,66,l.y,892)}
    const prev=btn('chip','上一张',()=>{index--;draw()}),next=btn('chip','下一张',()=>{index++;draw()})
    prev.disabled=index===0;next.disabled=index>=groups.length-1
    const save=btn('chip solid','保存此图',()=>{
      const i=index
      canvas.toBlob(blob=>{
        if(!blob){toast('图片生成失败');return}
        const a=document.createElement('a')
        a.download='星枢玉简-'+(i+1)+'.png';a.href=URL.createObjectURL(blob);a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),5000)
      })
    },icon('download',15),'保存此图')
    list.replaceChildren(h('div','pager',prev,h('small','',(index+1)+' / '+groups.length),next,save),canvas)
    list.scrollTop=0
  }
  draw()
}
function clampHeight(v){return Math.max(590,v+92)}
on('directIncoming',incoming=>inbox.incoming(incoming))
on('messages',({ch:id,failed:bad,routing})=>{
  if(id==='dm'&&!bad)inbox.recount()
  if(!routing){if(bad)failed.add(id);else failed.delete(id)}
  if(source(ch)===id&&!$('mail').hidden){
    if(ch!=='dm')S.unread.delete(channelKey(ch))
    const el=$('speakers')
    if(el&&document.activeElement!==el)el.replaceChildren(...select(senderOptions(),from,()=>{},'').childNodes)
    renderLetters(true)
  }
  short()
})
on('history',()=>{if(ch==='events'){short();if(!$('mail').hidden)renderLetters(true)}})
on('closeAll',close)
on('closeModal',closeModal)
on('mail',open)
on('openChat',()=>{if($('mail').hidden)open();else close()})
on('lookChanged',short)
on('reset',()=>{ch='room';search=from='';failed.clear();inbox.reset();close();short()})
const fold=btn('','折叠玉简',()=>document.body.classList.add('miniature'),icon('minus',16))
fold.id='foldChat'
$('expandChat').before(fold)
const restore=btn('','展开消息条',()=>document.body.classList.remove('miniature'),icon('tags',17),'玉简')
restore.id='jadeMini'
$('hud').append(restore)
$('expandChat').append(icon('expand',18))
bind('expandChat',()=>open())
$('chatActions').append(btn('text-action','检索玉简',()=>{open();$('mail').querySelector('input').focus()},icon('find',15),'检索玉简'),
  btn('text-action','多选分享',()=>open({share:true}),icon('share',15),'多选分享'))
short()

const quick=btn('text-action write-in','提笔传音',()=>emit('compose',{channel:ch==='events'?'dm':ch}),'提笔')
quick.hidden=!S.playing
$('chatActions').prepend(quick)
on('pilot',()=>{quick.hidden=!S.playing})
