"""一時登録 PC と実物の共通プロトコルを使い、車輪は模擬する。"""
import asyncio
from hashlib import sha256
import hmac
import json
import shutil
import subprocess
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from test_program import Fixture, ROOT, SOURCE, TOKEN
from direct_bluetooth import BluetoothRx
from direct_dual import RadioBridge, SharedSession
from piecar_control import Control, MockMotor, Reading
from piecar_gatt import LogPages, require_image_peer
from dbus_next.errors import DBusError


def receiver(s, cert, token=TOKEN, *, live=None):
    frames, logs = [], []
    tx = SimpleNamespace(active=True, send=frames.append, log=lambda *_: None)
    rx = BluetoothRx(s.control, tx, live=live, session=s, cert=cert, keys=[sha256(token.encode()).digest()], log=logs.append)
    rx.update_peer("/peer")
    rx.frames, rx.logs = frames, logs
    return rx


def proof(rx, token=TOKEN):
    rx.input(b"?1798176600000+540#", {})
    challenge = rx.frames[-1]
    assert challenge[:1] == b"\xf2" and len(challenge) == 17
    return b"\xf3" + hmac.digest(sha256(token.encode()).digest(), b"AiDiy PieCar BT/1\0" + challenge[1:], "sha256")[:16]


async def negotiate(rx):
    rx.input(proof(rx), {})
    async with asyncio.timeout(6):
        while rx.negotiating is None and not rx.sweep.done():
            await asyncio.sleep(.01)
    assert rx.frames[-1] == b"PC1#", rx.logs
    assert b"CR#" in rx.frames


async def connect(rx):
    await negotiate(rx)
    rx.input(b"V3#", {})
    await asyncio.wait_for(rx.sweep, 6)
    assert rx.prepared, rx.logs
    assert rx.frames[-1] == b"V3#"


class Both(Fixture, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.now = 10.
        clock = lambda: self.now
        self.motor = MockMotor()
        self.sample = Reading(17.15, "00000", 12, 1000)
        self.s = SharedSession(Control(self.motor, lambda: self.sample, clock), clock=clock)
        self.rx = receiver(self.s, self.cert)
        self.addAsyncCleanup(self.rx.close)

    async def test_only_the_authenticated_camera_updates_the_local_lcd(self):
        lcd = self.s.lcd = Mock()
        stream = SimpleNamespace(active=False, stop=Mock())
        rx = receiver(self.s, self.cert, live=stream)
        self.addAsyncCleanup(rx.close)
        jpeg = b"\xff\xd8bt\xff\xd9"
        stream.preview(jpeg)
        lcd.camera.assert_not_called()
        await connect(rx)
        self.assertFalse(any(r["イベント"] == "欠測" for r in self.s.history._snapshot(False)))
        await rx.modules.collect()
        self.assertEqual({r["機器名"] for r in self.s.history._snapshot(False) if r["イベント"] == "測定開始"},
                         {"床面センサー", "前方距離計"})
        self.sample = Reading()
        await rx.modules.collect()
        self.assertEqual({r["機器名"] for r in self.s.history._snapshot(False) if r["イベント"] == "欠測"},
                         {"床面センサー", "前方距離計"})
        stream.preview(jpeg)
        lcd.camera.assert_called_with(jpeg)
        self.s.suspended.add("車載カメラ")
        lcd.camera.reset_mock()
        stream.preview(jpeg)
        lcd.camera.assert_not_called()
        await rx.close()
        self.s.release("BT")
        self.s.open("PC A")
        wifi = b"\xff\xd8wifi\xff\xd9"
        self.s.publish(wifi)
        lcd.camera.assert_called_with(wifi)
        lcd.camera.reset_mock()
        # 遅れて終了した BT 側で、次の Wi-Fi 映像を上書きしたり消したりしない。
        stream.preview(jpeg)
        stream.preview(None)
        lcd.camera.assert_not_called()
        self.s.invalidate_frames()
        lcd.camera.assert_called_once_with(None)
        self.s.suspended.add("液晶")
        self.s.publish(wifi)
        lcd.camera.assert_called_once_with(None)
        self.s.release("Wi-Fi")

    async def test_only_abandoned_group_stops_and_contact_is_independent_of_log_capacity(self):
        bridge = RadioBridge(self.s, None, TOKEN, None)
        entered = asyncio.Event()

        async def listen(iface, stop):
            entered.set()
            await stop.wait()

        bridge.listen = listen
        def service():
            with bridge.service("fixture") as server:
                self.srv = server
                self.ready.set()
                self.finish.wait(2)

        from threading import Event
        for stage in ("TLS connected", "control authenticated", None):
            self.ready, self.finish = Event(), Event()
            entered.clear()
            task = asyncio.create_task(asyncio.to_thread(service))
            try:
                await asyncio.wait_for(entered.wait(), 2)
                self.assertTrue(await asyncio.to_thread(self.ready.wait, 1))
                self.assertFalse(bridge.contacted.is_set())
                self.assertFalse(bridge.authenticated.is_set())
                self.srv.abandon()
                if stage:
                    for _ in range(130):
                        bridge.log("filler")
                    bridge.log(stage)
                await asyncio.sleep(.05)
                self.assertEqual(self.srv.poll(), None if stage else 0)
            finally:
                self.finish.set()
                await asyncio.wait_for(task, 2)

    async def test_wlan_and_bt_release_do_not_drop_the_running_program(self):
        s = self.s
        runtime = s.runtime = SimpleNamespace(restart=asyncio.Event(), trial=None, sha="abcdef01" * 8,
                                              programs=lambda: self.store)
        s.open("PC A", preparing=True)
        s.release("Wi-Fi")
        self.assertIs(s.runtime, runtime)
        s.bt_stop = asyncio.Event()
        await connect(self.rx)
        self.assertIs(self.rx.app.programs, self.store)
        loaded = next(r for r in s.history._snapshot(True) if r["イベント"] == "部品ロード完了")
        self.assertEqual((loaded["通信"], loaded["制御"], loaded["アプリ"]),
                         ("BT", runtime.sha[:8], self.rx.app.sha[:8]))
        await self.rx.close()
        s.release("BT")
        self.assertIs(s.runtime, runtime)
        runtime.trial = {"slot": "b"}
        with self.assertRaises(ValueError):
            s.open("BT", preparing=True, transport="BT")
        s.open("PC A", preparing=True)
        s.release("Wi-Fi")
        runtime.restart.set()
        with self.assertRaises(ValueError):
            s.open("PC B", preparing=True)

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_windows_proof_is_accepted_and_replay_not_accepted(self):
        rx = self.rx
        expected = proof(rx)
        proof_js = "const p=require(process.argv[1]+'/profile.cjs');process.stdout.write(p.bluetoothProof('a'.repeat(43),Buffer.from(process.argv[2],'hex')))"
        raw = subprocess.check_output(["node", "-e", proof_js, ROOT, rx.challenge.hex()])
        self.assertEqual(b"\xf3" + raw, expected)
        rx.input(expected, {})
        self.assertEqual(self.s.owner, "BT")
        await rx.close()
        self.s.release("BT")
        self.s.bt_stop = asyncio.Event()
        other = receiver(self.s, self.cert)
        proof(other)
        other.input(expected, {})
        self.assertIsNone(self.s.owner)
        self.assertEqual(other.frames[-1], b"XE#")

    async def test_pairing_alone_does_not_move_or_expose_images_or_block_wifi(self):
        rx, s = self.rx, self.s
        rx.input(b"GA90#", {})
        with self.assertRaises(DBusError):
            require_image_peer(rx, {"device": SimpleNamespace(value="/peer")})
        code = proof(rx)
        first = s.open("PC A")
        s.require_video = False
        self.assertTrue(s.drive(first, (.30, .60)))
        rx.input(code, {})
        rx.disconnect()
        s.release("BT")
        self.assertEqual((s.owner, s.id), ("Wi-Fi", first))
        self.assertEqual(s.control.wheel_outputs, (30, 60))
        s.end()
        self.assertEqual(self.motor.motion, (0, 0))
        s.release("Wi-Fi")
        self.assertTrue(s.available.is_set())
        self.assertNotEqual(s.open("PC B"), first)
        s.end()

    async def test_auth_failure_no_init(self):
        self.rx.input(proof(self.rx, "b"*43), {})
        self.assertFalse(self.rx.prepared)
        self.assertIsNone(self.rx.sweep)
        self.assertIsNone(self.s.owner)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_uses_confirmed_program_instead_of_trial_and_releases_on_disconnect(self):
        source = SOURCE.replace(b'"pwm": 100', b'"pwm": 50')
        self.store.confirm(self.store.stage(self.sign(source), source))
        trial = SOURCE.replace(b'"pwm": 100', b'"pwm": 70')
        self.store.stage(self.sign(trial, 2), trial)
        rx, s = self.rx, self.s
        s.wifi_stop = asyncio.Event()
        await connect(rx)
        self.assertTrue(s.wifi_stop.is_set())
        self.assertTrue(s.paused.is_set())
        self.assertEqual(rx.app.sha, sha256(source).hexdigest())
        with self.assertRaises(ValueError):
            s.open("PC A")
        self.assertTrue(rx.image_authorized)
        self.assertIn("車載カメラ", rx.modules.targets)
        self.assertEqual(rx.camera["幅"], 160)
        rx.input(b"GD90#", {})
        await rx.pending
        self.assertEqual(s.control.wheel_outputs, (45, 0), rx.frames)
        rx.input(b"R#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"OK#")
        rx.update_peer(None)
        self.assertIsNone(s.id)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(rx.image_authorized)
        with self.assertRaises(ValueError):
            s.open("PC B")
        await rx.close()
        s.release("BT")
        self.assertFalse(s.paused.is_set())
        s.open("PC B")
        self.assertTrue(s.require_video)
        self.assertFalse(s.drive(s.id, (.9, .9)))
        s.end()

    async def test_sensor_stops_stop_before_translation_and_timeout(self):
        rx, s = self.rx, self.s
        await connect(rx)
        rx.input(b"GA90#", {})
        rx.input(b"0#", {})
        await rx.pending
        self.assertEqual(self.motor.motion, (0, 0))
        for speed in [30, 60, 90, 100]:
            self.now += .2
            rx.input(f"GA{speed}#".encode(), {})
            await rx.pending
            self.assertEqual(s.control.wheel_outputs, (speed, speed), rx.frames)
            rx.input(b"0#", {})
        self.now += .2
        rx.input(b"GB60#", {})
        await rx.pending
        self.assertEqual(s.control.wheel_outputs, (-60, -60))
        self.sample = Reading(12., "11111")
        s.tick()
        rx.tick()
        self.assertEqual(s.control.wheel_outputs, (-20, -20))
        self.assertEqual(self.motor.motion, (-1, -1))
        self.sample = Reading(20., "00000")
        rx.input(b"R#", {})
        await rx.pending
        self.assertEqual(s.control.wheel_outputs, (-20, -20))
        self.now += 2
        s.tick()
        rx.tick()
        self.assertIsNone(s.id)
        self.assertTrue(s.bt_stop.is_set())

    async def test_bluetooth_angles_use_shared_action_and_end_without_motion(self):
        rx, s = self.rx, self.s
        await connect(rx)
        async def call(msg):
            rx.input(msg, {})
            await rx.pending
            return rx.frames[-1]
        self.assertEqual(await call(b"J+15#"), b"OK#")
        self.assertEqual(await call(b"H#"), b"S--,00000,***#")
        self.now += .46
        self.assertEqual(await call(b"H#"), b"S17.15,00000,+15#")
        self.assertEqual(await call(b"GA60#"), b"XB#")
        self.assertEqual(await call(b"J+00#"), b"OK#")
        rx.input(b"0#", {})
        self.assertEqual(await call(b"H#"), b"S--,00000,???#")
        self.assertEqual(await call(b"J+00#"), b"OK#")
        self.now += .46
        self.assertEqual(await call(b"H#"), b"S17.15,00000,+00#")
        self.assertEqual(await call(b"J-45#"), b"OK#")
        rx.disconnect()
        self.assertFalse(s.control.sonar.moving)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_stop_during_translation_cuts_off_old_drive(self):
        rx, s = self.rx, self.s
        await connect(rx)
        entered, resume = asyncio.Event(), asyncio.Event()
        original = rx.modules.translate

        async def translate(*args):
            if args[1] == "走行":
                entered.set()
                await resume.wait()
            return await original(*args)

        with patch.object(rx.modules, "translate", translate):
            rx.input(b"GA60#", {})
            await asyncio.wait_for(entered.wait(), 1)
            rx.input(b"0#", {})
            resume.set()
            await rx.pending
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(rx.action)

    async def test_bt_start_waits_stopped_before_arming_lease(self):
        rx, s = self.rx, self.s
        await negotiate(rx)
        self.assertTrue(s.preparing)
        self.assertFalse(rx.image_authorized)
        self.now += 2.1
        s.tick()
        rx.tick()
        self.assertTrue(rx.owns)
        rx.input(b"GA90#", {})
        self.assertIsNone(rx.pending)
        self.assertEqual(self.motor.motion, (0, 0))
        rx.input(b"V3#", {})
        await rx.sweep
        self.assertTrue(rx.image_authorized)
        self.assertFalse(s.preparing)
        self.now += .751
        s.tick()
        self.assertIsNone(s.id)
        self.assertFalse(rx.image_authorized)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_init_and_standard_logs_require_authorized_stopped_owner(self):
        rx, s = self.rx, self.s
        log = LogPages(rx)
        opts = {"device": SimpleNamespace(value="/peer")}
        with self.assertRaises(DBusError):
            log.select(b"\x01", opts)
        s.history.event("車体", "起動", 機密="must-not-leak")
        await connect(rx)
        self.assertIn("encrypt-read", log.flags)
        self.assertIn("encrypt-write", log.flags)
        with self.assertRaises(DBusError):
            log.select(b"\x01", {"device": SimpleNamespace(value="/other")})
        rx.input(b"GA60#", {})
        await rx.pending
        self.assertNotEqual(self.motor.motion, (0, 0))
        with self.assertRaises(DBusError):
            log.select(b"\x01", opts)
        rx.input(b"I#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"I1#")
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertTrue(rx.image_authorized)
        rx.input(b"H#", {})
        await rx.pending
        self.assertTrue(rx.frames[-1].startswith(b"S"))
        expiry = s.received
        n, rows = 1, []
        while n:
            self.now += .01
            log.select(bytes([n]), opts)
            raw = log.read(opts)
            self.assertLessEqual(len(raw), 480)
            self.assertNotIn(b"must-not-leak", raw)
            self.assertEqual(log.read({**opts, "offset": SimpleNamespace(value=7)}), raw[7:])
            part = json.loads(raw)
            self.assertEqual(part["page"], n)
            rows += part["entries"]
            n = part["next"]
            if n:
                s.history.event("車体", "切断")
        self.assertEqual(expiry, s.received)
        self.assertTrue(all(row["時刻"].endswith("+09:00") for row in rows))
        labels = [row["イベント"] for row in rows]
        self.assertIn("機器初期化", labels)
        self.assertIn("起動", labels)
        self.assertNotIn("切断", labels)
        rx.disconnect()
        with self.assertRaises(DBusError):
            log.read(opts)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_wifi_logs_frozen_pages_and_radio_public_fields_only(self):
        from direct_methods import create_robot
        from piecar_history import radio_events
        from robo_protocol import encode
        s = self.s
        file = self.cert.parent / "PIECAR.LOG"
        file.write_text("2.3 boot motion stopped\n3.0 GO channel 44\n9.0 boot motion stopped\n"
                        "9.2 GO channel 36\n9.4 P2P-GROUP-FORMATION-FAILURE\n9.5 secret\n"
                        "9.8 GO channel 149 x\n9.9 station connected\\nsecret\n", encoding="utf-8")
        s.history.radio = await asyncio.to_thread(radio_events, file)
        s.history.event("車体", "ブート確認済み")
        ident = s.open("PC", local_time=dict(unixMs=1798176600000, offsetMinutes=540))
        robot = s.robot = create_robot(s, ident, None)
        request = dict(method="getLogs")
        self.assertEqual((await robot.handle(dict(id=1, **request)))["result"], "NG")
        await robot.handle(dict(id=2, method="listDevices"))
        for page in (0, False, 2):
            result = await robot.handle(dict(id=robot._last + 1, page=page, **request))
            self.assertEqual(result["result"], "NG")
        self.assertEqual((await robot.handle(dict(id=robot._last + 1, path="secret", **request)))["result"], "NG")
        for n in range(120):
            s.history.event("前方距離計", "測定集計", 正常=n, 備考="secret")
        rows, page = [], 1
        while page:
            reply = await robot.handle(dict(id=robot._last + 1, page=page, **request))
            self.assertNotIn(b"secret", encode(reply))
            self.assertEqual(reply["result"], "OK")
            self.assertEqual(reply["data"]["page"], page)
            rows += reply["data"]["entries"]
            page = reply["data"]["next"]
            s.history.event("車体", "切断")
        self.assertEqual([r["チャンネル"] for r in rows if "チャンネル" in r], [36])
        self.assertIn("グループ作成失敗", {r["イベント"] for r in rows})
        self.assertEqual([r["正常"] for r in rows if "正常" in r], list(range(120)))
        self.assertFalse(any(r["イベント"] == "切断" for r in rows))
        self.assertEqual(self.motor.motion, (0, 0))
        s.end()
