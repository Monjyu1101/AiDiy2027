"""AiDiy のセットアップ系と共通の見出し・メッセージ表記。"""
import os
import sys

ROBO_TITLE = "Robo (Tiny:bit / PieCar-BT / PieCar-Direct / esp32dsp)"
USB_PROGRAM_INFO = "Windowsでは「プログラム転送」からUSB書き込みができます。"


def _write(message, color, stream=None):
    stream = sys.stdout if stream is None else stream
    if stream.isatty() and "NO_COLOR" not in os.environ:
        message = f"\033[{color}m{message}\033[0m"
    print(message, file=stream, flush=True)


def header(message):
    print(flush=True)
    for line in ("=" * 60, message, "=" * 60):
        _write(line, 97)
    print(flush=True)


def info(message):
    _write(f"[INFO] {message}", 92)


def ok(message):
    _write(f"[OK] {message}", 94)


def warn(message):
    _write(f"[WARN] {message}", 93)


def error(message):
    _write(f"[NG] {message}", 91, sys.stderr)
