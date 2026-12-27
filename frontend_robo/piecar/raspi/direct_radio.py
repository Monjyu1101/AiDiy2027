"""専用SDの無線待ち受け。カード作成時に登録したPCだけをPBCの対象にする。"""
from contextlib import contextmanager
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
from threading import Lock
from time import monotonic, sleep

RUN = Path("/run/aidiy-direct-wpa")
LOG = Path("/boot/firmware/PIECAR.LOG")
MAC = r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}"
PC2 = LOG.parent / "AIDIYDIR" / "PC2.JSON"
# 同じ PID 内で制御一式を exec するときだけ使う。値は PID、チャンネル番号、割当方式の 3 数値。
TRIAL_LINK = "AIDIY_PIECAR_TRIAL_LINK"


def second_controller(cert, path=PC2):
    """電源を切って SD を渡した追加 PC の登録。トークン本体は PC だけに置く。"""
    if not path.exists():
        return None
    try:
        if not path.is_file() or path.is_symlink() or path.stat().st_size > 4096:
            raise ValueError
        entry = json.loads(path.read_text(encoding="utf-8"))
        if (type(entry) is not dict or set(entry) - {"優先チャンネル"} != {"車体", "無線", "照合値"}
                or entry["車体"] != sha256(cert.read_bytes()).hexdigest()
                or not isinstance(entry["照合値"], str) or not re.fullmatch("[0-9a-f]{64}", entry["照合値"])
                or not isinstance(entry["無線"], list) or not 1 <= len(entry["無線"]) <= 32
                or not all(isinstance(peer, str) and re.fullmatch(MAC, peer) for peer in entry["無線"])):
            raise ValueError
        channel = entry.pop("優先チャンネル", None)
        if channel is not None and (type(channel) is not int or channel not in (*range(1, 12), 36, 40, 44, 48)):
            raise ValueError
        return entry
    except (OSError, ValueError, RecursionError):
        mark("second PC registration invalid")
        return None


_LOG_LOCK = Lock()


def _write_snapshot(path, data):
    # 起動済みの判定にも使うため、途中まで書いたファイルを公開しない。
    tmp = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    try:
        with tmp:
            tmp.write(data)
            tmp.flush()
            os.fsync(tmp.fileno())
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def _rotate_log():
    # 32 KiB を超えても記録を止めない。更新履歴と現在のブート起点を残す。
    with LOG.open("rb") as stream:
        original = stream.read(65537)
    if len(original) > 65536:
        return False
    head, tail = original[:-16384], original[-16384:]
    if not head.endswith(b"\n"):
        prefix, sep, tail = tail.partition(b"\n")
        head += prefix + sep
    keep = [line for line in head.splitlines(keepends=True) if not re.match(rb"[0-9]+\.[0-9] ", line)]
    if b" boot motion stopped" not in tail:
        last = next((line for line in reversed(head.splitlines(keepends=True))
                     if line.rstrip().endswith(b" boot motion stopped")), None)
        if last:
            keep.append(last)
    current = b"".join(keep) + tail
    if len(current) > 32000:
        return False
    _write_snapshot(LOG.with_suffix(".PRV"), original)
    _write_snapshot(LOG, current)
    return True


def mark(stage):
    # 診断情報にはイベントの種類だけを記録し、応答・無線識別子・鍵を記録しない。
    print("[Direct]", stage, flush=True)
    if not re.fullmatch(r"[A-Za-z0-9_. -]{1,90}", stage):
        return
    try:
        with _LOG_LOCK:
            if LOG.is_symlink() or not LOG.is_file():
                return
            if LOG.stat().st_size >= 32768 and not _rotate_log():
                return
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
            previous = self.connected
            self.connected = connected
            self.counts.clear()
            self.reported.clear()
            mark("station connected" if connected else "station left" if previous else "station waiting")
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
    def __init__(self, process, iface, peers, monitor, *, second=None, save_registration=None):
        self.process, self.iface, self.peers, self.monitor = process, iface, peers, monitor
        self.last = None
        self.group = None
        self.serving = False
        self.second = second
        # 交渉時の候補。制御認証まで進んだチャンネルと割当方法を PC 別に RAM で保持。
        self.save_registration = save_registration
        self.choice = ""
        self.selected = 0
        self.candidates = ["", ""]
        self.tried = [set(), set()]
        # 同じ起動中でも PC ごとに分離。実際に参加したチャンネルだけを順番に再試行する。
        self.joinable = [[], []]
        self.unjoined = [0, 0]
        self.skip_alternate = [0, 0]
        self.pool = False
        self.pool_choices = [False, False]
        self.pool_defaults = [False, False]
        self.pool_retried = [False, False]
        self.negotiating_until = 0
        self.begin_group()
        self.find_supported = True

    @staticmethod
    def channel_spec(channel):
        if channel in range(1, 12):
            return f"81:{channel}"
        if channel in (36, 40, 44, 48):
            return f"115:{channel}"
        return ""

    def prepare_wait(self, previous=""):
        # 標準 DHCP は常に有効。対応機器なら鍵交換中のアドレス割り当ても最初から使う。
        self.address_pool()
        self.pool_defaults = [self.pool, self.pool]
        self.pool_choices = self.pool_defaults.copy()
        match = re.fullmatch(r"([0-9]+):([0-9]{1,2}):([01])", previous)
        if match and match[1] == str(os.getpid()):
            choice = self.channel_spec(int(match[2]))
            if choice:
                # 更新できるのは PC A のみ。試用中の最初の候補で、失敗時は通常どおり巡回する。
                self.candidates[0] = choice
                self.pool_choices[0] = self.pool and match[3] == "1"
                self.prefer()
                mark("trial channel " + match[2])

    def prefer(self, peer=None):
        """待機中だけ通信候補を選ぶ。決定済みグループの周波数は変更しない。"""
        if self.serving or self.group:
            return
        if peer is not None:
            self.selected = int(bool(self.second and peer in self.second["無線"]))
        if self.pool_choices[self.selected] != self.pool:
            self.address_pool(self.pool_choices[self.selected])
            self.pool_choices[self.selected] = self.pool
        choice = self.candidates[self.selected]
        if choice != self.choice:
            if self.command("set", "p2p_pref_chan", choice) == "OK":
                self.choice = choice
            else:
                mark("channel preference unavailable")

    def begin_group(self):
        self.joined = False
        self.used = ""
        self.absent_since = None
        self.started = monotonic()
        self.failed = False

    def note_station(self, link):
        if link.channel and str(link.channel).isdecimal():
            self.used = self.channel_spec(int(link.channel))
        if link.connected is True:
            if not self.joined and self.save_registration:
                self.save_registration()
            self.joined = True
            self.absent_since = None
        elif link.connected is False and self.joined and self.absent_since is None:
            self.absent_since = monotonic()

    def abandoned(self):
        # 初回登録の再参加には猶予を置く。未参加や診断不能だけでは切断しない。
        now = monotonic()
        return (self.absent_since is not None and now - self.absent_since >= 2
                and now - self.started >= 12)

    def finish_group(self, *, authenticated, contacted):
        """制御終了後に次回分だけを決める。認証エラーを電波障害と取り違えない。"""
        if self.save_registration:
            self.save_registration()
        pc = self.selected
        if self.joined or authenticated:
            self.unjoined[pc] = 0
            if self.used:
                recent = self.joinable[pc]
                if self.used in recent:
                    recent.remove(self.used)
                recent.append(self.used)
                del recent[:-3]
        if authenticated:
            self.tried[pc].clear()
            self.skip_alternate[pc] = 0
            self.pool_retried[pc] = False
            self.pool_defaults[pc] = self.pool_choices[pc] = self.pool
            if self.used:
                self.candidates[pc] = self.used
        elif not contacted and not self.failed:
            if self.joined:
                mark("no TLS after join")
                if self.pool_retried[pc]:
                    # 同じ PC で割当方式を変えても到達しなかった。次の 3 候補は
                    # 通常の方式を先に巡回し、その後は再び別方式も許す。
                    self.skip_alternate[pc] = 3
                elif self.skip_alternate[pc]:
                    self.skip_alternate[pc] -= 1
                else:
                    self.pool_retried[pc] = True
                    self.pool_choices[pc] = not self.pool
                    self.candidates[pc] = self.used or self.choice
                    return
            if self.used or self.choice:
                self.next_channel()

    def formation_failed(self):
        """PC 未参加で形成が失敗した場合だけ、次回の候補を変える。接続中は操作しない。"""
        self.negotiating_until = 0
        if self.joined or self.failed or not (self.group or self.used):
            return
        self.next_channel()

    def next_channel(self):
        self.failed = True
        pc = self.selected
        self.pool_retried[pc] = False
        self.pool_choices[pc] = self.pool_defaults[pc]
        missed = self.tried[pc]
        missed.update(filter(None, (self.choice, self.used)))
        # 通常 Wi-Fi と同時 1 チャンネルの子機に備え、別の帯域も早めに試す。
        choices = [self.channel_spec(n) for n in (6, 36, 11, 1, 44, 40, 48, 2, 3, 4, 5, 7, 8, 9, 10)]
        if missed.issuperset(choices):
            missed.clear()
            missed.add(self.used or self.choice)
        candidate = next(option for option in choices if option not in missed)
        if not self.joined:
            self.unjoined[pc] += 1
            recent = self.joinable[pc]
            # 優先候補と実際の GO が違うことがある。参加に失敗した実チャンネルは外す。
            actual = self.used or self.choice
            if actual in recent:
                recent.remove(actual)
            if recent and (self.unjoined[pc] >= 2 or len(recent) >= 2):
                # 未試行の探索位置は保つ。再参加できなければ次の候補へ進む。
                candidate = recent.pop(0)
                self.unjoined[pc] = 0
        self.candidates[pc] = candidate
        mark("next channel " + candidate.split(":")[1])

    def discover(self):
        """未接続時は標準の漸進探索。グループ交渉・BT 制御・通信中は開始しない。"""
        if self.serving or self.group or monotonic() < self.negotiating_until:
            return None
        self.prefer()
        if self.find_supported:
            if self.command("p2p_find", "45", "type=progressive", "delay=250") == "OK":
                return True
            # 古いドライバーで探索オプションが拒否されたら、既存の待ち受けを維持する。
            if self.command("p2p_listen", "45") != "OK":
                return False
            self.find_supported = False
            mark("passive discovery")
            return True
        return self.command("p2p_listen", "45") == "OK"

    def command(self, *args):
        return subprocess.check_output(["wpa_cli", "-p", str(RUN), "-i", self.iface, *args],
                                       timeout=5, text=True, stderr=subprocess.DEVNULL).strip()

    def address_pool(self, enabled=True):
        if self.serving or self.group:
            return
        if not enabled:
            # 併用で通信できなかったときは DHCP 単独も試す。登録は書き換えない。
            if self.command("set", "ip_addr_start", "0.0.0.0") == "OK":
                self.pool = False
            mark("P2P IP pool ready" if self.pool else "DHCP only")
            return
        # P2Pの鍵交換時にIP割当を要求する端末用。通常のDHCPと範囲を分ける。
        # 未対応のwpa_supplicantでも既存設定ファイルとDHCPはそのまま利用できる。
        for field, address in (("ip_addr_go", "172.31.250.1"), ("ip_addr_mask", "255.255.255.0"),
                               ("ip_addr_end", "172.31.250.39"), ("ip_addr_start", "172.31.250.30")):
            if self.command("set", field, address) != "OK":
                mark("P2P IP pool ready" if self.pool else "DHCP only")
                return
        self.pool = True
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
                self.negotiating_until = 0
                if group[1] == "STARTED":
                    self.group = group[2]
                    self.begin_group()
                elif self.group == group[2]:
                    self.group = None
            if "P2P-GROUP-FORMATION-FAILURE" in event:
                self.formation_failed()
            elif "P2P-GO-NEG-FAILURE" in event or "WPS-FAIL" in event:
                self.negotiating_until = 0
            elif "P2P-INVITATION-RECEIVED" in event and not self.serving and not self.group:
                # 再招待では PBC 要求が省略されることがある。登録済みの送信元だけを照合する。
                sender = re.search(r"\bsa=(" + MAC + r")(?: |$)", event, re.IGNORECASE)
                if sender and sender[1].lower() in self.peers:
                    self.prefer(sender[1].lower())
                self.negotiating_until = monotonic() + 20
            args = approval(event, self.peers)
            if args:
                if self.serving or self.group:
                    # 今のグループに別の PC を追加したり、チャネルの再交渉を始めたりしない。
                    continue
                self.prefer(args[1])
                ok = self.command(*args) == "OK"
                if ok:
                    self.negotiating_until = monotonic() + 20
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


# supplicant は登録を保存する際、SET で変更した候補や IP プールも設定に書く。
# /run 内で実行し、SD に戻すときは試行中の値を除く。登録済みのグループと鍵は残す。
TRANSIENT = re.compile(
    rb"(?m)^[ \t]*(?:p2p_(?:(?:listen|oper)_(?:reg_class|channel)|pref_chan)"
    rb"|ip_addr_(?:go|start|end|mask)|frequency|freq_list|scan_freq)=[^\n]*\n?")


@contextmanager
def radio_settings(path, run_dir):
    with tempfile.TemporaryDirectory(dir=run_dir, prefix="piecar-wpa-") as work:
        current = Path(work) / "wpa.conf"
        original = path.read_bytes()
        current.write_bytes(TRANSIENT.sub(b"", original))
        current.chmod(0o600)

        def save():
            nonlocal original
            try:
                if current.is_symlink() or not current.is_file():
                    return
                clean = TRANSIENT.sub(b"", current.read_bytes())
                if clean == original:
                    return
                # 書き換え途中や異常終了で不完全なファイルを永続化しない。
                if (b"ctrl_interface=" not in clean or not clean.endswith(b"\n")
                        or clean.count(b"network={\n") != clean.count(b"\n}\n")
                        or (b"network={\n" in original and b"network={\n" not in clean)):
                    mark("registration save incomplete")
                    return
                from direct_runtime import atomic
                atomic(path, clean)
                original = clean
            except OSError:
                mark("registration save failed")

        try:
            yield current, save
        finally:
            save()


@contextmanager
def managed_radio(radio, folder, runtime=None):
    # os.execv 前後の一度だけ。通常起動、サービス再起動、復旧時には採用しない。
    previous = os.environ.pop(TRIAL_LINK, "")
    peers = set((folder / "peers.txt").read_text(encoding="ascii").lower().splitlines())
    if not peers or any(not re.fullmatch(MAC, peer) for peer in peers):
        raise ValueError("操作PCの登録を確認してください")
    second = second_controller(folder / "cert.pem")
    if second:
        peers.update(second["無線"])
    RUN.mkdir(mode=0o700, exist_ok=True)
    mark("radio startup")
    subprocess.run(["rfkill", "unblock", "wifi"], check=True, timeout=5)
    with radio_settings(folder / "wpa.conf", RUN.parent) as (settings, save):
        with supplicant(radio, settings, peers, second, save) as controller:
            controller.prepare_wait(previous if runtime and runtime.trial else "")
            yield controller
    if runtime and runtime.restart.is_set() and not runtime.trial and controller.used:
        # 認証情報・アドレス・操作状態を含めず、SD やユーザーの環境にも書き込まない。
        channel = controller.used.split(":")[1]
        os.environ[TRIAL_LINK] = f"{os.getpid()}:{channel}:{int(controller.pool)}"


@contextmanager
def supplicant(radio, settings, peers, second, save):
    proc = subprocess.Popen(["wpa_supplicant", "-Dnl80211", "-i", radio, "-c", str(settings)],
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
            yield Radio(proc, iface, peers, monitor, second=second, save_registration=save)
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(3)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
