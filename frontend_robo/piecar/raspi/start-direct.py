"""Start Pi-side Wi-Fi Direct DHCP and the application when the P2P group is ready."""
import argparse
import logging
from contextlib import contextmanager, ExitStack
import os
from pathlib import Path
import re
import signal
import ssl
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
                history.event("車体", "サービス再開" if BOOT_MARKER.exists() else "起動", 通信="Wi-Fi")
            try:
                moved = check_motors()
            except Exception:
                if history:
                    history.event("走行部", "ブート確認失敗", level=logging.ERROR)
                raise
            if moved:
                mark("boot motion stopped")
                if history:
                    history.event("車体", "ブート確認済み", 通信="Wi-Fi")
        with managed_radio(args.radio, args.cert.parent) as radio:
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


def network_log(stream):
    from direct_radio import mark
    # Never copy client names, addresses, or arbitrary subprocess output to the boot partition.
    with stream:
        for line in stream:
            event = re.search(rb"\b(DHCP(?:DISCOVER|OFFER|REQUEST|ACK|NAK|DECLINE|RELEASE|INFORM))\b", line)
            if event:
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
               b"sonar sweep", b"sonar centered", b"sonar failed"}
    with stream:
        for line in stream:
            prefix, _, stage = line.strip().partition(b" ")
            if prefix == b"[Direct]" and stage in allowed:
                mark(stage.decode("ascii"))


@contextmanager
def child(*args, monitor=False):
    process = subprocess.Popen(args, stderr=subprocess.PIPE if monitor == "network" else None,
                               stdout=subprocess.PIPE if monitor == "service" else None)
    if monitor == "network":
        Thread(target=network_log, args=(process.stderr,), daemon=True).start()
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
    if managed:
        from direct_radio import mark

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
                    managed.group = None
                bridge.stopping.wait(.25)
                continue
            if record and not waiting:
                # 車体サーバーが終了済みのときだけ親が追記する。
                History(WIFI_EVENTS).event("車体", "接続待機", 通信="Wi-Fi")
            if display and not waiting:
                try:
                    standby.enter_context(child(sys.executable, "-B", str(HERE / "start-direct.py"), "--standby-lcd"))
                except OSError:
                    print("[LCD] 待機画面を開始できませんでした", flush=True)
            waiting = True
            iface = group()
            if not iface:
                if managed:
                    managed.serving = False
                if monotonic() >= deadline:
                    try:
                        ready = wpa("p2p_listen", "45") == "OK"
                    except subprocess.SubprocessError:
                        ready = False
                    if not ready:
                        failures += 1
                        if failures >= 6:
                            raise RuntimeError("Wi-Fi Direct待機を開始できません。Piのwpa_supplicantを確認してください。")
                        sleep(2)
                        continue
                    failures = 0
                    if not listening:
                        print("[INFO] Wi-Fi Direct待機中。Windowsから「接続」を押してください。", flush=True)
                        if managed:
                            mark("p2p listening")
                    listening = True
                    # Give invitations time to complete before renewing the listen window.
                    deadline = monotonic() + 45
                sleep(.2 if managed else .5)
                continue
            listening = False
            deadline = 0
            if managed:
                # iw reports the new GO interface during WPS, before the group is ready.
                until = monotonic() + 8
                while managed.group != iface and monotonic() < until and not (bridge and bridge.inactive()):
                    sleep(.1)
                    if group() != iface:
                        break
                if group() != iface or bridge and bridge.inactive():
                    continue
                managed.serving = True
                mark("group ready" if managed.group == iface else "GO detected without event")
            options = {"monitor": "network"} if managed else {}
            with child("sh", str(HERE / "direct-ip.sh"), iface, **options) as network:
                until = monotonic() + 8
                while group() == iface and not (bridge and bridge.inactive()):
                    need_running(network, "P2P IP/DHCP")
                    if has_address(iface):
                        break
                    if monotonic() >= until:
                        raise RuntimeError("P2P用のIPアドレスが準備できませんでした。")
                    sleep(.2)
                else:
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
                        from direct_radio import LinkStatus
                        link = LinkStatus(iface)
                        link.poll()
                    address_check = monotonic() + 1
                    while group() == iface and not (bridge and bridge.inactive()):
                        if not need_running(server, "PieCar Wi-Fi", allow_finish=bool(managed)):
                            break
                        need_running(network, "P2P IP/DHCP")
                        if managed and monotonic() >= address_check:
                            if not has_address(iface):
                                mark("GO address lost")
                                break
                            link.poll()
                            address_check = monotonic() + 2
                        sleep(.5)
            if managed:
                release_group(iface, group, wpa)
                managed.serving = False
                managed.group = None
            print("[INFO] P2P切断。車体停止後、次の接続を待ちます。", flush=True)
    finally:
        standby.close()
        if listening:
            try:
                wpa("p2p_stop_find")
            except (OSError, subprocess.SubprocessError):
                pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--radio", default="wlan0")
    parser.add_argument("--group-interface", help="Known P2P-GO interface; otherwise use p2p-<radio>-*")
    parser.add_argument("--managed-radio", action="store_true", help="PC登録済みの専用SDで無線を管理")
    settings = Path.home() / ".aidiy" / "piecar"
    parser.add_argument("--cert", type=Path, default=settings / "cert.pem")
    parser.add_argument("--key", type=Path, default=settings / "key.pem")
    parser.add_argument("--token-file", type=Path, default=settings / "token.txt")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--drive", action="store_true")
    modes.add_argument("--no-camera", action="store_true")
    args = parser.parse_args()

    def terminate(_number, _frame):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, terminate)
    try:
        for name in (args.radio, args.group_interface):
            if name is not None and not re.fullmatch(r"[A-Za-z0-9_-]{1,15}", name):
                raise ValueError("インターフェース名を確認してください。")
        if os.geteuid() != 0:
            raise ValueError("IPとDHCPを準備するため、sudoで起動してください。")
        # Fail before waiting on the radio; never output credential contents.
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(args.cert, args.key)
        if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", args.token_file.read_text(encoding="utf-8").strip()):
            raise ValueError("Piの専用トークンファイルを確認してください。")
        if args.managed_radio and args.drive and (HERE / "runtime.json").is_file() and HERE.name != "raspi":
            from direct_runtime import Runtime
            from direct_radio import mark
            args.runtime = Runtime(args.cert, HERE)
            with args.runtime.installed():
                if args.runtime.recovered:
                    mark("runtime recovered")
                if args.runtime.trial:
                    mark("runtime testing")
                start_radio(args)
            if args.runtime.restart.is_set():
                # 無線グループ、GPIO、ログの終了後に読み直す。OS の起動確認は再実行しない。
                mark("runtime restarting")
                os.execv(sys.executable, [sys.executable, "-B", *sys.argv])
        else:
            start_radio(args)
    except KeyboardInterrupt:
        return
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        if args.managed_radio:
            from direct_radio import mark
            mark("startup " + type(exc).__name__)
        parser.exit(1, f"[NG] {exc}\n")


if __name__ == "__main__":
    if sys.argv[1:] == ["--standby-lcd"]:
        standby_lcd()
    else:
        main()
