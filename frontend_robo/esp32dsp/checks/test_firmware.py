# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""実機なしでUSB配布版のフォントを使い、JavaScriptと本体のC++を照合する。"""
from pathlib import Path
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
from esp32dsp.font_cache import embedded_font


@unittest.skipUnless(shutil.which("g++") and shutil.which("node"), "g++ と Node.js が必要です。")
class Firmware(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.out = Path(tmp.name)
        cls.font = cls.out / "display.bin"
        spec = json.loads((ROOT / "aidiy_esp32dsp/firmware/fonts.json").read_text(encoding="utf-8"))
        with zipfile.ZipFile(ROOT / "3_プログラムガイド/esp32dsp-USB.zip") as z:
            cls.font.write_bytes(embedded_font(z.read("esp32dsp.ino.bin"), spec["sha256"]))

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

    def test_compare_all_pixels(self):
        frames = self.out / "frames.dat"
        self.execute("node", CHECKS / "display.cjs", self.font, frames)
        self.execute(self.compile_test("display"), self.font, frames)

    def test_touch_and_game(self):
        self.execute(self.compile_test("touch"), self.font)
        for screen in ["menu", "corner", "center", "done", "retry", "game", "wave", "over"]:
            raw = (self.out / (screen + ".rgb565")).read_bytes()
            self.assertEqual(len(raw), 320 * 240 * 2)
            self.assertGreater(len(set(raw)), 4)


if __name__ == "__main__":
    unittest.main()
