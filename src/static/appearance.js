import {$,S,h,btn,icon,pic,head,on,emit,limit,toast,look,COMPANION,setLook,identity,select} from './core.js'

const styles=[['maple','丹枫'],['pine','松岚'],['people0','行者'],['people1','听雨'],['adepts2','赤甲'],['visitors3','照影'],['veil','无相']]
const known=k=>styles.some(([art])=>k===art)
const valid=id=>typeof id==='string'&&/^p_[A-Za-z0-9_-]{1,60}$/.test(id)&&id!==S.me.id
let key='',prefs,first=false
const dialog=h('dialog','wardrobe')
dialog.setAttribute('aria-label','观景装扮')
document.body.append(dialog)

function target(mode){
  const peer=mode==='guard'?S.me.guarding:mode
  return valid(peer)?peer:''
}
function apply(){
  setLook(prefs.self,prefs.friend,target(prefs.follow))
  $('face').querySelector('img').replaceWith(head())
  emit('lookChanged')
}
function sync(){
  if(!S.me.id||S.guest)return
  $('costume').hidden=false
  const current='xingshu.style.v1.'+S.me.id
  if(current!==key){
    key=current
    let data
    try{data=JSON.parse(localStorage.getItem(key))}catch{}
    // Retired IDs and invalid preferences fall back to the new public cast.
    first=!known(data?.self)
    prefs={self:known(data?.self)?data.self:S.me.gender==='female'?'maple':'pine',
      friend:known(data?.friend)?data.friend:((known(data?.self)?data.self==='pine':S.me.gender!=='female')?'maple':'pine'),
      follow:valid(data?.follow)||data?.follow==='off'?data.follow:'guard'}
    apply()
  }else if((target(prefs.follow)||'!none')!==COMPANION)apply()
  if(S.initial&&first){
    first=false
    if(!S.demo&&!S.playOpen&&!S.d?.combat&&!document.querySelector('dialog[open]'))open()
  }
}
function open(){
  if(dialog.open||!prefs||!S.me.id)return
  emit('closeAll')
  const draft={...prefs}
  let tab='self'
  const eyebrow=h('span','lookNote','星 枢 仙 界　 /　 观 景 装 扮')
  const caption=h('h2','','选择画中身影')
  const text=h('p','','无相以面具和兜帽隐去性别特征。仅本机可见，不改变游戏角色或关系。')
  const mine=btn('','我的形象',()=>render('self'),'我的形象')
  const theirs=btn('','关注道友',()=>render('friend'),'关注道友')
  const tabs=h('div','lookTabs',mine,theirs)
  const options=h('div','lookGrid')
  const hint=h('p','lookHint')
  const menu=h('div','lookPeer')
  const names=new Map()
  for(const [id,name] of S.names)if(valid(id))names.set(id,name)
  for(const id of [S.me.guarding,draft.follow])if(valid(id))names.set(id,identity(id))
  const choose=select([['guard','跟随守护对象'+(valid(S.me.guarding)?' · '+limit(identity(S.me.guarding),12):' · 暂无')],
    ['off','不关注道友'],...Array.from(names,([id,name])=>[id,limit(name,14)+' · '+id]),['custom','手动填写道友 ID']],draft.follow,
    val=>{draft.follow=val;custom.hidden=val!=='custom';if(!custom.hidden)custom.focus();update()},'关注对象')
  const custom=h('input','search')
  custom.hidden=true;custom.maxLength=62;custom.autocomplete='off'
  custom.placeholder='道友 ID，以 p_ 开头';custom.setAttribute('aria-label','道友 ID')
  custom.addEventListener('input',()=>update())
  menu.append(choose,custom)
  const who=()=>draft.follow==='custom'?custom.value.trim():draft.follow
  const cancel=btn('lookCancel','取消选择',()=>dialog.close(),'暂不更改')
  const confirm=btn('lookSave','保存装扮',()=>{
    if(draft.follow==='custom'&&!valid(who()))return
    prefs={...draft,follow:who()}
    let saved=true
    try{localStorage.setItem(key,JSON.stringify(prefs))}catch{saved=false}
    apply()
    dialog.close()
    toast(saved?'已保存到本机 · 点头像可再调整':'浏览器未开放存储，本次选择仅在当前页有效')
  },'入画',icon('forward',17))
  function update(){
    confirm.disabled=draft.follow==='custom'&&!valid(who())
    const peer=target(who())
    hint.textContent=confirm.disabled?'请填写其他修士的完整 ID。':tab==='self'?'当前道籍　'+limit(S.me.name,18)+'　·　'+S.me.id:
      peer?'同区时突出显示「'+limit(identity(peer),15)+'」，并在玉简中高亮。':'道友未选定时，实景与绘卷只显示本人的专属形象。'
    for(const [i,b] of [...options.children].entries())b.setAttribute('aria-pressed',String(styles[i][0]===draft[tab]))
  }
  function render(next){
    tab=next
    mine.setAttribute('aria-pressed',String(tab==='self'))
    theirs.setAttribute('aria-pressed',String(tab==='friend'))
    menu.hidden=tab!=='friend'
    options.replaceChildren(...styles.map(([art,name])=>{
      const item=btn('lookTile',name,()=>{draft[tab]=art;update()},pic(art),h('span','',name),icon('check',15))
      item.dataset.art=art
      return item
    }))
    update()
  }
  dialog.replaceChildren(eyebrow,caption,text,tabs,menu,options,h('div','lookFoot',hint,cancel,confirm))
  render('self')
  dialog.showModal()
}
dialog.addEventListener('keydown',e=>e.stopPropagation())
$('costume').addEventListener('click',open)
on('wardrobe',open)
on('me',sync)
on('ready',sync)
on('reset',()=>{dialog.close();prefs=null;key='';first=false;$('costume').hidden=true})
