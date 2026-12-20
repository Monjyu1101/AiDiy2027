"""PC 側をテストし、micro:bit V2 用の複合版をビルドする。USB へは送らない。"""
import argparse
import hashlib
import os
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
from _setup import 専用か確認, 実行, モジュール, 環境, 製品


def build(反映=False):
    専用か確認()
    リモコン = 製品 / "aidiy_tinybit/remote"
    原本 = 製品 / "aidiy_tinybit/firmware"
    cli = モジュール / "pxt/cli.js"
    if not cli.is_file():
        raise ValueError("先に python _setup.py を実行してください。")
    実行("node", "--test", "test.cjs", cwd=リモコン)
    作業 = 環境 / "project"
    作業.mkdir(exist_ok=True)
    if 作業.resolve() != 作業:
        raise ValueError("ビルド先のリンクを確認してください。")
    for name in ("main.ts", "voice.ts", "pxt.json"):
        shutil.copyfile(原本 / name, 作業 / name)
    出力 = 作業 / "built/binary.hex"
    出力.unlink(missing_ok=True)
    実行("node", cli, "install", cwd=作業)
    実行("node", cli, "build", cwd=作業, env={**os.environ, "PXT_COMPILE_SWITCHES": "csv-mbcodal"})
    # 配布用の複合版は OS にかかわらず既存の CRLF 形式で照合・保存する。
    内容 = 出力.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
    if not 内容.startswith(b":") or b":00000001FF" not in 内容 or len(内容) < 100000:
        raise ValueError("有効な .hex を確認できません。")
    照合値 = hashlib.sha256(内容).hexdigest()
    print(f"ビルド完了　{出力}\nSHA-256　{照合値}")
    if 反映:
        転送用 = 原本 / "tinybit-plus-ble.hex"
        作成中 = 転送用.with_suffix(".hex.tmp")
        作成中.write_bytes(内容)
        作成中.replace(転送用)
        転送用.with_suffix(".sha256").write_text(照合値 + "\n", encoding="utf-8")
        print("転送用の複合版を更新しました。実機への書き込みは行っていません。")
    else:
        print("転送用に採用する場合だけ python _build.py --apply を実行してください。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="ビルド成功後に転送用の複合版と照合値を更新する")
    try:
        build(parser.parse_args().apply)
    except (OSError, ValueError, subprocess.CalledProcessError) as 例外:
        sys.exit(f"ビルドを中止しました。{例外}")
