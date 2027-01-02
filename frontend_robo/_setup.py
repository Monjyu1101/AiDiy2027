"""Robo の専用環境を準備する。引数なしでは、続けてビルドする機種も最初に選べる。"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
from _robo_electron import check_closed, node_tools, prepare, setup_reuse
import _robo_launcher as launcher
from _robo_messages import ROBO_TITLE, USB_PROGRAM_INFO, error, header, info, ok, warn
from esp32dsp.tools import setup as setup_esp32dsp
from _robo_targets import 対象引数, 対象確認, ビルド確認, 選択処理, prepare_python, setup_piecar
製品 = Path(__file__).resolve().parent / "tinybit"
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
    check_closed(環境, "Tiny:bit")


def 実行(*引数, cwd=環境, **kwargs):
    subprocess.run(引数, cwd=cwd, check=True, **kwargs)


def prepare_makecode_dependencies(product, work, npm, run):
    """package.json の世代で初期導入を判定する。lock は初回導入時だけコピーする。"""
    inputs = ("package.json", "package-lock.json")
    manifest = (product / inputs[0]).read_bytes()
    stamp = work / ".dependency-source.json"
    fingerprint = hashlib.sha256(manifest).hexdigest()
    modules = work / "node_modules"
    try:
        same = (json.loads(stamp.read_text(encoding="utf-8")) == fingerprint
                and (work / inputs[0]).read_bytes() == manifest)
    except (OSError, KeyError, ValueError, TypeError):
        same = False
    if not same or not all((modules / name).is_file() for name in (
            ".package-lock.json", "electron/install.js", "pxt/cli.js", "pxt-microbit/package.json")):
        # npm ci が成功した後にだけ配布元の世代を記録する。
        stamp.unlink(missing_ok=True)
        for name in inputs:
            shutil.copyfile(product / name, work / name)
        run(npm, "ci", "--include=dev", "--ignore-scripts", "--prefer-offline", "--no-audit", "--no-fund")
        stamp.write_text(json.dumps(fingerprint), encoding="utf-8")

def prepare_makecode_config(work):
    """npm が除去することのある CLI 設定だけを、再インストールせずに補う。"""
    path = work / "node_modules/pxtcli.json"
    if path.resolve() != path.absolute() or path.is_symlink():
        raise ValueError("MakeCode の設定先にリンクがあります。")
    try:
        settings = json.loads(path.read_text(encoding="utf-8-sig"))
    except (FileNotFoundError, ValueError):
        settings = {}
    if not isinstance(settings, dict):
        settings = {}
    if settings.get("targetdir") != "pxt-microbit":
        settings["targetdir"] = "pxt-microbit"
        path.write_text(json.dumps(settings), encoding="utf-8")


def prepare_tinybit_runtime(product, work, npm, run):
    prepare_makecode_dependencies(product, work, npm, run)
    prepare(work, "Tiny:bit", npm)
    prepare_makecode_config(work)


def setup():
    _, npm = node_tools()
    if not 環境.exists():
        if 製品.resolve() != 製品:
            raise ValueError("製品フォルダのリンク先を確認してください。")
        環境.mkdir()
        所有印.write_text(識別子, encoding="utf-8")
    専用か確認()
    cache, _ = setup_reuse(製品, 環境, outputs=(
        モジュール / "pxt/cli.js", モジュール / "pxt-microbit/package.json",
        モジュール / ".package-lock.json",
    ))
    reused = cache.ready()
    if reused:
        warn("ソース変更なし。既存のモジュールを再利用し、Python・MakeCode 設定・起動コマンドを確認します。")
    else:
        停止を確認()
        cache.begin()
        info("1/3 音声・USB 転送用の Python を準備しています。")
    prepare_python(環境, 専用Python, 製品 / "requirements.txt",
                   "import tkinter, edge_tts, imageio_ffmpeg; imageio_ffmpeg.get_ffmpeg_exe()",
                   label="Tiny:bit", reused=reused)
    if reused:
        prepare_makecode_config(環境)
    else:
        info("2/3 Electron と MakeCode を準備しています。")
        prepare_tinybit_runtime(製品, 環境, npm, 実行)
        info("3/3 aidiy_tinybit の起動確認とランチャー登録を実行します。")
    launcher.install(製品, "aidiy_tinybit")
    if not reused:
        cache.save()
    info(USB_PROGRAM_INFO)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    args = parser.parse_args()
    header(f"{ROBO_TITLE} セットアップ")
    target = args.target or ("all" if args.auto else 対象確認("セットアップ", default="a"))
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    build_target = None if args.target or args.auto else ビルド確認(target)
    try:
        選択処理(target, setup, setup_piecar, setup_esp32dsp, operation="セットアップ")
    except ValueError as 例外:
        error(f"セットアップに失敗しました: {例外}")
        if build_target:
            warn("セットアップに失敗したため、ビルドを見送ります。")
        sys.exit(1)
    ok("Robo セットアップが完了しました。")
    if build_target:
        from _build import ビルド実行
        header(f"{ROBO_TITLE} ビルド")
        if not ビルド実行(build_target):
            sys.exit(1)
