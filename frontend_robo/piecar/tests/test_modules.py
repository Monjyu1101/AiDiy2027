"""一時署名鍵で機器の転送、隔離、切替、復旧、停止の優先を試す。"""
import asyncio
import base64
import json
from types import SimpleNamespace
import subprocess
import unittest
from unittest.mock import patch

from test_program import Fixture, SIGNER, DIRECT
from direct_methods import create_robot
from direct_modules import Devices, FORMAT
from direct_program import Worker, digest
from piecar_control import Control, Reading, MockMotor
from robo_modules import CHUNK, TIMEOUT, signed_message
from serve import Session

FRONT = "前方距離計"
LINE = "床面センサー"
SOURCE = (DIRECT.parent / "piecar/raspi/機器/前方距離計.py").read_bytes().replace(b"\r\n", b"\n")
# 実車に送信しない試験用の校正。至近距離と欠測時の処理は維持する。
CALIBRATED = SOURCE.replace(b"0.01715", b"0.01650")


class LiveModules(Fixture, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.now = 10.
        self.sample = Reading(17.15, "00110", 17, 1000)
        self.motor = MockMotor()
        self.worker = Worker()
        self.addAsyncCleanup(self.worker.close)
        await self.worker.start(self.store.factory)
        self.app = SimpleNamespace(worker=self.worker, programs=self.store, sha=digest(self.store.factory))
        await self.connect()

    async def connect(self, lcd=None):
        clock = lambda: self.now
        self.session = Session(Control(self.motor, lambda: self.sample, clock), require_video=False, clock=clock, lcd=lcd)
        ident = self.session.open("test")
        self.devices = Devices(self.app, self.session)
        self.addAsyncCleanup(self.devices.close)
        await self.devices.start()
        self.robot = self.session.robot = create_robot(self.session, ident, self.devices, modules=self.devices)
        self.seq = 0
        self.addCleanup(self.session.end)
        self.default = await self.ok("listDevices")

    async def send(self, method, **fields):
        self.seq += 1
        return await self.robot.handle(dict(id=self.seq, method=method, **fields))

    async def ok(self, method, **fields):
        reply = await self.send(method, **fields)
        self.assertEqual(reply["result"], "OK", reply)
        return reply["data"]

    async def reject(self, code, method, **fields):
        reply = await self.send(method, **fields)
        self.assertEqual(reply.get("error", {}).get("code"), code, reply)

    async def sync(self):
        return (await self.ok("heartbeat"))["sync"]

    def sign_module(self, source, device=FRONT, version=1):
        info = dict(format=FORMAT, baseSha=self.devices.targets[device].sha,
                    version=version, size=len(source), sha=digest(source))
        path = self.pc / "message"
        path.write_bytes(signed_message(self.store.device, device, info))
        signature = subprocess.run(["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", self.pc / SIGNER,
                                    "-in", path], check=True, capture_output=True).stdout
        return dict(info, signature=base64.b64encode(signature).decode("ascii"))

    async def begin(self, info, device=FRONT):
        await self.ok("listDevices", includeModules=True)
        reply = await self.ok("beginModuleUpdate", device=device, info=info, sync=await self.sync())
        self.assertEqual(reply["state"], "receiving")
        return dict(device=device, update=reply["update"])

    async def stage(self, source, version=1, device=FRONT, info=None, expected="ready"):
        job = await self.begin(info or self.sign_module(source, device, version), device)
        for offset in range(0, len(source), CHUNK):
            chunk = source[offset:offset + CHUNK]
            response = await self.ok("writeModuleChunk", **job, offset=offset, data=base64.b64encode(chunk).decode())
            self.assertEqual(response["received"], offset + len(chunk))
        self.assertEqual(response["state"], "testing")
        await asyncio.wait_for(asyncio.gather(*self.devices.tasks), 5)
        result = await self.ok("getModuleStatus", device=device)
        self.assertEqual(result["state"], expected, result)
        return job

    async def commit(self, job):
        return await self.ok("commitModuleUpdate", **job, sync=await self.sync())

    async def car(self):
        return await self.ok("executeCommand", device="車体", command="状態を取得", params={})

    async def test_opt_in_and_exact_device(self):
        self.assertFalse(any("module" in item for item in self.default["devices"].values()))
        await self.reject("UNKNOWN_METHOD", "getModuleStatus", device=FRONT)
        devices = (await self.ok("listDevices", includeInit=True, includeModules=True))["devices"]
        self.assertTrue(devices[FRONT]["module"])
        self.assertTrue(devices["車体"]["init"])
        self.assertFalse({"液晶", "車載カメラ"} & devices.keys())
        await self.reject("UNKNOWN_DEVICE", "getModuleStatus", device="../前方距離計")
        await self.reject("INVALID_REQUEST", "listDevices", includeModules=1)
        await self.reject("INVALID_REQUEST", "getModuleStatus", device=FRONT, path="other")
        await self.reject("STALE_SYNC", "beginModuleUpdate", device=FRONT, sync=1, info=self.sign_module(SOURCE))

    async def test_only_selected_component_replaced_and_persists(self):
        ident = self.session.id
        old = self.worker.process.pid
        other = (DIRECT.parent / "piecar/raspi/機器/床面センサー.py").read_bytes()
        await self.commit(await self.stage(other, device=LINE))
        line_worker = self.devices.targets[LINE].worker
        source = CALIBRATED + b"\n#" + b" " * (2 * CHUNK)
        job = await self.stage(source)
        self.assertAlmostEqual((await self.car())["距離"], 17.15)
        await self.reject("BUSY", "init", device="車体", sync=await self.sync())
        move = dict(device="走行部", command="走行", params={"左輪推力": 20/100, "右輪推力": 20/100, "走行秒数": 1.95}, sync=await self.sync())
        await self.reject("BUSY", "executeCommand", **move)
        result = await self.commit(job)
        self.assertEqual((result["state"], result["sha"]), ("updated", digest(source)))
        await self.reject("STALE_SYNC", "executeCommand", **move)
        self.assertEqual(self.session.id, ident)
        self.assertEqual(self.worker.process.pid, old)
        self.assertIs(self.devices.targets[LINE].worker, line_worker)
        self.assertEqual((await self.car())["ライン"], [0, 0, 1, 1, 0])
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        data = await self.ok("executeCommand", device=FRONT, command="距離を取得", params={})
        self.assertEqual(data, {"距離": 16.5, "経過時間": 17, "角度": 0, "角度変更中": False, "近接": False})
        self.assertAlmostEqual(self.session.control.read().distance, 17.15)
        self.assertEqual(self.motor.motion, (0, 0))
        await self.reject("MODULE_CONFLICT", "beginModuleUpdate", device=FRONT, sync=await self.sync(),
                          info=self.sign_module(SOURCE, version=1))
        self.session.end()
        await self.devices.close()
        await self.connect()
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        await self.commit(await self.stage((DIRECT.parent / "piecar/raspi/機器/車体.py").read_bytes(), device="車体"))
        self.assertAlmostEqual((await self.car())["距離"], 16.5)

    async def test_vehicle_lcd_and_live_display_share_the_calibrated_board(self):
        from unittest.mock import Mock
        from piecar_monitor import monitor
        self.session.end()
        await self.devices.close()
        await self.connect(lcd=Mock())
        before, output = await self.devices.sample()
        self.assertEqual(output["lcd"], monitor("S17.15,00110#", "stop", 0, "mock"))
        self.assertIsNone(before["掲示板"]["走行部"]["車速"])
        await self.commit(await self.stage(CALIBRATED))
        self.assertIsNone(self.devices.board.read())
        data, output = await self.devices.sample()
        self.assertGreater(data["更新番号"], before["更新番号"])
        self.assertEqual(data["掲示板"]["前方距離計"]["距離"], (await self.car())["距離"])
        self.assertEqual(output["lcd"], monitor("S16.50,00110#", "stop", 0, "mock"))
        lcd = (DIRECT.parent / "piecar/raspi/機器/液晶.py").read_bytes()
        custom = 'def monitor(*args): return []\n'.encode() + lcd + """
def 描画(掲示板, モード, monitor):
    cm = 掲示板["前方距離計"]["距離"]
    return [["t",10,10,2,3,"--" if cm is None else f"{cm:.1f}"]]
""".encode()
        await self.commit(await self.stage(custom, device="液晶"))
        data, output = await self.devices.sample()
        self.assertEqual(output["lcd"], [["t",10,10,2,3,"16.5"]])
        self.sample = Reading()
        data, output = await self.devices.sample()
        self.assertIsNone(data["掲示板"]["前方距離計"]["距離"])
        self.assertEqual(output["lcd"][0][-1], "--")
        self.assertEqual(data["掲示板"]["床面センサー"]["ライン"], [None]*5)
        events = [json.loads(row) for row in self.session.history.store.events]
        self.assertIn(("前方距離計", "欠測"), [(v["機器名"], v["イベント"]) for v in events])
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_paused_devices_do_not_republish_previous_measurements_or_drive_the_screen(self):
        from unittest.mock import Mock
        from piecar_monitor import STANDBY
        self.session.end()
        await self.devices.close()
        await self.connect(lcd=Mock())
        await self.ok("listDevices", includeLifecycle=True)
        before, _ = await self.devices.sample()
        self.assertEqual(before["掲示板"][FRONT]["距離"], 17.15)
        await self.ok("stop", device="車体")
        self.assertIsNone(self.devices.board.read())
        with patch.object(self.session.control, "read", side_effect=AssertionError("GPIO read")):
            data, policy = await self.devices.sample()
            self.assertIs(policy["lcd"], STANDBY)
            self.assertIsNone(data["掲示板"][FRONT]["距離"])
            self.assertEqual(data["掲示板"][LINE]["ライン"], [None]*5)
        self.sample = Reading(20.58, "00000", 5, 1200)
        await self.ok("start", device="車体", sync=await self.sync())
        self.assertIsNone(self.devices.board.read())
        data, policy = await self.devices.sample()
        self.assertNotEqual(policy["lcd"], STANDBY)
        self.assertAlmostEqual(data["掲示板"][FRONT]["距離"], 20.58)
        self.assertEqual(data["掲示板"][LINE]["ライン"], [0]*5)

    async def test_chunk_order_and_stop_cancel_timeout_disconnect(self):
        source = CALIBRATED
        info = self.sign_module(source)
        job = await self.begin(info)
        await self.reject("BUSY", "beginModuleUpdate", device=LINE, info=self.sign_module(SOURCE, LINE), sync=await self.sync())
        await self.reject("PRECONDITION", "commitModuleUpdate", **job, sync=await self.sync())
        await self.reject("UNKNOWN_UPDATE", "cancelModuleUpdate", device=LINE, update=job["update"])
        for offset, data in [(1, "AA=="), (False, "AA=="), (0, "@"), (0, "AA==")]:
            await self.reject("INVALID_REQUEST", "writeModuleChunk", **job, offset=offset, data=data)
        await self.reject("MODULE_INVALID", "writeModuleChunk", **job, offset=0,
                          data=base64.b64encode(b"!" * len(source)).decode())
        job = await self.begin(info)
        self.assertEqual((await self.ok("cancelModuleUpdate", **job))["state"], "cancelled")
        await self.reject("UNKNOWN_UPDATE", "cancelModuleUpdate", **job)
        job = await self.stage(source)
        self.robot.preempt(dict(id=123, method="executeCommand", device="車体", command="全体停止", params={}))
        await self.reject("UNKNOWN_UPDATE", "commitModuleUpdate", **job, sync=await self.sync())
        await self.begin(info)
        for _ in range(int(TIMEOUT * 2)):
            self.now += .5
            await self.sync()
        self.assertEqual((await self.ok("getModuleStatus", device=FRONT))["state"], "cancelled")
        await self.stage(source)
        self.session.end()
        await self.devices.close()
        self.assertFalse(self.devices.targets[FRONT].path.exists())
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_invalid_trial_keeps_live_worker_and_rejects_wrong_target(self):
        await self.commit(await self.stage(CALIBRATED))
        target = self.devices.targets[FRONT]
        worker = target.worker
        for bad in (b"not valid !!!", SOURCE.replace(b"0.01715", b"0.5").replace(b"min(", b"max("),
                    b"while True: pass", b"print('bad')"):
            await self.stage(bad, 2, expected="failed")
            self.assertIs(worker, target.worker)
            self.assertEqual((await self.car())["距離"], 16.5)
        # 機器名、版、署名を変えても、開発用プログラムは起動しない。
        info = self.sign_module(SOURCE, version=2)
        for swap in (dict(signature=base64.b64encode(bytes(64)).decode()), dict(version=3),
                     dict(signature=self.sign_module(SOURCE, LINE, 2)["signature"])):
            await self.stage(SOURCE, info=dict(info, **swap), expected="failed")
        self.assertIs(worker, target.worker)
        with patch("direct_modules.os.replace", side_effect=OSError("disk error")):
            job = await self.stage(SOURCE, 2)
            await self.reject("MODULE_INVALID", "commitModuleUpdate", **job, sync=await self.sync())
        self.assertIs(worker, target.worker)
        self.assertEqual(target.highest, 1)

    async def test_sensor_action_interlock_and_angle_observation_in_confirmed_module(self):
        await self.commit(await self.stage(CALIBRATED))
        self.sample = Reading(51.45, "00110", 27, 3000, (None, 1000, None, 3000, None))
        for _ in range(4):
            self.assertAlmostEqual((await self.car())["距離"], 33.)
        cmd = dict(device=FRONT, command="角度を指定")
        async def point(angle):
            return await self.ok("executeCommand", **cmd, params={"角度": angle}, sync=await self.sync())
        for invalid in (-46, 46, True, 1.5):
            await self.reject("INVALID_PARAMS", "executeCommand", **cmd,
                              params={"角度": invalid}, sync=await self.sync())
        job = await point(-17)
        self.assertEqual(job["state"], "running")
        current = await self.car()
        self.assertTrue(current["角度変更中"])
        self.assertIsNone(current["距離"])
        self.now += .46
        result = await self.ok("getActionStatus", device=FRONT, action=job["action"])
        self.assertEqual(result["value"], {"角度": -17})
        self.assertEqual((await self.car())["角度"], -17)
        await self.reject("PRECONDITION", "executeCommand", device="走行部", command="走行",
                          params=dict(左輪推力=.5, 右輪推力=.4, 走行秒数=.2), sync=await self.sync())
        await point(30)
        await self.ok("executeCommand", device=FRONT, command="停止", params={})
        self.assertIsNone((await self.car())["角度"])
        await self.reject("PRECONDITION", "executeCommand", **cmd, params={"角度": 15}, sync=await self.sync())
        await point(0)
        self.now += .46
        self.assertEqual((await self.car())["角度"], 0)
        self.assertEqual(self.motor.motion, (0, 0))
        self.sample = Reading(1.715, "00110", 12, 100, (4000, 100, None))
        data = await self.car()
        self.assertTrue(data["近接"])
        self.assertGreater(data["距離"], 2)
        await self.reject("PRECONDITION", "executeCommand", device="走行部", command="走行",
                          params=dict(左輪推力=.5, 右輪推力=.4, 走行秒数=.2), sync=await self.sync())

    async def test_bad_live_result_stops_and_restores_only_last_verified_version(self):
        await self.commit(await self.stage(CALIBRATED))
        bad_later = SOURCE.replace(b"\n    return {", '\n    if 観測["経過時間"] == 42: raise RuntimeError()\n    return {'.encode())
        await self.commit(await self.stage(bad_later, 2))
        self.sample = Reading(17.15, "00110", 42, 1000)
        self.assertEqual((await self.car())["距離"], 16.5)
        rollback = await self.ok("getModuleStatus", device=FRONT)
        self.assertEqual((rollback["state"], rollback["version"], rollback["highestVersion"]), ("rollback", 1, 2))
        self.assertEqual(self.motor.motion, (0, 0))
        # 保存版の改変は再起動時にも見落とさない。
        path = self.devices.targets[FRONT].path
        saved = json.loads(path.read_text(encoding="utf-8"))
        saved["active"]["data"] = "AA=="
        path.write_text(json.dumps(saved), encoding="utf-8")
        self.session.end()
        await self.devices.close()
        await self.connect()
        self.assertAlmostEqual((await self.car())["距離"], 17.15)

    async def test_bluetooth_uses_wifi_committed_module_only(self):
        from direct_dual import SharedSession
        from test_dual import receiver, connect
        await self.commit(await self.stage(CALIBRATED))
        await self.stage(SOURCE, version=2)  # 転送と試験だけ。未確定のまま Wi-Fi を切断。
        self.session.end()
        await self.devices.close()
        s = SharedSession(self.session.control, clock=self.session.clock)
        rx = receiver(s, self.cert)
        self.addAsyncCleanup(rx.close)
        await connect(rx)
        rx.input(b"H#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"S16.50,00110,+00#")
        self.assertEqual(rx.modules.targets[FRONT].sha, digest(CALIBRATED))
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_live_drive_limit_preserves_the_two_thrust_values(self):
        drive = "走行部"
        source = (DIRECT.parent / "piecar/raspi/機器/走行部.py").read_bytes()
        tuned = source.replace('"出力上限": 100'.encode(), '"出力上限": 20'.encode())
        self.assertNotEqual(tuned, source)
        await self.commit(await self.stage(tuned, device=drive))
        self.assertEqual(self.motor.motion, (0, 0))
        changed = tuned.replace('**引数,'.encode(), '**引数, "左輪推力": -1,'.encode())
        await self.stage(changed, version=2, device=drive, expected="failed")
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ok("executeCommand", device=drive, command="走行", sync=await self.sync(),
                      params=dict(左輪推力=.5, 右輪推力=.45, 走行秒数=.4))
        state = await self.car()
        self.assertEqual((state["方向"], state["左輪出力率"], state["右輪出力率"]), ("右折", 10, 9))
        self.session.policy = dict(block="", pwm=19, note="")
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_reject_while_driving_trial_or_locked(self):
        await self.ok("listDevices", includeModules=True)
        info = self.sign_module(SOURCE)
        self.session.trial = True
        await self.reject("PRECONDITION", "beginModuleUpdate", device=FRONT, info=info, sync=await self.sync())
        self.session.trial = False
        await self.ok("executeCommand", device="走行部", command="走行", params={"左輪推力": 20/100, "右輪推力": 20/100, "走行秒数": 1.95},
                      sync=await self.sync())
        await self.reject("BUSY", "beginModuleUpdate", device=FRONT, info=info, sync=await self.sync())
        await self.ok("executeCommand", device="車体", command="強制停止", params={})
        await self.reject("STOP_LOCKED", "beginModuleUpdate", device=FRONT, info=info, sync=await self.sync())
        self.assertEqual(self.motor.motion, (0, 0))
