"""Robo の選択したリモコンを停止し、専用作業環境とランチャーを削除する。"""
import argparse
import sys

sys.dont_write_bytecode = True
from _robo_messages import ROBO_TITLE, error, header, info, ok
from esp32dsp.tools import cleanup as cleanup_esp32dsp
from _robo_targets import 対象引数, 対象確認, 選択処理, cleanup_piecar, remove_owned_workspace
from _setup import 製品, 環境, 専用か確認
import _robo_launcher as launcher


def cleanup():
    if not 環境.exists():
        launcher.remove(製品, "aidiy_tinybit")
        info("削除する専用環境はありません。")
        return
    専用か確認()
    remove_owned_workspace(環境, "Tiny:bit")
    launcher.remove(製品, "aidiy_tinybit")
    ok("資料と転送用の .hex は残しています。")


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
        選択処理(target, cleanup, cleanup_piecar, cleanup_esp32dsp)
    except ValueError as 例外:
        error(f"クリーンアップに失敗しました: {例外}")
        sys.exit(1)
    ok("Robo クリーンアップが完了しました。")
