# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import ssl
import subprocess
import sys
import tempfile
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.error import URLError
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent))
from esp32dsp import font_cache as cache


class Fonts(unittest.TestCase):
    def test_windows_fallback_is_limited_to_proxy_certificate_chain_errors(self):
        for platform, code, bypass, fallback in (("win32", 20, False, True), ("win32", 10, False, False),
                                                  ("win32", 62, False, False), ("win32", 20, True, False),
                                                  ("linux", 20, False, False)):
            reason = ssl.SSLCertVerificationError("fixture-secret")
            reason.verify_code = code
            url = "https://fonts.invalid/font.ttf"
            proxy = "http://proxy.invalid:8080"
            with self.subTest(platform=platform, code=code, bypass=bypass), \
                 patch.object(cache.sys, "platform", platform), \
                 patch.object(cache, "getproxies", return_value={"https": proxy}), \
                 patch.object(cache, "proxy_bypass", return_value=bypass), \
                 patch.object(cache, "build_opener", side_effect=URLError(reason)), \
                 patch.object(cache, "download_windows", return_value=b"fixture") as curl:
                if fallback:
                    self.assertEqual(cache.download(url), b"fixture")
                    curl.assert_called_once_with(url, proxy)
                else:
                    with self.assertRaisesRegex(ValueError, f"検証コード {code}") as error:
                        cache.download(url)
                    self.assertNotIn("fixture-secret", str(error.exception))
                    curl.assert_not_called()

    def test_system_curl_keeps_verification_and_never_publishes_an_unmatched_font(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            curl = root / "System32/curl.exe"
            curl.parent.mkdir()
            curl.touch()
            proxy = "http://fixture-user:fixture-secret@proxy.invalid:8080"
            url = "https://fonts.invalid/example.ttf"

            def run(argv, **kwargs):
                self.assertEqual(argv[:2], [str(curl), "--disable"])
                self.assertNotIn(proxy, argv)
                for flag in ("-k", "--insecure", "--proxy-insecure", "--ssl-no-revoke"):
                    self.assertNotIn(flag, argv)
                self.assertEqual(argv[argv.index("--proto") + 1], "=https")
                self.assertEqual(argv[argv.index("--proto-redir") + 1], "=https")
                self.assertEqual(kwargs["env"]["HTTPS_PROXY"], proxy)
                self.assertEqual(kwargs["env"]["NO_PROXY"], "localhost,127.0.0.1")
                self.assertEqual(kwargs["env"]["CURL_SSL_BACKEND"], "schannel")
                Path(argv[argv.index("--output") + 1]).write_bytes(b"wrong font")
                return subprocess.CompletedProcess(argv, 0)

            with patch.dict(os.environ, {"SystemRoot": str(root), "NO_PROXY": "localhost,127.0.0.1"}, clear=True), \
                 patch.object(cache.subprocess, "run", side_effect=run):
                font = root / "font.ttf"
                font.write_bytes(b"existing")
                with self.assertRaisesRegex(ValueError, "SHA-256"):
                    cache.cache_file(font, cache.sha256(b"correct font"), lambda: cache.download_windows(url, proxy))
                self.assertEqual(font.read_bytes(), b"existing")
            with patch.dict(os.environ, {"SystemRoot": str(root)}, clear=True), \
                 patch.object(cache.subprocess, "run", return_value=subprocess.CompletedProcess([], 60)):
                with self.assertRaisesRegex(ValueError, "WindowsでもTLS証明書"):
                    cache.download_windows(url, proxy)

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
