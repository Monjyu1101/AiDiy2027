# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT.parent / "fonts"
MANIFEST = ROOT / "aidiy_esp32dsp/firmware/fonts.json"
sys.path.insert(0, str(ROOT.parent))
from esp32dsp import tools


class FontAssets(unittest.TestCase):
    def test_bundled_fonts_and_bitmap_match_manifest_and_existing_usb_release(self):
        spec = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertEqual(len(spec["fonts"]), 3)
        manifest, bitmap = tools.firmware_font(ROOT)
        self.assertEqual((manifest, bitmap), (MANIFEST, FONTS / spec["bitmap"]))
        data = bitmap.read_bytes()
        with zipfile.ZipFile(ROOT / "3_プログラムガイド/esp32dsp-USB.zip") as package:
            app = package.read("esp32dsp.ino.bin")
        self.assertIn(b"ideaspark", app[:4096].lower())
        self.assertIn(b"esp3228lcd", app[:4096].lower())
        self.assertIn(data, app)
        for font in spec["fonts"]:
            self.assertEqual(hashlib.sha256((FONTS / (font["name"] + ".ttf")).read_bytes()).hexdigest(),
                             font["sha256"])
            self.assertIn("SIL OPEN FONT LICENSE",
                          (FONTS / (font["name"] + "-OFL.txt")).read_text(encoding="utf-8"))

    def test_build_does_not_try_a_home_cache_if_bundled_bitmap_is_missing_or_bad(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve() / "esp32dsp"
            manifest = root / "aidiy_esp32dsp/firmware/fonts.json"
            manifest.parent.mkdir(parents=True)
            manifest.write_bytes(MANIFEST.read_bytes())
            with self.assertRaisesRegex(ValueError, "同梱字形表"):
                tools.firmware_font(root)
            fonts = root.parent / "fonts"
            fonts.mkdir()
            (fonts / "esp32dsp-jp-v1.bin").write_bytes(b"bad")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                tools.firmware_font(root)

    @unittest.skipUnless(shutil.which("node"), "Node.js が必要です。")
    def test_electron_font_loader_uses_checkout_even_without_home_cache(self):
        loader = ROOT / "aidiy_esp32dsp/remote/fonts.cjs"
        with tempfile.TemporaryDirectory() as folder:
            node = """const os = require('node:os');
            os.homedir = () => { throw new Error('home must not be read'); };
            const loader = require(process.argv[1]);
            loader.load().then(({bitmap,sources}) => {
              if (bitmap.length !== 2388829 || sources.length !== 3) process.exitCode = 1;
            }).catch(error => {console.error(error); process.exitCode = 1;});"""
            r = subprocess.run(["node", "-e", node, str(loader)], cwd=folder, capture_output=True, timeout=20)
            self.assertEqual(r.returncode, 0, r.stderr.decode("utf-8", "replace"))
