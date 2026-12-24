"""Public release metadata only. The browser verifies signed fallback manifests. Never access the game relay or identity."""
import json
import re
import threading
import time
from urllib.request import Request

VERSION = "1.7.0"
LATEST = "https://api.github.com/repos/drkang7/xingshu-viewer/releases/latest"
FILES = ("xingshu-viewer-windows-x64.zip", "xingshu-viewer-python.zip")


RAW = "https://raw.githubusercontent.com/drkang7/xingshu-viewer/main/viewer-update.json"
FALLBACKS = ((RAW, "raw"), ("https://gh-proxy.com/" + RAW, "gh-proxy.com"),
             ("https://ghproxy.net/" + RAW, "ghproxy.net"),
             ("https://cdn.jsdelivr.net/gh/drkang7/xingshu-viewer@main/viewer-update.json", "jsDelivr"))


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
    result = dict(current=VERSION, latest=latest, available=newer, ok=True)
    index = {a.get("name"): a.get("digest") for a in data["assets"]}
    if all(re.fullmatch("sha256:[a-f0-9]{64}", index.get(f) or "") for f in FILES):
        result["sha256"] = [index[f][7:] for f in FILES]
    return result


def signed_manifest(data, source):
    msg, sig = data["message"], data["signature"]
    if not re.fullmatch(r"xingshu-viewer-v1\|[0-9]{1,6}(?:\.[0-9]{1,6}){2}(?:\|[a-f0-9]{64}){2}", msg):
        raise ValueError("bad release")
    if not re.fullmatch(r"[A-Za-z0-9+/]{86}==", sig):
        raise ValueError("bad signature format")
    # Do not trust mirror-provided URLs, text or version numbers. Only the UI
    # can promote a signed candidate to an update, after WebCrypto verification.
    return dict(current=VERSION, candidate=msg, signature=sig, source=source)


class ReleaseCheck:
    def __init__(self, make_client, clock=time.monotonic):
        self.client = make_client
        self.clock = clock
        self.at = float("-inf")
        self.result = {}
        self.guard = threading.Lock()

    def fetch(self, url, source):
        headers = {"Accept": "application/vnd.github+json" if source == "api" else "application/json",
                   "User-Agent": "XingshuViewer-ReleaseCheck"}
        req = Request(url, headers=headers, method="GET")
        with self.client().open(req, timeout=3.5) as response:
            if response.geturl() != url or response.status != 200:
                raise ValueError("unexpected response")
            limit = 262144 if source == "api" else 1024
            raw = response.read(limit + 1)
            if len(raw) > limit:
                raise ValueError("too large")
            data = json.loads(raw)
        return parse_release(data) if source == "api" else signed_manifest(data, source)

    def read(self, manual=False, direct=False):
        with self.guard:
            ttl = 90 if manual else (21600 if self.result.get("ok") else 900)
            if self.clock()-self.at < ttl and direct == getattr(self, "direct", False):
                return self.result
            self.direct = direct
            self.result = dict(current=VERSION, ok=False, available=False)
            for url, source in ((LATEST, "api"), *FALLBACKS):
                if direct and source not in ("api", "raw"):
                    break
                try:
                    self.result = self.fetch(url, source)
                    break
                except Exception:
                    continue
            self.at = self.clock()
            return self.result
