# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
import tempfile
from threading import Thread
import unittest
from unittest.mock import patch
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent))
from esp32dsp import font_cache as cache


class Fonts(unittest.TestCase):
    def test_malformed_proxy_error_does_not_echo_raw_configuration(self):
        with patch.object(cache, "build_opener", side_effect=ValueError("fixture-secret")), \
             self.assertRaisesRegex(ValueError, "接続設定の形式が不正") as problem:
            cache.download("https://fonts.invalid/example.ttf")
        self.assertNotIn("fixture-secret", str(problem.exception))

    def test_http_connect_and_no_proxy_are_honored_without_printing_credentials(self):
        requests = []

        class Host(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_CONNECT(self):
                requests.append(("CONNECT", self.path))
                self.send_response(407, "Proxy Authentication Required")
                self.end_headers()

            def do_GET(self):
                requests.append(("GET", self.path))
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b"local fixture")

        with ThreadingHTTPServer(("127.0.0.1", 0), Host) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                port = server.server_port
                proxy = f"http://fixture-user:fixture-secret@127.0.0.1:{port}"
                with patch.dict(os.environ, {"HTTPS_PROXY": proxy, "HTTP_PROXY": proxy,
                                             "NO_PROXY": "localhost,127.0.0.1"}, clear=True):
                    # 初回の取得前だけでなく、その時点での環境を使う。
                    with self.assertRaisesRegex(ValueError, r"プロキシ経由.*407") as problem:
                        cache.download("https://fonts.invalid/example.ttf")
                    self.assertNotIn("fixture-secret", str(problem.exception))
                    self.assertEqual(cache.download(f"http://127.0.0.1:{port}/local"), b"local fixture")
            finally:
                server.shutdown()
                thread.join()
        self.assertEqual(requests, [("CONNECT", "fonts.invalid:443"), ("GET", "/local")])

    def test_actual_package_and_three_downloads(self):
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
            license_path = ROOT / "aidiy_esp32dsp/firmware" / (font["name"] + "-OFL.txt")
            self.assertIn("SIL OPEN FONT LICENSE", license_path.read_text(encoding="utf-8"))

    def test_first_setup_reuse_and_damaged_file(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            fonts = root / "cache"
            firmware = root / "aidiy_esp32dsp/firmware"
            firmware.mkdir(parents=True)
            names = ["gothic", "mincho", "maru"]
            payloads = {name: name.encode() for name in names}
            bitmap = b"ADJ1" + b"\0" * 8 + bytes([16, 0, 0, 0, 12, 0, 1, 0]) + b"x" * 21
            manifest = {"bitmap": "test.bin", "sha256": cache.sha256(bitmap), "fonts": []}
            for name in names:
                (firmware / (name + "-OFL.txt")).write_text("license", encoding="utf-8")
                manifest["fonts"].append({"name": name, "label": name, "url": name,
                                          "sha256": cache.sha256(payloads[name])})
            (firmware / "fonts.json").write_text(json.dumps(manifest), encoding="utf-8")
            archive = root / "3_プログラムガイド/esp32dsp-USB.zip"
            archive.parent.mkdir()
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("esp32dsp.ino.bin", b"ADJ1 decoy" + bitmap + b"last")
            with patch.object(cache, "info"), patch.object(cache, "download", side_effect=payloads.get) as download:
                cache.prepare_fonts(root, directory=fonts)
                self.assertEqual(download.call_count, 3)
                self.assertEqual((fonts / "test.bin").read_bytes(), bitmap)
                cache.prepare_fonts(root, directory=fonts)
                self.assertEqual(download.call_count, 3)
                file = fonts / "mincho.ttf"
                file.write_bytes(b"broken")
                cache.prepare_fonts(root, directory=fonts)
                self.assertEqual(download.call_count, 4)
                self.assertEqual(file.read_bytes(), b"mincho")
                file.write_bytes(b"previous")
                payloads["mincho"] = b"invalid"
                self.assertRaises(ValueError, cache.prepare_fonts, root, directory=fonts)
                self.assertEqual(file.read_bytes(), b"previous")
                self.assertEqual((fonts / "maru.ttf").read_bytes(), b"maru")


if __name__ == "__main__":
    unittest.main()
