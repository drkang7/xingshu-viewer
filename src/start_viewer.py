"""星枢观景台 · 用户主动打开的本地入口。道籍不经过浏览器。"""
from __future__ import annotations
import argparse
import contextlib
import hashlib
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import sys
import threading
import time
import webbrowser

sys.dont_write_bytecode = True
from server import BUILD, Credentials, create_server

APP = Path(sys.executable if getattr(sys, "frozen", False) else __file__).resolve().parent
LABEL = "星枢观景台"


def find_profile(folder):
    folder = Path(folder).expanduser().resolve()
    p = folder if folder.name == ".xian_v8" else folder / ".xian_v8"
    file = p / "profile.json"
    if file.is_file() and not file.is_symlink() and not p.is_symlink():
        return file.resolve()


def choose(check=False):
    import tkinter as tk
    from tkinter import filedialog
    root = tk.Tk()
    root.withdraw()
    try:
        root.title(LABEL)
        root.resizable(False, False)
        root.configure(bg="#102930")
        choice = []
        def submit(folder):
            choice.append(folder)
            root.quit()
        def select():
            name = filedialog.askdirectory(parent=root, title="选择游戏工作区，或该目录中的 .xian_v8 文件夹",mustexist=True)
            if name:
                p = find_profile(name)
                if p:
                    submit(p)
                else:
                    hint.config(text="这里没找到道籍，请选择含 .xian_v8 的游戏目录。",fg="#ffca8f")
        def label(text, color, size, pad):
            w=tk.Label(root,text=text,fg=color,bg="#102930",font=("Microsoft YaHei UI",size))
            w.pack(pady=pad,padx=30)
            return w
        label("星  枢  观  景  台", "#ffe2a4", 20, (28,8))
        label("用自己的道籍观景，或只看公开山河", "#d5e8de", 11, (0,18))
        for text, act, bg, fg in [("选择游戏文件夹",select,"#ecce91","#142b2c"),
                                    ("仅看公开山河",lambda:submit(None),"#21434a","#d5ece5")]:
            tk.Button(root,text=text,command=act,relief="flat",borderwidth=0,fg=fg,bg=bg,
                      width=32,pady=8,cursor="hand2",font=("Microsoft YaHei UI",11)).pack(padx=52,pady=5)
        hint=label("选择含 .xian_v8 的目录。无需填写或复制令牌。", "#a8c9c3", 10, (16,24))
        root.protocol("WM_DELETE_WINDOW", root.quit)
        if check:
            return True
        root.update_idletasks()
        root.geometry("+%d+%d"%((root.winfo_screenwidth()-root.winfo_reqwidth())//2,
                                  (root.winfo_screenheight()-root.winfo_reqheight())//2))
        root.deiconify()
        root.mainloop()
        if not choice:
            raise SystemExit(0)
        return choice[0]
    finally:
        root.destroy()


def report(text,quiet):
    if sys.stderr:
        print(text,file=sys.stderr)
    if not quiet and sys.platform=="win32":
        import ctypes
        ctypes.windll.user32.MessageBoxW(None,text,LABEL,0x30)
    return 1


def browse(url,quiet):
    if sys.stdout:
        print(url,flush=True)
    if not quiet:
        if os.name=="nt":
            os.startfile(url)
        else:
            webbrowser.open(url)


@contextlib.contextmanager
def gate(name):
    if os.name!="nt":
        yield
        return
    import ctypes as c
    from ctypes import wintypes as w
    dll=c.WinDLL("kernel32",use_last_error=True)
    dll.CreateMutexW.argtypes=[c.c_void_p,w.BOOL,w.LPCWSTR]
    dll.CreateMutexW.restype=w.HANDLE
    dll.WaitForSingleObject.argtypes=[w.HANDLE,w.DWORD]
    dll.WaitForSingleObject.restype=w.DWORD
    dll.ReleaseMutex.argtypes=dll.CloseHandle.argtypes=[w.HANDLE]
    lock=dll.CreateMutexW(None,False,"Local\\XingshuView-"+name)
    if not lock or dll.WaitForSingleObject(lock,10000) not in (0,128):
        raise RuntimeError
    try:
        yield
    finally:
        dll.ReleaseMutex(lock)
        dll.CloseHandle(lock)


def running(port, key):
    c=HTTPConnection("127.0.0.1",port,timeout=.65)
    try:
        c.request("GET","/api/health")
        r=c.getresponse()
        if r.status==200:
            d=json.loads(r.read(2048))
            return d.get("app")==BUILD and d.get("readonly") is True and d.get("instance")==key and d.get("port")==port
    except Exception:
        pass
    finally:
        c.close()
    return False


def main():
    parser=argparse.ArgumentParser(description=LABEL)
    select=parser.add_mutually_exclusive_group()
    select.add_argument("--public",action="store_true",help="仅公开山河，不读道籍")
    select.add_argument("--root",type=Path,help="游戏工作区或 .xian_v8 目录")
    parser.add_argument("--no-browser",action="store_true",help="前台运行服务，不打开浏览器")
    parser.add_argument("--port",type=int,help="首选回环端口")
    parser.add_argument('--check-ui',action='store_true',help='离线检查选取窗口，不显示界面')
    args=parser.parse_args()
    if args.check_ui:
        try:
            return 0 if choose(True) else 1
        except Exception:
            return 2
    quiet=args.no_browser
    try:
        path=None
        if not args.public:
            if args.root:
                path=find_profile(args.root)
            else:
                path=find_profile(APP) or find_profile(APP.parent)
                if not path and not quiet:
                    path=choose()
                elif not path:
                    return report("请用 --root 指定游戏目录，或用 --public 看公开山河。",quiet)
            if args.root and not path:
                return report("所选目录内没有可用的 .xian_v8 道籍。",quiet)
        creds=Credentials(path)
        actor,ok=creds.get()
        if path and not ok:
            return report("道籍暂不可用。请确认所选目录已在星枢仙界完成入界，且使用官方站点。",quiet)
        del ok
        # Separate loopback origins per installation, identity and epoch-independent profile.
        # Keep saved preferences across upgrades. running() still verifies the actual build.
        digest=hashlib.sha256(("xingshu-jing-4.5.1"+"\0"+os.path.normcase(str(path))+"\0"+actor).encode()).hexdigest()
        key=digest[:24]
        port=args.port if args.port is not None else 12800+int(digest[-8:],16)%26000
        if not 1024<=port<=65500:
            return report("请选择 1024 到 65500 之间的端口。",quiet)
        with gate(key):
            # Use a port hint outside both the shared package and the game folder.
            hint=Path(os.environ.get("LOCALAPPDATA") or Path.home()/".cache")/"XingshuViewer"/(key+".port")
            prior=port
            try:
                if not hint.is_symlink() and hint.stat().st_size<=5:
                    prior=int(hint.read_text("ascii"))
            except (ValueError,OSError):
                pass
            if not port<=prior<port+36:
                prior=port
            # Avoid an extra socket probe when no hint has ever been created.
            if hint.exists() and running(prior,key):
                browse(f"http://127.0.0.1:{prior}/",quiet)
                return 0
            srv=create_server(port,creds)
            srv.instance=key
            srv.public=not path
            srv.last_use=time.monotonic()
            url=f"http://127.0.0.1:{srv.server_port}/"
            worker=threading.Thread(target=srv.serve_forever,args=(.4,),daemon=True)
            worker.start()
            try:
                hint.parent.mkdir(parents=True,exist_ok=True)
                if not hint.is_symlink():
                    hint.write_text(str(srv.server_port),encoding="ascii")
            except OSError:
                pass
        try:
            browse(url,quiet)
            while worker.is_alive():
                time.sleep(2)
                srv.soul.expire()
                if not quiet and time.monotonic()-srv.last_use>300 and not srv.stream.clients:
                    break
                if path and not creds.get()[1]:
                    break
        finally:
            srv.stream.stopping.set()
            srv.stream.wanted.set()
            srv.shutdown()
            srv.server_close()
        return 0
    except KeyboardInterrupt:
        return 0
    except Exception:
        return report("未能启动观景台。请完整解压到本机，检查游戏目录和本地端口后重试。",quiet)


if __name__=="__main__":
    raise SystemExit(main())
