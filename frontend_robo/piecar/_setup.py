"""piecar の専用環境を操作する。"""
import argparse
from pathlib import Path
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _robo_messages import header, ok, error
from _robo_targets import setup_piecar, build_piecar, ビルド確認, ERRORS

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    header("PieCar セットアップ")
    build_target = ビルド確認("piecar")
    try:
        setup_piecar()
        if build_target:
            header("PieCar ビルド")
            build_piecar()
    except ERRORS as exc:
        error(str(exc))
        sys.exit(1)
    ok("完了しました。")
