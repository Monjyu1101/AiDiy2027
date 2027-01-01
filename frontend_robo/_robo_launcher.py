"""リモコンの実行コマンドを AiDiy の標準配置に登録する。"""
import importlib.util
import os
from pathlib import Path
import shlex
import subprocess
from tempfile import NamedTemporaryFile

from _robo_messages import info, ok, warn

PIECAR = "aidiy_piecar"
PROGRAMS = (PIECAR, "aidiy_tinybit", "aidiy_esp32dsp")
PROJECT = Path(__file__).resolve().parents[1]


def _helper():
    source = PROJECT / "scripts/_setup_path.py"
    if not source.is_file():
        return None
    spec = importlib.util.spec_from_file_location("aidiy_robo_setup_path", source)
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    return helper


def _entry(root, program):
    if program not in PROGRAMS:
        raise ValueError(f"未対応のリモコンです: {program}")
    return root / program / "remote/launch.cjs"


def _content(entry, helper, *, windows):
    owner = helper.launcher_owner_comment(entry)
    if windows:
        command = helper.windows_launcher_command(["node.exe", str(entry)])
        return ("@echo off\nsetlocal EnableExtensions DisableDelayedExpansion\n"
                f"{owner}\n{command}\nexit /b %errorlevel%\n")
    return f'#!/bin/sh\n# {owner}\nexec node {shlex.quote(str(entry))} "$@"\n'


def install(root, program, *, helper=None):
    entry = _entry(root, program)
    subprocess.run(["node", entry, "--check"], cwd=root, check=True)
    helper = helper if helper is not None else _helper()
    if helper is None:
        warn(f'単独配置のため PATH には登録しません。直接起動: node "{entry}"')
        return
    _install_command(entry, program, helper)


def _install_command(entry, program, helper):
    windows = os.name == "nt"
    target = helper.launcher_directory(program) / (program + ".cmd" if windows else program)
    content = _content(entry, helper, windows=windows)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_symlink() or (os.path.lexists(target) and not target.is_file()):
        raise ValueError(f"ランチャー保存先が通常ファイルではありません: {target}")
    temporary = None
    try:
        with NamedTemporaryFile(dir=target.parent, prefix=".robo-", delete=False) as stream:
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
    ok(f"{program} を登録しました: {target}")


def remove(root, program, *, helper=None):
    helper = helper if helper is not None else _helper()
    if helper is None:
        return
    entry = _entry(root, program)
    _remove_command(entry, program, helper)


def _remove_command(entry, program, helper):
    name = program + ".cmd" if os.name == "nt" else program
    owner = helper.launcher_owner_comment(entry)
    if os.name != "nt":
        owner = "# " + owner
    project = helper.launcher_directory(program)
    for base in (project, Path.home() / ".local/bin"):
        path = base / name
        if (path.resolve() == path and path.is_file() and not path.is_symlink()
                and owner in path.read_text(encoding="utf-8", errors="replace").splitlines()):
            path.unlink()
            info(f"ランチャーを削除しました: {path}")
    # 空になった機種別の bin だけを削除する。共有の ~/.local/bin は対象外。
    if (project.name != "bin" or project.parent.name != program or project.parent.parent.name != "_AIDIY"
            or project.resolve() != project or project.is_symlink() or not project.is_dir()
            or any(project.iterdir())):
        return
    if os.name == "nt" and not helper.remove_launcher_path(project):
        warn(f"プロジェクトの PATH を解除できませんでした: {project}")
        return
    project.rmdir()
    info(f"空のランチャーフォルダを削除しました: {project}")
    if not any(project.parent.iterdir()):
        project.parent.rmdir()
