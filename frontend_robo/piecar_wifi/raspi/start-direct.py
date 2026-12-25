"""Start Pi-side Wi-Fi Direct DHCP and the application when the P2P group is ready."""
import argparse
from contextlib import contextmanager
import os
from pathlib import Path
import re
import signal
import ssl
import subprocess
import sys
from threading import Thread
from time import monotonic, sleep

HERE = Path(__file__).resolve().parent
IP = "172.31.250.1"
BOOT_MARKER = Path("/run/aidiy-piecar-wifi-motion")
BOOT_PULSE = .080


def boot_motion(motor_factory, marker=BOOT_MARKER):
    """専用 SD の実車だけ。/run は OS の再起動で消え、サービス再起動では残る。"""
    if marker.exists():
        if marker.read_bytes() != b"stopped\n":
            raise RuntimeError("ブート確認が中断されました。電源を切って車体を確認してください。")
        return False
    motor = motor_factory()
    try:
        motor.stop()
        # 通信やセンサーを待たずに停止できるよう、出力中は短い待ち時間だけを置く。
        marker.touch(mode=0o600, exist_ok=False)
        for left, right in ((-1, 1), (1, -1)):
            if left == 1:
                sleep(.15)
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
    if args.drive:
        from piecar_motor import OsoyooV4
        if boot_motion(OsoyooV4):
            mark("boot motion stopped")
    with managed_radio(args.radio, args.cert.parent) as radio:
        supervise(args, radio)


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
               b"hardware ready", b"hardware initialization failed", b"program verified",
               b"program confirmed", b"program rollback", b"program rejected"}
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


def need_running(proc, label):
    if proc.poll() is not None:
        raise RuntimeError(f"{label} が終了しました (exit={proc.returncode})。上のログを確認してください。")


def supervise(args, managed=None):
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
    try:
        while True:
            iface = group()
            if not iface:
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
                while managed.group != iface and monotonic() < until:
                    sleep(.1)
                    if group() != iface:
                        break
                if group() != iface:
                    continue
                mark("group ready" if managed.group == iface else "GO detected without event")
            options = {"monitor": "network"} if managed else {}
            with child("sh", str(HERE / "direct-ip.sh"), iface, **options) as network:
                until = monotonic() + 8
                while group() == iface:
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
                    mark("server starting")
                with child(*command, **({"monitor": "service"} if managed else {})) as server:
                    if managed:
                        from direct_radio import LinkStatus
                        link = LinkStatus(iface)
                        link.poll()
                    address_check = monotonic() + 1
                    while group() == iface:
                        need_running(network, "P2P IP/DHCP")
                        need_running(server, "PieCar Wi-Fi")
                        if managed and monotonic() >= address_check:
                            if not has_address(iface):
                                mark("GO address lost")
                                break
                            link.poll()
                            address_check = monotonic() + 2
                        sleep(.5)
            print("[INFO] P2P切断。車体停止後、次の接続を待ちます。", flush=True)
    finally:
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
    settings = Path.home() / ".aidiy" / "piecar_wifi"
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
        start_radio(args)
    except KeyboardInterrupt:
        return
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        if args.managed_radio:
            from direct_radio import mark
            mark("startup " + type(exc).__name__)
        parser.exit(1, f"[NG] {exc}\n")


if __name__ == "__main__":
    main()
