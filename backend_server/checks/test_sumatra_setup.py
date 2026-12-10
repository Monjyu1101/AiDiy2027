# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import hashlib
from http.client import IncompleteRead
import io
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zipfile

from scripts import windows_sumatra as setup
from core_filing import devices


class SumatraSetupTests(unittest.TestCase):
    def setUp(self):
        self.home = Path(self.enterContext(TemporaryDirectory()))
        self.exe = self.home / ".aidiy" / "bin" / "SumatraPDF.exe"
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
        with patch.object(Path, "home", return_value=self.home), patch.dict(
                devices.os.environ, {"AIDIY_PRINT_SUMATRA": ""}), patch.object(
                devices.shutil, "which", return_value="PATH should not be used"):
            self.assertEqual(devices.sumatra(), str(self.exe))
            custom = self.home / "custom.exe"
            custom.touch()
            with patch.dict(devices.os.environ, {"AIDIY_PRINT_SUMATRA": str(custom)}):
                self.assertEqual(devices.sumatra(), str(custom))

    def test_bad_checksum_and_offline_preserve_existing(self):
        self.exe.parent.mkdir(parents=True)
        self.exe.write_bytes(b"existing")
        with patch.object(setup, "download", side_effect=lambda _url, path: path.write_bytes(b"bad")):
            status, message = setup.install(self.home)
            self.assertEqual(status, "warning")
            self.assertIn("照合値", message)
        with patch.object(setup, "download", side_effect=TimeoutError("offline")):
            self.assertEqual(setup.install(self.home)[0], "warning")
        with patch.object(setup, "download", side_effect=IncompleteRead(b"partial")):
            self.assertEqual(setup.install(self.home)[0], "warning")
        self.assertEqual(self.exe.read_bytes(), b"existing")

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
