"""起動用イメージのキャッシュ・構成・上書き防止を小さなファイルで検証する。"""
from hashlib import sha256
import lzma
import subprocess
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import _build_sd as sd
from _build import payload_files


class BuildSD(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.work = Path(temporary.name)
        self.output = self.work / "bin/piecar/piecar-sd.img"

    def test_fat_payload_ble_entry_starts_without_source_tree(self):
        for name, data in payload_files().items():
            (self.work / name).write_bytes(data)
        run = subprocess.run([sys.executable, "-E", "-B", str(self.work / "piecar_ble.py"), "--help"],
                             cwd=self.work, capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertIn("--pairing", run.stdout)

    def test_bad_cache_is_not_modified_or_used(self):
        cache = self.work / sd.NAME
        cache.write_bytes(b"broken")
        with patch.object(sd, "urlopen") as download, self.assertRaises(ValueError):
            sd.fetch(sd.BASE, sd.SHA, self.work)
        download.assert_not_called()
        self.assertEqual(cache.read_bytes(), b"broken")

    def test_reject_non_boot_image_before_generating_anything(self):
        dummy = self.work / "data.img.xz"
        dummy.write_bytes(lzma.compress(bytes(512)))
        with self.assertRaisesRegex(ValueError, "パーティション"):
            sd.unpack_os(dummy, self.work)
        self.assertFalse((self.work / "root").exists())

    def test_existing_image_or_sidecar_never_replaced(self):
        self.output.parent.mkdir(parents=True)
        for suffix in (".img", ".img.sha256", ".manifest.json", ".txt"):
            path = self.output.with_suffix(suffix)
            path.write_bytes(b"keep me")
            with self.assertRaises(FileExistsError), patch.object(sd, "fetch") as fetch:
                sd.build(self.work)
            fetch.assert_not_called()
            self.assertEqual(path.read_bytes(), b"keep me")
            path.unlink()

    def test_publish_preserves_partition_order_and_checksum(self):
        contents = b""
        for file in ("header", "boot", "root"):
            (self.work / file).write_bytes(file.encode())
            contents += file.encode()
        (self.work / "PIECAR.TXT").write_bytes(b"guide")
        app = self.work / "stage" / sd.APP
        app.mkdir(parents=True)
        (app / "manifest.json").write_bytes(b"{}")
        sd.publish(self.work, self.output)
        self.assertEqual(self.output.read_bytes(), contents)
        self.assertEqual(self.output.with_suffix(".img.sha256").read_text(encoding="ascii"),
                         sha256(contents).hexdigest() + "  piecar-sd.img\n")
        self.assertEqual(self.output.with_suffix(".manifest.json").read_bytes(), b"{}")
        self.assertEqual(self.output.with_suffix(".txt").read_bytes(), b"guide")


if __name__ == "__main__":
    unittest.main()
