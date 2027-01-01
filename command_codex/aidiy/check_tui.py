# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""Windows で codex-tui のライブラリ試験を実行する。製品版の配置や実認証は行わない。"""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import _build as build


@contextmanager
def fixture_project():
    # codex_utils_absolute_path::test_support::test_path_buf("/tmp/project") の実在が必要。
    project = Path("C:/tmp/project")
    created = []
    try:
        for folder in (project.parent, project):
            try:
                folder.mkdir()
                created.append(folder)
            except FileExistsError:
                if not folder.is_dir() or folder.is_symlink() or folder.is_junction():
                    raise
        if any(project.iterdir()):
            raise RuntimeError(f"テスト用フォルダに既存のデータがあります: {project}")
        yield
    finally:
        for folder in reversed(created):
            if folder.is_dir() and not any(folder.iterdir()):
                folder.rmdir()


def test_environment(temp):
    allowed = set("""
        PATH PATHEXT SYSTEMROOT WINDIR SYSTEMDRIVE COMSPEC PROGRAMDATA PROGRAMFILES PROGRAMFILES(X86)
        PROGRAMW6432 COMMONPROGRAMFILES COMMONPROGRAMFILES(X86) USERPROFILE HOMEDRIVE HOMEPATH
        USERNAME USERDOMAIN COMPUTERNAME APPDATA LOCALAPPDATA PROCESSOR_ARCHITECTURE
        NUMBER_OF_PROCESSORS OS HOME USER LOGNAME LANG LC_ALL PUBLIC ALLUSERSPROFILE
    """.split())
    env = {k: v for k, v in os.environ.items() if k.upper() in allowed}
    llvm = build.find_llvm_mingw_bin(build.windows_target())
    if llvm:
        env["PATH"] = str(llvm) + os.pathsep + env.get("PATH", "")
    # 試験から共有ログインや利用者の Git 設定を参照しない。
    home = temp / "user"
    codex_home = home / ".codex"
    for path in (codex_home, home / "AppData/Local", home / "AppData/Roaming"):
        path.mkdir(exist_ok=True, parents=True)
    env.update(HOME=str(home), USERPROFILE=str(home), HOMEDRIVE=home.drive, HOMEPATH=str(home)[len(home.drive):],
               CODEX_HOME=str(codex_home), LOCALAPPDATA=str(home / "AppData/Local"),
               APPDATA=str(home / "AppData/Roaming"), GIT_CONFIG_NOSYSTEM="1",
               PYTHONDONTWRITEBYTECODE="1", TEMP=str(temp), TMP=str(temp), RUST_MIN_STACK="33554432", INSTA_UPDATE="no",
               # 隔離したホームでは cargo metadata が失敗しても見本の基準位置を変えない。
               INSTA_WORKSPACE_ROOT=str(build.WORKSPACE_DIR),
               CARGO_MANIFEST_DIR=str(build.WORKSPACE_DIR / "tui"), CARGO_TARGET_DIR=str(build.TARGET_DIR),
               CARGO_PKG_NAME="codex-tui", CARGO_PKG_VERSION=build.DEFAULT_CLIENT_VERSION,
               GIT_ALLOW_PROTOCOL="file", CARGO="cargo", CARGO_TERM_COLOR="never", NO_COLOR="1")
    return env


@contextmanager
def test_temp(parent):
    # Windows では終了直後に Git のファイルハンドルが残ることがある。
    temp = tempfile.TemporaryDirectory(dir=parent)
    try:
        yield Path(temp.name).resolve()
    finally:
        for attempt in range(11):
            try:
                temp.cleanup()
                break
            except PermissionError:
                if attempt == 10:
                    raise
                time.sleep(0.5)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path, help="cargo test --lib --no-run で出力された codex_tui-*.exe")
    # 共有ソケットのパス長と、ホーム配下のパスが ~ に短縮される表示を避ける。
    parser.add_argument("--temp", type=Path, default=Path("C:/tmp"),
                        help="試験用一時フォルダの親（既定 C:/tmp）")
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--filter", action="append", default=[], help="絞り込む試験名（複数可）")
    args = parser.parse_args()
    binary = args.binary.resolve(strict=True)
    if sys.platform != "win32" or not binary.match("codex_tui-*.exe") or args.threads < 1:
        parser.error("Windows の codex-tui 試験ファイルと正の並列数を指定してください。")
    # 実行ファイルの隣にだけ試験用設定を置く。通常の設定・共有ログインを変更しない。
    with fixture_project(), tempfile.TemporaryDirectory(dir=binary.parent) as work, \
            test_temp(args.temp) as temp:
        root = Path(work)
        exe = root / binary.name
        try:
            os.link(binary, exe)
        except OSError:
            shutil.copyfile(binary, exe)
        (root / "_config").mkdir()
        (root / "_config/AiDiy_key.json").write_text(
            json.dumps({"openai_key_id": "fixture-local-only"}), encoding="utf-8")
        (root / "aidiy_codex_settings.json").write_text(
            json.dumps({"aidiy_root": str(root), "client_version": build.DEFAULT_CLIENT_VERSION}),
            encoding="utf-8")
        cwd = build.WORKSPACE_DIR / "tui"
        env = test_environment(temp)
        if args.filter:
            # 名前の変更で対象が0件になっても、Rust の試験ランナーは正常終了する。
            # 複数指定した場合も各フィルターが実在する試験に対応することを確認する。
            listing = subprocess.check_output(
                [str(exe), "--list", "--format", "terse"], cwd=cwd, env=env, encoding="utf-8"
            )
            names = [line.removesuffix(": test") for line in listing.splitlines() if line.endswith(": test")]
            missing = [f for f in args.filter if not f or not any(f in name for name in names)]
            if missing:
                parser.error("該当する試験がありません " + ", ".join(missing))
        return subprocess.run([str(exe), "--color", "never", f"--test-threads={args.threads}", *args.filter],
                              cwd=cwd, env=env).returncode


if __name__ == "__main__":
    sys.exit(main())
