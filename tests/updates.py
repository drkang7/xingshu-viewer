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
