# -*- coding: utf-8 -*-
#
# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""AiDiy AIDE（frontend_aide/viewer）の依存導入と aidiy_aide ランチャー登録。

ルートの `_setup.py` から呼ばれるほか、単独でも実行できる:
    python frontend_aide/viewer/_setup.py
コード表示の Monaco Editor と、Word / Excel / PowerPoint / PDF の表示ライブラリを自前で導入する。

公開 API:
    setup(choices: dict | None = None) -> bool
"""
import importlib.util
import os
import runpy
import shutil
import subprocess
import sys
from pathlib import Path

THIS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(THIS_DIR))
# 全体処理で他フォルダの同名 launcher がキャッシュされても取り違えない。
_launcher_spec = importlib.util.spec_from_file_location('aidiy_frontend_aide_viewer_launcher', THIS_DIR / 'launcher.py')
_launcher = importlib.util.module_from_spec(_launcher_spec)
_launcher_spec.loader.exec_module(_launcher)
install_launcher = _launcher.install_launcher
sys.path.insert(0, str(THIS_DIR.parents[1] / 'scripts'))
from _setup_electron import prepare_electron_binary, frontend_dependency_guard
from _setup_node_reuse import SetupReuse, print_reused, aide_generated, electron_files
from _runtime_requirements import check_project_node_runtime


def prepare_shared_ui(root, *, continue_on_error=False):
    # Code / Live と同じ依存準備・成功記録を使用する。
    prepare = runpy.run_path(str(root / '_setup.py'))['prepare']
    return prepare(continue_on_error=continue_on_error)


class Colors:
    HEADER = "\033[97m"
    OKBLUE = "\033[94m"
    OKGREEN = "\033[92m"
    FAIL = "\033[91m"
    ENDC = "\033[0m"


def print_header(message):
    print(f"\n{Colors.HEADER}{'=' * 60}{Colors.ENDC}")
    print(f"{Colors.HEADER}{message}{Colors.ENDC}")
    print(f"{Colors.HEADER}{'=' * 60}{Colors.ENDC}\n")


def print_success(message):
    print(f"{Colors.OKBLUE}[OK] {message}{Colors.ENDC}")


def print_error(message):
    print(f"{Colors.FAIL}[NG] {message}{Colors.ENDC}")


def print_warning(message):
    print(f"[WARN] {message}")


def print_info(message):
    print(f"{Colors.OKGREEN}[INFO] {message}{Colors.ENDC}")


def license_outputs():
    return tuple(THIS_DIR / name for name in (
        'LICENSE', 'web/LICENSE.txt', 'web/THIRD_PARTY_NOTICES.txt', 'web/licenses.html',
    ))


def ensure_licenses(npm, *, force=False):
    """配布用のライセンスは、依存の再導入や共通 UI のビルドとは別に補う。"""
    files = license_outputs()
    sources = (THIS_DIR.parent / 'LICENSE', THIS_DIR / 'scripts/licenses.mjs',
               THIS_DIR.parent / 'scripts/icon-notices.mjs')
    try:
        if any(path.resolve() != path.absolute() or path.is_symlink() for path in files):
            raise ValueError('ライセンスの出力先にリンクがあります。')
        newest = max((path.stat().st_mtime_ns for path in sources if path.is_file()), default=0)
        if not force and all(path.is_file() and path.stat().st_size and path.stat().st_mtime_ns >= newest
                             for path in files):
            return True
        print_info('AIDE Viewer の配布用ライセンスを同期します。')
        subprocess.run([npm, 'run', 'licenses'], cwd=THIS_DIR, check=True)
        if not all(path.is_file() and path.stat().st_size for path in files):
            raise ValueError('配布用ライセンスが揃っていません。')
        return True
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print_error(f'AIDE Viewer のライセンスを準備できません: {exc}')
        return False


def setup(choices=None) -> bool:
    if not (choices and choices.get("aide")):
        print_header("AIDE セットアップ")
    print_info(f"作業ディレクトリ: {THIS_DIR}")
    print_info("対象: Node.js / Electron / Monaco Editor / docx-preview / SheetJS / PptxViewJS / PDF.js")
    ok, detail = check_project_node_runtime(THIS_DIR, fallback=">=22.13")
    if detail.startswith("[WARN]"):
        print(detail)
    if not ok:
        print_error(detail)
        return False

    npm = shutil.which("npm.cmd" if sys.platform == "win32" else "npm")
    if not npm:
        print_error("Node.js 22.13 以降と npm を導入してください。")
        return False
    vue = THIS_DIR.parent
    web_only = (os.environ.get('CODESPACES') == 'true'
                or (sys.platform.startswith('linux') and not (os.environ.get('DISPLAY') or os.environ.get('WAYLAND_DISPLAY')))
                or os.environ.get('ELECTRON_SKIP_BINARY_DOWNLOAD') == '1')
    shared_outputs, generated = aide_generated(vue)
    host_locks = (vue / 'host/package-lock.json', vue / 'host/aidiy_live/package-lock.json')
    cache = SetupReuse(THIS_DIR, sources=(vue,), excludes=(*generated, *host_locks, *license_outputs()),
                       dependency_roots=(vue,), outputs=(*electron_files(THIS_DIR, binary=not web_only), *shared_outputs),
                       extra=web_only)
    if cache.ready():
        print_reused("ソース変更なし。依存と共通 UI を再利用し、配布用ライセンスと起動コマンドを確認します。")
        if not ensure_licenses(npm):
            return False
        if choices and choices.get("_defer_aide_launchers"):
            return True
        try:
            return install_launcher(THIS_DIR) is not False
        except (OSError, ValueError) as exc:
            print_error(f"AIDE: ランチャー登録に失敗しました: {exc}")
            return False
    cache.begin()
    if choices and choices.get("continue_on_error"):
        warning_count = len(choices.get("_setup_warnings", []))
        result = _setup_best_effort(npm, choices)
        if result and len(choices.get("_setup_warnings", [])) == warning_count:
            cache.save()
        return result
    # ロックファイルがあれば再現性のある npm ci、初回だけ npm install で作る。
    command = "ci" if (THIS_DIR / "package-lock.json").exists() else "install"
    updated = True
    try:
        # 起動中のElectronを壊さず、依存が一致するときだけ配置済み資産を使う。
        reuse = frontend_dependency_guard(
            THIS_DIR, 'AIDE', info=print_info, warning=print_warning, error=print_error,
        )
        if reuse is False:
            return False
        if reuse is not True:
            print_info(f"実行中: {npm} {command} --no-fund --no-audit")
            # postinstall での Node.js による取得を避け、他の画面と共通の準備処理を使う。
            env = {**os.environ, 'ELECTRON_SKIP_BINARY_DOWNLOAD': '1'}
            browser_only = env.get('CODESPACES') == 'true' or (sys.platform.startswith('linux') and not env.get('DISPLAY') and not env.get('WAYLAND_DISPLAY'))
            if browser_only:
                print_info("Web 起動環境のため Electron 本体のダウンロードは省略します。")
            subprocess.run([npm, command, "--include=dev", "--no-fund", "--no-audit"], cwd=THIS_DIR, env=env, check=True)
            # ロック済みの旧版バイナリを取得する前に、宣言範囲内の最新版へ更新する。
            print_info(f"実行中: {npm} update electron --include=dev --no-fund --no-audit")
            updated = True
            try:
                subprocess.run([npm, "update", "electron", "--include=dev", "--no-fund", "--no-audit"], cwd=THIS_DIR, env=env, check=True)
            except (OSError, subprocess.CalledProcessError) as exc:
                updated = False
                print_info(f"Electron の更新に失敗しました（最新版は未確認）: {exc}")
            if not browser_only and os.environ.get('ELECTRON_SKIP_BINARY_DOWNLOAD') != '1':
                if not updated:
                    print_info("導入済みバージョンに一致する配置済み本体・共有 ZIP から復旧します（ダウンロードなし）。")
                if not prepare_electron_binary(THIS_DIR, 'AIDE', allow_download=updated, info=print_info, error=print_error):
                    return False
        if not ensure_licenses(npm, force=reuse is True):
            return False
        vue = THIS_DIR.parent.parent / 'frontend_aide'
        if not prepare_shared_ui(vue):
            return False
        subprocess.run([npm, 'run', 'build'], cwd=vue, check=True)
        if not (choices and choices.get("_defer_aide_launchers")):
            install_launcher(THIS_DIR)
    except (OSError, subprocess.CalledProcessError):
        print_error("AIDE の依存導入または aidiy_aide の登録に失敗しました。")
        return False
    if updated:
        cache.save()
    if not (choices and choices.get("aide")):
        print_success("AIDE: aidiy_aide で起動できます。")
    return True


def _setup_best_effort(npm, choices):
    """明示された続行指定で、失敗を記録し独立した残りの配置も一度ずつ試す。"""
    failures = []
    copy_warnings = choices.setdefault("_setup_warnings", [])
    warning_count = len(copy_warnings)

    def attempt(label, action):
        try:
            if action() is not False:
                return True
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
            print_error(f"AIDE: {label}: {exc}")
        failures.append(label)
        print_error(f"AIDE: {label} に失敗しました。残りのセットアップを試行します。")
        return False

    env = {**os.environ, 'ELECTRON_SKIP_BINARY_DOWNLOAD': '1'}
    browser_only = env.get('CODESPACES') == 'true' or (sys.platform.startswith('linux') and not env.get('DISPLAY') and not env.get('WAYLAND_DISPLAY'))
    command = "ci" if (THIS_DIR / "package-lock.json").exists() else "install"
    # ガードは使用中を警告するだけで、続行選択時は導入を保留しない。
    attempt('使用中確認', lambda: frontend_dependency_guard(
        THIS_DIR, 'AIDE', info=print_info, warning=print_warning, error=print_error,
        continue_on_error=True,
    ))
    attempt('依存導入', lambda: subprocess.run([npm, command, '--include=dev', '--no-fund', '--no-audit'], cwd=THIS_DIR, env=env, check=True))
    updated = attempt('Electron 更新', lambda: subprocess.run([npm, 'update', 'electron', '--include=dev', '--no-fund', '--no-audit'], cwd=THIS_DIR, env=env, check=True))
    if not browser_only and os.environ.get('ELECTRON_SKIP_BINARY_DOWNLOAD') != '1':
        def place_electron():
            before = len(copy_warnings)
            ready = prepare_electron_binary(
                THIS_DIR, 'AIDE', allow_download=updated, info=print_info, error=print_error,
                continue_on_error=True, copy_warnings=copy_warnings,
            )
            return ready or len(copy_warnings) > before
        attempt('Electron 配置', place_electron)
    attempt('配布用ライセンス', lambda: ensure_licenses(npm))
    vue = THIS_DIR.parent.parent / 'frontend_aide'
    attempt('共通UI依存', lambda: prepare_shared_ui(vue, continue_on_error=True))
    attempt('共通UI生成', lambda: subprocess.run([npm, 'run', 'build'], cwd=vue, check=True))
    if not choices.get('_defer_aide_launchers'):
        attempt('ランチャー登録', lambda: install_launcher(THIS_DIR))
    if failures:
        print_error('AIDE: 失敗した項目: ' + '、'.join(failures))
        return False
    if len(copy_warnings) > warning_count:
        print_warning('AIDE: Electron コピーの警告付きで終了しました。更新完了は未確認です。')
        return True
    if not choices.get('aide'):
        print_success('AIDE: aidiy_aide で起動できます。')
    return True


if __name__ == "__main__":
    sys.exit(0 if setup() else 1)
