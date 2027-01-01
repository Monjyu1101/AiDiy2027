"""追跡の実画像試験と遅い検出の扱い。実機、個人の写真、ネットワークは使わない。"""
import asyncio
import ctypes
from io import BytesIO
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
from threading import Event
import unittest
from unittest.mock import patch

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "raspi"))
import piecar_camera as camera
from piecar_devices import remote_defaults, state_board

MODEL = (ROOT.parent / "esp32dsp/aidiy_esp32dsp/firmware/assets/facefinder.bin").read_bytes()
CC = shutil.which("clang.exe") if sys.platform == "win32" else shutil.which("cc")


def jpeg(image):
    data = BytesIO()
    image.save(data, format="JPEG", quality=70)
    return data.getvalue()


class Detection(unittest.TestCase):
    def test_invalid_model_never_runs_native_preparation_and_fallback_works(self):
        with patch.object(camera, "_native_scan", return_value=None) as prepare:
            with self.assertRaises(ValueError):
                camera.FaceFinder(MODEL[:-1])
            prepare.assert_not_called()
            detector = camera.FaceFinder(MODEL)
            self.assertEqual(detector.find(jpeg(Image.new("RGB", (640, 400)))), camera.FACE_EMPTY)

    @unittest.skipUnless(CC, "optional native scanner test requires C compiler")
    def test_native_model_distinguishes_position_scale_red_cast_and_multiple_faces(self):
        try:
            from matplotlib import get_data_path
        except ImportError:
            self.skipTest("test portrait is part of matplotlib sample_data")
        path = Path(get_data_path()) / "sample_data/grace_hopper.jpg"
        if not path.is_file():
            self.skipTest("test portrait missing")
        with Image.open(path) as image:
            reference = image.convert("RGB")

        def portrait(width, x=0, red=False, canvas=640):
            frame = Image.new("RGB", (canvas, 400), (82, 82, 82))
            face = reference.resize((width, round(width * reference.height / reference.width)))
            if red:
                r, g, b = face.split()
                face = Image.merge("RGB", (r.point(lambda v: min(255, v * 1.2)),
                                            g.point(lambda v: v * .40), b.point(lambda v: v * .53)))
            frame.paste(face, ((canvas-width)//2+x, round((400-face.height*.59)/2)))
            return frame

        with tempfile.TemporaryDirectory() as root:
            target = Path(root) / ("scanner.dll" if sys.platform == "win32" else "scanner.so")
            subprocess.run([CC, "-std=c11", "-O3", "-Wall", "-Wextra", "-Werror", "-shared",
                            *([] if sys.platform == "win32" else ["-fPIC"]), "-x", "c", "-o", str(target), "-"],
                           input=camera._SCANNER.encode("ascii"), check=True, timeout=20)
            dll = ctypes.CDLL(str(target))
            try:
                native = camera._scanner(dll)
                with self.assertRaises(ValueError):
                    native(b"short", MODEL)
                with patch.object(camera, "_native_scan", return_value=native):
                    detector = camera.FaceFinder(MODEL)
                self.assertEqual(detector.find(jpeg(Image.new("L", (640, 400), 77))), camera.FACE_EMPTY)
                for w, x in [(180, 0), (350, 0), (610, 0), (420, -180), (420, 185)]:
                    with self.subTest(width=w, x=x):
                        result = detector.find(jpeg(portrait(w, x, red=True)))
                        count, left, top, width, height = result
                        self.assertEqual(count, 1)
                        self.assertTrue(0 <= left < left+width <= 10000 and 0 <= top < top+height <= 10000)
                        self.assertAlmostEqual((left + width/2) / 10000, .5 + x/640, delta=.055)
                pair = Image.new("RGB", (640, 400))
                for x in (0, 320):
                    pair.paste(portrait(270, canvas=320), (x, 0))
                self.assertEqual(detector.find(jpeg(pair))[0], 2)
            finally:
                if sys.platform == "win32":
                    import _ctypes
                    _ctypes.FreeLibrary(dll._handle)


class LateFrames(unittest.IsolatedAsyncioTestCase):
    def stream(self):
        stream = camera.VideoFaces(state_board(lambda: 5, remote=True))
        stream.configure(dict(remote_defaults(), 自律操縦=True, 顔追従=True))
        return stream

    async def test_only_running_follow_uses_detector_and_inflight_model_cannot_reenable_it(self):
        stream = self.stream()
        first = stream.settings
        self.assertEqual(stream.configure(first), first)
        reader = asyncio.StreamReader()
        writer = unittest.mock.Mock()
        task = asyncio.create_task(stream.receive(reader, writer))
        try:
            with patch.object(camera, "FaceFinder", side_effect=AssertionError("stale model")):
                reader.feed_data(struct.pack(">I", first["切替番号"]) + MODEL[:50])
                await asyncio.sleep(0)
                off = stream.configure(dict(first, 顔追従=False, ジェスチャー操作=True))
                self.assertFalse(off["画像認識"])
                reader.feed_data(MODEL[50:])
                reader.feed_eof()
                await asyncio.wait_for(task, 1)
                self.assertIsNone(stream.detector)
                meta = await stream.metadata(b"gesture", 5, lambda: 5)
                self.assertEqual(struct.unpack(">I6H", meta), (off["切替番号"], 4, 0, 0, 0, 0, 0))
                for settings in (dict(first, 自律操縦=False), dict(first, 顔追従=False, 音声解析="AI自律")):
                    self.assertFalse(stream.configure(settings)["画像認識"])
                    self.assertEqual(await stream.metadata(b"off", 5, lambda: 5), b"")
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    async def test_slow_image_cannot_disable_tracking_or_supply_box_for_a_new_frame(self):
        hold = Event()
        calls = []

        class Detector:
            scan = True

            def find(self, jpeg):
                calls.append(jpeg)
                if jpeg == b"slow":
                    hold.wait(2)
                    return (1, 3000, 3000, 1000, 1600)
                return camera.FACE_EMPTY

        stream = self.stream()
        stream.detector = Detector()
        clock = lambda: 5
        try:
            self.assertEqual(await stream.metadata(b"slow", 5, clock), b"")
            self.assertEqual(await stream.metadata(b"waiting", 5, clock), b"")
            self.assertEqual(calls, [b"slow"])
        finally:
            hold.set()
        await asyncio.wait_for(stream.pending, 1)
        self.assertFalse(stream.failed)
        current = await stream.metadata(b"fresh", 5, clock)
        self.assertEqual(struct.unpack(">I6H", current), (stream.serial, *camera.FACE_EMPTY, 0))
        self.assertEqual(await stream.metadata(b"stale", 4, clock), b"")
        self.assertFalse(stream.failed)

    async def test_switch_during_detection_drops_old_generation(self):
        stream = self.stream()
        began = Event()
        release = Event()

        class Detector:
            def find(self, _):
                began.set()
                release.wait(2)
                return camera.FACE_EMPTY

        stream.serial, stream.detector = 1, Detector()
        pending = asyncio.create_task(stream.metadata(b"old", 0, lambda: 0))
        try:
            self.assertTrue(await asyncio.to_thread(began.wait, 1))
            stream.configure(remote_defaults())
        finally:
            release.set()
        self.assertIsNone(await pending)
        self.assertEqual(await stream.metadata(b"off", 0, lambda: 0), b"")
