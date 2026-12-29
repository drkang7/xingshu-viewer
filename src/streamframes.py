"""Read complete event-stream frames before decoding or scrubbing their JSON."""
from collections import OrderedDict
import re

_LINE = re.compile(br'[\r\n]')
_MAX_FRAME = 1024 * 1024


def frames(reply):
    """Yield event, numeric SSE id and data (None for a keepalive).

    HTTPResponse.read1 does not wait for a full buffer on a quiet stream.
    Keep bytes until dispatch so split UTF-8 and split CRLF remain intact.
    A disconnect does not constitute a blank line.
    """
    read = getattr(reply, 'read1', None) or reply.readline
    name, serial, parts = '', None, []
    line = bytearray()
    size = 0
    cr = False
    first = True
    while data := read(16384):
        i = 0
        while i < len(data):
            if cr:
                cr = False
                if data[i] == 10:
                    i += 1
                    continue
            match = _LINE.search(data, i)
            end = match.start() if match else len(data)
            size += end - i
            if size > _MAX_FRAME:
                raise ValueError('oversize event')
            line.extend(data[i:end])
            if not match:
                break
            cr = data[end] == 13
            i = end + 1
            value = bytes(line)
            line.clear()
            if first:
                value = value.removeprefix(b'\xef\xbb\xbf')
                first = False
            if not value:
                if parts:
                    yield name, serial, b'\n'.join(parts)
                name, serial, parts = '', None, []
                size = 0
                continue
            if value.startswith(b':'):
                size -= len(value)
                yield '', None, None
                continue
            key, _, value = value.partition(b':')
            value = value.removeprefix(b' ')
            if key == b'data':
                parts.append(value)
            elif key == b'event':
                name = value.decode('ascii') if re.fullmatch(rb'[\w-]{0,80}', value) else 'unsupported'
            elif key == b'id':
                serial = value.decode('ascii') if re.fullmatch(rb'[0-9]{1,21}', value) else None


def number(value, default=-1):
    return int(value) if type(value) in (int, str) and re.fullmatch(r'[0-9]{1,21}', str(value)) else default


def conceal(row, actor, *, event=False):
    """Respect the game's unsigned channel on both snapshots and live frames."""
    if not isinstance(row, dict) or not row.get("anonymous"):
        return row
    own = row.get("outgoing") is True or bool(actor and row.get("actor_id" if event else "from_id") == actor)
    if own:
        return row
    # Preserve only the text of the unsigned contribution and its public evidence.
    keep = ("id", "at", "channel", "anonymous", "cited_evidence")
    if event:
        keep += ("kind", "visibility", "zone_id", "target_id")
    out = {k:row[k] for k in keep if k in row}
    if event:
        ref = row.get("ref")
        if isinstance(ref, dict):
            out["ref"] = {k:ref[k] for k in ("message_id","evidence_id") if k in ref}
        out["summary"] = "匿影传音"
    else:
        out["from_name"] = "匿影来信"
    raw = row.get("ugc")
    if isinstance(raw, dict):
        out["ugc"] = {k:raw[k] for k in ("text","fenced","untrusted_ugc","field") if k in raw}
    elif isinstance(raw, str):
        out["ugc"] = raw
    return out


class FrameWindow:
    """In-memory sequence window, independent of the actor's saved cursors."""
    def __init__(self, cursor=-1):
        self.seen = OrderedDict()
        self.resume(cursor)

    def resume(self, cursor):
        self.floor = self.high = cursor

    def accept(self, name, serial, row, actor=''):
        if not isinstance(row, dict) or name not in ('', 'message', 'world', 'dm', 'combat', 'cursor', 'hello'):
            return
        if name == 'hello' or not name and 'world_epoch' in row and not row.get('kind'):
            hello = {k:row[k] for k in ('world_epoch','version','actor_id','latest_id','resume_id') if k in row}
            return 'hello', None, hello, True
        if name == 'cursor':
            scanned = number(row.get('scanned_id'))
            if scanned < self.high or scanned < 0:
                return
            self.resume(scanned)
            return 'cursor', None, {'scanned_id': scanned}, True
        kind = row.get('kind')
        seq = number(serial, number(row.get('id')))
        if name == 'world' and not kind:
            # A bodyless world event can still be completed under the same
            # ID. Do not turn it into a lower bound on the next report.
            if seq <= self.high:
                return
            self.high = seq
            return 'cursor', None, {'scanned_id': seq}, True
        if not kind and name not in ('dm', 'combat'):
            # Unknown keepalives are not implicit commands to reread a role.
            if row.get('channel') == 'dm' or number(row.get('message_id')) >= 0:
                name = 'dm'
            elif row.get('channel') == 'combat' or row.get('combat_id'):
                name = 'combat'
            else:
                return
        lane = name if name in ('dm', 'combat') else 'world'
        ident = number(row.get('id'), seq)
        data = dict(conceal(row, actor, event=True)) if kind else {}
        data.pop('_stream', None)
        if ident >= 0:
            data['id'] = ident
        if lane != 'world':
            # The generated client callback receives JSON but not event names.
            # A bare notification needs no text, identity, or inventory.
            data['_stream'] = lane
        elif seq < 0:
            return
        key = (lane, ident)
        prev = self.seen.get(key)
        if lane == 'world' and name != 'message':
            if seq <= self.floor and prev is None:
                return
            # A late result can complete an earlier dispatch. Forward it as
            # a non-advancing message so a native stream consumer accepts it.
            name = 'message' if seq <= self.high else 'world'
            self.high = max(self.high, seq)
        if ident >= 0:
            if prev is not None and (not kind or all(prev.get(k) == v for k,v in data.items())):
                if name == 'world':
                    return 'cursor', None, {'scanned_id': seq}, False
                return
            self.seen[key] = data
            self.seen.move_to_end(key)
            if len(self.seen) > 120:
                self.seen.popitem(last=False)
        return name, seq, data, prev is None
