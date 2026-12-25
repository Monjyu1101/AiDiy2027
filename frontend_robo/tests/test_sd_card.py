"""実ドライブを開かずに、候補・照合・書き込み失敗時の扱いを検査する。"""
from contextlib import contextmanager, nullcontext
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

ROBO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROBO / "desktop"))
sys.path.insert(0, str(ROBO / "piecar"))
import sd_card as card
import sd_image as sd
import sd_windows as win
from _build_environment import child_output


def disk():
    return dict(number=3, model="reader", bus="USB", pnp="address", device="reader-path",
                boot=False, system=False, offline=False, readonly=False, clustered=False,
                media=True, online=True, loaded=True, sector=512, size=32_000_000_000, change="01000000",
                count=1, parts=[dict(letter="E", label="bootfs", boot=False, system=False,
                                     paths=["E:\\", "\\\\?\\Volume{00000000-0000-0000-0000-000000000001}\\"])])


class BuildOutput(unittest.TestCase):
    def test_wsl_image_build_inherits_proxy_variables_only_in_child_environment(self):
        supplied = {"HTTPS_PROXY": "http://proxy.invalid:8080", "NO_PROXY": "localhost,127.0.0.1",
                    "WSLENV": "AIDIY_OTHER/p:HTTPS_PROXY/p"}
        with patch.dict(os.environ, supplied, clear=True), patch.object(sd.os, "name", "nt"), \
             patch.object(sd.shutil, "which", return_value="wsl.exe"), \
             patch.object(sd, "command", side_effect=[b"/repo/_build_sd.py\n", b"/aidiy\n"]), \
             patch.object(sd.subprocess, "run") as execute, patch.object(sd, "verify"):
            class Image:
                stem = "piecar_wifi"
            sd.create_image("/repo/_build_sd.py", "/aidiy", Image(), "sources", replace=False)
            child = execute.call_args.kwargs["env"]
            self.assertEqual(child["WSLENV"], "AIDIY_OTHER/p:HTTPS_PROXY/u:NO_PROXY/u")
            self.assertEqual(child["HTTPS_PROXY"], supplied["HTTPS_PROXY"])
            self.assertEqual(child["NO_PROXY"], supplied["NO_PROXY"])
            self.assertNotIn(supplied["HTTPS_PROXY"], execute.call_args.args[0])
            self.assertEqual(os.environ["WSLENV"], supplied["WSLENV"])

    def test_wsl_output_utf16_and_linux_output_utf8(self):
        for encoding in ("utf-16", "utf-16-le"):
            exc = subprocess.CalledProcessError(
                1, ["wsl.exe", "--exec", "wslpath"],
                output="WSL ディストリビューションが未登録です。".encode(encoding),
                stderr="ファイルを開けません。".encode("utf-8"),
            )
            self.assertEqual(child_output(exc), "WSL ディストリビューションが未登録です。\nファイルを開けません。")


class Candidates(unittest.TestCase):
    @unittest.skipUnless(os.name == "nt", "Windows の読み取り専用ドライブ一覧")
    def test_inventory_retries_once_on_temporary_windows_failure(self):
        timeout = subprocess.TimeoutExpired("powershell", 12)
        result = subprocess.CompletedProcess([], 0, json.dumps([disk()]).encode("utf-8"))
        with patch.object(subprocess, "run", side_effect=[timeout, result]) as run:
            self.assertEqual(win.inventory(), [disk()])
            self.assertEqual(run.call_count, 2)
        with patch.object(subprocess, "run", side_effect=timeout) as run, self.assertRaisesRegex(ValueError, "一覧を更新"):
            win.inventory()
        self.assertEqual(run.call_count, 2)

    def test_reject_internal_unknown_unsafe_and_inconsistent_devices(self):
        for bus in ("SD", "USB", "MMC"):
            self.assertTrue(win.eligible(dict(disk(), bus=bus)))
        for change in (dict(bus="SATA"), dict(bus="NVMe"), dict(media=False), dict(media=None),
                       dict(loaded=False), dict(boot=True), dict(system=True), dict(offline=True),
                       dict(online=False), dict(readonly=True), dict(clustered=True), dict(sector=4096),
                       dict(pnp=""), dict(size=0), dict(number=-1), dict(count=2), dict(parts=None), dict(size=None)):
            with self.subTest(change=change):
                self.assertFalse(win.eligible(dict(disk(), **change)))
        for change in (dict(letter="C"), dict(boot=True), dict(system=True), dict(paths=["E:\\"]),
                       dict(paths=None), dict(paths=[None]), dict(letter=None)):
            invalid = disk()
            invalid["parts"][0].update(change)
            self.assertFalse(win.eligible(invalid))
        self.assertTrue(win.eligible(dict(disk(), count=0, parts=[])))

    def test_identity_uses_device_partition_and_media_change_not_just_letter(self):
        original = disk()
        key = win.fingerprint(original)
        with patch.object(win, "cards", return_value=[original]):
            self.assertEqual(win.selected(key, sd.IMAGE_BYTES), original)
            with self.assertRaisesRegex(ValueError, "容量"):
                win.selected(key, original["size"] + 512)
        for values in ([], [original, original], [dict(original, pnp="other")],
                       [dict(original, change="02000000")], [dict(original, parts=[])]):
            with patch.object(win, "cards", return_value=values), self.assertRaisesRegex(ValueError, "選択時"):
                win.selected(key, sd.IMAGE_BYTES)

    def test_multi_partition_card_shown_once_without_internal_identity(self):
        drive = disk()
        drive["parts"].append(dict(letter="F", label="other"))
        with patch.object(win, "cards", return_value=[drive]), patch.object(sd, "metadata", return_value="a"*64):
            result = card.list_cards(Path("piecar_wifi.img"))
        self.assertEqual(len(result["cards"]), 1)
        self.assertEqual(result["cards"][0]["drives"], "E: bootfs / F: other")
        self.assertNotIn("reader-path", json.dumps(result))

    def test_revalidate_open_reader_and_card_before_write(self):
        original = disk()
        descriptor = bytearray(48)
        descriptor[10] = 1
        struct.pack_into("<I", descriptor, 28, win.BUS["USB"])
        responses = {
            win.IOCTL_STORAGE_GET_DEVICE_NUMBER: struct.pack("<III", 7, 3, 0),
            win.IOCTL_STORAGE_QUERY_PROPERTY: descriptor,
            win.IOCTL_DISK_GET_LENGTH_INFO: struct.pack("<Q", original["size"]),
            win.IOCTL_STORAGE_CHECK_VERIFY2: bytes.fromhex(original["change"]),
            win.IOCTL_DISK_IS_WRITABLE: b"",
        }
        with patch.object(win, "ioctl", side_effect=lambda _, code, *args: responses[code]):
            original["reader"] = win.reader_signature("handle", original)
            win.validate_handle("handle", original)
            for change in (dict(number=4), dict(bus="SD"), dict(size=512), dict(change="02000000")):
                with self.assertRaises(ValueError):
                    win.validate_handle("handle", dict(original, **change))
            descriptor[-1] = 7
            with self.assertRaises(ValueError):
                win.validate_handle("handle", original)
            descriptor[10] = 0
            with self.assertRaises(ValueError):
                win.reader_signature("handle", original)

    @unittest.skipUnless(os.name == "nt", "Windows のハンドルの模擬")
    def test_lock_all_volumes_before_dismount_and_release_even_on_error(self):
        original = disk()
        original["parts"].append({"paths": [original["parts"][0]["paths"][1].replace("1}", "2}")]})
        calls = []

        @contextmanager
        def fake_open(path, *args):
            try:
                yield path
            finally:
                calls.append("close")

        def control(_, code):
            calls.append(code)
            if calls.count(win.FSCTL_LOCK_VOLUME) == 2:
                raise OSError("busy")

        with patch.object(win, "kernel"), patch.object(win.ct, "get_last_error", return_value=0), \
                patch.object(win, "selected", return_value=original), patch.object(win, "device", fake_open), \
                patch.object(win, "validate_handle"), patch.object(win, "device_number", return_value=3), \
                patch.object(win, "ioctl", side_effect=control), self.assertRaisesRegex(OSError, "busy"):
            with win.locked_card("unused", 512, Path(__file__)):
                self.fail("ロックに失敗したカードを開いた")
        self.assertEqual(calls, [win.FSCTL_LOCK_VOLUME, win.FSCTL_LOCK_VOLUME, "close", "close", "close"])


class DirectSetup(unittest.TestCase):
    def setUp(self):
        self.before = dict(disk(), reader="reader-signature")
        self.after = dict(disk(), reader="reader-signature", signature=111)
        self.after["parts"][0].update(offset=8388608, size=536870912, letter="F")
        self.volume = self.after["parts"][0]["paths"][1]

    def test_require_same_card_and_mount_not_same_letter(self):
        self.assertEqual(card.direct_partition(self.before, [self.after]), ("F", self.volume))
        self.assertIsNone(card.direct_partition(self.before, []))
        self.assertIsNone(card.direct_partition(self.before, [dict(self.after, number=2)]))
        for change in (dict(reader="other"), dict(pnp="other"), dict(change="02000000"), dict(size=1234)):
            with self.assertRaises(ValueError):
                card.direct_partition(self.before, [dict(self.after, **change)])
        for change in (dict(label="other"), dict(offset=0), dict(size=0), dict(letter="")):
            changed = dict(self.after, parts=[dict(self.after["parts"][0], **change)])
            self.assertIsNone(card.direct_partition(self.before, [changed]))

    def test_prepare_only_verified_matching_volume(self):
        setup = Mock(PC=Path("pc"))
        peers = {"test"}
        setup.windows_info.return_value = peers
        setup.windows_channel.return_value = 36
        setup.pc_identity.return_value = {}
        report = Mock()
        with patch.object(win, "cards", return_value=[self.after]), \
                patch.object(win, "device", side_effect=lambda path: nullcontext(path)), \
                patch.object(win, "device_number", return_value=self.before["number"]) as number, \
                patch.object(win, "reader_signature", return_value=self.before["reader"]), \
                patch.object(win, "media_number", return_value=self.before["change"]):
            card.setup_direct(self.before, setup, {}, peers, report)
            setup.prepare.assert_called_once_with(Path(self.volume), setup.PC, peers, "JP",
                                                  preferred=36, archive_existing=True)
            setup.windows_info.assert_called_once_with("F", expected_disk=3)
            setup.windows_channel.assert_called_once_with()
            self.assertEqual([c.args[0] for c in report.call_args_list], ["mount", "setup"])
            setup.prepare.reset_mock()
            number.return_value = 4
            with self.assertRaises(ValueError):
                card.setup_direct(self.before, setup, {}, peers, report)
            setup.prepare.assert_not_called()

    def test_preflight_and_readback_are_mandatory(self):
        setup = Mock()
        with patch.dict(sys.modules, prepare_card=setup), patch.object(win, "selected", return_value=self.before), \
                patch.object(card, "elevated") as write, patch.object(card, "setup_direct") as prepare:
            with self.assertRaises(ValueError):
                card.write_and_setup("piecar_bt", "a", "b", Mock())
            setup.find_openssl.side_effect = FileNotFoundError()
            with self.assertRaises(FileNotFoundError):
                card.write_and_setup("piecar_wifi", "a", "b", Mock())
            write.assert_not_called()
            setup.find_openssl.side_effect = None
            write.side_effect = ValueError("bad readback")
            with self.assertRaisesRegex(ValueError, "bad readback"):
                card.write_and_setup("piecar_wifi", "a", "b", Mock())
            prepare.assert_not_called()
            write.side_effect = None
            prepare.side_effect = OSError("no mount")
            with self.assertRaisesRegex(ValueError, "イメージ照合済み.*初回設定"):
                card.write_and_setup("piecar_wifi", "a", "b", Mock())

    def test_direct_only_accepts_provisioned_manual_drive(self):
        identity, sha = "a" * 64, "b" * 64
        with patch.object(card, "os") as system, patch.object(card, "elevated") as raw, \
                patch.object(card, "write_and_setup") as setup, patch.object(card, "emit") as emit:
            system.name = "nt"
            for action, product in (("write", "piecar_wifi"), ("write-setup", "piecar_wifi"),
                                    ("write-setup-drive", "piecar_bt")):
                self.assertEqual(card.main([action, product, identity, sha]), 2)
            raw.assert_not_called()
            setup.assert_not_called()
            emit.assert_not_called()
            self.assertEqual(card.main(["write-setup-drive", "piecar_wifi", identity, sha]), 0)
            setup.assert_called_once()
            self.assertEqual(setup.call_args.args[:3], ("piecar_wifi", identity, sha))
            emit.assert_called_once_with(done=True, configured=True, drive=True)
            raw.assert_not_called()
            setup.reset_mock()
            emit.reset_mock()
            self.assertEqual(card.main(["write", "piecar_bt", identity, sha]), 0)
            raw.assert_called_once()
            setup.assert_not_called()
            emit.assert_called_once_with(done=True)


class FakeCard(BytesIO):
    flushed = False

    def transfer(self, block, *, write):
        if write:
            self.write(block)
        else:
            if not self.flushed:
                raise AssertionError("書き込みがフラッシュされていません")
            self.readinto(block)

    def flush(self):
        self.flushed = True


@unittest.skipUnless(os.name == "nt", "Windows の管理者確認・共有メモリの模擬")
class Approval(unittest.TestCase):
    def setUp(self):
        self.shell = self.enterContext(patch.object(card.ct, "WinDLL")).return_value
        self.kernel = self.enterContext(patch.object(win, "kernel"))
        self.kernel.WaitForSingleObject.return_value = 0
        self.write = self.enterContext(patch.object(card, "write_card"))
        self.events = []

    def launch(self):
        card.elevated("piecar_wifi", "a" * 64, "b" * 64, lambda *event: self.events.append(event))

    def test_cancelled_approval_does_not_open_media(self):
        self.shell.ShellExecuteExW.return_value = False
        with patch.object(card.ct, "get_last_error", return_value=1223), self.assertRaisesRegex(ValueError, "キャンセル"):
            self.launch()
        self.write.assert_not_called()
        self.kernel.WaitForSingleObject.assert_not_called()

    def test_worker_result_requires_exit_and_verified_readback(self):
        def run_as(info):
            args = info._obj
            self.assertEqual(args.verb, "runas")
            self.assertEqual(args.file, sys._base_executable)
            self.assertIn(str(Path(card.__file__).resolve()), args.args)
            self.code = card.main(["worker", *args.args.split(" worker ")[1].split()])
            args.process = 123
            return True

        def exit_code(handle, result):
            self.assertEqual(handle, 123)
            result._obj.value = self.code
            return True

        self.shell.ShellExecuteExW.side_effect = run_as
        self.kernel.GetExitCodeProcess.side_effect = exit_code
        self.write.side_effect = lambda image, identity, sha, report: report("verify", 100)
        self.launch()
        self.assertEqual(self.events, [("elevate", 0), ("verify", 100)])
        self.write.side_effect = lambda image, identity, sha, report: report("write", 100)
        with self.assertRaisesRegex(ValueError, "中断"):
            self.launch()
        self.write.side_effect = ValueError("照合失敗")
        with self.assertRaisesRegex(ValueError, "照合失敗"):
            self.launch()
        self.assertEqual(self.kernel.CloseHandle.call_count, 3)


class ImageAndWrite(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.home = Path(temporary.name).resolve()
        self.image = sd.destination(self.home, "piecar_bt")
        self.image.parent.mkdir(parents=True)
        self.assertEqual(self.image, self.home / "bin/piecar_bt/piecar_bt.img")
        self.assertEqual(sd.destination(self.home, "piecar_wifi"), self.home / "bin/piecar_wifi/piecar_wifi.img")
        header = bytearray(512)
        header[-2:] = b"\x55\xaa"
        for i, part in enumerate(sd.PARTITIONS):
            struct.pack_into("<B3xII", header, 450 + i * 16, *part)
        self.content = bytes(header) + b"\xa5" * 1024
        self.sha = sha256(self.content).hexdigest()
        self.image.write_bytes(self.content)
        self.manifest = self.image.with_suffix(".manifest.json")
        self.info = dict(product="piecar_bt", format=sd.PRODUCTS["piecar_bt"], base_sha256=sd.SHA, image_sha256=self.sha)
        self.manifest.write_text(json.dumps(self.info), encoding="utf-8")
        self.image.with_suffix(".img.sha256").write_text(f"{self.sha}  {self.image.name}\n", encoding="utf-8")
        self.enterContext(patch.object(sd, "IMAGE_BYTES", len(self.content)))
        self.enterContext(patch.object(card, "CHUNK", 1024))
        self.enterContext(patch.object(win, "image_reader", os.open))

    def test_success_exact_bytes_flush_readback_and_progress(self):
        target = FakeCard(b"\0" * 2048)
        events = []
        with patch.object(win, "locked_card", return_value=nullcontext(target)) as lock:
            card.write_card(self.image, "id", self.sha, lambda *args: events.append(args))
        lock.assert_called_once_with("id", len(self.content), self.image)
        self.assertEqual(target.getvalue(), self.content + bytes(512))
        self.assertEqual([phase for phase, value in events if value == 0], ["check", "lock", "write", "verify"])
        self.assertEqual(events[-1], ("verify", 100))

    def test_bad_source_never_opens_target(self):
        with patch.object(win, "locked_card") as lock:
            with self.assertRaises(ValueError):
                card.write_card(self.image, "id", "0"*64, Mock())
            self.image.write_bytes(self.content[:-1] + b"!")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                card.write_card(self.image, "id", self.sha, Mock())
            self.image.write_bytes(bytes(len(self.content)))
            with self.assertRaisesRegex(ValueError, "パーティション"):
                card.write_card(self.image, "id", self.sha, Mock())
            self.manifest.write_text(json.dumps(dict(self.info, product="piecar_wifi")), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "機種"):
                card.write_card(self.image, "id", self.sha, Mock())
            lock.assert_not_called()

    def test_reject_partial_write_and_corrupt_readback(self):
        with self.assertRaisesRegex(OSError, "途中"):
            card.transfer(BytesIO(b"short"), FakeCard(), 512, self.sha, Mock())

        class Corrupt(FakeCard):
            def flush(self):
                super().flush()
                self.seek(800)
                self.write(b"!")

        with self.assertRaisesRegex(ValueError, "読み戻し"):
            card.transfer(BytesIO(self.content), Corrupt(), len(self.content), self.sha, Mock())

    def test_reject_old_and_malformed_manifests_before_opening_target(self):
        with patch.object(win, "locked_card") as lock:
            for data in ([], dict(self.info, format="aidiy-piecar-sd-v3"), dict(self.info, image_sha256=None)):
                self.manifest.write_text(json.dumps(data), encoding="utf-8")
                with self.assertRaises(ValueError):
                    card.write_card(self.image, "id", self.sha, Mock())
            lock.assert_not_called()

    def test_both_checks_reject_missing_and_data_only_files(self):
        for product in sd.PRODUCTS:
            folder = self.home / "empty"
            image = sd.destination(folder, product)
            image.parent.mkdir(parents=True)
            (image.parent / "old-version.img").write_bytes(b"old")
            with patch.object(sd, "source_digest", return_value="a" * 64), patch.object(sd, "fetch") as fetch, \
                    self.assertRaises(ValueError) as missing:
                sd.build(Path("_build.py"), folder, product, check=True)
            self.assertIn(f"frontend_robo/{product} で python _build.py ", str(missing.exception))
            self.assertNotIn("--replace", str(missing.exception))
            fetch.assert_not_called()
            image.write_bytes(b"FAT32")
            with self.assertRaisesRegex(ValueError, "python _build.py"):
                sd.verify(image)

    def test_direct_requires_matching_protocol_before_opening_target(self):
        image = sd.destination(self.home, "piecar_wifi")
        image.parent.mkdir(parents=True)
        image.write_bytes(self.content)
        image.with_suffix(".img.sha256").write_text(f"{self.sha}  {image.name}\n", encoding="utf-8")
        manifest = image.with_suffix(".manifest.json")
        info = dict(self.info, product="piecar_wifi", format=sd.PRODUCTS["piecar_wifi"])
        current = dict(info, protocol="aidiy.robo", version="0.10.0")
        with patch.object(win, "locked_card") as lock:
            for data in (info, dict(current, protocol="other"), dict(current, version="0.9.0")):
                manifest.write_text(json.dumps(data), encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "プロトコル") as failure:
                    card.write_card(image, "id", self.sha, Mock())
                message = str(failure.exception)
                self.assertIn("情報がありません" if data is info else "一致しません", message)
                self.assertIn("aidiy.robo 0.10.0", message)
                self.assertIn("python _build.py --target piecar-wifi", message)
                self.assertNotIn("--replace", message)
            lock.assert_not_called()
        manifest.write_text(json.dumps(current), encoding="utf-8")
        self.assertEqual(sd.metadata(image), self.sha)

    def test_direct_rebuild_replaces_only_after_protocol_verification(self):
        image = sd.destination(self.home, "piecar_wifi")
        image.parent.mkdir(parents=True)
        image.write_bytes(self.content)
        image.with_suffix(".img.sha256").write_text(f"{self.sha}  {image.name}\n", encoding="utf-8")
        info = dict(self.info, product=image.stem, format=sd.PRODUCTS[image.stem])
        image.with_suffix(".manifest.json").write_text(json.dumps(info), encoding="utf-8")
        before = {p: p.read_bytes() for p in image.parent.iterdir()}
        entry = ROBO / "piecar_wifi/_build.py"
        sources = "a" * 64
        self.enterContext(patch.object(sd, "source_digest", return_value=sources))
        with patch.object(sd, "create_image") as create:
            with self.assertRaisesRegex(ValueError, "--target piecar-wifi"):
                sd.build(entry, self.home, image.stem, check=True)
            create.assert_not_called()
            sd.build(entry, self.home, image.stem)
            create.assert_called_once_with(entry, self.home, image, sources, replace=True)

        # 旧イメージが残った状態で、新しいイメージ側の照合に失敗しても置換しない。
        (self.home / "header").write_bytes(self.content[:512])
        (self.home / "boot").write_bytes(b"B" * 512)
        (self.home / "root").write_bytes(b"R" * 512)
        (self.home / "PIECAR.TXT").write_bytes(b"guide")
        manifest = self.home / "manifest.json"
        manifest.write_text(json.dumps(info), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "プロトコル"):
            sd.publish(self.home, image, manifest, sources=sources, replace=True)
        self.assertEqual({p: p.read_bytes() for p in image.parent.iterdir()}, before)

        manifest.write_text(json.dumps(dict(info, **sd.direct_protocol())), encoding="utf-8")
        sd.publish(self.home, image, manifest, sources=sources, replace=True)
        self.assertNotEqual(sd.digest(image), self.sha)
        with patch.object(sd, "create_image") as create:
            sd.build(entry, self.home, image.stem)
            create.assert_not_called()
        sd.build(entry, self.home, image.stem, check=True)
        self.assertEqual(self.image.read_bytes(), self.content)


if __name__ == "__main__":
    unittest.main()
