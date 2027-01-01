import subprocess
from tools import build, setup
from _robo_messages import error, header
from _robo_targets import ビルド確認

if __name__ == "__main__":
    header("esp32dsp セットアップ")
    build_target = ビルド確認("esp32dsp")
    try:
        setup()
        if build_target:
            header("esp32dsp ビルド")
            build()
    except (OSError, ValueError, subprocess.CalledProcessError) as problem:
        error(str(problem))
        raise SystemExit(1) from None
