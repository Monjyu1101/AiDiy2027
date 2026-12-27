"""PieCar 専用 SD の起動部。署名検証と版の選択が済むまで車体メインを import しない。"""
import argparse
import inspect
import os
from pathlib import Path
import re
import signal
import ssl
import subprocess
import sys

HERE = Path(__file__).resolve().parent
TRIAL_ALARM = 270


def launch(args):
    args.install_dir = HERE
    if not (args.managed_radio and args.drive and (HERE / "runtime.json").is_file() and HERE.name != "raspi"):
        from core import start_radio
        return start_radio(args)

    from direct_runtime import Runtime
    args.runtime = runtime = Runtime(args.cert, HERE)
    with runtime.installed():
        # 選択済みの試用版は次回には残らない。import やイベントループ自体が止まった
        # 場合も、最後は OS のタイマーとサービスの Restart=on-failure で復旧する。
        if runtime.trial and hasattr(signal, "alarm"):
            signal.alarm(TRIAL_ALARM)
            runtime.cancel_alarm = lambda: signal.alarm(0)
        try:
            from direct_radio import mark
            from update import exchange
            from core import start_radio
            if not inspect.iscoroutinefunction(exchange):
                raise RuntimeError("更新受信部が不正です。")
            if runtime.recovered:
                mark("runtime recovered")
            if runtime.trial:
                mark("runtime testing")
            start_radio(args)
            if runtime.trial and not runtime.restart.is_set():
                raise RuntimeError("試用版が確定前に終了しました。")
        finally:
            runtime.cancel_alarm()
    if runtime.restart.is_set():
        # 無線グループ、GPIO、ログの終了後に読み直す。OS の起動確認は再実行しない。
        mark("runtime restarting")
        os.execv(sys.executable, [sys.executable, "-B", *sys.argv])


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
        launch(args)
    except KeyboardInterrupt:
        return
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        if args.managed_radio:
            from direct_radio import mark
            mark("startup " + type(exc).__name__)
        parser.exit(1, f"[NG] {exc}\n")


if __name__ == "__main__":
    if sys.argv[1:] == ["--standby-lcd"]:
        from core import standby_lcd
        standby_lcd()
    else:
        main()
