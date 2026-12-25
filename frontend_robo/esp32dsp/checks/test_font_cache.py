# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent))
from esp32dsp import font_cache as cache


class Fonts(unittest.TestCase):
    def test_actual_package_contains_verified_fonts_and_licenses(self):
        spec = json.loads((ROOT / "aidiy_esp32dsp/firmware/fonts.json").read_text(encoding="utf-8"))
        self.assertEqual(cache.font_directory(), Path.home() / ".aidiy/chache/fonts")
        self.assertEqual(len(spec["fonts"]), 3)
        with zipfile.ZipFile(ROOT / "3_プログラムガイド/esp32dsp-USB.zip") as package:
            app = package.read("esp32dsp.ino.bin")
        self.assertIn(b"ideaspark", app[:4096].lower())
        self.assertIn(b"esp3228lcd", app[:4096].lower())
        bitmap = cache.embedded_font(app, spec["sha256"])
        self.assertLess(len(bitmap), 0x300000)
        self.assertRaises(ValueError, cache.embedded_font, app[:-len(app)+4096], spec["sha256"])
        self.assertRaises(ValueError, cache.embedded_font, app, "0" * 64)
        for font in spec["fonts"]:
            self.assertTrue(font["url"].startswith("https://raw.githubusercontent.com/googlefonts/"))
            self.assertRegex(font["url"], r"/[0-9a-f]{40}/fonts/ttf/")
            license_path = ROOT.parent / "fonts" / (font["name"] + "-OFL.txt")
            self.assertIn("SIL OPEN FONT LICENSE", license_path.read_text(encoding="utf-8"))
            self.assertEqual(cache.sha256(license_path.with_name(font["name"] + ".ttf").read_bytes()), font["sha256"])

    def test_first_setup_reuse_and_repair_from_real_bundled_fonts(self):
        with tempfile.TemporaryDirectory() as folder:
            destination = Path(folder).resolve() / "cache"
            cache.prepare_fonts(ROOT, directory=destination)
            self.assertTrue((destination / "esp32dsp-jp-v1.bin").is_file())
            file = destination / "BIZUDMincho-Regular.ttf"
            original = file.read_bytes()
            date = file.stat().st_mtime_ns
            cache.prepare_fonts(ROOT, directory=destination)
            self.assertEqual(file.stat().st_mtime_ns, date)
            file.write_bytes(b"bad")
            cache.prepare_fonts(ROOT, directory=destination)
            self.assertEqual(file.read_bytes(), original)

    def test_missing_or_bad_bundled_font_does_not_overwrite_existing_cache(self):
        with tempfile.TemporaryDirectory() as folder:
            workspace = Path(folder).resolve()
            root = workspace / "esp32dsp"
            sources = workspace / "fonts"
            sources.mkdir()
            firmware = root / "aidiy_esp32dsp/firmware"
            firmware.mkdir(parents=True)
            destination = workspace / "cache"
            destination.mkdir()
            old = destination / "test.ttf"
            old.write_bytes(b"existing")
            manifest = {"bitmap": "unused", "sha256": "", "fonts": [
                {"name": "test", "label": "test", "sha256": cache.sha256(b"correct")},
            ]}
            (firmware / "fonts.json").write_text(json.dumps(manifest), encoding="utf-8")
            (sources / "test-OFL.txt").write_text("license", encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "同梱フォント"):
                cache.prepare_fonts(root, directory=destination)
            self.assertEqual(old.read_bytes(), b"existing")
            (sources / "test.ttf").write_bytes(b"damaged")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                cache.prepare_fonts(root, directory=destination)
            self.assertEqual(old.read_bytes(), b"existing")


if __name__ == "__main__":
    unittest.main()
