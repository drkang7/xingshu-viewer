"""python -B tests/history.py. Offline, with isolated storage only."""
import concurrent.futures
import sys
import tempfile
from pathlib import Path
import time
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"src"))
from bonds import Archive

with tempfile.TemporaryDirectory() as temp:
    root=Path(temp)
    a=Archive("p_self",root)
    assert not a.scoped("") and not a.scoped("../bad")
    a.scoped("realm_1")
    now=int(time.time()*1000)
    ev=dict(kind="say_dm",id=11,actor_id="p_friend",target_id=a.actor,at=now,
            ref={"message_id":88},ugc={"text":"PRIVATE_TEXT"})
    for r in [dict(ev,anonymous=True),dict(ev,ref={"message_id":88,"anonymous":True}),
              dict(ev,target_id="p_else"),dict(ev,target_id=""),dict(ev,actor_id=""),dict(ev,kind="say_board")]:
        a.event(a.epoch,r)
    assert not a.page(0)["rows"]
    a.event(a.epoch,ev)
    before=a.page(0)["rows"]
    assert len(before)==1
    args={"channel":"dm"}
    rest={"channel":"dm","world_epoch":"realm_1","messages":[
        {"channel":"dm","from_id":"p_friend","id":88,"at":now-1000,"ugc":ev["ugc"]},
        {"channel":"dm","from_id":a.actor,"outgoing":True,"to_id":"p_friend","id":89,"at":now}
    ]}
    a.capture("/api/messages",rest,args,a.epoch)
    late=a.page(before[0][0])["rows"]
    assert len(late)==2 and late[0][6]==now-1000
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda i:a.event(a.epoch,ev),range(30)))
    assert len(a.page(0)["rows"])==2
    assert not a.page(late[-1][0])["rows"]
    a.close()
    a=Archive("p_self",root)
    a.scoped("realm_1")
    assert a.page(0)["rows"]==late
    a.scoped("realm_2")
    a.event("realm_1",ev)
    a.capture("/api/messages",rest,args,"realm_1")
    assert a.page(0)["rows"]==[]
    a.event(a.epoch,ev)
    assert len(a.page(0)["rows"])==1
    group={"channel":"org","messages":[{"id":987,"channel":"org","from_id":"p_friend","at":now}]}
    params={"channel":"org","org_id":"org_test"}
    a.capture("/api/messages",group,params,"realm_1")
    a.capture("/api/messages",group,params,"")
    assert len(a.page(0)["rows"])==1
    a.capture("/api/messages",group,params,"realm_2")
    a.capture("/api/messages",group,params,"realm_2")
    assert len(a.page(0)["rows"])==2
    a.scoped("realm_1")
    assert a.page(0)["rows"]==late
    b=Archive("p_else",root)
    b.scoped("realm_1")
    assert not b.page(0)["rows"]
    b.close()
    for i in range(1501):
        a.event(a.epoch,dict(ev,kind='face_give',id=i+20,ref={}))
    first=a.page(0)
    assert len(first["rows"])==1500 and first["more"]
    assert len(a.page(first["rows"][-1][0])["rows"])==3
    a.close()
    assert len(list(root.glob("*.sqlite3")))==3
    for path in root.iterdir():
        if path.is_file():assert b'PRIVATE_TEXT' not in path.read_bytes()
print("PASS: restart, world/actor isolation, anonymous and third-party exclusion, dedup, paging, metadata only")
