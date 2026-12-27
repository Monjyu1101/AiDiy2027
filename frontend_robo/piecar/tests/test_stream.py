"""Bluetooth映像と走行の模擬試験。モーター・カメラ・無線を使わない。"""
import asyncio
from io import BytesIO
from pathlib import Path
from random import Random
from struct import pack, unpack
import sys
from time import monotonic
import unittest
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))
from PIL import Image
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dbus_next import Variant
from dbus_next.errors import DBusError
from piecar_gatt import Rx
from piecar_camera import Snapshot
from piecar_control import Control, MockMotor
from piecar_stream import LIVE_WIDTH, LIVE_HEIGHT, LOW_MTU_BUDGET, MAX_FRAME, LiveStream, compact_jpeg, packets


def fixture():
    original = BytesIO()
    Image.frombytes("RGB", (320,200), Random(45).randbytes(320*200*3)).save(original,"JPEG")
    return original.getvalue()


class Streaming(unittest.IsolatedAsyncioTestCase):
    def test_notification_payloads_fit_and_reassemble(self):
        for mtu, budget in [(23,LOW_MTU_BUDGET),(247,MAX_FRAME),(517,MAX_FRAME)]:
            jpeg = compact_jpeg(fixture(),budget)
            self.assertLessEqual(len(jpeg),budget)
            with Image.open(BytesIO(jpeg)) as decoded:
                self.assertLessEqual(decoded.width,LIVE_WIDTH)
                self.assertLessEqual(decoded.height,LIVE_HEIGHT)
                self.assertEqual(decoded.mode,"RGB")
            cipher = AESGCM(bytes(16))
            buf = b""
            for packet in packets(cipher,3,jpeg,mtu):
                self.assertLessEqual(len(packet),mtu - 3)
                tag, n, pos, size = unpack("<BIHH",packet[:9])
                self.assertEqual((tag,n,pos),(255,3,len(buf)))
                buf += packet[9:]
            self.assertEqual(len(buf),size)
            self.assertEqual(cipher.decrypt(buf[:12],buf[12:],pack("<I",3)),jpeg)

    async def test_live_transfer_and_motion_are_independent_watchdog_still_works(self):
        raw = fixture()
        async def source(queue):
            await queue.put((monotonic(),raw))
            await asyncio.Event().wait()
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
            send(b"\xf0"+bytes(16),"/other")
        send(b"?#")
        tx.send.assert_any_call(b"CI#")
        tx.send.assert_any_call(b"CJ#")
        send(b"V3#")
        send(b"GA25#")
        send(b"\xf0"+bytes(16))  # Start streaming while moving.
        self.assertEqual(motor.motion,(1,1))
        # Do not acknowledge the frame; renew the motor without an image.
        for _ in range(120):
            if live.ack:
                break
            await asyncio.sleep(0.005)
        self.assertIsNotNone(live.ack)
        live.preview.assert_called_with(raw)
        now[0]+=1
        send(b"H#"); send(b"R#")
        self.assertEqual(motor.motion,(1,1))
        send(b"\xf1")
        self.assertFalse(live.active)
        live.preview.assert_called_with(None)
        self.assertEqual(motor.motion,(1,1))
        send(b"\xf0"+bytes(16))
        self.assertTrue(live.active)
        now[0]+=1.0
        send(b"H#")
        now[0]+=.96
        rx.tick()
        self.assertEqual(motor.motion,(0,0))
        self.assertTrue(live.active)
        send(b"R#")
        self.assertEqual(motor.motion,(0,0))
        rx.update_peer(None)
        self.assertIsNone(control.session)
