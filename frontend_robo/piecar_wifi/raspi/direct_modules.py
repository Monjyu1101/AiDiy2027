"""署名済みの機器モジュールを独立した制限プロセスで試し、停止中に 1 件だけ差し替える。"""
import asyncio
import base64
import json
import os
from pathlib import Path
import subprocess
import tempfile

from direct_methods import (COMMANDS, DIRECTIONS, available_devices, check_plan, snapshot,
                            validate_translations)
from direct_program import Worker, digest
from robo_modules import MAX_BYTES, ModuleUpdates, manifest, signed_message, unbase64
from robo_protocol import Fault, check, identifier

FORMAT = "piecar-wifi-device-v1"
PARTS = {"走行部": "走行状態を取得", "前方距離計": "距離を取得", "床面センサー": "ラインを取得"}
# 公開した機器の関数だけを呼ぶ。通常の車体アプリや別の機器とは名前空間もプロセスも共有しない。
RUNNER = b"""
import json, sys
for line in sys.stdin:
    request = json.loads(line)
    result = translate(request["command"], request["params"], request["sample"])
    print(json.dumps({"data":result}, ensure_ascii=False, allow_nan=False), flush=True)
"""


def validate_read(device, sample, result):
    # 確定後も欠測、近接、測定時刻、停止理由を翻訳側で隠させない。
    if device == "前方距離計":
        raw, distance = sample["距離"], result["距離"]
        if ((raw is None) != (distance is None) or result["経過時間"] != sample["経過時間"]
                or raw is not None and (distance <= 0 or raw <= 2 < distance)):
            raise ValueError("unsafe distance")
    elif device == "床面センサー":
        if any((bit == "-") != (value is None) for bit, value in zip(sample["ライン"], result["ライン"])) or (
                sample["ライン"] == "11111" and result["ライン"] != [1] * 5):
            raise ValueError("unsafe lines")
    elif device == "走行部":
        if (DIRECTIONS.get(result["方向"]) != sample["車輪指令"] or result["出力率"] != sample["出力率"]
                or any(result[k] != sample[k] for k in ("左輪出力率", "右輪出力率", "停止理由"))):
            raise ValueError("unsafe drive status")
    elif device == "車体":
        fixed = {**sample["個別"], **{k: sample[k] for k in ("試用中", "強制停止中", "映像確認", "出力上限")},
                 "モード": {"drive-v4": "実車", "mock": "模擬"}[sample["モード"]]}
        if any(result[k] != v for k, v in fixed.items()):
            raise ValueError("unsafe vehicle status")


class Component(Worker):
    async def start_module(self, device, source, session):
        # device は commands.json の既知のキー。受信したパスや式は解決しない。
        script = source + f"\ntranslate = globals()[{json.dumps(device)}]\n".encode() + RUNNER
        await self.spawn(script, installed=True)
        await validate_translations(self, only=device)
        # 走行命令を発行せず、実測入力、欠測、至近距離も確かめる。
        sample = snapshot(session)
        command = next(c for c, spec in COMMANDS[device].items() if spec["kind"] == "read")
        for observation in (sample, dict(sample, 距離=None, 経過時間=None, 反射マイクロ秒=None, ライン="-----"),
                            dict(sample, 距離=1.715, 経過時間=1, 反射マイクロ秒=100, ライン="11111")):
            await self.translate(device, command, {}, observation)

    async def translate(self, device, command, params, sample):
        if device == "車体" and "個別" not in sample:  # 単体試験用
            sample = dict(sample, 個別=dict(方向="停止", 出力率=0, 左輪出力率=0, 右輪出力率=0, 停止理由=sample["停止理由"],
                                        距離=sample["距離"], 経過時間=sample["経過時間"],
                                        ライン=[None if c == "-" else int(c) for c in sample["ライン"]]))
        value = await super().translate(device, command, params, sample)
        spec = COMMANDS[device][command]
        if spec["kind"] == "read":
            check(value, spec["returns"])
            validate_read(device, sample, value)
        else:
            check_plan(device, command, params, value)
        return value


class Target:
    format, max_bytes = FORMAT, MAX_BYTES

    def __init__(self, owner, device):
        self.owner, self.device = owner, device
        self.store = owner.app.programs
        self.path = self.store.state.with_name("module-v1-" + digest(device.encode()) + ".json")
        self.highest = 0
        self.active = self.previous = self.worker = None

    @property
    def version(self):
        return self.active["info"]["version"] if self.active else 0

    @property
    def sha(self):
        return self.active["info"]["sha"] if self.active else self.owner.app.sha

    def check_ready(self):
        session = self.owner.session
        if (session.id != self.owner.ident or session.trial or session.init_failed
                or session.control.direction is not None or session.require_video and not session.fresh()):
            raise Fault("PRECONDITION", "停止、映像、車体アプリの状態を確認してください")

    def verify(self, release):
        if not isinstance(release, dict) or release.keys() != {"info", "data"}:
            raise ValueError("invalid stored module")
        info = release["info"]
        manifest(info, self.max_bytes)
        source = unbase64(release["data"], self.max_bytes)
        if info["format"] != FORMAT or len(source) != info["size"] or digest(source) != info["sha"]:
            raise ValueError("invalid module")
        source.decode("utf-8")
        self.store.verify_signature(signed_message(self.store.device, self.device, info), info["signature"])
        return source

    def read_history(self):
        if not self.path.exists():
            return
        if self.path.is_symlink() or self.path.stat().st_size > 3 * MAX_BYTES:
            raise ValueError("invalid module storage")
        state = json.loads(self.path.read_text(encoding="utf-8"))
        if not isinstance(state, dict) or not identifier(state.get("highest")):
            raise ValueError("invalid module history")
        self.highest = state["highest"]
        valid = []
        for release in (state.get("active"), state.get("previous")):
            if release is None:
                continue
            try:
                self.verify(release)
                if release["info"]["version"] > self.highest:
                    raise ValueError("invalid stored version")
            except (ValueError, Fault, subprocess.CalledProcessError):
                self.owner.results[self.device] = "rollback"
            else:
                valid.append(release)
        self.active, self.previous = (valid + [None, None])[:2]

    def write(self, path, highest, active, previous):
        body = json.dumps(dict(highest=highest, active=active, previous=previous)).encode()
        with path.open("xb") as stream:
            path.chmod(0o600)
            stream.write(body)
            stream.flush()
            os.fsync(stream.fileno())
        if path.read_bytes() != body:
            raise OSError("module readback failed")

    async def start(self):
        while self.active:
            worker = Component()
            try:
                await worker.start_module(self.device, unbase64(self.active["data"], MAX_BYTES), self.owner.session)
            except Exception:
                await worker.close()
                await self.rollback()
            except BaseException:
                await worker.close()
                raise
            else:
                self.worker = worker
                return

    async def rollback(self):
        self.owner.results[self.device] = "rollback"
        if self.worker:
            self.owner.retire(self.worker)
            self.worker = None
        with tempfile.TemporaryDirectory(dir=self.path.parent) as folder:
            path = Path(folder) / "rollback.json"
            await asyncio.to_thread(self.write, path, self.highest, self.previous, None)
            os.replace(path, self.path)
        self.active, self.previous = self.previous, None

    async def prepare(self, info, body):
        release = dict(info=info, data=base64.b64encode(body).decode("ascii"))
        source = await asyncio.to_thread(self.verify, release)
        worker = Component()
        folder = tempfile.TemporaryDirectory(dir=self.path.parent, ignore_cleanup_errors=True)
        try:
            await worker.start_module(self.device, source, self.owner.session)
            # 遅い SD 書き込み・照合は heartbeat と停止受付の外で済ませる。
            write = asyncio.create_task(asyncio.to_thread(self.write, Path(folder.name) / "candidate.json",
                                                          info["version"], release, self.active))
            try:
                await asyncio.shield(write)
            finally:
                await write
            return worker, folder, release
        except BaseException:
            await worker.close()
            folder.cleanup()
            raise

    def discard(self, trial):
        worker, folder, _ = trial
        self.owner.retire(worker)
        folder.cleanup()

    def activate(self, trial):
        worker, folder, release = trial
        info = release["info"]
        if (worker.process.returncode is not None or self.sha != info["baseSha"]
                or self.highest >= info["version"]):
            raise ValueError("stale candidate")
        os.replace(Path(folder.name) / "candidate.json", self.path)
        old, self.worker = self.worker, worker
        self.highest, self.previous, self.active = info["version"], self.active, release
        if old:
            self.owner.retire(old)
        folder.cleanup()


class Devices(ModuleUpdates):
    """車体の一覧表示も個別の読み出しも、同じ確定済みのモジュールを通す。"""

    def __init__(self, app, session):
        self.app, self.session, self.ident = app, session, session.id
        self.closing = set()
        super().__init__({k: Target(self, k) for k in available_devices(session)}, session.clock)

    async def start(self):
        for target in self.targets.values():
            await asyncio.to_thread(target.read_history)
            await target.start()

    def retire(self, worker):
        task = asyncio.create_task(worker.close())
        self.closing.add(task)
        task.add_done_callback(self.closing.discard)

    async def close(self):
        await super().close()
        for target in self.targets.values():
            if target.worker:
                self.retire(target.worker)
        await asyncio.gather(*self.closing, return_exceptions=True)

    async def one(self, device, command, params, sample):
        target = self.targets[device]
        if not target.worker:
            return await self.app.worker.translate(device, command, params, sample)
        try:
            return await target.worker.translate(device, command, params, sample)
        except Exception as exc:
            if self.session.robot:
                self.session.robot.stop_now()
            await target.rollback()
            await target.start()
            if COMMANDS[device][command]["kind"] != "read":
                raise Fault("MODULE_INVALID", "機器を停止し、直前の版に戻しました") from exc
            return await self.one(device, command, params, sample)

    async def translate(self, device, command, params, sample):
        if device != "車体":
            return await self.one(device, command, params, sample)
        base = await self.app.worker.translate(device, command, params, sample)
        parts = {}
        for name, read in PARTS.items():
            if self.targets[name].worker:
                parts.update(await self.one(name, read, {}, sample))
            else:
                parts.update({k: base[k] for k in COMMANDS[name][read]["returns"]["required"]})
        if self.targets[device].worker:
            return await self.one(device, command, params, dict(sample, 個別=parts))
        return {**base, **parts}
