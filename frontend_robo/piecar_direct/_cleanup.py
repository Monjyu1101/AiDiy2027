"""piecar_direct の専用環境を操作する。"""
import argparse
from pathlib import Path
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _robo_messages import header, info, ok, error
from _robo_targets import cleanup_piecar_direct, ERRORS

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    header("piecar_direct cleanup")
    try:
        cleanup_piecar_direct()
    except ERRORS as exc:
        error(str(exc))
        sys.exit(1)
    ok("完了しました。")
