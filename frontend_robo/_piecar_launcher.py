"""aidiy_piecar の実行コマンドを AiDiy の標準配置に登録する。"""
import base64
import importlib.util
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
from tempfile import NamedTemporaryFile

from _robo_messages import info, ok, warn

PROGRAM = "aidiy_piecar"
PROJECT = Path(__file__).resolve().parents[1]


def _helper():
    source = PROJECT / "scripts/_setup_path.py"
    if not source.is_file():
        return None
    spec = importlib.util.spec_from_file_location("aidiy_piecar_setup_path", source)
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    return helper


def _content(entry, owner, *, windows):
    if windows:
        # cmd.exe が読む部分はASCIIのみ。Unicodeの配置先をコードページに依存させない。
        path = base64.b64encode(str(entry).encode("utf-8")).decode("ascii")
        command = "python.exe" if shutil.which("python.exe") else "py.exe -3" if shutil.which("py.exe") else ""
        if not command:
            raise ValueError("Windows の PATH に python.exe または py.exe が必要です。")
        code = f"import base64,runpy;runpy.run_path(base64.b64decode('{path}').decode(),run_name='__main__')"
        return ("@echo off\nsetlocal EnableExtensions DisableDelayedExpansion\n"
                f"{owner}\n{command} -B -X utf8 -c \"{code}\" %*\nexit /b %errorlevel%\n")
    return f"#!/bin/sh\n# {owner}\nexec {shlex.quote(sys.executable)} -B -X utf8 {shlex.quote(str(entry))} \"$@\"\n"


def install(root, *, helper=None):
    entry = root / "aidiy_piecar/launch.py"
    subprocess.run([sys.executable, "-B", "-X", "utf8", entry, "--check"], cwd=root, check=True)
    helper = helper if helper is not None else _helper()
    if helper is None:
        warn(f"単独配置のため PATH には登録しません。直接起動: python \"{entry}\"")
        return
    windows = os.name == "nt"
    target = helper.launcher_directory(PROGRAM) / (PROGRAM + ".cmd" if windows else PROGRAM)
    owner = helper.launcher_owner_comment(entry)
    content = _content(entry, owner, windows=windows)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_symlink() or (os.path.lexists(target) and not target.is_file()):
        raise ValueError(f"ランチャー保存先が通常ファイルではありません: {target}")
    temporary = None
    try:
        with NamedTemporaryFile(dir=target.parent, prefix=".piecar-", delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(content.replace("\n", "\r\n").encode("utf-8") if windows else content.encode("utf-8"))
        if not windows:
            temporary.chmod(0o755)
        temporary.replace(target)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    helper.sync_shared_launcher(target, entry, create=True)
    if not helper.ensure_launcher_path(Path.home() / ".local" / "bin"):
        raise ValueError("共有ランチャーの PATH 登録に失敗しました。")
    if windows and not helper.ensure_launcher_path(target.parent):
        raise ValueError("プロジェクトのランチャーの PATH 登録に失敗しました。")
    ok(f"{PROGRAM} を登録しました: {target}")


def remove(root, *, helper=None):
    helper = helper if helper is not None else _helper()
    if helper is None:
        return
    entry = root / "aidiy_piecar/launch.py"
    name = PROGRAM + ".cmd" if os.name == "nt" else PROGRAM
    owner = helper.launcher_owner_comment(entry)
    for base in (helper.launcher_directory(PROGRAM), Path.home() / ".local/bin"):
        path = base / name
        if (path.resolve() == path and path.is_file() and not path.is_symlink()
                and any(line in (owner, "# " + owner)
                        for line in path.read_text(encoding="utf-8", errors="replace").splitlines())):
            path.unlink()
            info(f"ランチャーを削除しました: {path}")
