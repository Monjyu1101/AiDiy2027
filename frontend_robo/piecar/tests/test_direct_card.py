from hashlib import sha256
import importlib.util
from io import BytesIO
import json
from pathlib import Path
import subprocess
import ssl
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch


ROOT = Path(__file__).resolve().parents[1]


def module(name, source):
    spec = importlib.util.spec_from_file_location(name, ROOT / source)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


card = module("prepare_card", "sd/prepare_card.py")
radio = module("direct_radio", "raspi/direct_radio.py")
startup = module("start_direct", "raspi/core.py")
PEER = "02:10:22:33:44:55"


class Card(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.pc, self.boot = Path(folder.name) / "pc", Path(folder.name) / "boot"
        self.pc.mkdir()
        self.boot.mkdir()
        (self.boot / "PIECAR.TXT").write_bytes((card.SD / "PIECAR.TXT").read_bytes())
        (self.boot / "issue.txt").write_bytes((card.SD / "issue.txt").read_bytes().replace(b"\r\n", b"\n"))
        self.original = (b"console=serial0,115200 console=tty1 root=PARTUUID=abcd0123-02 "
                         b"rootfstype=ext4 fsck.repair=yes rootwait\n")
        (self.boot / "cmdline.txt").write_bytes(self.original)
        (self.pc / "piecar.json").write_text(
            '{"name":"AiDiy PieCar Wi-Fi","address":"172.31.250.1","port":18473,'
            '"certificate":"piecar-wifi-cert.pem","tokenFile":"piecar-wifi-token.txt"}', encoding="utf-8")

    def verify(self, folder):
        for line in (folder / "FILES.SHA").read_text(encoding="ascii").splitlines():
            digest, name = line.split("  ")
            self.assertEqual(sha256((folder / name).read_bytes()).hexdigest(), digest)
        self.assertEqual((folder / "CMDLINE.BAK").read_bytes(), self.original)
        for file in folder.glob("*.sh"):
            self.assertNotIn(b"\r", file.read_bytes())
        for file in folder.glob("*.py"):
            compile(file.read_bytes(), file.name, "exec")

    def test_setup_and_connection_update_keep_the_original_identity(self):
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        first = self.boot / "AIDIYDIR"
        self.verify(first)
        self.assertTrue((self.pc / card.MONITOR).is_file())
        self.assertTrue((first / "piecar_lcd.py").is_file())
        self.assertTrue((first / "direct_bluetooth.py").is_file())
        self.assertTrue((first / "piecar_gatt.py").is_file())
        self.assertIn("bluetooth.service", (first / "bluetooth.conf").read_text(encoding="ascii"))
        self.assertTrue((first / "piecar_monitor.py").is_file())
        self.assertFalse(list(self.boot.rglob(card.MONITOR)))
        self.assertFalse((self.pc / "key.pem").exists())
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(first / "cert.pem", first / "key.pem")
        token = (first / "token.txt").read_bytes()
        self.assertEqual((self.pc / "piecar-wifi-token.txt").read_bytes(), token)
        self.assertIn("--drive", (first / "direct.conf").read_text(encoding="ascii"))
        self.assertEqual((first / "update.pub").read_bytes(), card.update_public_key(self.pc))
        self.assertFalse(list(self.boot.rglob(card.SIGNER)))
        self.assertEqual(len((first / "update.pub").read_bytes()), 44)
        with self.assertRaises(ValueError):
            card.update_connection(self.boot, self.pc)
        for name in ("key.pem", "token.txt", "peers.txt"):
            (first / name).unlink()
        (self.boot / "cmdline.txt").write_bytes(self.original)
        (self.boot / "PIECAR.LOG").write_text("Direct setup complete\n", encoding="ascii")
        with self.assertRaises(FileExistsError):
            card.prepare(self.boot, self.pc, {PEER}, "JP")
        public = (first / "cert.pem").read_bytes()
        (first / "cert.pem").write_bytes(b"mismatched")
        with self.assertRaises(ValueError):
            card.update_connection(self.boot, self.pc)
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)
        (first / "cert.pem").write_bytes(public)
        update = card.update_connection(self.boot, self.pc)
        self.verify(update)
        self.assertEqual((update / "update.pub").read_bytes(), (first / "update.pub").read_bytes())
        for name, data in card.programs().items():
            self.assertEqual((update / name).read_bytes(), data)
        self.assertFalse({"token.txt", "key.pem", "peers.txt", "wpa.conf", "direct.conf"} &
                         {item.name for item in update.iterdir()})
        self.assertIn(update.name + "/update.sh", (self.boot / "cmdline.txt").read_text(encoding="ascii"))
        self.assertEqual((self.pc / "piecar-wifi-token.txt").read_bytes(), token)
        self.assertEqual((self.pc / "piecar-wifi-cert.pem").read_bytes(), public)

    def test_no_persistent_channel_or_ip_pool_on_new_sd(self):
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        raw = (self.boot / "AIDIYDIR" / "wpa.conf").read_bytes()
        self.assertEqual(radio.TRANSIENT.sub(b"", raw), raw)
        self.assertIn(b"persistent_reconnect=1", raw)

    def test_second_pc_keeps_first_credentials_and_has_no_signing_key(self):
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        first = self.boot / "AIDIYDIR"
        settings = (first / "wpa.conf").read_bytes()
        self.assertNotIn(b"p2p_pref_chan", settings)
        self.assertNotIn(b"p2p_oper_channel", settings)
        pc2 = self.pc.parent / "pc2"
        pc2.mkdir()
        (pc2 / card.PROFILE).write_bytes((self.pc / card.PROFILE).read_bytes())
        other = {"02:aa:bb:cc:dd:11"}
        with self.assertRaises(ValueError):
            card.add_pc(self.boot, pc2, other)
        for name in ("key.pem", "token.txt", "peers.txt"):
            (first / name).unlink()
        (self.boot / "cmdline.txt").write_bytes(self.original)
        (self.boot / "PIECAR.LOG").write_bytes(b"Direct setup complete\n")
        previous = {n: (self.pc / n).read_bytes() for n in (card.TOKEN, card.CERT, card.SIGNER)}
        with self.assertRaises(FileExistsError):
            card.add_pc(self.boot, self.pc, other)
        card.add_pc(self.boot, pc2, other)
        self.assertFalse((pc2 / card.SIGNER).exists())
        self.assertEqual((pc2 / card.CERT).read_bytes(), previous[card.CERT])
        with self.assertRaisesRegex(ValueError, "初回設定に使ったPC"):
            card.update_connection(self.boot, pc2)
        self.assertFalse((pc2 / card.SIGNER).exists())
        token = (pc2 / card.TOKEN).read_bytes().strip()
        self.assertNotEqual(token, previous[card.TOKEN].strip())
        for name, value in previous.items():
            self.assertEqual((self.pc / name).read_bytes(), value)
        path = first / "PC2.JSON"
        self.assertFalse((first / "PC2.NEW").exists())
        self.assertNotIn(token, path.read_bytes())
        self.assertNotIn(previous[card.TOKEN].strip(), path.read_bytes())
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)
        self.assertEqual((first / "wpa.conf").read_bytes(), settings)
        record = radio.second_controller(first / "cert.pem", path)
        self.assertEqual(record["照合値"], sha256(token).hexdigest())
        self.assertEqual(record["無線"], sorted(other))
        self.assertNotIn("優先チャンネル", json.loads(path.read_bytes()))
        path.write_text(json.dumps(record | {"優先チャンネル": 6}), encoding="utf-8")
        self.assertEqual(radio.second_controller(first / "cert.pem", path), record)
        with self.assertRaises(FileExistsError):
            card.add_pc(self.boot, pc2, other)
        for bad in ({"車体": "other"}, {"無線": []}, {"照合値": "bad"}, {"優先チャンネル": True}):
            path.write_text(json.dumps(record | bad), encoding="utf-8")
            with patch.object(radio, "mark"):
                self.assertIsNone(radio.second_controller(first / "cert.pem", path))

    def test_drive_and_channel_options_are_strict(self):
        for invalid in (1, 0, "false", None):
            with self.assertRaises(ValueError):
                card.update_connection(self.boot, self.pc, drive=invalid)
        for option in ({"preferred": 36}, {"channel": 11}):
            with self.assertRaises(TypeError):
                card.update_connection(self.boot, self.pc, **option)

    def test_rewrite_requires_explicit_backup_and_configures_manual_drive(self):
        (self.pc / card.CERT).write_bytes(b"previous certificate")
        (self.pc / card.TOKEN).write_bytes(b"previous token")
        before = card.pc_identity(self.pc, True)
        with self.assertRaises(FileExistsError):
            card.prepare(self.boot, self.pc, {PEER}, "JP")
        self.assertFalse((self.boot / "AIDIYDIR").exists())
        card.prepare(self.boot, self.pc, {PEER}, "JP", archive_existing=True)
        stage = self.boot / "AIDIYDIR"
        self.verify(stage)
        backup, = (self.pc / "piecar_history").iterdir()
        self.assertEqual({p.name: p.read_bytes() for p in backup.iterdir()}, before)
        self.assertIn(b"country=JP\n", (stage / "wpa.conf").read_bytes())
        self.assertNotIn(b"p2p_oper_channel", (stage / "wpa.conf").read_bytes())
        self.assertEqual((stage / "direct.conf").read_bytes(), card.service_config())
        self.assertTrue(card.service_config().endswith(b" --drive\n"))
        self.assertIn(card.BOOT_ARGS.encode(), (self.boot / "cmdline.txt").read_bytes())
        for name, src in ((card.CERT, "cert.pem"), (card.TOKEN, "token.txt")):
            self.assertEqual((self.pc / name).read_bytes(), (stage / src).read_bytes())
            self.assertNotEqual((self.pc / name).read_bytes(), before[name])
        self.assertFalse(list(self.pc.rglob("key.pem")))

    def test_cancel_on_incomplete_identity_or_failed_schedule(self):
        (self.pc / card.CERT).write_bytes(b"previous certificate")
        with self.assertRaises(ValueError):
            card.prepare(self.boot, self.pc, {PEER}, "JP", archive_existing=True)
        self.assertFalse((self.boot / "AIDIYDIR").exists())
        (self.pc / card.TOKEN).write_bytes(b"previous token")
        before = card.pc_identity(self.pc, True)
        with patch.object(card, "schedule", side_effect=OSError("readback")), self.assertRaises(OSError):
            card.prepare(self.boot, self.pc, {PEER}, "JP", archive_existing=True)
        self.assertEqual(card.pc_identity(self.pc, True), before)
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)

    def test_failed_identity_activation_restores_pair(self):
        (self.pc / card.CERT).write_bytes(b"previous certificate")
        (self.pc / card.TOKEN).write_bytes(b"previous token")
        before = card.pc_identity(self.pc, True)
        (self.boot / "cert.pem").write_bytes(b"new certificate")
        (self.boot / "token.txt").write_bytes(b"new token")
        replace = card.os.replace
        def fail_second(source, dest):
            if dest == self.pc / card.TOKEN:
                raise OSError("busy")
            return replace(source, dest)
        with patch.object(card.os, "replace", side_effect=fail_second), self.assertRaises(OSError):
            card.activate_identity(self.pc, before, self.boot)
        self.assertEqual(card.pc_identity(self.pc, True), before)

    def test_firstboot_preserves_new_partition_id_and_rejects_other_changes(self):
        initial = self.original.rstrip() + b" resize\n"
        (self.boot / "cmdline.txt").write_bytes(initial)
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        stage = self.boot / "AIDIYDIR"
        script = (stage / "firstboot.sh").read_text(encoding="utf-8").split("<<'PY'\n", 1)[1].split("\nPY\n", 1)[0]
        def run():
            return subprocess.run([sys.executable, "-B", "-X", "utf8", "-", str(stage), str(self.boot)],
                                  input=script.encode("utf-8"), cwd=stage, capture_output=True)
        pending = (self.boot / "cmdline.txt").read_bytes()
        resized = pending.replace(b"abcd0123-02", b"9876dcba-02").replace(b" resize", b"")
        for invalid in (resized.replace(b"-02", b"-01"), resized.replace(b" rootwait", b" rootwait debug"),
                        resized.replace(b"AIDIYDIR", b"OTHER")):
            (self.boot / "cmdline.txt").write_bytes(invalid)
            self.assertNotEqual(run().returncode, 0)
            self.assertFalse((self.boot / "cmdline.new").exists())
        (self.boot / "cmdline.txt").write_bytes(resized)
        result = run()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.boot / "cmdline.new").read_bytes(), self.original.replace(b"abcd0123", b"9876dcba"))
        self.assertEqual((stage / "CMDLINE.BAK").read_bytes(), initial)

    def test_does_not_change_custom_spi_config(self):
        custom = b"#dtparam=spi=on\ndtparam=spi=off\n"
        (self.boot / "config.txt").write_bytes(custom)
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        self.assertFalse((self.boot / "AIDIYDIR/SPI.NEW").exists())
        self.assertEqual((self.boot / "config.txt").read_bytes(), custom)

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_full_firstboot_with_resize_in_isolated_directories(self):
        original = self.original.rstrip() + b" resize\n"
        line = self.boot / "cmdline.txt"
        line.write_bytes(original)
        config = self.boot / "config.txt"
        config.write_bytes(b"#dtparam=spi=on\n")
        guide = (card.SD / "PIECAR.TXT").read_text(encoding="utf-8")
        (self.boot / "PIECAR.TXT").write_text(guide.partition("\n\n")[0] + "\n\n操作案内\n", encoding="utf-8")
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        stage = self.boot / "AIDIYDIR"
        line.write_bytes(line.read_bytes().replace(b"abcd0123", b"9876dcba").replace(b" resize", b""))
        root = self.pc / "test-root"
        etc, app = root / "etc", root / "app"
        units = etc / "systemd/system"
        (units / "multi-user.target.wants").mkdir(parents=True)
        (units / "aidiy-piecar-wifi.service").touch()
        (app / "vendor").mkdir(parents=True)
        script = (stage / "firstboot.sh").read_text(encoding="utf-8")
        script = script.replace("boot=/boot/firmware", f"boot={self.boot}")
        script = script.replace("app=/opt/aidiy/piecar-wifi", f"app={app}").replace("/etc/", f"{etc}/")
        script = script.replace("\nsync\n", "\n:\n")
        subprocess.run(["sh", "-eu", "-c", script], check=True, cwd=root)
        self.assertEqual(config.read_bytes(), b"#dtparam=spi=on\n")
        self.assertEqual(line.read_bytes(), self.original.replace(b"abcd0123", b"9876dcba"))
        self.assertIn("Direct setup complete", (self.boot / "PIECAR.LOG").read_text(encoding="ascii"))
        cfg = etc / "aidiy/piecar-wifi"
        self.assertNotIn(b"p2p_oper_channel", (cfg / "wpa.conf").read_bytes())
        self.assertEqual((self.pc / card.CERT).read_bytes(), (cfg / "cert.pem").read_bytes())
        self.assertEqual((self.pc / card.TOKEN).read_bytes(), (cfg / "token.txt").read_bytes())
        self.assertTrue((units / "multi-user.target.wants/aidiy-piecar-wifi.service").is_file())
        self.assertEqual((cfg / "update.pub").read_bytes(), card.update_public_key(self.pc))
        self.assertEqual((units / "aidiy-piecar-wifi.service.d/10-pc.conf").read_bytes(), card.service_config())
        self.assertIn("Direct mode drive-v4", (self.boot / "PIECAR.LOG").read_text(encoding="ascii"))
        for folder in (app, self.boot):
            self.assertEqual((folder / "PIECAR.TXT").read_text(encoding="utf-8"), guide)
        for name, data in card.programs().items():
            self.assertEqual((app / name).read_bytes(), data)
        for name in ("key.pem", "token.txt", "peers.txt"):
            self.assertFalse((stage / name).exists())
            self.assertTrue((cfg / name).is_file())

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_run_update_script_in_isolated_directories(self):
        self.run_update(was_driving=False)

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_update_channel_preserves_registered_group(self):
        self.run_update()

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_update_preferred_channel_and_remove_old_hint(self):
        self.run_update(stale_pool=True)

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_update_selects_drive_only_when_requested(self):
        self.run_update(drive=True, was_driving=False)

    def test_cli_requires_explicit_manual_drive_before_access_to_the_card(self):
        for options in ([], ["--mock"], ["--dr"]):
            result = subprocess.run(
                [sys.executable, "-B", "-X", "utf8", str(card.SD / "prepare_card.py"),
                 "--country", "JP", "--drive-letter", "invalid", *options],
                capture_output=True, encoding="utf-8")
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertIn("--drive", result.stderr)

    def run_update(self, *, was_driving=True, drive=False, stale_pool=False):
        first = self.boot / "AIDIYDIR"
        app, cfg = self.pc / "app", self.pc / "cfg"
        first.mkdir()
        cfg.mkdir()
        (app / "vendor").mkdir(parents=True)
        public = b"-----BEGIN CERTIFICATE-----\ntest\n"
        for folder in (first, cfg):
            (folder / "cert.pem").write_bytes(public)
        settings = b"country=JP\nnetwork={\n\tssid=fixture\n\tdisabled=2\n}\n"
        (cfg / "preferred.txt").write_bytes(b"81:11\n")
        hints = b"p2p_oper_channel=1\np2p_listen_reg_class=81\np2p_pref_chan=81:11\n"
        if stale_pool:
            hints += b"ip_addr_start=172.31.250.30\nip_addr_go=172.31.250.1\n"
        (cfg / "wpa.conf").write_bytes(hints + settings)
        (self.pc / "piecar-wifi-cert.pem").write_bytes(public)
        (first / "update.pub").write_bytes(card.update_public_key(self.pc))
        (self.boot / "PIECAR.LOG").write_text("Direct setup complete\n", encoding="ascii")
        (app / "serve.py").write_bytes(b"old")
        unit = self.pc / "10-pc.conf"
        # 設定変更を要求しない更新では、走行を無効にしてある端末もそのまま保つ。
        original_config = card.service_config()
        if not was_driving:
            original_config = original_config.replace(b" --drive\n", b"\n")
        unit.write_bytes(original_config)
        config = self.boot / "config.txt"
        config.write_bytes(b"dtparam=i2c_arm=on\n#dtparam=spi=on\n")
        stage = card.update_connection(self.boot, self.pc, drive=drive)
        self.assertEqual((stage / "direct.conf").exists(), drive)
        self.assertFalse((stage / "CHANNEL.CFG").exists())
        # All filesystem writes, including the optional systemd change, stay inside this test tree.
        script = (stage / "update.sh").read_text(encoding="utf-8")
        for old, new in (("/boot/firmware", self.boot), ("/etc/aidiy/piecar-wifi", cfg),
                         ("/opt/aidiy/piecar-wifi", app),
                         ("/etc/systemd/system/aidiy-piecar-wifi.service.d/10-pc.conf", unit)):
            self.assertIn("=" + old, script)
            script = script.replace("=" + old, '="' + str(new) + '"')
        # Keep the manifest intact. The harness runs from the same directory as update.sh.
        harness = stage / "harness.sh"
        harness.write_text(script.replace("set -eu", "set -eu\nsync() { :; }"), encoding="utf-8")
        (stage / "serve.py").write_bytes(b"corrupted")
        self.assertNotEqual(subprocess.run(["sh", harness]).returncode, 0)
        self.assertEqual((app / "serve.py").read_bytes(), b"old")
        (stage / "serve.py").write_bytes(card.programs()["serve.py"])
        (cfg / "update.pub").write_bytes(b"different public key")
        self.assertNotEqual(subprocess.run(["sh", harness], capture_output=True).returncode, 0)
        self.assertEqual((app / "serve.py").read_bytes(), b"old")
        (cfg / "update.pub").unlink()
        self.assertEqual(unit.read_bytes(), original_config)
        if drive:
            unit.write_bytes(b"other service\n")
            self.assertNotEqual(subprocess.run(["sh", harness], capture_output=True).returncode, 0)
            self.assertEqual(unit.read_bytes(), b"other service\n")
            unit.write_bytes(original_config)
        else:
            (stage / "direct.conf").write_bytes(card.service_config())
            self.assertNotEqual(subprocess.run(["sh", harness], capture_output=True).returncode, 0)
            (stage / "direct.conf").unlink()
        subprocess.run(["sh", harness], check=True)
        self.assertEqual(config.read_bytes(), b"dtparam=i2c_arm=on\n#dtparam=spi=on\n")
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)
        self.assertIn("Direct update complete", (self.boot / "PIECAR.LOG").read_text(encoding="ascii"))
        self.assertEqual((cfg / "wpa.conf").read_bytes(), settings)
        self.assertEqual((unit.parent / "20-bluetooth.conf").read_bytes(), (stage / "bluetooth.conf").read_bytes())
        packages = app / "vendor/usr/lib/python3/dist-packages"
        self.assertTrue((packages / "dbus_next/__init__.py").is_file())
        self.assertTrue((packages / "PIL/__init__.py").is_file())
        subprocess.run(["python3", "-B", "-c", "import sys; sys.path.insert(0, sys.argv[1]); import direct_dual, direct_bluetooth, core, update",
                        str(packages)], check=True, cwd=app)
        self.assertFalse((cfg / "preferred.txt").exists())
        self.assertIn("Direct channel automatic", (self.boot / "PIECAR.LOG").read_text(encoding="ascii"))
        self.assertEqual(unit.read_bytes(), card.service_config() if drive else original_config)
        self.assertEqual((cfg / "update.pub").read_bytes(), card.update_public_key(self.pc))
        for name, data in card.programs().items():
            self.assertEqual((app / name).read_bytes(), data)

    def test_before_integration_only_registered_card_update_accepts_previous_header(self):
        from hashlib import sha256
        old = "AiDiy PieCar Wi-Fi Direct ／ " + "piecar" + "_wifi.img"
        text = (self.boot / "PIECAR.TXT").read_text(encoding="utf-8")
        previous = old + "\n" + text.split("\n", 1)[1]
        self.assertEqual(sha256(previous.partition("\n\n")[0].encode()).hexdigest(), card.V3_HEADER)
        (self.boot / "PIECAR.TXT").write_text(previous, encoding="utf-8")
        with self.assertRaises(ValueError):
            card.boot_line(self.boot)
        self.assertEqual(card.boot_line(self.boot, updating=True)[0], self.original)
        with self.assertRaises((ValueError, FileNotFoundError)):
            card.update_connection(self.boot, self.pc)
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)

    def test_guide_text_can_change_but_not_product_board_or_os(self):
        guide = (self.boot / "PIECAR.TXT").read_text(encoding="utf-8")
        header = guide.partition("\n\n")[0]
        for text in (header, header + "\n\n", guide.replace("4B", "3B"),
                     guide.replace("piecar.img", "wrong.img")):
            (self.boot / "PIECAR.TXT").write_text(text, encoding="utf-8")
            with self.assertRaises(ValueError):
                card.boot_line(self.boot)
        (self.boot / "PIECAR.TXT").write_text(header + "\n\n別の操作案内", encoding="utf-8")
        self.assertEqual(card.boot_line(self.boot)[0], self.original)
        (self.boot / "issue.txt").write_bytes(b"different OS build\n")
        with self.assertRaises(ValueError):
            card.prepare(self.boot, self.pc, {PEER}, "JP")
        self.assertFalse((self.boot / "AIDIYDIR").exists())
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)

    def test_refuse_other_image_and_modified_boot_flags(self):
        for marker, cmdline in [(b"another image", self.original),
                                ((card.SD / "PIECAR.TXT").read_bytes(), self.original.strip() + b" init=/other")]:
            (self.boot / "PIECAR.TXT").write_bytes(marker)
            (self.boot / "cmdline.txt").write_bytes(cmdline)
            with self.assertRaises(ValueError):
                card.prepare(self.boot, self.pc, {PEER}, "JP")
            self.assertFalse((self.boot / "AIDIYDIR").exists())
            self.assertEqual((self.boot / "cmdline.txt").read_bytes(), cmdline)


class Radio(unittest.TestCase):
    def test_persist_registration_without_learning_permanent_radio_settings(self):
        with tempfile.TemporaryDirectory() as base:
            path = Path(base) / "wpa.conf"
            settings = b"ctrl_interface=/run/fixture\ncountry=JP\nupdate_config=1\n"
            peer = b"network={\n\tssid=fixture\n\tdisabled=2\n}\n"
            transient = b"p2p_pref_chan=115:36\nip_addr_start=172.31.250.30\np2p_listen_channel=11\n"
            path.write_bytes(settings + transient)
            with radio.radio_settings(path, Path(base)) as (file, save):
                self.assertEqual(file.read_bytes(), settings)
                file.write_bytes(settings + transient + peer.replace(b"ssid", b"frequency=5180\n\tssid"))
                save()
                self.assertEqual(path.read_bytes(), settings + peer)
                file.write_bytes(settings + b"network={\n")
                with patch.object(radio, "mark") as log:
                    save()
                    log.assert_called_once_with("registration save incomplete")
                self.assertEqual(path.read_bytes(), settings + peer)
                file.write_bytes(settings + transient + peer)
            self.assertFalse(file.exists())
            self.assertEqual(path.read_bytes(), settings + peer)
            with radio.radio_settings(path, Path(base)) as (file, _):
                self.assertEqual(file.read_bytes(), settings + peer)

    def test_only_confirmed_update_handoff_uses_the_previous_radio_in_the_same_process(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(radio, "RUN", Path(tmp) / "run"), \
             patch.dict(radio.os.environ, {}), patch.object(radio, "mark"), \
             patch.object(radio.subprocess, "run"), patch.object(radio, "second_controller", return_value=None), \
             patch.object(radio, "supplicant") as start:
            folder = Path(tmp)
            (folder / "peers.txt").write_text(PEER + "\n", encoding="ascii")
            config = folder / "wpa.conf"
            original = b"ctrl_interface=/run/aidiy-direct-wpa\n"
            config.write_bytes(original)
            def wait():
                controller = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
                controller.command = Mock(return_value="OK")
                start.return_value.__enter__.return_value = controller
                return radio.managed_radio("wlan0", folder, runtime)
            runtime = Mock(trial=None)
            runtime.restart.is_set.return_value = True
            radio.os.environ.pop(radio.TRIAL_LINK, None)
            with wait() as current:
                self.assertTrue(current.pool)
                self.assertEqual(current.candidates, ["", ""])
                current.note_station(Mock(channel="11", connected=True))
            first = radio.os.environ[radio.TRIAL_LINK]
            self.assertEqual(first, f"{radio.os.getpid()}:11:1")
            runtime.trial = {"slot": "b"}
            with wait() as trial:
                self.assertNotIn(radio.TRIAL_LINK, radio.os.environ)
                self.assertTrue(trial.pool)
                self.assertEqual(trial.choice, "81:11")
                self.assertEqual(trial.candidates, ["81:11", ""])
                trial.note_station(Mock(channel="11", connected=True))
                trial.finish_group(authenticated=False, contacted=False)
                trial.prefer()
                self.assertFalse(trial.pool)
            self.assertNotIn(radio.TRIAL_LINK, radio.os.environ)
            runtime.restart.is_set.return_value = False
            for trying, hint in ((None, first), (True, "0:11:1"), (True, f"{radio.os.getpid()}:99:0"),
                                 (True, "bad"), (True, "")):
                radio.os.environ[radio.TRIAL_LINK] = hint
                runtime.trial = trying
                with wait() as current:
                    self.assertEqual(current.candidates, ["", ""])
                    self.assertTrue(current.pool)
                    self.assertNotIn(radio.TRIAL_LINK, radio.os.environ)
            self.assertEqual(config.read_bytes(), original)

    def test_unavailable_ip_pool_leaves_dhcp_enabled_and_trial_hint_is_optional(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="FAIL")
        with patch.object(radio, "mark"):
            unit.prepare_wait(f"{radio.os.getpid()}:6:1")
        self.assertFalse(unit.pool)
        self.assertEqual(unit.pool_choices, [False, False])
        self.assertEqual(unit.choice, "")

    def test_unreachable_after_join_retries_ip_then_channel_per_pc_in_memory_only(self):
        other = "02:aa:bb:cc:dd:11"
        def fresh():
            unit = radio.Radio(Mock(), "wlan0", {PEER, other}, Mock(), second={"無線": [other]})
            unit.command = Mock(return_value="OK")
            unit.prepare_wait()
            unit.command.reset_mock()
            return unit

        with patch.object(radio, "mark") as log:
            unit = fresh()
            self.assertTrue(unit.pool)
            unit.serving = True
            unit.note_station(Mock(channel="6", connected=True))
            self.assertEqual(unit.candidates, ["", ""])
            unit.finish_group(authenticated=False, contacted=False)
            unit.prefer(other)
            unit.command.assert_not_called()
            self.assertIn(("no TLS after join",), [call.args for call in log.call_args_list])
            unit.serving = False
            unit.discover()
            self.assertEqual(unit.candidates, ["81:6", ""])
            self.assertFalse(unit.pool)
            unit.begin_group()
            unit.note_station(Mock(channel="6", connected=True))
            unit.finish_group(authenticated=False, contacted=False)
            self.assertEqual(unit.candidates, ["115:36", ""])
            unit.discover()
            unit.begin_group()
            unit.note_station(Mock(channel="36", connected=True))
            unit.finish_group(authenticated=True, contacted=True)
            self.assertEqual(unit.tried, [set(), set()])
            unit.prefer(other)
            self.assertTrue(unit.pool)
            self.assertEqual(unit.choice, "")
            unit.prefer(PEER)
            self.assertEqual(unit.choice, "115:36")
            self.assertTrue(unit.pool)
            unit.begin_group()
            unit.note_station(Mock(channel="36", connected=True))
            unit.finish_group(authenticated=False, contacted=True)
            self.assertEqual(unit.candidates, ["115:36", ""])
            self.assertEqual(unit.pool_choices, [True, True])
            self.assertEqual(fresh().candidates, ["", ""])
            self.assertEqual(fresh().pool_choices, [True, True])

    def test_revisit_real_joins_without_losing_scan_progress_or_changing_active_group(self):
        other = "02:aa:bb:cc:dd:11"
        unit = radio.Radio(Mock(), "wlan0", {PEER, other}, Mock(), second={"無線": [other]})
        unit.command = Mock(return_value="OK")

        def group(channel, joined, authenticated=False):
            unit.begin_group()
            unit.group = "p2p-wlan0-0"
            unit.serving = True
            unit.note_station(Mock(channel=str(channel), connected=joined))
            unit.command.reset_mock()
            if not joined:
                unit.formation_failed()
            unit.finish_group(authenticated=authenticated, contacted=authenticated)
            unit.prefer(other)
            unit.command.assert_not_called()
            unit.group, unit.serving = None, False
            unit.prefer(PEER)
            return unit.choice, unit.pool

        with patch.object(radio, "mark"):
            unit.prepare_wait()
            self.assertEqual(group(36, False), ("81:6", True))
            self.assertEqual(group(6, True), ("81:6", False))
            self.assertEqual(group(6, True), ("81:11", True))
            # DHCP 単独でも未到達。別チャンネルでは併用を先に巡回。
            self.assertEqual(group(11, True), ("81:1", True))
            self.assertEqual(group(1, True), ("115:44", True))
            # 44 を希望しても実チャンネルは 5。参加できた 6 へ一度戻る。
            self.assertEqual(group(5, False), ("81:6", True))
            self.assertEqual(group(6, True), ("115:40", True))
            self.assertEqual(group(40, False), ("81:11", True))
            self.assertEqual(group(11, True), ("81:11", False))
            self.assertEqual(group(11, True, True), ("81:11", False))
            self.assertEqual(unit.skip_alternate, [0, 0])
            unit.prefer(other)
            self.assertEqual((unit.choice, unit.pool), ("", True))
            self.assertFalse(unit.joinable[1])
            unit.prefer(PEER)
            self.assertEqual((unit.choice, unit.pool), ("81:11", False))

    def test_failed_revisits_cannot_pin_a_channel_or_starve_untested_channels(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark"):
            unit.prepare_wait()
            unit.note_station(Mock(channel="6", connected=True))
            unit.finish_group(authenticated=False, contacted=False)
            unit.prefer()
            # 希望した 6 と実際の GO が異なっても、実績のないチャンネルは覚えない。
            tried = []
            for channel in [36, 11, 6] + [None] * 18:
                unit.begin_group()
                used = str(channel or unit.choice.split(":")[1])
                unit.note_station(Mock(channel=used, connected=False))
                unit.formation_failed()
                unit.finish_group(authenticated=False, contacted=False)
                unit.prefer()
                tried.append(int(unit.choice.split(":")[1]))
            self.assertEqual(tried[:3], [11, 6, 1])
            self.assertFalse(unit.joinable[0])
            self.assertEqual(set(tried), {*range(1, 12), 36, 40, 44, 48})

    def test_disconnected_station_has_grace_period_and_can_return(self):
        with patch.object(radio, "monotonic", return_value=0) as clock:
            unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
            unit.note_station(Mock(channel="6", connected=False))
            self.assertFalse(unit.abandoned())
            unit.note_station(Mock(channel="6", connected=True))
            clock.return_value = 8
            unit.note_station(Mock(channel="6", connected=False))
            clock.return_value = 11
            self.assertFalse(unit.abandoned())
            unit.note_station(Mock(channel="6", connected=True))
            clock.return_value = 13
            self.assertFalse(unit.abandoned())
            unit.note_station(Mock(channel="6", connected=False))
            self.assertFalse(unit.abandoned())
            clock.return_value = 15
            self.assertTrue(unit.abandoned())
            unit.begin_group()
            self.assertFalse(unit.abandoned())

    def test_standby_search_is_suspended_during_negotiation_and_control(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="OK")
        self.assertTrue(unit.discover())
        unit.command.assert_called_once_with("p2p_find", "45", "type=progressive", "delay=250")
        unit.command.reset_mock()
        unit.negotiating_until = float("inf")
        self.assertIsNone(unit.discover())
        unit.negotiating_until = 0
        unit.group = "p2p-wlan0-0"
        self.assertIsNone(unit.discover())
        unit.group, unit.serving = None, True
        self.assertIsNone(unit.discover())
        unit.command.assert_not_called()
        unit.serving = False
        unit.command.side_effect = ["FAIL", "OK", "OK"]
        with patch.object(radio, "mark"):
            self.assertTrue(unit.discover())
            self.assertFalse(unit.find_supported)
            self.assertTrue(unit.discover())
        self.assertEqual([c.args[0] for c in unit.command.call_args_list], ["p2p_find","p2p_listen","p2p_listen"])

    def test_switch_preference_only_after_unjoined_group_fails_then_keep_working_channel(self):
        other = "02:aa:bb:cc:dd:11"
        process, monitor = Mock(), Mock()
        process.poll.return_value = None
        request = f"<3>P2P-PROV-DISC-PBC-REQ {PEER}".encode()
        start = b"<3>P2P-GROUP-STARTED p2p-wlan0-0 GO"
        failure = b"<3>P2P-GROUP-FORMATION-FAILURE"
        end = b"<3>P2P-GROUP-REMOVED p2p-wlan0-0 GO"
        monitor.recv.side_effect = [request, BlockingIOError(), start, BlockingIOError(),
                                    failure, end, BlockingIOError(), start, BlockingIOError(),
                                    failure, end, BlockingIOError()]
        unit = radio.Radio(process, "wlan0", {PEER, other}, monitor, second={"無線": [other]})
        unit.choice = "115:36"
        unit.candidates = ["115:36", "81:11"]
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark") as events:
            unit.poll()
            self.assertIsNone(unit.discover())
            unit.poll()
            unit.serving = True
            unit.note_station(Mock(channel="36", connected=False))
            unit.command.reset_mock()
            unit.poll()
            self.assertIn(("next channel 6",), [c.args for c in events.call_args_list])
            unit.command.assert_not_called()
            unit.serving = False
            self.assertTrue(unit.discover())
            self.assertEqual(unit.command.call_args_list[0].args, ("set", "p2p_pref_chan", "81:6"))
            unit.poll()
            unit.note_station(Mock(channel="1", connected=True))
            unit.note_station(Mock(channel="1", connected=False))
            unit.finish_group(authenticated=True, contacted=True)
            unit.poll()
            unit.prefer(other)
            self.assertEqual(unit.choice, "81:11")
            unit.prefer(PEER)
            self.assertEqual(unit.choice, "81:1")
            self.assertEqual(unit.tried, [set(), set()])

    def test_reinvitation_uses_only_the_registered_pc_without_switching_an_active_group(self):
        other = "02:aa:bb:cc:dd:11"
        process, monitor = Mock(), Mock()
        process.poll.return_value = None
        request = f"<3>P2P-INVITATION-RECEIVED sa={other} persistent=0".encode()
        monitor.recv.side_effect = [request, BlockingIOError(), request, BlockingIOError(),
                                    request.replace(other.encode(), b"02:00:00:00:00:00"), BlockingIOError()]
        unit = radio.Radio(process, "wlan0", {PEER, other}, monitor, second={"無線": [other]})
        unit.choice = "115:36"
        unit.candidates = ["115:36", "81:11"]
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark"):
            unit.group = "p2p-wlan0-0"
            unit.poll()
            unit.command.assert_not_called()
            unit.group = None
            unit.poll()
            unit.poll()
            unit.command.assert_called_once_with("set", "p2p_pref_chan", "81:11")
            self.assertIsNone(unit.discover())

    def test_pc_switch_only_after_group_removed(self):
        other = "02:aa:bb:cc:dd:11"
        process, monitor = Mock(), Mock()
        process.poll.return_value = None
        request = f"<3>P2P-PROV-DISC-PBC-REQ {other}".encode()
        monitor.recv.side_effect = [request, BlockingIOError(), request, BlockingIOError(),
                                    request.replace(other.encode(), PEER.encode()), BlockingIOError()]
        device = radio.Radio(process, "wlan0", {PEER, other}, monitor, second={"無線": [other]})
        device.choice = "115:36"
        device.candidates = ["115:36", "81:6"]
        device.command = Mock(return_value="OK")
        with patch.object(radio, "mark"):
            device.serving = True
            device.poll()
            device.command.assert_not_called()
            device.serving = False
            device.poll()
            self.assertEqual(device.command.call_args_list[0].args, ("set", "p2p_pref_chan", "81:6"))
            self.assertEqual(device.command.call_args.args[1], other)
            device.poll()
            self.assertEqual(device.command.call_args_list[2].args, ("set", "p2p_pref_chan", "115:36"))
            self.assertEqual(device.command.call_args.args[1], PEER)

    def test_radio_log_rotation_keeps_setup_marker_current_boot_and_last_complete_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "PIECAR.LOG"
            setup = b"Direct setup complete\nDirect update complete\n"
            boot = b"16.1 boot motion stopped\n"
            samples = b"17.0 p2p scanning\n" * 1900
            for content in (setup + boot + samples, setup + samples + boot):
                path.write_bytes(content)
                with patch.object(radio, "LOG", path), patch("builtins.print"):
                    radio.mark("GO channel 11")
                data = path.read_bytes()
                self.assertTrue(data.startswith(setup))
                self.assertEqual(data.count(boot), 1)
                self.assertTrue(data.rstrip().endswith(b" GO channel 11"))
                self.assertLess(len(data), 32768)
                self.assertEqual(path.with_suffix(".PRV").read_bytes(), content)
            path.write_bytes(content)
            with patch.object(radio, "LOG", path), patch("builtins.print"), patch.object(
                    radio.os, "replace", side_effect=OSError()):
                radio.mark("station connected")
            self.assertEqual(path.read_bytes(), content)
            self.assertEqual(len(list(path.parent.iterdir())), 2)

    def test_counters_mark_activity_only_when_it_changes(self):
        device = radio.LinkStatus("p2p-wlan0-2")
        def station(rx, tx):
            return f"Station {PEER} (on p2p-wlan0-2)\n\trx packets: {rx}\n\ttx packets: {tx}\n"
        output = ["channel 11 (2462 MHz)", "", station(2, 1), station(2, 4),
                  station(4, 8), station(6, 8), "", OSError()]
        events = []
        with patch.object(radio.subprocess, "check_output", side_effect=output), patch.object(radio, "mark", events.append):
            for _ in range(7):
                device.poll()
        self.assertEqual(events, ["GO channel 11", "station waiting", "station connected",
                                  "station TX active", "station RX active", "station left"])

    def test_service_log_only_records_allowlisted_stages(self):
        events = []
        output = b"[Direct] server ready\n[Direct] session identifier\n[Direct] first frame sent\n[Direct] control closed\n"
        with patch.dict(sys.modules, direct_radio=radio), patch.object(radio, "mark", events.append):
            startup.service_log(BytesIO(output))
        self.assertEqual(events, ["server ready", "first frame sent", "control closed"])

    def test_ip_assignment_can_coexist_with_dhcp(self):
        device = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        device.command = Mock(return_value="OK")
        with patch.object(radio, "mark") as mark:
            device.address_pool()
            mark.assert_called_once_with("P2P IP pool ready")
            self.assertEqual(device.command.call_args.args, ("set", "ip_addr_start", "172.31.250.30"))
            device.address_pool(False)
            self.assertFalse(device.pool)
            self.assertEqual(device.command.call_args.args, ("set", "ip_addr_start", "0.0.0.0"))
            device.command.return_value = "FAIL"
            device.address_pool()
            self.assertEqual(mark.call_args.args, ("DHCP only",))

    def test_only_pbc_from_registered_pc(self):
        go = f"<3>P2P-GO-NEG-REQUEST {PEER} dev_passwd_id=4 go_intent=0"
        pbc = f"IFNAME=wlan0 <3>P2P-PROV-DISC-PBC-REQ {PEER} name='PC'"
        self.assertIn("auth", radio.approval(pbc, {PEER}))
        self.assertEqual(radio.approval(go, {PEER}), ["p2p_connect", PEER, "pbc", "persistent", "go_intent=15"])
        self.assertIsNone(radio.approval(go.replace("id=4", "id=1"), {PEER}))
        self.assertIsNone(radio.approval(pbc, set()))

    def test_group_event_and_sanitized_network_log(self):
        process, monitor = Mock(), Mock()
        process.poll.return_value = None
        monitor.recv.side_effect = [b"<3>P2P-GROUP-STARTED p2p-wlan0-2 GO ssid=test", BlockingIOError(),
                                    b"<3>P2P-GROUP-REMOVED p2p-wlan0-2 GO reason=test", BlockingIOError()]
        unit = radio.Radio(process, "wlan0", {PEER}, monitor)
        events = []
        with patch.dict(sys.modules, direct_radio=radio), patch.object(radio, "mark", events.append):
            unit.poll()
            self.assertEqual(unit.group, "p2p-wlan0-2")
            unit.poll()
            self.assertIsNone(unit.group)
            startup.network_log(BytesIO(b"DHCPDISCOVER client\nDHCPOFFER offer\n" * 8 +
                                        b"dnsmasq-dhcp: DHCPACK(p2p-wlan0-2) client address\nprivate data\n"))
        self.assertEqual(events, ["P2P-GROUP-STARTED", "P2P-GROUP-REMOVED", "DHCPDISCOVER", "DHCPOFFER", "DHCPACK"])
