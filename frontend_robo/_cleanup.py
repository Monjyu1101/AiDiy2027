"""Robo の選択したリモコンを停止し、専用作業環境とランチャーを削除する。"""
import argparse
import sys

sys.dont_write_bytecode = True
from desktop.cli import ROBO_TITLE, error, header, info, ok, 対象引数, 対象確認, 選択処理


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    args = parser.parse_args()
    header(f"{ROBO_TITLE} クリーンアップ")
    if not args.target and not args.auto:
        info("選択した機種のリモコンを強制終了します。実機を使用中の場合は先に停止・切断してください。")
    target = args.target or ("all" if args.auto else 対象確認("クリーンアップ"))
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    try:
        選択処理(target, "cleanup")
    except ValueError as 例外:
        error(f"クリーンアップに失敗しました: {例外}")
        sys.exit(1)
    ok("Robo クリーンアップが完了しました。")
