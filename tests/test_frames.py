"""Offline checks for both viewers' event streams and their separate cursors."""
import io
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
import threading

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'src'))
import server
from streamframes import frames


class Bytes(io.BytesIO):
    size = 1
    def read1(self, n):
        return super().read1(min(n, self.size))


class FrameTests(unittest.TestCase):
    def test_arbitrary_splits(self):
        raw = ('\ufeff: heartbeat\r\nevent: hello\r\ndata: {"version":"测试"}\r\n\r\n'
               'id: 23\nevent: world\ndata: {"kind":"战斗",\ndata: "id":23}\n\n'
               'event: cursor\rdata: {"scanned_id":32}\r\revent: dm\ndata: {"id":').encode()
        for n in [1, 2, 3, 4, 9, 17, 35, 16384]:
            with self.subTest(n=n):
                source = Bytes(raw)
                source.size = n
                self.assertEqual(list(frames(source)), [
                    ('', None, None),
                    ('hello', None, '{"version":"测试"}'.encode()),
                    ('world', '23', '{"kind":"战斗",\n"id":23}'.encode()),
                    ('cursor', None, b'{"scanned_id":32}')])

    def test_peer_closure_is_not_a_blank_line(self):
        self.assertFalse(list(frames(io.BytesIO(b'data: {"known":true}\n'))))
        with self.assertRaises(ValueError):
            next(frames(io.BytesIO(b'data: ' + b' ' * 1048576)))

    def subscriber(self):
        relay = SimpleNamespace(creds=SimpleNamespace(clean=lambda x:x, actor='viewer'), bonds=None,
                                cache=SimpleNamespace(guard=threading.Lock(), data={}))
        s = server.Stream(relay)
        q, _ = s.subscribe()
        s.consume(b'data: {"world_epoch":"a","version":"1.2.1","latest_id":10}', 'hello')
        self.assertEqual(q.get_nowait()[0], 'status')
        return s, q

    def test_notifications_upgrade_once_and_keep_their_own_namespace(self):
        s, q = self.subscriber()
        for name in ['ping','heartbeat','event-heartbeat','message']:
            s.consume(b'data: {"clock":43}', name)
        self.assertTrue(q.empty())
        brief = b'data: {"id":45,"from_id":"other"}'
        report = b'data: {"id":45,"kind":"combat_round","ref":{"round_report":{"round":1}}}'
        for msg in [brief, brief, report, report, b'data: {"id":45,"kind":"combat_round"}']:
            s.consume(msg, 'combat')
        self.assertEqual(q.get_nowait(), ('refresh', {'channel':'me'}))
        event, body = q.get_nowait()
        self.assertEqual(event, 'world_event')
        self.assertEqual(body.get('_stream'), 'combat')
        self.assertEqual(body['ref']['round_report']['round'], 1)
        self.assertTrue(q.empty())
        s.consume(brief, 'dm')
        self.assertEqual(q.get_nowait(), ('refresh', {'channel':'dm'}))
        self.assertEqual(s.cursor, 10)
        s.consume(b'data: {"id":45,"kind":"harvest_finished"}', 'world', '11')
        self.assertEqual(q.get_nowait(), ('world_event', {'id':45,'kind':'harvest_finished'}))
        self.assertEqual(s.cursor, 11)
        self.assertTrue(q.empty())

    def test_earlier_events_and_revisions_do_not_rewind_the_cursor(self):
        s, q = self.subscriber()
        for serial, record in [
            ('10', b'{"kind":"old"}'), ('12', b'{"kind":"train","id":95}'),
            ('11', b'{"kind":"harvest_finished"}'), ('11', b'{"kind":"harvest_finished"}'),
            ('11', b'{"kind":"harvest_finished","ref":{"qty":2}}'),
            ('13', b'{"kind":"breakthrough"}')
        ]:
            s.consume(b'data: '+record, 'world', serial)
        self.assertEqual(s.cursor, 13)
        events = [q.get_nowait()[1] for _ in range(q.qsize())]
        self.assertEqual([e['id'] for e in events], [95,11,11,13])
        self.assertEqual(events[2]['ref']['qty'], 2)
        s.consume(b'data: {"scanned_id":31}', 'cursor')
        s.consume(b'data: {"scanned_id":16}', 'cursor')
        s.consume(b'data: {"kind":"old"}', 'world', '26')
        self.assertEqual(s.cursor, 31)
        self.assertTrue(q.empty())
        # A reconnect's latest_id is its head, not proof of delivery.
        s.consume(b'data: {"world_epoch":"a","version":"1.2.1","latest_id":52}', 'hello')
        self.assertEqual(q.get_nowait()[1]['latest_id'], 31)
        s.consume(b'data: {"kind":"train"}', 'world', '32')
        self.assertEqual(q.get_nowait()[1]['id'],32)
        self.assertEqual(s.cursor, 32)

    def test_serial_only_world_can_be_completed_and_mismatched_hello_realigns(self):
        s, q = self.subscriber()
        s.consume(b'data: {}', 'world', '11')
        self.assertEqual(s.cursor, 11)
        self.assertTrue(q.empty())
        s.consume(b'data: {"kind":"harvest_finished"}', 'world', '11')
        self.assertEqual(q.get_nowait(), ('world_event', {'kind':'harvest_finished','id':11}))
        s.consume(b'data: {"actor_id":"elsewhere","world_epoch":"b","latest_id":80}', 'hello')
        self.assertTrue(s.realign)
        self.assertEqual((s.epoch, s.cursor), ('a',11))
        self.assertTrue(q.empty())

    def test_brief_and_full_events(self):
        r = SimpleNamespace(creds=SimpleNamespace(clean=lambda x: x, actor='one'),
                            bonds=None, cache=SimpleNamespace(guard=threading.Lock(), data={}))
        s = server.Stream(r)
        q, _ = s.subscribe()
        def feed(name, content, serial=None):
            s.consume(b'data: '+content, name, serial)
        feed('hello', b'{"world_epoch":"a","version":"1.2.1","latest_id":5}')
        feed('world', b'{"kind":"train"}', '6')
        feed('world', b'{"kind":"train","id":6}')
        for _ in range(4):
            feed('dm', b'{"id":7}')
            feed('combat', b'{"id":8}')
        self.assertEqual(s.cursor, 6)
        feed('cursor', b'{"scanned_id":9}')
        feed('cursor', b'{"scanned_id":3}')
        feed('combat', b'{"kind":"combat_round","id":400}')
        self.assertEqual(s.cursor, 9)
        feed('world', b'{"kind":"harvest_finished","id":10}')
        self.assertEqual(s.cursor, 10)
        rows = [q.get_nowait() for _ in range(q.qsize())]
        self.assertEqual([obj for event, obj in rows if event == 'refresh'],
                         [{'channel': 'dm'}, {'channel': 'me'}, {'channel': 'me'}])
        self.assertEqual([e['id'] for e in s.recent], [6, 400, 10])
        feed('hello', b'{"world_epoch":"b","version":"1.2.1","latest_id":999,"resume_id":32}')
        feed('dm', b'{"id":7}')
        self.assertEqual(s.cursor, 32)
        self.assertFalse(s.recent)
        self.assertEqual(q.get_nowait()[0], 'status')
        self.assertEqual(q.get_nowait(), ('refresh', {'channel': 'dm'}))
        self.assertTrue(q.empty())
        s.remove(q)


if __name__ == '__main__':
    unittest.main()
