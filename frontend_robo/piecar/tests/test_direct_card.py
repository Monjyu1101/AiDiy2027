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
auth = module("pc_auth", "pc_auth.py")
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
        profile = Path(folder.name).resolve() / "_AIDIY/aidiy_piecar/piecar_wifi.json"
        profile.parent.mkdir(parents=True)
        self.enterContext(patch.object(card, "PROFILE", profile))
        profile.write_text(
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

    def test_connection_settings_are_separate_from_fresh_pc_credentials(self):
        pc = self.pc / ".aidiy/frontend_robo"
        self.assertFalse(pc.exists())
        identity = card.pc_identity(pc, False)
        self.assertEqual(identity, {"piecar_wifi.json": card.PROFILE.read_bytes()})
        self.assertEqual(list(pc.iterdir()), [])
        self.assertEqual(list(card.PROFILE.parent.iterdir()), [card.PROFILE])

    def test_pc_setup_key_is_used_once_for_first_card_and_never_rotated_by_setup(self):
        card.PROFILE.unlink()
        message = auth.prepare_pc(card.PROFILE, self.pc)
        pending = self.pc / auth.PENDING
        token = pending.read_bytes()
        self.assertRegex(token, rb"^[A-Za-z0-9_-]{43}\n$")
        self.assertNotIn(token.strip().decode("ascii"), message)
        self.assertNotIn(token.strip(), card.PROFILE.read_bytes())
        self.assertEqual(list(self.pc.iterdir()), [pending])
        auth.prepare_pc(card.PROFILE, self.pc)
        self.assertTrue(pending.read_bytes() == token)
        card.prepare(self.boot, self.pc, {PEER}, "JP")
        self.assertFalse(pending.exists())
        self.assertTrue((self.boot / "AIDIYDIR/token.txt").read_bytes() == token)
        self.assertTrue((self.pc / card.TOKEN).read_bytes() == token)
        self.assertFalse((self.pc / "key.pem").exists())
        before = {path: path.read_bytes() for path in self.pc.iterdir()}
        self.assertIn("登録済み", auth.prepare_pc(card.PROFILE, self.pc))
        self.assertTrue(before == {path: path.read_bytes() for path in self.pc.iterdir()})
        self.assertTrue(token.strip() != auth.registration_token(self.pc, card.pc_identity(self.pc, True)))

    def test_damaged_registration_key_is_detected_before_media_is_touched(self):
        pending = self.pc / auth.PENDING
        pending.write_bytes(b"invalid")
        with self.assertRaisesRegex(ValueError, "認証キー"):
            card.pc_identity(self.pc, True)
        with self.assertRaisesRegex(ValueError, "認証キー"):
            auth.prepare_pc(card.PROFILE, self.pc)
        self.assertEqual(pending.read_bytes(), b"invalid")
        self.assertFalse((self.boot / "AIDIYDIR").exists())

    def test_pc_setup_never_replaces_partial_credentials_or_custom_settings(self):
        cert = self.pc / card.CERT
        cert.write_bytes(b"existing certificate")
        with self.assertRaisesRegex(ValueError, "揃っていません"):
            auth.prepare_pc(card.PROFILE, self.pc)
        self.assertEqual(cert.read_bytes(), b"existing certificate")
        self.assertEqual(list(self.pc.iterdir()), [cert])
        custom = json.dumps({**auth.DEFAULTS, "tokenFile": "other.txt"})
        card.PROFILE.write_text(custom, encoding="utf-8")
        self.assertIn("独自", auth.prepare_pc(card.PROFILE, self.pc))
        self.assertEqual(card.PROFILE.read_text(encoding="utf-8"), custom)
        self.assertEqual(list(self.pc.iterdir()), [cert])

    def test_refresh_radio_is_opt_in_and_checks_registered_card_before_merging(self):
        from unittest.mock import patch
        import os
        public = b"-----BEGIN CERTIFICATE-----\ntest\n"
        old = "02:10:22:33:44:52"
        cfg = self.pc / "cfg"
        cfg.mkdir()
        (cfg / "cert.pem").write_bytes(public)
        (cfg / "peers.txt").write_text(old + "\n", encoding="ascii")
        with patch.object(card, "current_wifi_channel", return_value=36):
            data = card.registration_update({PEER}, public)
            for invalid in (set(), {"00:00:00:00:00:00"}, {"ff:ff:ff:ff:ff:ff"}):
                with self.assertRaises(ValueError):
                    card.registration_update(invalid, public)
        script = (card.SD / "update.sh").read_text(encoding="utf-8")
        region = script[script.index('if "PC-RADIO.JSON" in checked:'):script.index("# 登録と鍵だけ")]
        request = self.boot / "PC-RADIO.JSON"
        request.write_bytes(data)
        # SD 起動時の登録部分を一時ディレクトリ内で実行。実機やOS設定を変更しない。
        import re
        env = {"cfg": cfg, "Path": Path, "json": json, "re": re, "checked": set()}
        cwd = Path.cwd()
        try:
            os.chdir(self.boot)
            exec(region, env)
            self.assertFalse((cfg / "peers.txt.new").exists())
            env["checked"].add("PC-RADIO.JSON")
            for entry in ({"車体":"bad"}, {"開始候補":True}, {"無線":["unknown"]}):
                request.write_text(json.dumps(json.loads(data) | entry), encoding="utf-8")
                with self.assertRaises(ValueError):
                    exec(region, env)
            request.write_bytes(data)
            exec(region, env)
        finally:
            os.chdir(cwd)
        self.assertEqual((cfg / "peers.txt").read_text(encoding="ascii").splitlines(), [old])
        self.assertEqual((cfg / "peers.txt.new").read_text(encoding="ascii").splitlines(), [old, PEER])
        self.assertEqual((cfg / "first-channel.new").read_bytes(), b"36\n")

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
        auth.prepare_pc(card.PROFILE, pc2)
        prepared = (pc2 / auth.PENDING).read_bytes()
        card.add_pc(self.boot, pc2, other)
        self.assertFalse((pc2 / auth.PENDING).exists())
        self.assertTrue((pc2 / card.TOKEN).read_bytes() == prepared)
        auth.prepare_pc(card.PROFILE, pc2)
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
        auth.prepare_pc(card.PROFILE, self.pc)
        prepared = (self.pc / auth.PENDING).read_bytes()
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
        self.assertTrue(prepared == (self.pc / card.TOKEN).read_bytes() == (cfg / "token.txt").read_bytes())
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
        # 設定変更を要求しない更新では、操縦を無効にしてある端末もそのまま保つ。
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

    def test_formation_failure_after_transient_station_skips_ip_retry_until_next_group(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark") as marks:
            unit.prepare_wait()
            unit.begin_group()  # iw で GO が見えたが STARTED が来なかった場合。
            unit.serving = True
            unit.note_station(Mock(channel="11", connected=True))
            unit.command.reset_mock()
            unit.formation_failed()
            unit.formation_failed()
            self.assertFalse(unit.failed)
            unit.finish_group(authenticated=False, contacted=False)
            unit.prefer()
            unit.command.assert_not_called()
            self.assertEqual(unit.candidates, ["81:6", ""])
            self.assertEqual(unit.unjoined, [1, 0])
            self.assertFalse(unit.joinable[0])
            self.assertFalse(unit.pool_retried[0])
            self.assertIn(("formation failed after station",), [c.args for c in marks.call_args_list])
            unit.serving = False
            unit.prefer()
            self.assertEqual(unit.choice, "81:6")
            unit.begin_group()
            unit.note_station(Mock(channel="6", connected=True))
            unit.finish_group(authenticated=False, contacted=False)
            self.assertTrue(unit.pool_retried[0])

    def test_repeated_transient_station_on_same_actual_channel_advances_preferences(self):
        # 36ch で未参加の後、優先候補と違っても実際は 6ch に一瞬参加して形成失敗が続く例。
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.process.poll.return_value = None
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark"):
            for channel, joined, expected in (("36", False, "81:6"), ("6", True, "81:11"),
                                              ("6", True, "81:1"), ("6", True, "115:44")):
                unit.begin_group()
                unit.serving = True
                unit.note_station(Mock(channel=channel, connected=joined))
                unit.monitor.recv.side_effect = [
                    b"<3>P2P-GROUP-FORMATION-FAILURE",
                    b"<3>P2P-GROUP-REMOVED p2p-wlan0-0 GO", BlockingIOError()]
                unit.poll()
                unit.finish_group(authenticated=False, contacted=False)
                unit.serving = False
                unit.prefer()
                self.assertEqual(unit.choice, expected)
                self.assertFalse(unit.pool_retried[0])
                self.assertFalse(unit.joinable[0])

    def test_formation_error_after_tls_preserves_working_channel(self):
        for authenticated in (False, True):
            unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
            unit.note_station(Mock(channel="11", connected=True))
            unit.formation_failed()
            unit.finish_group(authenticated=authenticated, contacted=True)
            self.assertTrue(unit.joined)
            self.assertEqual(unit.tried[0], set())
            self.assertFalse(unit.pool_retried[0])
            self.assertEqual(unit.joinable[0], ["81:11"])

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

    def test_idle_renewal_and_late_negotiation_success_protect_group_formation(self):
        # 31秒の巡回期限直前に登録、さらに20秒の期限直前にGO交渉が成功したケース。
        other = "02:aa:bb:cc:dd:11"
        unit = radio.Radio(Mock(), "wlan0", {PEER, other}, Mock(), second={"無線": [other]})
        unit.process.poll.return_value = None
        unit.command = Mock(return_value="OK")
        unit.candidates = ["81:6", "115:36"]
        def deliver(text):
            unit.monitor.recv.side_effect = [("<3>" + text).encode(), BlockingIOError()]
            unit.poll()

        with patch.object(radio, "monotonic", return_value=0) as now, patch.object(radio, "mark") as log:
            self.assertTrue(unit.discover())
            now.return_value = 30.9
            deliver(f"P2P-PROV-DISC-PBC-REQ {PEER}")
            unit.command.reset_mock()
            now.return_value = 31.1
            self.assertIsNone(unit.discover())
            now.return_value = 49.9
            deliver(f"P2P-GO-NEG-SUCCESS role=GO freq=2437 peer_dev={other}")
            self.assertAlmostEqual(unit.negotiating_until, 50.9)
            now.return_value = 50.8
            success = f"P2P-GO-NEG-SUCCESS role=GO freq=2437 ht40=0 peer_dev={PEER}"
            deliver(success)
            self.assertAlmostEqual(unit.negotiating_until, 70.8)
            for instant in (50.9, 58.7, 65.0, 70.7):
                now.return_value = instant
                deliver(success)
                deliver(f"P2P-INVITATION-RECEIVED sa={other} persistent=0")
                unit.prefer(other)
                self.assertIsNone(unit.discover())
                self.assertEqual(unit.choice, "81:6")
                self.assertAlmostEqual(unit.negotiating_until, 70.8)
            unit.command.assert_not_called()
            now.return_value = 70.8
            self.assertTrue(unit.discover())
            log.assert_any_call("formation expired")
            unit.command.assert_called_once_with("p2p_find", "31", "type=progressive", "delay=250")

    def test_ranked_preferences_rotate_on_real_failure_only_and_return_to_winner(self):
        other = "02:aa:bb:cc:dd:11"
        unit = radio.Radio(Mock(), "wlan0", {PEER, other}, Mock(), second={"無線": [other]})
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark") as records:
            unit.begin_group()
            unit.note_station(Mock(channel="11", connected=False))
            unit.formation_failed()
            unit.finish_group(authenticated=False, contacted=False)
            unit.discover()
            args = unit.command.call_args_list[0].args
            self.assertEqual(args[:2], ("set", "p2p_pref_chan"))
            order = args[2].split(",")
            self.assertEqual(order[:6], ["81:6","115:36","81:1","115:44","115:40","115:48"])
            self.assertEqual(len(order), 14)
            self.assertNotIn("81:11", order)
            self.assertEqual(len(set(order)), len(order))
            unit.command.reset_mock()
            for _ in range(3):
                unit.discover()
            self.assertEqual([call.args[0] for call in unit.command.call_args_list], ["p2p_find"] * 3)
            unit.prefer(other)
            self.assertEqual(unit.command.call_args.args, ("set", "p2p_pref_chan", ""))
            unit.prefer(PEER)
            self.assertEqual(unit.command.call_args.args, args)
            # 別候補で認証したときは実測を単独で再利用する。液晶は実測値だけ。
            unit.begin_group("p2p-wlan0-0")
            unit.on_stage = Mock()
            unit.report("GO channel 36")
            unit.on_stage.assert_called_once_with("GO channel 36")
            records.assert_any_call("GO channel 36 pref 6 rank 2")
            unit.note_station(Mock(channel="36", connected=True, authorized=True))
            unit.finish_group(authenticated=True, contacted=True)
            unit.release_wait()
            unit.prefer()
            self.assertEqual(unit.command.call_args.args, ("set", "p2p_pref_chan", "115:36"))
            self.assertFalse(unit.tried[0])
            self.assertFalse(unit.tried[1])

    def test_formation_lock_cannot_be_extended_without_an_active_registered_peer(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.process.poll.return_value = None
        unit.command = Mock(return_value="OK")
        def success(extra):
            unit.monitor.recv.side_effect = [f"<3>P2P-GO-NEG-SUCCESS {extra}".encode(), BlockingIOError()]
            unit.poll()
        with patch.object(radio, "mark"), patch.object(radio, "monotonic", return_value=10) as now:
            ok = f"role=GO freq=2437 peer_dev={PEER}"
            success(ok)
            self.assertEqual(unit.negotiating_until, 0)
            unit.reserve_step(PEER, "auth")
            now.return_value = 15
            for detail in ("", "role=GO", f"role=client peer_dev={PEER}", ok+"ff"):
                success(detail)
                self.assertEqual(unit.negotiating_until, 30)
            now.return_value = 30
            success(ok)
            self.assertTrue(unit.discover())

    def test_negotiation_phase_sweep_and_recovery_with_no_airtime(self):
        # 31秒の更新に対して要求が届く位置を0.1秒ずつ動かす。GO成立直前も検査する。
        from types import SimpleNamespace
        now = [0.]
        process = SimpleNamespace(poll=lambda: None)
        def recv(_):
            if queue:
                return queue.pop(0)
            raise BlockingIOError
        def command(*args):
            commands.append(args)
            return "OK"
        with patch.object(radio, "monotonic", lambda: now[0]), patch.object(radio, "mark", lambda stage: None):
            for index in range(radio.DISCOVERY_SECONDS * 10):
                for delay in (1., 19.9):
                    commands = []
                    queue = []
                    unit = radio.Radio(process, "wlan0", {PEER}, SimpleNamespace(recv=recv))
                    unit.command = command
                    now[0] = 0.
                    self.assertTrue(unit.discover())
                    first = now[0] = index / 10.
                    queue.append(f"<3>P2P-PROV-DISC-PBC-REQ {PEER}".encode())
                    unit.poll()
                    go = first + delay
                    if go >= radio.DISCOVERY_SECONDS:
                        now[0] = radio.DISCOVERY_SECONDS
                        self.assertIsNone(unit.discover())
                    now[0] = go
                    queue.append(f"<3>P2P-GO-NEG-SUCCESS role=GO freq=2462 peer_dev={PEER}".encode())
                    unit.poll()
                    now[0] += 16.8
                    self.assertIsNone(unit.discover())
                    unit.begin_group("p2p-wlan0-0")
                    now[0] += 60.
                    self.assertIsNone(unit.discover())
                    unit.release_wait()
                    self.assertTrue(unit.discover())
                    self.assertEqual([c[0] for c in commands], ["p2p_find", "p2p_connect", "p2p_find"])
                    self.assertFalse(any(arg.startswith("freq=") for call in commands for arg in call))

    def test_failed_preference_does_not_reuse_another_pc_hint_and_status7_is_specific(self):
        other = "02:aa:bb:cc:dd:11"
        unit = radio.Radio(Mock(), "wlan0", {PEER, other}, Mock(), second={"無線": [other]})
        unit.process.poll.return_value = None
        unit.command = Mock(return_value="OK")
        unit.candidates = ["81:11", "115:44"]
        with patch.object(radio, "mark") as records:
            unit.prefer(PEER)
            unit.command.return_value = "FAIL"
            unit.prefer(other)
            records.assert_any_call("channel preference unavailable")
            unit.report("GO channel 36")
            records.assert_called_with("GO channel 36")
            unit.command.return_value = "OK"
            unit.prefer(other)
            unit.report("GO channel 36")
            records.assert_called_with("GO channel 36 pref 44 rank 0")
            unit.monitor.recv.side_effect = [b"<3>P2P-GO-NEG-FAILURE status=7", BlockingIOError()]
            unit.poll()
            records.assert_called_with("no common channel")
            unit.monitor.recv.side_effect = [b"<3>P2P-GO-NEG-FAILURE status=70", BlockingIOError()]
            unit.poll()
            records.assert_called_with("P2P-GO-NEG-FAILURE")

    def test_standby_search_is_suspended_during_negotiation_and_control(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="OK")
        self.assertTrue(unit.discover())
        unit.command.assert_called_once_with("p2p_find", "31", "type=progressive", "delay=250")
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
            self.assertTrue(unit.passive)
            self.assertTrue(unit.discover())
        self.assertEqual([c.args[0] for c in unit.command.call_args_list], ["p2p_find","p2p_listen","p2p_listen"])

    def test_scan_recovery_keeps_a_31_second_cadence_until_success(self):
        find = ("p2p_find", "31", "type=progressive", "delay=250")
        listen = ("p2p_listen", "31")
        for failure in ("FAIL", "FAIL-BUSY", "UNKNOWN COMMAND", subprocess.TimeoutExpired("wpa_cli", 5)):
            with self.subTest(failure=type(failure).__name__), patch.object(radio, "mark") as log, \
                 patch.object(radio, "monotonic", return_value=0.) as now:
                unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
                def command(*args):
                    if args == find and now.return_value < radio.DISCOVERY_SECONDS * 100:
                        if isinstance(failure, Exception):
                            raise failure
                        return failure
                    return "OK"
                unit.command = Mock(side_effect=command)
                for n in range(100):
                    now.return_value = n * radio.DISCOVERY_SECONDS
                    self.assertTrue(unit.discover())
                    self.assertTrue(unit.passive)
                    self.assertEqual([c.args for c in unit.command.call_args_list], [find, listen])
                    unit.command.reset_mock()
                log.assert_called_once_with("discovery retry deferred")
                now.return_value = radio.DISCOVERY_SECONDS * 100 - .1
                self.assertTrue(unit.discover())
                self.assertEqual(unit.command.call_args.args, listen)
                unit.reserve_step(PEER, "auth")
                now.return_value = radio.DISCOVERY_SECONDS * 100
                self.assertIsNone(unit.discover())
                unit.begin_group("p2p-wlan0-0")
                now.return_value += 20
                self.assertIsNone(unit.discover())
                self.assertEqual(unit.command.call_count, 1)
                unit.release_wait()
                self.assertTrue(unit.discover())
                self.assertFalse(unit.passive)
                self.assertEqual(unit.command.call_args.args, find)
                self.assertIsNone(unit.retry_find_at)

    def test_retrying_passive_wait_does_not_resend_a_rejected_scan(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(side_effect=["FAIL", "OK", "FAIL", "FAIL", "OK"])
        with patch.object(radio, "mark"), patch.object(radio, "monotonic", return_value=0.) as now:
            self.assertTrue(unit.discover())
            now.return_value = 31.
            self.assertFalse(unit.discover())
            now.return_value = 33.
            self.assertTrue(unit.discover())
            self.assertTrue(unit.passive)
            self.assertEqual([c.args[0] for c in unit.command.call_args_list],
                             ["p2p_find", "p2p_listen", "p2p_find", "p2p_listen", "p2p_listen"])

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
            self.assertEqual(unit.candidates[0], "115:36")
            unit.finish_group(authenticated=False, contacted=False)
            self.assertIn(("next channel 6",), [c.args for c in events.call_args_list])
            unit.command.assert_not_called()
            unit.serving = False
            self.assertTrue(unit.discover())
            self.assertEqual(unit.command.call_args_list[0].args, ("set", "p2p_pref_chan",
                "81:6,81:11,81:1,115:44,115:40,115:48,81:2,81:3,81:4,81:5,81:7,81:8,81:9,81:10"))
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

    def test_pc_switch_only_after_group_removed_and_previous_negotiation_ends(self):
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
            self.assertEqual(device.command.call_count, 2)
            self.assertEqual(device.selected, 1)
            monitor.recv.side_effect = [b"<3>P2P-GO-NEG-FAILURE", request.replace(other.encode(), PEER.encode()),
                                        BlockingIOError()]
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

    def test_negotiation_interleavings_never_switch_peer_or_repeat_a_step(self):
        # 2台の登録PC × 3種類の要求と、未登録の招待。長さ4の7^4通りを実際のpollに通す。
        from itertools import product
        from types import SimpleNamespace
        peers = [PEER, "02:aa:bb:cc:dd:11", "02:00:00:00:00:00"]
        alphabet = [(pc, step) for pc in range(2) for step in range(3)] + [(2, 0)]
        process = SimpleNamespace(poll=lambda: None)
        def event(pc, step):
            peer = peers[pc]
            prefix = "IFNAME=wlan0 <3>"
            return (prefix + (f"P2P-INVITATION-RECEIVED sa={peer} persistent=0",
                              f"P2P-PROV-DISC-PBC-REQ {peer} name='WPS-FAIL'",
                              f"P2P-GO-NEG-REQUEST {peer} dev_passwd_id=4 go_intent=0")[step]).encode()
        def recv(_):
            return next(pending, None) or exhausted()
        def exhausted():
            raise BlockingIOError
        def command(*args):
            self.assertEqual(args[0], "p2p_connect")
            actual.append((peers.index(args[1]), 1 if "auth" in args else 2))
            return "OK"
        with patch.object(radio, "monotonic", lambda: 10), patch.object(radio, "mark", lambda stage: None):
            for seq in product(alphabet, repeat=4):
                pending = iter(event(*item) for item in seq)
                unit = radio.Radio(process, "wlan0", set(peers[:2]), SimpleNamespace(recv=recv),
                                   second={"無線": [peers[1]]})
                actual = []
                unit.command = command
                unit.poll()
                # 独立の判定規則。先着した登録済みPCだけ、過去の最大段階より先の手順だけ。
                owner = next((pc for pc, _ in seq if pc < 2), None)
                steps = [s for pc, s in seq if pc == owner]
                expected = [(owner, s) for i, s in enumerate(steps) if s > max([0] + steps[:i])]
                self.assertEqual(actual, expected, seq)
                self.assertEqual(unit.selected, int(owner == 1), seq)
                self.assertEqual(unit.negotiating_until, 30 if steps else 0, seq)

    def test_negotiation_expiry_and_missing_go_cannot_leave_discovery_blocked(self):
        now = [100]
        process, monitor = Mock(), Mock()
        process.poll.return_value = None
        unit = radio.Radio(process, "wlan0", {PEER}, monitor)
        unit.command = Mock(return_value="OK")
        def deliver(*messages):
            monitor.recv.side_effect = [*(f"<3>{x}".encode() for x in messages), BlockingIOError()]
            unit.poll()
        request = f"P2P-PROV-DISC-PBC-REQ {PEER}"
        start = "P2P-GROUP-STARTED p2p-wlan0-0 GO"
        with patch.object(radio, "monotonic", lambda: now[0]), patch.object(radio, "mark") as log:
            deliver(request)
            now[0] += 19
            deliver(request)
            self.assertTrue(unit.needs_discovery)
            self.assertIsNone(unit.discover())
            now[0] += 1
            self.assertTrue(unit.discover())
            self.assertFalse(unit.needs_discovery)
            deliver(request, "P2P-GO-NEG-FAILURE")
            self.assertTrue(unit.needs_discovery)
            self.assertTrue(unit.discover())
            deliver(start)
            unit.no_interface()
            now[0] += 7.9
            deliver(start, request)
            unit.no_interface()
            self.assertIsNone(unit.discover())
            now[0] += .2
            unit.no_interface()
            self.assertTrue(unit.discover())
            log.assert_any_call("GO interface missing")
            self.assertEqual([c.args[0] for c in unit.command.call_args_list],
                             ["p2p_connect", "p2p_find", "p2p_connect", "p2p_find", "p2p_find"])

    def test_group_formation_orders_and_terminal_outcomes(self):
        # 実測と STARTED の前後、遅延した失敗と REMOVED の順、TLS 到達・制御認証を直積で検証。
        from itertools import product
        start = b"<3>P2P-GROUP-STARTED p2p-wlan0-0 GO"
        removed = b"<3>P2P-GROUP-REMOVED p2p-wlan0-0 GO"
        failure = b"<3>P2P-GROUP-FORMATION-FAILURE"
        request = f"<3>P2P-PROV-DISC-PBC-REQ {PEER}".encode()
        with patch.object(radio, "mark", lambda stage: None):
            for early, terminal, flag, result in product((False, True),
                    [(failure, removed), (removed, failure), (removed,)], [None, False, True],
                    ["no-tls", "tls", "authenticated"]):
                unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
                unit.process.poll.return_value = None
                unit.command = Mock(return_value="OK")
                def deliver(*messages):
                    unit.monitor.recv.side_effect = [*messages, BlockingIOError()]
                    unit.poll()
                if early:
                    unit.begin_group("p2p-wlan0-0")
                    deliver(request)
                    self.assertIsNone(unit.discover())
                else:
                    deliver(start)
                unit.serving = True
                unit.note_station(Mock(channel="6", connected=True, authorized=flag))
                deliver(start, start, request, *terminal, request)
                self.assertEqual(unit.used, "81:6")
                self.assertTrue(unit.joined)
                unit.command.assert_not_called()
                unit.finish_group(authenticated=result == "authenticated", contacted=result != "no-tls")
                unit.finish_group(authenticated=False, contacted=False)  # 二重終了でも判定を変えない。
                partial = result == "no-tls" and (failure in terminal or flag is False)
                self.assertEqual(unit.unjoined[0], int(partial))
                self.assertEqual(unit.listen_once, partial)
                self.assertEqual(unit.pool_retried[0], result == "no-tls" and not partial)
                self.assertEqual(unit.candidates[0], "81:11" if partial else "" if result == "tls" else "81:6")
                self.assertFalse(unit.tried[1])
                unit.serving = False
                self.assertTrue(unit.discover())

    def test_iw_distinguishes_station_from_port_authorization_and_omitted_fields(self):
        unit = radio.LinkStatus("p2p-wlan0-2")
        station = f"Station {PEER} (on p2p-wlan0-2)\n\tauthenticated:\tyes\n"
        pending = station + "\tauthorized:\tno\n"
        allowed = station + "\tauthorized:\tyes\n"
        samples = ["channel 11 (2462 MHz)", station, pending, pending, allowed, allowed, "", allowed + pending]
        events = []
        with patch.object(radio.subprocess, "check_output", side_effect=samples), patch.object(radio, "mark", events.append):
            for expected in (None, False, False, True, True, None, None):
                unit.poll()
                self.assertIs(unit.authorized, expected)
        self.assertEqual(events, ["GO channel 11", "station connected", "station pending",
                                  "station authorized", "station left", "station connected"])

    def test_unapproved_station_does_not_end_wps_or_select_dhcp_before_auth(self):
        with patch.object(radio, "monotonic", return_value=0) as clock, patch.object(radio, "mark") as log:
            unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
            unit.command = Mock(return_value="OK")
            unit.prepare_wait()
            unit.note_station(Mock(channel="6", connected=True, authorized=False))
            clock.return_value = 8
            unit.note_station(Mock(channel="6", connected=False, authorized=None))
            clock.return_value = 15
            self.assertFalse(unit.abandoned())
            unit.finish_group(authenticated=False, contacted=False)
            self.assertEqual(unit.candidates, ["81:11", ""])
            self.assertFalse(unit.joinable[0] or unit.pool_retried[0])
            log.assert_any_call("station never authorized")
            # 待機に戻るだけで車体からの接続要求を開始しない。
            unit.command.reset_mock()
            unit.serving = True
            self.assertIsNone(unit.discover())
            unit.command.assert_not_called()
            unit.serving = False
            self.assertTrue(unit.discover())
            self.assertTrue(unit.passive)
            self.assertTrue(unit.discover())
            self.assertFalse(unit.passive)
            self.assertEqual([m.args for m in unit.command.call_args_list], [
                ("set", "p2p_pref_chan",
                 "81:11,81:1,115:36,115:44,115:40,115:48,81:2,81:3,81:4,81:5,81:7,81:8,81:9,81:10"),
                ("p2p_listen", "31"),
                ("p2p_find", "31", "type=progressive", "delay=250")])

    def test_explicit_wps_failure_without_port_fields_does_not_change_ip_allocation(self):
        for recovered in (False, True):
            unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
            unit.process.poll.return_value = None
            unit.begin_group("p2p-wlan0-0")
            unit.note_station(Mock(channel="6", connected=True, authorized=None))
            unit.monitor.recv.side_effect = [b"<3>WPS-TIMEOUT detail=private",
                                             *([b"<3>WPS-SUCCESS"] if recovered else []), BlockingIOError()]
            with patch.object(radio, "mark") as log:
                unit.poll()
                unit.finish_group(authenticated=False, contacted=False)
                log.assert_any_call("WPS-TIMEOUT")
                self.assertNotIn("private", str(log.mock_calls))
                self.assertNotIn("station never authorized", str(log.mock_calls))
                self.assertEqual(unit.pool_retried[0], recovered)
                self.assertEqual(unit.listen_once, not recovered)

    def test_no_station_requires_real_empty_sample(self):
        for state in (False, None):
            unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
            unit.note_station(Mock(channel="11", connected=state, authorized=None))
            with patch.object(radio, "mark") as log:
                unit.finish_group(authenticated=False, contacted=False)
                self.assertEqual("station absent" in str(log.mock_calls), state is False)

    def test_pending_then_authorized_uses_normal_ip_and_only_new_groups_change_preferences(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="OK")
        unit.process.poll.return_value = None
        iface = "p2p-wlan0-0"
        with patch.object(radio, "mark") as log:
            unit.begin_group(iface)
            unit.note_station(Mock(channel="11", connected=True, authorized=False))
            unit.monitor.recv.side_effect = [b"<3>WPS-SUCCESS", b"<3>P2P-GROUP-FORMATION-SUCCESS",
                                             f"<3>P2P-GROUP-STARTED {iface} GO ssid=private".encode(), BlockingIOError()]
            unit.poll()
            log.assert_any_call("GO start confirmed")
            self.assertTrue(unit.joined)
            self.assertIs(unit.authorized, False)
            self.assertEqual(unit.used, "81:11")
            unit.note_station(Mock(channel="11", connected=True, authorized=True))
            unit.note_station(Mock(channel="11", connected=False, authorized=None))
            unit.finish_group(authenticated=False, contacted=False)
            self.assertEqual(unit.candidates, ["81:11", ""])
            self.assertTrue(unit.pool_retried[0])
            self.assertFalse(unit.listen_once)
            unit.command.assert_not_called()
            self.assertNotIn("private", str(log.mock_calls))

    def test_early_failure_prefers_reachable_band_for_that_pc_with_bounded_passive_wait(self):
        other = "02:aa:bb:cc:dd:11"
        unit = radio.Radio(Mock(), "wlan0", {PEER, other}, Mock(), second={"無線": [other]})
        unit.command = Mock(return_value="OK")
        with patch.object(radio, "mark"):
            unit.begin_group("p2p-wlan0-0")
            unit.note_station(Mock(channel="6", connected=True, authorized=False))
            unit.formation_failed()
            unit.lost_before_service()
            unit.lost_before_service()
            self.assertEqual(unit.unjoined, [1, 0])
            self.assertEqual(unit.seen_band, ["81", ""])
            self.assertEqual(unit.candidates, ["81:11", ""])
            unit.command.side_effect = ["OK", "FAIL", "OK"]
            self.assertTrue(unit.discover())
            self.assertEqual(unit.command.call_args.args[0], "p2p_find")
            self.assertFalse(unit.passive)
            unit.command.side_effect = None
            unit.prefer(other)
            unit.begin_group()
            unit.note_station(Mock(channel="36", connected=True, authorized=False))
            unit.formation_failed()
            unit.finish_group(authenticated=False, contacted=False)
            self.assertEqual(unit.candidates, ["81:11", "115:44"])
            self.assertEqual(unit.seen_band, ["81", "115"])
            unit.prefer(PEER)
            unit.begin_group()
            unit.note_station(Mock(channel="11", connected=True, authorized=True))
            unit.finish_group(authenticated=True, contacted=True)
            self.assertEqual(unit.seen_band, ["", "115"])
            self.assertEqual(unit.tried[0], set())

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

    def test_one_time_preference_and_no_unregistered_peer(self):
        unit = radio.Radio(Mock(), "wlan0", {PEER}, Mock())
        unit.command = Mock(return_value="OK")
        with tempfile.TemporaryDirectory() as d, patch.object(radio, "mark") as record:
            seed = Path(d) / "first-channel"
            seed.write_bytes(b"36\n")
            unit.first_choice(seed)
            self.assertFalse(seed.exists())
            self.assertEqual(unit.choice, "115:36")
            unit.begin_group()
            unit.next_channel()
            unit.prefer()
            self.assertNotEqual(unit.choice, "115:36")
            unit.first_choice(seed)
            self.assertNotEqual(unit.choice, "115:36")
            unit.process.poll.return_value = None
            unit.monitor.recv.side_effect = [
                b"<3>P2P-PROV-DISC-PBC-REQ 02:11:22:33:44:00",
                f"<3>P2P-GO-NEG-REQUEST {PEER} dev_passwd_id=1 go_intent=0".encode(), BlockingIOError()]
            unit.command.reset_mock()
            unit.poll()
            unit.command.assert_not_called()
            record.assert_any_call("unknown peer")
            record.assert_any_call("unsupported pairing method")
            self.assertNotIn(PEER, str(record.mock_calls))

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
