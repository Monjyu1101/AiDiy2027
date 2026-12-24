import subprocess
from tools import cleanup
from _robo_messages import error, header

if __name__ == "__main__":
    header("esp32dsp クリーンアップ")
    try:
        cleanup()
    except (OSError, ValueError, subprocess.CalledProcessError) as problem:
        error(str(problem))
        raise SystemExit(1) from None
