"""署名済みの機器モジュールを独立した制限プロセスで試し、停止中に 1 件だけ差し替える。"""
import asyncio
import base64
from dataclasses import dataclass
import json
import os
from pathlib import Path
import subprocess
import tempfile

from direct_methods import (COMMANDS, available_devices, check_plan, clear_observations, snapshot,
                            validate_translations)
from direct_program import Worker, digest
from robo_modules import MAX_BYTES, ModuleUpdates, manifest, removal_message, signed_message, unbase64
from robo_protocol import Fault, check, identifier
from piecar_devices import PARTS, paused_read, publish, sensor_frame, state_board, test_frame, validate_read
from piecar_monitor import STANDBY

FORMAT = "piecar-wifi-device-v1"

# 公開した機器の関数だけを呼ぶ。通常の車体アプリや別の機器とは名前空間もプロセスも共有しない。
RUNNER = """
import json, sys
print(json.dumps({"ready": True}), flush=True)
for line in sys.stdin:
    request = json.loads(line)
    if "draw" in request:
        reply = {"lcd": 描画(request["draw"]["掲示板"], request["mode"], monitor)}
    else:
        reply = {"data": translate(request["command"], request["params"], request["sample"])}
    print(json.dumps(reply, ensure_ascii=False, allow_nan=False), flush=True)
""".encode("utf-8")


class Component(Worker):
    async def start_module(self, device, source, session):
        # device は commands.json の既知のキー。受信したパスや式は解決しない。
        script = source + f"\ntranslate = globals()[{json.dumps(device)}]\n".encode() + RUNNER
        await self.spawn(script, installed=True)
        # 停止中の起動を自律操縦と同様に確認する。以降は初回の検証から通常の応答期限を守る。
        ready = await self.read(3)
        if ready.keys() != {"ready"} or ready["ready"] is not True:
            raise ValueError("invalid module startup")
        await validate_translations(self, only=device)
        # 操縦命令を発行せず、実測入力、欠測、至近距離も確かめる。
        sample = snapshot(session)
        command = next(c for c, spec in COMMANDS[device].items() if spec["kind"] == "read")
        for observation in (sample, dict(sample, 距離=None, 経過時間=None, 反射履歴=(), 反射マイクロ秒=None, ライン="-----"),
                            dict(sample, 距離=1.715, 経過時間=1, 反射履歴=(100,), 反射マイクロ秒=100, ライン="11111")):
            await self.translate(device, command, {}, observation)
            if device == "液晶":
                await self.draw(test_frame(observation), session.mode)

    async def draw(self, frame, mode):
        from piecar_lcd import validate
        reply = await self.exchange({"draw": frame, "mode": mode})
        if reply.keys() != {"lcd"}:
            raise ValueError("invalid LCD response")
        validate(reply["lcd"])
        return reply["lcd"]

    async def translate(self, device, command, params, sample):
        if device == "車体" and "掲示板" not in sample:
            sample = {**sample, **test_frame(sample)}
        value = await super().translate(device, command, params, sample)
        spec = COMMANDS[device][command]
        if spec["kind"] == "read":
            check(value, spec["returns"])
            validate_read(device, sample, value)
        else:
            check_plan(device, command, params, value)
        return value


@dataclass
class Candidate:
    info: dict
    folder: tempfile.TemporaryDirectory
    release: dict | None = None  # 除去時は本体も試験プロセスも作らない。
    worker: Component | None = None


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
        if info["format"] != self.format or len(source) != info["size"] or digest(source) != info["sha"]:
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
                break
        self.configure()

    def configure(self):
        if self.device == "マイク" and self.owner.session.audio:
            worker = self.worker or self.owner.app.worker
            self.owner.session.audio.configure(worker.microphone_spec)

    async def rollback(self):
        self.owner.results[self.device] = "rollback"
        self.owner.changed(self.device, "rollback")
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
        return await self._stage(info, release, source)

    async def prepare_removal(self, info):
        await asyncio.to_thread(self.store.verify_signature,
                                removal_message(self.store.device, self.device, info), info["signature"])
        return await self._stage(info)

    async def _stage(self, info, release=None, source=None):
        folder = tempfile.TemporaryDirectory(dir=self.path.parent, ignore_cleanup_errors=True)
        trial = Candidate(info, folder, release)
        try:
            if release is not None:
                trial.worker = Component()
                await trial.worker.start_module(self.device, source, self.owner.session)
                highest, previous = info["version"], self.active
            else:
                # 除去した版を復旧先からも外す。古い署名で再登録できないよう最大版だけ残す。
                highest, previous = info["highestVersion"], None
            # 遅い SD 書き込み・照合は heartbeat と停止受付の外で済ませる。
            write = asyncio.create_task(asyncio.to_thread(self.write, Path(folder.name) / "candidate.json",
                                                          highest, release, previous))
            try:
                await asyncio.shield(write)
            finally:
                await write
            return trial
        except BaseException:
            if trial.worker:
                await trial.worker.close()
            folder.cleanup()
            raise

    def discard(self, trial):
        if trial.worker:
            self.owner.retire(trial.worker)
        trial.folder.cleanup()

    def activate(self, trial):
        info = trial.info
        remove = trial.release is None
        if remove:
            if (self.version != info["version"] or self.sha != info["sha"]
                    or self.highest != info["highestVersion"]):
                raise ValueError("stale removal")
        elif (trial.worker.process.returncode is not None or self.sha != info["baseSha"]
              or self.highest >= info["version"]):
            raise ValueError("stale candidate")
        session = self.owner.session
        resume = not remove and self.device in session.suspended
        if resume or remove:
            clear_observations(session, (self.device,))
        os.replace(Path(trial.folder.name) / "candidate.json", self.path)
        old, self.worker = self.worker, trial.worker
        if remove:
            self.active = self.previous = None
        else:
            self.highest, self.previous, self.active = info["version"], self.active, trial.release
        if resume:
            session.suspended.remove(self.device)
            session.history.event(self.device, "稼働開始")
        self.configure()
        self.owner.changed(self.device, "removed" if remove else "updated")
        if old:
            self.owner.retire(old)
        trial.folder.cleanup()


class Devices(ModuleUpdates):
    """車体の一覧表示も個別の読み出しも、同じ確定済みのモジュールを通す。"""

    def __init__(self, app, session, *, pilot=False):
        self.app, self.session, self.ident = app, session, session.id
        self.closing = set()
        self.superseded = []
        self.board = session.faces.board if session.faces else state_board(session.clock, session.audio.devices if session.audio else ())
        self.sampling = asyncio.Lock()
        super().__init__({k: Target(self, k) for k in available_devices(session)}, session.clock)
        self.pilot = None
        if pilot:
            from direct_pilot import Pilot
            self.pilot = Pilot(self)
            self.targets[self.pilot.device] = self.pilot

    def changed(self, device, state):
        self.board.clear()
        if self.session.lcd:
            self.session.lcd.submit(STANDBY if "液晶" in self.session.suspended else None)
        self.session.history.module(device, state)

    async def start(self, wanted=None):
        if wanted is not None and set(wanted) != set(COMMANDS):
            raise ValueError("module manifest mismatch")
        for target in self.targets.values():
            if target is self.pilot:
                continue  # 自律操縦はこの接続のメモリだけに登録する。
            await asyncio.to_thread(target.read_history)
            if wanted and target.active and target.sha != wanted[target.device]:
                # 接続前に差し替えた部品が新しい一式を隠さないようにする。
                # 映像確認まではディスク上の確定版を残し、BT へも引き渡さない。
                self.superseded.append(target)
                target.active = target.previous = None
            await target.start()
            if wanted and target.active and target.sha != wanted[target.device]:
                raise ValueError("module failed to load")

    async def confirm(self):
        for target in self.superseded:
            with tempfile.TemporaryDirectory(dir=target.path.parent) as folder:
                path = Path(folder) / "current.json"
                await asyncio.to_thread(target.write, path, target.highest, None, None)
                os.replace(path, target.path)
            self.changed(target.device, "updated")
        self.superseded.clear()

    def retire(self, worker):
        task = asyncio.create_task(worker.close())
        self.closing.add(task)
        task.add_done_callback(self.closing.discard)

    async def close(self):
        self.board.clear()
        await super().close()
        for target in self.targets.values():
            if target.worker:
                self.retire(target.worker)
        await asyncio.gather(*self.closing, return_exceptions=True)

    async def one(self, device, command, params, sample):
        target = self.targets[device]
        worker = target.worker
        if not worker:
            return await self.app.worker.translate(device, command, params, sample)
        try:
            return await worker.translate(device, command, params, sample)
        except Exception as exc:
            if target.worker is not worker:
                raise Fault("MODULE_CONFLICT", "部品が切り替わりました") from exc
            if self.session.robot:
                self.session.robot.stop_now()
            await target.rollback()
            await target.start()
            if COMMANDS[device][command]["kind"] != "read":
                raise Fault("MODULE_INVALID", "機器を停止し、直前の版に戻しました") from exc
            return await self.one(device, command, params, sample)

    async def collect(self):
        # 1 回の物理観測を全機器で共有する。通信時の個別取得と定期表示の完了順をそろえる。
        async with self.sampling:
            # 設定の連続変更で無効になった観測は取得失敗に数えない。
            # 取り直しを始められる期間は最初の観測の有効期間内に限る。
            deadline = self.board.clock() + self.board.valid_ms / 1000
            attempts = 0
            while attempts < 2:
                if self.session.id != self.ident:
                    raise RuntimeError("closed control session")
                ticket = self.board.begin()
                sample = snapshot(self.session)
                meters = self.session.audio.meters() if self.session.audio else {}
                try:
                    values = {name: paused_read(name, sample) if name in self.session.suspended
                              else await self.one(name, command, {}, sample)
                              for name, command in PARTS.items()}
                except Fault as exc:
                    if (ticket[0] != self.board.generation and exc.error["code"] == "MODULE_CONFLICT"
                            and self.board.clock() < deadline):
                        continue
                    raise
                if self.session.id != self.ident:
                    raise RuntimeError("closed control session")
                if ticket[0] != self.board.generation:
                    if self.board.clock() >= deadline:
                        break
                    continue  # 翻訳中に休止や再開があれば、旧観測との照合より先に破棄する。
                attempts += 1
                frame = publish(self.board, ticket, sample, {**values, **meters})
                if frame:
                    # BT のカメラ仕様照会は計測開始より前。意図的な未取得を欠測として記録しない。
                    if self.session.session_ready.is_set():
                        self.session.history.observe(frame, self.session.suspended)
                    return {**sample, **frame}
                # 試用失敗からの復旧など。異なる世代の値は一緒に渡さない。
            raise RuntimeError("stale device samples")

    async def sample(self):
        data = await self.collect()
        frame = {k: data[k] for k in ("掲示板", "更新番号")}
        # 表示用のスナップショットだけを拡張し、共有する機器の読み値は変更しない。
        board = frame["掲示板"]
        frame["掲示板"] = {**board, "液晶": {"表情": self.session.eyes},
                        "車体": {**board["車体"], "タイヤ": self.session.control.wheels_enabled}}
        paused = "液晶" in self.session.suspended
        target = None if paused else self.targets.get("液晶")
        screen = target.worker if target else None
        policy = await self.app.worker.sample(sensor_frame(data).decode("ascii"), data["車輪指令"] or "stop",
                    lcd=(data["出力率"], data["モード"]) if target and not screen else None, board=frame)
        if screen and "液晶" not in self.session.suspended and target.worker is screen:
            try:
                policy["lcd"] = await screen.draw(frame, data["モード"])
            except Exception:
                if target.worker is screen:
                    if self.session.robot:
                        self.session.robot.stop_now()
                    await target.rollback()
                    await target.start()
                policy.pop("lcd", None)
        if paused or "液晶" in self.session.suspended:
            policy["lcd"] = STANDBY
        return data, policy

    async def translate(self, device, command, params, sample):
        if COMMANDS[device][command]["kind"] == "read":
            sample = await self.collect()
            if device in PARTS:
                return {k: sample["掲示板"][device][k] for k in COMMANDS[device][command]["returns"]["required"]}
        else:
            # 操縦と停止は掲示板の更新を待たない。過去の値だけで操縦許可を出さない。
            sample = {**sample, **(self.board.read() or {"更新番号": 0, "掲示板": {}})}
        result = await self.one(device, command, params, sample)
        if device == "車体" and command == "状態を取得":
            validate_read(device, sample, result)
        return result
