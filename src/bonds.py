"""Local observation archive. Only validated metadata, never game writes or text."""
import datetime as dt
import hashlib
import os
from pathlib import Path
import re
import sqlite3
import threading
import time
import unicodedata

BJ=dt.timezone(dt.timedelta(hours=8))
DAY=86400000
def folder():
    return Path(os.environ.get("LOCALAPPDATA") or Path.home()/".local"/"share")/"XingshuViewer"/"relations-v1"

def valid(x):
    return isinstance(x,str) and bool(re.fullmatch(r"[A-Za-z0-9_:-]{1,80}",x))
def person(x):
    return valid(x) and len(x)<=64 and x.startswith(("p_","npc_","roam_"))
def stamp(v,now=None):
    now=now or time.time()
    try:
        if isinstance(v,(int,float)):
            return int(v if v>10**11 else v*1000)
        if not isinstance(v,str):return 0
        if re.fullmatch(r"\d\d:\d\d(:\d\d)?",v):
            d=dt.datetime.fromtimestamp(now,BJ)
            t=dt.datetime.combine(d.date(),dt.time.fromisoformat(v),tzinfo=BJ)
            if t.timestamp()>now+120:t-=dt.timedelta(days=1)
        else:
            t=dt.datetime.fromisoformat(v.replace("Z","+00:00"))
            if t.tzinfo is None:t=t.replace(tzinfo=BJ)
        return int(t.timestamp()*1000)
    except (ValueError,TypeError,OverflowError,OSError):return 0

def fingerprint(item):
    # Per-message equality hint only. Never persist the input string.
    if isinstance(item,dict):item=item.get("text") or item.get("fenced")
    if not isinstance(item,str):return 0
    s=re.sub(r"⟦/?ugc [^⟧]*⟧","",item[:2048])
    s="".join(c for c in s if not c.isspace() and unicodedata.category(c)[0]!="P" and c not in "\u200b\u200c\u200d\u200e\u200f").lower()
    raw=s.encode("utf-16-le","ignore")
    h=5381
    for i in range(0,len(raw),2):h=((h*33)^(raw[i]+256*raw[i+1]))&0xffffffff
    return h or 1

class Archive:
    def __init__(self,actor,root=None):
        self.actor=actor
        self.root=root or folder()
        self.epoch=""
        self.zone=""
        self.lock=threading.RLock()
        self.db=None
        self.error=False

    def scoped(self,epoch):
        if not person(self.actor) or not valid(epoch):return False
        with self.lock:
            if self.epoch==epoch:return True
            self.close()
            self.epoch=epoch
            self.zone=""
            self.error=False
        return True

    def close(self):
        with self.lock:
            if self.db:self.db.close()
            self.db=None

    def connect(self):
        if self.db is None:
            if not self.epoch:raise ValueError()
            self.root.mkdir(parents=True,exist_ok=True,mode=0o700)
            tag=hashlib.sha256(("xian.orzi.me\0"+self.actor+"\0"+self.epoch).encode()).hexdigest()
            file=self.root/(tag+".sqlite3")
            if file.is_symlink():raise ValueError()
            db=sqlite3.connect(file,timeout=1.5,check_same_thread=False)
            try:
                db.execute("PRAGMA journal_mode=WAL")
                db.execute("PRAGMA trusted_schema=OFF")
                db.execute("""CREATE TABLE IF NOT EXISTS facts(
                    seq INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, uid TEXT NOT NULL,
                    src TEXT NOT NULL, dst TEXT NOT NULL, room TEXT NOT NULL,
                    at INTEGER NOT NULL, fp INTEGER NOT NULL, quality INTEGER NOT NULL,
                    UNIQUE(kind,uid))""")
                db.execute("CREATE TABLE IF NOT EXISTS visits(zone TEXT PRIMARY KEY)")
                self.db=db
            except Exception:
                db.close()
                raise
        return self.db

    def normalize(self,e,channel="",room="",reference=None):
        if not isinstance(e,dict):return
        ref=e.get("ref") if isinstance(e.get("ref"),dict) else {}
        if e.get("anonymous") or ref.get("anonymous"):return
        kind="say_"+channel if channel else e.get("kind")
        if kind not in ("say_dm","say_org","say_room","face_give","trade_settled","contract_settled"):return
        me=self.actor
        at=stamp(e.get("at"),reference)
        if not 1000000000000<at<=int((time.time()+120)*1000):return
        src=e.get("from_id" if channel else "actor_id")
        if channel and e.get("channel")!=channel:return
        if e.get("outgoing") is True:
            if src and src!=me:return
            src=me
        if not person(src):return
        dst=e.get("to_id") or e.get("target_id") or ""
        key=e.get("id")
        if kind.startswith("say_") and not channel:key=ref.get("message_id")
        if not re.fullmatch(r"[1-9]\d{0,19}",str(key),re.ASCII):return
        key=str(key)
        if kind in ("say_org","say_room"):
            actual=(ref.get("org_id") or e.get("org_id")) if kind=="say_org" else e.get("zone_id")
            if actual and room and actual!=room:return
            room=actual or room
            if not valid(room) or kind=="say_org" and not room.startswith("org_"):return
            dst=""
        else:
            room=""
            if not dst and kind=="say_dm" and channel=="dm" and src!=me:dst=me
            if not person(dst) or src==dst or me not in (src,dst):return
            if kind in ("trade_settled","contract_settled"):
                refid=ref.get("trade_id" if kind=="trade_settled" else "contract_id")
                if valid(refid):key=refid
        return (kind,key,src,dst,room,at,fingerprint(e.get("ugc")) if kind.startswith("say_") else 0)

    def write(self,epoch,items,quality=3):
        with self.lock:
            if not self.epoch or epoch!=self.epoch:return
            try:
                rows=[(*item,quality) for item in items if item]
                if not rows:return
                db=self.connect()
                rows=[a for a in rows if not db.execute("SELECT 1 FROM facts WHERE kind=? AND uid=? AND quality>=?",(a[0],a[1],quality)).fetchone()]
                if not rows:return
                with db:
                    # A better timestamp supersedes the earlier observation, never creates a second fact.
                    db.executemany("""INSERT INTO facts(kind,uid,src,dst,room,at,fp,quality)
                        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(kind,uid) DO UPDATE SET
                        seq=excluded.seq,at=excluded.at,fp=excluded.fp,quality=excluded.quality
                        WHERE excluded.quality>facts.quality AND facts.src=excluded.src
                        AND facts.dst=excluded.dst AND facts.room=excluded.room""",rows)
                self.error=False
            except (sqlite3.Error,OSError,ValueError,TypeError,OverflowError):
                self.error=True

    def capture(self,path,data,params,initial):
        if not isinstance(data,dict):return
        with self.lock:
            if initial!=self.epoch and initial:return
            ep=data.get("world_epoch")
            if path=="/api/snapshot":
                if ep and (not self.epoch or initial==self.epoch):self.scoped(ep)
                if ep==self.epoch:self.write(ep,(self.normalize(e) for e in data.get("events") or []),2)
            elif path=="/api/messages":
                ch=params.get("channel")
                if ch not in ("dm","room","org"):return
                # The room and sect endpoints omit the world id. Require an
                # authenticated snapshot or SSE epoch on both sides of the read.
                if not ep and ch in ("room","org") and initial and initial==self.epoch:ep=initial
                if not ep or ep!=self.epoch:return
                room=params.get("org_id","") if ch=="org" else self.zone if ch=="room" else ""
                if data.get("channel")!=ch or ch=="org" and data.get("org_id",room)!=room:return
                self.write(ep,(self.normalize(e,ch,room) for e in data.get("messages") or []),4)
            elif path=="/api/look" and params.get("all")=="1" and self.epoch and (not ep or ep==self.epoch):
                if (data.get("me") or {}).get("id")==self.actor:
                    self.zone=(data.get("zone") or {}).get("id","")

                    if valid(self.zone):
                        self.record_visits([self.zone])
                        data["trail"]={"epoch":self.epoch,"zones":self.visited()}

    def record_visits(self,zones):
        with self.lock:
            db=self.connect()
            with db:
                db.executemany("INSERT OR IGNORE INTO visits(zone) VALUES(?)",
                               [(z,) for z in set(zones) if valid(z)])

    def visited(self):
        with self.lock:
            return [z for z, in self.connect().execute("SELECT zone FROM visits ORDER BY zone") if valid(z)]

    def event(self,epoch,e):
        if epoch and self.epoch==epoch:self.write(epoch,[self.normalize(e)],3)

    def page(self,after):
        with self.lock:
            if not self.epoch:return None
            try:
                db=self.connect()
                rows=db.execute("SELECT seq,kind,uid,src,dst,room,at,fp FROM facts WHERE seq>? ORDER BY seq LIMIT 1501",(after,)).fetchall()
                return {"world_epoch":self.epoch,"actor_id":self.actor,"rows":[list(x) for x in rows[:1500]],
                        "more":len(rows)>1500,"ok":not self.error}
            except (sqlite3.Error,OSError,ValueError,OverflowError):return None
