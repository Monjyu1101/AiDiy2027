"""SPI 実機を使わず、カメラ枠と操作表示を RGB565 の転送データまで検査する。"""
from contextlib import contextmanager
from io import BytesIO
from pathlib import Path
from queue import Empty, Queue
import sys
from threading import Event
import unittest
from unittest.mock import patch

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))
from piecar_lcd import Display, PREVIEW_AGE, _thumbnail, render, validate
from piecar_monitor import STANDBY, monitor


def colors(size=(640, 400)):
    image = Image.new("RGB", size, "red")
    half_w, half_h = size[0] // 2, size[1] // 2
    image.paste("blue", (half_w, 0, size[0], half_h))
    image.paste("lime", (0, half_h, half_w, size[1]))
    image.paste("yellow", (half_w, half_h, *size))
    result = BytesIO()
    image.save(result, format="JPEG", quality=90)
    return result.getvalue()


def color(frame, x, y):
    offset = (240 * y + x) * 2
    return frame[offset:offset + 2]


class CameraPanel(unittest.TestCase):
    def setUp(self):
        self.draw = monitor("S38.50,00000#", "stop", 0, "drive-v4", "Wi-Fi")
        self.plain = render(self.draw)
        self.frames = Queue()

    @contextmanager
    def panel(self):
        yield self.frames.put

    def test_only_camera_is_mirrored_on_both_transports_without_red_blue_swap(self):
        for size, label in (((640, 400), "Wi-Fi"), ((160, 100), "BT")):
            jpeg = colors(size)
            pixels = _thumbnail(jpeg)
            with Image.open(BytesIO(jpeg)) as original:
                self.assertGreater(original.getpixel((10, 10))[0], 245)
                self.assertGreater(original.getpixel((size[0] - 10, 10))[2], 245)
            for distance, value in (("--", "--"), ("0.01", "0.0"), ("38.50", "38.5"),
                                    ("99.94", "99.9"), ("125.5", "126"), ("1200.00", "999")):
                draw = monitor("S" + distance + ",11111#", "R", 100, "drive-v4", label)
                self.assertIn(["v", 12, 49, 96, 60, 1], draw)
                text = next(op for op in draw if op[-1] == value)
                self.assertGreater(text[1], 108)
                unit = next(op for op in draw if op[-1] == "cm")
                self.assertEqual(unit[1] + (len(unit[-1]) * 6 - 1) * unit[3], 228)
                self.assertGreaterEqual(unit[2], text[2] + 7 * text[3])
                self.assertLessEqual(text[1] + (len(value) * 6 - 1) * text[3], 228)
                frame = render(draw, pixels)
                # 左上・右上・左下・右下。上下と RGB 順は保ち、横だけを反転。
                self.assertEqual(color(frame, 19, 60), b"\x00\x1f")
                self.assertEqual(color(frame, 99, 60), b"\xf8\x00")
                self.assertEqual(color(frame, 19, 95), b"\xff\xe0")
                self.assertEqual(color(frame, 99, 95), b"\x07\xe0")
                # 枠外の表示は有効な画像の有無にかかわらず一致する。
                base = render(draw)
                self.assertEqual(frame[:49 * 480], base[:49 * 480])
                self.assertEqual(frame[109 * 480:], base[109 * 480:])
                for y in range(49, 109):
                    begin = y * 480
                    self.assertEqual(frame[begin:begin + 24], base[begin:begin + 24])
                    self.assertEqual(frame[begin + 216:begin + 480], base[begin + 216:begin + 480])

    def test_bad_frame_is_blank_and_scripts_cannot_supply_an_image_or_other_sizes(self):
        for bad in (None, b"", b"\xff\xd8bad\xff\xd9", colors((800, 500)), colors((64, 64))):
            self.assertIsNone(_thumbnail(bad))
            self.assertEqual(render(self.draw, _thumbnail(bad)), self.plain)
        view = ["v", 12, 49, 96, 60, 1]
        for invalid in ([view, view], [view + ["payload"]], [["v", 0, 0, 95, 60, 0]],
                        [["v", 145, 0, 96, 60, 0]], [["v", 0, 0, 96, 60, -1]]):
            with self.assertRaises(ValueError):
                validate(invalid)
        with self.assertRaises(ValueError):
            render(self.draw, b"too small")
        self.assertEqual(render(STANDBY, _thumbnail(colors())), render(STANDBY))

    def test_new_video_refreshes_static_instruments_and_expires_without_stale_pixels(self):
        jpeg = colors()
        with patch("piecar_lcd.monotonic", return_value=10.) as clock:
            lcd = Display(self.panel)
            try:
                lcd.submit(self.draw)
                self.assertEqual(self.frames.get(timeout=2), self.plain)
                lcd.camera(jpeg)
                self.assertEqual(self.frames.get(timeout=2), render(self.draw, _thumbnail(jpeg)))
                clock.return_value += PREVIEW_AGE + .01
                lcd.submit(self.draw)
                self.assertEqual(self.frames.get(timeout=2), self.plain)
                lcd.camera(jpeg)
                lcd.submit(self.draw)
                self.assertNotEqual(self.frames.get(timeout=2), self.plain)
                lcd.camera(None)
                self.assertEqual(self.frames.get(timeout=2), self.plain)
                lcd.submit(STANDBY)
                self.assertEqual(self.frames.get(timeout=2), render(STANDBY))
                lcd.camera(jpeg)
                self.assertIsNone(lcd.camera_frame)
                with self.assertRaises(Empty):
                    self.frames.get(timeout=.15)
            finally:
                lcd.close()

    def test_disconnect_during_decode_drops_pending_image(self):
        started, release = Event(), Event()

        def delayed(jpeg):
            started.set()
            release.wait(2)
            return _thumbnail(jpeg)

        with patch("piecar_lcd._thumbnail", side_effect=delayed):
            lcd = Display(self.panel)
            try:
                lcd.submit(self.draw)
                self.assertEqual(self.frames.get(timeout=2), self.plain)
                lcd.camera(colors())
                self.assertTrue(started.wait(2))
                lcd.submit(STANDBY)
                release.set()
                self.assertEqual(self.frames.get(timeout=2), render(STANDBY))
                self.assertIsNone(lcd.camera_frame)
            finally:
                release.set()
                lcd.close()
