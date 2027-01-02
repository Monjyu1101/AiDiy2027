from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parents[1].resolve()))
from desktop.cli import 単独実行


if __name__ == "__main__":
    単独実行("esp32dsp", "cleanup")
