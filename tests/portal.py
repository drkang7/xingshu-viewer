"""Isolated loopback and simulated receipts. Never opens a profile or game connection."""
import http.client
import json
from pathlib import Path
import socket
import sys
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from server import create_server
from soul import Portal

class TestRealm:
    epoch = "demo"
    zone = "market"
    def __init__(self, binding):
        self.actor = "p_pilot"
        self.host = "p_guide"
        self.actions = []
        self.housed = True
        self.key = binding["key"]

    def call(self, path, params=None, body=None):
        if body is not None:
            self.actions.append((path, body))
            return dict(message_id=39, receipt_event_id=27, won=True)
        if path == "/api/messages":
            return dict(channel=params["channel"], world_epoch=self.epoch, messages=[
                dict(id=12, from_id=self.host, from_name="引路人", to_id=self.actor,
                     ugc="<script>bad()</script>"+self.key),
                dict(id=13, from_id=self.actor, to_id=self.host, to_name="引路人", ugc="已收到")])
        assert path == "/api/look"
        if params.get("target") == self.actor:
            return dict(id=self.actor, manuals=[dict(id="man_fog", name="山岚诀", comprehension=62)])
        if params.get("target", "").startswith("org_"):
            return dict(id=params["target"], members=[dict(name="远山",actor_id="p_hills")])
        return dict(me=dict(id=self.actor, name="测试道友", realm="器灵" if self.housed else "残魂",
                            body_dead=True, orgs=[dict(id="org_forest",name="松林")],
                            spirit_vessel=dict(item_id="it_lamp", name="试灯", holder_type="actor",
                                               holder_id=self.host) if self.housed else None),
                    zone=dict(id=self.zone, name="测试地", safety="wild", ring=2),
                    here=dict(people=[dict(id=self.host, name="引路人")],
                              pools=[dict(id="pool_elk", name="鹿", stock=1, type="beast")]),
                    bag=[dict(id="it_ink",name="砚",val=60)])

def test():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    server = create_server(port)
    port = server.server_port
    server.soul = Portal(factory=TestRealm)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    sid = "1"*32
    key = "ply_"+"Z"*32

    def fetch(path, body=None, status=200, **headers):
        hdr = {"X-Spirit-Session": sid, "X-Spirit-Intent": "manual", "Content-Type": "application/json",
               "Origin": "http://127.0.0.1:"+str(port), "Sec-Fetch-Site":"same-origin"}
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        conn.request("POST" if body is not None else "GET", path,
                     json.dumps(body) if body is not None else None, {**hdr,**headers})
        response = conn.getresponse()
        raw = response.read()
        conn.close()
        assert key.encode() not in raw
        assert response.status == status, (path, response.status, status)
        return json.loads(raw).get("data")

    try:
        fetch("/api/say", {}, 405)
        fetch("/api/world", {}, 405)
        # Headers and a small body can arrive in distinct loopback packets.
        # Even on Windows this should be an explicit refusal, not a reset.
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
        try:
            conn.putrequest("POST", "/api/world")
            conn.putheader("Content-Length", "2")
            conn.endheaders()
            time.sleep(.002)
            conn.send(b"{}")
            rejected = conn.getresponse()
            assert rejected.status == 405 and rejected.getheader("Allow") == "GET"
            rejected.read()
        finally:
            conn.close()
        fetch("/soul/panel", status=401)
        fetch("/soul/connect", {"key":key}, 403, Origin="https://example.org")
        fetch("/soul/connect", {"key":key}, 403, **{"Sec-Fetch-Site":"cross-site"})
        fetch("/soul/connect", {"key":key}, 403, **{"X-Spirit-Intent":"auto"})
        fetch("/soul/connect", {"key":key}, 403, Host="example.org")
        fetch("/soul/connect?bad=1", {"key":key}, 405)
        fetch("/soul/connect", {"key":"own_"+"Z"*32}, 400)
        fetch("/soul/connect", {"key":key, "actor":"p_override"}, 400)
        assert fetch("/soul/connect", {"key":key})["actor"]=="p_pilot"
        fetch("/soul/connect", {"key":key}, 400)
        fetch("/soul/panel", status=401, **{"X-Spirit-Session":"2"*32})
        panel = fetch("/soul/panel")
        assert panel["attached"] and len(panel["messages"])==2
        assert fetch("/soul/books")["books"][0]["id"]=="man_fog"
        assert fetch("/soul/directory?org_id=org_forest")["p_hills"]=="远山"
        for channel in ("board","room","org&org_id=org_forest"):
            fetch("/soul/channel?channel="+channel)
        fetch("/soul/channel?channel=org&org_id=org_unknown",status=400)
        svc = server.soul.sessions[sid][1]
        api = svc.api
        assert not api.actions
        say = dict(kind="say",id="a"*32,channel="dm",target="p_guide",text="好")
        fetch("/soul/send", dict(say, text=key),400)
        fetch("/soul/send", dict(say, channel="anonymous_dm"),400)
        fetch("/soul/send", dict(say, channel="room",zone="elsewhere",target=""),400)
        fetch("/soul/send", dict(say, kind="leave"),400)
        response = fetch("/soul/send", say)
        assert response["mid"]=="39" and fetch("/soul/send", say)==response
        assert len(api.actions)==1
        def prepare(kind,target,**extra):
            return fetch("/soul/prepare", dict(kind=kind,target=target,item="it_lamp" if api.housed else "",
                         zone=api.zone,host=api.host if api.housed else "",**extra))
        def apply(ticket, status=200):
            svc.last_post=0
            return fetch("/soul/apply",dict(id=ticket["id"],phrase=ticket["phrase"]),status)
        tk=prepare("leave","it_lamp")
        apply(dict(tk,phrase=""),400)
        api.host="p_changed"
        apply(tk,400)
        assert len(api.actions)==1
        api.host="p_guide"
        tk=prepare("impart","man_fog",pages="31-60")
        assert apply(tk)==apply(tk)
        assert len(api.actions)==2 and api.actions[-1][1]["pages"]=="31-60"
        apply(prepare("seize","pool_elk"))
        apply(prepare("leave","it_lamp"))
        api.housed=False
        apply(prepare("return","it_ink"))
        apply(prepare("rebirth","p_pilot"))
        assert [p for p,_ in api.actions]==["/api/say","/api/train","/api/fight","/api/move","/api/use","/api/train"]
        api.epoch="new"
        svc.last_post=0
        fetch("/soul/send",dict(say,id="b"*32),400)
        assert len(api.actions)==6
        fetch("/soul/disconnect",{})
        fetch("/soul/panel",status=401)
        assert not server.soul.sessions
    finally:
        server.stream.stopping.set()
        server.stream.wanted.set()
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    test()
    print("PASS isolated visitor, explicit session, channels, receipts, stale holder, world, logout")
