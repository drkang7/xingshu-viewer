"""Browser integration on the actual loopback handler against an in-memory world."""
from __future__ import annotations
from types import SimpleNamespace
from urllib.parse import urlsplit,parse_qs
import json
import secrets
import time
import threading
import argparse
from test_manual import fixture,TestReply
from scene_ui import open_page,browser,sync_playwright,shot,dismiss_style,emit,check,Path

PLACE='spirit_market'
ZONE=dict(id=PLACE, name='坊市',safety='safe',protected=True,ring=0,x=15,y=31,neighbors=['central_plaza'])
OTHER=dict(id='central_plaza',name='广场',safety='safe',protected=True,ring=0,x=34,y=35,neighbors=[PLACE])
NAMES=['松风','旭尘']
PEERS=['p_synthetic_A','p_synthetic_B']
REPLY='qa_peer_123'
WORLD=dict(world_epoch='test',world_time='12:00',population=3,version='test',zone_counts={},zones={PLACE:ZONE,OTHER['id']:OTHER},
           domains={},events=[],orgs=[],places=[],pools=[],actors=[dict(name='洒然',id='p_peer',zone_id=PLACE)])
class World:
    def __init__(self):
        self.posts=[];self.keys=[secrets.token_hex(27) for i in NAMES];self.health=[]
    def read(self,path,params):
        assert path=='/api/world'
        return dict(ok=True,data=WORLD,observed_at=time.time())
    def open(self, req,timeout):
        url=urlsplit(req.full_url)
        assert url.netloc=='xian.orzi.me'
        params=parse_qs(url.query)
        verb=url.path[5:]
        key=req.get_header('Authorization').split(' ',1)[1]
        assert key not in req.full_url
        actor=self.keys.index(key)
        me=dict(id=PEERS[actor],name=NAMES[actor],qi='35/100',realm='炼气初期',orgs=[],stamina=40,max_stamina=100,
                is_owner_token=True)
        look=dict(me=me,zone=ZONE,bag=[],here=dict(people=[],places=[],pools=[]))
        if req.get_method()=='POST':
            body=json.loads(req.data)
            self.posts.append([actor,verb,body])
            data=dict(message_id=150+len(self.posts)) if verb=='say' else {'ok':True}
        elif verb=='snapshot':
            data=dict(snapshot=WORLD,look=look,here=look['here'],revision='r001')
        elif verb=='stream':
            ev=json.dumps({'world_epoch':'test','latest_id':42,'actor_id':me['id']})
            return TestReply(('event: hello\ndata: '+ev+'\n\n').encode(),200,'text/event-stream')
        elif verb=='messages':
            rows=[]
            if params.get('channel')==['dm']:
                rows=[dict(id=8+actor,channel='dm',from_id='p_peer',from_name='洒然',at='2026-01-01 09:55:02',unread=True,
                        ugc={'text':'来信仅致'+NAMES[actor]+' <img src="_bad" id="injection"> '})]
            data=dict(messages=rows,world_epoch='test')
        elif verb=='look':
            data=me if 'target' in params else look
        elif verb=='chronicle':
            data=dict(events=[dict(id=61,actor_id=me['id'],kind='move',summary='查阅旧事',at='2026-01-02 12:30:11')])
        else:data={}
        data.update(access_token=key)
        return TestReply(json.dumps(dict(ok=True,data=data)).encode())
def checks(p,errors,world,out):
    p.wait_for_selector('#actor-entry')
    p.locator('#intro').wait_for(state='hidden')
    def enter(i):
        p.keyboard.press('a')
        p.locator('#actor-switch').get_by_text('接入真人号',exact=True).click()
        field=p.locator('.passport input[type=password]').first
        field.fill(world.keys[i])
        field.press('Enter')
        p.wait_for_function('v=>document.querySelector("#name").textContent===v',arg=NAMES[i])
        p.wait_for_timeout(470)
        dismiss_style(p)
        p.wait_for_timeout(200)
        assert not p.locator('iframe').count()
        assert not p.locator('#soul-switch').is_visible()
        assert p.locator('#action-entry').is_visible()
        assert world.keys[i] not in p.content()
        assert world.keys[i] not in p.evaluate("JSON.stringify([localStorage,sessionStorage])")
        assert not p.evaluate("async()=>JSON.stringify((await import('/static/core.js')).S).includes('access_token')")
    enter(0)
    assert not world.posts
    emit(p,'mail',dict(ch='dm'))
    p.locator('.dm-message.incoming').first.wait_for()
    assert '来信仅致松风' in p.locator('#mail').inner_text()
    assert not p.locator('#injection').count()
    p.get_by_text('未读来信',exact=True).first.click()
    p.locator('.unread-letter').first.wait_for()
    p.wait_for_timeout(250)
    assert not world.posts
    p.get_by_text('已读',exact=True).last.click()
    p.get_by_text('已阅',exact=True).last.wait_for()
    assert world.posts[0][:2]==[0,'messages/read']
    assert world.posts[0][2]['ids']==[8] and world.posts[0][2]['world_epoch']=='test'
    p.keyboard.press('Escape')
    p.locator('.mailLaunch').click()
    field=p.locator('.paperDraft textarea')
    field.fill('第一人的草稿')
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    enter(1)
    emit(p,'mail',dict(ch='dm'))
    p.locator('.dm-message.incoming').first.wait_for()
    assert '来信仅致松风' not in p.locator('#mail').inner_text()
    p.locator('.mailLaunch').click()
    field=p.locator('.paperDraft textarea')
    assert not field.input_value()
    field.fill('此条仅本地')
    field.press('Enter')
    p.locator('.paperDraft:not(.atlas-search)').wait_for(state='hidden')
    assert len(world.posts)==2 and world.posts[-1][:2]==[1,'say']
    assert world.posts[-1][2]['target_id']=='p_peer'
    p.keyboard.press('Escape')
    p.keyboard.press('m')
    p.locator('#atlas .mapSearch').click()
    p.get_by_placeholder('地名、地貌、产业、商号、编号').fill('广场')
    p.locator('.atlas-results .atlas-star').first.click()
    p.locator('.atlas-match').first.click()
    assert p.locator('.gazette .atlas-star.saved').count()
    p.keyboard.press('Escape')
    p.keyboard.press('r')
    p.get_by_role('button',name='留影与日报').click()
    p.locator('.watch-guide button').click()
    p.get_by_text('查阅旧事',exact=True).first.wait_for()
    p.keyboard.press('Escape')
    p.keyboard.press('a')
    p.get_by_text('锁定真人号',exact=True).click()
    p.wait_for_function("document.body.classList.contains('visitor')")
    assert not p.evaluate("async()=>(await import('/static/pilot.js')).pilot.roles().filter(x=>!x.demo).length")
    assert not p.locator('#watch-action').is_visible()
    assert not p.locator('.paperDraft textarea').count()
    assert len(world.posts)==2
    assert not errors,errors

def test_manual_ui(output=None):
    with fixture() as (srv,fake),sync_playwright() as p:
        world=World()
        srv.manual.opener=lambda:world
        srv.public=True
        srv.relay.read=world.read
        srv.stream=SimpleNamespace(connected=False)
        srv.releases=SimpleNamespace(read=lambda **kw:{'ok':False})
        srv.soul=SimpleNamespace(dispatch=lambda h,flag:h.json_reply(403,{'ok':False}))
        srv.relay.creds.get=lambda:('','')
        with browser(p) as b:
            page,errors=open_page(b,'http://127.0.0.1:'+str(srv.server_port),1376,820)
            try:checks(page,errors,world,output)
            except Exception:
                print("browser errors",errors[:5],flush=True)
                if output:shot(page,output,'identity-tests',0)
                raise
            finally:page.close()
    print("Manual identities, read receipts, private text, direct replies, navigation, timeline, lock and isolation OK.")
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--failure-shots',type=Path)
    test_manual_ui(ap.parse_args().failure_shots)
