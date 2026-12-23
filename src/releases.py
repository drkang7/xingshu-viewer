"""One unauthenticated GitHub read. Never access the game relay or identity."""
import json
import re
import threading
import time
from urllib.request import Request

VERSION = "1.6.0"
LATEST = "https://api.github.com/repos/drkang7/xingshu-viewer/releases/latest"
FILES = ("xingshu-viewer-windows-x64.zip", "xingshu-viewer-python.zip")


def parse_release(data):
    tag = data.get("tag_name")
    if not isinstance(tag, str) or not re.fullmatch(r"v(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}", tag, re.ASCII):
        raise ValueError("unknown version")
    if data.get("prerelease") is not False or data.get("draft") is not False:
        raise ValueError("not a stable release")
    files = {a.get("name") for a in data.get("assets", []) if a.get("state") == "uploaded" and a.get("size", 0) > 0}
    if not all(f in files for f in FILES):
        raise ValueError("not ready")
    latest = tag[1:]
    newer = tuple(map(int, latest.split("."))) > tuple(map(int, VERSION.split(".")))
    return dict(current=VERSION, latest=latest, available=newer, ok=True)


class ReleaseCheck:
    def __init__(self, make_client, clock=time.monotonic):
        self.client = make_client
        self.clock = clock
        self.at = float("-inf")
        self.result = {}
        self.guard = threading.Lock()

    def read(self, manual=False):
        with self.guard:
            ttl = 90 if manual else (21600 if self.result.get("ok") else 900)
            if self.clock()-self.at < ttl:
                return self.result
            req = Request(LATEST, headers={"Accept":"application/vnd.github+json",
                                          "User-Agent":"XingshuViewer-ReleaseCheck"}, method="GET")
            try:
                with self.client().open(req, timeout=6) as response:
                    if response.geturl()!=LATEST or response.status!=200:
                        raise ValueError("unexpected response")
                    raw = response.read(262145)
                    if len(raw)>262144:
                        raise ValueError("too large")
                    self.result = parse_release(json.loads(raw))
            except Exception:
                self.result = dict(current=VERSION, ok=False, available=False)
            self.at = self.clock()
            return self.result
