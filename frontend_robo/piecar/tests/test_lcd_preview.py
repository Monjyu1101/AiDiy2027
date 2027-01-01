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
from piecar_lcd import Display, MIC_BAR, PLAY_BAR, PREVIEW_AGE, _thumbnail, render, validate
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
    def test_autonomous_face_uses_two_independent_fixed_graphics_instead_of_the_camera(self):
        from piecar_lcd import COLORS
        def face(pair):
            return monitor("S38.50,00000#", "R", 5, "drive-v4", "Wi-Fi", [40]*64, [60]*64, pair)
        symbols = "⭕Xー➡⬅⬆⬇v^><"
        seen = set()
        for left in symbols:
            for right in symbols:
                draw = face(left + right)
                self.assertNotIn("v", [op[0] for op in draw])
                self.assertEqual([op[-1] for op in draw if op[0] == "t"][-4:], ["Wi-Fi", "自律", "右回転", "5%"])
                frame = render(draw)
                self.assertEqual(len(frame), 240*240*2)
                self.assertIn(PLAY_BAR, frame[180*480:])
                self.assertIn(MIC_BAR, frame[180*480:])
                seen.add(frame[46*480:178*480])
        self.assertEqual(len(seen), len(symbols)**2)
        self.assertEqual(render(face("xx")), render(face("XX")))
        # 瞳の暗部の中心。➡ は車体の右で、見る人からは画面の左。
        def centre(pair):
            frame = render(face(pair))
            points = [(x,y) for y in range(71,154) for x in range(32,93)
                      if ((x-62)/36)**2 + ((y-112)/48)**2 < 1 and color(frame,x,y) == COLORS[0]]
            return [sum(axis)/len(points) for axis in zip(*points)]
        x, y = centre("⭕⭕")
        self.assertLess(centre("➡⬅")[0], x-10)
        self.assertGreater(centre("⬅➡")[0], x+10)
        self.assertLess(centre("⬆⬆")[1], y-12)
        self.assertGreater(centre("⬇⬇")[1], y+12)
        self.assertEqual(render(face("^^"), bytes(96*60*2)), render(face("^^")))
        for bad in ("", "^", "^^^", "AB", "通常", "➡️⬅️", [], None):
            with self.assertRaises(ValueError):
                validate([["e", 0, 46, 240, 132, bad]])
        for extra in (["e", 0, 46, 240, 132, "^^"], ["v", 12, 49, 96, 60, 1]):
            with self.assertRaises(ValueError):
                validate(face("^^") + [extra])

    def setUp(self):
        self.draw = monitor("S38.50,00000#", "stop", 0, "drive-v4", "Wi-Fi")
        self.plain = render(self.draw)
        self.frames = Queue()

    @contextmanager
    def panel(self):
        yield self.frames.put

    def test_connection_stages_fit_the_panel_and_cannot_display_raw_details(self):
        from piecar_history import CONNECTION_STEPS
        from piecar_lcd import connection_frame
        for code, (index, title) in CONNECTION_STEPS.items():
            for transport in ("Wi-Fi", "BT"):
                for failed in (False, True):
                    draw = connection_frame(transport, code, failed, 196)
                    validate(draw)
                    words = [op[-1] for op in draw if op[0] == "t"]
                    self.assertIn(code, words)
                    self.assertIn(title, words)
                    header = next(op for op in draw if op[0] == "t" and op[2] < 30 and op[-1] == transport)
                    normal = monitor("S38.50,00000#", "stop", 0, "drive-v4", transport)
                    self.assertIn(header[:4] + [header[5]], [op[:4] + [op[5]] for op in normal if op[0] == "t"])
                    self.assertIn("接続失敗" if failed else "接続中", words)
                    self.assertEqual("CH196" in words, transport == "Wi-Fi")
                    self.assertEqual(draw[index - 6][-1], 5 if failed else 4)
                    self.assertEqual(len(render(draw)), 240*240*2)
        for args in (("Wi-Fi", "private"), ("private", "AUTH"), ("BT", "BT", 1)):
            with self.assertRaises(ValueError):
                connection_frame(*args)
        for channel in (-1, 0, True, 197, "private"):
            self.assertEqual(connection_frame("Wi-Fi", "GO", False, channel), connection_frame("Wi-Fi", "GO"))

    def test_display_log_follows_completed_transfers_and_suppresses_repeated_headers(self):
        from piecar_lcd import connection_frame
        events = Queue()
        lcd = Display(self.panel, on_display=lambda *args: events.put(args))
        try:
            for code in ("BT", "AUTH", "LOAD", "V4"):
                lcd.connection("BT", code)
                self.assertEqual(self.frames.get(timeout=2), render(connection_frame("BT", code)))
            self.assertEqual(events.get(timeout=2), ("BT", True))
            lcd.submit(monitor("S38.50,00000#", "stop", 0, "drive-v4", "BT"))
            self.frames.get(timeout=2)
            self.assertEqual(events.get(timeout=2), ("BT", False))
            lcd.submit(STANDBY)
            self.assertEqual(self.frames.get(timeout=2), render(STANDBY))
            lcd.connection("Wi-Fi", "GO")
            self.assertEqual(self.frames.get(timeout=2), render(connection_frame("Wi-Fi", "GO")))
            self.assertEqual(events.get(timeout=2), ("Wi-Fi", True))
            self.assertTrue(events.empty())
        finally:
            lcd.close()

    def test_replaced_frame_is_not_reported_as_displayed(self):
        from piecar_lcd import connection_frame
        events, started, release = Queue(), Event(), Event()

        def slow_render(draw, preview):
            started.set()
            release.wait(3)
            return render(draw, preview)

        with patch("piecar_lcd.render", side_effect=slow_render):
            lcd = Display(self.panel, on_display=lambda *args: events.put(args))
            try:
                lcd.connection("Wi-Fi", "GO")
                self.assertTrue(started.wait(2))
                lcd.connection("BT", "BT")
                release.set()
                self.assertEqual(self.frames.get(timeout=2), render(connection_frame("BT", "BT")))
                self.assertEqual(events.get(timeout=2), ("BT", True))
                self.assertTrue(events.empty())
            finally:
                release.set()
                lcd.close()

    def test_connection_error_stays_six_seconds_but_yields_to_new_session(self):
        from piecar_lcd import connection_frame
        with patch("piecar_lcd.monotonic", return_value=10.) as clock:
            lcd = Display(self.panel)
            try:
                lcd.connection("Wi-Fi", "WPS", True, 11)
                lcd.submit(STANDBY)
                self.assertEqual(self.frames.get(timeout=2), render(connection_frame("Wi-Fi", "WPS", True, 11)))
                lcd.camera(colors())
                self.assertIsNone(lcd.camera_frame)
                clock.return_value = 15.99
                lcd.submit(STANDBY)
                with self.assertRaises(Empty):
                    self.frames.get(timeout=.15)
                clock.return_value = 16.
                self.assertEqual(self.frames.get(timeout=2), render(STANDBY))
                lcd.connection("BT", "V4", True)
                self.assertEqual(self.frames.get(timeout=2), render(connection_frame("BT", "V4", True)))
                lcd.submit(self.draw)
                self.assertEqual(self.frames.get(timeout=2), self.plain)
            finally:
                lcd.close()

    def test_bt_and_wifi_stack_identical_audio_bars_behind_footer_text(self):
        levels = [255] * 64
        def screen(mic, speaker, transport="Wi-Fi", mode="drive-v4"):
            return render(monitor("S38.50,00000#", "stop", 0, mode, transport, mic, speaker))

        both = screen(levels, levels)
        self.assertEqual(both[:180 * 480], self.plain[:180 * 480])
        # 文字のない中央部分で、赤が下、シアンが上。別々なら同じ下端から伸びる。
        self.assertEqual(color(both, 122, 221), MIC_BAR)
        self.assertEqual(color(both, 122, 190), PLAY_BAR)
        self.assertEqual(color(screen(levels, None), 122, 221), MIC_BAR)
        self.assertEqual(color(screen(None, levels), 122, 221), PLAY_BAR)
        for y in range(180, 240):
            for x in range(240):
                if color(self.plain, x, y) != color(self.plain, 122, 190):
                    self.assertEqual(color(both, x, y), color(self.plain, x, y))
        for mic, speaker in ((levels, levels), (levels, None), (None, levels), (None, None)):
            bt = screen(mic, speaker, "BT")
            self.assertEqual(bt[:180*480], screen(None, None, "BT")[:180*480])
            self.assertEqual(bt[180*480:], screen(mic, speaker)[180*480:])
        for transport, mode in (("BT", "idle"), ("BT", "mock"), ("Wi-Fi", "mock"), ("Wi-Fi", "idle")):
            self.assertEqual(screen(levels, levels, transport, mode), screen(None, None, transport, mode))
        self.assertEqual(screen(None, None), self.plain)

    def test_speed_label_and_command_value_on_both_transports(self):
        for link in ("BT", "Wi-Fi"):
            for power in (0, 5, 10, 15, 25, 40, 80, 100):
                draw = monitor("S18.00,00000#", "F" if power else "stop", power, "drive-v4", link,
                               [255] * 64, [180] * 64)
                self.assertEqual([op[-1] for op in draw[-2:]], ["速度", f"{power}%"])
                self.assertEqual(len(render(draw)), 240 * 240 * 2)

    def test_meter_size_and_values_are_checked_before_rendering(self):
        graph = ["a", 0, 180, [255] * 64, None, 1]
        validate([graph])
        for index, bad in ((1, 1), (2, 170), (3, []), (3, [True]*64), (4, [-1]*64), (4, [256]*64)):
            op = graph.copy()
            op[index] = bad
            with self.assertRaises(ValueError):
                validate([op])
        with self.assertRaises(ValueError):
            validate([graph, graph])

    def test_only_camera_is_mirrored_on_both_transports_without_red_blue_swap(self):
        for size, label in (((640, 400), "Wi-Fi"), ((320, 200), "BT")):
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
