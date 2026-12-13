# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import hashlib
import io
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zipfile

from scripts import windows_ffmpeg as setup


class FfmpegInstallTests(unittest.TestCase):
    def setUp(self):
        self.home = Path(self.enterContext(TemporaryDirectory()))
        self.folder = self.home / ".aidiy/bin/ffmpeg"
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            for name in setup.FILES:
                prefix = "bin/" if name.endswith(".exe") else ""
                z.writestr(f"{setup.PACKAGE}/{prefix}{name}", name.encode())
            z.writestr("../outside", b"ignored")
        data = buf.getvalue()
        self.enterContext(patch.object(setup, "SHA256", hashlib.sha256(data).hexdigest()))
        self.fetch = self.enterContext(patch.object(setup, "download", side_effect=lambda p: p.write_bytes(data)))

    def test_install_reinstall_remove(self):
        external = self.home / "ffplay.exe"
        external.write_bytes(b"external")
        for action in ("install", "reinstall"):
            setup.change(self.home, action)
            self.assertEqual(setup.state(self.home), "managed")
            self.assertEqual({p.name for p in self.folder.iterdir()}, {*setup.FILES, setup.STAMP})
            for name in setup.FILES:
                self.assertEqual((self.folder / name).read_bytes(), name.encode())
            self.assertFalse((self.folder.parent / "outside").exists())
        setup.change(self.home, "remove")
        self.assertEqual(setup.state(self.home), "missing")
        self.assertEqual(external.read_bytes(), b"external")
        self.assertEqual(self.fetch.call_count, 2)

    def test_bad_zip_and_failed_swap_keep_previous(self):
        setup.change(self.home, "install")
        with patch.object(setup, "SHA256", "0" * 64), self.assertRaises(ValueError):
            setup.change(self.home, "reinstall")
        self.assertEqual(setup.state(self.home), "managed")
        rename = Path.rename

        def swap(path, dest):
            if path.name == "new":
                raise PermissionError("locked")
            return rename(path, dest)

        with patch.object(Path, "rename", swap), self.assertRaises(PermissionError):
            setup.change(self.home, "reinstall")
        self.assertEqual(setup.state(self.home), "managed")

    def test_do_not_replace_or_remove_user_files(self):
        setup.change(self.home, "install")
        extra = self.folder / "memo.txt"
        extra.write_bytes(b"mine")
        for action in ("install", "reinstall", "remove"):
            with self.assertRaises(ValueError):
                setup.change(self.home, action)
        self.assertEqual(extra.read_bytes(), b"mine")
        extra.unlink()
        (self.folder / "ffprobe.exe").write_bytes(b"manual")
        with self.assertRaises(ValueError):
            setup.change(self.home, "remove")
        self.fetch.assert_called_once()
