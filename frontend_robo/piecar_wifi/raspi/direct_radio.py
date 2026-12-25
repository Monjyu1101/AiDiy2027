"""専用SDの無線待ち受け。カード作成時に登録したPCだけをPBCの対象にする。"""
from contextlib import contextmanager
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import socket
import subprocess
from time import monotonic, sleep

RUN = Path("/run/aidiy-direct-wpa")
LOG = Path("/boot/firmware/PIECAR.LOG")
MAC = r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}"
PC2 = LOG.parent / "AIDIYDIR" / "PC2.JSON"


def second_controller(cert, path=PC2):
    """電源を切って SD を渡した追加 PC の登録。トークン本体は PC だけに置く。"""
    if not path.exists():
        return None
    try:
        if not path.is_file() or path.is_symlink() or path.stat().st_size > 4096:
            raise ValueError
        entry = json.loads(path.read_text(encoding="utf-8"))
        if (type(entry) is not dict or set(entry) != {"車体", "無線", "照合値", "優先チャンネル"}
                or entry["車体"] != sha256(cert.read_bytes()).hexdigest()
                or not isinstance(entry["照合値"], str) or not re.fullmatch("[0-9a-f]{64}", entry["照合値"])
                or not isinstance(entry["無線"], list) or not 1 <= len(entry["無線"]) <= 32
                or not all(isinstance(peer, str) and re.fullmatch(MAC, peer) for peer in entry["無線"])):
            raise ValueError
        channel = entry["優先チャンネル"]
        if channel is not None and (type(channel) is not int or channel not in (*range(1, 12), 36, 40, 44, 48)):
            raise ValueError
        return entry
    except (OSError, ValueError, RecursionError):
        mark("second PC registration invalid")
        return None


def mark(stage):
    # 診断情報にはイベントの種類だけを記録し、応答・無線識別子・鍵を記録しない。
    print("[Direct]", stage, flush=True)
    if not re.fullmatch(r"[A-Za-z0-9_. -]{1,90}", stage):
        return
    try:
        if LOG.exists() and LOG.stat().st_size < 32768:
            with LOG.open("a", encoding="utf-8") as file:
                file.write(f"{monotonic():.1f} {stage}\n")
                file.flush()
                os.fsync(file.fileno())
    except OSError:
        pass


class LinkStatus:
    """Wi-Fi Direct の接続と通信量の変化だけを記録。電波・アドレスの値は保存しない。"""

    def __init__(self, iface):
        self.iface = iface
        self.channel = None
        self.connected = None
        self.counts = {}
        self.reported = set()

    def poll(self):
        def iw(*args):
            return subprocess.check_output(["iw", "dev", self.iface, *args], timeout=1,
                                           text=True, errors="replace", stderr=subprocess.DEVNULL)

        try:
            if self.channel is None:
                match = re.search(r"^\s*channel (\d{1,3})\b", iw("info"), re.M)
                if match:
                    self.channel = match[1]
                    mark("GO channel " + self.channel)
            stations = iw("station", "dump")
        except (OSError, subprocess.SubprocessError):
            return  # 機種依存の診断が利用できなくても待ち受けを止めない。
        connected = bool(re.search(r"^Station ", stations, re.M))
        if self.connected != connected:
            self.connected = connected
            self.counts.clear()
            self.reported.clear()
            mark("station connected" if connected else "station absent")
        if not connected:
            return
        for direction in ("rx", "tx"):
            totals = re.findall(rf"^\s*{direction} packets:\s*(\d+)", stations, re.M)
            if not totals:
                continue
            count = sum(map(int, totals))
            if count > self.counts.get(direction, count) and direction not in self.reported:
                self.reported.add(direction)
                mark("station " + direction.upper() + " active")
            self.counts[direction] = count


def approval(event, peers):
    """WindowsからのPBC要求を、準備したPCのP2Pアドレスに限定する。"""
    match = re.match(r"(?:IFNAME=\S+ )?(?:<\d+>)?(P2P-PROV-DISC-PBC-REQ|P2P-GO-NEG-REQUEST) ("
                     + MAC + r")(?: |$)", event, re.IGNORECASE)
    if not match or match[2].lower() not in peers:
        return None
    if match[1] == "P2P-GO-NEG-REQUEST" and not re.search(r" dev_passwd_id=4(?: |$)", event):
        return None
    args = ["p2p_connect", match[2].lower(), "pbc"]
    if match[1] == "P2P-PROV-DISC-PBC-REQ":
        args.append("auth")
    return [*args, "persistent", "go_intent=15"]


class Radio:
    def __init__(self, process, iface, peers, monitor, *, second=None, preferred=""):
        self.process, self.iface, self.peers, self.monitor = process, iface, peers, monitor
        self.last = None
        self.group = None
        self.serving = False
        self.second = second
        self.preferred = preferred
        self.choice = preferred

    def prefer(self, peer):
        """待機中だけ通信候補を選ぶ。決定済みグループの周波数は変更しない。"""
        if not self.second or self.serving or self.group:
            return
        choice = self.preferred
        if peer in self.second["無線"]:
            channel = self.second["優先チャンネル"]
            choice = f"{81 if channel <= 11 else 115}:{channel}" if channel else ""
        if choice != self.choice and self.command("set", "p2p_pref_chan", choice) == "OK":
            self.choice = choice

    def command(self, *args):
        return subprocess.check_output(["wpa_cli", "-p", str(RUN), "-i", self.iface, *args],
                                       timeout=5, text=True, stderr=subprocess.DEVNULL).strip()

    def address_pool(self):
        # P2Pの鍵交換時にIP割当を要求する端末用。通常のDHCPと範囲を分ける。
        # 未対応のwpa_supplicantでも既存設定ファイルとDHCPはそのまま利用できる。
        for field, address in (("ip_addr_go", "172.31.250.1"), ("ip_addr_mask", "255.255.255.0"),
                               ("ip_addr_end", "172.31.250.39"), ("ip_addr_start", "172.31.250.30")):
            if self.command("set", field, address) != "OK":
                mark("DHCP only")
                return
        mark("P2P IP pool ready")

    def poll(self):
        if self.process.poll() is not None:
            raise RuntimeError("Wi-Fi Directの無線サービスが終了しました")
        for _ in range(32):
            try:
                event = self.monitor.recv(4096).decode("utf-8", "replace").strip()
            except BlockingIOError:
                return
            group = re.search(r"\bP2P-GROUP-(STARTED|REMOVED) ([A-Za-z0-9_-]{1,15}) GO(?: |$)", event)
            if group:
                self.group = group[2] if group[1] == "STARTED" else None
            args = approval(event, self.peers)
            if args:
                if self.serving or self.group:
                    # 今のグループに別の PC を追加したり、チャネルの再交渉を始めたりしない。
                    continue
                self.prefer(args[1])
                ok = self.command(*args) == "OK"
                mark("pbc accepted" if ok else "pbc unavailable")
            elif "P2P-PROV-DISC-PBC-REQ " in event or "P2P-GO-NEG-REQUEST " in event:
                if self.last != "unknown peer or method":
                    self.last = "unknown peer or method"
                    mark(self.last)
            else:
                for name in ("P2P-GROUP-STARTED", "P2P-GROUP-REMOVED", "P2P-GO-NEG-FAILURE",
                             "P2P-GROUP-FORMATION-FAILURE", "P2P-INVITATION-RECEIVED", "WPS-FAIL"):
                    if name in event and name != self.last:
                        self.last = name
                        mark(name)


@contextmanager
def managed_radio(radio, folder):
    peers = set((folder / "peers.txt").read_text(encoding="ascii").lower().splitlines())
    if not peers or any(not re.fullmatch(MAC, peer) for peer in peers):
        raise ValueError("操作PCの登録を確認してください")
    second = second_controller(folder / "cert.pem")
    if second:
        peers.update(second["無線"])
    pref_file = folder / "preferred.txt"
    preferred = pref_file.read_text(encoding="ascii").strip() if pref_file.is_file() else ""
    if preferred and not re.fullmatch(r"81:(?:[1-9]|10|11)|115:(?:36|40|44|48)", preferred):
        raise ValueError("優先チャンネルの指定が不正です")
    RUN.mkdir(mode=0o700, exist_ok=True)
    mark("radio startup")
    subprocess.run(["rfkill", "unblock", "wifi"], check=True, timeout=5)
    proc = subprocess.Popen(["wpa_supplicant", "-Dnl80211", "-i", radio, "-c", str(folder / "wpa.conf")],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM) as monitor:
            monitor.bind("\0aidiy-direct-" + str(os.getpid()))
            monitor.settimeout(3)
            for _ in range(100):
                if proc.poll() is not None:
                    raise RuntimeError("Wi-Fi Directの無線を開始できません")
                if (RUN / radio).is_socket():
                    break
                sleep(.1)
            sleep(.7)
            iface = "p2p-dev-" + radio if (RUN / ("p2p-dev-" + radio)).is_socket() else radio
            monitor.connect(str(RUN / iface))
            monitor.send(b"ATTACH")
            if monitor.recv(32).strip() != b"OK":
                raise RuntimeError("Wi-Fi Directの通知を開始できません")
            monitor.setblocking(False)
            mark("radio attached")
            controller = Radio(proc, iface, peers, monitor, second=second, preferred=preferred)
            if preferred:
                controller.command("set", "p2p_pref_chan", preferred)
            controller.address_pool()
            yield controller
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(3)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
