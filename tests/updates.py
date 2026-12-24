import json
import sys
import io
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"src"))
from releases import LATEST, FILES, VERSION, ReleaseCheck, parse_release

good = dict(tag_name="v9.10.0", prerelease=False, draft=False, assets=[
    dict(name=x, state="uploaded", size=42) for x in FILES])
assert parse_release(good)==dict(current=VERSION,latest="9.10.0",available=True,ok=True)
assert not parse_release(dict(good,tag_name="v"+VERSION))["available"]
for bad in (dict(tag_name="v9.0.0/other"),dict(prerelease=True),dict(draft=True),dict(assets=[]),dict(tag_name="v99.0.0-rc1")):
    try: parse_release(dict(good,**bad))
    except ValueError: pass
    else: raise AssertionError("invalid release accepted")

calls=[]
class Client(io.BytesIO):
    status=200
    def geturl(self):return LATEST
    def open(self,req,timeout):
        assert req.full_url==LATEST and req.get_method()=="GET" and req.data is None
        assert {h.lower() for h in req.headers}=={"user-agent","accept"}
        calls.append(t)
        return self
t=0
check=ReleaseCheck(lambda:Client(json.dumps(good).encode()),lambda:t)
assert check.read()['ok'] and check.read(True)['ok']
t=91
check.read();check.read(True)
t+=21599
check.read()
assert calls==[0,91]
t+=1
check.read()
assert calls[-1]==t
def fail():raise TimeoutError
assert not ReleaseCheck(fail).read()['ok']
print("PASS release checks, trusted origin, stable assets, TTL and offline fallback")

from releases import FALLBACKS

seen = []
class Mirror(io.BytesIO):
    status = 200
    def geturl(self):
        return self.url
    def open(self, req, timeout):
        seen.append(req.full_url)
        self.url = req.full_url
        assert req.get_method()=="GET" and req.data is None
        assert {h.lower() for h in req.headers}=={"user-agent","accept"}
        if self.url != FALLBACKS[1][0]:
            raise TimeoutError
        return self

raw = json.dumps(dict(message="xingshu-viewer-v1|1.8.0|"+"e"*64+"|"+"d"*64,
                      signature="A"*86+"==")).encode()
mirrors = ReleaseCheck(lambda:Mirror(raw))
candidate = mirrors.read()
assert candidate["source"] == FALLBACKS[1][1] and "available" not in candidate
assert seen==[LATEST, FALLBACKS[0][0], FALLBACKS[1][0]]
seen.clear()
assert not mirrors.read(direct=True)["ok"] and seen==[LATEST, FALLBACKS[0][0]]
assert not ReleaseCheck(lambda:Mirror(raw.replace(b"1.8.0",b"redirect"))).read()["ok"]
assert not ReleaseCheck(lambda:Mirror(b"?"*1200)).read()["ok"]
ok = parse_release(dict(good, assets=[dict(x,digest="sha256:"+"a"*64) for x in good["assets"]]))
assert ok["sha256"] == ["a"*64]*2
print("PASS blocked GitHub, fixed mirror destinations, no implicit trust, direct-only and bad manifest")
