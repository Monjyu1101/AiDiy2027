"""一時署名鍵で機器の転送、隔離、切替、復旧、停止の優先を試す。"""
import asyncio
import base64
import json
from types import SimpleNamespace
import subprocess
import unittest
from unittest.mock import patch

from test_program import Fixture, SIGNER, DIRECT
from direct_methods import COMMANDS, create_robot
from direct_modules import Devices
from direct_program import Worker, digest
from piecar_control import Control, Reading, MockMotor
from robo_modules import CHUNK, TIMEOUT, removal_message, signed_message
from serve import Session

FRONT = "前方距離計"
LINE = "床面センサー"
SOURCE = (DIRECT.parent / "piecar/raspi/機器/前方距離計.py").read_bytes().replace(b"\r\n", b"\n")
# 実車に送信しない試験用の校正。至近距離と欠測時の処理は維持する。
CALIBRATED = SOURCE.replace(b"0.01715", b"0.01650")


class ModuleConnection:
    pilot_slot = False

    async def asyncSetUp(self):
        self.now = 10.
        self.sample = Reading(17.15, "00110", 17, 1000)
        self.motor = MockMotor()
        self.worker = Worker()
        self.addAsyncCleanup(self.worker.close)
        await self.worker.start(self.store.factory)
        self.app = SimpleNamespace(worker=self.worker, programs=self.store, sha=digest(self.store.factory))
        await self.connect()

    async def connect(self, lcd=None, *, audio=None, wanted=None):
        clock = lambda: self.now
        self.session = Session(Control(self.motor, lambda: self.sample, clock), require_video=self.pilot_slot, clock=clock, lcd=lcd)
        ident = self.session.open("test")
        if audio:
            from piecar_stream import VehicleAudio
            self.session.audio = VehicleAudio(self.session, audio)
        if self.pilot_slot:
            from piecar_camera import VideoFaces
            from piecar_devices import state_board
            self.session.video_attached = True
            self.session.faces = VideoFaces(state_board(clock, remote=True))
        self.devices = Devices(self.app, self.session, pilot=self.pilot_slot)
        self.addAsyncCleanup(self.devices.close)
        await self.devices.start(wanted)
        self.robot = self.session.robot = create_robot(self.session, ident, self.devices, modules=self.devices,
                                                       allow_updates=True)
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
        info = dict(format=self.devices.targets[device].format, baseSha=self.devices.targets[device].sha,
                    version=version, size=len(source), sha=digest(source))
        return self.sign(info, signed_message(self.store.device, device, info))

    def sign_removal(self, device=FRONT):
        target = self.devices.targets[device]
        info = dict(format=target.format, version=target.version, sha=target.sha, highestVersion=target.highest)
        return self.sign(info, removal_message(self.store.device, device, info))

    def sign(self, info, message):
        path = self.pc / "message"
        path.write_bytes(message)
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

    async def remove(self, device=FRONT, info=None, expected="ready"):
        reply = await self.ok("beginModuleRemoval", device=device, info=info or self.sign_removal(device),
                              sync=await self.sync())
        self.assertEqual((reply["state"], reply["received"]), ("testing", 0))
        await asyncio.wait_for(asyncio.gather(*self.devices.tasks), 5)
        self.assertEqual((await self.ok("getModuleStatus", device=device))["state"], expected)
        return dict(device=device, update=reply["update"])

    async def commit(self, job):
        return await self.ok("commitModuleUpdate", **job, sync=await self.sync())

    async def car(self):
        return await self.ok("executeCommand", device="車体", command="状態を取得", params={})


class LiveModules(ModuleConnection, Fixture, unittest.IsolatedAsyncioTestCase):
    async def test_module_startup_wait_is_separate_from_command_timeout(self):
        # 検証前の起動に時間がかかっても、命令の初回だけ期限を延ばしてはいけない。
        await self.commit(await self.stage(b"import time\ntime.sleep(.4)\n" + CALIBRATED))
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        slow = SOURCE + """
元の処理 = 前方距離計
def 前方距離計(*args):
    import time
    time.sleep(.5)
    return 元の処理(*args)
""".encode()
        await self.stage(slow, version=2, expected="failed")
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_mic_patch_reconnect_remove_and_reconnect(self):
        """署名付きの一時パッチ。再接続後に同じ版を外し、次の接続でも標準値に戻る。"""
        name = "マイク"
        source = (DIRECT / "raspi/機器/マイク.py").read_bytes().replace(b"\r\n", b"\n")
        patch_source = source.replace(b"2000", b"800")

        async def reconnect():
            self.session.end()
            await self.devices.close()
            await self.connect(audio={name: "plughw:2,0"})
            await self.ok("listDevices", includeModules=True)

        async def check(version, duration):
            current = await self.ok("getModuleStatus", device=name)
            self.assertEqual(current["version"], version)
            self.assertEqual(current["sha"], digest(patch_source) if version else self.app.sha)
            spec = await self.ok("executeCommand", device=name, command="音声仕様を取得", params={})
            self.assertEqual(spec["送信継続時間"], duration)
            self.assertEqual(spec, self.session.audio.mic_spec)
            self.assertEqual(self.motor.motion, (0, 0))

        await reconnect()
        await check(0, 2000)
        await self.commit(await self.stage(patch_source, device=name))
        await check(1, 800)
        await reconnect()
        await check(1, 800)
        result = await self.commit(await self.remove(device=name))
        self.assertEqual((result["state"], result["highestVersion"]), ("removed", 1))
        await check(0, 2000)
        await reconnect()
        await check(0, 2000)

    async def test_patch_superseded_only_after_pc_sync_confirmed(self):
        """PC A が元のソースで再接続した場合。試用を中断しても確定済みの部品を失わない。"""
        await self.commit(await self.stage(CALIBRATED))
        # 他の機器には個別版がない。照合対象は前方距離計だけ。
        wanted = dict.fromkeys(COMMANDS, "f" * 64)

        async def reconnect(source):
            self.session.end()
            await self.devices.close()
            wanted[FRONT] = digest(source)
            await self.connect(wanted=wanted)
            await self.ok("listDevices", includeModules=True)
            return (await self.ok("getModuleStatus", device=FRONT))["version"]

        self.assertEqual(await reconnect(CALIBRATED), 1)
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        self.assertEqual(await reconnect(SOURCE), 0)
        self.assertAlmostEqual((await self.car())["距離"], 17.15)
        # 映像確認前に切断。次に同じパッチの一覧を照合すると登録が残っている。
        self.assertEqual(await reconnect(CALIBRATED), 1)
        self.assertEqual(await reconnect(SOURCE), 0)
        await self.devices.confirm()
        self.assertEqual(await reconnect(CALIBRATED), 0)
        self.assertEqual(self.devices.targets[FRONT].highest, 1)
        self.assertAlmostEqual((await self.car())["距離"], 17.15)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_audio_uses_standard_signed_update_validation_and_rollback(self):
        await self.connect(audio={"マイク": "plughw:2,0", "スピーカー": "plughw:3,0"})
        audio = self.session.audio
        source = DIRECT / "raspi/機器"
        mic = (source / "マイク.py").read_bytes().replace(b"\r\n", b"\n")
        self.assertEqual(audio.mic_spec["送信継続時間"], 2000)
        await self.commit(await self.stage(mic.replace(b"2000", b"800"), device="マイク"))
        self.assertEqual(audio.mic_spec["送信継続時間"], 800)
        self.assertEqual(await self.ok("executeCommand", device="マイク", command="音声仕様を取得", params={}),
                         audio.mic_spec)
        await self.commit(await self.stage(mic.replace(b"2000", b"400"), device="マイク", version=2))
        self.assertEqual(audio.mic_spec["送信継続時間"], 400)
        await self.devices.targets["マイク"].worker.close()
        restored = await self.ok("executeCommand", device="マイク", command="音声仕様を取得", params={})
        self.assertEqual(restored["送信継続時間"], 800)
        self.assertEqual(restored, audio.mic_spec)
        await self.commit(await self.remove(device="マイク"))
        self.assertEqual(audio.mic_spec["送信継続時間"], 2000)
        speaker = (source / "スピーカー.py").read_bytes().replace(b"\r\n", b"\n")
        invalid = speaker.replace('引数["音声番号"]'.encode(), '引数["音声番号"] + 1'.encode())
        await self.stage(invalid, device="スピーカー", expected="failed")
        self.assertFalse(audio.playing)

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
        move = dict(device="操縦部", command="操縦", params={"左輪推力": 20/100, "右輪推力": 20/100, "操縦秒数": 1.95}, sync=await self.sync())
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

    async def test_wheel_output_switch_only_changes_physical_motion_and_latches_during_renew(self):
        self.sample = Reading(60., "00000")
        async def start():
            return await self.ok("executeCommand", device="操縦部", command="操縦", sync=await self.sync(),
                                 params=dict(左輪推力=.4, 右輪推力=.4, 操縦秒数=1.95))
        async def wheels(enabled):
            data = await self.ok("executeCommand", device="車体", command="タイヤを設定",
                                 params=dict(有効=enabled), sync=await self.sync())
            self.assertEqual(data, {"有効": enabled})
        await self.reject("INVALID_PARAMS", "executeCommand", device="車体", command="タイヤを設定",
                          params={"有効": 1}, sync=await self.sync())
        action = await start()
        self.assertEqual(self.motor.motion, (1, 1))
        await wheels(False)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.control.wheel_outputs, (40, 40))
        await wheels(True)
        self.sample = Reading(18., "00000")
        self.now += .15
        self.session.tick()
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        await self.ok("renewAction", device="操縦部", action=action["action"], sync=await self.sync())
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ok("executeCommand", device="操縦部", command="停止", params={})
        self.now += .3
        await start()
        self.assertEqual(self.motor.motion, (1, 1))
        await wheels(False)
        await self.ok("listDevices", includeInit=True)
        await self.ok("init", device="操縦部", sync=await self.sync())
        self.now += .3
        await start()
        self.assertFalse(self.session.control.wheels_enabled)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_lcd_execute_command_changes_the_active_application_and_releases_on_stop(self):
        from unittest.mock import Mock
        from piecar_lcd import render
        self.session.end()
        await self.devices.close()
        await self.connect(lcd=Mock())
        async def expression(pair):
            return await self.ok("executeCommand", device="液晶", command="表情を設定",
                                 params={"表情": pair}, sync=await self.sync())
        async def screen():
            data, policy = await self.devices.sample()
            self.assertEqual(data["掲示板"]["車体"], {"通信": "Wi-Fi"})
            render(policy["lcd"])
            return policy["lcd"]
        await self.reject("INVALID_PARAMS", "executeCommand", device="液晶", command="表情を設定",
                          params={"表情": "前進"}, sync=await self.sync())
        for pair in ("^^", "vv", "➡ー", "xx", "><"):
            self.assertEqual(await expression(pair), {"表情": pair})
            self.assertIn(["e", 0, 46, 240, 132, pair], await screen())
        await self.ok("executeCommand", device="車体", command="タイヤを設定", params={"有効": False}, sync=await self.sync())
        self.assertIn("OFF", [op[-1] for op in await screen()])
        await expression("通常")
        self.assertIn("v", [op[0] for op in await screen()])
        await expression("⭕⭕")
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        self.assertIsNone(self.session.eyes)
        self.assertFalse(self.session.control.wheels_enabled)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_builtin_and_swapped_lcd_follow_the_authenticated_owner(self):
        from unittest.mock import Mock
        from piecar_lcd import render
        from piecar_monitor import monitor
        self.session.end()
        await self.devices.close()
        await self.connect(lcd=Mock())
        self.session.mode = "drive-v4"  # 模擬モーターのまま実車用の描画を検証
        source = DIRECT / "raspi"
        for swapped in (False, True):
            if swapped:
                lcd = (source / "piecar_monitor.py").read_bytes() + b"\n" + (source / "機器/液晶.py").read_bytes()
                await self.commit(await self.stage(lcd.replace(b"\r\n", b"\n"), device="液晶"))
            for link in ("Wi-Fi", "BT"):
                self.session.owner = link
                data, policy = await self.devices.sample()
                self.assertEqual(data["掲示板"]["車体"], {"通信": link})
                expected = monitor("S17.15,00110#", "stop", 0, "drive-v4", link)
                self.assertEqual(render(policy["lcd"]), render(expected))
                self.assertEqual((await self.car())["モード"], "実車")

    async def test_vehicle_lcd_and_live_display_share_the_calibrated_board(self):
        from unittest.mock import Mock
        from piecar_monitor import monitor
        self.session.end()
        await self.devices.close()
        await self.connect(lcd=Mock())
        before, output = await self.devices.sample()
        self.assertEqual(output["lcd"], monitor("S17.15,00110#", "stop", 0, "mock"))
        self.assertIsNone(before["掲示板"]["操縦部"]["車速"])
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
        with patch.object(self.session.control, "read", side_effect=AssertionError("GPIO read")), \
             patch.object(self.devices, "one", side_effect=AssertionError("module running")):
            data, policy = await self.devices.sample()
            await self.reject("PRECONDITION", "executeCommand", device="液晶", command="表示仕様を取得", params={})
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

    async def test_commit_enables_only_the_received_module_while_cancel_and_failure_keep_it_paused(self):
        await self.ok("listDevices", includeLifecycle=True, includeModules=True)
        await self.ok("stop", device=FRONT)
        await self.ok("stop", device=LINE)
        job = await self.stage(CALIBRATED)
        self.assertEqual(self.session.suspended, {FRONT, LINE})
        self.assertIsNone((await self.car())["距離"])
        await self.ok("cancelModuleUpdate", **job)
        self.assertEqual(self.session.suspended, {FRONT, LINE})
        job = await self.stage(CALIBRATED)
        with patch("direct_modules.os.replace", side_effect=OSError("save")):
            await self.reject("MODULE_INVALID", "commitModuleUpdate", **job, sync=await self.sync())
        self.assertEqual(self.session.suspended, {FRONT, LINE})
        self.assertEqual(self.devices.targets[FRONT].version, 0)
        job = await self.stage(CALIBRATED)
        self.assertEqual((await self.commit(job))["state"], "updated")
        self.assertEqual(self.session.suspended, {LINE})
        data = await self.car()
        self.assertAlmostEqual(data["距離"], 16.5)
        self.assertEqual(data["ライン"], [None] * 5)
        self.assertEqual(self.motor.motion, (0, 0))
        logs = self.session.history._snapshot(False)
        starts = [row["機器名"] for row in logs if row["イベント"] == "稼働開始"]
        self.assertEqual(starts, [FRONT])

    async def test_stop_bypasses_live_module_and_start_uses_same_verified_version(self):
        await self.ok("listDevices", includeModules=True, includeLifecycle=True)
        await self.commit(await self.stage(CALIBRATED))
        target = self.devices.targets[FRONT]
        worker = target.worker
        before = await self.ok("getModuleStatus", device=FRONT)
        await self.reject("INVALID_REQUEST", "beginModuleUpdate", device=FRONT,
                          info=self.sign_module(b"", version=2), sync=await self.sync())
        self.assertEqual(before, await self.ok("getModuleStatus", device=FRONT))
        await self.ok("stop", device=FRONT)
        with patch.object(worker, "translate", side_effect=AssertionError("休止中の呼び出し")) as call:
            frame, _ = await self.devices.sample()
            self.assertIsNone(frame["掲示板"][FRONT]["距離"])
            self.assertEqual(frame["掲示板"][LINE]["ライン"], [0, 0, 1, 1, 0])
            self.assertIsNone((await self.car())["距離"])
            result = await self.ok("executeCommand", device=FRONT, command="距離を取得", params={})
            self.assertIsNone(result["距離"])
            await self.reject("PRECONDITION", "executeCommand", device=FRONT, command="角度を指定",
                              params={"角度": 15}, sync=await self.sync())
            call.assert_not_called()
        await self.ok("start", device=FRONT, sync=await self.sync())
        self.assertIs(worker, target.worker)
        self.assertEqual(before, await self.ok("getModuleStatus", device=FRONT))
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        logs = [x["イベント"] for x in self.session.history._snapshot(False) if x["機器名"] == FRONT]
        self.assertIn("休止", logs)
        self.assertIn("稼働開始", logs)
        self.assertNotIn("欠測", logs)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_remove_clears_catalog_and_recovery_without_restarting_a_stopped_part(self):
        await self.ok("listDevices", includeModules=True, includeLifecycle=True)
        await self.commit(await self.stage(SOURCE))
        await self.commit(await self.stage(CALIBRATED, 2))
        await self.ok("stop", device=FRONT)
        target = self.devices.targets[FRONT]
        info = self.sign_removal()
        job = await self.remove(info=info)
        self.assertEqual(target.version, 2)
        self.assertIsNotNone(target.previous)
        result = await self.commit(job)
        self.assertEqual((result["state"], result["version"], result["highestVersion"], result["sha"]),
                         ("removed", 0, 2, self.app.sha))
        self.assertEqual(json.loads(target.path.read_text(encoding="utf-8")),
                         {"highest": 2, "active": None, "previous": None})
        self.assertIsNone(target.worker)
        self.assertIsNone((await self.car())["距離"])
        self.assertIn("部品除去", [r["イベント"] for r in self.session.history._snapshot(False)])
        await self.ok("start", device=FRONT, sync=await self.sync())
        self.assertAlmostEqual((await self.car())["距離"], 17.15)
        await self.reject("MODULE_CONFLICT", "beginModuleRemoval", device=FRONT, info=info, sync=await self.sync())
        self.session.end()
        await self.devices.close()
        await self.connect()
        self.assertAlmostEqual((await self.car())["距離"], 17.15)
        await self.ok("listDevices", includeModules=True)
        await self.reject("MODULE_CONFLICT", "beginModuleUpdate", device=FRONT,
                          info=self.sign_module(CALIBRATED, version=2), sync=await self.sync())
        await self.commit(await self.stage(CALIBRATED, 3))
        self.assertIsNone(self.devices.targets[FRONT].previous)
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_removal_requires_exact_release_signature_fresh_sync_and_confirmation(self):
        await self.commit(await self.stage(CALIBRATED))
        target = self.devices.targets[FRONT]
        old, stored = target.worker, target.path.read_bytes()
        info = self.sign_removal()
        for wrong in (dict(version=0), dict(sha=""), dict(highestVersion=True), dict(path="any")):
            await self.reject("INVALID_REQUEST", "beginModuleRemoval", device=FRONT,
                              info={**info, **wrong}, sync=await self.sync())
        for wrong in (dict(sha="0" * 64), dict(highestVersion=2)):
            await self.reject("MODULE_CONFLICT", "beginModuleRemoval", device=FRONT,
                              info={**info, **wrong}, sync=await self.sync())
        await self.remove(info=dict(info, signature=target.active["info"]["signature"]), expected="failed")
        job = await self.remove()
        await self.reject("INVALID_REQUEST", "writeModuleChunk", **job, offset=0, data="YQ==")
        await self.reject("BUSY", "beginModuleRemoval", device=FRONT, info=info, sync=await self.sync())
        await self.reject("STALE_SYNC", "commitModuleUpdate", **job, sync=1)
        await self.ok("cancelModuleUpdate", **job)
        job = await self.remove()
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        await self.reject("UNKNOWN_UPDATE", "commitModuleUpdate", **job, sync=await self.sync())
        job = await self.remove()
        with patch("direct_modules.os.replace", side_effect=OSError("save")):
            await self.reject("MODULE_INVALID", "commitModuleUpdate", **job, sync=await self.sync())
        self.assertIs(target.worker, old)
        self.assertEqual(target.path.read_bytes(), stored)
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        await self.remove()
        self.session.end()
        await self.devices.close()
        await self.connect()
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_remove_live_module_preserves_other_entries_and_bt_uses_builtin(self):
        from direct_dual import SharedSession
        from test_dual import receiver, connect
        await self.commit(await self.stage((DIRECT.parent / "piecar/raspi/機器/床面センサー.py").read_bytes(), device=LINE))
        await self.commit(await self.stage(CALIBRATED))
        line = self.devices.targets[LINE].worker
        job = await self.remove()
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        await self.commit(job)
        self.assertIsNone(self.devices.board.read())
        self.assertAlmostEqual((await self.car())["距離"], 17.15)
        self.assertIs(self.devices.targets[LINE].worker, line)
        self.session.end()
        await self.devices.close()
        rx = receiver(SharedSession(self.session.control, clock=self.session.clock), self.cert)
        self.addAsyncCleanup(rx.close)
        await connect(rx)
        rx.input(b"PING#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"S,17.15,00110,+00#")
        self.assertEqual(rx.modules.targets[FRONT].version, 0)
        self.assertEqual(rx.modules.targets[LINE].version, 1)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_read_only_session_can_use_but_not_remove_catalogued_module(self):
        await self.commit(await self.stage(CALIBRATED))
        self.robot = self.session.robot = create_robot(self.session, self.session.id, self.devices, modules=self.devices)
        response = await self.ok("listDevices", includeModules=True, includeLifecycle=True)
        self.assertNotIn("module", response["devices"][FRONT])
        self.assertAlmostEqual((await self.car())["距離"], 16.5)
        await self.reject("UNKNOWN_METHOD", "beginModuleRemoval", device=FRONT,
                          sync=await self.sync(), info=self.sign_removal())
        self.assertEqual(self.devices.targets[FRONT].version, 1)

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
        for invalid in (-31, 31, True, 1.5):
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
        await self.reject("PRECONDITION", "executeCommand", device="操縦部", command="操縦",
                          params=dict(左輪推力=.5, 右輪推力=.4, 操縦秒数=.2), sync=await self.sync())
        await point(30)
        await self.ok("executeCommand", device=FRONT, command="停止", params={})
        self.assertIsNone((await self.car())["角度"])
        await self.reject("PRECONDITION", "executeCommand", **cmd, params={"角度": 15}, sync=await self.sync())
        await point(0)
        self.now += .46
        self.assertEqual((await self.car())["角度"], 0)
        self.assertEqual(self.motor.motion, (0, 0))
        # 校正後の表示が 2 cm を超えても、生の反射による微速上限と左右比を維持する。
        self.sample = Reading(1.715, "00000", 12, 100, (4000, 100, None))
        data = await self.car()
        self.assertTrue(data["近接"])
        self.assertGreater(data["距離"], 2)
        await self.ok("executeCommand", device="操縦部", command="操縦",
                      params=dict(左輪推力=.5, 右輪推力=.4, 操縦秒数=.2), sync=await self.sync())
        self.assertEqual(self.session.control.wheel_outputs, (15, 12))
        await self.ok("executeCommand", device="操縦部", command="停止", params={})
        self.assertEqual(self.motor.motion, (0, 0))
        self.now += .2
        self.sample = Reading(1.715, "00-00", 12, 100, (4000, 100, None))
        await self.ok("executeCommand", device="操縦部", command="操縦",
                      params=dict(左輪推力=.5, 右輪推力=.4, 操縦秒数=.2), sync=await self.sync())
        self.assertEqual(self.session.control.wheel_outputs, (15, 12))
        await self.ok("executeCommand", device="操縦部", command="停止", params={})
        self.assertEqual(self.motor.motion, (0, 0))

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
        rx.input(b"PING#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"S,16.50,00110,+00#")
        self.assertEqual(rx.modules.targets[FRONT].sha, digest(CALIBRATED))
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_live_drive_limit_preserves_the_two_thrust_values(self):
        self.sample = Reading(42, "00000")  # 微速上限を掛けず機器側の上限を検証。
        drive = "操縦部"
        source = (DIRECT.parent / "piecar/raspi/機器/操縦部.py").read_bytes()
        tuned = source.replace('"出力上限": 100'.encode(), '"出力上限": 20'.encode())
        self.assertNotEqual(tuned, source)
        await self.commit(await self.stage(tuned, device=drive))
        self.assertEqual(self.motor.motion, (0, 0))
        changed = tuned.replace('**引数,'.encode(), '**引数, "左輪推力": -1,'.encode())
        await self.stage(changed, version=2, device=drive, expected="failed")
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ok("executeCommand", device=drive, command="操縦", sync=await self.sync(),
                      params=dict(左輪推力=.5, 右輪推力=.45, 操縦秒数=.4))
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
        await self.ok("executeCommand", device="操縦部", command="操縦", params={"左輪推力": 20/100, "右輪推力": 20/100, "操縦秒数": 1.95},
                      sync=await self.sync())
        await self.reject("BUSY", "beginModuleUpdate", device=FRONT, info=info, sync=await self.sync())
        await self.ok("executeCommand", device="車体", command="強制停止", params={})
        await self.reject("STOP_LOCKED", "beginModuleUpdate", device=FRONT, info=info, sync=await self.sync())
        self.assertEqual(self.motor.motion, (0, 0))
