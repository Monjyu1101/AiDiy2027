# -*- coding: utf-8 -*-
#
# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""aidiy_aide の PATH ランチャーを登録・解除する。"""
from pathlib import Path
import shlex
import shutil
import sys
import importlib.util

_path_spec = importlib.util.spec_from_file_location('aidiy_viewer_launcher_path', Path(__file__).resolve().parents[2] / 'scripts' / '_setup_path.py')
_path_helper = importlib.util.module_from_spec(_path_spec)
_path_spec.loader.exec_module(_path_helper)
ensure_launcher_path = _path_helper.ensure_launcher_path
remove_launcher_path = _path_helper.remove_launcher_path
windows_launcher_command = _path_helper.windows_launcher_command
launcher_owner_comment = _path_helper.launcher_owner_comment
launcher_owned_by = _path_helper.launcher_owned_by


def launcher_path(kind: str = 'aide') -> Path:
    return _path_helper.launcher_directory(f'aidiy_{kind}') / (f'aidiy_{kind}.cmd' if sys.platform == 'win32' else f'aidiy_{kind}')


def install_launcher(root: Path, kind: str = 'aide', *, register_path: bool = True) -> None:
    node = shutil.which('node')
    if not node:
        raise OSError('Node.js が見つかりません。')
    script = root.resolve() / 'launch.mjs'
    if not script.is_file():
        raise OSError(f'起動スクリプトが見つかりません: {script}')
    path = launcher_path(kind)
    path.parent.mkdir(parents=True, exist_ok=True)
    if sys.platform == 'win32':
        content = ('@echo off\nsetlocal EnableExtensions DisableDelayedExpansion\n'
                   + launcher_owner_comment(script) + '\n'
                   + windows_launcher_command([node, str(script)]) + '\nexit /b %errorlevel%\n')
        path.write_bytes(content.replace('\n', '\r\n').encode('utf-8'))
    else:
        path.write_text(f'#!/bin/sh\nexec {shlex.quote(node)} {shlex.quote(str(script))} "$@"\n', encoding='utf-8')
        path.chmod(0o755)
    _path_helper.sync_shared_launcher(path, script)
    print(f'\033[94m[OK] {path.name} を登録しました: {path}\033[0m')
    if register_path and not ensure_launcher_path(path.parent):
        raise OSError('ランチャーの PATH 登録に失敗しました。')


def remove_launcher(root: Path, kind: str = 'aide', *, remove_shared: bool = False) -> bool:
    path = launcher_path(kind)
    try:
        # 別の作業コピーが登録したランチャーは消さない
        if path.is_file() and launcher_owned_by(path.read_text(encoding='utf-8'), root.resolve() / 'launch.mjs'):
            if remove_shared:
                # setup が同期した同一内容の共有ランチャーだけを解除する。
                shared = Path.home() / '.local' / 'bin' / path.name
                if shared != path and not any(
                    item.is_symlink() or getattr(item, 'is_junction', lambda: False)()
                    for item in (shared.parent.parent, shared.parent, shared)
                ) and shared.is_file() and shared.read_bytes() == path.read_bytes():
                    shared.unlink()
                    print(f'[OK] 共有ランチャーを削除しました: {shared}')
            path.unlink()
            print(f'[OK] ランチャーを削除しました: {path}')
        return remove_launcher_path(path.parent)
    except OSError:
        print(f'[NG] ランチャーを削除できません: {path}')
        return False
