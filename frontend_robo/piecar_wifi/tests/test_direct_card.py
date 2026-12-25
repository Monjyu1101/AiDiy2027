from hashlib import sha256
import importlib.util
from io import BytesIO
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
startup = module("start_direct", "raspi/start-direct.py")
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
        (self.pc / "piecar_wifi.json").write_text(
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
        self.assertFalse(list(self.boot.rglob("piecar_monitor.py")))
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

    def test_channel_choice_is_restricted_and_optional(self):
        for invalid in (1, 0, "false", None):
            with self.assertRaises(ValueError):
                card.update_connection(self.boot, self.pc, drive=invalid)
        self.assertEqual(card.channel_config(None), b"")
        for channel in (0, 2, 12, 36, True, "11", "1\nother=1"):
            with self.assertRaises(ValueError):
                card.channel_config(channel)
        for channel in (1, 6, 11):
            config = card.channel_config(channel)
            for key in ("listen", "oper"):
                self.assertIn(f"p2p_{key}_channel={channel}\n".encode(), config)
                self.assertIn(f"p2p_{key}_reg_class=81\n".encode(), config)

    def test_rewrite_requires_explicit_backup_and_configures_manual_drive(self):
        (self.pc / card.CERT).write_bytes(b"previous certificate")
        (self.pc / card.TOKEN).write_bytes(b"previous token")
        before = card.pc_identity(self.pc, True)
        with self.assertRaises(FileExistsError):
            card.prepare(self.boot, self.pc, {PEER}, "JP")
        self.assertFalse((self.boot / "AIDIYDIR").exists())
        card.prepare(self.boot, self.pc, {PEER}, "JP", channel=11, archive_existing=True)
        stage = self.boot / "AIDIYDIR"
        self.verify(stage)
        backup, = (self.pc / "piecar_wifi_history").iterdir()
        self.assertEqual({p.name: p.read_bytes() for p in backup.iterdir()}, before)
        self.assertIn(b"country=JP\n", (stage / "wpa.conf").read_bytes())
        self.assertIn(card.channel_config(11), (stage / "wpa.conf").read_bytes())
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
        card.prepare(self.boot, self.pc, {PEER}, "JP", channel=11)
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
        card.prepare(self.boot, self.pc, {PEER}, "JP", channel=11)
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
        self.assertIn(card.channel_config(11), (cfg / "wpa.conf").read_bytes())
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
        self.run_update(None)

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_update_channel_preserves_registered_group(self):
        self.run_update(11)

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_update_selects_drive_only_when_requested(self):
        self.run_update(11, True)

    def test_cli_requires_explicit_manual_drive_before_access_to_the_card(self):
        for options in ([], ["--mock"], ["--dr"]):
            result = subprocess.run(
                [sys.executable, "-B", "-X", "utf8", str(card.SD / "prepare_card.py"),
                 "--country", "JP", "--drive-letter", "invalid", *options],
                capture_output=True, encoding="utf-8")
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertIn("--drive", result.stderr)

    def run_update(self, channel, drive=False):
        first = self.boot / "AIDIYDIR"
        app, cfg = self.pc / "app", self.pc / "cfg"
        first.mkdir()
        cfg.mkdir()
        (app / "vendor").mkdir(parents=True)
        public = b"-----BEGIN CERTIFICATE-----\ntest\n"
        for folder in (first, cfg):
            (folder / "cert.pem").write_bytes(public)
        settings = b"country=JP\nnetwork={\n\tssid=fixture\n\tdisabled=2\n}\n"
        (cfg / "wpa.conf").write_bytes(card.channel_config(1) + settings)
        (self.pc / "piecar-wifi-cert.pem").write_bytes(public)
        (self.boot / "PIECAR.LOG").write_text("Direct setup complete\n", encoding="ascii")
        (app / "serve.py").write_bytes(b"old")
        unit = self.pc / "10-pc.conf"
        # 設定変更を要求しない更新では、走行を無効にしてある端末もそのまま保つ。
        original_config = card.service_config()
        if drive or channel is None:
            original_config = original_config.replace(b" --drive\n", b"\n")
        unit.write_bytes(original_config)
        config = self.boot / "config.txt"
        config.write_bytes(b"dtparam=i2c_arm=on\n#dtparam=spi=on\n")
        stage = card.update_connection(self.boot, self.pc, channel=channel, drive=drive)
        self.assertEqual((stage / "direct.conf").exists(), drive)
        self.assertEqual((stage / "CHANNEL.CFG").exists(), channel is not None)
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
        self.assertEqual((cfg / "wpa.conf").read_bytes(), card.channel_config(channel) + settings)
        if channel is None:
            self.assertIn("Direct channel automatic", (self.boot / "PIECAR.LOG").read_text(encoding="ascii"))
        self.assertEqual(unit.read_bytes(), card.service_config() if drive else original_config)
        self.assertEqual((cfg / "update.pub").read_bytes(), card.update_public_key(self.pc))
        for name, data in card.programs().items():
            self.assertEqual((app / name).read_bytes(), data)

    def test_guide_text_can_change_but_not_product_board_or_os(self):
        guide = (self.boot / "PIECAR.TXT").read_text(encoding="utf-8")
        header = guide.partition("\n\n")[0]
        for text in (header, header + "\n\n", guide.replace("4B", "3B"),
                     guide.replace("piecar_wifi.img", "piecar_bt.img")):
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
        self.assertEqual(events, ["GO channel 11", "station absent", "station connected",
                                  "station TX active", "station RX active", "station absent"])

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
            startup.network_log(BytesIO(b"dnsmasq-dhcp: DHCPACK(p2p-wlan0-2) client address\nprivate data\n"))
        self.assertEqual(events, ["P2P-GROUP-STARTED", "P2P-GROUP-REMOVED", "DHCPACK"])
