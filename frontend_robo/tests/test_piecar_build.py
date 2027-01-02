"""BT / Direct の変更判定を、小さな生成物と実際の機種別エントリーで検査する。"""
from contextlib import redirect_stderr, redirect_stdout
from hashlib import sha256
from io import StringIO
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROBO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROBO / "piecar"))
import sd_image as sd


class BuildReuse(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve()
        self.enterContext(redirect_stdout(StringIO()))
        header = bytearray(512)
        header[-2:] = b"\x55\xaa"
        for i, part in enumerate(sd.PARTITIONS):
            struct.pack_into("<B3xII", header, 450 + i * 16, *part)
        for name, data in (("header", header), ("boot", b"B" * 512), ("root", b"R" * 512),
                           ("PIECAR.TXT", b"guide")):
            (self.home / name).write_bytes(data)
        self.enterContext(patch.object(sd, "IMAGE_BYTES", 1536))
        self.sources = self.enterContext(patch.object(sd, "source_digest", return_value="1" * 64))
        self.create = self.enterContext(patch.object(sd, "create_image"))

    def publish(self, product):
        image = sd.destination(self.home, product)
        info = dict(product=product, format=sd.PRODUCTS[product], base_sha256=sd.SHA)
        info.update(sd.direct_protocol())
        manifest = self.home / "manifest.json"
        manifest.write_text(json.dumps(info), encoding="utf-8")
        sd.publish(self.home, image, manifest, sources=self.sources.return_value, replace=True)
        return image

    def test_standalone_build_prepares_missing_pc_files_even_when_image_is_reused(self):
        from _build_environment import run_build
        import pc_auth
        entry = self.home / "project/frontend_robo/piecar/_build.py"
        profile = self.home / "project/_AIDIY/aidiy_piecar/piecar_wifi.json"
        pc = self.home / ".aidiy/frontend_robo"
        pending = pc / pc_auth.PENDING
        image = self.publish("piecar")
        before = {p: p.stat().st_mtime_ns for p in image.parent.iterdir()}

        def run(*args):
            with (patch.object(Path, "home", return_value=self.home),
                  patch.object(sys, "argv", [str(entry), "--aidiy", str(self.home), *args])):
                self.assertEqual(run_build(entry, "piecar", "data.img", None, None), 0)

        run("--check")
        run("--image-only")
        with redirect_stderr(StringIO()), self.assertRaises(SystemExit) as invalid:
            run("--fat32", "--output", str(image))
        self.assertEqual(invalid.exception.code, 2)
        self.assertFalse(profile.exists())
        self.assertFalse(pc.exists())
        run()
        self.assertTrue(profile.is_file())
        token = pending.read_bytes()
        self.assertNotIn(token.strip(), profile.read_bytes())
        self.assertNotIn(token.strip().decode("ascii"), sys.stdout.getvalue())
        self.assertIn("--add-pc", sys.stdout.getvalue())
        run()
        self.assertTrue(pending.read_bytes() == token)
        pending.unlink()
        run()
        self.assertTrue(pending.is_file())
        self.assertEqual(before, {p: p.stat().st_mtime_ns for p in image.parent.iterdir()})
        self.create.assert_not_called()

    def test_reused_fat32_prepares_pc_only_for_a_build_and_outside_output(self):
        from _build_environment import run_build
        import pc_auth
        entry = self.home / "project/frontend_robo/piecar/_build.py"
        pending = self.home / ".aidiy/frontend_robo" / pc_auth.PENDING
        output = self.home / "delivery/bin/piecar/data.img"
        output.parent.mkdir(parents=True)
        output.write_bytes(b"data")
        verified = []
        for check in (True, False):
            args = [str(entry), "--aidiy", str(self.home / "delivery"), "--fat32"]
            if check:
                args.append("--check")
            with (patch.object(Path, "home", return_value=self.home),
                  patch.object(sys, "argv", args),
                  patch.dict(os.environ, AIDIY_FORCE_BUILD="0")):
                self.assertEqual(run_build(entry, "piecar", output.name, self.fail, verified.append), 0)
            self.assertEqual(pending.is_file(), not check)
        self.assertEqual(verified, [output, output])
        self.assertFalse((self.home / "delivery/frontend_robo").exists())
        self.assertEqual(output.read_bytes(), b"data")

    def test_no_full_read_or_wsl_until_check_requested(self):
        for product in sd.PRODUCTS:
            entry = ROBO / product / "_build.py"
            image = self.publish(product)
            before = {p: p.stat().st_mtime_ns for p in image.parent.iterdir()}
            with patch.object(sd.hashlib, "file_digest", wraps=sd.hashlib.file_digest) as digest:
                sd.build(entry, self.home, product)
                self.assertNotIn(image, [Path(call.args[0].name) for call in digest.call_args_list])
                sd.build(entry, self.home, product, check=True)
                self.assertIn(image, [Path(call.args[0].name) for call in digest.call_args_list])
            self.create.assert_not_called()
            self.assertEqual(before, {p: p.stat().st_mtime_ns for p in image.parent.iterdir()})
            sd.build(entry, self.home, product, replace=True)
            self.create.assert_called_once_with(entry, self.home, image, self.sources.return_value, replace=True)
            self.create.reset_mock()

    def test_new_sources_missing_or_damaged_output_trigger_rebuild(self):
        for product in sd.PRODUCTS:
            entry = ROBO / product / "_build.py"
            for change in ("source", "mtime", "size", "manifest", "checksum", "guide", "missing"):
                with self.subTest(product=product, change=change):
                    self.sources.return_value = "1" * 64
                    image = self.publish(product)
                    if change == "source":
                        self.sources.return_value = "2" * 64
                    elif change == "mtime":
                        os.utime(image, (1000000000, 1000000000))
                    elif change == "size":
                        image.write_bytes(b"short")
                    elif change == "manifest":
                        image.with_suffix(".manifest.json").write_bytes(b"{")
                    elif change == "checksum":
                        image.with_suffix(".img.sha256").write_bytes(b"wrong")
                    elif change == "guide":
                        image.with_suffix(".txt").write_bytes(b"other")
                    else:
                        image.unlink()
                    sd.build(entry, self.home, product)
                    self.create.assert_called_once_with(entry, self.home, image, self.sources.return_value,
                                                        replace=True)
                    self.create.reset_mock()

    def test_check_reads_even_when_image_size_and_timestamp_are_unchanged(self):
        for product in sd.PRODUCTS:
            image = self.publish(product)
            stamp = image.stat()
            with image.open("r+b") as file:
                file.seek(1000)
                file.write(b"!")
            os.utime(image, ns=(stamp.st_atime_ns, stamp.st_mtime_ns))
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                sd.build(ROBO / product / "_build.py", self.home, product, check=True)
            self.create.assert_not_called()


class ProductSources(unittest.TestCase):
    def test_single_image_contains_both_transports_and_signed_updater(self):
        # _build と _build_sd は各機種が同じ名前で持つ。実際のビルドと同じく別プロセスで読む。
        code = """
import json
from pathlib import Path
import _build, sd_image as sd
root = Path.cwd().parent
files = {}
digest = sd.digest
def track(path):
    result = digest(path)
    files[path.relative_to(root).as_posix() if path.is_relative_to(root) else path.name] = result
    return result
sd.digest = track
value = sd.source_digest(Path(_build.__file__))
print(json.dumps([value, files]))
"""
        inputs = {}
        for product in sd.PRODUCTS:
            result = subprocess.check_output([sys.executable, "-B", "-X", "utf8", "-c", code],
                                             cwd=ROBO / product, encoding="utf-8")
            value, files = json.loads(result)
            self.assertEqual(len(value), 64)
            self.assertEqual(files["piecar/raspi/piecar_control.py"],
                             sha256((ROBO / "piecar/raspi/piecar_control.py").read_bytes()).hexdigest())
            self.assertIn(product + "/_build_sd.py", files)
            self.assertIn("piecar/raspi/motor.sha256", files)
            self.assertIn("LICENSE", files)
            self.assertFalse(any("remote/" in name or "/tests/" in name for name in files))
            inputs[product] = set(files)
        self.assertEqual(set(inputs), {"piecar"})
        payload = inputs["piecar"]
        self.assertTrue({"protocol/robo_protocol.py", "protocol/robo_log.py", "piecar/raspi/機器/操縦部.py",
                         "piecar/raspi/commands.json", "piecar/raspi/piecar_monitor.py", "piecar/raspi/piecar_devices.py",
                         "piecar/raspi/機器/液晶.py", "piecar/raspi/piecar_history.py", "piecar/raspi/bluetooth.sha256",
                         "piecar/raspi/piecar_gatt.py", "piecar/raspi/piecar_pairing.py",
                         "piecar/raspi/piecar_camera.py", "piecar/raspi/piecar_stream.py"} <= payload)
        self.assertTrue({"piecar/raspi/direct_app.py", "piecar/raspi/direct_dual.py",
                         "piecar/raspi/direct_bluetooth.py", "piecar/raspi/direct_runtime.py",
                         "piecar/raspi/runtime.json", "piecar/raspi/serve.py"} <= payload)
