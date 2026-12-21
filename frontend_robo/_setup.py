"""Tiny:bit Plus と PieCar の専用環境を準備する。"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import venv

sys.dont_write_bytecode = True
from _robo_messages import error, header, info, ok
from _robo_targets import 対象引数, 対象確認, 選択処理, setup_piecar
製品 = Path(__file__).resolve().parent / "tinybit_plus"
環境 = 製品 / ".tinybit"
所有印 = 環境 / ".owner"
識別子 = "aidiy_tinybit_v1"
専用Python = 環境 / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
モジュール = 環境 / "node_modules"


def 専用か確認():
    if (製品.resolve() != 製品 or 環境.resolve() != 環境 or 所有印.is_symlink()
            or not 所有印.is_file() or 所有印.read_text(encoding="utf-8") != 識別子):
        raise ValueError("Tiny:bit 専用の作業フォルダを確認できません。処理を中止します。")


def 停止を確認():
    if (環境 / "running").exists():
        raise ValueError("リモコンを閉じてください。異常終了した場合は一度起動して閉じ直してください。")


def 実行(*引数, cwd=環境, **kwargs):
    subprocess.run(引数, cwd=cwd, check=True, **kwargs)


def Electron準備():
    # Diag・Avatar と同じバージョン別 ZIP を使い、展開先だけ Tiny:bit 専用にする。
    共通 = 製品.parent.parent / "scripts"
    if not (共通 / "_setup_electron.py").is_file():
        # frontend_robo だけを別の PC にコピーした場合も単独で導入できる。
        実行("node", モジュール / "electron/install.js")
        return
    sys.path.insert(0, str(共通))
    try:
        from _setup_electron import prepare_electron_binary
        if not prepare_electron_binary(環境, "Tiny:bit"):
            raise ValueError("Electron の準備に失敗しました。")
    finally:
        sys.path.pop(0)


def setup():
    if not shutil.which("node") or not shutil.which("npm"):
        raise ValueError("Node.js 24 と npm を導入してください。")
    実行("node", "-e", "if (+process.versions.node.split('.')[0]<24) throw Error('Node.js 24+ required')", cwd=製品)
    if not 環境.exists():
        if 製品.resolve() != 製品:
            raise ValueError("製品フォルダのリンク先を確認してください。")
        環境.mkdir()
        所有印.write_text(識別子, encoding="utf-8")
    専用か確認()
    停止を確認()
    info("1/3 音声・USB 転送用の Python を準備しています。")
    if not 専用Python.is_file():
        venv.create(環境 / "venv", with_pip=True)
    実行(専用Python, "-B", "-X", "utf8", "-m", "pip", "install", "--disable-pip-version-check",
       "-q", "-r", 製品 / "requirements.txt")
    実行(専用Python, "-B", "-c", "import tkinter, edge_tts, imageio_ffmpeg; imageio_ffmpeg.get_ffmpeg_exe()")
    info("2/3 Electron と MakeCode を準備しています。")
    入力 = ("package.json", "package-lock.json")
    同一 = all((環境 / f).is_file() and (環境 / f).read_bytes() == (製品 / f).read_bytes() for f in 入力)
    if not 同一 or not all((モジュール / f).is_file() for f in (
            ".package-lock.json", "electron/install.js", "pxt/cli.js", "pxt-microbit/package.json")):
        for f in 入力:
            shutil.copyfile(製品 / f, 環境 / f)
        実行(shutil.which("npm"), "ci", "--include=dev", "--ignore-scripts", "--prefer-offline", "--no-audit", "--no-fund")
    (モジュール / "pxtcli.json").write_text(json.dumps({"targetdir": "pxt-microbit"}), encoding="utf-8")
    Electron準備()
    info("3/3 起動ファイルを確認しています。")
    実行("node", 製品 / "aidiy_tinybit/remote/launch.cjs", "--check")
    ok("frontend_robo の aidiy_tinybit.cmd または ./aidiy_tinybit から起動できます。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    args = parser.parse_args()
    header("Robo (Tiny:bit / PieCar) セットアップ")
    target = args.target or ("all" if args.auto else 対象確認("セットアップ"))
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    try:
        選択処理(target, setup, setup_piecar)
    except ValueError as 例外:
        error(f"セットアップに失敗しました: {例外}")
        sys.exit(1)
    ok("Robo セットアップが完了しました。")
