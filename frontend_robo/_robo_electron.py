"""Robo 共通の Electron 配布・リモコンの停止処理。"""
import json
import ntpath
from pathlib import Path
import posixpath
import re
import shutil
import subprocess
import sys

from _robo_messages import error, info

ROBO = Path(__file__).resolve().parent


def node_tools():
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        raise ValueError("Node.js 24 と npm を導入してください。")
    subprocess.run([node, "-e", "if (+process.versions.node.split('.')[0]<24) throw Error('Node.js 24+ required')"], check=True)
    return node, npm


def _remote_matcher(work, windows):
    """機種専用の実行ファイルと Node の起動入口だけを照合する。"""
    process_arguments = _process_helper().process_arguments
    path = ntpath if windows else posixpath

    def norm(value):
        return path.normcase(path.normpath(str(value)))

    product = work.name.removeprefix(".")
    launch = norm(work.parent / f"aidiy_{product}/remote/launch.cjs")
    dist = work / "node_modules/electron/dist"
    if windows:
        binaries = {norm(dist / "electron.exe"), norm(work / "venv/Scripts/python.exe"),
                    norm(work / "venv/Scripts/pythonw.exe")}
        # taskkill /T は転送中の子プロセスも終了するため、書き込み中は保護する。
        writer, actions = {
            "piecar": (work.parent.parent / "desktop/sd_card.py", ("write-setup-drive", "worker")),
            "esp32dsp": (work.parent / "usb_transfer.py", ("install",)),
            "tinybit": (work.parent / "aidiy_tinybit/tinybit_plus.py", ("--remote",)),
        }[product]
    else:
        binaries = {norm(dist / "electron"), norm(dist / "Electron.app/Contents/MacOS/Electron"),
                    norm(work / "venv/bin/python"), norm(work / "venv/bin/python3")}

    def matches(process):
        command = process.get("CommandLine") or ""
        try:
            args = process_arguments(command, windows)
        except ValueError:
            args = []
        exe = norm(process.get("ExecutablePath") or (args[0] if args else ""))
        if windows and path.basename(exe) in ("python.exe", "pythonw.exe"):
            if any(action in actions and norm(arg) == norm(writer)
                   for arg, action in zip(args, args[1:])):
                if product == "tinybit":
                    raise ValueError("Tiny:bit の USB 転送画面が開いています。転送完了後に画面を閉じてください。")
                raise ValueError("SD または USB への書き込み中です。完了後に再実行してください。")
        if exe in binaries:
            return True
        # POSIX の ps は空白を含むパスの引用符を省く。
        if not windows and any(command.startswith(binary + " ") for binary in binaries):
            return True
        return (path.basename(exe) in ("node", "node.exe") and len(args) > 1
                and norm(args[1]) == launch)

    return matches


def _process_helper():
    scripts = ROBO.parent / "scripts"
    if not (scripts / "_cleanup_processes.py").is_file():
        raise ValueError("Robo の停止処理に必要な scripts/_cleanup_processes.py がありません。")
    if str(scripts) not in sys.path:
        sys.path.insert(0, str(scripts))
    import _cleanup_processes
    return _cleanup_processes


def check_closed(work, label):
    """setup・build は起動中のリモコンを強制終了しない。"""
    if (work / "running").exists():
        try:
            processes = _process_helper().list_processes()
        except (OSError, subprocess.SubprocessError) as exc:
            raise ValueError(f"{label} リモコンの起動状態を確認できません。") from exc
        matches = _remote_matcher(work, sys.platform == "win32")
        if any(matches(p) for p in processes):
            raise ValueError(f"{label} リモコンを閉じてください。")


def stop_for_cleanup(work, label):
    """所有確認済みの専用環境だけを停止。異常終了で残る running の PID は使わない。"""
    helper = _process_helper()
    if not helper.stop_matching(_remote_matcher(work, sys.platform == "win32"), info, error,
                                f"{label} リモコン", retry_remaining=True):
        raise ValueError(f"{label} の終了を確認できないため、専用環境を保持します。")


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

    inputs = (root, ROBO / "desktop", *sorted(ROBO.glob("_*.py")), ROBO / "tinybit/package.json")
    if root.name == "piecar":
        inputs += (ROBO / "protocol",)
    cache = SetupReuse(work, sources=inputs, required_packages=False,
                       outputs=(work / "package.json", *electron_files(work), *outputs))
    return cache, MESSAGE
