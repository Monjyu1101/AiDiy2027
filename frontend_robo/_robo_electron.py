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


def _shared_setup():
    scripts = ROBO.parent / "scripts"
    if not (scripts / "_setup_electron.py").is_file():
        raise ValueError("Electron 共通セットアップが見つかりません。AiDiy の配布元を確認してください。")
    if str(scripts) not in sys.path:
        sys.path.insert(0, str(scripts))
    import _setup_electron
    return _setup_electron


def _electron_range():
    version = json.loads((ROBO / "tinybit/package.json").read_text(encoding="utf-8"))["devDependencies"]["electron"]
    if not re.fullmatch(r"\^\d+\.\d+\.\d+", version):
        raise ValueError("Robo 共通の Electron は他の画面と同じ ^ のバージョン範囲を指定してください。")
    return version


def _baseline_version():
    # 配布時の既知の版。npm 更新で古いメタデータが返っても古い ZIP を取りに行かない。
    lock = json.loads((ROBO / "tinybit/package-lock.json").read_text(encoding="utf-8"))
    return lock["packages"]["node_modules/electron"]["version"]


def prepare(work, label, npm):
    """毎回 npm 更新後、同じ範囲の共有キャッシュも確認して本体を一度だけ配置する。"""
    shared = _shared_setup()
    baseline = _baseline_version()
    floor = tuple(map(int, baseline.split(".")))
    def version_key(version):
        if not version or not re.fullmatch(r"\d+\.\d+\.\d+", version):
            return None
        parts = tuple(map(int, version.split(".")))
        return parts if parts[0] == floor[0] else None

    def installed_version():
        try:
            return shared.get_electron_version(work)
        except (OSError, KeyError, ValueError):
            return None

    previous = installed_version()
    minimum = baseline
    # 同じ系列の既存正常 runtime を旧版へ戻さない。
    if version_key(previous) and version_key(previous) > floor and shared.electron_binary_ready(work):
        minimum = previous

    package = work / "node_modules/electron"
    # Tiny:bit の作業 lock は npm に管理させ、配布元は変更しない。PieCar の専用環境には lock を作らない。
    flags = [] if (work / "package-lock.json").is_file() else ["--no-package-lock"]
    options = ["--no-save", *flags, "--include=dev", "--ignore-scripts",
               "--prefer-online", "--no-audit", "--no-fund"]
    if not (package / "install.js").is_file():
        subprocess.run([npm, "install", *options], cwd=work, check=True)
    print(f"[INFO] {label}: Electron npm パッケージを宣言範囲内の最新版へ更新します。")
    subprocess.run([npm, "update", "electron", *options], cwd=work, check=True)
    current = installed_version()
    key = version_key(current)
    if key is None:
        raise ValueError(f"{label}: Electron npm パッケージの版が宣言範囲と一致しません。")
    if key > version_key(minimum):
        minimum = current
    version = shared.latest_cached_compatible_version(minimum)
    if current != version or not (package / "install.js").is_file():
        print(f"[INFO] {label}: Electron npm パッケージを v{version} に揃えます。")
        subprocess.run([npm, "install", *options, f"electron@{version}"], cwd=work, check=True)
    if installed_version() != version:
        raise ValueError(f"{label}: Electron npm パッケージの版が一致しません。")
    if not shared.prepare_electron_binary(work, label):
        raise ValueError(f"{label} の Electron の準備に失敗しました。")


def install_runtime(work, label, package_name):
    """独立リモコンに Tiny:bit と同じ Electron バージョン範囲を適用する。"""
    _, npm = node_tools()
    # 専用の生成環境。npm update electron が解決する依存を明示する。
    manifest = {"name": package_name, "private": True,
                "devDependencies": {"electron": _electron_range()}}
    package = work / "package.json"
    if package.is_symlink():
        raise ValueError(f"{label} の専用 package.json がリンクです。")
    content = json.dumps(manifest, indent=2) + "\n"
    if not package.is_file() or package.read_text(encoding="utf-8") != content:
        package.write_text(content, encoding="utf-8")
    prepare(work, label, npm)


def install_piecar(work):
    return install_runtime(work, "PieCar", "aidiy-piecar-runtime")


def setup_reuse(root, work, *, outputs=()):
    """Validate the build for this Robo product, not another product's workspace."""
    _shared_setup()
    from _setup_node_reuse import MESSAGE, SetupReuse, electron_files

    inputs = (root, ROBO / "desktop", *sorted(ROBO.glob("_*.py")),
              ROBO / "tinybit/package.json", ROBO / "tinybit/package-lock.json")
    if root.name == "piecar_direct":
        inputs += (ROBO / "protocol",)
    cache = SetupReuse(work, sources=inputs, required_packages=False,
                       outputs=(work / "package.json", *electron_files(work), *outputs))
    return cache, MESSAGE
