# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""AIDE群(AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU)を一括でクリーンアップする。"""
import importlib.util
import shutil
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent

def _load_cleanup(name):
    spec = importlib.util.spec_from_file_location('aide_cleanup_' + name, ROOT / name / '_cleanup.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def cleanup(choices=None):
    if choices is not None and choices.get('aide') is False:
        return True
    print('\n' + '=' * 60)
    print('AIDE群(AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU) のクリーンアップ')
    print('=' * 60 + '\n')
    # 子側で停止・解除を確認できなければ共通依存を残す。
    results = [_load_cleanup('viewer').cleanup(choices, report=False)]
    results.extend(_load_cleanup('aidiy_' + kind).cleanup(choices, report=False) for kind in ('hub', 'term', 'browser', 'navi'))
    host = _load_cleanup('host')
    results.extend(host.cleanup_app(module, report=False, allow_missing_cli=True) for module in ('code', 'live'))
    results.extend(_load_cleanup('aidiy_' + kind).cleanup(choices, report=False) for kind in ('task', 'team', 'git', 'cpu'))
    if not all(results):
        print('AIDE群の解除が完了していないため、共通UIの依存関係・生成物を残します。')
        return False
    if not host.cleanup_shared(report=False, allow_missing_cli=True):
        print('共有通信基盤の解除が完了していないため、共通UIの依存関係・生成物を残します。')
        return False
    for name in ('node_modules', 'dist', '__pycache__'):
        target = ROOT / name
        resolved = target.resolve()
        if not resolved.is_relative_to(ROOT) or resolved == ROOT:
            raise ValueError('削除対象がfrontend_aideの外です。')
        if target.exists():
            shutil.rmtree(target)
            print(f'[OK] {name} (共通UI) を削除しました: {target}')
    print('[OK] AIDE群(AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU) のクリーンアップ完了')
    return True

if __name__ == '__main__':
    answer = input('AIDE群(AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU)を停止し、拡張・ランチャー・依存関係を解除しますか？ ([n]/y): ')
    if answer.strip().lower() == 'y':
        spec = importlib.util.spec_from_file_location('aide_root_cleanup', ROOT.parent / '_cleanup.py')
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with module.cleanup_stop_request({}, services=['フロントエンド(navi)', 'フロントエンド(term)', 'フロントエンド(code)', 'フロントエンド(live)', 'フロントエンド(AIDE)', 'フロントエンド(git)', 'フロントエンド(cpu)']):
            sys.exit(0 if cleanup() else 1)
