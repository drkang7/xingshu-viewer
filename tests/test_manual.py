"""Offline tests for the split between observer requests and manual intents."""
from __future__ import annotations
import io
import http.client
import json
import secrets
import sys
import threading
import unittest
from contextlib import contextmanager
from email.message import Message
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlsplit

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src'))
import manual
import server

class TestReply(io.BytesIO):
    def __init__(self, data, code=200, mime='application/json'):
        self.headers=Message()
        self.headers['Content-Type']=mime
        self.status=code
        super().__init__(data)

class Upstream:
    def __init__(self):
        self.calls=[]
        self.reply=None
    def open(self,req,timeout=None):
        parts=urlsplit(req.full_url)
        assert parts.scheme=='https' and parts.hostname==urlsplit(manual.URL).hostname
        assert req.get_header('Origin') is None and req.get_header('Cookie') is None
        self.calls.append(req)
        if self.reply is not None:
            return self.reply
        return TestReply(b'{"ok":true,"data":{}}')

@contextmanager
def fixture():
    srv=server.LocalServer(('127.0.0.1',0),server.Handler)
    srv.relay=SimpleNamespace(creds=SimpleNamespace(encode=lambda data:json.dumps(data).encode(),redact=()))
    fake=Upstream()
    srv.manual=manual.Manual(lambda:fake)
    t=threading.Thread(target=srv.serve_forever,daemon=True)
    t.start()
    try:yield srv,fake
    finally:
        srv.shutdown()
        srv.server_close()
        t.join(timeout=4)

class Manual(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cm=fixture()
        cls.srv,cls.fake=cls.cm.__enter__()
    @classmethod
    def tearDownClass(cls):
        cls.cm.__exit__(None,None,None)
    def setUp(self):
        self.key=secrets.token_hex(20)
        self.auth='Bearer '+self.key
        self.srv.manual.linked=None
        self.fake.calls.clear();self.fake.reply=None
    def take(self,path,method='GET',**opts):
        host='127.0.0.1:'+str(self.srv.server_port)
        con=http.client.HTTPConnection(host,timeout=5)
        headers={'Origin':'http://'+host,'Sec-Fetch-Site':'same-origin','X-Game-Intent':'manual','Authorization':self.auth}
        if method=='POST':
            headers['Content-Type']='application/json'
        headers.update(opts.get('headers',{}))
        data=opts.get('body',b'{}' if method=='POST' else None)
        try:
            con.request(method,path,data,{k:v for k,v in headers.items() if v is not None})
            resp=con.getresponse()
            raw=resp.read()
            return resp.status,raw
        finally:con.close()
    def test_get_post_surface(self):
        self.assertEqual((len(manual.READ),len(manual.WRITE)), (8,20))
        for method,paths in (('GET',manual.READ),('POST',manual.WRITE)):
            for path in sorted(paths):
                with self.subTest(method=method,path=path):
                    link=path=='account/register'
                    self.fake.reply=TestReply(b'data: {"ok":true}\n\n',200,'text/event-stream') if path=='stream' else None
                    status,_=self.take('/manual/'+path,method,headers={'Authorization':None} if link else {})
                    self.assertEqual(status,200)
                    req=self.fake.calls[-1]
                    self.assertEqual(req.get_method(),method)
                    self.assertEqual(req.full_url,manual.URL+path)
                    self.assertEqual(req.get_header('Authorization'),None if link else self.auth)
        self.assertEqual(len(self.fake.calls),28)
    def test_boundary(self):
        for suffix,hdr in [
          ('move',{'Origin':None}),('train',{'Origin':'https://example.invalid'}),
          ('give',{'Host':'example.invalid'}),('take',{'X-Game-Intent':None}),
          ('trade',{'Sec-Fetch-Site':'cross-site'}),('say',{'Authorization':None}),
          ('say',{'Content-Type':'text/plain'}),('say',{'X-Linked-Spirit':'bound'}),
          ('account/register',{}),('say?text=test',{}),('unknown',{})]:
            self.assertGreaterEqual(self.take('/manual/'+suffix,'POST',headers=hdr)[0],400)
        for path in ('move','look','contract','me','stream','messages','world'):
            self.assertEqual(self.take('/api/'+path,'POST')[0],405)
        self.assertEqual(self.take('/manual/move')[0],405)
        self.assertEqual(self.take('/manual/say','POST',body=b'{"text":"a","text":"b"}')[0],400)
        self.assertEqual(self.take('/manual/snapshot?panel=a&panel=b')[0],400)
        self.assertEqual(self.take('/manual/stream?target=p_unknown')[0],400)
        self.assertEqual(self.take('/manual/look?token=test')[0],400)
        self.assertEqual(self.fake.calls,[])
    def test_source(self):
        self.srv.manual.linked=lambda s:self.key if s=='bound' else None
        hdr={'X-Linked-Spirit':'bound','Authorization':None}
        self.assertEqual(self.take('/manual/look?target=test',headers=hdr)[0],200)
        self.assertEqual(self.fake.calls[-1].get_header('Authorization'),self.auth)
        self.srv.manual.linked=None
        self.assertEqual(self.take('/manual/look',headers=hdr)[0],403)
        self.assertEqual(len(self.fake.calls),1)
    def test_receipts(self):
        secret=secrets.token_hex(24)
        data={'ok':True,'data':{'owner_token':secret,'play_token':secret,'is_owner_token':False,
              'private':[{'access_token':secret,'note':self.key+' note'}],'text':'ordinary text'}}
        self.fake.reply=TestReply(json.dumps(data).encode())
        code,body=self.take('/manual/snapshot')
        self.assertEqual(code,200)
        self.assertNotIn(secret.encode(),body)
        self.assertNotIn(self.key.encode(),body)
        self.assertIn(b'ordinary text',body)
        self.assertEqual(json.loads(body)['data']['is_owner_token'],False)
        self.fake.reply=TestReply(b'data: '+json.dumps(data).encode()+b'\n\n',200,'text/event-stream')
        status,body=self.take('/manual/stream')
        self.assertEqual(status,200)
        self.assertNotIn(secret.encode(),body)
        self.assertNotIn(self.key.encode(),body)
        self.fake.reply=TestReply(json.dumps(data).encode())
        status,body=self.take('/manual/account/register','POST',headers={'Authorization':None})
        reply=json.loads(body)
        self.assertEqual(reply['data']['owner_token'],secret)
        self.assertNotIn('access_token',reply['data']['private'][0])
    def test_dont_replay_writes(self):
        self.fake.reply=TestReply(b'invalid',502)
        code,_=self.take('/manual/take','POST')
        self.assertGreaterEqual(code,400)
        self.assertEqual(len(self.fake.calls),1)
        self.fake.reply=TestReply(b'',307)
        self.assertEqual(self.take('/manual/take','POST')[0],502)
        self.assertEqual(len(self.fake.calls),2)
    def test_assets_and_response_headers(self):
        con=http.client.HTTPConnection('127.0.0.1',self.srv.server_port,timeout=5)
        try:
            con.request('GET','/')
            r=con.getresponse()
            self.assertEqual(r.status,200)
            self.assertIn("frame-src 'none'",r.headers['Content-Security-Policy'])
            self.assertNotIn(b'<iframe',r.read())
        finally:con.close()

if __name__=='__main__':unittest.main()
