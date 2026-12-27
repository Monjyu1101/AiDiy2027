# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""実機なしで同梱フォントを使い、JavaScriptと本体のC++を照合する。"""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

CHECKS = Path(__file__).resolve().parent
ROOT = CHECKS.parent
sys.path.insert(0, str(ROOT.parent))


@unittest.skipUnless(shutil.which("g++") and shutil.which("node"), "g++ と Node.js が必要です。")
class Firmware(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.out = Path(tmp.name)
        spec = json.loads((ROOT / "aidiy_esp32dsp/firmware/fonts.json").read_text(encoding="utf-8"))
        cls.font = ROOT.parent / "fonts" / spec["bitmap"]
        cls.ui_font = ROOT / "aidiy_esp32dsp/firmware/assets/ui-font-v1.bin"

    def execute(self, *args):
        result = subprocess.run(args, cwd=self.out, timeout=180, capture_output=True)
        self.assertEqual(result.returncode, 0, (result.stderr + result.stdout).decode("utf-8", "replace"))

    def compile_test(self, name):
        exe = self.out / (name + ".exe")
        self.execute("g++", "-std=c++11", "-Wall", "-Wextra", "-Werror", "-O1",
                     CHECKS / (name + ".cpp"), "-o", exe)
        return exe

    def test_receiver(self):
        self.execute(self.compile_test("receiver"))

    def test_device_logs_round_trip_to_shared_jsonl(self):
        result = subprocess.run([self.compile_test("device_logs")], cwd=self.out, capture_output=True,
                                check=True, timeout=20)
        # 本体 C++ が出力したページを実際の PC 側共通コードで照合する。
        js = """
const assert=require("node:assert/strict"), logs=require(process.argv[1])
const pages=require("node:fs").readFileSync(0,"utf8").trim().split(/\\r?\\n/).map(JSON.parse)
;(async()=>{
 const first=await logs.collect(async page=>pages[page-1])
 assert.equal(first.length,4)
 assert.equal(first[0].時刻,"2026-12-25T18:14:59.750+09:00")
 assert.equal(first[0].時刻補正,true)
 assert.equal(first[2].時刻,"2026-12-25T18:15:00.000+09:00")
 assert.equal(first[2].機器名,"本体")
 assert.equal(first[2].イベント,"接続初期化")
 assert.equal(first[3].イベント,"表示完了")
 process.stdout.write(logs.jsonl(first))
 const second=await logs.collect(async page=>pages[page+1])
 assert.equal(second.length,24)
 assert.deepEqual(first[0],second[0])
 assert.deepEqual(first[2],second[1])
 assert.equal(second[2].起動秒,1.108)
 assert.ok(second.slice(2).every(row=>row.レベル==="WARNING"&&row.時刻.endsWith("-03:30")))
 assert.equal(logs.jsonl(second).trimEnd().split("\\n").length,24)
})().catch(e=>{console.error(e);process.exitCode=1})
"""
        output = subprocess.run(["node", "-e", js, ROOT.parent / "protocol" / "robo_logs.js"],
                                input=result.stdout, capture_output=True, timeout=20)
        self.assertEqual(output.returncode, 0, output.stderr.decode("utf-8", "replace"))
        saved = self.out / "ESP32DSP.jsonl"
        saved.write_bytes(output.stdout)
        lookup = subprocess.run([sys.executable, "-B", "-X", "utf8", ROOT.parent / "protocol/検証/接続ログ.py",
                                 saved, "--接続", "12/25 18:15", "--秒", "1"],
                                capture_output=True, check=True, encoding="utf-8", timeout=10)
        rows = [json.loads(line) for line in lookup.stdout.splitlines() if line.startswith("{")]
        self.assertEqual([row["イベント"] for row in rows], ["起動", "接続", "接続初期化"])

    def test_compare_all_pixels(self):
        frames = self.out / "frames.dat"
        self.execute("node", CHECKS / "display.cjs", self.font, frames)
        self.execute(self.compile_test("display"), self.font, frames)

    def test_image_rows_during_transfer(self):
        packets = self.out / "progressive.dat"
        self.execute("node", CHECKS / "progressive.cjs", packets)
        self.execute(self.compile_test("progressive"), packets)

    def test_boot_screen(self):
        icon = ROOT / "aidiy_esp32dsp/firmware/assets/AiDiy_6464.rgb565"
        self.execute(self.compile_test("boot"), self.ui_font, icon)
        raw = (self.out / "boot.rgb565").read_bytes()
        self.assertEqual(len(raw), 320 * 240 * 2)

        def row(x, y, width):
            pos = 2 * (y * 320 + x)
            return raw[pos:pos + width * 2]

        self.assertEqual(b"".join(row(56, y, 64) for y in range(59, 123)), icon.read_bytes())
        # SDの枚数・未検出を更新する3帯はQR・URL・アイコンを変更しない。
        for variant, color in (("photos", 0x555f), ("no-card", 0xfe67)):
            screen = (self.out / ("boot-" + variant + ".rgb565")).read_bytes()
            self.assertEqual(len(screen), len(raw))
            self.assertEqual(screen[:152*640], raw[:152*640])
            self.assertEqual(screen[176*640:], raw[176*640:])
            self.assertIn(color.to_bytes(2, "little"), screen[152*640:176*640])
            for y in range(152, 176):
                self.assertEqual(screen[y*640+360:(y+1)*640], row(180, y, 140))
        # Bluetooth ready の文字色は青緑 (0x4f5b)。パネル側の色順変更で元データを変えない。
        ready = b"".join(row(0, y, 180) for y in range(132, 158))
        self.assertIn((0x5b, 0x4f), set(zip(ready[::2], ready[1::2])))
        # タイトル・URL・タッチ案内の縁に中間色があること。
        for top, bottom in [(0, 42), (173, 204), (207, 240)]:
            area = raw[top * 640:bottom * 640]
            self.assertEqual(len(set(zip(area[::2], area[1::2]))), 16)
        # QRの各セルは3×3の白または黒。外周4セルはすべて白。
        matrix = bytearray()
        for y in range(37):
            for x in range(37):
                cell = b"".join(row(188 + x * 3, 53 + y * 3 + dy, 3) for dy in range(3))
                self.assertIn(cell, (b"\xff" * 18, b"\0" * 18))
                if x < 4 or x >= 33 or y < 4 or y >= 33:
                    self.assertEqual(cell, b"\xff" * 18)
                else:
                    matrix.append(int(cell[0] == 0))
        # 320×240の描画結果から https://github.com/Monjyu1101/AiDiy2027 を復号したシンボル。
        self.assertEqual(hashlib.sha256(matrix).hexdigest(),
                         "6ffeae9ad5212d6ce3a5eea6347b0d7d5a631347f10db1609449b94e72af6cd7")

    def test_desk_tools_and_games(self):
        self.execute(self.compile_test("desk"))

    def test_touch_and_game(self):
        with zipfile.ZipFile(ROOT / "3_プログラムガイド/esp32dsp-USB.zip") as package:
            app = package.read("esp32dsp.ino.bin")
        from esp32dsp import font_pack
        packed = font_pack.check_image(app, self.font.read_bytes())
        self.execute(self.compile_test("touch"), self.ui_font, str(len(app)), str(packed))
        for screen in ["menu", "last", "calc", "calc-zero", "presence", "present", "away", "trip",
                       "meeting", "break", "off", "note", "erase", "timer", "watch",
                       "timeup", "info", "games", "game", "mole", "mole-hit", "bricks",
                       "connected", "corner", "center", "done", "retry", "wave", "over"]:
            raw = (self.out / (screen + ".rgb565")).read_bytes()
            self.assertEqual(len(raw), 320 * 240 * 2)
            self.assertGreater(len(set(raw)), 4)
        # 6択からどれを選んでも、左上のメニューと右下の文字案内だけを残す。
        selector = (self.out / "presence.rgb565").read_bytes()
        blank = b"\x63\x08"
        self.assertNotEqual(selector[40 * 640:130 * 640], blank * (90 * 320))
        states = {"present": 0x4f5b, "away": 0xfe67, "trip": 0x555f,
                  "meeting": 0xb43f, "break": 0x67df, "off": 0xfb6a}
        for name, color in states.items():
            with self.subTest(state=name):
                sign = (self.out / (name + ".rgb565")).read_bytes()
                self.assertEqual(sign[:40 * 640], selector[:40 * 640])
                self.assertIn(color.to_bytes(2, "little"), sign[60 * 640:180 * 640])
                self.assertEqual(sign[184 * 640:212 * 640], blank * (28 * 320))
                hint = sign[212 * 640:]
                self.assertIn(b"\x36\x9d", hint)
                for row in range(28):
                    self.assertEqual(hint[row * 640:row * 640 + 480], blank * 240)
        # 色名ラベルの外で原色と選択ボタンの地色を確認する。
        for name, bgr in [("info", True), ("info-rgb", False)]:
            data = (self.out / (name + ".rgb565")).read_bytes()
            def pixel(x, y):
                i = (y * 320 + x) * 2
                return int.from_bytes(data[i:i + 2], "little")
            self.assertEqual([pixel(x, 210) for x in (13, 51, 89)], [0xf800, 0x07e0, 0x001f])
            self.assertEqual(pixel(187, 208) == 0xffff, bgr)
            self.assertEqual(pixel(257, 208) == 0xffff, not bgr)


if __name__ == "__main__":
    unittest.main()
