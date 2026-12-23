import subprocess
from tools import build
from _robo_messages import error, header

if __name__ == "__main__":
    header("ESP32 Dev ビルド")
    try:
        build()
    except (OSError, ValueError, subprocess.CalledProcessError) as problem:
        error(str(problem))
        raise SystemExit(1) from None
