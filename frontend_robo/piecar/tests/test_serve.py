import asyncio
from hashlib import sha256
import json
from pathlib import Path
import ssl
import struct
import subprocess
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

DIRECT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(DIRECT / "raspi"), str(DIRECT / "sd")]
from prepare_card import find_openssl
import serve
from serve import LEASE, Session, handler, bound_address
from piecar_control import Control, HOLD_SECONDS, MockMotor, Reading
from robo_protocol import MAX_LINE, PROTOCOL, VERSION

WIRE = dict(protocol=PROTOCOL, version=VERSION)

JPEG = b"\xff\xd8fake\xff\xd9"
TOKEN = "a" * 43


class TestSession(unittest.TestCase):
    def setUp(self):
        self.now = 100
        self.motor = MockMotor()
        self.distance = 15
        clock = lambda: self.now
        self.lines = "01010"
        self.session = Session(Control(self.motor, lambda: Reading(self.distance, self.lines), clock), clock=clock)

    def fresh(self, ident):
        self.session.publish(JPEG)
        self.session.sent_frame(ident, self.session.serial, self.now)
        self.session.synchronize(ident, self.session.serial)

    def test_startup_and_auth_never_drive(self):
        ident = self.session.open("pc")
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(self.session.drive(ident, (25/100, 25/100)))
        with self.assertRaises(ValueError):
            self.session.open("other")

    def test_sensor_frames_and_all_six_buttons(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertEqual(self.session.control.read().frame().decode(), "S15.00,01010#")
        self.distance = None
        self.assertEqual(self.session.control.read().frame().decode(), "S--,01010#")
        self.distance, self.lines = 24.68, "-----"
        self.assertEqual(self.session.control.read().frame().decode(), "S24.68,-----#")
        self.assertTrue(self.session.drive(i, (.25, .25)))
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        self.session.stop(i)
        self.lines = "00000"
        for key, motion in zip(("前進", "後退", "左折", "右折", "左回転", "右回転"), [(1, 1), (-1, -1), (0, 1), (1, 0), (-1, 1), (1, -1)]):
            for pwm in (1, 25, 30, 60, 90, 100):
                self.now += .16
                self.fresh(i)
                self.assertTrue(self.session.drive(i, tuple(v * pwm / 100 for v in motion)))
                self.assertEqual((self.motor.motion, self.motor.pwm_percent), (motion, pwm))
                self.session.stop(i)
                self.assertEqual(self.motor.motion, (0, 0))
                if motion[0] != motion[1]:
                    # 各出力の確認は正面まで戻してから行う。復帰中の押し直しは別に検証。
                    for _ in range(5):
                        self.now += .5
                        self.fresh(i)
                    self.assertEqual(self.session.control.sonar.angle, 0)

    def test_one_second_renewals_then_heartbeat_only_does_not_extend_two_seconds(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertTrue(self.session.drive(i, (25/100, 25/100)))
        for t in range(1, 16):
            self.now += .25
            self.fresh(i)
            self.assertEqual(self.motor.motion, (1, 1))
            if t in (4, 8):
                self.assertTrue(self.session.renew(i))
        self.now = 103.94
        self.fresh(i)
        self.assertEqual(self.motor.motion, (1, 1))
        self.now = 104.0
        self.fresh(i)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.blocked, "操縦期限切れ")
        self.now += .2
        self.assertFalse(self.session.renew(i))
        self.assertFalse(self.session.drive(i, (25/100, 25/100)))
        self.session.stop(i)
        self.assertTrue(self.session.drive(i, (25/100, 25/100)))
        self.session.stop(i)
        self.assertEqual(self.motor.motion, (0, 0))

    def test_line_and_distance_limit_without_latching_stop(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.session.drive(i, (25/100, 25/100))
        self.distance = 2
        self.session.tick()
        self.assertFalse(self.session.blocked)
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        self.session.stop(i)
        self.now += .2
        self.assertTrue(self.session.drive(i, (-25/100, -25/100)))
        self.lines = "11111"
        self.session.tick()
        self.assertEqual(self.motor.motion, (-1, -1))
        self.assertEqual(self.session.control.wheel_outputs, (-15, -15))
        self.lines = "00000"
        self.now += .2
        self.assertTrue(self.session.renew(i))
        self.assertEqual(self.session.control.wheel_outputs, (-15, -15))
        self.session.stop(i)
        self.assertEqual(self.motor.motion, (0, 0))

    def test_application_can_only_lower_power_or_add_stops(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.distance, self.lines = 40, "00000"  # 微速に制限されない条件でアプリ上限を確認。
        self.session.policy = dict(pwm=20, block="", note="")
        self.session.trial = True
        self.assertFalse(self.session.drive(i, (1, 1)))
        self.session.trial = False
        self.assertTrue(self.session.drive(i, (1, 1)))
        self.assertEqual(self.motor.pwm_percent, 20)
        self.session.policy["pwm"] = 19
        self.session.tick()
        self.assertEqual(self.session.blocked, "車体アプリの停止条件")
        self.assertEqual(self.motor.motion, (0, 0))
        self.session.stop(i)
        self.now += .2
        self.session.policy["block"] = "F"
        self.assertFalse(self.session.drive(i, (25/100, 25/100)))
        self.session.policy.update(block="", pwm=100)
        self.assertFalse(self.session.renew(i))
        self.assertEqual(self.motor.motion, (0, 0))

    def test_disconnect_and_expiry_do_not_replay(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertTrue(self.session.drive(i, (25/100, 25/100)))
        self.assertEqual(self.motor.motion, (1, 1))
        self.now += LEASE + .01
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        j = self.session.open("pc")
        self.assertNotEqual(i, j)
        with self.assertRaises(ValueError):
            self.session.drive(i, (25/100, 25/100))
        self.assertFalse(self.session.drive(j, (25/100, 25/100)))

    def test_numeric_control_needs_fresh_video_and_keeps_limits_and_stop_timer(self):
        ident = self.session.open("pc")
        self.assertFalse(self.session.drive(ident, (25/100, 25/100)))
        self.fresh(ident)
        for invalid in (0, 101, 999, -1, "２５", "25", True, 25.5):
            with self.assertRaises(ValueError):
                self.session.drive(ident, (1, 1), limit=invalid)
            self.assertEqual(self.motor.motion, (0, 0))
        self.assertTrue(self.session.drive(ident, (25/100, 25/100), .2))
        self.assertEqual((self.motor.motion, self.motor.pwm_percent), ((1, 1), 15))
        self.now += .21
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.now += .2
        self.fresh(ident)
        self.distance = 1
        self.assertTrue(self.session.drive(ident, (1, 1)))
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))

    def test_held_turn_slows_on_stale_video_without_rearming_or_losing_ratio(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.distance, self.lines = 80, "00000"
        self.assertTrue(self.session.drive(i, (-.25, .5)))
        self.now += .55
        self.session.synchronize(i, self.session.serial)
        self.now += .12
        self.session.tick()
        self.assertEqual(self.session.control.wheel_outputs, (-12.5, 25))
        self.now += .37
        self.session.tick()
        self.assertEqual(self.session.control.wheel_outputs, (-7.5, 15))
        self.assertTrue(self.session.renew(i))
        self.fresh(i)
        self.assertEqual(self.session.control.wheel_outputs, (-7.5, 15))
        self.now += 1
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))

    def test_unsent_or_buffered_frame_does_not_rearm(self):
        ident = self.session.open("pc")
        self.session.publish(JPEG)
        number, at, _ = self.session.latest
        self.session.synchronize(ident, number)  # A guessed serial isn't a transmitted frame.
        self.assertFalse(self.session.drive(ident, (25/100, 25/100)))
        self.session.sent_frame(ident, number, at)
        self.now += .6
        self.session.synchronize(ident, number)
        self.now += .41
        self.session.publish(JPEG)  # The camera is active, but the displayed frame is old.
        self.assertFalse(self.session.fresh())
        self.assertTrue(self.session.drive(ident, (.25, .25)))
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))

    def test_renew_with_old_frame_crawls_but_never_restores_an_expired_hold(self):
        ident = self.session.open("pc")
        self.fresh(ident)
        self.assertTrue(self.session.drive(ident, (25/100, 25/100)))
        for _ in range(3):
            self.now += .4
            self.fresh(ident)
        self.assertTrue(self.session.renew(ident))
        for _ in range(5):
            self.now += HOLD_SECONDS / 5 + .01
            self.fresh(ident)
        self.assertEqual(self.motor.motion, (0,0))
        self.assertFalse(self.session.renew(ident))
        self.assertFalse(self.session.drive(ident, (25/100, 25/100)))
        self.session.stop(ident)
        self.now += .16
        self.fresh(ident)
        self.assertTrue(self.session.drive(ident, (25/100, 25/100)))
        self.now += .6
        self.session.synchronize(ident, 0)
        self.now += .41
        self.assertTrue(self.session.renew(ident))
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        self.session.stop(ident)
        self.assertFalse(self.session.renew(ident))
        self.assertEqual(self.motor.motion, (0,0))

    def test_plain_AP_rejected(self):
        with patch("serve.subprocess.check_output", return_value="\ttype AP\n"):
            with self.assertRaisesRegex(ValueError, "Wi-Fi Direct"):
                bound_address("wlan0")


class Standby(unittest.IsolatedAsyncioTestCase):
    async def test_wifi_capture_waits_for_display_of_the_exact_sent_frame(self):
        clock = lambda: 12.
        s = Session(Control(MockMotor(), clock=clock), clock=clock)
        ident = s.open("pc")
        s.video_attached = True
        requests = []

        async def frames(*, session):
            while True:
                requests.append(session.serial)
                yield clock(), JPEG

        with patch.object(serve, "camera_frames", frames):
            task = asyncio.create_task(serve.camera(s))
            try:
                await asyncio.wait_for(s.changed.wait(), 2)
                await asyncio.sleep(0)
                self.assertEqual(requests, [0])
                s.synchronize(ident, 1)  # 推測した番号は撮影枠を開けない。
                s.sent_frame(ident, 1, clock())
                s.synchronize(ident, 0)
                self.assertFalse(s.displayed.is_set())
                s.changed.clear()
                async with s.video_output:
                    s.synchronize(ident, 1)
                    for _ in range(4):
                        await asyncio.sleep(0)
                    # 表示通知が先に来ても、直前の送信処理が残っていれば撮影しない。
                    self.assertEqual(requests, [0])
                await asyncio.wait_for(s.changed.wait(), 2)
                self.assertEqual(requests, [0, 1])
                s.synchronize(ident, 1)
                self.assertFalse(s.displayed.is_set())
                self.assertEqual(s.shown, 1)
            finally:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
                s.end()

    async def test_only_active_session_pings_and_opens_camera(self):
        from unittest.mock import Mock
        from piecar_monitor import STANDBY
        lcd, sensors = Mock(), Mock()
        session = Session(Control(MockMotor()), clock=lambda: 10, lcd=lcd, sensors=sensors)
        with patch.object(serve.asyncio, "create_subprocess_exec") as launch:
            watch = asyncio.create_task(serve.watch(session))
            camera = asyncio.create_task(serve.camera(session))
            try:
                await asyncio.sleep(.03)
                session.open("pc", preparing=True)
                await asyncio.sleep(.03)
                lcd.submit.assert_called_with(STANDBY)
                sensors.update.assert_not_called()
                sensors.read.assert_not_called()
                launch.assert_not_called()
                session.suspended.update(("車載カメラ", "前方距離計"))
                session.ready()
                await asyncio.sleep(.04)
                sensors.update.assert_not_called()
                session.suspended.remove("前方距離計")
                await asyncio.sleep(.05)
                self.assertGreater(sensors.update.call_count, 0)
                session.end()
                count = sensors.update.call_count
                await asyncio.sleep(.12)
                self.assertEqual(sensors.update.call_count, count)
                launch.assert_not_called()
                lcd.submit.assert_called_with(STANDBY)
            finally:
                camera.cancel()
                watch.cancel()
                results = await asyncio.gather(camera, watch, return_exceptions=True)
                for result in results:
                    self.assertIsInstance(result, asyncio.CancelledError)


class TestWire(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        root = Path(cls.tmp.name)
        key, crt = root / "key", root / "cert"
        subprocess.run([find_openssl(), "req", "-new", "-x509", "-newkey", "rsa:2048", "-nodes",
                        "-days", "1", "-subj", "/CN=aidiy-piecar", "-addext", "subjectAltName=DNS:aidiy-piecar",
                        "-keyout", key, "-out", crt], check=True, capture_output=True)
        cls.server_tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        cls.server_tls.load_cert_chain(crt, key)
        cls.client_tls = ssl.create_default_context(cafile=str(crt))

    async def test_managed_controller_handoff_and_unauthenticated_timeout(self):
        # 同じローカル IP に見える二つの TLS クライアントでも認証と映像を混ぜない。
        token_b = "b" * 43
        second = {"照合値": sha256(token_b.encode()).hexdigest()}
        motor = MockMotor()
        args = SimpleNamespace(one_session=True, drive=False, no_camera=False, cert=Path(self.tmp.name) / "cert", port=0)
        start_server = asyncio.start_server
        loop = asyncio.get_running_loop()

        async def start(*args, **kwargs):
            srv = await start_server(*args, **kwargs)
            ready.set_result(srv.sockets[0].getsockname()[1])
            return srv

        async def dial(token, **params):
            reader, writer = await asyncio.open_connection("127.0.0.1", port, ssl=self.client_tls,
                                                           server_hostname="aidiy-piecar")
            self.addAsyncCleanup(self.finish, writer)
            writer.write(json.dumps(dict(WIRE, token=token, **params)).encode() + b"\n")
            await writer.drain()
            return await asyncio.wait_for(reader.readline(), 3), writer

        async def camera(_session):
            await asyncio.Event().wait()

        with patch.object(loop, "add_signal_handler"), patch("direct_radio.second_controller", return_value=second), \
             patch.object(serve, "camera", camera), \
             patch.object(asyncio, "start_server", start), patch.object(serve, "WAIT_CONTROL", .6):
            for owner, other in [(TOKEN, token_b), (token_b, TOKEN), (None, None)]:
                ready = loop.create_future()
                server = asyncio.create_task(serve.run(args, "127.0.0.1", self.server_tls, TOKEN,
                                                      Control(motor, lambda: Reading(15, "01010")), None))
                try:
                    port = await asyncio.wait_for(ready, 2)
                    if owner:
                        reply, ctrl = await dial(owner, role="control")
                        ident = json.loads(reply)["session"]
                        self.assertEqual((await dial(other, role="control"))[0], b"")
                        self.assertEqual((await dial(other, role="video", device="車載カメラ", session=ident))[0], b"")
                        self.assertFalse(server.done())
                        await self.finish(ctrl)
                    else:
                        self.assertEqual((await dial("unregistered", role="control"))[0], b"")
                    await asyncio.wait_for(server, 3)
                    self.assertEqual(motor.motion, (0, 0))
                finally:
                    if not server.done():
                        server.cancel()
                    await asyncio.gather(server, return_exceptions=True)

    async def test_real_tls_group_loss_cannot_stop_bluetooth_and_reverse_handoff(self):
        from direct_dual import RadioBridge, SharedSession
        from test_dual import connect, receiver
        motor = MockMotor()
        session = SharedSession(Control(motor, lambda: Reading(24, "01010")))
        args = SimpleNamespace(cert=Path(self.tmp.name) / "cert")
        bridge = RadioBridge(session, args, TOKEN, self.server_tls)
        loop = asyncio.get_running_loop()
        original = asyncio.start_server

        async def redirect(handler, ip, _port, **kwargs):
            server = await original(handler, ip, 0, **kwargs)
            listening.set_result(server.sockets[0].getsockname()[1])
            return server

        async def no_camera(_):
            await asyncio.Event().wait()

        with patch.object(serve, "bound_address", return_value="127.0.0.1"), \
             patch.object(serve, "camera", no_camera), patch.object(asyncio, "start_server", redirect):
            listening = loop.create_future()
            group = asyncio.create_task(bridge.listen("p2p-test", asyncio.Event()))
            port = await asyncio.wait_for(listening, 3)
            reader, pending = await asyncio.open_connection("127.0.0.1", port, ssl=self.client_tls,
                                                            server_hostname="aidiy-piecar")
            self.addAsyncCleanup(self.finish, pending)
            rx = receiver(session, args.cert)
            self.addAsyncCleanup(rx.close)
            await connect(rx)
            await asyncio.wait_for(group, 3)
            self.assertEqual(await reader.read(), b"")
            self.assertEqual(session.owner, "BT")
            self.assertTrue(rx.owns)
            await rx.close()
            session.release("BT")
            session.bt_stop = asyncio.Event()
            listening = loop.create_future()
            group = asyncio.create_task(bridge.listen("p2p-test", asyncio.Event()))
            port = await asyncio.wait_for(listening, 3)
            reader, writer = await asyncio.open_connection("127.0.0.1", port, ssl=self.client_tls,
                                                           server_hostname="aidiy-piecar")
            self.addAsyncCleanup(self.finish, writer)
            writer.write(json.dumps(dict(WIRE, token=TOKEN, role="control")).encode() + b"\n")
            self.assertIn("session", json.loads(await asyncio.wait_for(reader.readline(), 4)))
            self.assertEqual(session.owner, "Wi-Fi")
            self.assertTrue(session.bt_stop.is_set())
            await self.finish(writer)
            await asyncio.wait_for(group, 3)
            self.assertIsNone(session.owner)
            self.assertEqual(motor.motion, (0, 0))

    async def test_lost_wifi_peer_cannot_hold_the_group_or_block_bt_waiting_for_tls_close(self):
        # 映像・制御の切断時に相手がもう電波の届かない場所にいる場合を再現する。
        from direct_dual import RadioBridge, SharedSession
        motor = MockMotor()
        session = SharedSession(Control(motor, lambda: Reading(24, "00000")))
        args = SimpleNamespace(cert=Path(self.tmp.name) / "cert")
        bridge = RadioBridge(session, args, TOKEN, self.server_tls)
        listening = asyncio.get_running_loop().create_future()
        original = asyncio.start_server

        async def redirect(accept, ip, _port, **kwargs):
            server = await original(accept, ip, 0, **kwargs)
            listening.set_result(server.sockets[0].getsockname()[1])
            return server

        async def no_camera(_):
            await asyncio.Event().wait()

        with patch.object(serve, "bound_address", return_value="127.0.0.1"), \
             patch.object(serve, "camera", no_camera), patch.object(asyncio, "start_server", redirect):
            stop = asyncio.Event()
            group = asyncio.create_task(bridge.listen("p2p-test", stop))
            clients = []
            try:
                port = await asyncio.wait_for(listening, 2)
                reader, ctrl = await asyncio.open_connection("127.0.0.1", port, ssl=self.client_tls,
                                                            server_hostname="aidiy-piecar")
                clients.append(ctrl)
                ctrl.write(json.dumps(dict(WIRE, token=TOKEN, role="control")).encode() + b"\n")
                reply = json.loads(await asyncio.wait_for(reader.readline(), 4))
                self.assertIn("session", reply)
                self.assertEqual(session.owner, "Wi-Fi")
                self.assertFalse(session.available.is_set())
                _, video = await asyncio.open_connection("127.0.0.1", port, ssl=self.client_tls,
                                                         server_hostname="aidiy-piecar")
                clients.append(video)
                video.write(json.dumps(dict(WIRE, token=TOKEN, role="video", device="車載カメラ",
                                            session=reply["session"])).encode() + b"\n")
                await video.drain()
                # 以後は heartbeat も TLS close_notify への返答も届かない。
                for client in clients:
                    client.transport.pause_reading()
                await asyncio.wait_for(asyncio.shield(group), LEASE + 2)
                self.assertIsNone(session.owner)
                self.assertTrue(session.available.is_set())
                self.assertEqual(motor.motion, (0, 0))
                session.open("pc-b", transport="BT")
                session.release("BT")
            finally:
                for client in clients:
                    client.transport.abort()
                stop.set()
                await asyncio.wait_for(asyncio.gather(group, return_exceptions=True), 4)

    async def test_protocol_must_match_exactly_before_any_session_or_upload(self):
        motor = MockMotor()
        state = Session(Control(motor, lambda: Reading(15, "01010")))
        srv = await asyncio.start_server(handler(state, TOKEN), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]
        async with srv:
            for role in ("control", "video"):
                for info in ({}, dict(WIRE, version="0.10"), dict(WIRE, version="0.9.0"),
                             dict(WIRE, version=.1), dict(WIRE, protocol="other")):
                    reader, writer = await asyncio.open_connection("127.0.0.1", port,
                                        ssl=self.client_tls, server_hostname="aidiy-piecar")
                    try:
                        writer.write(json.dumps(dict(role=role, token=TOKEN, **info)).encode() + b"\n")
                        await writer.drain()
                        reply = json.loads(await asyncio.wait_for(reader.readline(), 1))
                        self.assertEqual(reply, {"error": "protocol"})
                        self.assertIsNone(state.id)
                        self.assertEqual(motor.motion, (0, 0))
                    finally:
                        await self.finish(writer)

    async def test_tls_control_and_independent_video(self):
        motor = MockMotor()
        state = Session(Control(motor, lambda: Reading(15, "01010")))
        events, closed = [], asyncio.Event()
        def report(stage):
            events.append(stage)
            if stage == "control closed":
                closed.set()
        srv = await asyncio.start_server(handler(state, TOKEN, report), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]

        async def dial():
            reader, writer = await asyncio.open_connection("127.0.0.1", port,
                        ssl=self.client_tls, server_hostname="aidiy-piecar")
            self.addAsyncCleanup(self.finish, writer)
            return reader, writer

        async def send(writer, value):
            writer.write(json.dumps(value).encode() + b"\n")
            await writer.drain()

        async with srv:
            for bad_token in ("wrong-first", "wrong-second"):
                bad, w = await dial()
                await send(w, {"role":"control", "token":bad_token})
                self.assertEqual(await asyncio.wait_for(bad.read(), 1), b"")
            self.assertIsNone(state.id)
            reader, control = await dial()
            await send(control, {"role":"control", "token":TOKEN, **WIRE})
            ident = json.loads(await reader.readline())["session"]
            vidread, vid = await dial()
            await send(vid, {"role":"video", "token":TOKEN, "session":ident, "device":"車載カメラ", **WIRE})
            state.publish(JPEG)
            number, size = struct.unpack(">II", await asyncio.wait_for(vidread.readexactly(8), 1))
            self.assertEqual(await vidread.readexactly(size), JPEG)
            await send(control, dict(id=1, method="listDevices"))
            self.assertEqual(json.loads(await reader.readline())["data"]["version"], VERSION)
            await send(control, dict(id=2, method="heartbeat", seen={"車載カメラ": number}))
            sync = json.loads(await reader.readline())["data"]["sync"]
            await send(control, dict(id=3, method="executeCommand", device="操縦部", command="操縦",
                                     params={"左輪推力": 1, "右輪推力": -1, "操縦秒数": 1.95}, sync=sync))
            self.assertEqual(json.loads(await reader.readline())["data"]["state"], "running")
            self.assertEqual(motor.motion, (1,-1))
            # The video socket can receive another image without acknowledging the previous image.
            state.publish(JPEG)
            second,size = struct.unpack(">II", await vidread.readexactly(8))
            self.assertGreater(second,number)
            self.assertEqual(await vidread.readexactly(size), JPEG)
            await send(control, dict(id=4, method="executeCommand", device="操縦部", command="停止", params={}))
            self.assertEqual(json.loads(await reader.readline())["data"], {})
            self.assertEqual(motor.motion,(0,0))
            # 同じ制御・映像接続を維持したままカメラだけ休止・再開する。
            await send(control, dict(id=5, method="listDevices", includeLifecycle=True))
            camera = json.loads(await reader.readline())["data"]["devices"]["車載カメラ"]
            self.assertTrue(camera["start"] and camera["stop"])
            await send(control, dict(id=6, method="stop", device="車載カメラ"))
            self.assertEqual(json.loads(await reader.readline())["data"]["devices"]["車載カメラ"]["result"], "OK")
            state.publish(JPEG)
            self.assertIsNone(state.latest)
            await send(control, dict(id=7, method="heartbeat", seen={"車載カメラ": second}))
            new_sync = json.loads(await reader.readline())["data"]["sync"]
            self.assertFalse(state.fresh())
            await send(control, dict(id=8, method="start", device="車載カメラ", sync=new_sync))
            self.assertEqual(json.loads(await reader.readline())["result"], "OK")
            self.assertEqual(state.id, ident)
            state.publish(JPEG)
            third, size = struct.unpack(">II", await asyncio.wait_for(vidread.readexactly(8), 1))
            self.assertEqual(third, second+1)
            self.assertEqual(await vidread.readexactly(size), JPEG)
            self.assertFalse(state.fresh())
            await send(control, dict(id=9, method="heartbeat", seen={"車載カメラ": third}))
            self.assertEqual(json.loads(await reader.readline())["result"], "OK")
            self.assertTrue(state.fresh())
            self.assertEqual(motor.motion, (0, 0))
            await self.finish(control)
            await asyncio.wait_for(closed.wait(), 3)
            self.assertIsNone(state.id)
            self.assertEqual(events, ["TLS connected", "token rejected", "TLS connected", "TLS connected",
                                      "control authenticated", "TLS connected",
                                      "video authenticated", "first frame sent", "frame acknowledged", "control closed"])

    @unittest.skipUnless(__import__("shutil").which("node"), "requires Node.js")
    async def test_video_face_metadata_without_module_authority_cannot_start_pilot(self):
        from io import BytesIO
        from PIL import Image
        import piecar_camera
        source = BytesIO()
        Image.new("RGB", (640, 400), "#303030").save(source, "JPEG")
        jpeg = source.getvalue()
        profile = Path(__file__).resolve().parents[1]
        model = (profile / "assets/pico/facefinder.bin").read_bytes()
        self.assertEqual(piecar_camera.FaceFinder(model).find(jpeg), piecar_camera.FACE_EMPTY)
        with self.assertRaises(ValueError):
            piecar_camera.FaceFinder(model[:-1] + bytes([model[-1] ^ 1]))
        motor = MockMotor()
        state = Session(Control(motor, lambda: Reading(115, "00000", 20)))
        srv = await asyncio.start_server(handler(state, TOKEN), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]
        cert = Path(self.tmp.name) / "cert"
        js = profile / "aidiy_piecar/remote/transport.cjs"
        program = """
const assert=require("node:assert/strict"), fs=require("node:fs");
const {openTransport}=require(process.argv[1]);
(async()=>{
 const t=await openTransport({remote:"127.0.0.1",local:"127.0.0.1"},
   {port:Number(process.argv[2]),ca:fs.readFileSync(process.argv[3]),token:"a".repeat(43),focused:()=>true});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 let frame, displayed, count=0;
 const timer=setInterval(()=>{
   const next=t.frame(frame?.id??0);
   if(next) { frame=next;displayed=t.acknowledge(frame.id);count++; }
 },20);
 try {
   for(let i=0;i<100 && !t.status().telemetry?.映像確認;i++) await wait(20);
   assert.equal(t.status().faces.enabled,false);
   assert.equal(await t.pilot(true),false);
   assert.equal(await t.follow(true),true);
   assert.equal(await t.gesture(false),true);
   for(let i=0;i<100 && !t.status().faces.ready;i++) await wait(20);
   assert.equal(frame?.face,null);
   assert.equal(displayed.enabled,false);
   assert.equal(displayed.ready,true);
   assert.equal(displayed.automatic,false);
   assert.equal(t.status().motion,"停止");
   assert.equal(t.status().pilotAvailable,false);
   assert.equal(await t.pilot(true),false);
   await wait(2200);
   assert.equal(t.status().faces.automatic,false,JSON.stringify(t.status()));
   assert.equal(await t.follow(false),true);
   assert.equal(t.status().faces.automatic,false);
   const before=count;
   await wait(500);
   assert.ok(count>before);
   assert.equal(frame.face,null);
   assert.equal(displayed.enabled,false);
   // 追従の事前選択では顔検出や操縦を始めない。操縦モジュールの権限も付与しない。
   assert.equal(displayed.ready,true);
   assert.equal(displayed.automatic,false);
   assert.equal(t.status().pilotAvailable,false);
   assert.equal(t.status().motion,"停止");
   assert.equal(await t.pilot(true),false);
 } finally {clearInterval(timer);t.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        pulses = []
        async def produce():
            running = False
            while True:
                state.publish(jpeg)
                state.tick()
                if motor.motion != (0, 0) and not running:
                    pulses.append(motor.motion)
                running = motor.motion != (0, 0)
                await asyncio.sleep(.035)

        async with srv:
            with patch.object(piecar_camera, "FaceFinder", side_effect=AssertionError("unexpected detector")) as detector:
                producer = asyncio.create_task(produce())
                try:
                    node = await asyncio.create_subprocess_exec("node", "-e", program, js, str(port), cert,
                                                              stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
                    try:
                        out, err = await asyncio.wait_for(node.communicate(), 14)
                        self.assertEqual(node.returncode, 0, (out, err))
                    finally:
                        if node.returncode is None:
                            node.kill()
                            await node.wait()
                    self.assertEqual(pulses, [])
                    detector.assert_not_called()
                    self.assertEqual(motor.motion, (0, 0))
                finally:
                    producer.cancel()
                    await asyncio.gather(producer, return_exceptions=True)

    @staticmethod
    async def finish(writer):
        writer.close()
        await writer.wait_closed()

    @unittest.skipUnless(__import__("shutil").which("node"), "requires Node.js")
    async def test_electron_transport_module_with_pi_server(self):
        motor = MockMotor()
        state = Session(Control(motor, lambda: Reading(28.25, "00000")))
        srv = await asyncio.start_server(handler(state, TOKEN), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]
        cert = Path(self.tmp.name) / "cert"
        js = Path(__file__).resolve().parents[1] / "aidiy_piecar/remote/transport.cjs"
        program = """
const assert=require("node:assert/strict"), fs=require("node:fs");
const {openTransport}=require(process.argv[1]);
(async()=>{
 const t=await openTransport({remote:"127.0.0.1",local:"127.0.0.1"},
   {port:Number(process.argv[2]),ca:fs.readFileSync(process.argv[3]),token:"a".repeat(43)});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const until=async (check,label,timeout=1800)=>{
   const end=performance.now()+timeout;
   while(performance.now()<end) {
     const value=check();
     if(value) return value;
     await wait(10);
   }
   assert.fail(label+" "+JSON.stringify(t.status()));
 };
 // 映像を表示し続ける PC を模擬する。操作自体は再送しない。
 let last=0, frames=0;
 const display=setInterval(()=>{
   const frame=t.frame(last);
   if(frame){last=frame.id;frames++;t.acknowledge(last);}
 },30);
 try {
   // 画像を表示しても、その画像を見た同期応答と状態取得がまだ揃っていない場合がある。
   // 操作可能な観測を待つ。発行する操縦指令は一度だけ。
   await until(()=>frames>=3 && t.status().telemetry?.映像確認 &&
     t.observe().候補.includes("操縦"),"初回の映像確認と操縦可能な観測");
   assert.equal(t.status().mode,"mock");
   assert.equal(t.status().telemetry.距離,28.25);
   assert.deepEqual(t.status().telemetry.ライン,[0,0,0,0,0]);
   const command=async(cmd,motion)=>{
     assert.equal(await t.command(cmd),true,JSON.stringify({cmd,status:t.status()}));
     await until(()=>t.status().motion===motion,motion);
   };
   await command({命令:"操縦",左輪推力:25/100,右輪推力:25/100,操縦秒数:1.95},"前進");
   await command({method:"renewAction"},"前進");
   await command({命令:"停止"},"停止");
   assert.equal(await t.command({method:"renewAction"}),false);
   const stoppedAt=last;
   await wait(160); // 停止後の休止 150 ms を確保
   const pilot=await until(()=>{
     const current=t.observe();
     return current.観測?.映像番号>stoppedAt && current.候補.includes("操縦") && current;
   },"停止後の新しい観測");
   assert.equal(pilot.観測.前方距離,28.25);
   assert.equal(pilot.観測.後方距離,null);
   assert.ok(pilot.候補.includes("操縦"));
   const move={命令:"操縦",操縦秒数:0.4,左輪推力:-0.5,右輪推力:-0.5};
   assert.equal(await pilot.実行(move),true);
   assert.equal(await pilot.実行(move),false);
   await until(()=>t.status().motion==="後退","時間指定の後退");
   assert.equal(t.status().telemetry.出力率,50);
   await until(()=>t.status().motion==="停止","時間指定の終了");
   // 正面からのカーブ、復帰前の切り返し、正面に復帰した後のカーブを区別する。
   for(const [left,right,label,angle,leftOutput,rightOutput,recenter] of [
     [.5,.45,"右折",3,50,45,false],
     [.45,.5,"左折",-3,13.5,15,false],
     [.45,.5,"左折",-3,45,50,true],
   ]) {
     const whenStopped=last;
     await wait(180);
     if(recenter) await until(()=>{
       const s=t.status().telemetry;
       return s?.角度===0 && !s.操縦連動 && s.距離===28.25;
     },"停止後の距離計の正面復帰",3500);
     const curve=await until(()=>{
       const current=t.observe();
       return current.観測?.映像番号>whenStopped && current.候補.includes("操縦") && current;
     },"カーブ前の観測");
     assert.equal(await curve.実行({命令:"操縦",左輪推力:left,右輪推力:right,操縦秒数:.45}),true);
     await until(()=>t.status().motion===label,label);
     const sample=t.status().telemetry;
     assert.equal(sample.操縦連動,true);
     assert.ok(Math.abs(sample.左輪出力率-leftOutput)<1e-9);
     assert.ok(Math.abs(sample.右輪出力率-rightOutput)<1e-9);
     await until(()=>t.status().motion==="停止","カーブの終了");
     await until(()=>t.status().telemetry?.角度===angle,"旋回方向への測距");
     assert.equal(t.status().telemetry.左輪出力率,0);
     assert.equal(t.status().telemetry.右輪出力率,0);
   }
   await command({命令:"全体停止"},"停止");
   await command({命令:"強制停止"},"停止");
   assert.equal(t.status().locked,true);
   await until(()=>t.status().telemetry?.強制停止中,"強制停止の確認");
   assert.equal(await t.command({命令:"操縦",左輪推力:-25/100,右輪推力:-25/100,操縦秒数:1.95}),false);
 } finally { clearInterval(display); t.close(); }
 const timing=t.syncTiming();
 assert.ok(timing.最大同期間隔ms>0 && timing.最大応答間隔ms>0);
 assert.equal(timing.ログ取得中,false);
 await wait(30);
 assert.deepEqual(t.syncTiming(),timing);
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        async def produce():
            while True:
                state.publish(JPEG)
                state.tick()
                await asyncio.sleep(.04)

        async with srv:
            p = asyncio.create_task(produce())
            try:
                node = await asyncio.create_subprocess_exec("node", "-e", program, js, str(port), cert,
                                                          stdout=asyncio.subprocess.PIPE,
                                                          stderr=asyncio.subprocess.PIPE)
                try:
                    out, err = await asyncio.wait_for(node.communicate(), 12)
                    self.assertEqual(node.returncode, 0, (out, err))
                    self.assertEqual(motor.motion, (0, 0))
                finally:
                    if node.returncode is None:
                        node.kill()
                        await node.wait()
            finally:
                p.cancel()
                await asyncio.gather(p,return_exceptions=True)

class TestInit(unittest.IsolatedAsyncioTestCase):
    async def test_init_is_opt_in_stops_and_drops_stale_sync_and_frames(self):
        from direct_methods import create_robot
        motor = MockMotor()
        session = Session(Control(motor, lambda: Reading(20, "01010")))
        ident = session.open("pc")
        robot = session.robot = create_robot(session, ident, None)
        async def send(method, **fields):
            send.seq += 1
            return await robot.handle(dict(id=send.seq, method=method, **fields))
        send.seq = 0

        original = await send("listDevices")
        self.assertNotIn("init", original["data"]["devices"]["操縦部"])
        session.publish(JPEG)
        serial = session.serial
        session.sent_frame(ident, serial, session.clock())
        beat = await send("heartbeat", seen={"車載カメラ": serial})
        key = beat["data"]["sync"]
        denied = await send("init", device="操縦部", sync=key)
        self.assertEqual(denied["error"]["code"], "UNKNOWN_METHOD")
        catalog = (await send("listDevices", includeInit=True))["data"]["devices"]
        self.assertEqual({name for name, info in catalog.items() if info.get("init")},
                         {"車体", "操縦部", "車載カメラ"})
        self.assertTrue(session.drive(ident, (25/100, 25/100)))
        reset = await send("init", device="車体", sync=key)
        self.assertEqual(reset["data"]["devices"], {name: dict(result="OK", message="")
                                                     for name in ("操縦部", "車載カメラ")})
        self.assertEqual(motor.motion, (0, 0))
        self.assertEqual(session.id, ident)
        self.assertIsNone(session.latest)
        self.assertFalse(session.fresh())
        denied = await send("init", device="車載カメラ", sync=key)
        self.assertEqual(denied["error"]["code"], "STALE_SYNC")
        key = (await send("heartbeat", seen={"車載カメラ": serial}))["data"]["sync"]
        self.assertFalse(session.fresh())
        self.assertEqual((await send("init", device="液晶", sync=key))["error"]["code"], "UNKNOWN_DEVICE")
        self.assertEqual((await send("init", device="車載カメラ", sync=key))["result"], "OK")
        self.assertEqual(session.camera_generation, 2)
        await send("executeCommand", device="車体", command="強制停止", params={})
        key = (await send("heartbeat"))["data"]["sync"]
        self.assertEqual((await send("init", device="操縦部", sync=key))["error"]["code"], "STOP_LOCKED")
        self.assertTrue(robot.locked)

    async def test_aggregate_mounted_devices_and_failure_lockout(self):
        from types import SimpleNamespace
        from direct_methods import create_robot
        order = []
        motor = MockMotor()
        class LCD:
            closed = False
            def submit(self, draw):
                order.append(("lcd", draw, motor.motion))
        def reset_distance():
            order.append(("distance", motor.motion))
            raise OSError("mock missing measurement")
        sensors = SimpleNamespace(reset_distance=reset_distance,
                                  read=lambda: Reading(20, "01010"))
        session = Session(Control(motor, sensors.read), require_video=False, sensors=sensors, lcd=LCD())
        ident = session.open("pc")
        robot = session.robot = create_robot(session, ident, None)
        self.assertTrue(session.drive(ident, (25/100, 25/100)))
        await robot.handle(dict(id=1, method="listDevices", includeInit=True))
        sync = (await robot.handle(dict(id=2, method="heartbeat")))["data"]["sync"]
        reply = await robot.handle(dict(id=3, method="init", device="車体", sync=sync))
        results = reply["data"]["devices"]
        self.assertEqual(list(results), ["操縦部", "前方距離計", "床面センサー", "液晶"])
        self.assertEqual(results["前方距離計"]["result"], "NG")
        self.assertEqual(results["床面センサー"]["result"], "OK")
        self.assertEqual(results["液晶"]["result"], "OK")
        self.assertEqual(order[-2:], [("distance", (0, 0)), ("lcd", None, (0, 0))])
        self.assertTrue(session.init_failed)
        self.assertFalse(session.can_drive(ident))

    async def test_trial_rejects_init_after_stopping_without_changing_trial(self):
        from direct_methods import create_robot
        motor = MockMotor()
        session = Session(Control(motor, lambda: Reading(20, "01010")), require_video=False)
        ident = session.open("pc")
        robot = session.robot = create_robot(session, ident, None)
        self.assertTrue(session.drive(ident, (25/100, 25/100)))
        session.trial = True
        await robot.handle(dict(id=1, method="listDevices", includeInit=True))
        sync = (await robot.handle(dict(id=2, method="heartbeat")))["data"]["sync"]
        reply = await robot.handle(dict(id=3, method="init", device="車体", sync=sync))
        self.assertEqual(reply["error"]["code"], "PRECONDITION")
        self.assertEqual(motor.motion, (0, 0))
        self.assertTrue(session.trial)
        self.assertFalse(session.init_failed)
        session.trial = False
        reply = await robot.handle(dict(id=4, method="init", device="車体", sync=sync))
        self.assertEqual(reply["error"]["code"], "STALE_SYNC")
