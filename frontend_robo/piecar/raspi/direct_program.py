"""Direct 専用の署名付き車載アプリ。通信・停止監視・GPIOは更新対象に含めない。"""
import asyncio
import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile


FORMAT = "piecar-wifi-app-v2"
MAX_SOURCE = 32768
FACTORY = Path(__file__).with_name("direct_app.py")
ERRORS = (ValueError, OSError, subprocess.SubprocessError, RuntimeError)


def factory_source():
    # 開発ツリーでは機器ごとのソース、SD では同じ内容を結合した配布物。
    if FACTORY.parent.name == "raspi" and FACTORY.parents[1].name == "piecar":
        from device_bundle import build_application
        return build_application(monitor=True)
    return FACTORY.read_bytes()


def digest(data):
    return sha256(data).hexdigest()


def integer(n, low, high):
    return type(n) is int and low <= n <= high


def header(info):
    if (not isinstance(info, dict) or set(info) != {"v", "sha", "size", "sig"}
            or not integer(info["v"], 1, 2**53 - 1) or not integer(info["size"], 1, MAX_SOURCE)
            or not isinstance(info["sha"], str) or not re.fullmatch("[a-f0-9]{64}", info["sha"])
            or not isinstance(info["sig"], str) or len(info["sig"]) != 88
            or len(base64.b64decode(info["sig"], validate=True)) != 64):
        raise ValueError("invalid program header")
    return info


def source_bytes(release):
    info = header(release["info"])
    source = base64.b64decode(release["data"], validate=True)
    if len(source) != info["size"] or digest(source) != info["sha"]:
        raise ValueError("invalid program digest")
    source.decode("utf-8")
    return source


class Programs:
    """1台の車体の確定版と直前の正常版。試用中は確定版を置き換えない。"""

    def __init__(self, cert, *, state_name="program-v2.json"):
        self.public = cert.with_name("update.pub")
        self.state = cert.with_name(state_name)
        self.device = digest(cert.read_bytes().replace(b"\r\n", b"\n"))
        self.factory = factory_source()
        self.highest = 0
        self.active = self.previous = None
        self.recovered = False
        if self.state.exists():
            if self.state.is_symlink() or self.state.stat().st_size > MAX_SOURCE * 3:
                raise ValueError("invalid program storage")
            data = json.loads(self.state.read_text(encoding="utf-8"))
            if not isinstance(data, dict) or not integer(data.get("highest"), 0, 2**53 - 1):
                raise ValueError("invalid program history")
            self.highest = data["highest"]
            checked = []
            for release in (data.get("active"), data.get("previous")):
                if release is None:
                    continue
                try:
                    if (not isinstance(release, dict) or set(release) != {"info", "data"}
                            or not isinstance(release["data"], str)):
                        raise ValueError("invalid saved program")
                    source_bytes(release)
                    self.verify(release["info"])
                    if release["info"]["v"] > self.highest:
                        raise ValueError("invalid version")
                except (ValueError, subprocess.CalledProcessError):
                    self.recovered = True
                else:
                    checked.append(release)
            if checked:
                self.active = checked[0]
            if len(checked) > 1:
                self.previous = checked[1]

    def verify(self, info):
        header(info)
        message = f"{FORMAT}\n{self.device}\n{info['v']}\n{info['sha']}\n".encode("ascii")
        self.verify_signature(message, info["sig"])

    def verify_signature(self, message, encoded):
        with tempfile.TemporaryDirectory() as tmp:
            body, signature = Path(tmp) / "message", Path(tmp) / "signature"
            body.write_bytes(message)
            signature.write_bytes(base64.b64decode(encoded, validate=True))
            subprocess.run(["openssl", "pkeyutl", "-verify", "-rawin", "-pubin", "-keyform", "DER",
                            "-inkey", self.public, "-in", body, "-sigfile", signature],
                           capture_output=True, check=True, timeout=3)

    def save(self, highest, active, previous):
        data = json.dumps(dict(highest=highest, active=active, previous=previous)).encode("ascii")
        with tempfile.TemporaryDirectory(dir=self.state.parent) as tmp:
            new = Path(tmp) / "program.json"
            with new.open("xb") as stream:
                new.chmod(0o600)
                stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            if new.read_bytes() != data:
                raise OSError("program readback failed")
            os.replace(new, self.state)
        self.highest, self.active, self.previous = highest, active, previous
        if os.name == "posix":
            fd = os.open(self.state.parent, os.O_RDONLY | os.O_DIRECTORY)
            try:
                os.fsync(fd)
            finally:
                os.close(fd)

    def offer(self, info):
        if info is None:
            return "rollback" if self.recovered else "current"
        header(info)
        if info["sha"] == digest(self.source()):
            return "same"
        if info["v"] <= self.highest:
            return "skipped"
        self.verify(info)
        return "send"

    def stage(self, info, source):
        if self.offer(info) != "send":
            raise ValueError("program not offered")
        release = dict(info=info, data=base64.b64encode(source).decode("ascii"))
        source_bytes(release)
        self.save(info["v"], self.active, self.previous)
        return release

    def confirm(self, trial):
        if trial["info"]["v"] != self.highest:
            raise ValueError("wrong trial")
        self.save(self.highest, trial, self.active)
        self.recovered = False

    def rollback(self):
        self.save(self.highest, self.previous, None)
        self.recovered = True

    def source(self):
        return source_bytes(self.active) if self.active else self.factory


class Worker:
    """アプリに渡すのはセンサーと駆動状態。時間、応答サイズ、表示領域を制限する。"""

    def __init__(self):
        self.process = self.directory = None
        self.fps, self.quality = 15, 70
        self.lock = asyncio.Lock()

    async def close(self):
        if self.process:
            try:
                if os.name == "posix":
                    os.killpg(self.process.pid, signal.SIGKILL)
                elif self.process.returncode is None:
                    self.process.kill()
            except ProcessLookupError:
                pass
            await self.process.communicate()
            self.process = None
        if self.directory:
            self.directory.cleanup()
            self.directory = None

    async def read(self, timeout):
        line = await asyncio.wait_for(self.process.stdout.readline(), timeout)
        value = json.loads(line)
        if not isinstance(value, dict):
            raise ValueError("bad application response")
        return value

    async def spawn(self, source, *, installed):
        self.directory = tempfile.TemporaryDirectory(prefix="piecar-app-")
        folder = Path(self.directory.name)
        script = folder / "direct_app.py"
        script.write_bytes(source)
        options = {}
        command = [sys.executable, "-I", "-S", "-B", "-u", "-X", "utf8", str(script)]
        if os.name == "posix":
            options["start_new_session"] = True
            if os.geteuid() == 0:
                # 専用SDでは無線・GPIO・i2c・認証ファイルの権限を引き継がない。
                folder.chmod(0o711)
                script.chmod(0o444)
                if installed:
                    # 無線更新したプログラムはネットワークを分離し、子プロセス・資源も制限する。
                    command = ["/usr/bin/unshare", "--net", "--", "/usr/bin/setpriv",
                               "--no-new-privs", "--clear-groups", "--reuid=nobody", "--regid=nogroup",
                               "--bounding-set=-all", "--", "/usr/bin/prlimit", "--as=67108864",
                               "--nproc=1", "--fsize=0", "--nofile=32", "--", *command]
                else:
                    options.update(user="nobody", group="nogroup", extra_groups=[])
        self.process = await asyncio.create_subprocess_exec(
            *command, cwd=folder, env={},
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL, limit=2048, **options)

    async def start(self, source, *, installed=False):
        from direct_methods import validate_translations

        await self.spawn(source, installed=installed)
        settings = await self.read(3)
        if (set(settings) != {"api", "fps", "quality"} or not integer(settings["api"], 2, 2)
                or not integer(settings["fps"], 5, 20) or not integer(settings["quality"], 35, 85)):
            raise ValueError("invalid camera settings")
        self.fps, self.quality = settings["fps"], settings["quality"]
        # 初期化とプロトコルの検査を実車の走行指令なしで済ませる。
        await self.sample("S--,-----#", "stop", lcd=(0, "mock"))
        await self.sample("S1.50,11111#", "F", lcd=(25, "drive-v4"))
        await self.sample("S12.50,00100#", "stop", lcd=(0, "drive-v4"))
        await validate_translations(self)

    async def exchange(self, request):
        # 定期監視と機器ごとの変換が別の応答を読まないようにする。
        async with self.lock:
            self.process.stdin.write((json.dumps(request, ensure_ascii=False, allow_nan=False) + "\n").encode())
            await asyncio.wait_for(self.process.stdin.drain(), .2)
            return await self.read(.3)

    async def translate(self, device, command, params, sample):
        reply = await self.exchange(dict(device=device, command=command, params=params, sample=sample))
        if reply.keys() != {"data"} or not isinstance(reply["data"], dict):
            raise ValueError("invalid translation")
        return reply["data"]

    async def sample(self, sensor, motion, *, lcd=None, board=None):
        request = {"sensor": sensor, "motion": motion}
        if board is not None:
            request.update(board)
        if lcd is not None:
            request["lcd"] = lcd
        result = await self.exchange(request)
        fields = {"block", "pwm", "note"}
        if lcd is not None and "lcd" in result:
            from piecar_lcd import validate as validate_lcd
            validate_lcd(result["lcd"])
            fields.add("lcd")
        if (set(result) != fields or not integer(result["pwm"], 1, 100)
                or not isinstance(result["block"], str) or not re.fullmatch("[FBLRTU]{0,6}", result["block"])
                or not isinstance(result["note"], str) or len(result["note"]) > 20
                or not result["note"].isprintable()):
            raise ValueError("invalid application response")
        return result


class Application:
    """1回の接続に1プロセス。映像の表示確認まで新しい版では走行させない。"""

    def __init__(self, programs, report):
        self.programs, self.report = programs, report
        self.worker = Worker()
        self.trial = self.task = None
        self.status = "current"
        self.failed = False

    async def negotiate(self, info, reader, writer, session, *, protocol, version):
        store = self.programs
        self.status = await asyncio.to_thread(store.offer, info)
        if self.status == "send":
            writer.write((json.dumps({"upload": FORMAT, "protocol": protocol, "version": version}) + "\n").encode())
            await asyncio.wait_for(writer.drain(), .5)
            data = await asyncio.wait_for(reader.readexactly(info["size"]), 5)
            self.trial = await asyncio.to_thread(store.stage, info, data)
            self.status = "testing"
            if self.report:
                self.report("program verified")
        while True:
            source = source_bytes(self.trial) if self.trial else store.source()
            try:
                await self.worker.start(source, installed=bool(self.trial or store.active))
                session.policy = await self.worker.sample(session.control.read().frame().decode(), "stop")
                break
            except ERRORS:
                await self.worker.close()
                if self.trial is None:
                    if store.active is None:
                        raise
                    await asyncio.to_thread(store.rollback)
                self.trial = None
                self.status = "rollback"
                if self.report:
                    self.report("program rollback")
        self.sha = digest(source)
        session.fps, session.quality = self.worker.fps, self.worker.quality
        session.trial = self.trial is not None

    async def monitor(self, session, ident):
        try:
            while session.id == ident:
                await asyncio.sleep(.10)
                if session.id != ident:
                    return
                control = session.control
                devices = session.robot.modules
                generation = devices.board.generation
                data, policy = await devices.sample()
                if session.id == ident:
                    if generation != devices.board.generation:
                        continue
                    frame = policy.pop("lcd", None)
                    session.policy = policy
                    session.tick()
                    # 待機中に停止・切断した場合、古い駆動表示を復活させない。
                    if session.lcd and session.id == ident:
                        current = ((data["車輪指令"], data["左輪出力率"], data["右輪出力率"]) ==
                                   (control.direction, *control.wheel_outputs))
                        session.lcd.submit(frame if current else None)
        except Exception:
            # 応答の停止や異常で監視タスクだけが終了して走行が続くことを防ぐ。
            if session.id == ident:
                self.failed = True
                session.end()

    async def confirm(self, session, ident, *, release=True):
        # この時点でも車体は停止中。試用失敗・中断時は以前の確定版を残す。
        if self.trial and session.id == ident and session.fresh() and self.worker.process.returncode is None:
            await asyncio.to_thread(self.programs.confirm, self.trial)
            self.trial = None
            self.status = "updated"
            if self.report:
                self.report("program confirmed")
            if release and session.id == ident:
                session.trial = False

    async def close(self):
        if self.task:
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)
        await self.worker.close()
        if self.failed and not self.trial and self.programs.active:
            await asyncio.to_thread(self.programs.rollback)
            if self.report:
                self.report("program rollback")
