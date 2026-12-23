"""ESP32 Dev 専用のセットアップ・成果物生成。USB書き込みは行わない。"""
import contextlib
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
ROBO = ROOT.parent
if str(ROBO) not in sys.path:
    sys.path.insert(0, str(ROBO))

import _robo_electron as electron
import _robo_launcher as launcher
from _robo_messages import info, ok, warn

PROGRAM = "aidiy_esp32dev"
OWNER = PROGRAM + "_v1"


def checked(path):
    if os.path.lexists(path) and (path.is_symlink() or path.resolve() != path):
        raise ValueError("リンク先には書き込み・削除を行いません: " + str(path))
    return path


@contextlib.contextmanager
def workspace(root, create=False, *, allow_running=False):
    checked(root)
    lock = checked(root / ".esp32dev.lock")
    try:
        lock.mkdir()
    except FileExistsError:
        raise ValueError("ESP32 Dev の別の処理が実行中です。") from None
    try:
        work = checked(root / ".esp32dev")
        if not allow_running:
            electron.check_closed(work, "ESP32 Dev")
        if not work.exists() and create:
            work.mkdir()
            (work / ".owner").write_text(OWNER, encoding="utf-8")
        if work.exists():
            marker = checked(work / ".owner")
            if not work.is_dir() or not marker.is_file() or marker.read_text(encoding="utf-8") != OWNER:
                raise ValueError("所有印のない環境は変更しません。")
        yield work
    finally:
        lock.rmdir()


def setup(root=ROOT):
    with workspace(root, create=True, allow_running=True) as work:
        cache, message = electron.setup_reuse(root, work)
        reused = cache.ready()
        if reused:
            warn(message)
        else:
            electron.check_closed(work, "ESP32 Dev")
            cache.begin()
            electron.install_runtime(work, "ESP32 Dev", "aidiy-esp32dev-runtime")
        launcher.install(root, PROGRAM)
        if not reused:
            cache.save()
        info("本体用のArduino環境はREADMEを参照してください。USB書き込みは行いません。")


def build(root=ROOT, *, optional=False):
    with workspace(root) as work:
        cli = shutil.which("arduino-cli")
        if not cli:
            message = "Arduino CLI とideaspark付属のTFT設定が必要です。READMEを参照してください。"
            if optional:
                info("ESP32 Dev ファームウェアのビルドをスキップ: " + message)
                return
            raise ValueError(message)
        if not work.is_dir():
            raise ValueError("先に python _setup.py --target esp32dev を実行してください。")
        sketch = root / PROGRAM / "firmware/esp32dev"
        output = checked(work / "firmware")
        command = [cli, "compile", "--fqbn", "esp32:esp32:esp32:PartitionScheme=huge_app",
                   "--output-dir", str(output), str(sketch)]
        info("実行中: " + subprocess.list2cmdline(command))
        subprocess.run(command, cwd=root, check=True)
        if not (output / "esp32dev.ino.bin").is_file():
            raise ValueError("本体用バイナリが生成されませんでした。")
        ok(f"本体用ファームウェア: {output}")


def cleanup(root=ROOT):
    with workspace(root) as work:
        if work.exists():
            for child in work.iterdir():
                checked(child)
            shutil.rmtree(work)
        launcher.remove(root, PROGRAM)
        ok("ESP32 Dev の専用環境を削除しました。メーカー設定・Arduinoの共通環境は保持します。")
