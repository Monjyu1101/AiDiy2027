"""専用 SD の接続時更新。署名を検証した機器制御一式のみを、確定版と分けて試す。"""
import asyncio
import base64
from contextlib import contextmanager
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from direct_program import Programs, digest

if Path(__file__).resolve().parent.name == "raspi":
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "protocol"))
from robo_assets import read_assets

FORMAT = "piecar-wifi-sync-v1"
BOOTSTRAP = ("start-direct.py", "direct_program.py", "direct_runtime.py",
             "runtime.json", "direct-ip.sh", "pair-p2p.sh", "robo_assets.py")
MAX_BYTES = 512 * 1024
MAX_FILE = 96 * 1024
HEX = re.compile(r"[a-f0-9]{64}")


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode("utf-8")


def bundle(root, names):
    return packed({name: (root / name).read_text(encoding="utf-8") for name in names})


def atomic(path, body):
    with tempfile.TemporaryDirectory(dir=path.parent) as temp:
        new = Path(temp) / "release"
        with new.open("xb") as stream:
            new.chmod(0o600)
            stream.write(body)
            stream.flush()
            os.fsync(stream.fileno())
        if new.read_bytes() != body:
            raise OSError("release readback failed")
        os.replace(new, path)
    if os.name == "posix":
        fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


def signed_message(device, info):
    return ("\n".join((FORMAT, device, info["bootstrap"], info["current"], info["nonce"],
                       info["runtime"], info["app"], digest(packed(info["parts"])), ""))).encode("ascii")


def verify(store, info):
    fields = ("bootstrap", "current", "nonce", "runtime", "app")
    if (not isinstance(info, dict) or set(info) != {*fields, "parts", "sig"}
            or not all(isinstance(info[k], str) and HEX.fullmatch(info[k]) for k in fields)
            or not isinstance(info["parts"], dict) or not 1 <= len(info["parts"]) <= 32
            or not all(k.isidentifier() and len(k) <= 40 and isinstance(v, str) and HEX.fullmatch(v)
                       for k, v in info["parts"].items())
            or not isinstance(info["sig"], str) or len(info["sig"]) != 88
            or len(base64.b64decode(info["sig"], validate=True)) != 64):
        raise ValueError("invalid sync header")
    store.verify_signature(signed_message(store.device, info), info["sig"])


class Runtime:
    """署名検証・保存・版の選択は SD に固定。未確定版は次のプロセス一回だけに渡す。"""

    def __init__(self, cert, root=Path(__file__).resolve().parent):
        self.cert = cert
        self.path = cert.with_name("runtime-v1.json")
        self.bootstrap = digest(bundle(root, BOOTSTRAP))
        manifest = json.loads((root / "runtime.json").read_text(encoding="utf-8"))
        self.names = {name for names in manifest.values() for name in names}
        if (not self.names.isdisjoint(BOOTSTRAP) or "direct_app.py" in self.names
                or not all(re.fullmatch(r"[a-z_]+\.py|commands\.json|assets\.json", name) for name in self.names)):
            raise ValueError("invalid installed manifest")
        self.factory = self.sha = digest(bundle(root, self.names))
        self.active = self.trial = None
        self.restart = asyncio.Event()
        self.recovered = False
        self.cancel_alarm = lambda: None

    def programs(self):
        release = self.trial or self.active
        name = "program-v2.json" if not release else "program-v2-" + release["slot"] + ".json"
        return Programs(self.cert, state_name=name)

    def save(self, active, pending=None):
        atomic(self.path, packed(dict(factory=self.factory, bootstrap=self.bootstrap,
                                      active=active, pending=pending)))

    def unpack(self, release):
        if (not isinstance(release, dict) or set(release) != {"info", "data", "slot"}
                or release["slot"] not in ("a", "b") or not isinstance(release["data"], str)):
            raise ValueError("invalid runtime")
        info = release["info"]
        verify(Programs(self.cert), info)
        body = base64.b64decode(release["data"], validate=True)
        if (info["bootstrap"] != self.bootstrap or len(body) > MAX_BYTES
                or digest(body) != info["runtime"]):
            raise ValueError("runtime digest mismatch")
        files = json.loads(body.decode("utf-8"))
        if not isinstance(files, dict) or set(files) != self.names or packed(files) != body:
            raise ValueError("runtime files mismatch")
        for name, source in files.items():
            if not isinstance(source, str) or not 0 < len(source.encode("utf-8")) <= MAX_FILE:
                raise ValueError("invalid source length")
            if name == "assets.json":
                read_assets(source.encode("utf-8"))
            elif name == "commands.json":
                if set(json.loads(source)) != set(info["parts"]):
                    raise ValueError("invalid command manifest")
            else:
                compile(source, name, "exec")
        return files

    def select(self):
        if not self.path.exists():
            return None
        if self.path.is_symlink() or self.path.stat().st_size > 3 * MAX_BYTES:
            raise ValueError("invalid runtime storage")
        state = json.loads(self.path.read_text(encoding="utf-8"))
        if state["bootstrap"] != self.bootstrap or state["factory"] != self.factory:
            # 新しい SD 差分を古い無線版で覆わない。
            return None
        pending, active = state["pending"], state["active"]
        if pending:
            # 読込・初期化中の電源断でも、次の起動は直前の確定版になる。
            self.save(active)
            try:
                files = self.unpack(pending)
                if (pending["info"]["current"] != (active["info"]["runtime"] if active else self.factory)
                        or active and active["slot"] == pending["slot"]):
                    raise ValueError("stale runtime")
            except (ValueError, SyntaxError, KeyError, TypeError, OSError, RuntimeError, RecursionError,
                    subprocess.SubprocessError):
                self.recovered = True
            else:
                self.active, self.trial, self.sha = active, pending, pending["info"]["runtime"]
                return files
        if active:
            files = self.unpack(active)
            self.active, self.sha = active, active["info"]["runtime"]
            return files
        return None

    @contextmanager
    def installed(self):
        try:
            files = self.select()
        except (ValueError, SyntaxError, KeyError, TypeError, OSError, RuntimeError, RecursionError,
                subprocess.SubprocessError):
            self.recovered = True
            files = None
        if not files:
            yield
            return
        # 署名済みソースだけを空の専用フォルダへ展開。受信したパスや .pyc は使わない。
        with tempfile.TemporaryDirectory(prefix="piecar-runtime-") as tmp:
            for name, body in files.items():
                (Path(tmp) / name).write_bytes(body.encode("utf-8"))
            sys.path.insert(0, tmp)
            try:
                yield
            finally:
                sys.path.remove(tmp)

    def stage(self, info, body, store):
        if (self.trial or info["current"] != self.sha or info["runtime"] == self.sha
                or store.state != self.programs().state):
            raise ValueError("runtime not offered")
        slot = "b" if self.active and self.active["slot"] == "a" else "a"
        pending = dict(info=info, data=base64.b64encode(body).decode("ascii"), slot=slot)
        self.unpack(pending)
        # アプリの履歴も試用先に複製。中断時はドライバーとアプリを組で戻す。
        target = self.cert.with_name("program-v2-" + slot + ".json")
        atomic(target, packed(dict(highest=store.highest, active=store.active, previous=store.previous)))
        self.save(self.active, pending)

    def confirm(self, sha):
        if self.trial is None or self.trial["info"]["app"] != sha:
            raise ValueError("runtime trial mismatch")
        self.save(self.trial)
        self.active, self.trial = self.trial, None
        self.cancel_alarm()

    async def exchange(self, store, reader, writer, readline, encode):
        # installed() が確定した検索順から、メインと同じ版の受信部を選ぶ。
        from update import exchange
        return await exchange(self, store, reader, writer, readline, encode)
