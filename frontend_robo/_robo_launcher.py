"""リモコンの実行コマンドを AiDiy の標準配置に登録する。"""
import importlib.util
import os
from pathlib import Path
import shlex
import subprocess
from tempfile import NamedTemporaryFile

from _robo_messages import info, ok, warn

PIECAR_BT = "aidiy_piecar_bt"
PIECAR_DIRECT = "aidiy_piecar_direct"
esp32dsp = "aidiy_esp32dsp"
PROGRAMS = (PIECAR_BT, "aidiy_tinybit", PIECAR_DIRECT, esp32dsp)
_LEGACY_PIECAR = "aidiy_piecar"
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
    windows = os.name == "nt"
    if windows and program == PIECAR_DIRECT:
        _check_direct_alias(root, entry, helper)
    _install_entry(program, entry, helper, windows=windows)
    if windows and program == PIECAR_DIRECT:
        _install_entry(_LEGACY_PIECAR, entry, helper, windows=True)
    if program == PIECAR_BT:
        _remove_legacy_piecar(root, helper)
    if program == esp32dsp:
        _remove_legacy_esp32dev(root, helper)


def _check_direct_alias(root, entry, helper):
    # 別コピーが登録した同名コマンドやユーザーのバッチを黙って置き換えない。
    legacy = root.parent / "piecar" / _LEGACY_PIECAR
    entries = (entry, legacy / "remote/launch.cjs", legacy / "launch.py")
    owners = {helper.launcher_owner_comment(path) for path in entries}
    project = helper.launcher_directory(_LEGACY_PIECAR)
    for base in (project, Path.home() / ".local/bin"):
        path = base / (_LEGACY_PIECAR + ".cmd")
        if not os.path.lexists(path):
            continue
        if (path.resolve() != path or path.is_symlink() or not path.is_file()
                or not owners.intersection(path.read_text(encoding="utf-8", errors="replace").splitlines())):
            raise ValueError(f"別の配置元のランチャーを変更しません: {path}")


def _install_entry(program, entry, helper, *, windows):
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
    entries = (entry, _entry(root.with_name("piecar"), program)) if program == PIECAR_BT else (entry,)
    _remove_owned(program, entries, helper)
    if os.name == "nt" and program == PIECAR_DIRECT:
        _remove_owned(_LEGACY_PIECAR, (entry,), helper)
    if program == PIECAR_BT:
        _remove_legacy_piecar(root, helper)
    if program == esp32dsp:
        _remove_legacy_esp32dev(root, helper)


def _remove_legacy_piecar(root, helper):
    # 旧コマンドは互換登録しない。同じチェックアウトの所有印が一致する場合にだけ解除する。
    legacy = root.with_name("piecar") / _LEGACY_PIECAR
    _remove_owned(_LEGACY_PIECAR, (legacy / "remote/launch.cjs", legacy / "launch.py"), helper)


def _remove_legacy_esp32dev(root, helper):
    # 旧版の登録場所と所有印が一致するものだけを取り除く。設定や旧環境は消さない。
    legacy_program = "aidiy_esp32dev"
    legacy_entry = root.with_name("esp32dev") / legacy_program / "remote/launch.cjs"
    _remove_owned(legacy_program, (legacy_entry,), helper)


def _remove_owned(program, entries, helper):
    name = program + ".cmd" if os.name == "nt" else program
    owners = {helper.launcher_owner_comment(entry) for entry in entries}
    project = helper.launcher_directory(program)
    for base in (project, Path.home() / ".local/bin"):
        path = base / name
        if (path.resolve() == path and path.is_file() and not path.is_symlink()
                and any(line.removeprefix("# ") in owners
                        for line in path.read_text(encoding="utf-8", errors="replace").splitlines())):
            path.unlink()
            info(f"ランチャーを削除しました: {path}")
            if os.name == "nt" and base == project and not any(project.iterdir()):
                if not helper.remove_launcher_path(project):
                    warn(f"プロジェクトの PATH を解除できませんでした: {project}")
