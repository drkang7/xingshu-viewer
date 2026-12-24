"""Local, opt-in controls. Independent from the observer's credentials."""
import json
import re
import threading
import time
from urllib.parse import parse_qsl

from spirit import Official, Spirit, Problem, ident, check, parse_look, messages


def unique(pairs):
    result = dict(pairs)
    check(len(result) == len(pairs))
    return result


class Portal:
    def __init__(self, observer="", factory=Official):
        self.observer = observer
        self.factory = factory
        self.guard = threading.Lock()
        self.sessions = {}

    def expire(self):
        with self.guard:
            now = time.monotonic()
            for sid, (at, _) in list(self.sessions.items()):
                if now-at >= 1800:
                    del self.sessions[sid]

    def connect(self, sid, body):
        check(set(body) == {"key"} and isinstance(body["key"], str)
              and re.fullmatch(r"ply_[A-Za-z0-9_-]{24,128}", body["key"]),
              "仅填写本人以 ply_ 开头的游玩令牌")
        with self.guard:
            check(sid not in self.sessions and len(self.sessions) < 10, "请断开原连接再试")
        binding = {"key": body["key"]}
        api = self.factory(binding)
        data = api.call("/api/look", {"all": 1})
        actor = ident(data.get("me", {}).get("id"), "p_")
        check(actor, "未识别到玩家道籍")
        loc = parse_look(data, actor)
        mail = api.call("/api/messages", {"channel": "dm", "limit": 50})
        epoch = mail.get("world_epoch")
        check(type(epoch) in (str, int) and re.fullmatch(r"[a-zA-Z0-9_:.+-]{1,80}", str(epoch))
              and data.get("world_epoch", epoch) == epoch, "暂时无法核对世界纪元")
        binding.update(actor=actor, epoch=epoch, vessel=loc["item"])
        buddy = self.observer if self.observer and self.observer != actor else loc["host"]
        service = Spirit(binding, api, buddy if buddy != actor else "")
        service.memo["look"] = (time.monotonic(), loc)
        service.memo["messages"] = (time.monotonic(), messages(mail, actor))
        with self.guard:
            check(sid not in self.sessions)
            self.sessions[sid] = (time.monotonic(), service)
        return dict(actor=actor, name=loc["name"], epoch=epoch, friend=service.friend)

    def dispatch(self, handler, post):
        headers = handler.headers
        host = "127.0.0.1:" + str(handler.server.server_port)
        def reject(code, msg):
            handler.close_connection = True
            return handler.json_reply(code, {"ok": False, "message": msg})

        if (headers.get_all("Host") != [host]
            or headers.get_all("Sec-Fetch-Site") != ["same-origin"]
            or headers.get_all("X-Spirit-Intent") != ["manual"]
            or headers.get_all("Origin", [] if post else ["http://"+host]) != ["http://"+host]
            or "Transfer-Encoding" in headers or "Expect" in headers
            or len(headers.get_all("X-Spirit-Session", [])) != 1
            or not re.fullmatch("[0-9a-f]{32}", headers["X-Spirit-Session"])):
            return reject(403, "仅限本机观景台同页使用")
        sid = headers["X-Spirit-Session"]
        path, _, query = handler.path.partition("?")
        op = path.removeprefix("/soul/")
        try:
            if post:
                lengths = headers.get_all("Content-Length", [])
                check(headers.get_all("Content-Type") == ["application/json"] and len(lengths) == 1
                      and re.fullmatch(r"[1-9][0-9]{0,3}", lengths[0]) and int(lengths[0]) <= 8192)
                handler.connection.settimeout(6)
                body = json.loads(handler.rfile.read(int(lengths[0])).decode("utf8"), object_pairs_hook=unique)
                check(type(body) is dict)
            params = unique(parse_qsl(query, keep_blank_values=True, strict_parsing=True, max_num_fields=2))
            self.expire()
            handler.server.last_use = time.monotonic()
            if post and op == "connect":
                result = self.connect(sid, body)
            elif post and op == "disconnect":
                check(not body)
                with self.guard:
                    self.sessions.pop(sid, None)
                result = {}
            else:
                with self.guard:
                    if sid not in self.sessions:
                        return reject(401, "同游已断开，请重新接入")
                    service = self.sessions[sid][1]
                    self.sessions[sid] = (time.monotonic(), service)
                if post:
                    result = service.run(op, body)
                elif op == "channel" and set(params) <= {"channel", "org_id"}:
                    result = service.channel(params.get("channel"), params.get("org_id", ""))
                elif op == "directory" and set(params) == {"org_id"}:
                    result = service.directory(params["org_id"])
                elif op in ("panel", "books", "inbox") and not query:
                    result = service.get(op)
                elif op == "status" and not query:
                    result = dict(actor=service.actor, epoch=service.epoch, friend=service.friend)
                else:
                    return reject(404, "没有这个同游操作")
            return handler.json_reply(200, {"ok": True, "data": result})
        except Problem as exc:
            return reject(400, str(exc))
        except Exception:
            return reject(400, "请求未确认，请核对状态后再试")
