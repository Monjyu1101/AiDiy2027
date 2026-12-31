"""Bluetooth映像と操縦の模擬試験。モーター・カメラ・無線を使わない。"""
import asyncio
from io import BytesIO
from pathlib import Path
from random import Random
from struct import pack, unpack
import sys
from threading import Event, get_ident
from time import monotonic
import unittest
from unittest.mock import AsyncMock, Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))
from PIL import Image
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dbus_next import Variant
from dbus_next.errors import DBusError
from piecar_gatt import Rx
from piecar_camera import Snapshot
from piecar_control import Control, MockMotor
from piecar_stream import (COLOR_SIZE, LIVE_WIDTH, LIVE_HEIGHT, LOW_MTU_BUDGET, MAX_FRAME, MONO_MAX_FRAME,
                           LiveStream, camera_frames, compact_jpeg, live_budget, packets)


def fixture():
    original = BytesIO()
    Image.frombytes("RGB", (320,200), Random(45).randbytes(320*200*3)).save(original,"JPEG")
    return original.getvalue()


class Streaming(unittest.IsolatedAsyncioTestCase):
    def test_notification_payloads_fit_and_reassemble(self):
        for mtu in (23, 32, 64, 247, 517):
            budget = live_budget(mtu, False)
            self.assertTrue(LOW_MTU_BUDGET <= budget <= MONO_MAX_FRAME)
            self.assertLessEqual(budget + 28, 4096)
            self.assertLessEqual(live_budget(mtu, True), MAX_FRAME)
            jpeg = compact_jpeg(fixture(),budget)
            self.assertLessEqual(len(jpeg),budget)
            with Image.open(BytesIO(jpeg)) as decoded:
                self.assertLessEqual(decoded.width,LIVE_WIDTH)
                self.assertLessEqual(decoded.height,LIVE_HEIGHT)
                self.assertEqual(decoded.mode,"L")
            cipher = AESGCM(bytes(16))
            buf = b""
            for packet in packets(cipher,3,jpeg,mtu):
                self.assertLessEqual(len(packet),mtu - 3)
                tag, n, pos, size = unpack("<BIHH",packet[:9])
                self.assertEqual((tag,n,pos),(255,3,len(buf)))
                buf += packet[9:]
            self.assertEqual(len(buf),size)
            self.assertEqual(cipher.decrypt(buf[:12],buf[12:],pack("<I",3)),jpeg)

    def test_mono_budget_buys_resolution_on_a_detailed_subject(self):
        self.assertEqual(live_budget(23, False), live_budget(23, True))
        self.assertEqual(live_budget(247, False), MONO_MAX_FRAME)
        raw = fixture()
        for mtu in (23, 247):
            mono = compact_jpeg(raw, live_budget(mtu, False))
            color = compact_jpeg(raw, live_budget(mtu, True), color=True)
            with Image.open(BytesIO(mono)) as high, Image.open(BytesIO(color)) as low:
                self.assertGreater(high.width, low.width)
                self.assertGreater(high.height, low.height)

    def test_native_grayscale_uses_four_times_the_color_pixels(self):
        raw = BytesIO()
        source = Image.new("RGB", (320, 200), "#c03020")
        source.paste("#1070d0", (160, 0, 320, 200))
        source.save(raw, "JPEG", quality=40)
        for color, size in [(False, (320, 200)), (True, (160, 100))]:
            with Image.open(BytesIO(compact_jpeg(raw.getvalue(), MAX_FRAME, color=color))) as decoded:
                self.assertEqual(decoded.size, size)
                self.assertEqual(decoded.mode, "RGB" if color else "L")
                self.assertNotEqual(decoded.getpixel((20, 20)), decoded.getpixel((size[0]-20, 20)))
            for cap in [LOW_MTU_BUDGET, MAX_FRAME]:
                data = compact_jpeg(fixture(), cap, color=color)
                self.assertLessEqual(len(data), cap)
                with Image.open(BytesIO(data)) as decoded:
                    self.assertEqual(decoded.mode, "RGB" if color else "L")
                    self.assertLessEqual(decoded.width, COLOR_SIZE[0] if color else LIVE_WIDTH)

    async def test_camera_captures_the_higher_resolution_before_encoding(self):
        raw = fixture()
        process = Mock(returncode=0, communicate=AsyncMock())
        process.stdin.drain = AsyncMock()
        process.stdout.readuntil = AsyncMock(return_value=raw)
        with patch("asyncio.create_subprocess_exec", return_value=process) as launch:
            source = camera_frames()
            self.assertEqual((await anext(source))[1], raw)
            await asyncio.sleep(0)
            process.stdin.write.assert_called_once_with(b"\n")
            self.assertEqual((await anext(source))[1], raw)
            self.assertEqual(process.stdin.write.call_count, 2)
            await source.aclose()
        args = launch.await_args.args
        self.assertEqual(args[0], "rpicam-still")
        self.assertIn("--keypress", args)
        self.assertEqual((args[args.index("--width")+1],args[args.index("--height")+1]), ("320","200"))
        process.communicate.assert_awaited_once()

    async def test_slow_camera_setup_leaves_the_gatt_control_loop_free(self):
        loop = asyncio.get_running_loop()
        main_thread = get_ident()
        started, release = asyncio.Event(), Event()
        def slow_setup(key):
            loop.call_soon_threadsafe(started.set)
            self.assertNotEqual(get_ident(), main_thread)
            self.assertTrue(release.wait(15))
            return AESGCM(key)
        tx, source = Mock(active=True), AsyncMock()
        # 通信期限は模擬時計で検証。ホストのスレッド起動待ちでは進めない。
        control = Control(MockMotor(), clock=lambda: 10.)
        live = LiveStream(tx, source=source)
        rx = Rx(control, tx, Snapshot(lambda: True), live=live)
        rx.update_peer("/pc")
        def send(value):
            rx.input(value, {"mtu": Variant("q", 23)})
        try:
            send(b"?#")
            send(b"V4#")
            with patch("piecar_stream._live_cipher", side_effect=slow_setup):
                send(b"\xf0\x00" + bytes(16))
                await asyncio.wait_for(started.wait(), 10)
                self.assertFalse(live.task.done())
                send(b"F,30,30#")
                send(b"KEEP#")
                self.assertEqual(control.motor.motion, (1, 1))
                send(b"STOP#")
                self.assertEqual(control.motor.motion, (0, 0))
                send(b"\xf1")
                release.set()
                await live.close()
            source.assert_not_called()
            self.assertFalse(any(call.args[0] == b"XJ#" for call in tx.send.call_args_list))
        finally:
            release.set()
            await live.close()

    async def test_camera_setup_failure_reports_image_error_only(self):
        tx, source = Mock(active=True), AsyncMock()
        live = LiveStream(tx, source=source)
        with patch("piecar_stream._live_cipher", side_effect=ImportError):
            live.start(bytes(16), 23)
            await live.task
        tx.send.assert_called_once_with(b"XJ#")
        source.assert_not_called()
        await live.close()

    async def test_live_transfer_and_motion_are_independent_watchdog_still_works(self):
        raw = fixture()
        captures = []
        async def source():
            while True:
                captures.append(monotonic())
                yield captures[-1], raw
        motor = MockMotor()
        now = [10.]
        control = Control(motor,clock=lambda:now[0])
        tx = Mock(active=True)
        live = LiveStream(tx,source=source)
        live.preview = Mock()
        self.addAsyncCleanup(live.close)
        rx = Rx(control, tx, Snapshot(lambda: True), live=live)
        rx.update_peer("/pc")
        def send(value,peer="/pc"):
            Rx.WriteValue.__wrapped__(rx,value,{"device":Variant("o",peer),"mtu":Variant("q",247)})
        with self.assertRaises(DBusError):
            send(b"\xf0\x00"+bytes(16),"/other")
        send(b"?#")
        tx.send.assert_any_call(b"CI#")
        tx.send.assert_any_call(b"CJ#")
        send(b"V4#")
        for bad in (b"\xf0"+bytes(16), b"\xf0\x02"+bytes(16), b"\xf0"):
            send(bad)
            tx.send.assert_called_with(b"XJ#")
            self.assertFalse(live.active)
        send(b"F,25,25#")
        send(b"\xf0\x00"+bytes(16))  # Start streaming while moving.
        self.assertEqual(motor.motion,(1,1))
        # Do not acknowledge the frame; renew the motor without an image.
        for _ in range(600):
            if live.ack:
                break
            await asyncio.sleep(0.005)
        self.assertIsNotNone(live.ack)
        self.assertEqual(len(captures), 1)
        self.assertIsNone(live.confirm(2))
        self.assertFalse(live.ack.is_set())
        send(b"PING" + pack("<I", 1) + b"#")
        self.assertEqual(control.image_at, captures[0])
        self.assertIsNone(live.confirm(1))
        for _ in range(500):
            if len(captures) > 1:
                break
            await asyncio.sleep(.005)
        self.assertEqual(len(captures), 2)
        live.preview.assert_called_with(raw)
        now[0]+=1
        send(b"PING#"); send(b"KEEP#")
        self.assertEqual(motor.motion,(1,1))
        send(b"\xf1")
        self.assertFalse(live.active)
        live.preview.assert_called_with(None)
        self.assertEqual(motor.motion,(1,1))
        send(b"\xf0\x01"+bytes(16))
        self.assertTrue(live.active)
        now[0]+=1.0
        send(b"PING#")
        now[0]+=.96
        rx.tick()
        self.assertEqual(motor.motion,(0,0))
        self.assertTrue(live.active)
        send(b"KEEP#")
        self.assertEqual(motor.motion,(0,0))
        rx.update_peer(None)
        self.assertIsNone(control.session)
