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
from time import monotonic, sleep

HERE = Path(__file__).resolve().parent
IP = "172.31.250.1"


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


@contextmanager
def child(*args):
    process = subprocess.Popen(args)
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


def supervise(args):
    def group():
        return group_interface(output("iw", "dev"), args.radio, args.group_interface)

    def wpa(*command):
        return output("wpa_cli", "-i", args.radio, *command).strip()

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
                    listening = True
                    # Give invitations time to complete before renewing the listen window.
                    deadline = monotonic() + 45
                sleep(.5)
                continue
            listening = False
            deadline = 0
            with child("sh", str(HERE / "direct-ip.sh"), iface) as network:
                until = monotonic() + 8
                while group() == iface:
                    need_running(network, "P2P IP/DHCP")
                    ip = output("ip", "-o", "-4", "addr", "show", "dev", iface)
                    if re.search(rf"\binet\s+{re.escape(IP)}/24\b", ip):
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
                with child(*command) as server:
                    while group() == iface:
                        need_running(network, "P2P IP/DHCP")
                        need_running(server, "PieCar Direct")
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
    settings = Path.home() / ".aidiy" / "piecar_direct"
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
        supervise(args)
    except KeyboardInterrupt:
        return
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"[NG] {exc}\n")


if __name__ == "__main__":
    main()
