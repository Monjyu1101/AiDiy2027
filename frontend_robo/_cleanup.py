"""Tiny:bit と PieCar の専用作業環境だけを削除する。"""
import argparse
import shutil
import sys

sys.dont_write_bytecode = True
from _robo_messages import error, header, info, ok
from esp32dev.tools import cleanup as cleanup_esp32dev
from _robo_targets import 対象引数, 対象確認, 選択処理, cleanup_piecar, cleanup_piecar_direct
from _setup import 製品, 環境, 専用か確認, 停止を確認, 所有印
import _robo_launcher as launcher


def cleanup():
    if not 環境.exists():
        launcher.remove(製品, "aidiy_tinybit")
        info("削除する専用環境はありません。")
        return
    専用か確認()
    停止を確認()
    info(f"専用環境と一時ビルドを削除します: {環境}")
    # ファイル使用中などで中断したときも所有印を残し、再試行できるようにする。
    # PieCar と同じく、1 件でもリンクがあれば削除を始める前に止める。
    候補 = [対象 for 対象 in 環境.iterdir() if 対象 != 所有印]
    for 対象 in 候補:
        if 対象.resolve().parent != 環境 or 対象.is_symlink():
            raise ValueError("専用環境の外部を参照するリンクを確認してください。")
    for 対象 in 候補:
        if 対象.is_dir():
            shutil.rmtree(対象)
        else:
            対象.unlink()
    所有印.unlink()
    環境.rmdir()
    launcher.remove(製品, "aidiy_tinybit")
    ok("資料と転送用の .hex は残しています。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    args = parser.parse_args()
    header("Robo (Tiny:bit / PieCar / ESP32 Dev) クリーンアップ")
    target = args.target or ("all" if args.auto else 対象確認("クリーンアップ"))
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    try:
        選択処理(target, cleanup, cleanup_piecar, cleanup_piecar_direct, cleanup_esp32dev)
    except ValueError as 例外:
        error(f"クリーンアップに失敗しました: {例外}")
        sys.exit(1)
    ok("Robo クリーンアップが完了しました。")
