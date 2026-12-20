"""Tiny:bit と PieCar の専用作業環境だけを削除する。"""
import argparse
import shutil
import sys

sys.dont_write_bytecode = True
from _robo_targets import 対象引数, 選択処理, cleanup_piecar
from _setup import 環境, 専用か確認, 停止を確認, 所有印


def cleanup():
    if not 環境.exists():
        print("削除する専用環境はありません。")
        return
    専用か確認()
    停止を確認()
    print(f"専用環境と一時ビルドを削除します。{環境}")
    # ファイル使用中などで中断したときも所有印を残し、再試行できるようにする。
    for 対象 in 環境.iterdir():
        if 対象 == 所有印:
            continue
        if 対象.resolve().parent != 環境 or 対象.is_symlink():
            raise ValueError("専用環境の外部を参照するリンクを確認してください。")
        if 対象.is_dir():
            shutil.rmtree(対象)
        else:
            対象.unlink()
    所有印.unlink()
    環境.rmdir()
    print("完了しました。資料と転送用の .hex は残しています。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    args = parser.parse_args()
    try:
        選択処理(args.target or "all", cleanup, cleanup_piecar)
    except ValueError as 例外:
        sys.exit(f"クリーンアップを中止しました。{例外}")
