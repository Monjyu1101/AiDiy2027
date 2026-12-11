#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AiDiy Gemini CLI の生成物とランチャーのみを解除する。"""
import importlib.util
import os
import shlex
import shutil
import stat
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

_path_spec = importlib.util.spec_from_file_location("aidiy_gemini_cleanup_path", PROJECT_ROOT / "scripts" / "_setup_path.py")
_path_helper = importlib.util.module_from_spec(_path_spec)
_path_spec.loader.exec_module(_path_helper)

AUTO_MODE = False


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
    print(f"\n{Colors.HEADER}{Colors.BOLD}{'=' * 60}{Colors.ENDC}")
    print(f"{Colors.HEADER}{Colors.BOLD}{message}{Colors.ENDC}")
    print(f"{Colors.HEADER}{Colors.BOLD}{'=' * 60}{Colors.ENDC}\n")


def print_success(message):
    print(f"{Colors.OKBLUE}[OK] {message}{Colors.ENDC}")


def print_info(message):
    print(f"{Colors.OKGREEN}[INFO] {message}{Colors.ENDC}")


def print_warning(message):
    print(f"{Colors.WARNING}[WARN] {message}{Colors.ENDC}")


def print_error(message):
    print(f"{Colors.FAIL}[NG] {message}{Colors.ENDC}")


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


def ask_yes_no(prompt, default="n"):
    if AUTO_MODE:
        print_info(f"[AUTO] {prompt} -> {'Yes' if default.lower() == 'y' else 'No'} (default)")
        return default.lower() == "y"

    bracket = "[y]/n" if default.lower() == "y" else "y/[n]"
    print(f"\n{prompt} ({bracket}): ", end="", flush=True)
    default_key = b"y" if default.lower() == "y" else b"n"
    key = _read_single_key((b"y", b"Y", b"n", b"N"), default_key)
    return key in (b"y", b"Y")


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


def handle_remove_readonly(func, path, exc_info):
    if _is_directory_link(Path(path)):
        raise exc_info[1]
    os.chmod(path, stat.S_IWRITE)
    func(path)


def _is_directory_link(path: Path) -> bool:
    return path.is_symlink() or getattr(path, "is_junction", lambda: False)()


def remove_directory(path: Path, description: str) -> bool:
    try:
        # npm workspaces のリンク（junction）はリンク自体だけを外し、リンク先のソースを辿らない。
        if _is_directory_link(path):
            path.unlink() if path.is_symlink() else os.rmdir(path)
        else:
            shutil.rmtree(path, onerror=handle_remove_readonly)
        print_success(f"{description} を削除しました: {path}")
        return True
    except Exception as e:
        print_error(f"{description} の削除に失敗しました: {path}")
        print_error(f"  理由: {e}")
        print_warning("  ヒント: aidiy_gemini を終了してから再実行するか、手動で削除してください")
        return False


# ============================================================
# ランチャー
# ============================================================
def launcher_path() -> Path:
    name = f"{PROGRAM_NAME}.cmd" if sys.platform == "win32" else PROGRAM_NAME
    return _path_helper.launcher_directory(PROGRAM_NAME) / name


def _owned_launcher(content: str) -> bool:
    if sys.platform == "win32":
        return _path_helper.launcher_owned_by(content, ENTRY_PATH.resolve())
    for line in content.splitlines():
        if line.startswith("exec "):
            try:
                argv = shlex.split(line)
            except ValueError:
                return False
            return len(argv) == 4 and argv[2:] == [str(ENTRY_PATH.resolve()), "$@"]
    return False


def remove_launcher(label: str) -> bool:
    """この配置先が登録したランチャーだけを削除し、PATH 登録を解除する。"""
    try:
        path = launcher_path()
        if any(_is_directory_link(item) for item in (path, path.parent, path.parent.parent, path.parent.parent.parent)):
            raise OSError(f"ランチャーの配置先がリンクのため変更しません: {path}")
        if path.is_file():
            content = path.read_text(encoding="utf-8")
            if _owned_launcher(content):
                path.unlink()
                print_success(f"{label}: ランチャーを削除しました: {path}")
            else:
                print_warning(f"{label}: 別の配置先のランチャーのため残します: {path}")
        if not _path_helper.remove_launcher_path(path.parent):
            print_error(f"{label}: PATH 登録の解除に失敗しました。")
            return False
        shared = Path.home() / ".local" / "bin" / path.name
        # 共有配置は他コピーのもの・リンク先を削除しない。
        if not any(_is_directory_link(item) for item in (shared.parent.parent, shared.parent, shared)):
            if shared.is_file():
                content = shared.read_text(encoding="utf-8")
                if _owned_launcher(content):
                    shared.unlink()
                    print_success(f"{label}: 共有ランチャーを削除しました: {shared}")
            if not _path_helper.remove_launcher_path(shared.parent):
                return False
        # 空になった保存先だけを片付ける。
        for directory in (path.parent, path.parent.parent):
            if directory.is_dir() and not any(directory.iterdir()):
                directory.rmdir()
        return True
    except (OSError, ValueError) as e:
        print_error(f"{label}: ランチャーの解除に失敗しました: {e}")
        return False


# ============================================================
# node_modules
# ============================================================
def find_node_modules() -> list[Path]:
    """command_gemini 配下の node_modules を列挙する（node_modules の内側とリンクは辿らない）。"""
    targets: list[Path] = []
    for current, directories, _files in os.walk(GEMINI_DIR, followlinks=False):
        for name in list(directories):
            path = Path(current) / name
            if name in (".git", ".git_local") or (_is_directory_link(path) and name != "node_modules"):
                directories.remove(name)
                continue
            if name == "node_modules":
                directories.remove(name)
                targets.append(path)
    return sorted(targets)


def find_dependency_dirs() -> list[Path]:
    """setup が作る依存物（node_modules とバンドル等のビルド成果物）。"""
    targets = find_node_modules()
    generated = (
        "bundle",
        *(f"packages/{name}/dist" for name in ("cli", "core", "devtools", "test-utils")),
        "packages/cli/src/generated",
        "packages/core/src/generated",
    )
    for relative in generated:
        target = GEMINI_DIR / relative
        ancestors = target.parents
        if any(_is_directory_link(path) for path in ancestors if GEMINI_DIR in path.parents):
            continue
        if target.is_dir() or _is_directory_link(target):
            targets.append(target)
    return targets


# ============================================================
# クリーンアップ本体
# ============================================================
def cleanup(choices: dict) -> bool:
    label = "コマンド(gemini)"
    print_header(f"{label} のクリーンアップ")

    cleanup_ok = remove_launcher(label)
    deleted_count = 0

    if not GEMINI_DIR.exists():
        print_warning(f"{label} のフォルダが見つかりません")
        return cleanup_ok

    targets = find_dependency_dirs()
    if targets:
        if choices.get("gemini_dependencies") is True:
            for path in targets:
                if remove_directory(path, f"{path.name} ({label})"):
                    deleted_count += 1
                else:
                    cleanup_ok = False
        elif choices.get("gemini_dependencies") is False:
            print_info("  依存物（node_modules / ビルド成果物）はそのまま残します")

    if not cleanup_ok:
        print_warning(f"{label}: 一部のクリーンアップを完了できませんでした")
    elif deleted_count > 0:
        print_success(f"{label} のクリーンアップ完了 ({deleted_count}個削除)")
    else:
        print_info(f"{label}: ランチャー解除のみ実行しました")
    return cleanup_ok


def collect_choices() -> dict | None:
    choices: dict = {"gemini_dependencies": None}
    if GEMINI_DIR.exists() and find_dependency_dirs():
        choices["gemini_dependencies"] = ask_yes_no(
            "  command_gemini の依存物（node_modules / ビルド成果物）を削除しますか？", default="y",
        )
    return choices


def main():
    global AUTO_MODE
    print_header("コマンド(gemini) クリーンアップ")
    if sys.argv[1:] == ["--auto"]:
        run_cleanup, AUTO_MODE = True, True
    elif sys.argv[1:]:
        print_error("使い方: python _cleanup.py [--auto]")
        raise SystemExit(2)
    else:
        run_cleanup, AUTO_MODE = ask_start_mode("クリーンアップを実行しますか？", default="n")
    if not run_cleanup:
        print_info("クリーンアップをキャンセルしました")
        return
    if AUTO_MODE:
        print_info("AUTOモードで実行します。以降の質問はデフォルト値で自動回答します。")
    choices = collect_choices()
    if not cleanup(choices):
        sys.exit(1)
    print_success("クリーンアップが完了しました")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print()
        print_warning("クリーンアップが中断されました")
        sys.exit(1)
