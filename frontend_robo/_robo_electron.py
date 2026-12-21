"""Robo 共通の Electron 配布経路。製品ごとの追加依存とは分離する。"""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROBO = Path(__file__).resolve().parent


def node_tools():
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        raise ValueError("Node.js 24 と npm を導入してください。")
    subprocess.run([node, "-e", "if (+process.versions.node.split('.')[0]<24) throw Error('Node.js 24+ required')"], check=True)
    return node, npm


def check_closed(work, label):
    if (work / "running").exists():
        raise ValueError(f"{label} リモコンを閉じてください。異常終了時は起動して閉じ直してください。")


def prepare(work, label, node):
    package = work / "node_modules/electron"
    scripts = ROBO.parent / "scripts"
    if not (scripts / "_setup_electron.py").is_file():
        subprocess.run([node, package / "install.js"], cwd=work, check=True)
        return
    sys.path.insert(0, str(scripts))
    try:
        from _setup_electron import prepare_electron_binary
        if not prepare_electron_binary(work, label):
            raise ValueError(f"{label} の Electron の準備に失敗しました。")
    finally:
        sys.path.pop(0)


def install_piecar(work):
    """Tiny:bit と同じ固定版。PieCar に MakeCode・音声用依存は入れない。"""
    node, npm = node_tools()
    version = json.loads((ROBO / "tinybit_plus/package.json").read_text(encoding="utf-8"))["devDependencies"]["electron"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Robo 共通の Electron 版は固定バージョンを指定してください。")
    package = work / "node_modules/electron"
    try:
        current = json.loads((package / "package.json").read_text(encoding="utf-8")).get("version")
    except (FileNotFoundError, json.JSONDecodeError):
        current = None
    if current != version or not (package / "install.js").is_file():
        subprocess.run([npm, "install", "--no-save", "--no-package-lock", "--ignore-scripts",
                        "--prefer-offline", "--no-audit", "--no-fund", f"electron@{version}"],
                       cwd=work, check=True)
    prepare(work, "PieCar", node)
