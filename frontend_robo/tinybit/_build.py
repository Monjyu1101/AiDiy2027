import argparse
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parents[1].resolve()))
from desktop.cli import 単独実行


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Tiny:bit の HEX を生成する。実機には書き込まない。")
    parser.add_argument("--apply", dest="反映", action="store_true", help="転送用 HEX と照合値を更新")
    単独実行("tinybit", "build", parser=parser)
