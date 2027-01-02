#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AiDiy Gemini CLI の単独・全体セットアップ。"""
import importlib.util
import os
import shlex
import shutil
import subprocess
import sys
import time
from pathlib import Path

if sys.platform == "win32":
    import msvcrt

# ============================================================
# 設定
# ============================================================
THIS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = THIS_DIR.parent
GEMINI_DIR = THIS_DIR
PROGRAM_NAME = "aidiy_gemini"
ENTRY_PATH = GEMINI_DIR / "aidiy" / "aidiy_gemini.mjs"

sys.path.insert(0, str(PROJECT_ROOT / "scripts"))
from _runtime_requirements import check_project_node_runtime  # noqa: E402
from _setup_node_reuse import SetupReuse, print_reused

_path_spec = importlib.util.spec_from_file_location("aidiy_gemini_setup_path", PROJECT_ROOT / "scripts" / "_setup_path.py")
_path_helper = importlib.util.module_from_spec(_path_spec)
_path_spec.loader.exec_module(_path_helper)

PIN = "00d49bae856eb7a2d3b722ec0830fce3f00dac5c"


class Colors:
    HEADER = '\033[97m'
    OKBLUE = '\033[94m'
    OKCYAN = '\033[96m'
    OKGREEN = '\033[92m'
    WARNING = '\033[93m'
    FAIL = '\033[91m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'
    UNDERLINE = '\033[4m'


def print_header(message):
    print(f"\n{Colors.HEADER}{'=' * 60}{Colors.ENDC}")
    print(f"{Colors.HEADER}{message}{Colors.ENDC}")
    print(f"{Colors.HEADER}{'=' * 60}{Colors.ENDC}\n")


def print_success(message):
    print(f"{Colors.OKBLUE}[OK] {message}{Colors.ENDC}")


def print_error(message):
    print(f"{Colors.FAIL}[NG] {message}{Colors.ENDC}")


def print_warning(message):
    print(f"{Colors.WARNING}[WARN] {message}{Colors.ENDC}")


def print_info(message):
    print(f"{Colors.OKGREEN}[INFO] {message}{Colors.ENDC}")


def _clear_keyboard_buffer() -> None:
    if sys.platform != "win32":
        return
    while msvcrt.kbhit():
        key = msvcrt.getch()
        if key in (b"\x00", b"\xe0") and msvcrt.kbhit():
            msvcrt.getch()


def _read_single_key(valid: tuple[bytes, ...], default_key: bytes) -> bytes:
    if sys.platform == "win32":
        _clear_keyboard_buffer()
        while True:
            if msvcrt.kbhit():
                key = msvcrt.getch()
                if key in (b"\x00", b"\xe0"):
                    if msvcrt.kbhit():
                        msvcrt.getch()
                    continue
                if key in (b"\r", b"\n"):
                    print(default_key.decode("ascii"))
                    return default_key
                if key in valid:
                    print(key.decode("ascii", errors="replace"))
                    return key
            time.sleep(0.05)

    response = input().strip().lower()
    if response == "":
        return default_key
    first = response[0:1].encode("ascii", errors="replace")
    if first in valid:
        return first
    return default_key


def ask_start_mode(prompt, default="n"):
    bracket = "[y]/n/a=auto" if default.lower() == "y" else "y/[n]/a=auto"
    print(f"\n{prompt} ({bracket}): ", end="", flush=True)
    default_key = b"y" if default.lower() == "y" else b"n"
    key = _read_single_key((b"y", b"Y", b"n", b"N", b"a", b"A"), default_key)
    if key in (b"a", b"A"):
        return True, True
    if key in (b"y", b"Y"):
        return True, False
    return False, False


def run_command(command, cwd=None, env=None):
    try:
        print_info(f"実行中: {' '.join(str(c) for c in command)}")
        subprocess.run(command, cwd=cwd, env=env, check=True, text=True)
        return True
    except subprocess.CalledProcessError as e:
        print_error(f"コマンド実行エラー: {e}")
        return False
    except Exception as e:
        print_error(f"予期しないエラー: {e}")
        return False


def npm_command() -> str:
    return "npm.cmd" if sys.platform == "win32" else "npm"


# ============================================================
# ランチャー
# ============================================================
def launcher_path() -> Path:
    name = f"{PROGRAM_NAME}.cmd" if sys.platform == "win32" else PROGRAM_NAME
    return _path_helper.launcher_directory(PROGRAM_NAME) / name


def launcher_command(node: str) -> list[str]:
    """起動したフォルダを変更せず、AiDiy のバンドル入口へ引数を渡す。"""
    return [node, str(ENTRY_PATH.resolve())]


def install_standalone_launcher() -> bool:
    """依存の再導入なしで `aidiy_gemini` ランチャーと PATH 登録を作成・修復する。"""
    label = "Gemini"
    node = shutil.which("node")
    if not node:
        print_error(f"{label}: Node.js が見つかりません。")
        return False
    for path in (ENTRY_PATH,):
        if not path.is_file():
            print_error(f"{label}: 起動スクリプトが見つかりません: {path}")
            return False
    try:
        path = launcher_path()
        for candidate in (path, path.parent, path.parent.parent, path.parent.parent.parent):
            if candidate.is_symlink() or getattr(candidate, "is_junction", lambda: False)():
                raise OSError(f"リンクのため変更しません: {candidate}")
        if path.exists() and not path.is_file():
            raise OSError(f"通常ファイルではありません: {path}")
        path.parent.mkdir(parents=True, exist_ok=True)
        command = launcher_command(node)
        if sys.platform == "win32":
            content = ("@echo off\nsetlocal EnableExtensions DisableDelayedExpansion\n"
                       + _path_helper.launcher_owner_comment(ENTRY_PATH.resolve()) + "\n"
                       + _path_helper.windows_launcher_command(command) + "\nexit /b %errorlevel%\n")
            path.write_bytes(content.replace("\n", "\r\n").encode("utf-8"))
        else:
            path.write_text("#!/bin/sh\nexec " + " ".join(shlex.quote(c) for c in command) + ' "$@"\n',
                            encoding="utf-8")
            path.chmod(0o755)
        _path_helper.sync_shared_launcher(path, ENTRY_PATH.resolve(), create=True)
        print_success(f"{label}: {path.name} を作成しました: {path}")
        print_info(f"  Node: {node}")
        print_info(f"  CLI : {ENTRY_PATH.resolve()}")
        if not _path_helper.ensure_launcher_path(Path.home() / ".local" / "bin"):
            print_error(f"{label}: 共有ランチャーの PATH 登録に失敗しました。")
            return False
        if not _path_helper.ensure_launcher_path(path.parent):
            print_error(f"{label}: ランチャーの PATH 登録に失敗しました。")
            return False
    except (OSError, ValueError) as e:
        print_error(f"{label}: ランチャーの作成に失敗しました: {e}")
        return False
    print_success(f"{label}: 起動コマンド {PROGRAM_NAME} を登録しました。")
    return True


def verify_cli() -> bool:
    """依存導入後にソース実行で `--version` が通ることを確認する。"""
    node = shutil.which("node")
    if not node:
        return False
    try:
        result = subprocess.run(launcher_command(node) + ["--version"], cwd=PROJECT_ROOT, stdin=subprocess.DEVNULL,
                                capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
    except (OSError, subprocess.SubprocessError) as e:
        print_error(f"Gemini: 起動確認に失敗しました: {e}")
        return False
    output = (result.stdout or result.stderr or "").strip()
    if result.returncode != 0:
        print_error(f"Gemini: 起動確認に失敗しました (exit {result.returncode})")
        if output:
            print_error("  " + output.splitlines()[-1])
        return False
    print_success(f"Gemini: 起動確認 OK（{output.splitlines()[0] if output else 'version'}）")
    return True



def setup(choices: dict | None = None) -> bool:
    force = bool((choices or {}).get("_force_node_setup"))
    label = "Gemini"
    print_header(f"{label} セットアップ")
    print_info(f"作業ディレクトリ: {GEMINI_DIR}")
    print_info("対象: Node.js / npm / Gemini CLI")

    if not all((GEMINI_DIR / name).is_file() for name in ("package.json", "package-lock.json")):
        print_error(f"{label}: package.json / package-lock.json が見つかりません: {GEMINI_DIR}")
        return False

    ok, message = check_project_node_runtime(GEMINI_DIR)
    (print_info if ok else print_error)(f"{label}: {message}")
    if not ok:
        print_info("  要件を満たす Node.js を導入してください: https://nodejs.org/")
        return False
    npm = npm_command()
    if not shutil.which(npm):
        print_error(f"{label}: npm が見つかりません。")
        return False

    bundle = GEMINI_DIR / "bundle"
    cache = SetupReuse(GEMINI_DIR, npm=npm, label=label,
                       outputs=(bundle, bundle / "gemini.js"),
                       excludes=(*(path / "dist" for path in (GEMINI_DIR / "packages").glob("*")),
                                 *(GEMINI_DIR / "packages" / name / "src/generated/git-commit.ts"
                                   for name in ("cli", "core")),
                                 GEMINI_DIR / "packages/devtools/src/_client-assets.ts",
                                 *(GEMINI_DIR / "packages" / name / "junit.xml"
                                   for name in ("cli", "core", "test-utils")),
                                 GEMINI_DIR / "evals/logs", GEMINI_DIR / "temp_agents"))
    if not force and cache.ready():
        print_reused("ソース変更なし。Gemini の既存バンドルを再利用し、起動コマンドを確認します。")
        return verify_cli() and install_standalone_launcher()
    cache.begin()
    env = {**os.environ, "GIT_COMMIT": PIN}
    if not run_command([npm, "ci", "--ignore-scripts", "--no-fund", "--no-audit"], cwd=GEMINI_DIR, env=env):
        print_error(f"{label}: npm ci に失敗しました。")
        return False
    if not run_command([npm, "run", "bundle"], cwd=GEMINI_DIR, env=env):
        print_error(f"{label}: npm run bundle に失敗しました。")
        return False
    if not verify_cli() or not install_standalone_launcher():
        return False
    cache.save()

    print_success(f"{label}: セットアップが完了しました。")
    print_info(f"  起動: {PROGRAM_NAME}")
    return True


def main() -> int:
    args = sys.argv[1:]
    if args and args != ["--auto"]:
        print_error("使い方: python _setup.py [--auto]")
        return 2
    if args:
        run_setup, auto_mode = True, True
    else:
        print_header("Gemini セットアップ")
        run_setup, auto_mode = ask_start_mode("Gemini のセットアップを実行しますか?", default="n")
    if not run_setup:
        print_warning("セットアップをキャンセルしました。")
        return 0
    if auto_mode:
        print_info("AUTOモードで実行します。")
    if not setup():
        print_error("Gemini のセットアップに失敗しました。")
        return 1
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        print()
        print_warning("セットアップが中断されました。")
        raise SystemExit(130)
