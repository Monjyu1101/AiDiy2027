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


async def negotiate(rx, *, response=None):
    rx.input(proof(rx) if response is None else response, {})
    async with asyncio.timeout(6):
        while rx.negotiating is None and not rx.sweep.done():
            await asyncio.sleep(.01)
    assert rx.frames[-1] == b"PC1#", rx.logs
    assert b"LOG#" in rx.frames


async def connect(rx):
    await negotiate(rx)
    rx.input(b"V4#", {})
    await asyncio.wait_for(rx.sweep, 6)
    assert rx.prepared, rx.logs
    assert rx.frames[-1] == b"V4#"


class Both(Fixture, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.now = 10.
        clock = lambda: self.now
        self.motor = MockMotor()
        self.sample = Reading(17.15, "00000", 12, 1000)
        self.s = SharedSession(Control(self.motor, lambda: self.sample, clock), clock=clock)
        self.rx = receiver(self.s, self.cert)
        self.addAsyncCleanup(self.rx.close)

    async def test_hardware_voice_on_authenticated_open_and_once_after_stop(self):
        s, rx = self.s, self.rx
        events = []
        s.voice = Mock()
        s.voice.say.side_effect = lambda text: events.append((text, s.control.wheel_outputs, s.id is None))
        rx.input(b"?#", {})
        self.assertFalse(events)
        await negotiate(rx)
        self.assertEqual(events, [("接続しました", (0, 0), False)])
        rx.input(b"V4#", {})
        await rx.sweep
        s.release("Wi-Fi")
        self.assertEqual(len(events), 1)
        s.end()
        s.release("BT")
        self.assertEqual(events[-1], ("切断しました", (0, 0), True))
        s.open("local", preparing=True)
        with self.assertRaises(ValueError):
            s.open("BT", preparing=True, transport="BT")
        s.release("Wi-Fi")
        self.assertEqual(events, events[:2] * 2)

    async def test_bt_speaker_test_only_after_request_and_reports_completion(self):
        from test_audio import SPEAKER
        from piecar_stream import VehicleAudio, greeting_wav
        rx, s = self.rx, self.s
        devices = {"スピーカー": SPEAKER}
        s.audio = audio = VehicleAudio(s, devices)
        self.enterContext(patch("piecar_stream.usb_audio_devices", return_value=devices))
        self.enterContext(patch("piecar_stream._q5_output", return_value=3))
        prepare = self.enterContext(patch("piecar_stream._set_q5_volume"))
        play = self.enterContext(patch("piecar_stream.play_wav"))
        await connect(rx)
        async def send(value):
            rx.input(value, {})
            await rx.pending
            return rx.frames[-1]
        await send(b"PING#")
        prepare.assert_not_awaited()
        self.assertEqual(await send(b"SPK,1233:1719,30#"), b"SPK,START#")
        await asyncio.wait_for(audio.playback, 2)
        self.assertEqual(await send(b"PING#"), b"SPK,DONE#")
        prepare.assert_awaited_once_with(s, devices, "1233:1719", 30)
        play.assert_awaited_once()
        self.assertEqual(play.await_args.args[:2], (SPEAKER, greeting_wav(test=True)))
        self.assertFalse(audio.echo)
        self.assertIsNone(audio.writer)
        self.assertEqual(s.control.wheel_outputs, (0, 0))
        self.assertTrue(all(len(x)<=20 for x in rx.frames))

    async def test_bt_echo_uses_local_usb_and_one_greeting_and_no_remote_audio(self):
        # 子プロセスの応答と USB 入出力は実時間。期限を保ったままタスク生成の追跡だけを外す。
        self.use_realtime_loop()
        from test_audio import MIC, SPEAKER, pcm, wav
        from piecar_stream import VehicleAudio, greeting_wav

        rx, s = self.rx, self.s
        devices = {"マイク": MIC, "スピーカー": SPEAKER}
        s.audio = audio = VehicleAudio(s, devices)
        samples, played = asyncio.Queue(), []

        async def frames(device):
            self.assertEqual(device, MIC)
            while True:
                yield pcm(await samples.get())

        async def play(device, data, started):
            self.assertEqual(device, SPEAKER)
            played.append(data)

        self.enterContext(patch("piecar_stream.usb_audio_devices", return_value=devices))
        self.enterContext(patch("piecar_stream.microphone_frames", frames))
        self.enterContext(patch("piecar_stream.play_wav", play))
        await connect(rx)

        async def send(value):
            rx.input(value, {})
            await rx.pending
            return rx.frames[-1]

        self.assertEqual(await send(b"PING#"), b"ECHO,OFF#")
        self.assertIn(b"MIC#", rx.frames)
        self.assertIsNone(audio.capture)
        self.assertEqual(await send(b"ECHO,ON#"), b"ECHO,NG#")
        self.assertEqual(await send(b"MIC,ON#"), b"MIC,ON#")
        self.assertIsNone(audio.capture)  # 液晶のない車体はオウム返しまで入力不要。
        self.assertEqual(await send(b"ECHO,ON#"), b"ECHO,PLAY#")
        await asyncio.wait_for(audio.playback, 1)
        self.assertEqual(played, [greeting_wav()])
        self.assertIsNone(audio.writer)
        self.assertNotIn("再生", s.robot.devices["スピーカー"][1])
        self.assertEqual(await send(b"ECHO,ON#"), b"ECHO,START#")
        rx.input(b"STOP#", {})
        self.assertEqual(rx.frames[-1], b"OK#")
        self.assertTrue(audio.echo)
        self.now += .41
        # 960 ms は BT でも無視。語間を含む 1 秒の発話だけを車体で再生する。
        for n in [7200]*24 + [0]*50 + [6200]*12 + [0]*2 + [-7400]*11 + [0]*50:
            samples.put_nowait(n)
        async with asyncio.timeout(2):
            while len(played) < 2:
                await asyncio.sleep(.01)
        self.assertEqual(played[1], wav(pcm(6200)*12 + pcm(0)*2 + pcm(-7400)*11 + pcm(0)*3))
        self.assertEqual(await send(b"ECHO,OFF#"), b"ECHO,OFF#")
        self.assertIsNone(audio.capture)
        self.assertFalse(audio.echo)
        self.assertEqual(s.control.wheel_outputs, (0, 0))
        self.assertEqual(len(played), 2)
        self.assertTrue(all(len(x)<=20 for x in rx.frames))

    async def test_bt_lcd_reads_usb_levels_via_board_without_echo_or_audio_transfer(self):
        from test_audio import MIC, SPEAKER, pcm
        from piecar_lcd import render
        from piecar_stream import spectrum
        rx, s = self.rx, self.s
        s.mode, s.lcd = "drive-v4", Mock(closed=False)
        devices = {"マイク": MIC, "スピーカー": SPEAKER}
        samples, output, finish = asyncio.Queue(), asyncio.Event(), asyncio.Event()

        async def frames(device):
            self.assertEqual(device, MIC)
            while True:
                yield await samples.get()

        async def play(device, data, started):
            self.assertEqual(device, SPEAKER)
            started(SimpleNamespace(returncode=0))
            output.set()
            await finish.wait()

        self.enterContext(patch("serve.connect_sonar"))
        self.enterContext(patch("direct_bluetooth.usb_audio_devices", return_value=devices))
        self.enterContext(patch("direct_bluetooth.report_usb_audio"))
        self.enterContext(patch("piecar_stream.usb_audio_devices", return_value=devices))
        self.enterContext(patch("piecar_stream.microphone_frames", frames))
        self.enterContext(patch("piecar_stream.play_wav", play))
        await connect(rx)
        audio = s.audio

        async def send(value):
            rx.input(value, {})
            await rx.pending
            return rx.frames[-1]

        async def levels():
            data, policy = await rx.modules.sample()
            self.assertEqual(data["掲示板"]["車体"]["通信"], "BT")
            render(policy["lcd"])
            return next((op[3:5] for op in policy["lcd"] if op[0] == "a"), [None, None])

        self.assertIn("マイク", s.suspended)
        self.assertEqual(await levels(), [None, None])
        self.assertEqual(await send(b"INIT#"), b"INIT,OK#")
        self.assertIsNone(audio.capture)
        self.assertEqual(await send(b"MIC,ON#"), b"MIC,ON#")
        capture = audio.capture
        self.assertIsNotNone(capture)
        samples.put_nowait(pcm(8000))
        async with asyncio.timeout(2):
            while not audio.mic_ready:
                await asyncio.sleep(.01)
        self.assertEqual(await levels(), [spectrum(pcm(8000)), [0]*64])
        self.assertFalse(audio.echo)
        self.assertIsNone(audio.clip)
        self.assertIsNone(audio.writer)
        self.assertEqual(audio.sequence, 0)
        self.assertEqual(await send(b"ECHO,ON#"), b"ECHO,PLAY#")
        self.assertIs(audio.capture, capture)
        await asyncio.wait_for(output.wait(), 2)
        self.now += .16
        mic, speaker = await levels()
        self.assertEqual(mic, spectrum(pcm(8000)))
        self.assertGreater(max(speaker), 0)
        audio.motion_started()
        self.assertEqual(await levels(), [None, speaker])
        finish.set()
        await audio.playback
        self.assertEqual(await send(b"ECHO,OFF#"), b"ECHO,OFF#")
        self.assertIs(audio.capture, capture)
        self.assertEqual(await send(b"MIC,OFF#"), b"MIC,OFF#")
        self.assertIsNone(audio.capture)
        self.assertEqual(await levels(), [None, None])
        self.assertEqual(await send(b"MIC,ON#"), b"MIC,ON#")
        self.assertIsNotNone(audio.capture)
        self.assertIsNone(audio.mic_frame)
        self.assertTrue(all(len(frame) <= 20 for frame in rx.frames))
        self.assertEqual(s.control.wheel_outputs, (0, 0))
        rx.disconnect()
        await asyncio.sleep(0)
        self.assertFalse(audio.listening)
        self.assertTrue(audio.capture is None or audio.capture.done())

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
        rx.input(b"F,90,90#", {})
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
        self.assertEqual(s.control.wheel_outputs, (7.5, 15))  # 前方 17.15 cm。Wi-Fi でも左右比は維持。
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
        self.assertEqual((rx.camera["幅"], rx.camera["高さ"]), (320, 200))
        self.sample = Reading(40., "00000")
        rx.input(b"R,90#", {})
        await rx.pending
        self.assertEqual(s.control.wheel_outputs, (45, 0), rx.frames)
        rx.input(b"KEEP#", {})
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
        rx.input(b"F,90,90#", {})
        rx.input(b"STOP#", {})
        await rx.pending
        self.assertEqual(self.motor.motion, (0, 0))
        self.sample = Reading(40., "00000")
        for speed in [30, 60, 90, 100]:
            self.now += .2
            rx.input(f"F,{speed},{speed}#".encode(), {})
            await rx.pending
            self.assertEqual(s.control.wheel_outputs, (speed, speed), rx.frames)
            rx.input(b"STOP#", {})
        self.now += .2
        rx.input(b"B,60#", {})
        await rx.pending
        self.assertEqual(s.control.wheel_outputs, (-60, -60))
        self.sample = Reading(12., "11111")
        s.tick()
        rx.tick()
        self.assertEqual(s.control.wheel_outputs, (-15, -15))
        self.assertEqual(self.motor.motion, (-1, -1))
        self.sample = Reading(40., "00000")
        rx.input(b"KEEP#", {})
        await rx.pending
        self.assertEqual(s.control.wheel_outputs, (-15, -15))
        self.now += 2
        s.tick()
        rx.tick()
        self.assertIsNone(s.id)
        self.assertTrue(s.bt_stop.is_set())

    async def test_bt_press_and_keep_during_sensor_poll_never_outlive_stop(self):
        rx, s = self.rx, self.s
        self.sample = Reading(45., "00000")
        await connect(rx)
        for command in (b"F,60,60#", b"KEEP#", b"KEEP#"):
            self.now += .35
            rx.input(b"PING#", {})
            rx.input(command, {})
            await rx.pending
            self.assertEqual(rx.frames[-1], b"OK#", rx.frames)
            self.assertEqual(s.control.wheel_outputs, (60, 60))
        rx.input(b"PING#", {})
        rx.input(b"KEEP#", {})
        rx.input(b"STOP#", {})
        await rx.pending
        self.assertIsNone(rx.action)
        self.assertEqual(self.motor.motion, (0, 0))
        self.now += .25
        rx.input(b"PING#", {})
        rx.input(b"B,30#", {})
        rx.input(b"STOP#", {})
        await rx.pending
        self.assertIsNone(rx.action)
        self.assertEqual(self.motor.motion, (0, 0))
        rx.input(b"PING#", {})
        rx.input(b"F,60,60#", {})
        self.now += .151
        await rx.pending
        self.assertEqual(rx.frames[-1], b"XB#")
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_wheel_off_preempts_unfinished_motion_and_survives_stop(self):
        rx, s = self.rx, self.s
        self.sample = Reading(80., "00000")
        await connect(rx)
        rx.input(b"F,40,40#", {})
        await rx.pending
        self.assertNotEqual(self.motor.motion, (0, 0))
        rx.input(b"KEEP#", {})
        rx.input(b"WHEEL,OFF#", {})
        self.assertEqual(self.motor.motion, (0, 0))
        rx.input(b"WHEEL,OFF#", {})
        rx.input(b"STOP#", {})
        await rx.pending
        self.assertEqual(rx.frames.count(b"WHEEL,OFF#"), 1)
        self.assertFalse(s.control.wheels_enabled)
        self.now += .25
        rx.input(b"F,40,40#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"OK#")
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_wheel_setting_uses_vehicle_command_and_suppresses_turns_and_keeps(self):
        rx, s = self.rx, self.s
        self.sample = Reading(80., "00000")
        await connect(rx)
        async def send(cmd):
            rx.input(cmd, {})
            if rx.pending:
                await rx.pending
            return rx.frames[-1]
        for cmd in (b"WHEEL,OFF#", b"F,40,40#", b"KEEP#", b"WHEEL,ON#", b"KEEP#"):
            self.assertEqual(await send(cmd), cmd if cmd.startswith(b"WHEEL") else b"OK#")
            self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(s.control.direction, "F")
        await send(b"STOP#")
        self.now += .2
        self.assertEqual(await send(b"SR,10#"), b"OK#")
        self.assertEqual(self.motor.motion, (1, -1))
        self.assertEqual(await send(b"WHEEL,OFF#"), b"WHEEL,OFF#")
        self.assertEqual(self.motor.motion, (0, 0))
        await send(b"STOP#")
        self.now += .2
        self.assertEqual(await send(b"SL,10#"), b"OK#")
        self.assertEqual(s.control.direction, "L")
        self.assertTrue(s.control.sonar.following)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_display_limits_renew_only_the_same_action(self):
        rx, s = self.rx, self.s
        self.sample = Reading(60., "00000")
        await connect(rx)
        rx.input(b"F,40,80#", {})
        await rx.pending
        action = rx.action
        self.assertIsNotNone(action)
        for cmd, expected in [(b"KEEP,25#", (25, 12.5)), (b"KEEP,15#", (15, 7.5)), (b"KEEP#", (15, 7.5))]:
            rx.input(cmd, {})
            await rx.pending
            self.assertEqual(rx.frames[-1], b"OK#")
            self.assertEqual(rx.action, action)
            s.tick()
            self.assertEqual(s.control.wheel_outputs, expected)
        rx.input(b"STOP#", {})
        rx.input(b"KEEP,15#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"XB#")
        self.assertIsNone(rx.action)
        self.assertEqual(self.motor.motion, (0, 0))

    async def _send_after(self, value, after=0):
        # 実時間で進む定期観測の途中で模擬時計を進めると、測定中の掲示板だけが
        # 期限切れになる。観測の境界で進め、応答待ちの前にロックを解放する。
        async with self.rx.modules.sampling:
            self.now += after
        self.rx.input(value, {})
        await self.rx.pending
        return self.rx.frames[-1]

    async def test_bluetooth_curves_use_shared_drive_and_slow_while_running(self):
        rx, s = self.rx, self.s
        self.sample = Reading(40., "00000")
        await connect(rx)
        for cmd, full, slow in [(b"F,30,60#", (60, 30), (15, 7.5)), (b"F,60,30#", (30, 60), (7.5, 15))]:
            self.assertEqual(await self._send_after(cmd, .2), b"OK#")
            self.assertEqual(s.control.wheel_outputs, full)
            self.sample = Reading(20., "00000")
            s.tick()
            self.assertEqual(s.control.wheel_outputs, slow)
            self.sample = Reading(40., "00000")
            self.assertEqual(await self._send_after(b"KEEP#"), b"OK#")
            self.assertEqual(s.control.wheel_outputs, slow)
            self.assertEqual(await self._send_after(b"STOP#"), b"OK#")
            self.assertEqual(self.motor.motion, (0, 0))
            for _ in range(5):
                response = await self._send_after(b"PING#", .5)
                self.assertTrue(response.startswith(b"S,"), response)
            self.assertEqual(response, b"S,40.00,00000,+00#")
            self.assertEqual(s.control.sonar.angle, 0)

    async def test_bt_turn_follow_and_cancel_without_restarting_wheels(self):
        rx, s = self.rx, self.s
        self.sample = Reading(40., "00000", 10)
        await connect(rx)

        send = self._send_after

        for msg, angle in ((b"L,30#", b"L30"), (b"R,30#", b"R30"),
                           (b"SL,30#", b"L30"), (b"SR,30#", b"R30"),
                           (b"F,75,20#", b"L22"), (b"F,25,45#", b"R13")):
            with self.subTest(command=msg):
                self.assertEqual(await send(msg, .2), b"OK#")
                self.assertEqual(await send(b"PING#", .1), b"S,40.00,00000,~~~#")
                self.assertEqual(await send(b"KEEP#", .2), b"OK#")
                self.assertEqual(await send(b"PING#", .2), b"S,40.00,00000," + angle + b"#")
                self.assertEqual(await send(b"STOP#"), b"OK#")
                self.assertEqual(self.motor.motion, (0, 0))
                for _ in range(3):
                    self.assertTrue((await send(b"PING#", .5)).endswith(angle + b"#"))
                self.assertEqual(await send(b"PING#", .5), b"S,40.00,00000,~~~#")
                self.assertEqual(await send(b"PING#", .5), b"S,40.00,00000,+00#")
        self.assertEqual(await send(b"SL,30#"), b"OK#")
        self.assertEqual(await send(b"STOP#", .12), b"OK#")
        pan = s.control.sonar
        self.assertTrue(pan.following)
        self.assertEqual(self.motor.motion, (0, 0))
        rx.disconnect()
        self.assertFalse(pan.moving or pan.following)
        self.assertIsNone(pan.return_at)

    async def test_bluetooth_angles_use_shared_action_and_end_without_motion(self):
        rx, s = self.rx, self.s
        await connect(rx)
        async def call(msg):
            rx.input(msg, {})
            await rx.pending
            return rx.frames[-1]
        self.assertEqual(await call(b"J+15#"), b"OK#")
        self.assertEqual(await call(b"PING#"), b"S,--,00000,***#")
        self.now += .46
        self.assertEqual(await call(b"PING#"), b"S,17.15,00000,+15#")
        self.assertEqual(await call(b"F,60,60#"), b"XB#")
        self.assertEqual(await call(b"J+00#"), b"OK#")
        rx.input(b"STOP#", {})
        self.assertEqual(await call(b"PING#"), b"S,--,00000,???#")
        self.assertEqual(await call(b"J+00#"), b"OK#")
        self.now += .46
        self.assertEqual(await call(b"PING#"), b"S,17.15,00000,+00#")
        self.assertEqual(await call(b"J-30#"), b"OK#")
        rx.disconnect()
        self.assertFalse(s.control.sonar.moving)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_stop_during_translation_cuts_off_old_drive(self):
        rx, s = self.rx, self.s
        await connect(rx)
        entered, resume = asyncio.Event(), asyncio.Event()
        original = rx.modules.translate

        async def translate(*args):
            if args[1] == "操縦":
                entered.set()
                await resume.wait()
            return await original(*args)

        with patch.object(rx.modules, "translate", translate):
            rx.input(b"F,60,60#", {})
            await asyncio.wait_for(entered.wait(), 1)
            rx.input(b"STOP#", {})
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
        rx.input(b"F,90,90#", {})
        self.assertIsNone(rx.pending)
        self.assertEqual(self.motor.motion, (0, 0))
        rx.input(b"V4#", {})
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
            log.select(b"LOG,01,01#", opts)
        s.history.event("車体", "起動", 機密="must-not-leak")
        await connect(rx)
        self.assertIn("encrypt-read", log.flags)
        self.assertIn("encrypt-write", log.flags)
        with self.assertRaises(DBusError):
            log.select(b"LOG,01,01#", {"device": SimpleNamespace(value="/other")})
        rx.input(b"F,60,60#", {})
        await rx.pending
        self.assertNotEqual(self.motor.motion, (0, 0))
        with self.assertRaises(DBusError):
            log.select(b"LOG,01,01#", opts)
        rx.input(b"INIT#", {})
        await rx.pending
        self.assertEqual(rx.frames[-1], b"INIT,OK#")
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertTrue(rx.image_authorized)
        rx.input(b"PING#", {})
        await rx.pending
        self.assertTrue(rx.frames[-1].startswith(b"S"))
        expiry = s.received
        s.suspended.add("車載カメラ")
        self.assertFalse(rx.image_authorized)
        self.assertTrue(rx.control_authorized)
        for bad in (bytes([1]), b"LOG,00,01#", b"LOG,01,65#", b"LOG,1,1#", b"LOG,01,02#"):
            with self.assertRaises(DBusError):
                log.select(bad, opts)
        n, rows = 1, []
        while n:
            self.now += .01
            log.select(f"LOG,01,{n:02d}#".encode(), opts)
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

    async def test_connection_panel_uses_measured_channel_and_keeps_first_failure(self):
        s = self.s
        bridge = RadioBridge(s, None, TOKEN, None)
        s.lcd = Mock(closed=False)
        def radio():
            for stage in ("pbc accepted", "P2P-GROUP-STARTED", "GO channel 11", "station connected",
                          "station pending", "group ready", "IP preparing", "server starting"):
                bridge.radio_stage(stage)
        await asyncio.to_thread(radio)
        await asyncio.sleep(0)
        bridge.log("server ready")
        s.lcd.connection.assert_called_with("Wi-Fi", "WPS", False, 11)
        for stage in ("WPS-TIMEOUT", "P2P-GROUP-FORMATION-FAILURE", "formation failed after station",
                      "next channel 6", "p2p listening"):
            s.connection_progress(stage)
        s.lcd.connection.assert_called_with("Wi-Fi", "WPS", True, 11)
        s.connection_progress("DHCP error")
        s.lcd.connection.assert_called_with("Wi-Fi", "WPS", True, 11)
        s.connection_progress("pbc accepted")
        s.lcd.connection.assert_called_with("Wi-Fi", "PBC", False, None)
        s.connection_progress("P2P-GROUP-REMOVED")
        s.connection_progress("DHCP error")
        s.lcd.connection.assert_called_with("Wi-Fi", "PBC", False, None)
        s.connection_progress("GO channel 123 private")
        s.connection_progress("trial channel 6")
        s.connection_progress("TLS connected")
        s.open("pc", preparing=True)
        bridge.log("control authenticated")
        bridge.log("BT challenge")
        s.lcd.connection.assert_called_with("Wi-Fi", "AUTH", False, None)
        bridge.log("runtime checking")
        s.lcd.connection.assert_called_with("Wi-Fi", "SYNC", False, None)
        bridge.log("program loading")
        s.ready()
        for stage in ("token rejected", "BT registration rejected", "TLS connected", "WPS-FAIL"):
            bridge.log(stage)
        s.lcd.connection.assert_called_with("Wi-Fi", "LOAD", False, None)
        s.release("Wi-Fi")
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_display_during_registration_and_first_measurement(self):
        # GATT は接続済みでも認証応答前は Wi-Fi の監視が並行している。
        s, rx = self.s, self.rx
        s.mode, s.lcd = "drive-v4", Mock(closed=False)
        bridge = RadioBridge(s, None, TOKEN, None)
        rx.log = bridge.log
        self.enterContext(patch("serve.connect_sonar"))
        self.enterContext(patch("direct_bluetooth.usb_audio_devices", return_value={}))
        self.enterContext(patch("direct_bluetooth.report_usb_audio"))
        bridge.log("BT listening")
        bridge.log("BT bonded")
        bridge.radio_stage("P2P-GO-NEG-SUCCESS")
        await asyncio.sleep(0)
        s.lcd.connection.assert_not_called()
        response = proof(rx)
        for stage in ("pbc accepted", "GO channel 11", "station waiting", "server ready", "WPS-TIMEOUT",
                      "P2P-GROUP-REMOVED", "DHCP error", "p2p listening"):
            bridge.radio_stage(stage)
        await asyncio.sleep(0)
        self.assertIsNone(s.owner)
        self.assertFalse(s.paused.is_set())
        s.lcd.connection.assert_called_once_with("BT", "BT", False, None)
        await negotiate(rx, response=response)
        bridge.log("BT bonded")
        bridge.log("BT challenge")
        bridge.log("control closed")
        rx.input(b"V4#", {})
        await asyncio.wait_for(rx.sweep, 6)
        self.assertTrue(rx.prepared)
        self.assertEqual([call.args for call in s.lcd.connection.call_args_list],
                         [("BT", code, False, None) for code in ("BT", "AUTH", "SONAR", "LOAD", "V4")])
        data, policy = await rx.modules.sample()
        self.assertEqual(data["掲示板"]["車体"]["通信"], "BT")
        self.assertEqual([op[-1] for op in policy["lcd"] if op[0] == "t" and op[1] >= 150 and op[2] < 30], ["BT"])
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_repeated_bt_bond_without_client_never_reopens_display(self):
        # 実車で切断後に見えた順序。新しい識別要求は届かずに再待機する。
        s = self.s
        s.lcd = Mock(closed=False)
        for seconds, stage in ((317.8, "p2p scanning"), (318., "BT listening"),
                               (318.1, "BT bonded"), (323.2, "BT listening")):
            self.now = seconds
            s.connection_progress(stage)
        s.lcd.connection.assert_not_called()
        s.connection_progress("pbc accepted")
        s.lcd.connection.assert_called_once_with("Wi-Fi", "PBC", False, None)
        s.connection_progress("p2p listening")
        s.connection_progress("BT bonded")
        s.release("BT")
        s.connection_progress("GO channel 11")
        s.lcd.connection.assert_called_with("Wi-Fi", "GO", False, 11)
        self.assertIsNone(s.owner)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_bt_display_releases_on_cancel_failure_timeout_or_wifi_auth(self):
        from piecar_history import BT_REGISTRATION_SECONDS
        s = self.s
        s.lcd = Mock(closed=False)
        for reason in ("disconnect", "BT listening", "BT registration rejected", "BT registration timeout", "expiry"):
            with self.subTest(reason=reason):
                s.connection_progress("BT challenge")
                self.now += BT_REGISTRATION_SECONDS - .01
                s.connection_progress("pbc accepted")
                s.lcd.connection.assert_called_with("BT", "BT", False, None)
                if reason == "disconnect":
                    s.release("BT")
                elif reason == "expiry":
                    self.now += .02
                else:
                    s.connection_progress(reason)
                s.connection_progress("pbc accepted")
                s.connection_progress("BT bonded")
                s.lcd.connection.assert_called_with("Wi-Fi", "PBC", False, None)
                s.connection_progress("p2p listening")
        s.connection_progress("BT bonded")
        s.connection_progress("BT challenge")
        s.open("pc", preparing=True)
        s.connection_progress("control authenticated")
        s.release("BT")
        s.lcd.connection.assert_called_with("Wi-Fi", "AUTH", False, None)
        self.assertEqual(s.owner, "Wi-Fi")
        s.release("Wi-Fi")
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_display_events_show_only_observed_headers_in_both_log_sizes(self):
        history = self.s.history
        history.displayed("BT", True)
        history.displayed("Wi-Fi", True)
        history.displayed("BT", False)
        history.displayed("private", True)
        history.displayed("Wi-Fi", "private")
        for compact in (True, False):
            rows = [row for row in history._snapshot(compact) if row["機器名"] == "液晶"]
            self.assertEqual([(row["通信"], row["イベント"]) for row in rows],
                             [("BT", "接続画面表示"), ("Wi-Fi", "接続画面表示"), ("BT", "車体画面表示")])

    async def test_bt_registration_stages_and_missing_display(self):
        s, rx = self.s, self.rx
        bridge = RadioBridge(s, None, TOKEN, None)
        bridge.log("BT challenge")  # 未装着
        s.lcd = Mock(closed=False)
        rx.log = bridge.log
        value = proof(rx, "b"*43)
        s.lcd.connection.assert_called_once_with("BT", "BT", False, None)
        rx.input(value, {})
        s.lcd.connection.assert_called_with("BT", "BT", True, None)
        self.assertIsNone(s.owner)
        s.lcd.connection.side_effect = OSError("device private")
        bridge.log("pbc accepted")
        self.assertIn("接続表示失敗", [row["イベント"] for row in s.history._snapshot(False)])
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_connection_failure_trace_reaches_both_transports_without_private_fields(self):
        from piecar_history import radio_events
        history = self.s.history
        history.event("車体", "ブート確認済み")
        file = self.cert.parent / "PIECAR.LOG"
        file.write_text("10.0 boot motion stopped\n10.1 pbc accepted\n10.2 GO channel 11\n"
                        "10.3 station pending\n10.4 server ready\n10.7 WPS-TIMEOUT\n"
                        "10.9 P2P-GROUP-FORMATION-FAILURE\n11.0 p2p listening\n"
                        "11.2 BT challenge\n11.4 BT control authenticated\n11.5 BT loading\n"
                        "11.6 BT version wait\n11.8 BT load failed private\n16.6 BT version timeout\n",
                        encoding="utf-8")
        self.now = 17.
        history.radio = radio_events(file)
        history.begin("BT", dict(unixMs=1798176600000, offsetMinutes=540))
        for compact in (True, False):
            rows, reader, page = [], history.reader(compact=compact), 1
            while page:
                result = reader.read(page)
                if compact:
                    self.assertLessEqual(len(json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()), 480)
                rows.extend(result["entries"])
                page = result["next"]
            self.assertNotIn("private", str(rows))
            wifi, go, bt = [r for r in rows if "失敗箇所" in r]
            self.assertTrue(wifi["時刻補正"])
            self.assertEqual((wifi["チャンネル"], wifi["失敗箇所"], wifi["直前確認"], wifi["経過秒"]),
                             (11, "WPS", "無線ポート未許可", .6))
            self.assertEqual((go["失敗箇所"], go["先行失敗"]), ("GO", "WPS"))
            self.assertEqual((bt["機器名"], bt["失敗箇所"], bt["直前確認"], bt["経過秒"]),
                             ("BT", "V4", "BT規約応答待ち", 5.4))
            self.assertNotIn("チャンネル", bt)

    async def test_late_first_station_and_failure_before_dhcp_cleanup(self):
        """実車の2回分の時間差を再現する。無線名やアドレスは使わない。"""
        import direct_radio as radio
        from piecar_history import radio_events

        history = self.s.history
        history.event("車体", "ブート確認済み")
        events = ["10.0 boot motion stopped"]

        def record(stage):
            events.append(f"{self.now:.1f} {stage}")

        with patch.object(radio, "monotonic", lambda: self.now), patch.object(radio, "mark", record):
            unit = radio.Radio(Mock(), "wlan0", set(), Mock())
            for start, success in ((27.1, False), (638.5, True)):
                self.now = start
                unit.begin_group()
                record("P2P-GROUP-STARTED")
                link = radio.LinkStatus("mock")
                with patch.object(radio.subprocess, "check_output", side_effect=[
                        "channel 6", "", "", "", "Station mock\n"]):
                    for elapsed in (.4, 12., 14.):
                        self.now = start + elapsed
                        link.poll()
                        unit.note_station(link)
                        self.assertFalse(unit.abandoned())
                    if success:
                        self.now = start + 14.6  # 最初の空の観測から 14.2 秒
                        link.poll()
                        unit.note_station(link)
                        self.assertTrue(unit.joined)
                        self.now = start + 20.6
                        record("control authenticated")
                        self.now = start + 23.2
                        record("frame acknowledged")
                    else:
                        record("GO detected without event")  # 車体だけの準備で「PC参加待ち」を消さない。
                        self.now = start + 15.1
                        record("P2P-GROUP-FORMATION-FAILURE")
                        unit.formation_failed()
                        record("P2P-GROUP-REMOVED")
                        self.now += .4
                        record("DHCP error")
                unit.finish_group(authenticated=success, contacted=success)
                record("p2p listening")

        file = self.cert.parent / "PIECAR.LOG"
        file.write_text("\n".join(events) + "\n", encoding="utf-8")
        history.radio = radio_events(file)
        for compact in (True, False):
            rows = history._snapshot(compact)
            failed, = [r for r in rows if "失敗箇所" in r]
            self.assertEqual((failed["失敗箇所"], failed["直前確認"], failed["経過秒"]),
                             ("GO", "PC参加待ち", 15.1))
            bad, good = [r for r in rows if r["イベント"] == "使用チャンネル"]
            self.assertEqual(bad["終了理由"], "グループ作成失敗")
            self.assertEqual(good["到達点"], "映像確認")
            self.assertNotIn("終了理由", good)

    async def test_channel_ranking_and_elapsed_times_fit_both_transports(self):
        from piecar_history import radio_events
        history = self.s.history
        history.event("車体", "ブート確認済み")
        file = self.cert.parent / "PIECAR.LOG"
        file.write_text("10.0 boot motion stopped\n11.0 GO channel 11\n"
                        "11.2 station waiting\n27.7 P2P-GROUP-FORMATION-FAILURE\n"
                        "27.8 P2P-GROUP-REMOVED\n27.9 next channel 6\n"
                        "52.0 GO channel 11 pref 6 rank 0\n52.1 station waiting\n"
                        "52.8 station connected\n53.1 station authorized\n65.3 control authenticated\n"
                        "65.5 control authenticated\n66.0 P2P-GROUP-REMOVED\n"
                        "69.0 GO channel 36 pref 6 rank 2\n69.1 station pending\n"
                        "69.2 P2P-GROUP-FORMATION-FAILURE\n70.0 GO channel 1 pref 99 rank 4\n"
                        "70.1 GO channel 44 pref 6 rank 16\n70.2 GO channel 44 pref 6 rank 2 private\n",
                        encoding="utf-8")
        self.now = 72.
        history.radio = radio_events(file)
        history.begin("BT", dict(unixMs=1798176600000, offsetMinutes=540))
        for compact in (True, False):
            rows, reader, page = [], history.reader(compact=compact), 1
            while page:
                result = reader.read(page)
                if compact:
                    self.assertLessEqual(len(json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()), 480)
                rows.extend(result["entries"])
                page = result["next"]
            self.assertNotIn("private", str(rows))
            a, b, c = [r for r in rows if r["イベント"] == "使用チャンネル"]
            self.assertNotIn("第一希望", a)
            self.assertEqual(a["失敗秒"], 16.7)
            self.assertEqual((b["チャンネル"], b["第一希望"], b["候補順位"]), (11, 6, "候補外"))
            self.assertEqual((b["検出秒"], b["認証秒"]), (.8, 13.3))
            self.assertNotIn("失敗秒", b)
            self.assertEqual((c["チャンネル"], c["第一希望"], c["候補順位"]), (36, 6, 2))
            self.assertEqual(c["失敗秒"], .2)
            self.assertNotIn("認証秒", c)

    async def test_bt_channel_summary_with_long_times_and_failure_reasons(self):
        from piecar_history import connection_stage, radio_events
        history = self.s.history
        history.event("車体", "ブート確認済み")
        file = self.cert.parent / "PIECAR.LOG"
        file.write_text("10.0 boot motion stopped\n10.1 no common channel\n10.2 p2p scanning\n"
                        "10.3 formation expired\n10.4 p2p scanning\n"
                        "100000000.0 GO channel 196 pref 36 rank 0\n"
                        "200000000.1 station connected\n200000000.2 station pending\n"
                        "200000000.3 GO interface missing\n200000000.4 control authenticated\n",
                        encoding="utf-8")
        self.now = 200000001.
        history.radio = radio_events(file)
        history.begin("BT", dict(unixMs=1798176600000, offsetMinutes=540))
        for label in ("no common channel", "formation expired"):
            self.assertEqual(connection_stage(label), ("GO", True))
        rows, reader, page = [], history.reader(compact=True), 1
        while page:
            result = reader.read(page)
            self.assertLessEqual(len(json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()), 480)
            rows.extend(result["entries"])
            page = result["next"]
        self.assertIn("共通チャンネルなし", {r["イベント"] for r in rows})
        self.assertIn("交渉成功後のグループ未検出", {r["イベント"] for r in rows})
        summary, = [r for r in rows if r["イベント"] == "使用チャンネル"]
        self.assertEqual(summary["失敗秒"], 100000000.3)
        self.assertEqual(summary["認証秒"], 100000000.4)
        self.assertEqual(summary["候補順位"], "候補外")

    async def test_wifi_progress_keeps_authorization_distinct_from_rx_in_both_log_sizes(self):
        from piecar_history import radio_events
        history = self.s.history
        history.event("車体", "ブート確認済み")
        file = self.cert.parent / "PIECAR.LOG"
        file.write_text("10.0 boot motion stopped\n10.1 GO channel 6\n10.2 station connected\n"
                        "10.3 station pending\n10.4 station RX active\n10.5 P2P-GROUP-FORMATION-FAILURE\n"
                        "10.6 P2P-GROUP-REMOVED\n10.7 DHCP error\n11.0 GO channel 11\n"
                        "11.1 station pending\n11.2 GO start confirmed\n11.3 WPS-SUCCESS\n"
                        "11.4 station authorized\n11.5 TLS connected\n11.6 control authenticated\n"
                        "12.0 GO channel 36\n12.1 station connected\n12.2 station authorized private\n", encoding="utf-8")
        self.now = 13.
        history.radio = radio_events(file)
        for compact in (True, False):
            reader, page, rows = history.reader(compact=compact), 1, []
            while page:
                result = reader.read(page)
                if compact:
                    self.assertLessEqual(len(json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()), 480)
                rows.extend(result["entries"])
                page = result["next"]
            groups = [row for row in rows if row["イベント"] == "使用チャンネル"]
            self.assertEqual([row["チャンネル"] for row in groups], [6, 11, 36])
            self.assertEqual(groups[0]["到達点"], "無線ポート未許可")
            self.assertEqual(groups[0]["無線ポート"], "未許可")
            self.assertEqual(groups[0]["終了理由"], "グループ作成失敗")
            self.assertEqual(groups[1]["到達点"], "制御認証成功")
            self.assertEqual(groups[1]["無線ポート"], "許可")
            self.assertEqual(groups[2]["到達点"], "端末検出")
            self.assertNotIn("無線ポート", groups[2])
            self.assertNotIn("private", str(rows))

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
        self.assertEqual([r["チャンネル"] for r in rows if r["イベント"] == "使用チャンネル"], [36])
        self.assertEqual([r["チャンネル"] for r in rows if r.get("失敗箇所") == "GO"], [36])
        self.assertIn("グループ作成失敗", {r["イベント"] for r in rows})
        self.assertEqual([r["正常"] for r in rows if "正常" in r], list(range(120)))
        self.assertFalse(any(r["イベント"] == "切断" for r in rows))
        self.assertEqual(self.motor.motion, (0, 0))
        s.end()
