"""署名付き車体メイン。起動確認、両方式の待受、接続と終了を統括する。"""
import logging
from contextlib import contextmanager, ExitStack
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
from threading import Event, Thread
from time import monotonic, sleep

HERE = Path(__file__).resolve().parent

IP = "172.31.250.1"
BOOT_MARKER = Path("/run/aidiy-piecar-wifi-motion")


def boot_motion(motor_factory, marker=BOOT_MARKER):
    """専用 SD の実車だけ。/run は OS の再起動で消え、サービス再起動では残る。"""
    from piecar_motor import BOOT_PAUSE, BOOT_PULSE, BOOT_TURNS
    if marker.exists():
        if marker.read_bytes() != b"stopped\n":
            raise RuntimeError("ブート確認が中断されました。電源を切って車体を確認してください。")
        return False
    motor = motor_factory()
    try:
        motor.stop()
        # 通信やセンサーを待たずに停止できるよう、出力中は短い待ち時間だけを置く。
        marker.touch(mode=0o600, exist_ok=False)
        for index, (left, right) in enumerate(BOOT_TURNS):
            if index:
                sleep(BOOT_PAUSE)
            try:
                motor.drive(left, right, speed=1)
                sleep(BOOT_PULSE)
            finally:
                motor.stop()
    finally:
        motor.close()
    marker.write_bytes(b"stopped\n")
    return True


def start_radio(args):
    if not args.managed_radio:
        supervise(args)
        return
    from direct_radio import managed_radio, mark
    with log_export(args.drive) as history:
        if args.drive:
            if history:
                history.event("車体", "サービス再開" if BOOT_MARKER.exists() else "起動", 通信="BT/Wi-Fi")
            try:
                moved = check_motors()
            except Exception:
                if history:
                    history.event("操縦部", "ブート確認失敗", level=logging.ERROR)
                raise
            args.announce_boot = moved
            if moved:
                mark("boot motion stopped")
                if history:
                    history.event("車体", "ブート確認済み", 通信="BT/Wi-Fi")
        with managed_radio(args.radio, args.cert.parent, getattr(args, "runtime", None)) as radio:
            if args.drive:
                dual_standby(args, radio)
            else:
                supervise(args, radio)


def dual_standby(args, radio):
    import asyncio
    from direct_dual import run
    asyncio.run(run(args, radio, supervise))


def check_motors():
    from gpiozero import Device
    from piecar_motor import OsoyooV4
    # lgpio ではピン単体の close 後も入力として確保される。待ち受けを
    # 続ける親プロセスから GPIO チップを解放し、serve.py に引き渡す。
    try:
        return boot_motion(OsoyooV4)
    finally:
        if Device.pin_factory is not None:
            Device.pin_factory.close()
            Device.pin_factory = None


@contextmanager
def log_export(enabled):
    """親が SD への書き出しを受け持つ。serve.py は /run の短い履歴だけ更新する。"""
    boot = Path("/boot/firmware")
    if not enabled or not boot.is_dir():
        yield
        return
    from piecar_history import History, WIFI_EVENTS
    from robo_log import export_events
    history = History(WIFI_EVENTS)
    try:
        fd = os.open(boot / "ROBO.LOG", os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    except OSError:
        yield history
        return
    stop = Event()

    def save():
        try:
            export_events(fd, WIFI_EVENTS, stop)
        finally:
            os.close(fd)

    thread = Thread(target=save, daemon=True, name="PieCar-Log")
    thread.start()
    try:
        yield history
    finally:
        stop.set()
        thread.join(1)


def group_interface(output, radio, exact=None):
    current = ""
    candidates = []
    for row in output.splitlines():
        words = row.split()
        if len(words) == 2 and words[0] == "Interface":
            current = words[1]
        if words == ["type", "P2P-GO"] and current:
            if current == exact or exact is None and current.startswith(f"p2p-{radio}-"):
                candidates.append(current)
    if len(candidates) > 1:
        raise ValueError("P2P-GOが複数あります。--group-interface で指定してください。")
    return candidates[0] if candidates else None


def output(*args):
    return subprocess.check_output(args, text=True, encoding="utf-8", errors="replace", timeout=5)


def network_log(stream, report=None):
    from direct_radio import mark
    mark = report or mark
    # 同じ要求が連続しても、1 グループで各段階 1 回だけ記録する。
    # Never copy client names, addresses, or arbitrary subprocess output to the boot partition.
    seen = set()
    with stream:
        for line in stream:
            event = re.search(rb"\b(DHCP(?:DISCOVER|OFFER|REQUEST|ACK|NAK|DECLINE|RELEASE|INFORM))\b", line)
            if event:
                if event[1] not in seen:
                    seen.add(event[1])
                    mark(event[1].decode("ascii"))
            elif b"DHCP, IP range" in line:
                mark("DHCP ready")
            elif b"no address range" in line or b"no address available" in line:
                mark("DHCP address unavailable")
            elif b"failed" in line or b"error" in line:
                mark("DHCP error")


def service_log(stream):
    from direct_radio import mark
    allowed = {b"server ready", b"TLS connected", b"control authenticated", b"video authenticated",
               b"first frame sent", b"frame acknowledged", b"control closed", b"token rejected",
               b"waiting for control expired", b"hardware ready", b"hardware initialization failed",
               b"sensor initialization failed", b"motor initialization failed", b"program verified",
               b"program confirmed", b"program rollback", b"program rejected",
               b"sonar sweep", b"sonar centered", b"sonar failed", b"program loading", b"program timeout",
               b"control hello invalid", b"control hello timeout", b"protocol rejected", b"control busy",
               b"runtime checking", b"runtime rejected"}
    with stream:
        for line in stream:
            prefix, _, stage = line.strip().partition(b" ")
            if prefix == b"[Direct]" and stage in allowed:
                mark(stage.decode("ascii"))


@contextmanager
def child(*args, monitor=False, report=None):
    process = subprocess.Popen(args, stderr=subprocess.PIPE if monitor == "network" else None,
                               stdout=subprocess.PIPE if monitor == "service" else None)
    if monitor == "network":
        Thread(target=network_log, args=(process.stderr, report), daemon=True).start()
    elif monitor == "service":
        Thread(target=service_log, args=(process.stdout,), daemon=True).start()
    try:
        yield process
    finally:
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


def need_running(proc, label, *, allow_finish=False):
    code = proc.poll()
    if code is None:
        return True
    if allow_finish and code == 0:
        return False
    raise RuntimeError(f"{label} が終了しました (exit={code})。上のログを確認してください。")


def release_group(iface, group, wpa):
    """車体サーバーと DHCP を停止した後、今回の GO だけを終了する。登録は維持。"""
    if group() != iface:
        return
    wpa("p2p_group_remove", iface)
    deadline = monotonic() + 4
    while group() == iface:
        if monotonic() >= deadline:
            # 無線サービスの再起動に任せ、古いグループでサーバーを再開しない。
            raise RuntimeError("Wi-Fi Direct の接続グループを終了できません。")
        sleep(.1)


def standby_lcd():
    """接続待機中だけの別プロセス。終了時に SPI と測定用 GPIO をまとめて解放する。"""
    from piecar_control import Reading
    from piecar_lcd import Display
    from piecar_monitor import monitor
    from piecar_sensors import OsoyooSensors

    stopped = Event()
    signal.signal(signal.SIGTERM, lambda *_: stopped.set())
    with ExitStack() as scope:
        screen = Display()
        scope.callback(screen.close)
        sample = None
        try:
            sample = OsoyooSensors()
            scope.callback(sample.close)
        except Exception:
            print("[LCD] 待機中の測定を開始できませんでした", flush=True)
        while not stopped.is_set() and not screen.closed:
            if sample:
                sample.update()
            reading = sample.read() if sample else Reading()
            screen.submit(monitor(reading.frame().decode("ascii"), "stop", 0, "idle"))
            stopped.wait(.10)


def supervise(args, managed=None, bridge=None):
    install_dir = getattr(args, "install_dir", HERE)
    if managed:
        from direct_radio import DISCOVERY_SECONDS, LinkStatus
        discovery_seconds = DISCOVERY_SECONDS
        mark = managed.report
    else:
        discovery_seconds = 31

    def check_network(network):
        try:
            need_running(network, "P2P IP/DHCP")
        except RuntimeError:
            if managed:
                mark("IP setup failed")
            raise

    def group():
        if managed:
            managed.poll()
        return group_interface(output("iw", "dev"), args.radio, args.group_interface)

    def wpa(*command):
        if managed:
            return managed.command(*command)
        return output("wpa_cli", "-i", args.radio, *command).strip()

    def has_address(iface):
        ip = output("ip", "-o", "-4", "addr", "show", "dev", iface)
        return re.search(rf"\binet\s+{re.escape(IP)}/24\b", ip)

    deadline = 0
    listening = False
    discovery_stage = None
    failures = 0
    standby = ExitStack()
    waiting = False
    display = not bridge and managed and args.drive and Path("/dev/spidev0.0").exists()
    record = not bridge and managed and args.drive and Path("/boot/firmware").is_dir()
    if record:
        from piecar_history import History, WIFI_EVENTS
    try:
        while not bridge or not bridge.stopping.is_set():
            if bridge and bridge.paused.is_set():
                managed.serving = True
                if listening:
                    wpa("p2p_stop_find")
                    listening, deadline = False, 0
                iface = group()
                if iface:
                    release_group(iface, group, wpa)
                managed.release_wait()
                bridge.stopping.wait(.25)
                continue
            if record and not waiting:
                # 車体サーバーが終了済みのときだけ親が追記する。
                History(WIFI_EVENTS).event("車体", "接続待機", 通信="Wi-Fi")
            if display and not waiting:
                try:
                    standby.enter_context(child(sys.executable, "-B", str(install_dir / "start-direct.py"), "--standby-lcd"))
                except OSError:
                    print("[LCD] 待機画面を開始できませんでした", flush=True)
            waiting = True
            iface = group()
            if not iface:
                if managed:
                    managed.serving = False
                    managed.no_interface()
                    if managed.needs_discovery:
                        discovery_stage = None
                        deadline = 0  # 交渉で探索が終了。交渉中は discover() 自体が送信を保留する。
                if monotonic() >= deadline:
                    try:
                        ready = managed.discover() if managed else wpa("p2p_listen", str(discovery_seconds)) == "OK"
                        if ready is None:  # 招待や登録の交渉が続く間は探索を更新しない。
                            sleep(.2)
                            continue
                    except subprocess.SubprocessError:
                        ready = False
                    if not ready:
                        failures += 1
                        if managed:
                            # 無線サービスの生存は poll() で確認。待機コマンドの拒否で BT まで落とさない。
                            if failures == 1:
                                mark("discovery unavailable")
                                discovery_stage = None
                            now = monotonic()
                            deadline = now + (2 if failures < 6 else discovery_seconds)
                            if managed.retry_find_at is not None and managed.retry_find_at > now:
                                deadline = min(deadline, managed.retry_find_at)
                        elif failures >= 6:
                            raise RuntimeError("Wi-Fi Direct待機を開始できません。Piのwpa_supplicantを確認してください。")
                        else:
                            sleep(2)
                        continue
                    failures = 0
                    if not listening:
                        print("[INFO] Wi-Fi Direct待機中。Windowsから「接続」を押してください。", flush=True)
                    if managed:
                        # 交渉終了と受信待機の切替時は液晶・ログも待機に戻す。同じ状態の更新は省く。
                        stage = "p2p listening" if managed.passive else "p2p scanning"
                        if not listening or stage != discovery_stage:
                            mark(stage)
                            discovery_stage = stage
                    listening = True
                    # 探索の更新間隔は未接続時だけ使う。交渉中は discover() が送信を保留する。
                    deadline = monotonic() + discovery_seconds
                sleep(.2 if managed else .5)
                continue
            listening = False
            deadline = 0
            if managed:
                # STARTED 通知より先に iw で新しい GO が見えた場合も前回の参加状態を捨てる。
                if managed.group != iface:
                    managed.begin_group(iface)
                managed.serving = True
                link = LinkStatus(iface, mark)
                until = monotonic() + 8
                sample_at = 0
                while managed.group != iface and monotonic() < until and not (bridge and bridge.inactive()):
                    # STARTED より前に解消するグループも記録する。IP の開始条件は変えない。
                    if monotonic() >= sample_at:
                        link.poll()
                        managed.note_station(link)
                        sample_at = monotonic() + 1
                    sleep(.1)
                    if group() != iface:
                        break
                if group() != iface or bridge and bridge.inactive():
                    if not (bridge and bridge.inactive()):
                        managed.lost_before_service()
                    continue
                mark("group ready" if managed.group == iface else "GO detected without event")
            options = {"monitor": "network"} if managed else {}
            if managed:
                mark("IP preparing")
                if bridge:
                    options["report"] = mark
            with child("sh", str(install_dir / "direct-ip.sh"), iface, **options) as network:
                until = monotonic() + 8
                while group() == iface and not (bridge and bridge.inactive()):
                    check_network(network)
                    if has_address(iface):
                        break
                    if monotonic() >= until:
                        if managed:
                            mark("IP setup timeout")
                        raise RuntimeError("P2P用のIPアドレスが準備できませんでした。")
                    sleep(.2)
                else:
                    if managed and not (bridge and bridge.inactive()):
                        managed.lost_before_service("IP group lost")
                    continue
                command = [sys.executable, str(HERE / "serve.py"), "--interface", iface,
                           "--cert", str(args.cert), "--key", str(args.key),
                           "--token-file", str(args.token_file)]
                if args.drive:
                    command.append("--drive")
                if args.no_camera:
                    command.append("--no-camera")
                if managed:
                    command.append("--one-session")
                    mark("server starting")
                # 子プロセスの終了を待つ。GPIO を確保したまま制御側を起動しない。
                standby.close()
                waiting = False
                if record:
                    History(WIFI_EVENTS).event("車体", "無線グループ成立", 通信="Wi-Fi")
                service = bridge.service(iface) if bridge else child(*command, **({"monitor": "service"} if managed else {}))
                with service as server:
                    if managed:
                        link.poll()
                        managed.note_station(link)
                    address_check = monotonic() + 1
                    while group() == iface and not (bridge and bridge.inactive()):
                        if not need_running(server, "PieCar Wi-Fi", allow_finish=bool(managed)):
                            break
                        check_network(network)
                        if managed and monotonic() >= address_check:
                            if not has_address(iface):
                                mark("GO address lost")
                                break
                            link.poll()
                            managed.note_station(link)
                            if bridge and not bridge.contacted.is_set() and managed.abandoned():
                                server.abandon()
                            address_check = monotonic() + 2
                        sleep(.5)
                if managed and bridge and not bridge.inactive():
                    managed.finish_group(authenticated=bridge.authenticated.is_set(),
                                         contacted=bridge.contacted.is_set())
            if managed:
                release_group(iface, group, wpa)
                managed.serving = False
                managed.release_wait()
            print("[INFO] P2P切断。車体停止後、次の接続を待ちます。", flush=True)
    finally:
        standby.close()
        if listening:
            try:
                wpa("p2p_stop_find")
            except (OSError, subprocess.SubprocessError):
                pass
