"""Tiny:bit 専用の生成物だけを削除する。配布ファイル・資料・ソースは残す。"""
import shutil
import sys

sys.dont_write_bytecode = True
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
    try:
        cleanup()
    except (OSError, ValueError) as 例外:
        sys.exit(f"クリーンアップを中止しました。{例外}")
