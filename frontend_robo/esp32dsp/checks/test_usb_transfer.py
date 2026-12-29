# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""実機のCOMを開かず、転送用ZIP・転送だけの動作・独立したバックアップを確認。"""
import contextlib
import hashlib
import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch
import zipfile
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import usb_transfer as usb


class TransferTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.chip = Mock(CHIP_NAME="ESP32", secure_download_mode=False)
        self.chip.get_secure_boot_enabled.return_value = False
        self.chip.get_flash_encryption_enabled.return_value = False
        self.tool = Mock()
        self.tool.run_stub.return_value.FLASH_WRITE_SIZE = 16384
        self.tool.detect_flash_size.return_value = "4MB"
        self.tool.flash_size_bytes.return_value = 4194304
        self.image = (b"\xff" * 0x10000 + b"\xe9ideaspark ESP3228LCD").ljust(4194304, b"\xff")
        self.tool.run_stub.return_value.flash_md5sum.side_effect = lambda offset, size: (
            hashlib.md5(self.image[offset:offset + size], usedforsecurity=False).hexdigest())
        self.tool.read_flash.side_effect = self.read
        self.parts = usb.load_package()
        report = patch.object(usb, "report")
        self.report = report.start()
        self.addCleanup(report.stop)

    def program(self, **opts):
        return usb.program(self.tool, self.chip, self.parts, self.folder, **opts)

    def read(self, esp, offset, length, **opts):
        return self.image[offset:offset + length] if self.image else self.image

    def test_package_mapping_and_source(self):
        with zipfile.ZipFile(usb.PACKAGE) as archive:
            self.assertTrue(set(usb.NOTICES).issubset(archive.namelist()))
            self.assertEqual(sum(name.endswith("-OFL.txt") for name in archive.namelist()), 3)
        self.assertEqual([address for address, data in self.parts], [4096, 32768, 57344, 65536])
        self.assertIn(b"https://github.com/Monjyu1101/AiDiy2027", self.parts[-1][1])
        self.assertIn(b"AiDiy ESP32 Display", self.parts[-1][1])
        with patch.object(usb, "source_id", return_value="stale"):
            with self.assertRaisesRegex(usb.Problem, "版"):
                usb.load_package()
        with self.assertRaisesRegex(usb.Problem, "アドレス"):
            usb.verify_parts(self.parts[::-1])

    def test_unexpected_or_damaged_package_fails_before_serial_access(self):
        for mode in ("extra", "damage", "missing"):
            invalid = self.folder / (mode + ".zip")
            with zipfile.ZipFile(usb.PACKAGE) as source, zipfile.ZipFile(invalid, "w") as dest:
                for name in source.namelist():
                    data = source.read(name)
                    if name == "boot_app0.bin":
                        if mode == "damage":
                            data = b"X" + data[1:]
                        if mode == "missing":
                            continue
                    dest.writestr(name, data)
                if mode == "extra":
                    dest.writestr("extra.bin", b"data")
            with self.assertRaises(usb.Problem):
                usb.load_package(invalid)

    def test_app_requires_log_characteristic_and_gatt_revision(self):
        address, app = self.parts[-1]
        for marker in (b"84f434a0-7a7d-4bcf-b5b4-fd0d1d55d604", b"gattRevision"):
            with self.subTest(marker=marker), self.assertRaisesRegex(usb.Problem, "ログ特性"):
                usb.verify_parts([*self.parts[:-1], (address, app.replace(marker, bytes(len(marker))))])

    def test_boot_assets_must_be_in_the_app(self):
        address, app = self.parts[-1]
        for asset in (usb.BOOT_LOGO, usb.UI_FONT, usb.FACE_MODEL):
            data = asset.read_bytes()
            self.assertIn(data, app)
            damaged = app.replace(data, bytes(len(data)), 1)
            with self.assertRaisesRegex(usb.Problem, "顔検出" if asset == usb.FACE_MODEL else "待受"):
                usb.verify_parts([*self.parts[:-1], (address, damaged)])

    def test_transfer_only_probes_header_and_verifies_segments_without_backup(self):
        events = []
        logger = self.tool.log.progress_bar
        def verify(esp, items):
            self.assertEqual(items, self.parts)
            events.append("verified")
        def write(esp, items, **args):
            self.assertFalse(events)
            self.assertEqual(esp.flash_md5sum.call_count, 4)
            self.assertEqual(items, self.parts)
            self.assertFalse(args.get("erase_all"))
            self.assertFalse(args.get("force"))
            self.assertFalse(args["no_progress"])
            self.assertTrue(args["compress"])
            for _, data in items:
                size = len(zlib.compress(data, 9))
                for n in [*range(0, size, esp.FLASH_WRITE_SIZE), size]:
                    self.tool.log.progress_bar(cur_iter=n, total_iters=size, prefix="Writing", suffix="bytes")
            events.append("written")
        self.tool.verify_flash.side_effect = verify
        self.tool.write_flash.side_effect = write
        with patch.object(usb, "read_backup", side_effect=AssertionError("unexpected backup")):
            self.assertIsNone(self.program(baud=115200))
        self.tool.run_stub.return_value.change_baud.assert_not_called()
        self.tool.read_flash.assert_called_once_with(self.tool.run_stub.return_value, 0x10000, 4096, no_progress=True)
        self.assertFalse(list(self.folder.iterdir()))
        self.assertEqual(events, ["written", "verified"])
        self.assertIs(self.tool.log.progress_bar, logger)
        states = [c.kwargs for c in self.report.call_args_list]
        self.assertEqual(list(dict.fromkeys(step["phase"] for step in states)),
                         ["compare", "write", "verify"])
        written = [s for s in states if s["phase"] == "write"]
        self.assertGreater(len(written), 4)
        self.assertEqual(written[0]["received"], 0)
        self.assertEqual(written[-1]["received"], sum(len(zlib.compress(b, 9)) for _, b in self.parts))
        self.assertTrue(all(s["size"] == written[-1]["received"] for s in written))
        self.assertTrue(all(s["total"] == written[-1]["current"] for s in written))
        self.assertEqual(sorted(set(s["current"] for s in written)), list(range(written[-1]["total"] + 1)))
        self.assertEqual([s["received"] for s in written], sorted(s["received"] for s in written))

    def test_backup_only_never_writes_or_overwrites(self):
        self.parts = None
        first = self.program()
        self.assertEqual(first.read_bytes(), self.image)
        self.assertEqual(first.with_suffix(".sha256").read_text(encoding="utf-8"),
                         hashlib.sha256(self.image).hexdigest() + "  flash.bin\n")
        backup = [c.kwargs for c in self.report.call_args_list if c.kwargs["phase"] == "backup"]
        self.assertEqual([s["received"] for s in backup], list(range(0, len(self.image) + 1, usb.BLOCK)))
        self.assertEqual([(s["current"], s["total"]) for s in backup], [(n, 32) for n in range(33)])
        second = self.program()
        self.assertNotEqual(first, second)
        self.assertEqual(first.read_bytes(), second.read_bytes())
        self.assertEqual(self.tool.verify_flash.call_count, 2 + len(self.image) // usb.BLOCK)
        self.assertEqual(self.tool.read_flash.call_count, len(self.image) // usb.BLOCK)
        self.tool.write_flash.assert_not_called()

    def test_only_changed_part_written_and_all_four_verified(self):
        image = bytearray(self.image)
        for address, data in self.parts[:-1]:
            image[address:address + len(data)] = data
        self.image = bytes(image)
        self.program()
        self.assertEqual(self.tool.write_flash.call_args.args[1], self.parts[-1:])
        self.assertEqual(self.tool.verify_flash.call_args.args[1], self.parts)
        address, data = self.parts[-1]
        image[address:address + len(data)] = data
        self.image = bytes(image)
        self.tool.write_flash.reset_mock()
        self.program()
        self.tool.write_flash.assert_not_called()
        self.assertEqual(self.tool.verify_flash.call_args.args[1], self.parts)

    def test_damaged_complete_backup_is_not_reused(self):
        self.parts = None
        old = self.program()
        old.with_suffix(".sha256").write_text("wrong", encoding="utf-8")
        self.tool.read_flash.reset_mock()
        self.assertEqual(self.program().read_bytes(), self.image)
        self.assertEqual(self.tool.read_flash.call_count, len(self.image) // usb.BLOCK)
        self.tool.write_flash.assert_not_called()

    def test_incomplete_blank_read_or_device_mismatch_never_writes(self):
        for image in (None, b"", b"short", b"\xff" * 4194304, b"unknown".ljust(4194304, b"\0")):
            self.image = image
            self.tool.verify_flash.side_effect = lambda esp, entries: self.assertEqual(
                entries[0][1], self.image[entries[0][0]:entries[0][0] + len(entries[0][1])])
            with self.assertRaises(usb.Problem):
                self.program()
        self.tool.write_flash.assert_not_called()

    def test_read_saved_data_and_device_verification_failures_prevent_writes(self):
        self.parts = None
        self.tool.read_flash.side_effect = OSError()
        with self.assertRaisesRegex(usb.Problem, "読み出し"):
            self.program()
        self.tool.read_flash.side_effect = self.read
        with patch.object(Path, "read_bytes", return_value=b"wrong"):
            with self.assertRaisesRegex(usb.Problem, "照合"):
                self.program()
        self.tool.verify_flash.side_effect = OSError()
        with self.assertRaisesRegex(usb.Problem, "照合"):
            self.program()
        self.tool.write_flash.assert_not_called()

    def test_identity_or_comparison_error_never_starts_write(self):
        with patch.object(self.tool, "read_flash", side_effect=OSError()):
            with self.assertRaisesRegex(usb.Problem, "識別情報"):
                self.program()
        for result in (OSError(), "not a digest", None):
            self.tool.run_stub.return_value.flash_md5sum.side_effect = [result]
            with self.assertRaisesRegex(usb.Problem, "転送先"):
                self.program()
        self.tool.write_flash.assert_not_called()
        self.assertFalse(list(self.folder.iterdir()))

    def test_resume_validates_each_block_and_rereads_changed_region(self):
        original = self.image
        self.parts = None
        def interrupted(esp, offset, length, **opts):
            if offset == usb.BLOCK * 3:
                raise OSError("interrupted")
            return self.read(esp, offset, length)
        self.tool.read_flash.side_effect = interrupted
        with self.assertRaisesRegex(usb.Problem, "中断"):
            self.program()
        self.assertFalse(list(self.folder.glob("*/flash.bin")))
        partial, = self.folder.glob("*/flash-*.partial")
        self.assertEqual(partial.read_bytes(), original[:3 * usb.BLOCK])
        self.image = original[:usb.BLOCK] + b"changed" + original[usb.BLOCK + 7:]
        def match(esp, entries):
            for offset, data in entries:
                if data != self.image[offset:offset + len(data)]:
                    raise ValueError("mismatch")
        self.tool.verify_flash.side_effect = match
        self.tool.read_flash.reset_mock()
        self.tool.read_flash.side_effect = self.read
        path = self.program()
        self.assertEqual(path.read_bytes(), self.image)
        self.assertEqual([c.args[1] for c in self.tool.read_flash.call_args_list][:2], [usb.BLOCK, usb.BLOCK * 3])
        self.tool.write_flash.assert_not_called()

    def test_protected_wrong_or_unsupported_board_never_writes(self):
        for secure, encrypted, mode, name in [(True, False, False, "ESP32"), (False, True, False, "ESP32"),
                                               (False, False, True, "ESP32"), (False, False, False, "ESP32-S3")]:
            self.chip.get_secure_boot_enabled.return_value = secure
            self.chip.get_flash_encryption_enabled.return_value = encrypted
            self.chip.secure_download_mode, self.chip.CHIP_NAME = mode, name
            with self.assertRaises(usb.Problem):
                self.program()
        self.chip.CHIP_NAME = "ESP32"
        for size in (None, "2MB"):
            self.tool.detect_flash_size.return_value = size
            with self.assertRaises(usb.Problem):
                self.program()
        self.tool.read_flash.assert_not_called()
        self.tool.write_flash.assert_not_called()

    def test_failed_flash_or_verify_does_not_report_success(self):
        logger = self.tool.log.progress_bar
        def verify(esp, items):
            if items == self.parts:
                raise OSError()
        for failure in ("write", "verify"):
            self.tool.write_flash.side_effect = OSError() if failure == "write" else None
            self.tool.verify_flash.side_effect = verify
            with self.assertRaisesRegex(usb.Problem, "書き込み|照合"):
                self.program()
            self.assertIs(self.tool.log.progress_bar, logger)
        self.assertFalse(list(self.folder.iterdir()))

    def test_read_retry_requires_same_board_and_never_retries_writing(self):
        expected = self.folder / "flash.bin"
        with (patch.dict(sys.modules, esptool=self.tool), patch.object(usb.time, "sleep"),
              patch.object(usb, "connect") as connect, patch.object(usb, "program") as program):
            connect.return_value.__enter__.return_value = self.chip
            self.chip.read_mac.return_value = (1, 2, 3, 4, 5, 6)
            program.side_effect = [usb.ReadInterrupted(), expected]
            self.assertEqual(usb.transfer("COM7", False), expected)
            self.assertEqual(connect.call_count, 2)
            self.assertEqual(self.tool.reset_chip.call_count, 2)
            self.assertEqual(self.report.call_args_list[-1].kwargs["phase"], "retry")
            program.reset_mock()
            program.side_effect = usb.Problem("書き込みが中断")
            with self.assertRaisesRegex(usb.Problem, "書き込み"):
                usb.transfer("COM7", True)
            self.assertEqual(program.call_count, 1)
            program.reset_mock()
            program.side_effect = usb.ReadInterrupted()
            with self.assertRaises(usb.ReadInterrupted):
                usb.transfer("COM7", False)
            self.assertEqual(program.call_count, usb.READ_RETRIES + 1)
            program.reset_mock()
            self.chip.read_mac.side_effect = [(1, 2, 3, 4, 5, 6), (6, 5, 4, 3, 2, 1)]
            with self.assertRaisesRegex(usb.Problem, "同じ本体"):
                usb.transfer("COM7", False)
            self.assertEqual(program.call_count, 1)

    def test_requires_consent(self):
        with patch.object(usb, "transfer") as transfer, patch.object(sys, "argv", ["usb_transfer.py", "install"]):
            with contextlib.redirect_stdout(io.StringIO()), self.assertRaises(usb.Problem):
                usb.main()
            transfer.assert_not_called()


if __name__ == "__main__":
    unittest.main()
