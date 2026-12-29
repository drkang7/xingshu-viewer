"""Manual pilot for this viewer tab. Never falls back to spectator credentials."""
import json
import re
import time
from urllib.error import HTTPError
from urllib.parse import parse_qsl, urlencode
from urllib.request import Request
from streamframes import FrameWindow, frames, number

READ = frozenset("stream health snapshot look messages contracts chronicle account/wards".split())
WRITE = frozenset(("look move train make use take give fight trade contract build join say messages/read "
                   "account/register account/profile account/rename account/limit account/bind-code account/bind-owner").split())
PARAMS = frozenset("panel since cursor zone place mine page all target plan channel org_id limit hours unread".split())
URL = "https://xian.orzi.me/api/"
JSON = "application/json; charset=utf-8"
KEY = re.compile("(?i)^(?:.*token|secret|registration_secret|invite_code|access_key|authorization|password|cookie|__proto__|constructor|prototype)$")
BEARER = re.compile(r"(?i)(?:ply_|own_|bearer\s+)[\w./+=~-]{8,}")


def unique(pairs):
    out = dict(pairs)
    if len(out) != len(pairs):
        raise ValueError
    return out


def scrub(data, secret, register=False):
    """Scrub nested receipts before returning them. Only registration issues new keys."""
    def clean(value, depth=0):
        if isinstance(value, dict):
            out = {}
            for key, v in value.items():
                if register and depth == 1 and key in ("play_token", "owner_token"):
                    out[key] = v
                elif key=="is_owner_token" and type(v) is bool:
                    out[key] = v
                elif not KEY.match(key):
                    out[clean(key)] = clean(v, depth+1)
            return out
        if isinstance(value, list):
            return [clean(v, depth+1) for v in value]
        if isinstance(value, str):
            return BEARER.sub("•••", value.replace(secret, "•••") if secret else value)
        return value
    return clean(data)


def pack(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()


def payload(data, secret, register=False):
    return pack(scrub(data, secret, register))


class Manual:
    def __init__(self, opener, linked=None):
        self.opener = opener
        self.linked = linked

    def dispatch(self, h):
        post = h.command == "POST"
        h.close_connection = True

        def fail(code, reason):
            return h.json_reply(code, {"ok": False, "error": {"error_code": f"VIEWER_{code}", "reason": reason}})

        hdr = h.headers
        host = "127.0.0.1:" + str(h.server.server_port)
        origin = "http://" + host
        if (hdr.get_all("Host") != [host] or hdr.get_all("Sec-Fetch-Site") != ["same-origin"]
                or hdr.get_all("Origin", [] if post else [origin]) != [origin]
                or hdr.get_all("X-Game-Intent") != ["manual"]
                or "Transfer-Encoding" in hdr or "Expect" in hdr or len(h.path) > 10000):
            return fail(403, "只接受本机实景内的操作。")
        path, sep, query = h.path.partition("?")
        verb = path.removeprefix("/manual/")
        if not path.startswith("/manual/") or h.command not in ("GET", "POST") or verb not in (WRITE if post else READ):
            return fail(405, "未开放此操作。")
        stream = verb == "stream"
        register = verb == "account/register"
        try:
            params = unique(parse_qsl(query, keep_blank_values=True, strict_parsing=True, max_num_fields=16))
            if post and sep:
                raise ValueError
            if set(params) - ({"since_id", "world_epoch"} if stream else PARAMS):
                raise ValueError
            if any(len(v) > 3072 for v in params.values()):
                raise ValueError
        except ValueError:
            return fail(400, "查询参数不正确。")
        auth = hdr.get_all("Authorization", [])
        links = hdr.get_all("X-Linked-Spirit", [])
        if auth and links or register and (links or auth):
            return fail(403, "请单独选择角色。")
        if links:
            if (len(links) != 1 or not self.linked
                    or not re.fullmatch(r"(?:bound|[a-f0-9]{32})", links[0])):
                return fail(403, "请先在同游中接入。")
            secret = self.linked(links[0])
            if not secret:
                return fail(401, "同游已断开，请重新接入。")
        elif auth:
            if len(auth) != 1 or not re.fullmatch(r"Bearer [!-~]{12,4096}", auth[0]):
                return fail(400, "请检查本人凭证。")
            secret = auth[0][7:]
        else:
            secret = ""
            if not register and verb not in ("snapshot", "health"):
                return fail(401, "请先接入本人的游玩凭证。")

        body = None
        headers = {"Accept": "text/event-stream" if stream else "application/json"}
        if post:
            if hdr.get_all("Content-Type") != ["application/json"]:
                return fail(415, "只接受 JSON。")
            sizes = hdr.get_all("Content-Length", [])
            if len(sizes) != 1 or not re.fullmatch(r"[1-9][0-9]{0,5}", sizes[0]) or int(sizes[0]) > 131072:
                return fail(413, "提交内容过长或缺少长度。")
            try:
                h.connection.settimeout(12)
                body = h.rfile.read(int(sizes[0]))
                if len(body) != int(sizes[0]) or not isinstance(json.loads(body.decode(), object_pairs_hook=unique), dict):
                    raise ValueError
            except (OSError, ValueError, RecursionError):
                return fail(400, "提交格式有误。")
            headers["Content-Type"] = "application/json"
        elif hdr.get_all("Content-Length", ["0"]) != ["0"]:
            return fail(400, "查询不得带正文。")
        h.server.last_use = time.monotonic()
        req = Request(URL + verb + ("?"+urlencode(params) if params else ""), data=body, headers=headers, method=h.command)
        if secret:
            req.add_unredirected_header("Authorization", "Bearer "+secret)
        started = False
        try:
            try:
                reply = self.opener().open(req, timeout=40 if stream else 19)
            except HTTPError as exc:
                reply = exc
            with reply:
                if 300 <= reply.status < 400:
                    return fail(502, "未跟随正式服重定向。")
                if stream:
                    if reply.status != 200 or reply.headers.get_content_type() != "text/event-stream":
                        return fail(reply.status if reply.status >= 400 else 502, "实时连接暂不可用。")
                    h.headers_for(200, "text/event-stream; charset=utf-8")
                    started = True
                    window = FrameWindow(number(params.get("since_id")))
                    epoch = params.get("world_epoch")
                    actor = ""
                    for event, serial, raw in frames(reply):
                        h.server.last_use = time.monotonic()
                        frame = None
                        if raw:
                            try:
                                frame = window.accept(event, serial, scrub(json.loads(raw), secret), actor)
                            except (ValueError, TypeError, RecursionError):
                                pass
                        if not frame:
                            h.wfile.write(b": live\n\n")
                        else:
                            event, _, value, _ = frame
                            if event == "hello":
                                actor = value.get("actor_id")
                                if epoch != value.get("world_epoch"):
                                    epoch = value.get("world_epoch")
                                    window = FrameWindow()
                                base = window.high if window.high >= 0 else number(value.get("latest_id"))
                                window.resume(number(value.get("resume_id"), base))
                            labels = b"event: " + event.encode() + b"\n"
                            if serial:
                                labels += b"id: " + serial.encode() + b"\n"
                            h.wfile.write(labels + b"data: " + pack(value) + b"\n\n")
                        h.wfile.flush()
                    return
                data = reply.read(16777217)
                if len(data) > 16777216:
                    raise ValueError
                doc = json.loads(data)
                if not isinstance(doc, dict) or type(doc.get("ok")) is not bool:
                    raise ValueError
                result = payload(doc, secret, register and doc["ok"])
                h.respond(reply.status, JSON, result)
        except Exception:
            if not started:
                fail(502, "提交结果未定，先查回执再决定是否重试。" if post else "暂未接通星枢仙界。")
