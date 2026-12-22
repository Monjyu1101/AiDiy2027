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
        self.original = (b"console=serial0,115200 console=tty1 root=PARTUUID=abcd0123-02 "
                         b"rootfstype=ext4 fsck.repair=yes rootwait\n")
        (self.boot / "cmdline.txt").write_bytes(self.original)
        (self.pc / "piecar_direct.json").write_text(
            '{"name":"AiDiy PieCar Wi-Fi","address":"172.31.250.1","port":18473,'
            '"certificate":"piecar-direct-cert.pem","tokenFile":"piecar-direct-token.txt"}', encoding="utf-8")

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
        card.prepare(self.boot, self.pc, {PEER}, "JP", drive=True)
        first = self.boot / "AIDIYDIR"
        self.verify(first)
        self.assertFalse((self.pc / "key.pem").exists())
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(first / "cert.pem", first / "key.pem")
        token = (first / "token.txt").read_bytes()
        self.assertEqual((self.pc / "piecar-direct-token.txt").read_bytes(), token)
        self.assertIn("--drive", (first / "direct.conf").read_text(encoding="ascii"))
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
        for name, data in card.programs().items():
            self.assertEqual((update / name).read_bytes(), data)
        self.assertFalse({"token.txt", "key.pem", "peers.txt", "wpa.conf", "direct.conf"} &
                         {item.name for item in update.iterdir()})
        self.assertIn(update.name + "/update.sh", (self.boot / "cmdline.txt").read_text(encoding="ascii"))
        self.assertEqual((self.pc / "piecar-direct-token.txt").read_bytes(), token)
        self.assertEqual((self.pc / "piecar-direct-cert.pem").read_bytes(), public)

    @unittest.skipUnless(sys.platform.startswith("linux"), "requires Linux shell tools")
    def test_run_update_script_in_isolated_directories(self):
        first = self.boot / "AIDIYDIR"
        app, cfg = self.pc / "app", self.pc / "cfg"
        first.mkdir()
        cfg.mkdir()
        (app / "vendor").mkdir(parents=True)
        public = b"-----BEGIN CERTIFICATE-----\ntest\n"
        for folder in (first, cfg):
            (folder / "cert.pem").write_bytes(public)
        (cfg / "wpa.conf").write_bytes(b"keep")
        (self.pc / "piecar-direct-cert.pem").write_bytes(public)
        (self.boot / "PIECAR.LOG").write_text("Direct setup complete\n", encoding="ascii")
        (app / "serve.py").write_bytes(b"old")
        stage = card.update_connection(self.boot, self.pc)
        # Exercise the same installer with its three absolute paths confined to this temporary tree.
        script = (stage / "update.sh").read_text(encoding="utf-8")
        for old, new in (("/boot/firmware", self.boot), ("/etc/aidiy/piecar-direct", cfg),
                         ("/opt/aidiy/piecar-direct", app)):
            self.assertIn("=" + old, script)
            script = script.replace("=" + old, '="' + str(new) + '"')
        # Keep the manifest intact. The harness runs from the same directory as update.sh.
        harness = stage / "harness.sh"
        harness.write_text(script.replace("set -eu", "set -eu\nsync() { :; }"), encoding="utf-8")
        (stage / "serve.py").write_bytes(b"corrupted")
        self.assertNotEqual(subprocess.run(["sh", harness]).returncode, 0)
        self.assertEqual((app / "serve.py").read_bytes(), b"old")
        (stage / "serve.py").write_bytes(card.programs()["serve.py"])
        subprocess.run(["sh", harness], check=True)
        self.assertEqual((self.boot / "cmdline.txt").read_bytes(), self.original)
        self.assertIn("Direct update complete", (self.boot / "PIECAR.LOG").read_text(encoding="ascii"))
        self.assertEqual((cfg / "wpa.conf").read_bytes(), b"keep")
        for name, data in card.programs().items():
            self.assertEqual((app / name).read_bytes(), data)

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
