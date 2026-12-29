"""星枢观景台 • fixed-destination, read-only loopback relay. No game client imports."""
from __future__ import annotations

from collections import OrderedDict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import queue
import re
import socket
import ssl
import threading
import time
from bonds import Archive
from manual import Manual
from streamframes import FrameWindow, conceal, frames
from urllib import error, parse, request

BASE = Path(__file__).resolve().parent
STATIC = BASE / "static"
ORIGIN = "https://xian.orzi.me"
from releases import VERSION, ReleaseCheck
BUILD = "xingshu-jing-" + VERSION
ID = re.compile(r"[a-zA-Z0-9_:-]{1,64}")
CHANNELS = ("room", "dm", "board", "org")
TYPES = {".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".png": "image/png",
         ".woff2": "font/woff2", ".ico": "image/x-icon"}
HIDDEN = re.compile(r"token|credential|authorization|password|secret|invite|cookie|api[_-]?key|memo.*ugc|^audit_logs$|^vault_items$|^vault_note$|^recent_evidences$|^__proto__$|^constructor$|^prototype$", re.I)
LABELS = re.compile(r"(?i)(?:\b(?:play[_-]?token|owner[_-]?token|access[_-]?token|invite\.local|authorization|password|secret|api[_-]?key)\b[\s'\"=:：]*(?:bearer\s+)?[\w./+~-]*|\bbearer\s+[\w.+/~•-]*|\bxingshu-[a-z0-9_-]{10,})")
MAX_BYTES = 8 * 1024 * 1024


def failure(code="UPSTREAM"):
    return {"ok": False, "error": {"error_code": code}}


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def secure_opener():
    try:
        import certifi
        ctx = ssl.create_default_context(cafile=certifi.where())
    except (ImportError, OSError):
        ctx = ssl.create_default_context()
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    return request.build_opener(NoRedirect(), request.HTTPSHandler(context=ctx))


class Credentials:
    """Only this object opens the profile, always in read mode. No profile cursors."""
    def __init__(self, path=None):
        self.path, self.guard = path, threading.Lock()
        self.stamp = self.current = None
        self.redact = ()
        self.actor = ""

    def get(self):
        if self.path is None:
            return "", None
        with self.guard:
            try:
                s = self.path.stat()
                stamp = (s.st_mtime_ns, s.st_size, s.st_ino)
                if self.stamp != stamp:
                    obj = json.loads(self.path.read_text(encoding="utf-8-sig"))
                    actor, key = obj.get("actor_id"), obj.get("play_token")
                    if not isinstance(actor, str) or not ID.fullmatch(actor):
                        raise ValueError
                    if not isinstance(key, str) or not re.fullmatch(r"[!-~]{1,4096}", key):
                        raise ValueError
                    if str(obj.get("url") or ORIGIN).rstrip("/") != ORIGIN:
                        raise ValueError
                    if self.actor and self.actor != actor:
                        raise ValueError  # a new identity requires a fresh relay
                    self.actor = actor
                    self.current = key
                    secrets = {v for k, v in obj.items() if HIDDEN.search(k)
                               and isinstance(v, str) and v}
                    variants = {s for v in secrets for s in
                                (v, parse.quote(v, safe=""), json.dumps(v, ensure_ascii=False)[1:-1])}
                    self.redact = tuple(sorted(set(self.redact).union(variants), key=len, reverse=True))
                    self.stamp = stamp
            except (ValueError, OSError, TypeError, AttributeError):
                self.stamp = self.current = None
            return self.actor, self.current

    def clean(self, value):
        if isinstance(value, str):
            for secret in self.redact:
                value = value.replace(secret, "•••")
            return LABELS.sub("•••", value)
        if isinstance(value, dict):
            return {self.clean(k): self.clean(v) for k, v in value.items()
                    if isinstance(k, str) and not HIDDEN.search(k)}
        if isinstance(value, list):
            return [self.clean(i) for i in value]
        if isinstance(value, float) and not math.isfinite(value):
            return None
        return value

    def encode(self, obj):
        safe = self.clean(obj)
        out = json.dumps(safe, ensure_ascii=False, separators=(",", ":"))
        for secret in self.redact:
            if secret in out:
                return b'{"ok":false,"error":{"error_code":"REDACTED"}}'
        return out.encode("utf-8", "replace")


class Cache:
    """Bounded single flight. A failed read is damped too. No refresh bypass."""
    def __init__(self):
        self.data = OrderedDict()
        self.guard = threading.Condition()
        self.busy = set()

    def peek(self, key):
        with self.guard:
            if key in self.data and self.data[key][0] > time.monotonic():
                return self.data[key][1]

    def read(self, key, ttl, fetch):
        with self.guard:
            if not self.guard.wait_for(lambda: key not in self.busy, timeout=28):
                return failure("BUSY")
            hit = self.peek(key)
            if hit is not None:
                return hit
            self.busy.add(key)
        result = failure()
        try:
            result = fetch()
        except Exception:
            result = failure()
        finally:
            with self.guard:
                self.busy.discard(key)
                duration = ttl if result.get("ok") else 8
                self.data[key] = (time.monotonic() + duration, result)
                self.data.move_to_end(key)
                while len(self.data) > 384:
                    self.data.popitem(last=False)
                self.guard.notify_all()
        return result


def valid_cursor(value):
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_:.+/=~-]{1,256}", value) is not None


def check_contract_scope(args):
    # Cursor is accepted only internally, from the previous server page.
    if (("zone" in args and not re.fullmatch(r"[a-z][a-z0-9_]{0,63}", args["zone"]))
            or ("place" in args and not re.fullmatch(r"pl_[a-zA-Z0-9_]{1,61}", args["place"]))
            or ("mine" in args and args["mine"] != "1")
            or ("cursor" in args and not valid_cursor(args["cursor"]))):
        raise ValueError


def public_snapshot(data):
    # Keep the denylist for "secret" everywhere. Rebuild just the typed, public
    # map marker before the normal recursive key and credential scrub.
    data = dict(data)
    data.pop("realm_opening", None)
    opened = data.pop("active_secret_realm", None)
    if not isinstance(opened, dict):
        return data
    zone = opened.get("zone_id")
    if not isinstance(zone, str) or not re.fullmatch(r"[a-z][a-z0-9_]{0,63}", zone):
        return data
    marker = {"zone_id": zone}
    title = opened.get("title")
    if isinstance(title, str):
        marker["title"] = title
    minutes = opened.get("remaining_min")
    if type(minutes) in (float, int) and 0 <= minutes <= 100000:
        marker["remaining_min"] = minutes
    data["realm_opening"] = marker
    return data


def native_recipients(version):
    # v0.9 supplies outgoing/to_id in the message envelope itself.
    match = re.match(r"^v?(\d{1,4})\.(\d{1,4})(?:\D|$)", str(version or ""))
    return bool(match and tuple(map(int, match.groups())) >= (0, 9))


class Relay:
    """No URL, header, method or arbitrary query is ever copied from the browser."""
    def __init__(self, creds):
        self.creds = creds
        self.bonds = None
        self.open = secure_opener().open
        self.cache = Cache()
        self.turn = threading.Lock()
        self.available = threading.BoundedSemaphore(3)
        self.next_at = 0.0
        self.limited_to = 0.0

    def build_request(self, path, params):
        paths = {
            "/api/snapshot": set(), "/api/contracts": {"cursor", "zone", "place", "mine"}, "/api/messages": {"channel", "limit", "org_id"},
            "/api/look": {"target", "all", "page"}, "/api/stream": {"since_id"},
        }
        if path not in paths or not set(params).issubset(paths[path]):
            raise ValueError
        if path == "/api/messages":
            if (params.get("channel") not in CHANNELS or params.get("limit") != "50"
                    or ("org_id" in params and (params["channel"] != "org" or not ID.fullmatch(params["org_id"])))):
                raise ValueError
        if path == "/api/contracts":
            check_contract_scope(params)
        if path == "/api/stream" and not re.fullmatch(r"-1|[0-9]{1,21}", str(params.get("since_id"))):
            raise ValueError
        if path == "/api/look":
            if "target" in params:
                if len(params) != 1 or not ID.fullmatch(params["target"]):
                    raise ValueError
            elif params.get("all") != "1" or str(params.get("page", "1")) not in ("1","2","3","4","5"):
                raise ValueError
        url = ORIGIN + path + (("?" + parse.urlencode(params)) if params else "")
        mime = "text/event-stream" if path == "/api/stream" else "application/json"
        req = request.Request(url, method="GET", headers={"Accept": mime, "User-Agent": "XingshuViewer/3-RO"})
        if path != "/api/snapshot":
            _, token = self.creds.get()
            if not token:
                raise ValueError
            req.add_unredirected_header("Authorization", "Bearer " + token)
        return req

    def get(self, path, **params):
        if not self.available.acquire(timeout=3):
            return failure("BUSY")
        try:
            with self.turn:
                if time.monotonic() < self.limited_to:
                    return failure("COOLDOWN")
                time.sleep(max(0, self.next_at - time.monotonic()))
                self.next_at = time.monotonic() + 0.58
            initial = self.bonds.epoch if self.bonds else None
            req = self.build_request(path, params)
            with self.open(req, timeout=13) as resp:
                raw = resp.read(MAX_BYTES + 1)
            if len(raw) <= MAX_BYTES:
                obj = json.loads(raw)
                if isinstance(obj, dict) and obj.get("ok") and isinstance(obj.get("data"), (dict, list)):
                    data = obj["data"]
                    if path == "/api/snapshot" and isinstance(data, dict):
                        data = public_snapshot(data)
                    clean = self.creds.clean(data)
                    if self.bonds:
                        try:
                            self.bonds.capture(path, clean, params, initial)
                        except Exception:
                            self.bonds.error = True  # an archive fault must not interrupt observation
                    return {"ok": True, "data": clean, "observed_at": time.time()}
        except error.HTTPError as exc:
            if exc.code == 429:
                self.limited_to = time.monotonic() + 60
            exc.close()
            return failure("HTTP_" + str(exc.code))
        except Exception:
            pass
        finally:
            self.available.release()
        return failure()

    def inspect(self, target):
        ttl = 150 if target.startswith("pl_") else 90 if target.startswith(("it_", "org_")) else 24
        return self.cache.read(("detail", target), ttl, lambda: self.get("/api/look", target=target))

    def me(self):
        look = self.get("/api/look", all="1")
        if not look.get("ok"):
            return look
        data = look["data"]
        for key in ("pending", "hints", "memo_preview_ugc"):
            data.pop(key, None)
        actor = data.get("me", {}).get("id", "")
        if actor != self.creds.get()[0]:
            return failure("PROFILE")
        for n in range(2, 6):
            more = data.get("more") or {}
            if not isinstance(more, dict) or not any(more.values()):
                break
            page = self.get("/api/look", all="1", page=str(n)).get("data")
            if not page or page.get("zone", {}).get("id") != data.get("zone", {}).get("id"):
                break
            for field in ("bag", "people", "places", "ground", "arrays", "pools"):
                a, b = (data, page) if field == "bag" else (data.setdefault("here", {}), page.get("here", {}))
                if b.get(field):
                    known = {i.get("id") for i in a.setdefault(field, [])}
                    a[field].extend(i for i in b[field] if i.get("id") not in known)
            data["more"] = page.get("more")
        det = self.inspect(actor)
        data["me_detail"] = det.get("data", {})
        data["bag_details"] = {}
        for item in data.get("bag", []):
            iid = item.get("id")
            prior = self.cache.peek(("detail", iid))
            if prior and prior.get("ok"):
                if prior["data"].get("version", item.get("v")) == item.get("v"):
                    data["bag_details"][iid] = prior["data"]
                else:
                    with self.cache.guard:
                        self.cache.data.pop(("detail", iid), None)
        return look

    def contracts(self, **filters):
        # Only an opaque cursor from the previous official response can advance.
        # Bounded, throttled and shared across tabs. Never accept a browser cursor.
        result = self.get("/api/contracts", **filters)
        if not result.get("ok"):
            return result
        data = dict(result["data"])
        rows = list(data.get("contracts") or [])
        cursor = data.pop("next_cursor", "")
        visited = set()
        while valid_cursor(cursor) and cursor not in visited and len(visited) < 3:
            visited.add(cursor)
            following = self.get("/api/contracts", cursor=cursor, **filters)
            if not following.get("ok"):
                break
            batch = following["data"]
            ids = {r.get("id") for r in rows}
            for row in batch.get("contracts", []):
                if row.get("id") not in ids:
                    rows.append(row)
                    ids.add(row.get("id"))
            cursor = batch.get("next_cursor")
        return {**result, "data": {**data, "contracts": rows, "count": len(rows), "partial": bool(cursor)}}

    def world(self):
        result = self.get("/api/snapshot")
        if not result.get("ok"):
            return result
        data = dict(result["data"])
        data.pop("messages", None)  # only the scoped message endpoint may expose a mailbox
        for field in ("events", "board"):
            if isinstance(data.get(field), list):
                data[field] = [conceal(row, "", event=(field == "events")) for row in data[field]]
        return {**result, "data": data}

    def read(self, path, params):
        if path == "/api/me":
            return self.cache.read("me", 13, self.me)
        if path == "/api/world":
            return self.cache.read("world", 18, self.world)
        if path == "/api/contracts":
            cache_key = ("contracts", tuple(sorted(params.items())))
            return self.cache.read(cache_key, 30, lambda: self.contracts(**params))
        if path == "/api/inspect":
            return self.inspect(params["target"])
        if path == "/api/messages":
            ch = params.get("channel", "room")
            oid = params.get("org_id")
            args = {"channel": ch, "limit": "50"}
            if oid:
                args["org_id"] = oid
            value = self.cache.read(("messages", ch, oid), 9,
                                    lambda: self.get("/api/messages", **args))
            if value.get("ok"):
                d = dict(value["data"])
                rows = [conceal(r, self.creds.actor) for r in d.get("messages", [])]
                limit = int(params.get("limit", 30))
                d["messages"] = rows[:limit] if rows and rows[0].get("id", 0) > rows[-1].get("id", 0) else rows[-limit:]
                return {**value, "data": d}
            return value
        return failure("NOT_FOUND")


class Stream:
    """One on-demand upstream stream for all local tabs. The cursor is RAM-only."""
    def __init__(self, relay):
        self.relay = relay
        self.guard = threading.Lock()
        self.clients = set()
        self.recent = deque(maxlen=120)
        self.direct = OrderedDict()
        self.window = FrameWindow()
        self.cold, self.cutoff, self.realign = False, -1, False
        self.wanted = threading.Event()
        self.stopping = threading.Event()
        self.connected = False
        self.epoch, self.version, self.cursor = "", "", -1
        self.worker = threading.Thread(target=self.run, daemon=True, name="xingshu-sse")

    def status(self):
        return {"connected": self.connected, "latest_id": self.cursor,
                "world_epoch": self.epoch, "version": self.version}

    def subscribe(self):
        q = queue.Queue(120)
        with self.guard:
            if len(self.clients) >= 12:
                return None, None
            self.clients.add(q)
            hello = {"ok": True, **self.status(), "recent": list(self.recent)}
            if self.direct:
                hello.update(dm_routes=dict(self.direct), actor_id=self.relay.creds.actor)
            self.wanted.set()
            return q, hello

    def remove(self, q):
        with self.guard:
            self.clients.discard(q)
            if not self.clients:
                self.wanted.clear()

    def send(self, name, obj):
        with self.guard:
            if name == "world_event":
                self.recent.append(obj)
            for q in self.clients:
                try:
                    q.put_nowait((name, obj))
                except queue.Full:
                    try:
                        q.get_nowait()
                    except queue.Empty:
                        pass
                    q.put_nowait((name, obj))

    def prepare(self):
        # Use the SAME connection to recover missing DM recipients once on cold start.
        # Snapshot events are public and may trail the actual stream head.
        if self.cursor >= 0:
            return
        world = self.relay.read("/api/world", {}).get("data", {})
        if not world or native_recipients(world.get("version")):
            self.cold = False
            return
        latest = max((e["id"] for e in world.get("events", []) if isinstance(e, dict)
                      and type(e.get("id")) is int), default=0)
        self.cold = True
        if latest and world.get("world_epoch"):
            self.cursor = max(0, latest - 2600)

    def index_direct(self, event):
        actor = self.relay.creds.actor
        if native_recipients(self.version) or event.get("anonymous"):
            return
        if not actor or event.get("kind") != "say_dm" or event.get("actor_id") != actor:
            return
        ref = event.get("ref")
        mid = ref.get("message_id") if isinstance(ref, dict) else None
        peer = event.get("target_id")
        if (type(mid) is not int or mid <= 0 or not isinstance(peer, str)
                or peer == actor or not re.fullmatch(r"p_[A-Za-z0-9_-]{1,60}", peer)):
            return
        with self.guard:
            self.direct[str(mid)] = peer
            self.direct.move_to_end(str(mid))
            while len(self.direct) > 256:
                self.direct.popitem(last=False)
        # A REST response might already be on screen. No historical text or cue.
        if event["id"] <= self.cutoff:
            self.send("dm_route", {"world_epoch": self.epoch, "actor_id": actor,
                                   "message_id": mid, "target_id": peer})

    def annotate_direct(self, result):
        if not result.get("ok"):
            return result
        data = dict(result["data"])
        actor = self.relay.creds.actor
        with self.guard:
            routes = self.direct.copy()
        rows = []
        for row in data.get("messages", []):
            peer = routes.get(str(row.get("id")))
            if (peer and not row.get("anonymous") and not row.get("outgoing") and row.get("from_id") == actor and row.get("channel") == "dm"
                    and not row.get("target_id") and not row.get("to_id")):
                row = {**row, "target_id": peer}
            rows.append(row)
        return {**result, "data": {**data, "messages": rows}}

    def consume(self, line, name='', serial=None):
        if not line.startswith(b"data:"):
            return
        frame = self.window.accept(name, serial, self.relay.creds.clean(json.loads(line[5:])), self.relay.creds.actor)
        if not frame:
            return
        name, seq, ev, first = frame
        if name == "hello" and ev.get("actor_id") and ev["actor_id"] != self.relay.creds.actor:
            # Do not process any later frames from a mismatched subscription.
            self.realign = True
            return
        if name == "cursor":
            self.cursor = max(self.cursor, ev["scanned_id"])
            return
        notice = name in ("dm", "combat")
        if notice:
            if first:
                self.send("refresh", {"channel": "dm" if name == "dm" else "me"})
            if not ev.get("kind"):
                return
        if name == "hello" and "world_epoch" in ev:
            epoch = ev.get("world_epoch")
            if self.epoch and epoch != self.epoch:
                with self.guard:
                    self.recent.clear()
                    self.direct.clear()
                    self.window.seen.clear()
                with self.relay.cache.guard:
                    self.relay.cache.data.clear()
                self.cursor, self.cutoff, self.cold = -1, -1, not native_recipients(ev.get("version"))
            self.version = ev.get("version")
            self.epoch = epoch
            if self.relay.bonds:
                self.relay.bonds.scoped(epoch)
            head = int(ev.get("latest_id", -1))
            if type(ev.get("resume_id")) is int and not self.cold:
                self.cursor = ev["resume_id"]
            if self.cold and native_recipients(self.version):
                self.cold = False
                self.cursor = head
            if self.cold:
                self.cold = False
                self.cutoff = head
                # Do not walk through an arbitrarily stale snapshot or across a reset.
                if self.cursor < 0 or head < self.cursor or head - self.cursor > 3600:
                    self.cursor = max(0, head - 2600)
                    self.realign = True
            elif self.cursor < 0:
                self.cursor = head
            self.window.resume(self.cursor)
            self.send("status", self.status())
        elif ev.get("kind"):
            event_id = int(ev.get("id", -1))
            if event_id < 0:
                return
            if name == "world":
                self.cursor = max(self.cursor, seq)
            self.index_direct(ev)
            if self.relay.bonds:
                try:
                    self.relay.bonds.event(self.epoch, ev)
                except Exception:
                    self.relay.bonds.error = True
            if notice or seq > self.cutoff:
                self.send("world_event", ev)

    def run(self):
        delay = 3
        while not self.stopping.is_set():
            self.wanted.wait()
            if self.stopping.is_set():
                break
            try:
                self.realign = False
                self.prepare()
                req = self.relay.build_request("/api/stream", {"since_id": self.cursor})
                with self.relay.open(req, timeout=70) as upstream:
                    self.connected = True
                    self.send("status", self.status())
                    for name, serial, raw in frames(upstream):
                        if not self.wanted.is_set() or self.stopping.is_set():
                            break
                        if raw is None:
                            continue
                        try:
                            self.consume(b"data:" + raw, name, serial)
                            if self.realign:
                                break
                            delay = 3
                        except (ValueError, TypeError, RecursionError):
                            continue
            except error.HTTPError as exc:
                if exc.code == 429:
                    delay = 60
                exc.close()
            except Exception:
                pass
            finally:
                self.connected = False
                self.send("status", self.status())
            if self.wanted.is_set():
                self.stopping.wait(delay)
                delay = min(delay * 2, 60)


def query_for(path, query):
    allowed = {"/api/affinity": {"after"}, "/api/messages": {"channel", "org_id", "limit"}, "/api/inspect": {"target"},
               "/api/contracts": {"zone", "place", "mine"}}
    pairs = parse.parse_qsl(query, strict_parsing=True, keep_blank_values=True, max_num_fields=4)
    args = dict(pairs)
    if len(args) != len(pairs) or set(args) - allowed.get(path, set()):
        raise ValueError
    if path == "/api/messages":
        if args.get("channel", "room") not in CHANNELS or not re.fullmatch(r"[1-9]|[1-4]\d|50", args.get("limit", "30"), flags=re.ASCII):
            raise ValueError
        if "org_id" in args and (args.get("channel") != "org" or not ID.fullmatch(args["org_id"])):
            raise ValueError
    if path == "/api/contracts":
        check_contract_scope(args)
    if path == "/api/affinity" and not re.fullmatch(r"[0-9]{1,17}", args.get("after","0")):
        raise ValueError
    if path == "/api/inspect" and not ID.fullmatch(args.get("target", "")):
        raise ValueError
    return args


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "Xingshu"
    sys_version = ""
    timeout = 25

    def log_message(self, *args):
        pass

    def send_error(self, code, message=None, explain=None):
        # Never reflect raw requests, malformed header lines or method names.
        if code == 501:
            code = 405
        self.json_reply(code, failure("READ_ONLY" if code == 405 else "BAD_REQUEST"))

    def handle_expect_100(self):
        self.send_error(405)
        return False

    def headers_for(self, code, mime, length=None, asset=False):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "private, max-age=3600" if asset else "no-store, no-transform")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
        self.send_header("Content-Security-Policy", "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; "
                         "form-action 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "frame-src 'none'; connect-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; "
                         "object-src 'none'; require-trusted-types-for 'script'; trusted-types 'none'")
        if code == 405:
            self.send_header("Allow", "GET")
        if length is not None:
            self.send_header("Content-Length", str(length))
        if code >= 400:
            self.close_connection = True
            self.send_header("Connection", "close")
        self.end_headers()

    def respond(self, code, mime, body, asset=False):
        self.headers_for(code, mime, len(body), asset)
        if getattr(self, "command", None) != "HEAD":
            self.wfile.write(body)
        # The refusal is already final. On Windows closing with an unread
        # POST can reset the TCP connection before the client sees 403/405.
        # Discard one small in-flight packet, never parse or forward it.
        headers = getattr(self, "headers", None)
        if code in (403, 405) and self.command == "POST" and headers is not None:
            sizes = headers.get_all("Content-Length", [])
            if ("Expect" not in headers and "Transfer-Encoding" not in headers
                    and len(sizes) == 1 and re.fullmatch(r"[1-9][0-9]{0,3}", sizes[0])):
                try:
                    self.connection.settimeout(.06)
                    self.rfile.read1(min(int(sizes[0]), 8192))
                except OSError:
                    pass

    def json_reply(self, code, obj):
        self.respond(code, "application/json; charset=utf-8", self.server.relay.creds.encode(obj))

    def do_POST(self):
        if self.path.startswith("/manual/"):
            return self.server.manual.dispatch(self)
        self.close_connection = True
        if self.path not in {"/soul/connect", "/soul/disconnect", "/soul/send", "/soul/prepare", "/soul/apply"}:
            return self.send_error(405)
        return self.server.soul.dispatch(self, True)

    def do_GET(self):
        try:
            self.route()
        except (OSError, ConnectionError):
            self.close_connection = True
        except Exception:
            self.json_reply(500, failure("RELAY"))

    def route(self):
        host = "127.0.0.1:" + str(self.server.server_port)
        nav = self.path in {"/", "/static/index.html"} and self.headers.get("Sec-Fetch-Mode") == "navigate"
        if (self.headers.get_all("Host") != [host] or self.headers.get_all("Origin", ["http://" + host]) != ["http://" + host]
                or (not nav and self.headers.get("Sec-Fetch-Site", "none") not in {"none", "same-origin"})
                or self.headers.get("Transfer-Encoding") or self.headers.get_all("Content-Length", ["0"]) != ["0"]):
            return self.json_reply(403, failure("LOCAL_ONLY"))
        path, _, query = self.path.partition("?")
        if path.startswith("/manual/"):
            return self.server.manual.dispatch(self)
        if path.startswith("/soul/"):
            return self.server.soul.dispatch(self, False)
        if path == "/":
            path = "/static/index.html"
        if path.startswith("/static/"):
            rel = path[8:]
            if (not re.fullmatch(r"(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+", rel)
                    or query or STATIC.is_symlink()):
                return self.json_reply(403, failure("PATH"))
            f = (STATIC / rel).resolve()
            if f.suffix not in TYPES or not f.is_relative_to(STATIC.resolve()) or not f.is_file():
                return self.json_reply(404, failure("ASSET"))
            content = f.read_bytes()
            if f.suffix in (".html", ".js", ".css"):
                if any(sec.encode("utf-8") in content for sec in self.server.relay.creds.redact):
                    return self.json_reply(403, failure("REDACTED"))
            return self.respond(200, TYPES[f.suffix], content, f.suffix in (".webp", ".woff2", ".mp3"))
        if path == "/api/viewer-release":
            if query not in ("", "manual=1", "direct=1", "manual=1&direct=1"):
                return self.json_reply(400, failure("ARGUMENT"))
            return self.json_reply(200, self.server.releases.read(manual="manual=1" in query, direct="direct=1" in query))
        if path not in ("/api/affinity", "/api/world", "/api/me", "/api/health", "/api/inspect",
                        "/api/messages", "/api/stream", "/api/contracts"):
            return self.json_reply(404, failure("NOT_FOUND"))
        try:
            params = query_for(path, query)
        except ValueError:
            return self.json_reply(400, failure("ARGUMENT"))
        self.server.last_use = time.monotonic()
        guest = getattr(self.server, "public", False)
        if not guest and not self.server.relay.creds.get()[1]:
            return self.json_reply(503, failure("PROFILE"))
        if guest and path not in ("/api/world", "/api/health"):
            return self.json_reply(403, failure("PUBLIC_ONLY"))
        if path == "/api/health":
            return self.json_reply(200, {"ok": True, "readonly": True, "spirit_control": "opt_in", "app": BUILD, "guest": guest, "instance": getattr(self.server, "instance", ""), "port": self.server.server_port,
                                         "upstream_sse": self.server.stream.connected,
                                         "has_profile": bool(self.server.relay.creds.get()[1])})
        if path == "/api/stream":
            return self.stream()
        if path == "/api/affinity":
            relay = self.server.relay
            actor, session = relay.creds.get()
            if not session or not relay.bonds or actor != relay.bonds.actor:
                return self.json_reply(403, failure("PROFILE"))
            page = relay.bonds.page(int(params.get("after", "0")))
            if not page:
                return self.json_reply(503, failure("ARCHIVE"))
            return self.json_reply(200, {"ok": True, "data": page})
        value = self.server.relay.read(path, params)
        if path == "/api/messages" and params.get("channel") == "dm":
            value = self.server.stream.annotate_direct(value)
        self.json_reply(200 if value.get("ok") else 502, value)

    def stream(self):
        stream = self.server.stream
        q, hello = stream.subscribe()
        if q is None:
            return self.json_reply(429, failure("SUBSCRIBERS"))
        try:
            self.headers_for(200, "text/event-stream; charset=utf-8")
            name, obj = "hello", hello
            while not stream.stopping.is_set():
                if not self.server.relay.creds.get()[1]:
                    break
                if obj is None:
                    frame = b": heartbeat\n\n"
                else:
                    frame = b"event: " + name.encode("ascii") + b"\ndata: " + self.server.relay.creds.encode(obj) + b"\n\n"
                self.wfile.write(frame)
                self.wfile.flush()
                try:
                    name, obj = q.get(timeout=12)
                except queue.Empty:
                    name, obj = None, None
        finally:
            stream.remove(q)
            self.close_connection = True


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False
    daemon_threads = True
    request_queue_size = 128

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def handle_error(self, *args):
        pass


def create_server(preferred=8766, credentials=None):
    if not 1024 <= preferred <= 65535:
        raise ValueError("Port out of range")
    for port in range(preferred, min(65536, preferred + 36)):
        try:
            httpd = LocalServer(("127.0.0.1", port), Handler)
        except OSError:
            continue
        httpd.public = credentials is None or getattr(credentials,"path",False) is None
        httpd.releases = ReleaseCheck(secure_opener)
        httpd.relay = Relay(credentials or Credentials())
        actor, _ = httpd.relay.creds.get()
        if actor and not getattr(httpd, "public", False):
            httpd.relay.bonds = Archive(actor)
        from soul import Portal
        httpd.soul = Portal(actor)
        def linked(sid):
            httpd.soul.expire()
            with httpd.soul.guard:
                pair = httpd.soul.sessions.get(sid)
                if pair:
                    httpd.soul.sessions[sid] = (time.monotonic(), pair[1])
                    return pair[1].api.binding.get("key")
        httpd.manual = Manual(secure_opener, linked)
        httpd.stream = Stream(httpd.relay)
        httpd.stream.worker.start()
        return httpd
    raise OSError("No available local port")
