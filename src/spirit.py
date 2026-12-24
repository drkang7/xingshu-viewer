"""Optional personal controls. The holder is read from the current vessel."""
import collections
import hashlib
import json
import re
import secrets
import threading
import time
import unicodedata
from urllib import request, parse, error

from server import ORIGIN, secure_opener, LABELS

KEY=re.compile(r'[\w.-]{1,64}',re.ASCII)
PRIVATE=re.compile(r'(?i)(?:ply_|own_|xingshu-|bearer\s+)[\w./+=~-]{5,}|(?:play_token|owner_token|invite\.local|authorization|api_key|password)')
ACTIONS={"rebirth":"/api/train","say":"/api/say","impart":"/api/train","leave":"/api/move","seize":"/api/fight","return":"/api/use"}
RISK={"rebirth":"残魂转世","impart":"传法","leave":"离器","seize":"夺舍","return":"寄入"}
class Problem(Exception):
    pass

def check(condition,message="请求格式有误"):
    if not condition:raise Problem(message)

def ident(v,prefix=""):
    return v if type(v) is str and v.startswith(prefix) and KEY.fullmatch(v) and not PRIVATE.search(v) else ""

def num(n):
    return n if type(n) in (int,float) and abs(n)<1e12 else None

def text(s,n=80):
    if not isinstance(s,str):return ""
    s=PRIVATE.sub("•••",LABELS.sub("•••",s[:6000]))
    return "".join(c for c in s if c=="\n" or not unicodedata.category(c).startswith("C"))[:n]

def ugc(data):
    if isinstance(data,dict):data=data.get("text") or data.get("fenced","")
    s=text(data,4096)
    m=re.fullmatch(r'⟦ugc ([a-zA-Z0-9_-]{1,40})⟧(.*)⟦/ugc \1⟧',s,re.S)
    return (m[2] if m else s).replace("⟦","［").replace("⟧","］")

def rows(data):
    return [i for i in data if type(i)==dict] if type(data)==list else []

def clean_bytes(b,key):
    # Also used on the already scrubbed read-only viewer responses.
    return re.sub(rb"(?i)(?:ply_|own_)[a-z0-9_=.-]{8,}",b"***",b.replace(key.encode(),b"***"))

class Official:
    def __init__(self,binding):
        self.binding=binding
        self.opener=secure_opener()
        self.next_at=0
    def call(self,path,params=None,body=None):
        if body is None:
            check(path in ("/api/look","/api/messages"))
        else:
            check(path in ACTIONS.values() and not params)
        check(self.next_at-time.monotonic()<1,"天道限流，请稍后再试")
        time.sleep(max(0,self.next_at-time.monotonic()))
        self.next_at=time.monotonic()+.65
        uri=ORIGIN+path+("?"+parse.urlencode(params) if params else "")
        headers={"Accept":"application/json","User-Agent":"XingshuSpirit/1.7"}
        if body is not None:headers["Content-Type"]="application/json"
        data=json.dumps(body,ensure_ascii=False).encode() if body is not None else None
        req=request.Request(uri,headers=headers,method="POST" if data else "GET",data=data)
        req.add_unredirected_header("Authorization","Bearer "+self.binding["key"])
        try:
            try:
                with self.opener.open(req,timeout=9) as res:raw=res.read(2500000)
            except error.HTTPError as e:
                if e.code==429:
                    self.next_at=time.monotonic()+30
                    raise Problem("天道限流，请稍后再试")
                if e.code in (401,403):raise Problem("道籍失效或没有此操作权限")
                if not 400<=e.code<500:raise
                raw=e.read(64000)
            obj=json.loads(clean_bytes(raw,self.binding["key"]))
            if obj.get("ok") is not True:
                info=obj.get("error") or {}
                code=ident(info.get("error_code")) if type(info)==dict else ""
                raise Problem("天道未准许此次操作"+(" · "+code if code else ""))
            if not isinstance(obj.get("data"),dict):raise ValueError
            if len(raw)>=2500000:raise ValueError
            return obj["data"]
        except Problem:raise
        except Exception:
            raise Problem("回执未确认，请先核对现况，勿重复操作" if data else "暂时无法读取道籍，请稍后刷新") from None

def parse_look(d,actor):
    me=d.get("me") or {}
    check(me.get("id")==actor,"角色不符，已锁定")
    zone=d.get('zone') or {}
    here=d.get('here') or {}
    v=me.get("spirit_vessel") or {}
    gear=ident(v.get("item_id"),"it_")
    host=address(v.get("holder_id")) if v.get("holder_type")=="actor" else ""
    current=ident(zone.get("id"))
    check(current,"未取得所在地域")
    if v:
        check(bool(gear) and (not v.get("zone_id") or v["zone_id"]==current),"位置变化，请刷新")
    own=bool(gear and ident(host,'p_') and v.get("holder_type")=="actor")
    ghost=not v and me.get("body_dead") in [True,1] and "残魂" in str(me.get("realm"))
    wild=zone.get("safety")=="wild" and not zone.get("inside") and (
        not zone.get("protected") or zone.get("prot_src")=="spirit_vessel")
    beast=[];cultivators=[];near={}
    for p in rows(here.get("pools")):
        pid=ident(p.get("id"),"pool_")
        danger=text(p.get("threat"),90)
        if pid and p.get("type") in ("beast","monster") and (num(p.get("stock")) or 0)>0:
            beast.append(dict(id=pid,name=text(p.get("name")),stock=num(p.get("stock")),info=danger,kind="妖兽"))
    for p in rows(here.get("people")):
        pid=ident(p.get("id"),"p_")
        if not pid or pid in (actor,host):continue
        near[pid]=text(p.get('name'))
        if p.get('in') or p.get('protected') or p.get("body_dead") or p.get("realm") in ("器灵","残魂"):continue
        cultivators.append(dict(id=pid,name=near[pid],info=text(p.get("realm")),kind="修士"))
    targets=(beast+cultivators) if (gear or ghost) and wild else []
    eligible=[ident(i.get('id'),'it_') for i in rows(d.get('bag'))+rows(here.get('ground'))]
    hosts=[]
    for source,items in [("行囊",d.get("bag")),("同室地面",here.get("ground"))]:
        for o in rows(items):
            ident1=ident(o.get("id"),"it_")
            val=num(o.get("val"))
            if not ident1 or o.get("bound") or o.get("qty",1)!=1 or o.get("authenticity") in ("fake","chaotic"):continue
            if val is not None and val<40:continue
            if "地契" in text(o.get("name")) or "deed" in str(o.get("key","")):continue
            hosts.append(dict(id=ident1,name=text(o.get("name")) or ident1,source=source,val=val))
    orgs={o["id"]:text(o.get("name")) or o["id"] for o in rows(me.get("orgs")) if ident(o.get("id"),"org_")}
    # These records belong to the spirit's own look, never the holder's account.
    places={pl["id"]:text(pl.get("name")) for pl in rows(here.get("places")) if ident(pl.get("id"))}
    def room(value):
        code=ident(value)
        return places.get(code) or code or ("室内" if value else "露天")
    visible=[]
    for other in rows(here.get("people")):
        oid=ident(other.get("id"))
        if not oid or oid==actor:continue
        visible.append(dict(id=oid,name=text(other.get("name")) or oid,kind=ident(other.get("kind")),
                            room=room(other["in"]) if "in" in other else "未标明",
                            realm=text(other.get("realm"))))
    who=next((x for x in visible if x["id"]==host),{})
    around=dict(inside=room(zone["inside"]) if "inside" in zone else "未标明",
                ring=num(zone.get("ring")),protected=zone.get("protected"),protection=ident(zone.get("prot_src")),
                holderRoom=who.get("room"),people=visible,more=bool((d.get("more") or {}).get("people")) if isinstance(d.get("more"),dict) else False,
                observed=int(time.time()),beasts=beast)
    return dict(actor=actor,orgs=orgs,name=text(me.get("name")),realm=text(me.get("realm")),power=num(me.get("soul_power")),
                zone=current,place=text(zone.get("name")),wild=wild,attached=own,ghost=ghost,
                around=around,housed=bool(gear),hostName=who.get("name") or near.get(host,""),hostType=ident(v.get("holder_type")),
                shelters=hosts if ghost else [],
                item=gear,pet=text(v.get("name")),equipped=bool(v.get("equipped")),capacity=num(v.get("soul_capacity")),
                residents=num(v.get("residents")),targets=targets,near=near,eligible=eligible,
                safety=text(zone.get("safety")),host=host)

def manuals(detail):
    return [dict(id=m["id"],name=text(m.get("name")),level=num(m.get("comprehension")),
                 power=num(m.get("power")),qi=num(m.get("qi_pct")),element=text(m.get("element")))
            for m in rows(detail.get("manuals")) if ident(m.get("id"),"man_")]

CHANNELS=("dm","room","board","org","anonymous_dm","anonymous_board")

def address(value):
    return next((value for prefix in ("p_","npc_","roam_") if ident(value,prefix)),"")

def messages(data,actor,ch="dm",org=""):
    out=[]
    for r in rows(data.get("messages")):
        if r.get("channel",ch)!=ch or ch=="org" and r.get("org_id",org)!=org:continue
        anon=bool(r.get("anonymous"))
        mine=r.get("from_id")==actor or r.get("outgoing") is True
        mid=r.get("id")
        if not str(mid).isdecimal():continue
        target=r.get("to_id") or r.get("target_id")
        if ch=="dm" and not mine and target and target!=actor:continue
        peer=address(target if mine else r.get("from_id"))
        name=text(r.get("to_name" if mine and ch=="dm" else "from_name"))
        if anon and not mine:peer,name="@unsigned","无名来信"
        if ch=="dm" and (not peer or peer==actor):continue
        out.append(dict(id=str(mid),peer=peer,mine=mine,at=text(r.get("at"),40),
                        name=name,anonymous=anon,text=ugc(r.get("ugc"))))
    return sorted(out,key=lambda x:int(x["id"]))

class Spirit:
    def __init__(self,binding,official,friend=""):
        self.actor=binding['actor']
        self.epoch=binding['epoch']
        self.initial=binding.get('vessel','')
        self.friend=friend
        self.api=official
        self.lock=threading.Lock()
        self.memo={}
        self.confirm={}
        self.results=collections.OrderedDict()
        self.sent=collections.deque(maxlen=50)
        self.throttle={}
        self.last_post=0
    def cached(self,key,ttl,fn,fresh=False):
        t,value=self.memo.get(key,(0,None))
        if not fresh and value is not None and time.monotonic()-t<ttl:return value
        self.memo.pop(key,None)
        data=fn()
        self.memo[key]=(time.monotonic(),data)
        return data

    def inbox(self,fresh=False):
        def load():
            d=self.api.call('/api/messages',{"channel":"dm","limit":50})
            check(d.get("world_epoch")==self.epoch,"世界纪元已变化，暂停交互")
            return messages(d,self.actor)
        rows1=self.cached('messages',8,load,fresh)
        byid={v['id']:v for v in [*self.sent,*rows1]}
        return sorted(byid.values(),key=lambda r:int(r["id"]))[-80:]

    def location(self,fresh=False):
        def fetch():
            return parse_look(self.api.call('/api/look',{"all":1}),self.actor)
        loc=dict(self.cached('look',12,fetch,fresh))
        loc.pop('eligible',None)
        loc['canReturn']=loc['ghost'] and any(x['id']==self.initial for x in loc['shelters'])
        return loc

    def books(self,host,fresh=False):
        check(ident(host,'p_') and host!=self.actor,"当前没有可传法的持有者")
        def fetch():
            data=self.api.call('/api/look',{"target":self.actor})
            check(data.get("id")==self.actor,"功法归属不符")
            return manuals(data)
        return self.cached('manuals',60,fetch,fresh)

    def directory(self,oid):
        check(ident(oid,'org_'))
        def fetch():
            d=self.api.call('/api/look',{"target":oid})
            check(d.get("id")==oid)
            return {m['actor_id']:text(m.get('name')) for m in rows(d.get('members'))
                    if ident(m.get('actor_id'),'p_') and m.get('name')}
        with self.lock:return self.cached(('org',oid),180,fetch)

    def channel(self,ch,org=""):
        with self.lock:
            check(ch in ("board","room","org"))
            loc=self.location()
            check(org in loc["orgs"] if ch=="org" else not org,"请先选择已加入的组织")
            def fetch():
                args={"channel":ch,"limit":50}
                if org:args["org_id"]=org
                d=self.api.call("/api/messages",args)
                check(d.get("world_epoch",self.epoch)==self.epoch and d.get("channel",ch)==ch)
                if org:check(d.get("org_id",org)==org)
                return messages(d,self.actor,ch,org)
            room=loc["zone"] if ch=="room" else ""
            return dict(messages=self.cached((ch,org,room),10,fetch),zone=room,org=org,channel=ch)

    def get(self,view):
        with self.lock:
            if view=="books":return {"books":self.books(self.location()["host"])}
            msgs=self.inbox()
            if view=="inbox":return dict(messages=msgs)
            loc=self.location()
            peers=loc.pop("near")
            if loc['host']:peers.setdefault(loc['host'],loc['hostName'] or loc['host'])
            for i in msgs:
                if address(i['peer']) and i['name'] and i['peer'] not in peers:peers[i['peer']]=i['name']
            return dict(**loc,epoch=self.epoch,messages=msgs,contacts=peers,friend=self.friend)

    def validate(self,body,loc,feed,fresh):
        action=body.get('kind')
        check(type(action)==str and action in ACTIONS)
        target=body.get('target')
        if action=='say':
            ch=body.get("channel","dm")
            check(ch in CHANNELS and set(body)<=set(("kind","target","text","id","channel","zone","confirm_cost","manual_id")) and "text" in body)
            if ch.startswith("anonymous_"):check(body.get("confirm_cost") is True,"请确认消耗一张真敛息匿影符")
            if ch.endswith("dm"):
                check(address(target) and target!=self.actor and (target==self.friend or target==loc['host'] or target in loc["near"]
                      or any(r["peer"]==target for r in feed) or body.get("manual_id") is True),"请刷新联系人或确认对方编号")
            elif ch=="org":check(ident(target,"org_") and target in loc["orgs"],"你未加入这个组织")
            else:
                check(target=="")
                if ch=="room":check(body.get("zone")==loc["zone"],"已移步，核对当前地点后重发")
            msg=body["text"]
            check(type(msg)==str and 1<=len(msg.strip())<=400 and not PRIVATE.search(msg)
                  and not any(ord(c)<32 and c!='\n' for c in msg),"传音需为 1 至 400 字，不可包含凭据或控制字符")
            return {"channel":ch,"target_id":target,"text":msg.strip()},"传音"
        check(ident(target),"目标格式不符")
        expected={'kind','target','item','zone','host'}
        if action=='impart':expected.add('pages')
        check(set(body)==expected and loc['item']==body['item'] and loc['zone']==body['zone'] and loc['host']==body['host'],
              "寄宿或地域已改变，请重新选择")
        if action=="rebirth":
            check(loc["ghost"] and target==self.actor,"只有残魂可以在这里转世")
            return {"action":"reincarnate"},"残魂转世 · 重新修炼"
        if action=="return":
            obj=next((x for x in loc["shelters"] if x["id"]==target),None)
            check(loc["ghost"] and obj,"请确认残魂身份及同室载体")
            return {"item_id":target,"mode":"soul"},"寄入"+obj["name"]+" · "+target
        if action=="leave":
            check(loc["housed"] and target==loc["item"],"寄宿已经变化")
            return {"dest":"out","preview":False,"sneak":False},"离开"+loc["pet"]
        if action=="impart":
            check(loc["attached"],"当前没有可传法的持有者")
            book=next((m for m in self.books(loc['host'],fresh) if m['id']==target),None)
            check(book,"未找到这门功法")
            pages=body["pages"]
            check(type(pages)==str and re.fullmatch(r"(?:[1-9][0-9]?|100)(?:-(?:[1-9][0-9]?|100))?|",pages),"页码请填 1 至 100 或一段连续页码")
            if "-" in pages:
                a,b=map(int,pages.split("-"))
                check(a<=b,"起页不能大于末页")
            payload={"action":"impart","manual_id":target,"preview":False}
            if pages:payload["pages"]=pages
            return payload,"向 "+(loc["hostName"] or loc["host"])+" · "+loc["host"]+" 传授 "+book["name"]+(" · 页码 "+pages if pages else " · 全部已悟")
        foe=next((i for i in loc['targets'] if i["id"]==target),None)
        check(loc["wild"] and foe,"目标不在当前荒野或已离场")
        return {"target_id":target,"mode":"seize"},"夺舍"+foe['kind']+" · "+foe['name']

    def run(self,op,body):
        check(isinstance(body,dict))
        with self.lock:
            now=time.monotonic()
            self.confirm={k:v for k,v in self.confirm.items() if v[0]>now}
            if op=='apply':
                check(set(body)=={"id","phrase"} and type(body["phrase"])==str)
            else:
                check(op in ("send","prepare") and (body.get('kind')=='say')==(op=='send'))
            if op=="prepare":
                self.inbox()
                check(len(self.confirm)<8,"待确认操作太多，请稍候")
                loc=self.location(fresh=True)
                _,label=self.validate(body,loc,[],False)
                k=secrets.token_hex(16)
                phrase=RISK[body["kind"]]
                self.confirm[k]=(now+75,body.copy(),phrase,label,loc["host"],loc["hostType"])
                return dict(id=k,label=label,phrase=phrase)
            k=body.get("id")
            check(type(k)==str and re.fullmatch("[a-f0-9]{32}",k))
            marker=hashlib.sha256(json.dumps([op,body],sort_keys=True).encode()).digest()
            if k in self.results:
                old,res=self.results[k]
                check(old==marker,"本次请求编号已使用")
                if isinstance(res,Problem):raise Problem(str(res))
                return res
            if op=='apply':
                ticket=self.confirm.get(k)
                check(ticket and ticket[2]==body["phrase"],"确认文字不符或已超时")
                _,body,_,expected,host,hostType=self.confirm.pop(k)
            check(now-self.last_post>=1,"操作太快，请稍候")
            action=body.get('kind')
            feed=self.inbox(fresh=True)
            loc=self.location(fresh=True)
            payload,label=self.validate(body,loc,feed,True)
            if op=="apply":check((expected,host,hostType)==(label,loc["host"],loc["hostType"]),"目标变化，请重新确认")
            fp=hashlib.sha256(json.dumps(payload,sort_keys=True).encode()).digest()
            now=time.monotonic()
            self.throttle={h:t for h,t in self.throttle.items() if t>now}
            check(fp not in self.throttle,"刚刚提交过，请先核对回执")
            self.throttle[fp]=now+(12 if op=='send' else 90)
            self.last_post=now
            self.results[k]=(marker,Problem("回执未确认，请先核对现况"))
            while len(self.results)>256:self.results.popitem(last=False)
            try:
                d=self.api.call(ACTIONS[action],body=dict(payload,idem_key=k))
                mid=d.get('message_id')
                if op=="send":
                    check(str(mid).isdecimal(),"未返回消息编号，请核查后再操作")
                    if payload["channel"].endswith("dm"):
                        self.sent.append(dict(id=str(mid),peer=body["target"],at=time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime()),mine=True,name=loc["near"].get(body["target"],""),
                                              anonymous=payload["channel"]=="anonymous_dm",text=payload["text"]))
                receipt=d.get('receipt_event_id')
                result=dict(kind=action,mid=str(mid) if str(mid).isdecimal() else "",
                            receipt=str(receipt) if str(receipt).isdecimal() else "",
                            won=d.get('won') if type(d.get('won'))==bool else None)
                self.results[k]=(marker,result)
                return result
            except Problem as exc:
                self.results[k]=(marker,Problem(str(exc)))
                raise
            finally:
                self.memo.clear()
                if op=="apply":self.confirm.clear()
