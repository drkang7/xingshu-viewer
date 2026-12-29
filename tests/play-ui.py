"""Headless scene & play desk regression. All browser routes, including localhost,
are intercepted in memory. Only pilot.demo() roles exist in this fresh context.
Optional: set PLAY_SNAPS to save images for visual inspection. Include --scene
for a second run through the complete unmodified application and its role picker.
Include --pickers to check the mobile field choices of all action types.
Include --roles for the mobile actor-management UI with in-memory test doubles.
"""
from pathlib import Path
from urllib.parse import urlparse
import mimetypes
import os
import re
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

STATIC = Path(__file__).resolve().parents[1] / "src" / "static"
ORIGIN = "http://127.0.0.1:19119"
SNAPS = Path(os.environ["PLAY_SNAPS"]) if os.environ.get("PLAY_SNAPS") else None
if sys.platform == "win32":
    # Also applies to the Playwright driver process.
    class QuietPopen(subprocess.Popen):
        def __init__(self, *args, **kwargs):
            kwargs["creationflags"] = kwargs.get("creationflags", 0) | subprocess.CREATE_NO_WINDOW
            super().__init__(*args, **kwargs)
    subprocess.Popen = QuietPopen

HARNESS = r"""
import {S,emit,on} from '/static/core.js'
import {pilot} from '/static/pilot.js'
import {verbs} from '/static/playRules.js'
import {pathList} from '/static/playModel.js'
import '/static/play.js'
import '/static/compose.js'
import '/static/roles.js'
const log=[],send=pilot.send.bind(pilot)
pilot.send=async (id,path,body={})=>{
  if(!pilot.roles().find(o=>o.id===id)?.demo)throw Error('offline rehearsal only')
  log.push(structuredClone({id,path,body}))
  return send(id,path,body)
}
pilot.demo()
pilot.activate('demo_1')
window.qa={pilot,S,emit,verbs,pathList,open:opts=>emit('play',opts),log}
on('play',args=>{qa.lastAction=args})
"""

def route(req):
    url = req.request.url
    if not url.startswith(ORIGIN + "/"):
        raise AssertionError("External network request")
    path = urlparse(url).path
    if path == "/":
        text = (STATIC / "index.html").read_text(encoding="utf-8")
        text = re.sub(r'<script[^>]*></script>', "", text)
        text = re.sub(r'<link[^>]+href="/static/([^"]+\.css)"[^>]*>',
                      lambda m: m[0] if (STATIC / m[1]).exists() else "", text)
        text = text.replace("</head>", """<style>
        #intro,#hud{display:none}#scene{background:url(/static/art/central_plaza.webp) center/cover}
        </style><script type="module" src="/harness.js"></script></head>""")
        return req.fulfill(status=200, content_type="text/html; charset=utf-8", body=text)
    if path == "/harness.js":
        return req.fulfill(status=200, content_type="text/javascript; charset=utf-8", body=HARNESS)
    if path.startswith("/static/"):
        obj = (STATIC / path.removeprefix('/static/')).resolve()
        if obj.is_relative_to(STATIC) and obj.is_file():
            mime = "text/javascript" if obj.suffix == ".js" else mimetypes.guess_type(obj.name)[0]
            return req.fulfill(status=200, content_type=mime, path=str(obj))
        raise AssertionError("Missing static asset: " + path)
    raise AssertionError("Unexpected non-static request: " + path)


def check_pickers(page):
    """No submissions. Exercise the native item lists, including optional fields."""
    page.set_viewport_size({"width":320, "height":660})
    stats = page.evaluate("""async()=>{
      const desk=document.querySelector('#playDesk')
      const modes=qa.pathList.flatMap(path=>{
        const [,key,opts]=qa.verbs[path]
        return (opts.length?opts:['']).map(k=>({path,body:key?{[key]:k}:{}}))
      })
      modes.push(...['sell','buy','deliver','auction','vow','bounty'].map(template=>({path:'contract',body:{template,action:'offer'}})),
        {path:'trade',body:{soul:true}},{path:'trade',body:{partner_id:'demo_2',action:'offer'}},
        {path:'trade',body:{partner_id:'npc_yun',action:'npc_buy'}})
      const questions=[],seen=new Set()
      let total=0
      const chk=(id,kind)=>{
        if (desk.dataset.view!==kind)questions.push([id,'wrong view',desk.dataset.view])
        const bad=desk.querySelector('.xp-error:not([hidden])')
        if (bad||desk.innerText.includes('该项未能展开'))questions.push([id,bad?.textContent||'failed expansion'])
        const wide=[...desk.querySelectorAll('.xp-grid,.xp-step,.xp-body,.xp-top,.xp-foot,.xp-stack,.xp-wrap,.xp-option')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2)
        if(wide.length)questions.push([id,'overflow',...wide.map(n=>n.className)])
      }
      const open=opt=>{
        qa.open(opt)
        for(const d of desk.querySelectorAll('details.xp-fold')){
          d.open=true; d.dispatchEvent(new Event('toggle'))
        }
        return [...desk.querySelectorAll('button.xp-option[aria-label^="选择"]')]
      }
      for(const o of modes){
        const id=o.path+'.'+(o.body.mode||o.body.kind||o.body.action||o.body.channel||'')
        const count=open(o).length;chk(id,'form')
        for(let i=0;i<count;i++){
          const btn=open(o)[i]
          const name=btn.getAttribute('aria-label')
          seen.add(name)
          total++
          btn.click()
          await new Promise(r=>setTimeout(r,0))
          chk(id+'.'+name,'picker')
        }
      }
      return {total,unique:seen.size,questions,sent:qa.log.length}
    }""")
    assert not stats["questions"] and stats["total"] >= 200 and stats["sent"] == 0, stats
    print("Picker flows",stats["total"],"labels",stats["unique"])
    page.set_viewport_size({"width":1360, "height":800})


def check_scene_encoding(page):
    """Object rosters + room identity decoded by the complete refresh path."""
    page.wait_for_function("window.qa?.S.initial && !qa.S.syncing")
    page.evaluate("""async()=>{
      const {refresh}=await import('/static/data.js')
      const {inside,on}=await import('/static/core.js')
      const {S,pilot}=qa,prev=pilot.resource,raw=pilot.current()
      const w={...raw.snap,actors:{p_guest:{name:'山居客'}},orgs:{org_gate:{name:'云堂'}}}
      const me={...raw.look.me,orgs:{org_gate:{title:'同门'}},qi:42,breakthrough_qi:64}
      delete me.qi_max;delete me.qi_cap
      const look={...raw.look,me,zone:{...raw.look.zone,inside:{place_id:'pl_room',kind:'room',name:'新室'}},here:{...raw.look.here,places:{pl_room:{owner:'p_guest'}},people:{p_guest:{name:'山居客'}}}}
      pilot.resource=async(path)=>path==='world'?w:path==='me'?look:prev(path)
      await refresh(true)
      if(S.org!=='org_gate'||S.me.qi!=='42/64'||S.world.orgs[0].id!=='org_gate'||S.world.actors[0].id!=='p_guest'||inside()?.name!=='新室'||inside().owner!=='p_guest')
        throw Error('Mapped scene mismatch')
      let moved=0;on('moved',()=>moved++)
      look.zone.inside='pl_room'
      await refresh(true)
      if(moved!==0||S.d.zone.inside_detail.name!=='新室')throw Error('spurious room move '+moved+' '+S.d.zone.inside_detail?.name)
      pilot.resource=prev
    }""")


def check_conduit(page):
    """An isolated in-memory battle. No account token and no requests."""
    ev=page.evaluate
    ev("""()=>{
      const r=qa.pilot.current()
      qa.before={send:qa.pilot.send,look:r.look}
      r.look=structuredClone(r.look)
      qa.pilot.startPractice(r.id)
      delete r.look.combat.drill
      r.look.me.weapon_id='it_s'
      r.look.bag.push({id:'it_s',kind:'weapon',name:'纸剑',eq:true,shape:{focus:0.24}})
      qa.pilot.send=async(id,path,body)=>{
        if(id!==r.id||path!=='fight')throw Error('Unexpected write')
        qa.fight=body
        const data={round_report:{round:1,actions:[
          {id:'p_other',focus_multiplier:33},
          {id,focus:2,receipt:{note:'借用主武导流器，余灵溢散。',focus_multiplier:1.375,borrowed_weapon_name:'纸剑',qi_overflow:0},hits:[{target:body.target_id,dominance:1.25}]}
        ]}}
        qa.emit('receipt',{id,path,body,data})
        return data
      }
      qa.open({tab:'battle'})
    }""")
    desk=page.locator('#playDesk')
    def click(name):
        desk.get_by_role('button',name=name,exact=True).click()
    click('选择引灵或整件媒介')
    desk.get_by_role('button',name=re.compile('^流通灵石')).first.click()
    click('选好了')
    assert '兵器导流' in desk.inner_text()
    click('猎妖')
    assert '引灵爆发' in desk.inner_text() and '聚束倍率' not in desk.inner_text()
    assert not ev("qa.fight")
    click('确认演练')
    page.locator('#playDesk[data-view=result]').wait_for()
    assert ev('qa.fight.with_item_id')=='@stones:1'
    labels=desk.inner_text()
    assert '×1.375' in labels and '×33' not in labels and '余灵溢散' in labels
    assert '五行相克系数' in labels and '1.25' in labels
    ev("""()=>{
      qa.emit('closeAll')
      qa.pilot.current().look=qa.before.look
      qa.pilot.send=qa.before.send
    }""")


def check_mail_aliases(page):
    """REST sender_* envelopes, late badges, signed and unsigned replies."""
    ev=page.evaluate
    ev("""async()=>{
      await import('/static/chat.js')
      qa.reload=(await import('/static/data.js')).loadChannel
      qa.aliases=ch=>({world_epoch:qa.S.epoch,messages:[
        {id:31,sender_id:'demo_2',sender_name:'来访者',ugc:{text:'来信'},unread:true,
         ...(qa.verified?{verified_owner:true,cited_evidence:{id:'ev_1',name:'补到物证'}}:{})},
        {id:32,sender_id:'demo_3',sender_name:'不应显示',anonymous:true,verified_owner:true,ugc:{text:'未署名'},unread:true,
          cited_evidence:{id:'ev_a',name:'匿名物证',from_id:'demo_3'}},
        {id:33,sender_id:'demo_1',outgoing:true,to_id:'demo_2',ugc:{text:'自己写的'}},
      ].map(m=>m.anonymous&&['dm','board'].includes(ch)?
        {...m,anonymous:undefined,channel:'anonymous_'+ch}:{...m,channel:ch})})
      qa.pilot.resource=async path=>path.startsWith('messages?')?
        qa.aliases(new URLSearchParams(path.split('?')[1]).get('channel')):null
      qa.pilot.read=async()=>qa.aliases('dm')
      qa.S.org='org_fixture'
      for (const ch of ['board','room','org','dm'])await qa.reload(ch,false)
    }""")
    mail=page.locator("#mail")
    draft=page.get_by_role("dialog",name="撰写传音")
    for channel in ("board","room","org"):
        ev("qa.emit('mail',{ch:'"+channel+"'})")
        assert mail.locator('.letter-head button[aria-label^="私信 "]').count()==1
        mail.get_by_role("button",name="私信 来访者",exact=True).click()
        assert "demo_2" in draft.locator('.draft-who').inner_text()
        draft.get_by_role("button",name="收起传音").click()
    ev("qa.emit('mail',{ch:'anonymous_board'})")
    assert not mail.locator('.letter-head button[aria-label^="私信 "]').count()
    assert "不应显示" not in mail.inner_text()
    ev("""async()=>{
      const before=qa.aliases
      qa.aliases=()=>({messages:[]})
      qa.S.messages.delete('board')
      qa.S.world.board=[{id:7,sender_id:'demo_2',sender_name:'路过',message:'快照正文'}]
      qa.emit('mail',{ch:'board'})
      await qa.reload('board',false)
      qa.aliases=before
    }""")
    assert "快照正文" in mail.inner_text()
    assert mail.get_by_role('button',name='私信 路过',exact=True).count()==1
    ev("qa.emit('mail',{ch:'dm',mid:31})")
    assert "已认证主人" not in mail.inner_text()
    ev("async()=>{qa.verified=true;await qa.reload('dm',false)}")
    assert mail.locator('.dm-meta .dm-special').count()==1
    assert "补到物证" in mail.inner_text()
    assert "不应显示" not in mail.inner_text()
    def quote(channel, mid, expected):
        ev("async ch=>{await qa.reload(ch.replace('anonymous_',''),false);qa.emit('mail',{ch})}",channel)
        row=mail.locator('[data-mid="'+str(mid)+'"] .slipEvidence').first
        row.locator("summary").click()
        row.get_by_role("button",name=re.compile("引用物证拟稿")).click()
        assert ev("qa.lastAction")=={"path":"say","body":expected}
        assert not ev("qa.log")
        ev("qa.emit('closeAll')")
    quote("org",31,dict(channel="org",target_id="org_fixture",evidence_id="ev_1"))
    quote("anonymous_board",32,dict(channel="anonymous_board",evidence_id="ev_a"))
    quote("anonymous_dm",32,dict(channel="anonymous_dm",evidence_id="ev_a"))
    ev("""()=>{
        qa.saveSend=qa.pilot.send
        qa.pilot.send=async(id,path,body)=>{qa.readAck={id,path,body}}
        qa.emit('mail',{ch:'anonymous_dm'})
    }""")
    mail.get_by_role('button',name='在游戏中标记这封来信已读').click()
    assert ev('qa.readAck')==dict(id='demo_1',path='messages/read',body=dict(ids=[32],world_epoch=ev("qa.S.epoch")))
    ev("qa.pilot.send=qa.saveSend;qa.emit('closeAll')")
    ev("qa.emit('unreadMail')")
    draft.locator(".unread-letter").first.wait_for()
    assert draft.locator(".unread-letter .dm-special").count()==1
    assert "不应显示" not in draft.inner_text()
    reply=draft.get_by_role('button',name='回复此信')
    assert reply.count()==1
    reply.click()
    assert "demo_2" in draft.locator('.draft-who').inner_text()
    draft.get_by_role("button",name="收起传音").click()
    ev("""()=>{
      qa.emit('closeAll')
      qa.S.playing=false;qa.S.guest=true
      qa.emit('mail',{ch:'board'})
    }""")
    assert not mail.locator('.letter-head button[aria-label^="私信 "]').count()
    ev("qa.emit('compose',{channel:'dm',to:'demo_2'})")
    assert not draft.is_visible()
    assert not ev('qa.log')
    ev("qa.emit('closeAll');qa.S.playing=true;qa.S.guest=false")


def check_manual_preview(page):
    """No credential, connection, backend or play action. Only test doubles."""
    ev=page.evaluate
    desk=page.locator('#playDesk')
    ev("""()=>{
        const r={...qa.pilot.current(),demo:false}
        qa.S.demo=false
        qa.calls=[]
        qa.pilot.current=()=>r
        qa.pilot.roles=()=>[r]
        qa.pilot.send=async(id,path,body)=>{
          if(!body.preview)throw Error('only preview')
          qa.calls.push({id,path,body})
          return {note:'试算回音'}
        }
        qa.open({path:'train',body:{action:'create_manual',name:'归岚',difficulty:3}})
    }""")
    assert not ev('qa.calls')
    desk.get_by_role('button',name='预演创法代价').click()
    assert '试算回音' in desk.inner_text()
    shown=ev('qa.calls')
    assert len(shown)==1
    call=shown[0]
    assert call['path']=='train' and call['body']['action']=='create_manual'
    assert call['body']['preview'] is True and call['body']['difficulty']==3
    desk.get_by_label("名称",exact=True).fill("另一册")
    assert '试算回音' not in desk.inner_text()
    assert len(ev('qa.calls'))==1
    ev("""()=>{
        const a=qa.pilot.current()
        const b=structuredClone(a)
        b.id=b.look.me.id='p_paper'
        delete b.look.bag
        b.look.more={}
        qa.queries=[]
        qa.pilot.roles=()=>[a,b]
        qa.pilot.read=async (id,path,params)=>{
            qa.queries.push({id,path,params})
            return {me:b.look.me,zone:b.look.zone,page:params.page,more:{bag:params.page===1?1:0},
                bag:[{id:'it_paper_'+params.page,name:'随行行囊'+params.page,qty:1}]}
        }
        qa.open({path:'trade',body:{action:'offer',partner_id:b.id}})
    }""")
    desk.get_by_text(re.compile('^希望收到')).first.click()
    desk.get_by_role('button',name='选择索取物品').click()
    for n in (1,2):
        desk.get_by_role('button',name='随行行囊'+str(n)).first.click()
        if n==1:
            desk.get_by_role('button',name='下一批物品').click()
    assert ev("qa.queries")==[dict(id="p_paper",path="look",params={"all":1,"page":n}) for n in (1,2)]
    assert len(ev('qa.calls'))==1
    ev("qa.emit('closeAll')")


def check_roles(page):
    """Actor manager with entirely synthetic responses. No secrets, no registration,
    no account connections and no persistent vault. Called in a disposable page.
    """
    ev=page.evaluate
    page.set_viewport_size({"width":350,"height":760})
    role=page.locator('#actor-switch')
    def tap(label):
        role.get_by_role('button',name=label,exact=True).click()
    ev("""()=> {
      const actor={id:'p_fixture',name:'样本',demo:false,look:{me:{can_bind_code:true,is_owner_token:true},zone:{name:'纸上'}}}
      qa.synthetic=[]
      Object.assign(qa.pilot,{
        current:()=>actor,
        roles:()=>[actor],
        register:async()=>({actor_id:'p_pending',play_token:'纸样一',owner_token:'纸样二'}),
        connect:()=>{throw new Error('No actual account')},
        read:async()=>({wards:[{id:'p_fixture_2',name:'试验',realm:'青云',events_count:1,zone_name:'书页',play_daily_limit:99,
          letter:{text:'纸上家书'},highlights:['<b id=hijacked>文字</b>',{description:'纸上行迹'}],memo_preview_ugc:{text:'不应展示'}}]}),
        send:async(id,path,body)=>{qa.synthetic.push({id,path,body});return{code:'纸样'}},
        vault:{has:()=>true,save:async()=>{qa.saved=true}}
      })
      qa.emit('roles')
    }""")
    tap('凭证接入')
    assert "主人凭证" in role.inner_text()
    tap('门下角色')
    role.get_by_text('试验',exact=False).first.click()
    assert '纸上家书' in role.inner_text() and '纸上行迹' in role.inner_text()
    role.get_by_text('完整家书与行迹',exact=True).click()
    assert '不应展示' not in role.inner_text()
    assert not page.locator('#hijacked').count()
    role.get_by_placeholder('每日灵石流转上限').fill('100')
    tap('调整每日限额')
    tap('确认调整限额')
    assert ev("qa.synthetic.at(-1).body.limit")==100
    role.get_by_placeholder('目标角色编号').fill('p_fixture_2')
    role.get_by_placeholder('认主暗号').fill('示例')
    tap('核对绑定')
    tap('确认绑定角色')
    assert ev("qa.synthetic.at(-1).body.target_id")=='p_fixture_2'
    tap('生成认主暗号')
    tap('确认生成暗号')
    assert role.get_by_placeholder('认主暗号').input_value()=='纸样'
    assert role.get_by_placeholder('认主暗号').get_attribute("type")=="password"
    assert "30 分钟" in role.inner_text()
    assert role.get_by_role("button",name="复制暗号").count()==1
    tap('显示或隐藏')
    assert role.get_by_placeholder('认主暗号').get_attribute("type")=="text"
    tap('收起')
    tap('角色资料')
    role.get_by_placeholder('二至十八字新道号').fill('手卷')
    tap('核对更名')
    assert "200 石" in role.inner_text() and "7 天" in role.inner_text()
    tap('返回修改')
    assert role.get_by_placeholder('二至十八字新道号').input_value()=='手卷'
    tap('核对更名')
    tap('确认更改道号')
    assert ev("qa.synthetic.at(-1).body.new_name")=='手卷'
    tap('角色资料')
    role.get_by_label('清空随身玉简').check()
    tap('核对资料变更')
    tap('确认更新资料')
    assert ev("qa.synthetic.at(-1).body.memo")==''
    tap('本机保管')
    role.get_by_placeholder('独立解锁口令').fill('仅作测试临时占位')
    role.get_by_placeholder('再次输入相同的口令').fill('仅作测试临时占位')
    tap('用当前账号替换记录')
    tap('确认替换记录')
    assert ev('qa.saved')
    tap('新建角色')
    role.get_by_placeholder('新道号',exact=True).fill('纸样')
    tap('核对新道籍')
    tap('确认正式注册')
    page.keyboard.press('Escape')
    assert role.is_visible() and '请先备份' in role.inner_text()
    role.get_by_label('我已经备份全部凭证').check()
    tap('保存后关闭')
    assert not role.is_visible()
    assert not ev("qa.log")


def check(page, roles_only=False):
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
    def serve(req):
        try:
            route(req)
        except Exception as e:
            errors.append(str(e))
            req.abort()
    page.route("**/*", serve)
    page.goto(ORIGIN)
    desk = page.locator("#playDesk")
    assert not errors, errors
    page.wait_for_function("window.qa?.S.me.id==='demo_1'")
    if roles_only:
        if roles_only=='combat':
            check_conduit(page)
        elif roles_only=='manual':
            check_manual_preview(page)
        elif roles_only=='mapped':
            check_scene_encoding(page)
        else:
            check_mail_aliases(page)
            check_roles(page)
        assert not errors, errors
        return
    if "--pickers" in sys.argv:
        check_pickers(page)
    ev = page.evaluate
    def opened(**kwargs):
        ev("opts=>qa.open(opts)", kwargs)
        desk.wait_for(state="visible")
        clean()
    def view(kind):
        page.locator("#playDesk[data-view='"+kind+"']").wait_for(state="visible")
        clean()
    def clean():
        assert not errors, errors
        assert not desk.locator(".xp-error:visible").count(), desk.inner_text()
    def button(name):
        return desk.get_by_role('button', name=name, exact=isinstance(name,str))
    def click(name):
        if name=="确认演练":
            consent=desk.get_by_label("已核对角色、目标和后果")
            if consent.count():
                assert button(name).is_disabled()
                consent.check()
        button(name).click()
        clean()
    def snap(name):
        if SNAPS:
            SNAPS.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=str(SNAPS/(name+".png")), animations="disabled",timeout=15000)
    def no_overflow():
        overflow = desk.evaluate("""el=>[el,...el.querySelectorAll('.xp-body,.xp-top,.xp-foot,.xp-target,.xp-step,.xp-chosen,.xp-wrap,.xp-grid,.xp-stack,.xp-option')]
        .filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2)
        .map(n=>[n.className,n.scrollWidth,n.clientWidth])""")
        assert not overflow, overflow
    def logs():
        return ev("qa.log")
    try:
        opened()
        view("home")
        no_overflow()
        snap("home")
        page.keyboard.press("/")
        view("search")
        action_search=desk.get_by_role("searchbox")
        action_search.fill("疗伤")
        no_overflow()
        click("面交 · 渡气疗伤")
        view("form")
        assert "渡气" in desk.inner_text()
        click("返回上层")
        view("search")
        assert action_search.input_value()=="疗伤"
        action_search.fill("地契")
        snap("actions")
        click("全部行动")
        click("查看伤势与状态")
        view("health")
        click("完整资料")
        view("lookup")
        assert button("进一步探查").is_visible()
        click("完整观测")
        click("选择观测对象")
        view("picker")
        click("返回")
        view("lookup")
        click("收起行动")
        assert not ev("qa.S.playOpen")
        opened(path="make",body={"mode":"brew"})
        view("form")
        snap("brew")
        click("选择材料")
        view("picker")
        search=desk.get_by_role("searchbox")
        search.fill("聚灵")
        assert not button("灵矿石").count()
        search.clear()
        click(re.compile("^聚灵草"))
        click(re.compile("增加聚灵草.*用量"))
        snap("herbs")
        no_overflow()
        click("选好了")
        click("文火")
        click("存方")
        click("方笺 · 1")
        view("recipes")
        click(re.compile("^炼丹.*文火.*1 批"))
        view("form")
        assert "聚灵草" in desk.inner_text()
        snap("selected-brew")
        click("核对操作")
        view("review")
        assert logs()==[]
        snap("brew-review")
        click("确认演练")
        view("result")
        snap("brew-result")
        assert "聚灵草 × 2" in desk.inner_text() and "文火" in desk.inner_text(), desk.inner_text()
        write=logs()[-1]
        assert write['path']=='make' and write['body']['fire_mode']=='low' and write['body']['mats']=={'it_spirit_herb':2}
        opened(path="make",body={"mode":"forge","mats":{"it_jade":1},"fire_mode":"high"})
        click("行动推演")
        view("plan")
        click("开始推演")
        click("带入炼器")
        view("form")
        assert button("炼器").get_attribute("aria-pressed")=="true"
        assert "玉" in desk.inner_text() and button("武火").get_attribute("aria-pressed")=="true"
        assert len(logs())==1
        opened(path="move", body={"dest":"lingxi_town"})
        click("核对行程")
        view("review")
        assert len(logs())==2 and logs()[-1]["body"].get("preview") is True
        snap("route")
        click("返回调整")
        assert len(logs())==2
        opened(path="trade",body={"action":"npc_buy","partner_id":"npc_yun"})
        click("选择商品")
        click(re.compile("灵茶叶"))
        click("核对操作")
        view("review")
        snap("buy")
        click("确认演练")
        view("result")
        assert logs()[-1]["path"]=="trade" and logs()[-1]["body"]["expected_unit"]>0
        assert "核对单价" in desk.inner_text()
        opened(tab="market")
        template=desk.get_by_label("契约筛选")
        template.select_option("auction")
        button(re.compile("破妄符")).first.wait_for()
        assert not button(re.compile("聚灵草")).count()
        click(re.compile("破妄符"))
        view("target")
        assert button("竞价").count()==1 and button("撤销").count()==0
        click("核算契约")
        view("plan")
        opened(tab="market")
        desk.get_by_label("挂牌地域").select_option("lingxi_town")
        desk.get_by_text("本批 0 项").wait_for()
        opened(tab="shop",target={"id":"npc_yun","kind":"shop","name":"云游子"})
        click(re.compile("灵茶叶"))
        view("form")
        opened(tab="estate")
        snap("estate")
        click("买下地契")
        click("核对操作")
        view("review")
        snap("deed")
        click("确认演练")
        view("result")
        assert logs()[-1]["body"]["kind"]=="plot"
        opened(tab="battle")
        click("演练一场")
        snap("bout")
        click("用物")
        click(re.compile("^回元丹"))
        click("招式")
        for number in range(1,4):
            view("battle")
            assert "第 "+str(number)+" 轮" in desk.inner_text()
            click("清风剑诀")
            click("3")
            if number==1:
                snap("fight")
                no_overflow()
            click("猎妖")
            view("review")
            click("确认演练")
            view("result")
            assert logs()[-1]["body"]["focus"]==3
            if number<3:
                click("查看战况")
        opened(tab="report")
        snap("battle-report")
        assert "霜狼皮" in desk.inner_text()
        opened(tab="team")
        click("全部选取")
        click("预览指令 · 3 人")
        confirm=button("确认下令 · 3 人")
        confirm.wait_for(state="visible")
        assert confirm.is_disabled()
        snap("team")
        desk.get_by_label("已核对各角色、目标和代价").check()
        writes=len(logs())
        confirm.click()
        button("返回指挥").wait_for(state="visible")
        snap("team-result")
        assert len(logs())==writes+3
        ev("qa.pilot.activate('demo_2')")
        page.wait_for_function("qa.S.me.id==='demo_2'")
        assert not ev("qa.S.playOpen")
        opened(tab="report")
        assert "霜狼皮" not in desk.inner_text() and "1 份回执" in desk.inner_text()
        ev("qa.pilot.activate('demo_1')")
        page.wait_for_function("qa.S.me.id==='demo_1'")
        opened(tab="report")
        assert "霜狼皮" in desk.inner_text()
        writes=len(logs())
        # All command groups and templates, initialized without a single send.
        modes=ev("""()=>qa.pathList.flatMap(path=>{
          const [,key,opts]=qa.verbs[path]
          return (opts.length?opts:['']).map(k=>({path,body:key?{[key]:k}:{}}))
        })""")
        assert len(modes)==82
        for choice in modes:
            opened(**choice)
            view("form")
            no_overflow()
        assert len(logs())==writes
        opened(path="say",body={"channel":"dm","target_id":"demo_2","text":"合成消息"})
        click("演练发送")
        view("result")
        assert len(logs())==writes+1 and logs()[-1]["body"]["target_id"]=="demo_2"
        writes+=1
        for width,height in [(390,844),(320,660),(844,390)]:
            page.set_viewport_size({"width":width,"height":height})
            opened()
            snap("home-"+str(width))
            no_overflow()
            opened(path="make",body={"mode":"brew"})
            click("选择材料")
            click(re.compile("^聚灵草"))
            snap("mats-"+str(width))
            no_overflow()
            for key in ('team','market','estate','battle','report','plan','lookup','health','search'):
                opened(tab=key)
                no_overflow()
        opened(target={'id':'p_markup','name':'<img src=x onerror=window.injection=1>'})
        assert "<img" in desk.inner_text() and not ev("window.injection")
        assert len(logs())==writes
        # A phone receipt must leave at least half the stage visible. Repeating
        # an action prepares current confirmation but commits no second action.
        page.set_viewport_size({"width":390,"height":844})
        opened(path="make",body={"mode":"brew","mats":{"it_spirit_herb":1}})
        click("核对操作")
        view("review")
        click("确认演练")
        writes+=1
        view("result")
        receipt=button("展开行动回执")
        receipt.wait_for()
        snap("phone-receipt")
        assert desk.bounding_box()["height"]<844/2
        click("展开行动回执")
        click("折起回执")
        assert desk.bounding_box()["height"]<844/2
        click("沿方再制")
        view("review")
        assert len(logs())==writes and "聚灵草" in desk.inner_text()
        opened(tab="battle")
        click("演练一场")
        click("猎妖")
        click("确认演练")
        view("result")
        writes+=1
        snap("phone-bout")
        click("续招核对")
        view("review")
        assert len(logs())==writes and "第 2 轮" in desk.inner_text()
        click("返回调整")
        click("查看战况")
        click("退出演练交锋")
        for title,action,stage in [("双剑问道","切磋","duel"),("丹凤朝阳","切磋","phoenix"),("白虎截道","猎妖","tiger")]:
            opened(tab="battle")
            click(title)
            click(action)
            click("确认演练")
            view("result")
            writes+=1
            assert desk.bounding_box()["height"]<422
            click("展开行动回执")
            assert button("重演本轮").is_visible()
            assert title in desk.inner_text()
            assert ev("qa.pilot.current().look.last_round.showcase")==stage
            click("查看战况")
            click("退出演练交锋")
            no_overflow()
        assert len(logs())==writes
        # Location-bound drafts cannot follow the actor from a closed room into
        # the open, including the advanced message path. Nothing is submitted.
        click("收起行动")
        compose=page.get_by_role("dialog",name="撰写传音")
        body=compose.get_by_label("传音正文")
        ev("qa.emit('compose',{channel:'room'})")
        body.fill("旧位置的草稿")
        ev("qa.S.d.zone.inside='pl_cloud'")
        for name in ("发送同区","群发、引用物证与更多传音选项"):
            compose.get_by_role("button",name=name).click()
            assert "原处草稿已保留" in compose.inner_text()
            assert len(logs())==writes
        compose.get_by_role("button",name="收起传音").click()
        ev("qa.emit('compose',{channel:'room'})")
        assert body.input_value()==""
        body.fill("室内草稿")
        compose.get_by_role("button",name="收起传音").click()
        ev("qa.S.d.zone.inside={id:'pl_cloud',name:'同一处场所'};qa.emit('compose',{channel:'room'})")
        assert body.input_value()=="室内草稿"
        compose.get_by_role("button",name="收起传音").click()
        ev("delete qa.S.d.zone.inside;qa.emit('compose',{channel:'room'})")
        assert body.input_value()=="旧位置的草稿"
        compose.get_by_role("button",name="收起传音").click()
        # A real-role row is just a display fixture, without a network login.
        # The lock must remain available while viewing a rehearsal.
        ev("""()=>{
          qa.originalRoles=qa.pilot.roles
          qa.originalLock=qa.pilot.lock
          qa.pilot.roles=()=>[...qa.originalRoles(),{id:'p_local',name:'样本',demo:false,look:{me:{},zone:{name:'纸上'}}}]
          qa.pilot.lock=()=>{qa.locked=true}
          qa.emit('roles')
        }""")
        ev("qa.pilot.current().busy=true")
        page.get_by_role("button",name="回到只读观战").click()
        assert "请先等本次操作返回" in page.locator("#actor-switch").inner_text()
        ev("qa.pilot.current().busy=false")
        page.get_by_role("button",name="锁定真人号").click()
        assert ev("qa.locked")
        ev("()=>{qa.pilot.roles=qa.originalRoles;qa.pilot.lock=qa.originalLock}")
        assert ev("qa.S.playing && qa.pilot.current()?.demo")
        # The message picker must find the other synthetic actors, and sending
        # stays local even when the real UI and pilot implementation are used.
        ev("qa.emit('compose',{channel:'dm'})")
        compose.get_by_label("收信人").fill("demo_2")
        compose.get_by_role("button",name=re.compile("demo_2")).click()
        body.fill("演练伙伴")
        compose.get_by_role("button",name="发送私信").click()
        compose.wait_for(state='hidden')
        writes+=1
        assert logs()[-1]["body"]["target_id"]=="demo_2"
        assert ev("qa.originalRoles().find(r=>r.id==='demo_2').look.demoLetters.some(m=>m.ugc?.text==='演练伙伴')")
        assert len(logs())==writes
        # Interrupted coordination must not submit the remaining actors.
        ev("""()=>{
          const send=qa.pilot.send
          qa.pilot.send=async(...args)=>{
            const data=await send(...args)
            return await new Promise(resolve=>qa.release=()=>resolve(data))
          }
        }""")
        opened(tab="team")
        click("全部选取")
        click("预览指令 · 3 人")
        desk.get_by_label("已核对各角色、目标和代价").check()
        click("确认下令 · 3 人")
        click("停止余下指令")
        ev("qa.release()")
        button("返回指挥").wait_for()
        assert len(logs())==writes+1
        # Locked or observing views must have no path to the rehearsed role.
        ev("qa.S.playing=false")
        opened(path="make",body={"mode":"brew"})
        assert button("接入本人角色").is_visible()
        assert not button("核对操作").count()
        assert len(logs())==writes+1

        # Exercise explicit consent and transport errors without even using a
        # credential. Every role and route here is a local fixture. No POST.
        ev("""()=>{
          const a=qa.pilot.current()
          qa.dummy={id:a.id,name:a.name,snap:structuredClone(a.snap),look:structuredClone(a.look),demo:false}
          qa.dummy.look.me.spirit_vessel={item_id:'it_example',holder_type:'actor',holder_id:'p_test',zone_id:a.look.zone.id}
          qa.pilot.current=()=>qa.dummy
          qa.pilot.roles=()=>[qa.dummy]
          qa.S.playing=true;qa.S.demo=false
          qa.requests=[]
          qa.pilot.read=async(id,path,params)=>{
            if(id!==qa.dummy.id||path!=='look')throw Error('unknown fixture request')
            const result=structuredClone(qa.dummy.look)
            result.me.spirit_vessel.holder_id='p_different'
            return result
          }
          qa.pilot.send=async(id,path,body)=>{
            qa.requests.push([id,path,body])
            throw Object.assign(Error('模拟未收到结果'),{uncertain:true})
          }
        }""")
        opened(path="move",body={"dest":"out"})
        click("核对行程")
        view("review")
        confirm=button("确认执行")
        assert confirm.is_disabled() and "自行离器" in desk.inner_text()
        desk.get_by_label("已核对角色、目标和后果").check()
        confirm.click()
        view("result")
        assert "持有者" in desk.inner_text() and not ev("qa.requests.length")
        ev("delete qa.dummy.look.me.spirit_vessel")
        opened(path="make",body={"mode":"brew","mats":{"it_spirit_herb":1}})
        click("核对操作")
        view("review")
        click("确认执行")
        view("result")
        assert ev("qa.requests.length")==1 and "待核对" in desk.inner_text()
        assert button("刷新现况").is_visible() and not button("沿方再制").count()
    except Exception:
        print("Visible action desk:\n",desk.inner_text() if desk.count() else "missing")
        print("Errors",errors)
        raise
    assert not errors, errors

def check_scene(p):
    """Real index and runtime, no harness, no direct action calls. The only
    non-static dependency is the in-memory guest view before switching to
    pilot's three-role drill. Exercise the same controls a player taps.
    """
    world = {'world_epoch':'standalone', 'zones':{
        'central_plaza':{'id':'central_plaza','name':'星枢广场','safety':'safe','neighbors':[]}},
        'actors':[], 'events':[], 'orgs':[], 'places':[], 'pools':[]}
    p.set_default_timeout(12000)
    errors = []
    def serve(req):
        url = req.request.url
        path = urlparse(url).path
        try:
            if not url.startswith(ORIGIN+'/') or req.request.method != 'GET':
                raise AssertionError("Unexpected request: "+path)
            if path.startswith('/static/'):
                return route(req)
            if path == '/':
                return req.fulfill(status=200, content_type="text/html; charset=utf-8", path=str(STATIC/'index.html'))
            if path == '/api/health':
                return req.fulfill(status=200, json={'ok':True, 'guest':True})
            if path == '/api/world':
                return req.fulfill(status=200, json={'ok':True, 'data':world, 'observed_at':int(time.time())})
            return req.fulfill(status=200, json={'ok':False, 'enabled':False, 'error':'offline', 'data':[]})
        except Exception as e:
            errors.append(str(e))
            req.abort()
    p.route('**/*', serve)
    p.on('pageerror', lambda e:errors.append(e.stack or str(e)))
    desk = p.locator('#playDesk')
    def click(name,scope=desk):
        scope.get_by_role('button', name=name, exact=isinstance(name,str)).click()
    def snap(name):
        if SNAPS:
            SNAPS.mkdir(exist_ok=True, parents=True)
            p.screenshot(path=str(SNAPS/('integrated-'+name+'.png')), animations='disabled', timeout=15000)
    def view(kind):
        p.locator('#playDesk[data-view='+kind+']').wait_for(state='visible')
        assert not errors, errors
    try:
        p.goto(ORIGIN)
        p.evaluate("async()=>{window.viewState=(await import('/static/core.js')).S}")
        p.wait_for_selector('#intro',state='hidden')
        p.locator('#actor-entry').click()
        click('离线演练',p)
        click('三回合斗法演练',p)
        p.wait_for_function("viewState.me.id==='demo_1' && viewState.demo && viewState.playing")
        view('battle')
        assert not p.locator('dialog.wardrobe[open]').count()
        click('清风剑诀')
        click('3')
        click('猎妖')
        view('review')
        click('确认演练')
        view('result')
        p.wait_for_timeout(750)
        snap('bout')
        assert desk.bounding_box()['height'] < 422
        assert p.locator('#place').is_hidden()
        click('续招核对')
        view('review')
        assert '第 2 轮' in desk.inner_text()
        click('返回调整')
        click('查看战况')
        click('退出演练交锋')
        p.wait_for_function("!viewState.d.combat")
        p.set_viewport_size({'width':1360,'height':800})
        snap('drills')
        for title,action,key in [('双剑问道','切磋','duel'),('丹凤朝阳','切磋','fire'),('白虎截道','猎妖','tiger')]:
            click(title)
            p.wait_for_function("!!viewState.d.combat?.showcase")
            click(action)
            view('review')
            click('确认演练')
            view('result')
            p.wait_for_timeout(650)
            snap('show-'+key)
            assert title in desk.inner_text()
            if key=='duel':
                click('重演本轮')
                p.wait_for_selector('body.watching')
                assert desk.is_hidden()
                assert p.evaluate('viewState.d.combat.round')==2
                p.wait_for_timeout(720)
                snap('replay')
                p.evaluate("async()=>{(await import('/static/core.js')).emit('play',{tab:'battle'})}")
                view('battle')
            else:
                click('查看战况')
            click('退出演练交锋')
            p.wait_for_function("!viewState.d.combat")
        click('收起行动')
        p.locator('#action-entry').click()
        view('home')
        snap('home')
        click('造物')
        view('form')
        click('炼丹')
        click("选择材料")
        click(re.compile("^聚灵草"))
        click(re.compile("增加聚灵草.*用量"))
        click('选好了')
        click('文火')
        snap('craft')
        click('核对操作')
        view('review')
        click('确认演练')
        view('result')
        p.wait_for_timeout(700)
        snap('alchemy')
        click('沿方再制')
        view('review')
        assert '聚灵草' in desk.inner_text()
        click('返回调整')
        click('收起')
        assert desk.is_hidden() and p.locator('#nav').is_visible()
        assert not errors, errors
    except Exception:
        print('Errors',errors)
        snap('fail')
        raise


def main():
    with sync_playwright() as pw:
        options = dict(headless=True, args=["--disable-background-networking","--disable-gpu","--no-first-run"])
        chrome = Path(os.environ.get("CHROME_BIN",r"C:\Program Files\Google\Chrome\Application\chrome.exe"))
        if chrome.is_file():
            options["executable_path"] = str(chrome)
        browser = pw.chromium.launch(**options)
        try:
            ctx = browser.new_context(service_workers="block", viewport={"width":1360, "height":800}, reduced_motion="reduce")
            if "--roles" in sys.argv:
                check(ctx.new_page(),roles_only='mapped')
                check(ctx.new_page(),roles_only='manual')
                check(ctx.new_page(),roles_only='combat')
                check(ctx.new_page(),roles_only='mail')
            check(ctx.new_page())
            ctx.close()
            if "--scene" in sys.argv:
                check_scene(browser.new_page(viewport={"width":390,"height":844}, service_workers="block"))
            print("PASS")
        finally:
            browser.close()
if __name__ == "__main__":
    main()
