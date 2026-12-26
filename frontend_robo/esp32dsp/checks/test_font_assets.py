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
from esp32dsp import font_pack, tools


class FontAssets(unittest.TestCase):
    def test_panel_order_does_not_change_logo_encoding(self):
        # 液晶側のBGR設定に合わせて画像まで入れ替えると、アイコンだけ再び茶色になる。
        config = (MANIFEST.parent / "esp32dsp/build_opt.h").read_text(encoding="utf-8").splitlines()
        self.assertIn("-DTFT_RGB_ORDER=TFT_BGR", config)
        try:
            from PIL import Image
        except ImportError:
            self.skipTest("PNGの画素との照合にはPillowが必要です。")
        assets = MANIFEST.parent / "assets"
        with Image.open(assets / "AiDiy_6464.png") as logo:
            self.assertEqual(logo.size, (64, 64))
            data = logo.convert("RGB").tobytes()
        rgb565 = bytearray()
        for r, g, b in zip(data[::3], data[1::3], data[2::3]):
            color = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)
            rgb565.extend(color.to_bytes(2, "little"))
        self.assertEqual((assets / "AiDiy_6464.rgb565").read_bytes(), rgb565)

    def test_asset_only_change_invalidates_cached_assembly(self):
        with tempfile.TemporaryDirectory() as folder:
            app = Path(folder) / "app.bin"
            icon = Path(folder) / "icon.rgb565"
            font = Path(folder) / "glyphs.bin"
            icon.write_bytes(b"\x10\x20")
            font.write_bytes(b"UIA1\x00\x81")
            self.assertFalse(tools.firmware_assets_changed(app, (icon, font)))
            app.write_bytes(b"app" + icon.read_bytes() + font.read_bytes())
            self.assertFalse(tools.firmware_assets_changed(app, (icon, font)))
            font.write_bytes(b"UIA1\x00\x82")
            self.assertTrue(tools.firmware_assets_changed(app, (icon, font)))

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
        size = font_pack.check_image(app, data)
        self.assertLess(size, len(data))
        self.assertFalse(data in app)
        for font in spec["fonts"]:
            self.assertEqual(hashlib.sha256((FONTS / (font["name"] + ".ttf")).read_bytes()).hexdigest(),
                             font["sha256"])
            self.assertIn("SIL OPEN FONT LICENSE",
                          (FONTS / (font["name"] + "-OFL.txt")).read_text(encoding="utf-8"))

    def test_grouped_fonts_round_trip_and_reject_corruption(self):
        _, bitmap = tools.firmware_font(ROOT)
        raw = bitmap.read_bytes()
        packed = font_pack.pack(raw)
        self.assertEqual(font_pack.check_image(b"ADZ1 prefix" + packed + b"tail", raw), len(packed))
        for corrupt in (packed[:-1], packed[:-3] + b"xxx", b"ADZ1" + bytes(16)):
            with self.assertRaises(ValueError):
                font_pack.check_image(corrupt, raw)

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
