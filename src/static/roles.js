import {$,S,h,btn,icon,emit,on,limit,select,row,section,toast,plain} from './core.js'
import {pilot} from './pilot.js'
import {warning,text} from './playRules.js'
import {detail} from './playUI.js'

const dialog=h('dialog','passport'), heading=h('h2'), book=h('div','passportBody')
const note=h('p','passportNote'), status=h('p','passportStatus')
const action=(name,fn,main=false)=>btn('passportBtn'+(main?' preferred':''),name,fn)
const group=(...items)=>h('div','passportGroup',...items)
const hint=(...args)=>h('p','passportHint',...args)
const formField=(title,node)=>h('label','passportField',h('span','',title),node)
const secretField=(prompt,type='password')=>{
  const n=h('input','')
  n.type=type;n.placeholder=prompt;n.spellcheck=false;n.autocomplete='off';n.setAttribute('aria-label',prompt)
  return n
}
const warn=(reason)=>{status.textContent=plain(reason?.message||reason||'操作未完成。');status.hidden=false}
const top=h('div','passportHead',h('span','pilotSeal','籍'),heading,btn('orb','关闭角色管理',close,icon('close')))
let tab='switch', busy=false, protectedCopy=false, version=0
const labels={switch:'切换角色',login:'凭证接入',register:'新建角色',vault:'本机保管',demo:'离线演练',person:'角色资料',wards:'门下角色'}
const pages=h('div','passportPages')
dialog.id='actor-switch'
dialog.setAttribute('aria-label','切换角色及管理')
dialog.append(top,note,pages,book,status)
status.setAttribute('role','status')
document.body.append(dialog)
function close(){
  if(busy)return
  if(protectedCopy)return warn('请先备份新角色的凭证。')
  dialog.close();S.rolesOpen=false;book.replaceChildren();version++
}
dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)close()})
function render(page=tab){
  if(busy||protectedCopy)return
  version++;tab=page in labels?page:'switch';status.hidden=true
  const cur=pilot.current()
  heading.textContent=labels[tab]
  note.textContent=cur?(cur.demo?'演练中 · 不会影响正式服':'正式服 · 操控中')+'　'+cur.name:'只读观战 · 接入本人的角色后才能操作'
  pages.replaceChildren(...Object.keys(labels).filter(k=>!['person','wards'].includes(k)||cur&&!cur.demo).map(k=>{
    const b=btn('passportPage',labels[k],()=>render(k))
    b.setAttribute('aria-pressed',String(tab===k))
    return b
  }))
  book.replaceChildren();book.scrollTop=0
  ;({switch:choose,login,register,vault,demo,person,wards})[tab]()
}
function open(page){
  if(dialog.open)return
  emit('closeAll');S.rolesOpen=true
  render(typeof page==='string'?page:page?.tab||'switch')
  dialog.showModal()
}
on('roles',open)
$('intro-play').onclick=()=>open('login')
if(location.hash==='#roles')open('switch')
function loading(value){
  busy=value;dialog.setAttribute('aria-busy',String(value))
  for(const b of dialog.querySelectorAll('button,input,select,textarea')){
    if(value&&!b.disabled){b.dataset.wait='';b.disabled=true}
    else if(!value&&b.dataset.wait!==undefined){delete b.dataset.wait;b.disabled=false}
  }
}
async function run(job,done){
  if(busy)return
  status.hidden=true;loading(true)
  try{
    const value=await job();loading(false)
    done?.(value)
  }catch(e){loading(false);warn(e)}
}
function useRole(r){
  try{pilot.activate(r?.id||'')}catch(e){warn(e);return false}
  close()
  if(!r)toast('已切回只读观战',1400)
  return true
}
function confirmAction(title,desc,task,done){
  const prior=tab
  const priorHeading=heading.textContent,nodes=[...book.childNodes],offset=book.scrollTop
  function restore(){
    heading.textContent=priorHeading
    book.replaceChildren(...nodes)
    book.scrollTop=offset
    status.hidden=true
  }
  heading.textContent=title
  book.replaceChildren(hint(desc),group(action('返回修改',restore),action('确认'+title,()=>run(task,done||(()=>render(prior))),true)))
  status.hidden=true
}
function actorRow(r){
  const active=pilot.current()===r
  const health=r.invalid?'需重新接入':r.look.combat?'交锋':r.look.me.body_dead?'残魂':r.look.gathering?'采集':r.look.me.cult?'打坐':'游历'
  const panel=h('div','passportRole',h('span','pilotSeal',Array.from(r.name)[0]),h('div','',h('b','',r.name),
    h('small','',[r.demo?'演练':r.linked?'同游号':r.look.me.is_owner_token?'主人权限':'真人号',r.look.me.realm,r.look.zone.name,health].filter(Boolean).join(' · ')),
    r.demo?null:h('small','',r.id)),
    action(active?'使用中':'切换',()=>useRole(r),!active))
  panel.lastChild.disabled=!!(active||r.invalid)
  if(!r.demo)panel.append(action('断开',()=>confirmAction('断开连接',r.name+' · '+r.id+' 将离开本页的操控列表，不删除加密记录。',()=>{pilot.disconnect(r.id);return true},()=>render('switch'))))
  return panel
}
function connection(){
  try{return sessionStorage.getItem('xingshu.spirit.session')||''}catch{return ''}
}
function localLink(){
  const id=connection()
  return /^[0-9a-f]{32}$/.test(id)?id:''
}
function choose(){
  const cur=pilot.current(),real=pilot.roles().filter(r=>!r.demo)
  const link=localLink()
  if(cur)book.append(action('回到只读观战',()=>useRole(null),true))
  if(real.length)book.append(...real.map(actorRow))
  if(link&&!real.some(r=>r.linked))book.append(section('已连接的同游号',hint('使用器灵同游的本人身份进入实景。进入后提交操作会影响正式服。'),
    action('以同游号亲自游玩',()=>run(()=>pilot.linked(link),useRole),true)))
  book.append(group(action('接入真人号',()=>render('login'),!cur),action('试试离线演练',()=>render('demo'))))
  if(pilot.vault.has())book.append(action('解锁已保存账号',()=>render('vault')))
  if(cur){
    book.append(group(action('行动',()=>{close();emit('play',{})},true),action('队伍指挥',()=>{close();emit('play',{tab:'team'})}),
    action('刷新近况',()=>run(()=>pilot.refresh(cur.id),()=>render('switch')))))
    if(!cur.demo)book.append(action(pilot.auto?'暂停自动刷新':'恢复实时更新',()=>{pilot.toggle();render('switch')}))
  }
  if(real.length)book.append(action('锁定真人号',()=>{
    try{pilot.lock();close()}catch(e){warn(e)}
  }))
  book.append(hint('当前角色的实景、行囊、地图与传音将一起切换。旁观与手操身份分开，切回观战后无法下达游戏指令。'))
}
function login(){
  const field=secretField('粘贴本人的游玩凭证或主人凭证')
  field.maxLength=4096
  const submit=()=>run(()=>pilot.connect(field.value),r=>{field.value='';useRole(r)})
  field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)submit()}
  const url=h('a','passportLink','游戏接入指南 ↗')
  url.href='https://xian.orzi.me/skill.md';url.rel='noreferrer noopener';url.target='_blank'
  book.append(formField('本人凭证',field),hint('平时用游玩凭证即可。绑定门下角色、调整限额等管理操作需用本人的主人凭证。'),
    hint('请到官方角色页获取凭证。默认只在当前页保存，切勿分享凭证或截图。'),url,
    group(action('接入并切换',submit,true),action('新建角色',()=>render('register'))),
    hint('正式服操作真实生效。请勿与其他客户端同时指挥同一角色。'))
  queueMicrotask(()=>field.focus())
}
function demo(){
  const preview=action('观摩七幕',()=>{close();if(!dialog.open)emit('showcase')},true)
  preview.title='双剑、白虎、炼丹、锻器、飞焰、破境与赠礼 · V 开关音景'
  const craft=action('百艺演练',()=>{close();if(!dialog.open)emit('showcase','craft')})
  craft.title='从引弓到观星 · 选幕、按 F 换视角'
  book.append(group(preview,craft),hint('无需切号。点画面暂停，点菱形看落点，按 F 换视角、V 开声。'),
    hint('以下为演练角色与示例回执，只在本页生效，无法预测正式服结果。'),...pilot.demo().map(actorRow))
  book.append(group(action('三回合斗法演练',()=>{
    const r=pilot.current()?.demo?pilot.current():pilot.demo()[0]
    if(!useRole(r))return
    pilot.startPractice(r.id)
    emit('play',{tab:'battle'})
  },true),action('重置演练',()=>{pilot.reset();render()})))
}
const genderOptions=[['unspecified','隐匿'],['female','女修'],['male','男修']]
function register(){
  const name=secretField('新道号','text'),invite=secretField('按官方要求填写邀请码')
  const gender=select(genderOptions,'unspecified',()=>{},'新角色性别')
  const kind=select([['human','真人 · 自行持有'],['ai','智能体 · 可绑定主人']],'human',()=>{},'角色类型')
  const submit=()=>{
    if(!name.value.trim())return warn('请先填写新道号。')
    const first=name.value.trim()
    confirmAction('正式注册','「'+first+'」 · '+gender.selectedOptions[0].textContent+' · '+kind.selectedOptions[0].textContent+'。将在正式服创建新道籍，请先确认游戏资格。',()=>
      pilot.register({name:first,gender:gender.value,kind:kind.value,invite_code:invite.value.trim()}),doc=>{
      invite.value=''
      protectedCopy=true
      heading.textContent='请备份新道籍'
      const ack=h('input','');ack.type='checkbox'
      const enter=action('凭证已保存，进入实景',()=>{
        if(!ack.checked)return warn('请先妥善保存新凭证。')
        protectedCopy=false
        run(()=>pilot.connect(doc.play_token),useRole)
      },true)
      const done=action('保存后关闭',()=>{if(!ack.checked)return warn('请先妥善保存新凭证。');protectedCopy=false;close()})
      book.replaceChildren(hint('仅此一次。请私下保存，不要发给任何人。'),row('角色编号',doc.actor_id))
      for(const [k,title] of [['play_token','游玩凭证'],['owner_token','主人凭证']]){
        if(!doc[k])continue
        const box=secretField(title);box.readOnly=true;box.value=doc[k]
        book.append(formField(title,box),group(action('显示或隐藏',()=>box.type=box.type==='text'?'password':'text'),
          action('复制'+title,()=>navigator.clipboard.writeText(box.value).then(()=>toast('已复制，请妥善保管'),()=>warn('浏览器拒绝复制，请手动保存。')))))
      }
      book.append(h('label','passportCheck',ack,'我已经备份全部凭证'),group(enter,done))
    })
  }
  book.append(formField('道号',name),group(formField('性别',gender),formField('身份',kind)),formField('邀请码',invite),
    hint('已有角色请用凭证接入。请勿重复注册。'),action('核对新道籍',submit,true))
}
function vault(){
  const pass=secretField('独立解锁口令 · 至少 8 位'),repeat=secretField('再次输入相同的口令')
  const exists=pilot.vault.has()
  book.append(hint('仅保存在当前浏览器的这个观景台地址下。请另行备份原始凭证。锁定会断开手操号，保留加密记录和本地收信。'),formField('口令',pass))
  if(pilot.roles().some(r=>!r.demo&&!r.linked&&r.look.me.is_owner_token))book.append(hint('当前已接入主人权限。保存账号时会一并加密保存主人凭证，仅在自己的设备上操作。'))
  if(exists)book.append(action('解锁并接入',()=>run(()=>pilot.vault.open(pass.value),useRole),true))
  if(pilot.roles().some(r=>!r.demo&&!r.linked)){
    const save=()=>run(()=>pilot.vault.save(pass.value),()=>{toast('已在本机加密保存');render('switch')})
    book.append(formField('保存时再输入一次',repeat),action(exists?'用当前账号替换记录':'保存已接入的真人号',()=>{
      if(pass.value!==repeat.value||pass.value.length<8)return warn('请填写两次相同且不少于 8 位的口令。')
      if(exists)confirmAction('替换记录','原加密记录将被当前手动接入的角色替换。',()=>pilot.vault.save(pass.value),()=>render('switch'))
      else save()
    }))
  }else if(!exists)book.append(hint('接入本人凭证后即可加密保存。'))
  if(exists)book.append(action('移除此地址的加密记录',()=>confirmAction('移除记录','仅删除本机加密备份，无法找回。',()=>pilot.vault.forget())))
}
function person(){
  const r=pilot.current()
  if(!r)return render('switch')
  const gender=select([['','保持原样'],...genderOptions],'',()=>{},'性别')
  const intuition=select([['','保持原样'],['on','开启'],['off','关闭并清空']],'',()=>{},'识海直觉')
  const memo=h('textarea','');memo.placeholder='留空不改动，请勿写入凭证或现实隐私'
  const clear=h('input','');clear.type='checkbox'
  const name=secretField('二至十八字新道号','text')
  book.append(group(formField('性别',gender),formField('识海直觉',intuition)),formField('随身玉简',memo),
    h('label','passportCheck',clear,'清空随身玉简'),action('核对资料变更',()=>{
      const body={},changes=[]
      if(gender.value){body.gender=gender.value;changes.push('性别改为'+gender.selectedOptions[0].textContent)}
      if(intuition.value){body.intuition=intuition.value==='on';changes.push(body.intuition?'开启直觉':'关闭识海并清空直觉记录')}
      if(clear.checked||memo.value.trim()){body.memo=clear.checked?'':memo.value.trim();changes.push(clear.checked?'清空玉简':'改写玉简')}
      if(!changes.length)return warn('请选择需要修改的项目。')
      confirmAction('更新资料',r.name+' · '+changes.join('、'),()=>pilot.send(r.id,'account/profile',body),()=>{toast('已收到资料回执');render('switch')})
    },true),formField('更改道号',name),action('核对更名',()=>{
      const next=name.value.trim()
      if([...next].length<2||[...next].length>18)return warn('道号限 2 至 18 字。')
      confirmAction('更改道号','「'+r.name+'」将更名为「'+next+'」。'+warning('account/rename',{}),()=>pilot.send(r.id,'account/rename',{new_name:next}),()=>render('switch'))
    }))
}
function wards(){
  const r=pilot.current()
  if(!r||r.demo)return render('switch')
  const local=version
  const hours=select([1,6,12,24,48,72,168].map(i=>[''+i,'近 '+i+' 小时']),'24',load,'门下统计范围')
  const list=h('div','passportRows')
  let latest=0
  async function load(){
    const seq=++latest
    list.replaceChildren(hint('正在收取门下简报…'))
    try{
      const data=await pilot.read(r.id,'account/wards',{hours:hours.value})
      if(version!==local||seq!==latest)return
      list.replaceChildren()
      for(const w of data.wards||[]){
        const location=[w.zone_name,w.safety==='safe'?'安全区':w.safety==='wild'?'荒野':''].filter(Boolean).join(' · ')
        const d=h('details','ward',h('summary','',w.name||w.id,'　',w.realm,' · ',location||'未公开'),
          row('角色编号',w.id),row('近况范围',(data.window_hours??hours.value)+' 小时'),
          row('今日流转',String(w.play_daily_used??'—')+' / '+(w.play_daily_limit===-1?'不限':w.play_daily_limit??'—')),
          row('见闻',w.events_count),w.in_combat?hint('交锋中'):null,w.injured_min?hint('负伤余 '+w.injured_min+' 分钟'):null)
        const letter=text(w.letter||w.letter_ugc,'')
        if(letter)d.append(hint(letter))
        for(const i of (Array.isArray(w.highlights)?w.highlights:[])){
          const excerpt=text(i?.summary||i?.text||i?.description||i,'')
          if(excerpt)d.append(hint(excerpt))
        }
        // A ward's report is separate from the managing character's inventory
        // and address book. Keep structured highlights available on demand.
        d.append(detail(null,w,'完整家书与行迹'))
        if(r.look.me.is_owner_token&&w.id){
          const n=secretField('每日灵石流转上限','number');n.min='-1';n.value=w.play_daily_limit??''
          d.append(formField('每日限额，-1 表示不限',n),action('调整每日限额',()=>{
            const limit=Number(n.value)
            if(!n.value||!Number.isSafeInteger(limit)||limit< -1)return warn('请填写有效限额。')
            confirmAction('调整限额',w.name+' · '+(limit===-1?'不限':limit+' 石／日'),()=>pilot.send(r.id,'account/limit',{target_id:w.id,limit}))
          }))
        }
        list.append(d)
      }
      if(!list.childElementCount)list.append(hint('暂无绑定角色。'))
    }catch(e){if(seq===latest&&version===local)list.replaceChildren(hint(e.message))}
  }
  book.append(hint(r.look.me.is_owner_token?'持主人凭证，可绑定门下角色并调整每日限额。指挥角色仍需分别接入。':
    '游玩凭证可查门下简报。绑定门下角色及调整每日限额需用主人凭证重新接入。'),group(hours,action('更新简报',load)),list)
  if(r.look.me.is_owner_token){
    const target=secretField('目标角色编号','text'),code=secretField('认主暗号')
    book.append(formField('绑定名下角色',target),code,action('核对绑定',()=>{
      const target_id=target.value.trim()
      if(!target_id||!code.value.trim())return warn('请填写目标与暗号。')
      confirmAction('绑定角色',r.name+' 将绑定 '+target_id,()=>pilot.send(r.id,'account/bind-owner',{target_id,code:code.value.trim()}))
    }))
  }
  if(r.look.me.can_bind_code){
    book.append(action('生成认主暗号',()=>confirmAction('生成暗号','仅向可信的主人展示此暗号。',()=>pilot.send(r.id,'account/bind-code',{}),data=>{
      const value=data.bind_code||data.code
      if(!value){render('wards');return warn('未收到认主暗号，请核对当前角色。')}
      const n=secretField('认主暗号');n.value=value;n.readOnly=true
      const copy=async value=>{
        try{await navigator.clipboard.writeText(value);toast('已复制，请妥善保管。')}
        catch{warn('浏览器拒绝复制，请手动保存。')}
      }
      book.replaceChildren(row('角色编号',r.id),hint('暗号生成后 30 分钟内有效，只交给你要绑定的主人。'),formField('认主暗号',n),
        group(action('复制编号',()=>copy(r.id)),action('复制暗号',()=>copy(n.value))),
        group(action('显示或隐藏',()=>n.type=n.type==='text'?'password':'text'),action('收起',()=>render('wards'))))
    })))
  }
  load()
}
