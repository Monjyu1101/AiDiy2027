"""Robo のコマンド表示と対象選択。実行する機種の tools だけを読み込む。"""
import argparse
from importlib import import_module
import os
from pathlib import Path
import subprocess
import sys

ROBO = Path(__file__).resolve().parents[1]
機種名 = {"tinybit": "Tiny:bit", "piecar": "PieCar", "esp32dsp": "esp32dsp"}
操作名 = {"setup": "セットアップ", "build": "ビルド", "cleanup": "クリーンアップ"}
ERRORS = (ImportError, OSError, ValueError, subprocess.CalledProcessError)
ROBO_TITLE = "Robo (" + " / ".join(機種名.values()) + ")"
USB_PROGRAM_INFO = "Windowsでは「プログラム転送」からUSB書き込みができます。"


def _write(message, color, stream=None):
    stream = sys.stdout if stream is None else stream
    if stream.isatty() and "NO_COLOR" not in os.environ:
        message = f"\033[{color}m{message}\033[0m"
    print(message, file=stream, flush=True)


def header(message):
    print(flush=True)
    for line in ("=" * 60, message, "=" * 60):
        _write(line, 97)
    print(flush=True)


def info(message):
    _write(f"[INFO] {message}", 92)


def ok(message):
    _write(f"[OK] {message}", 94)


def warn(message):
    _write(f"[WARN] {message}", 93)


def error(message):
    _write(f"[NG] {message}", 91, sys.stderr)


def _機種を読み込む(name):
    # 別の配置先の環境を操作しない。未配置時も同名の外部パッケージへは進まない。
    source = ROBO / name / "tools.py"
    if source.resolve() != source or source.is_symlink():
        raise ValueError(f"機種の作業場所にリンクがあります: {source}")
    if not source.is_file():
        raise ValueError(f"機種の処理が見つかりません: {source}")
    tools = import_module(f"{name}.tools")
    if Path(tools.__file__).resolve() != source:
        raise ValueError(f"機種の処理を別の場所から読み込んでいます: {name}")
    return tools


def 対象引数(parser):
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--target", choices=("all", *機種名),
                         help="確認を省略して対象を指定")
    options.add_argument("--auto", action="store_true", help="確認を省略して全対象を実行")


def 確認入力(prompt, choices, default):
    while True:
        try:
            answer = input(prompt).strip().lower()
        except EOFError:
            return None
        if not answer:
            return default
        if answer in choices:
            return answer
        info("表示されている選択肢を入力してください。")


def 対象一覧(target):
    if target == "all":
        return tuple(機種名)
    return (target,) if isinstance(target, str) else tuple(target or ())


def 対象確認(operation, *, default="n", candidates="all"):
    choices = "y/n/[a]auto" if default == "a" else "y/[n]/a(auto)"
    mode = 確認入力(f"{operation}しますか？ {choices} ? ", ("y", "n", "a"), default)
    if mode == "a":
        return candidates
    if mode != "y":
        return None
    if isinstance(candidates, str) and candidates != "all":
        return candidates
    selected = []
    for name in 対象一覧(candidates):
        choice = 確認入力(f"{機種名[name]} [Y]/n ? ", ("y", "n"), "y")
        if choice is None:
            return None
        if choice == "y":
            selected.append(name)
    if len(selected) == len(機種名):
        return "all"
    return selected[0] if len(selected) == 1 else tuple(selected) or None


def ビルド確認(target):
    outputs = {"tinybit": "HEX", "piecar": "起動用 SD イメージ", "esp32dsp": "ファームウェア"}
    choices = "、".join(f"{機種名[name]}（{outputs[name]}）" for name in 対象一覧(target))
    info(f"ビルド対象は {choices} です。実機や SD カードには書き込みません。")
    return 対象確認("ビルド", default="a", candidates=target)


def 選択処理(target, action, **options):
    """未選択の機種に依存せず、失敗した場合も残りの対象を処理する。"""
    operation = 操作名[action]
    failures = []
    selected = 対象一覧(target)
    for name, label in 機種名.items():
        if name not in selected:
            continue
        if action == "cleanup":
            info("対象: " + label)
        else:
            header(f"{label} {operation}")
        info(f"作業ディレクトリ: {ROBO / name}")
        try:
            tools = _機種を読み込む(name)
            getattr(tools, action)(**options.get(name, {}))
        except ERRORS as exc:
            if action == "cleanup":
                failures.append(f"{name}: {exc}")
                continue
            if isinstance(exc, subprocess.CalledProcessError):
                cmd = exc.cmd
                program = Path(str(cmd[0] if isinstance(cmd, (list, tuple)) else cmd)).name
                detail = f"{program} が異常終了しました（終了コード {exc.returncode}）。「{label} {operation}」の出力を確認してください。"
            else:
                detail = str(exc)
            error(f"{label}: {detail}")
            if action == "build":
                lines = [line.strip() for line in detail.splitlines() if line.strip()]
                summary = " ".join(lines[:2]) or "原因は製品別ログを確認してください。"
                if len(summary) > 240:
                    summary = summary[:239] + "…"
                failures.append(f"{label}: {summary}")
            else:
                failures.append(name)
    if failures:
        raise ValueError(("\n" if action == "build" else " / ").join(failures))


def 単独実行(name, action, *, parser=None):
    """各機種のフォルダからは、その機種だけを処理する。"""
    label = 機種名[name]
    operation = 操作名[action]
    parser = parser or argparse.ArgumentParser(description=f"{label} {operation}")
    args = parser.parse_args()
    header(f"{label} {operation}")
    build_target = action == "setup" and ビルド確認(name)
    try:
        tools = _機種を読み込む(name)
        getattr(tools, action)(**vars(args))
        if build_target:
            header(f"{label} ビルド")
            tools.build()
    except ERRORS as exc:
        error(str(exc))
        raise SystemExit(1) from None
    ok("完了しました。")
