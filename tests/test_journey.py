"""Offline integration fixture. No profile access, real credentials or external game calls."""
import io, http.client, json, sys, threading, time
from contextlib import contextmanager
from email.message import Message
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE/'src'))
import journey, server

ZONE = dict(id='herb_garden', name='青岚药谷', safety='safe', ring=0, x=1, y=1)
WORLD = dict(world_epoch='demo', version='0.10.2612.2904', zones={ZONE['id']:ZONE},
             world_time='演练', population=3, events=[], places=[], pools=[], orgs=[],
             domains={}, zone_counts={}, actors=[])
ME = dict(id='p_synthetic', name='松风', qi='35/100', realm='炼气初期', stamina=34, max_stamina=100, orgs=[])
LOOK = dict(me=ME, zone=ZONE, bag=[], here=dict(people=[], places=[], pools=[]))
KEY = 'synthetic-journey-test'

class Reply(io.BytesIO):
    def __init__(self, payload, mime='application/json', status=200):
        super().__init__(payload)
        self.status=status
        self.headers=Message()
        self.headers['Content-Type']=mime

class FakeGame:
    def __init__(self):
        self.requests=[]
    def open(self, req, timeout):
        self.requests.append(req)
        assert req.full_url.startswith(journey.REMOTE)
        assert not req.has_header('Cookie')
        kind=urlsplit(req.full_url).path[5:]
        if kind=='stream':
            return Reply(b'event: hello\ndata: {"world_epoch":"demo","latest_id":1,"actor_id":"p_synthetic"}\n\n','text/event-stream')
        if kind=='snapshot':
            data=dict(snapshot=WORLD,revision='1')
            if req.has_header('Authorization'):
                data.update(look=LOOK,here=LOOK['here'])
        elif kind=='look':
            data=LOOK
        elif kind=='messages':
            data={'messages':[]}
        else:
            data={'echo':KEY,'id':'test'}
        return Reply(json.dumps(dict(ok=True,data=data)).encode())

class Local(server.Handler):
    def route(self):
        path=urlsplit(self.path).path
        if path=='/' or path.startswith('/static/') or path=='/journey':
            return super().route()
        if path=='/api/stream':
            return self.respond(204,'text/event-stream',b'')
        if path=='/api/health':
            return self.json_reply(200,dict(ok=True,guest=self.server.guest,readonly=True))
        data={'/api/world':WORLD,'/api/me':LOOK,'/api/messages':{'messages':[]},
              '/api/affinity':{},'/api/contracts':{'contracts':[]}}.get(path,{})
        self.json_reply(200,dict(ok=True,data=data,observed_at=time.time()))

@contextmanager
def fixture():
    upstream=FakeGame()
    srv=server.LocalServer(('127.0.0.1',0),Local)
    srv.guest=False
    srv.relay=SimpleNamespace(creds=SimpleNamespace(redact=(),encode=lambda obj:json.dumps(obj).encode()))
    srv.journey=journey.Journey(srv.server_port,lambda:upstream,lambda:None)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        yield srv,upstream
    finally:
        srv.shutdown()
        srv.server_close()

def request(port, path, method='GET', headers=None, body=None):
    conn=http.client.HTTPConnection('127.0.0.1',port,timeout=4)
    try:
        conn.request(method,path,body=body,headers=headers or {})
        reply=conn.getresponse()
        return reply.status,reply.read(),dict(reply.getheaders())
    finally:
        conn.close()

def test_journey():
    ports = [journey.Journey(port, None, None).preferred for port in range(12800,38836)]
    assert len(ports)==len(set(ports)) and min(ports)>38835 and max(ports)<65536
    with fixture() as (viewer,fake):
        v=viewer.server_port
        assert request(v,'/journey')[0]==403 and viewer.journey.http is None
        assert request(v,'/api/move','POST')[0]==405
        assert request(v,'/journey',headers={'X-Viewer-Mode':'manual','Sec-Fetch-Site':'cross-site'})[0]==403
        s,raw,_=request(v,'/journey',headers={'X-Viewer-Mode':'manual'})
        assert s==200
        port=json.loads(raw)['port']
        assert port!=v and viewer.journey.http.server_address==('127.0.0.1',port)
        assert request(v,'/journey',headers={'X-Viewer-Mode':'manual'})[1]==raw
        origin=f'http://127.0.0.1:{port}'
        base=f'http://127.0.0.1:{v}'
        code,html,head=request(port,'/')
        assert code==200 and base.encode() in html and '__VIEWER' not in html.decode()
        assert 'frame-ancestors '+base in head['Content-Security-Policy']
        assert request(port,'/../server.py')[0]==404
        assert request(port,'/api/snapshot',headers={'Host':'unrelated.example'})[0]==403
        assert request(port,'/api/profile')[0]==405
        assert request(port,'/api/move','POST',{'Origin':base},b'{}')[0]==403
        assert request(port,'/api/move','POST',{},b'{}')[0]==403
        assert request(port,'/api/stream')[0]==401
        assert request(port,'/api/stream?since_id=-1')[0]==400
        assert request(port,'/api/look?cookie=bad')[0]==400
        assert request(port,'/api/messages',headers={'Sec-Fetch-Site':'cross-site'})[0]==403
        assert request(port,'/api/health','OPTIONS')[0]==405
        assert request(port,'/api/admin','POST',{'Origin':origin},b'{}')[0]==405
        hdr={'Authorization':'Bearer '+KEY,'Content-Type':'application/json','Origin':origin,'Cookie':'ignore=yes'}
        for path,body,status in [('/api/move?bad','{}',400),('/api/use','[]',400),
                                  ('/api/train','x'*131073,413)]:
            assert request(port,path,'POST',hdr,body)[0]==status
        assert not fake.requests
        for verb in sorted(journey.READ):
            status,body,_=request(port,'/api/'+verb,headers=hdr)
            assert status==200 and KEY.encode() not in body
            if verb=='stream':assert body.startswith(b'event: hello')
        for verb in sorted(journey.WRITE):
            arg=b'{"idem_key":"demo","qty":1}'
            status,body,_=request(port,'/api/'+verb,'POST',hdr,arg)
            assert status==200 and KEY.encode() not in body
            req=fake.requests[-1]
            assert req.data==arg and req.full_url==journey.REMOTE+verb
            assert req.get_header('Authorization')=='Bearer '+KEY and not req.has_header('Cookie')
        assert len(fake.requests)==len(journey.READ)+len(journey.WRITE)
        print('PASS: viewer write denial, separate port, origin checks, static files, no forwarded cookies,',
              len(journey.READ),'reads incl. stream,',len(journey.WRITE),'writes to fixtures only')

if __name__=='__main__':
    test_journey()
