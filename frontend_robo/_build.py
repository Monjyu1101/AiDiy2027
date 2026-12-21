"""Tiny:bit のHEXと PieCar のFAT32イメージをビルドする。実機には書き込まない。"""
import argparse
import hashlib
import os
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
from _robo_messages import error, header, info, ok
from _robo_targets import 対象引数, 対象確認, 選択処理, build_piecar
from _setup import 専用か確認, 実行, モジュール, 環境, 製品


def build(反映=False):
    専用か確認()
    リモコン = 製品 / "aidiy_tinybit/remote"
    原本 = 製品 / "aidiy_tinybit/firmware"
    cli = モジュール / "pxt/cli.js"
    if not cli.is_file():
        raise ValueError("先に python _setup.py --target tinybit を実行してください。")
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
    ok(f"HEX を生成しました: {出力}")
    info(f"SHA-256: {照合値}")
    if 反映:
        転送用 = 原本 / "tinybit-plus-ble.hex"
        作成中 = 転送用.with_suffix(".hex.tmp")
        作成中.write_bytes(内容)
        作成中.replace(転送用)
        転送用.with_suffix(".sha256").write_text(照合値 + "\n", encoding="utf-8")
        ok("転送用の複合版を更新しました。実機への書き込みは行っていません。")
    else:
        info("転送用に採用する場合だけ python _build.py --apply を実行してください。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    parser.add_argument("--apply", action="store_true", help="Tiny:bit の転送用HEXと照合値を更新")
    parser.add_argument("--replace-piecar", action="store_true", help="PieCar の既存FAT32イメージを検証のうえ更新")
    args = parser.parse_args()
    target = args.target or ("all" if args.auto or (args.apply and args.replace_piecar) else
                             "tinybit" if args.apply else "piecar" if args.replace_piecar else None)
    if args.apply and target == "piecar":
        parser.error("--apply は Tiny:bit 用です。")
    if args.replace_piecar and target == "tinybit":
        parser.error("--replace-piecar は PieCar 用です。")
    header("Robo (Tiny:bit / PieCar) ビルド")
    if target is None:
        target = 対象確認("ビルド")
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    try:
        選択処理(target, lambda: build(args.apply), lambda: build_piecar(args.replace_piecar))
    except ValueError as 例外:
        error(f"ビルドに失敗しました: {例外}")
        sys.exit(1)
    ok("Robo ビルドが完了しました。")
