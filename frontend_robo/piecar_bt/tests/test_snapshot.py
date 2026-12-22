"""Camera and BLE page fixtures, with nothing connected to physical hardware."""
import asyncio
from io import BytesIO
from pathlib import Path
from random import Random
from struct import unpack
import sys
import unittest
from zlib import crc32

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "aidiy_piecar_bt/raspi"))

from PIL import Image
from piecar_camera import FAILED, IDLE, IDLE_TTL, JPEG_LIMIT, READY, SIZE, Snapshot, preview_jpeg

FAKE = b"\xff\xd8" + b"preview" * 805 + b"\xff\xd9"


class Camera(unittest.TestCase):
    def test_high_detail_color_image_retains_resolution_and_fits_budget(self):
        pixels = Random(22527).randbytes(640 * 400 * 3)
        source = BytesIO()
        Image.frombytes("RGB", (640, 400), pixels).save(source, "JPEG", quality=92)
        data = preview_jpeg(source.getvalue())
        self.assertGreater(len(data), 500)
        self.assertLessEqual(len(data), JPEG_LIMIT)
        with Image.open(BytesIO(data)) as decoded:
            decoded.load()
            self.assertEqual(decoded.mode, "RGB")
            self.assertEqual(decoded.size, SIZE)

    def test_invalid_jpeg_rejected(self):
        with self.assertRaises(ValueError):
            preview_jpeg(b"not a JPEG")


class Transfer(unittest.IsolatedAsyncioTestCase):
    async def test_pages_with_att_default_mtu_match_one_capture(self):
        captures = []
        async def capture():
            captures.append(True)
            return FAKE

        camera = Snapshot(lambda: True, capture)
        camera.start()
        await camera.task
        version, state, generation, size, checksum, page_limit = unpack("<BBIIIH", camera.metadata())
        self.assertEqual((version, state, size, checksum), (2, READY, len(FAKE), crc32(FAKE)))
        delivered = bytearray()
        while len(delivered) < size:
            offset = len(delivered)
            camera.select(generation, offset, page_limit)
            attr = bytearray()
            while True:
                payload = camera.data(len(attr))[:22]
                attr.extend(payload)
                if len(payload) < 22:
                    break
            self.assertEqual(unpack("<II", attr[:8]), (generation, offset))
            delivered.extend(attr[8:])
        self.assertEqual(delivered, FAKE)
        self.assertEqual(captures, [True])
        camera.clear()
        self.assertFalse(camera.busy)

    async def test_clearing_invalidates_old_generation(self):
        async def capture():
            return FAKE
        camera = Snapshot(lambda: True, capture)
        camera.start()
        await camera.task
        old_generation = camera.generation
        camera.clear()
        camera.start()
        await camera.task
        with self.assertRaises(IndexError):
            camera.select(old_generation, 0, 100)

    async def test_busy_moving_and_disconnect_clears_old_image(self):
        allowed = False
        started = asyncio.Event()
        async def capture():
            started.set()
            await asyncio.Event().wait()

        camera = Snapshot(lambda: allowed, capture)
        with self.assertRaises(BlockingIOError):
            camera.start()
        self.assertFalse(started.is_set())
        allowed = True
        camera.start()
        await started.wait()
        with self.assertRaises(BlockingIOError):
            camera.start()
        await camera.close()
        self.assertFalse(camera.busy)
        self.assertEqual(camera.phase, IDLE)
        with self.assertRaises(IndexError):
            camera.data(22)

    async def test_expiry_and_out_of_range(self):
        now = 10
        async def capture():
            return FAKE
        camera = Snapshot(lambda: True, capture, lambda: now)
        camera.start()
        await camera.task
        with self.assertRaises(IndexError):
            camera.select(camera.generation, len(FAKE), 20)
        camera.select(camera.generation, 0, 20)
        self.assertEqual(camera.data(28), b"")
        now += IDLE_TTL
        camera.drop_expired()
        self.assertIsNone(camera.frame)
        with self.assertRaises(IndexError):
            camera.data(22)

    async def test_capture_cannot_leave_motion_interlocked_after_failure(self):
        async def capture():
            raise FileNotFoundError("rpicam-still")
        camera = Snapshot(lambda: True, capture)
        camera.start()
        await camera.task
        self.assertFalse(camera.busy)
        self.assertEqual(camera.phase, FAILED)
        self.assertIsNone(camera.frame)
