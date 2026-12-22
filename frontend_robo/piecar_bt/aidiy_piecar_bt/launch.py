"""PC側の PieCar 起動入口。配布イメージ・車体には書き込まない。"""
import argparse
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="Electron 起動ファイルの確認のみ")
    group.add_argument("--diagnostics", action="store_true", help="環境診断のみ")
    group.add_argument("--wait", "--foreground", action="store_true", help="Electron の終了まで待機")
    args = parser.parse_args()
    node = shutil.which("node")
    if not node:
        parser.error("Node.js 24 と npm を導入し、python _setup.py --target piecar を実行してください。")
    command = [node, ROOT / "remote/launch.cjs"]
    if args.check:
        command.append("--check")
    elif args.diagnostics:
        command.append("--diagnostics")
    elif args.wait:
        command.append("--wait")
    return subprocess.run(command, check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
