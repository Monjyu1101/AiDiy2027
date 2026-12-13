# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import hashlib
from http.client import IncompleteRead
import io
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.request import Request
import zipfile

from scripts import windows_sumatra as setup
from core_filing import devices


class SumatraSetupTests(unittest.TestCase):
    def setUp(self):
        self.home = Path(self.enterContext(TemporaryDirectory()))
        self.exe = self.home / ".aidiy" / "bin" / "sumatrapdf" / "SumatraPDF.exe"
        self.payload = b"MZ fake executable; never run"
        raw = io.BytesIO()
        with zipfile.ZipFile(raw, "w") as z:
            z.writestr("SumatraPDF-3.6.1-64.exe", self.payload)
            z.writestr("../escaped", "not to be extracted")
        self.archive = raw.getvalue()
        digest = hashlib.sha256(self.archive).hexdigest()
        self.enterContext(patch.dict(setup.RELEASES, {"amd64": ("-64", digest)}))
        self.enterContext(patch.object(setup, "windows_arch", return_value="amd64"))
        self.enterContext(patch.object(setup.sys, "platform", "win32"))

    def test_official_download_redirect_preserves_archive(self):
        name = f"SumatraPDF-{setup.VERSION}-64.zip"
        req = Request(f"https://{setup.OFFICIAL_HOST}/dl/rel/{setup.VERSION}/{name}")
        url = f"https://files.sumatrapdfreader.org/software/sumatrapdf/rel/{setup.VERSION}/{name}"
        redirect = setup.OfficialRedirects().redirect_request
        self.assertEqual(redirect(req, None, 307, "", {}, url).full_url, url)
        for other in (url.replace("https:", "http:"), url.replace(".org/", ".org.example/"),
                      url.replace("-64.zip", "-arm64.zip"), url.replace("/rel/", "/other/"), url + "?x"):
            with self.subTest(url=other), self.assertRaises(ValueError):
                redirect(req, None, 307, "", {}, other)

    def test_install_reuse_and_prefer_managed_binary(self):
        def download(url, path):
            self.assertEqual(url, "https://www.sumatrapdfreader.org/dl/rel/3.6.1/SumatraPDF-3.6.1-64.zip")
            path.write_bytes(self.archive)
        with patch.object(setup, "download", side_effect=download) as fetch:
            self.assertEqual(setup.install(self.home)[0], "ok")
            self.assertEqual(self.exe.read_bytes(), self.payload)
            self.assertFalse((self.exe.parent / "escaped").exists())
            self.assertEqual(setup.install(self.home)[0], "skip")
            fetch.assert_called_once()
        with patch.object(Path, "home", return_value=self.home), patch.object(
                devices.os, "environ", {"AIDIY_PRINT_SUMATRA": ""}), patch.object(
                devices.shutil, "which", return_value="PATH should not be used"):
            self.assertEqual(devices.sumatra(), str(self.exe))
            custom = self.home / "custom.exe"
            custom.touch()
            with patch.object(devices.os, "environ", {"AIDIY_PRINT_SUMATRA": str(custom)}):
                self.assertEqual(devices.sumatra(), str(custom))

    def test_bad_checksum_and_offline_preserve_existing(self):
        with patch.object(setup, "download", side_effect=lambda _url, path: path.write_bytes(self.archive)):
            self.assertEqual(setup.install(self.home)[0], "ok")
        with patch.object(setup, "download", side_effect=lambda _url, path: path.write_bytes(b"bad")):
            status, message = setup.install(self.home, force=True)
            self.assertEqual(status, "warning")
            self.assertIn("照合値", message)
        with patch.object(setup, "download", side_effect=TimeoutError("offline")):
            self.assertEqual(setup.install(self.home, force=True)[0], "warning")
        with patch.object(setup, "download", side_effect=IncompleteRead(b"partial")):
            self.assertEqual(setup.install(self.home, force=True)[0], "warning")
        self.assertEqual(self.exe.read_bytes(), self.payload)

    def test_explicit_reinstall_and_remove_keep_other_copies_and_settings(self):
        external = self.home / "separate-SumatraPDF.exe"
        external.write_bytes(b"external")
        self.assertEqual(setup.managed_state(self.home)[0], "missing")
        with patch.object(setup, "download", side_effect=lambda _url, path: path.write_bytes(self.archive)) as fetch:
            self.assertEqual(setup.install(self.home, expected="missing")[0], "ok")
            self.assertEqual(setup.managed_state(self.home)[0], "managed")
            self.assertEqual(setup.install(self.home, force=True, expected="managed")[0], "ok")
            self.assertEqual(fetch.call_count, 2)
        settings = self.exe.with_name("SumatraPDF-settings.txt")
        settings.write_text("configuration")
        self.assertEqual(setup.remove(self.home)[0], "ok")
        self.assertEqual(setup.managed_state(self.home)[0], "missing")
        self.assertFalse(self.exe.with_name(".sumatrapdf-portable.json").exists())
        self.assertEqual(external.read_bytes(), b"external")
        self.assertEqual(settings.read_text(), "configuration")

    def test_unknown_executable_and_linked_directory_are_not_modified(self):
        self.exe.parent.mkdir(parents=True)
        self.exe.write_bytes(b"manual")
        with patch.object(setup, "download") as fetch:
            self.assertEqual(setup.managed_state(self.home)[0], "unmanaged")
            self.assertEqual(setup.install(self.home)[0], "warning")
            self.assertEqual(setup.remove(self.home)[0], "warning")
            self.assertEqual(self.exe.read_bytes(), b"manual")
            self.exe.unlink()
            self.exe.parent.rmdir()
            external = self.home / "external-bin"
            external.mkdir()
            try:
                self.exe.parent.symlink_to(external, target_is_directory=True)
            except OSError:
                self.skipTest("symlink creation is unavailable")
            self.assertEqual(setup.managed_state(self.home)[0], "unmanaged")
            self.assertEqual(setup.install(self.home)[0], "warning")
            self.assertEqual(setup.remove(self.home)[0], "warning")
            self.assertEqual(list(external.iterdir()), [])
            fetch.assert_not_called()

    def test_non_windows_does_not_download(self):
        with patch.object(setup.sys, "platform", "linux"), patch.object(setup, "download") as fetch:
            self.assertEqual(setup.install(self.home)[0], "skip")
            fetch.assert_not_called()

    def test_architecture_and_download_redirect(self):
        with patch.object(setup, "windows_arch", self.native_arch):
            self.assertEqual(setup.windows_arch({"PROCESSOR_ARCHITECTURE":"x86", "PROCESSOR_ARCHITEW6432":"ARM64"}), "arm64")
            self.assertEqual(setup.windows_arch({"PROCESSOR_ARCHITECTURE":"AMD64"}), "amd64")
            self.assertEqual(setup.windows_arch({"PROCESSOR_ARCHITECTURE":"x86"}), "x86")
            self.assertIsNone(setup.windows_arch({}))
        with self.assertRaises(ValueError):
            setup.OfficialRedirects().redirect_request(None, None, 301, "", {}, "https://untrusted.invalid/a.zip")

    native_arch = staticmethod(setup.windows_arch)
