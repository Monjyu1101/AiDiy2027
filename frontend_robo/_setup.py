"""Robo の専用環境を準備する。引数なしでは、続けてビルドする機種も最初に選べる。"""
import argparse
import sys

sys.dont_write_bytecode = True
from desktop.cli import ROBO_TITLE, error, header, info, ok, warn, 対象引数, 対象確認, ビルド確認, 選択処理


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    args = parser.parse_args()
    header(f"{ROBO_TITLE} セットアップ")
    target = args.target or ("all" if args.auto else 対象確認("セットアップ", default="a"))
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    build_target = None if args.target or args.auto else ビルド確認(target)
    try:
        選択処理(target, "setup")
    except ValueError as 例外:
        error(f"セットアップに失敗しました: {例外}")
        if build_target:
            warn("セットアップに失敗したため、ビルドを見送ります。")
        sys.exit(1)
    ok("Robo セットアップが完了しました。")
    if build_target:
        from _build import ビルド実行
        header(f"{ROBO_TITLE} ビルド")
        if not ビルド実行(build_target):
            sys.exit(1)
