"""起動用イメージのキャッシュ・構成・上書き防止を小さなファイルで検証する。"""
from hashlib import sha256
import json
import lzma
import os
import subprocess
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _build import payload_files
import sd_image as sd


class BuildSD(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.work = Path(temporary.name)
        self.output = sd.destination(self.work, "piecar_bt")

    def test_fat_payload_ble_entry_starts_without_source_tree(self):
        for name, data in payload_files().items():
            (self.work / name).write_bytes(data)
        run = subprocess.run([sys.executable, "-E", "-B", "-X", "utf8", str(self.work / "piecar_ble.py"), "--help"],
                             cwd=self.work, capture_output=True, encoding="utf-8")
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertIn("--pairing", run.stdout)

    def test_installed_parts_can_run_in_isolation(self):
        for name, data in payload_files().items():
            (self.work / name).write_bytes(data)
        code = """
import sys
sys.path.insert(0, ".")
from piecar_devices import FixedDevices
from piecar_control import Control, MockMotor, Reading
from piecar_monitor import monitor
control = Control(MockMotor(), lambda: Reading(17.15, "00110", 10, 1000), clock=lambda: 5.)
control.history.begin("BT", dict(unixMs=1798190100000, offsetMinutes=540))
devices = FixedDevices(control, "drive-v4")
assert devices.telemetry() == b"S17.15,00110#"
assert devices.display() == monitor("S17.15,00110#", "stop", 0, "drive-v4")
assert devices.board.read()["掲示板"]["走行部"]["車速"] is None
assert "2026-12-25T18:15:00.000+09:00" in control.history.store.recent[0]
"""
        run = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", "-c", code],
                             cwd=self.work, capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(run.returncode, 0, run.stderr)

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

    def test_incomplete_output_rebuild_failure_preserves_remaining_file(self):
        self.output.parent.mkdir(parents=True)
        for suffix in (".img", ".img.sha256", ".manifest.json", ".txt"):
            path = self.output.with_suffix(suffix)
            path.write_bytes(b"keep me")
            with patch.object(sd, "create_image", side_effect=RuntimeError("失敗")) as create:
                with self.assertRaisesRegex(RuntimeError, "失敗"):
                    sd.build(Path(__file__).resolve().parents[1] / "_build.py", self.work, "piecar_bt")
                create.assert_called_once()
                self.assertTrue(create.call_args.kwargs["replace"])
            self.assertEqual(path.read_bytes(), b"keep me")
            path.unlink()

    def test_publish_preserves_partition_order_and_checksum(self):
        contents = b""
        for file in ("header", "boot", "root"):
            (self.work / file).write_bytes(file.encode())
            contents += file.encode()
        (self.work / "PIECAR.TXT").write_bytes(b"guide")
        app = self.work / "stage/opt/aidiy-piecar"
        app.mkdir(parents=True)
        (app / "manifest.json").write_text(json.dumps({
            "product": "piecar_bt", "format": sd.PRODUCTS["piecar_bt"], "base_sha256": sd.SHA,
        }), encoding="utf-8")
        with patch.object(sd, "IMAGE_BYTES", len(contents)):
            sd.publish(self.work, self.output, app / "manifest.json", sources="a" * 64)
        self.assertEqual(self.output.read_bytes(), contents)
        self.assertEqual(self.output.with_suffix(".img.sha256").read_text(encoding="ascii"),
                         sha256(contents).hexdigest() + "  piecar_bt.img\n")
        manifest = json.loads(self.output.with_suffix(".manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["image_sha256"], sha256(contents).hexdigest())
        self.assertEqual(self.output.with_suffix(".txt").read_bytes(), b"guide")

    def test_replace_restores_previous_files_if_image_is_in_use(self):
        self.output.parent.mkdir(parents=True)
        for suffix in (".img", ".img.sha256", ".manifest.json"):
            self.output.with_suffix(suffix).write_bytes(b"original")
        for file in ("header", "boot", "root", "PIECAR.TXT"):
            (self.work / file).write_bytes(b"new")
        manifest = self.work / "manifest.json"
        manifest.write_text(json.dumps({
            "product": "piecar_bt", "format": sd.PRODUCTS["piecar_bt"], "base_sha256": sd.SHA,
        }), encoding="utf-8")
        replace = os.replace

        def locked(src, dst):
            if dst == self.output:
                raise PermissionError("in use")
            replace(src, dst)

        with patch.object(sd, "IMAGE_BYTES", 9), patch.object(os, "replace", side_effect=locked), \
                self.assertRaisesRegex(PermissionError, "in use"):
            sd.publish(self.work, self.output, manifest, sources="a" * 64, replace=True)
        self.assertFalse(self.output.with_suffix(".txt").exists())
        for suffix in (".img", ".img.sha256", ".manifest.json"):
            self.assertEqual(self.output.with_suffix(suffix).read_bytes(), b"original")


if __name__ == "__main__":
    unittest.main()
