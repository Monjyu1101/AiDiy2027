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
# 未接続時の探索の更新周期。PC の検索開始間隔は19秒。交渉の期限とは独立。
DISCOVERY_SECONDS = 31
NEGOTIATION_SECONDS = 20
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


def mark(stage, *, observed=None):
    # 診断情報にはイベントの種類だけを記録し、応答・無線識別子・鍵を記録しない。
    print("[Direct]", stage, flush=True)
    if not re.fullmatch(r"[A-Za-z0-9_. -]{1,90}", stage):
        return
    stamp = monotonic() if observed is None else observed
    try:
        with _LOG_LOCK:
            if LOG.is_symlink() or not LOG.is_file():
                return
            if LOG.stat().st_size >= 32768 and not _rotate_log():
                return
            with LOG.open("a", encoding="utf-8") as file:
                file.write(f"{stamp:.1f} {stage}\n")
                file.flush()
                os.fsync(file.fileno())
    except OSError:
        pass


class LinkStatus:
    """Wi-Fi Direct の接続と通信量の変化だけを記録。電波・アドレスの値は保存しない。"""

    def __init__(self, iface, report=None):
        self.iface, self.report = iface, report
        self.channel = None
        self.connected = None
        self.authorized = None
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
                    (self.report or mark)("GO channel " + self.channel)
            stations = iw("station", "dump")
        except (OSError, subprocess.SubprocessError):
            return  # 機種依存の診断が利用できなくても待ち受けを止めない。
        connected = bool(re.search(r"^Station ", stations, re.M))
        if self.connected != connected:
            previous = self.connected
            self.connected = connected
            self.authorized = None
            self.counts.clear()
            self.reported.clear()
            (self.report or mark)("station connected" if connected else "station left" if previous else "station waiting")
        if not connected:
            return
        # Station は WPS 途中でも現れる。authorized と authenticated は別の項目。
        # 複数端末や非対応ドライバーでは、どの端末のポートが許可されたか推測しない。
        flags = re.findall(r"^[ \t]*authorized:[ \t]*(yes|no)[ \t]*$", stations, re.M)
        if len(flags) == 1 and len(re.findall(r"^Station ", stations, re.M)) == 1:
            authorized = flags[0] == "yes"
            if self.authorized != authorized:
                self.authorized = authorized
                (self.report or mark)("station authorized" if authorized else "station pending")
        else:
            self.authorized = None
        for direction in ("rx", "tx"):
            totals = re.findall(rf"^\s*{direction} packets:\s*(\d+)", stations, re.M)
            if not totals:
                continue
            count = sum(map(int, totals))
            if count > self.counts.get(direction, count) and direction not in self.reported:
                self.reported.add(direction)
                (self.report or mark)("station " + direction.upper() + " active")
            self.counts[direction] = count


PEER_REQUEST = re.compile(r"(?:IFNAME=\S+ )?(?:<\d+>)?(P2P-PROV-DISC-PBC-REQ|P2P-GO-NEG-REQUEST) ("
                          + MAC + r")(?: |$)", re.IGNORECASE)


def approval(event, peers):
    """WindowsからのPBC要求を、準備したPCのP2Pアドレスに限定する。"""
    match = PEER_REQUEST.match(event)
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
        self.on_stage = None
        self.group = None
        self.serving = False
        self.second = second
        # 交渉時の候補。制御認証まで進んだチャンネルと割当方法を PC 別に RAM で保持。
        self.save_registration = save_registration
        self.choice = ""
        self.applied_order = ()  # SET が成功した候補だけ。実際のチャンネルは iw から得る。
        self.selected = 0
        self.candidates = ["", ""]
        self.tried = [set(), set()]
        # 同じ起動中でも PC ごとに分離。実際に参加したチャンネルだけを順番に再試行する。
        self.joinable = [[], []]
        self.seen_band = ["", ""]
        self.listen_once = False
        self.passive = False
        self.unjoined = [0, 0]
        self.skip_alternate = [0, 0]
        self.pool = False
        self.pool_choices = [False, False]
        self.pool_defaults = [False, False]
        self.pool_retried = [False, False]
        self.clear_negotiation()
        self.begin_group()
        self.retry_find_at = None
        self.needs_discovery = False

    def report(self, stage):
        # 無線スレッドから GPIO やセッションには触れない。
        if self.on_stage is not None:
            self.on_stage(stage)
        # 液晶には実測値だけを通知。SD では同じ一行に希望値を残し、別の交渉と混ぜない。
        if self.applied_order and stage.startswith("GO channel "):
            channel = stage.removeprefix("GO channel ")
            if channel.isdecimal():
                actual = self.channel_spec(int(channel))
                rank = self.applied_order.index(actual) + 1 if actual in self.applied_order else 0
                stage += f" pref {self.applied_order[0].split(':')[1]} rank {rank}"
        mark(stage)

    @property
    def occupied(self):
        # iw に先に現れた GO も占有中。STARTED を待つ間に再交渉しない。
        return self.serving or self.group is not None or self.provisional is not None

    def clear_negotiation(self):
        self.negotiating_until = 0
        self.negotiating_peer = None
        self.negotiating_step = None

    def accept_step(self, peer, step):
        if self.occupied or peer not in self.peers:
            return False
        if monotonic() >= self.negotiating_until:
            return True
        # 招待・PBC 事前許可・GO 交渉は省略可能。同じ相手の次の段階だけを認める。
        return peer == self.negotiating_peer and (self.negotiating_step, step) in {
            ("invite", "auth"), ("invite", "go"), ("auth", "go")}

    def reserve_step(self, peer, step):
        self.negotiating_peer, self.negotiating_step = peer, step
        self.negotiating_until = monotonic() + NEGOTIATION_SECONDS
        # p2p_connect が探索を中断する。GO ができずに終わった場合も旧探索枠を捨てる。
        self.needs_discovery = True

    def release_wait(self):
        # チャンネル実績は署名済み更新の再起動に必要。待機の妨げになる状態だけを解放する。
        self.clear_negotiation()
        self.group = self.provisional = None
        self.missing_since = None

    def no_interface(self):
        # STARTED を受けて iw が追いつくまでの猶予。REMOVED の欠落で永久に待たない。
        if self.group is None or self.serving:
            return
        if self.missing_since is None:
            self.missing_since = monotonic()
        elif monotonic() - self.missing_since >= 8:
            self.lost_before_service("GO interface missing")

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
                self.report("trial channel " + match[2])

    def first_choice(self, path):
        """PC A の再登録直後に一度だけ優先候補を指定。交渉が外れたら通常の探索へ戻る。"""
        try:
            if path.is_symlink() or not path.is_file() or path.stat().st_size > 4:
                return
            data = path.read_bytes().strip()
            path.unlink()
        except OSError:
            return
        choice = self.channel_spec(int(data)) if data.isdigit() else ""
        if not self.candidates[0] and choice:
            self.candidates[0] = choice
            self.prefer()
            self.report("next channel " + str(int(data)))

    def channel_order(self, pc):
        # 登録途中まで届いた帯域の主要候補を先にする。実績のない場合は両帯域を順に探す。
        order = {"81": (6, 11, 1, 36, 44, 40, 48), "115": (36, 44, 40, 48, 6, 11, 1)}
        first = order.get(self.seen_band[pc], (6, 36, 11, 1, 44, 40, 48))
        return tuple(self.channel_spec(n) for n in (*first, 2, 3, 4, 5, 7, 8, 9, 10))

    def preferences(self, pc):
        first = self.candidates[pc]
        if not first:
            return ()
        missed = self.tried[pc]
        # 成功実績、更新後の復帰、割当方式だけの比較ではチャンネルを維持する。
        if not missed or self.pool_retried[pc]:
            return (first,)
        # 失敗後は次の交渉で相手と共通の候補を選べるよう、未試行分も順に渡す。
        return (first, *(ch for ch in self.channel_order(pc) if ch != first and ch not in missed))

    def prefer(self, peer=None):
        """待機中だけ通信候補を選ぶ。交渉開始後は希望順も変更しない。"""
        if self.occupied or monotonic() < self.negotiating_until:
            return
        if peer is not None:
            self.selected = int(bool(self.second and peer in self.second["無線"]))
        if self.pool_choices[self.selected] != self.pool:
            self.address_pool(self.pool_choices[self.selected])
            self.pool_choices[self.selected] = self.pool
        order = self.preferences(self.selected)
        if order != self.applied_order:
            if self.command("set", "p2p_pref_chan", ",".join(order)) == "OK":
                self.applied_order = order
                self.choice = order[0] if order else ""
            else:
                # 別 PC の希望順を今回の希望として記録しない。未確認なので次の待機時に再設定する。
                self.applied_order = None
                self.choice = ""
                self.report("channel preference unavailable")

    def begin_group(self, provisional=None):
        self.provisional = provisional
        self.missing_since = None
        self.joined = self.saw_empty = self.wps_failed = False
        self.authorized = None
        self.used = ""
        self.absent_since = None
        self.started = monotonic()
        self.failed = False
        self.finished = False
        self.formation_error = False

    def note_station(self, link):
        self.missing_since = None
        if link.channel and str(link.channel).isdecimal():
            self.used = self.channel_spec(int(link.channel))
        if link.connected is True:
            # 不明と明示的な未許可を区別し、一度でも許可まで進んだ記録を残す。
            if link.authorized is True:
                self.wps_failed = False
            if link.authorized is True or (link.authorized is False and self.authorized is None):
                self.authorized = link.authorized
            if not self.joined and self.authorized is not False and self.save_registration:
                self.save_registration()
            self.joined = True
            self.absent_since = None
        elif link.connected is False:
            self.saw_empty = True
            if self.joined and self.absent_since is None:
                self.absent_since = monotonic()

    def abandoned(self):
        # 初回登録の再参加には猶予を置く。未参加や診断不能だけでは切断しない。
        now = monotonic()
        # 未許可の端末が一時的に消えただけなら、形成結果または通常の制御待ち期限を待つ。
        return (self.authorized is not False and self.absent_since is not None and now - self.absent_since >= 2
                and now - self.started >= 12)

    def finish_group(self, *, authenticated, contacted):
        """制御終了後に次回分だけを決める。認証エラーを電波障害と取り違えない。"""
        if self.finished:
            return
        self.finished = True
        if self.save_registration:
            self.save_registration()
        pc = self.selected
        # WPS 中に一度 station が見えても、形成失敗で消えた GO は参加実績にしない。
        # TLS まで届いた場合は認証・接続の結果を優先する。
        if self.saw_empty and not (self.joined or authenticated or contacted or self.formation_error or self.wps_failed):
            self.report("station absent")
        if self.joined and not (authenticated or contacted) and (self.formation_error or self.wps_failed or self.authorized is False):
            if self.formation_error:
                self.report("formation failed after station")
            elif self.authorized is False:
                self.report("station never authorized")
            self.joined = False
            # 検出できた帯域で未試行の候補を優先する。再登録は開始しない。
            if self.used:
                self.seen_band[pc] = self.used.split(":")[0]
            self.listen_once = True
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
            self.seen_band[pc] = ""
            self.skip_alternate[pc] = 0
            self.pool_retried[pc] = False
            self.pool_defaults[pc] = self.pool_choices[pc] = self.pool
            if self.used:
                self.candidates[pc] = self.used
        elif not contacted and not self.failed:
            if self.joined:
                self.report("no TLS after join")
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

    def lost_before_service(self, reason="GO vanished"):
        """通知待ち・IP 準備中に GO が解消。制御サーバーを開始しなかった分も一度だけ処理する。"""
        if not self.formation_error:
            self.report(reason)
        self.release_wait()
        self.serving = False
        self.needs_discovery = True
        if not self.failed and self.used:
            self.formation_error = True
            self.finish_group(authenticated=False, contacted=False)

    def formation_failed(self):
        """接続中は候補を変更せず、グループ終了時に最終的な到達点を確認する。"""
        self.clear_negotiation()
        if not self.finished:
            self.formation_error = True

    def next_channel(self):
        self.failed = True
        pc = self.selected
        self.pool_retried[pc] = False
        self.pool_choices[pc] = self.pool_defaults[pc]
        missed = self.tried[pc]
        missed.update(filter(None, (self.choice, self.used)))
        choices = self.channel_order(pc)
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
        self.report("next channel " + candidate.split(":")[1])

    def discover(self):
        """未接続時は標準の漸進探索。グループ交渉・BT 制御・通信中は開始しない。"""
        if self.occupied or monotonic() < self.negotiating_until:
            return None
        if self.negotiating_peer:
            self.report("formation expired" if self.negotiating_step == "forming" else "negotiation expired")
        self.clear_negotiation()
        self.needs_discovery = False
        self.prefer()
        window = str(DISCOVERY_SECONDS)
        deferred = self.retry_find_at is not None and monotonic() < self.retry_find_at
        self.passive = True
        if self.listen_once or deferred:
            # 形成直後の受信待機と、巡回拒否後の再開待ちを重ねない。
            after_failure, self.listen_once = self.listen_once, False
            if self.command("p2p_listen", window) == "OK":
                if after_failure:
                    self.report("listen after formation")
                return True
            if deferred:
                return False
        try:
            started = self.command("p2p_find", window, "type=progressive", "delay=250") == "OK"
        except subprocess.SubprocessError:
            started = False
        if started:
            self.retry_find_at = None
            self.passive = False
            return True
        # 巡回の拒否は恒久的な非対応とみなさない。受信待機を維持し、次の待機枠で必ず再評価。
        # 受信待機の開始自体に失敗しても、監視側の 2 秒ごとの復旧では巡回を連続送信しない。
        if self.retry_find_at is None:
            self.report("discovery retry deferred")
        self.retry_find_at = monotonic() + DISCOVERY_SECONDS
        return self.command("p2p_listen", window) == "OK"

    def command(self, *args):
        return subprocess.check_output(["wpa_cli", "-p", str(RUN), "-i", self.iface, *args],
                                       timeout=5, text=True, stderr=subprocess.DEVNULL).strip()

    def address_pool(self, enabled=True):
        if self.occupied:
            return
        if not enabled:
            # 併用で通信できなかったときは DHCP 単独も試す。登録は書き換えない。
            if self.command("set", "ip_addr_start", "0.0.0.0") == "OK":
                self.pool = False
            self.report("P2P IP pool ready" if self.pool else "DHCP only")
            return
        # P2Pの鍵交換時にIP割当を要求する端末用。通常のDHCPと範囲を分ける。
        # 未対応のwpa_supplicantでも既存設定ファイルとDHCPはそのまま利用できる。
        for field, address in (("ip_addr_go", "172.31.250.1"), ("ip_addr_mask", "255.255.255.0"),
                               ("ip_addr_end", "172.31.250.39"), ("ip_addr_start", "172.31.250.30")):
            if self.command("set", field, address) != "OK":
                self.report("P2P IP pool ready" if self.pool else "DHCP only")
                return
        self.pool = True
        self.report("P2P IP pool ready")

    def poll(self):
        if self.process.poll() is not None:
            raise RuntimeError("Wi-Fi Directの無線サービスが終了しました")
        for _ in range(32):
            try:
                event = self.monitor.recv(4096).decode("utf-8", "replace").strip()
            except BlockingIOError:
                return
            # イベント名は行頭だけを読む。表示名などの属性に含まれる語で状態を変えない。
            body = re.sub(r"^(?:IFNAME=\S+ )?(?:<\d+>)?", "", event)
            kind = body.partition(" ")[0]
            group = re.match(r"P2P-GROUP-(STARTED|REMOVED) ([A-Za-z0-9_-]{1,15}) GO(?: |$)", body)
            if group:
                if group[1] == "STARTED":
                    if self.group is not None or (self.provisional and self.provisional != group[2]):
                        continue  # 既存 GO の測定と期限を上書きしない。
                    self.clear_negotiation()
                    self.needs_discovery = True
                    self.group = group[2]
                    if self.provisional == self.group:
                        # iw で先に測った同じグループ。チャンネル・進捗・時刻を引き継ぐ。
                        self.provisional = None
                        self.last = "P2P-GROUP-STARTED"
                        self.report("GO start confirmed")
                    else:
                        self.begin_group()
                elif group[2] in (self.group, self.provisional):
                    self.release_wait()
            if kind == "P2P-GROUP-FORMATION-FAILURE":
                self.formation_failed()
            elif kind in ("WPS-FAIL", "WPS-TIMEOUT"):
                self.wps_failed = True
                self.clear_negotiation()
            elif kind == "WPS-SUCCESS":
                self.wps_failed = False
            elif kind == "P2P-GO-NEG-SUCCESS":
                # 交渉成功から iw / STARTED までの隙間で古い交渉期限により探索を再開しない。
                # 同一の登録先を確認できる通知だけ。一度形成に入ったら再通知で延長しない。
                sender = re.search(r" peer_dev=(" + MAC + r")(?: |$)", body, re.IGNORECASE)
                if (not self.occupied and self.negotiating_step in ("invite", "auth", "go")
                        and sender and sender[1].lower() == self.negotiating_peer
                        and re.search(r" role=GO(?: |$)", body) and monotonic() < self.negotiating_until):
                    self.reserve_step(self.negotiating_peer, "forming")
            elif kind == "P2P-GO-NEG-FAILURE":
                # Wi-Fi Direct の Status 7 は共通チャンネルなし。優先順変更だけでは解決しない。
                if re.fullmatch(r"P2P-GO-NEG-FAILURE status=7", body):
                    kind = "no common channel"
                self.clear_negotiation()
            elif kind == "P2P-INVITATION-RECEIVED":
                sender = re.search(r"\bsa=(" + MAC + r")(?: |$)", event, re.IGNORECASE)
                if not sender or not self.accept_step(sender[1].lower(), "invite"):
                    continue
                peer = sender[1].lower()
                self.prefer(peer)
                self.reserve_step(peer, "invite")
                self.last = None  # 同じ PC からでも新しい交渉の起点を残す。
            args = approval(event, self.peers)
            if args:
                step = "auth" if "auth" in args else "go"
                if not self.accept_step(args[1], step):
                    continue
                self.prefer(args[1])
                ok = self.command(*args) == "OK"
                if ok:
                    self.reserve_step(args[1], step)
                    self.last = None
                self.report("pbc accepted" if ok else "pbc unavailable")
            elif kind in ("P2P-PROV-DISC-PBC-REQ", "P2P-GO-NEG-REQUEST"):
                request = PEER_REQUEST.match(event)
                rejected = ("unknown peer" if request and request[2].lower() not in self.peers else
                            "unsupported pairing method" if request else "unexpected pairing event")
                if self.last != rejected:
                    self.last = rejected
                    self.report(rejected)
            elif kind != self.last and kind in (
                    "P2P-GROUP-STARTED", "P2P-GROUP-REMOVED", "P2P-GO-NEG-FAILURE", "no common channel",
                    "P2P-GROUP-FORMATION-FAILURE", "P2P-INVITATION-RECEIVED", "WPS-FAIL",
                    "P2P-GO-NEG-SUCCESS", "P2P-GROUP-FORMATION-SUCCESS", "WPS-SUCCESS", "WPS-TIMEOUT"):
                self.last = kind
                self.report(kind)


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
            controller.first_choice(folder / "first-channel")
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
