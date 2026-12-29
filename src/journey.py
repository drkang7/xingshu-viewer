"""Isolated, opt-in loopback origin for the MIT xian-web client.

Only requests explicitly authenticated by the player reach the game. This
module has no access path to the spectator's profile, relay or spirit session.
"""
from __future__ import annotations

import json
import re
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qsl
from urllib.request import Request

ROOT = Path(__file__).resolve().parent / "yunyou"
REMOTE = "https://xian.orzi.me/api/"
READ = frozenset("stream health snapshot look messages contracts chronicle account/wards".split())
WRITE = frozenset((
    "look move train make use take give fight trade contract build join say messages/read "
    "account/register account/profile account/rename account/limit account/bind-code account/bind-owner"
).split())
PARAMS = frozenset("panel since cursor zone place mine page all target plan channel org_id limit hours unread".split())
MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".png": "image/png",
        ".woff2": "font/woff2", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8",
        ".webmanifest": "application/manifest+json"}
JSON = "application/json; charset=utf-8"
LOOP = "127.0.0.1"


class PlayerHandler(BaseHTTPRequestHandler):
    timeout = 22

    def log_message(self, *args):
        pass

    def reply(self, code, mime, body=None):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; base-uri 'none'; form-action 'none'; "
                         "script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; "
                         "connect-src 'self'; manifest-src 'self'; frame-ancestors " + self.server.viewer)
        self.send_header("Connection", "close")
        self.close_connection = True
        if body is not None:
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body is not None and self.command != "HEAD":
            self.wfile.write(body)

    def fail(self, status, msg):
        doc = {"ok": False, "error": {"error_code": f"CLIENT_{status}", "reason": msg}}
        self.reply(status, JSON, json.dumps(doc, ensure_ascii=False).encode())

    def send_error(self, code, *args, **kw):
        self.fail(405 if code == 501 else code, "未开放此请求。")

    def do_GET(self):
        try:
            self.route()
        except (ConnectionError, OSError):
            self.close_connection = True
        except Exception:
            self.fail(500, "亲游服务暂不可用。")

    do_POST = do_HEAD = do_GET

    def route(self):
        host = f"{LOOP}:{self.server.server_port}"
        if (self.headers.get_all("Host") != [host] or self.headers.get("Transfer-Encoding")
                or len(self.path) > 10000 or "\\" in self.path):
            return self.fail(403, "请从本机观景台进入。")
        path, sep, query = self.path.partition("?")
        post = self.command == "POST"
        if not path.startswith("/api/"):
            if post or sep:
                return self.fail(405, "静态界面只供查看。")
            name = "index.html" if path == "/" else path[1:]
            if not re.fullmatch(r"[\w-]+\.[a-z0-9]+", name, re.ASCII):
                return self.fail(404, "资源不存在。")
            file = ROOT / name
            if file.suffix not in MIME or file.is_symlink() or not file.is_file():
                return self.fail(404, "资源不存在。")
            data = file.read_bytes()
            if name == "index.html":
                data = data.replace(b"__VIEWER_ORIGIN__", self.server.viewer.encode("ascii"))
            self.server.touch()
            return self.reply(200, MIME[file.suffix], data)

        origin = "http://" + host
        if (self.headers.get_all("Origin", [] if post else [origin]) != [origin]
                or self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin"):
            return self.fail(403, "请使用亲游页面操作。")
        verb = path[5:]
        if self.command == "HEAD" or verb not in (WRITE if post else READ):
            return self.fail(405, "未开放此操作。")
        if post and sep:
            return self.fail(400, "提交不接受查询参数。")
        stream = verb == "stream"
        for key, value in parse_qsl(query, keep_blank_values=True):
            if stream:
                if key == "since_id" and re.fullmatch(r"[0-9]{1,19}", value):
                    continue
                if key == "world_epoch" and re.fullmatch(r"[\w.-]{1,128}", value, re.ASCII):
                    continue
            elif key in PARAMS:
                continue
            return self.fail(400, "未知查询参数。")
        headers = {"Accept": "text/event-stream" if stream else "application/json"}
        auth = self.headers.get_all("Authorization", [])
        if auth:
            if len(auth) != 1 or not re.fullmatch(r"Bearer [!-~]{1,4096}", auth[0]):
                return self.fail(400, "请核对凭证格式。")
            headers["Authorization"] = auth[0]
        elif verb not in {"snapshot", "health", "account/register"}:
            return self.fail(401, "请先在亲游中接入角色。")

        body = None
        if post:
            if self.headers.get_content_type() != "application/json":
                return self.fail(415, "只接收 JSON。")
            sizes = self.headers.get_all("Content-Length", [])
            if len(sizes) != 1 or not re.fullmatch(r"[0-9]{1,7}", sizes[0]) or int(sizes[0]) > 131072:
                return self.fail(413, "请求过长或缺少长度。")
            body = self.rfile.read(int(sizes[0]))
            try:
                if len(body) != int(sizes[0]) or not isinstance(json.loads(body.decode()), dict):
                    raise ValueError
            except (ValueError, RecursionError):
                return self.fail(400, "请求格式不正确。")
            headers["Content-Type"] = "application/json"
        self.server.touch()
        req = Request(REMOTE + verb + sep + query, data=body, headers=headers, method=self.command)
        # Same verified TLS and no-redirect opener as the viewer. No cookie jar,
        # automatic retry, URL logging, or shared authenticated client.
        started = False
        try:
            try:
                reply = self.server.opener().open(req, timeout=40 if stream else 19)
            except HTTPError as error:
                reply = error
            with reply:
                if 300 <= reply.status < 400:
                    return self.fail(502, "正式服重定向未跟随。")
                if stream:
                    if reply.status != 200 or reply.headers.get_content_type() != "text/event-stream":
                        return self.fail(reply.status if reply.status >= 400 else 502, "实时连接暂不可用。")
                    self.reply(200, "text/event-stream; charset=utf-8")
                    started = True
                    while chunk := reply.read1(16384):
                        self.server.touch()
                        self.wfile.write(chunk)
                    return
                data = reply.read(16 * 1024 * 1024 + 1)
                if len(data) > 16 * 1024 * 1024:
                    return self.fail(502, "正式服回执过大。")
                payload = json.loads(data)
                if not isinstance(payload, dict) or type(payload.get("ok")) is not bool:
                    raise ValueError
                # A registration receipt belongs to the player who submitted it.
                # Never echo the bearer used for an existing session.
                if auth and len(auth[0][7:]) >= 12:
                    data = data.replace(auth[0][7:].encode(), b"[redacted]")
                self.reply(reply.status, JSON, data)
        except Exception:
            if not started:
                self.fail(502, "连接中断。请先核对回执再决定是否重试。" if post else "未能连接星枢仙界。")


class PlayerServer(ThreadingHTTPServer):
    allow_reuse_address = False
    daemon_threads = True
    request_queue_size = 32

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def handle_error(self, *args):
        pass


class Journey:
    """One separate origin per viewer. Start on the first user gesture only."""
    def __init__(self, viewer_port, opener, touch):
        self.port = viewer_port
        # The public viewer picks a stable port in 12800..38834. Map the
        # whole range one-to-one outside itself, including 20000..38834.
        if viewer_port < 12800:
            self.preferred = viewer_port + 26000
        elif viewer_port < 39000:
            self.preferred = viewer_port + 26300
        else:
            self.preferred = viewer_port - 26000
        self.opener = opener
        self.touch = touch
        self.lock = threading.Lock()
        self.http = None

    def launch(self, handler):
        if handler.headers.get_all("X-Viewer-Mode") != ["manual"]:
            return handler.json_reply(403, {"ok": False})
        with self.lock:
            if self.http is None:
                # A stable loopback port keeps the player's optional local vault
                # and bestiary between launches. Never use someone else's port.
                desired = self.preferred
                try:
                    service = PlayerServer((LOOP, desired), PlayerHandler)
                except OSError:
                    try:
                        service = PlayerServer((LOOP, 0), PlayerHandler)
                    except OSError:
                        return handler.json_reply(503, {"ok": False})
                service.viewer = f"http://{LOOP}:{self.port}"
                service.opener, service.touch = self.opener, self.touch
                threading.Thread(target=service.serve_forever, args=(.2,), daemon=True).start()
                self.http = service
            port = self.http.server_port
        handler.json_reply(200, {"ok": True, "port": port, "temporary": port != self.preferred})

    def close(self):
        with self.lock:
            if self.http is not None:
                self.http.shutdown()
                self.http.server_close()
                self.http = None
