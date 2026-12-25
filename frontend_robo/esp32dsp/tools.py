"""esp32dsp 専用のセットアップ・成果物生成。USB書き込みは行わない。"""
import contextlib
import hashlib
import json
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

PROGRAM = "aidiy_esp32dsp"
OWNER = PROGRAM + "_v1"


def checked(path):
    if os.path.lexists(path) and (path.is_symlink() or path.resolve() != path):
        raise ValueError("リンク先には書き込み・削除を行いません: " + str(path))
    return path


@contextlib.contextmanager
def workspace(root, create=False, *, allow_running=False):
    checked(root)
    lock = checked(root / ".esp32dsp.lock")
    try:
        lock.mkdir()
    except FileExistsError:
        raise ValueError("esp32dsp の別の処理が実行中です。") from None
    try:
        work = checked(root / ".esp32dsp")
        if not allow_running:
            electron.check_closed(work, "esp32dsp")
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
            electron.check_closed(work, "esp32dsp")
            cache.begin()
            electron.install_runtime(work, "esp32dsp", "aidiy-esp32dsp-runtime")
        if sys.platform == "win32":
            setup_usb(work)
        launcher.install(root, PROGRAM)
        if not reused:
            cache.save()
        info("Windowsではリモコンの「プログラム転送」からUSB書き込みができます。セットアップ中は書き込みません。")


def setup_usb(work):
    """転送に必要なPythonは本製品の専用環境内に用意する。"""
    venv = checked(work / "venv")
    python = checked(venv / "Scripts" / "python.exe")
    if not python.is_file():
        subprocess.run([sys.executable, "-I", "-m", "venv", str(venv)], check=True)
    verify = [str(python), "-I", "-B", "-c",
              "import esptool,serial,sys;sys.exit((esptool.__version__,serial.VERSION)!=('5.3.1','3.5'))"]
    if subprocess.run(verify, stderr=subprocess.DEVNULL).returncode:
        subprocess.run([str(python), "-I", "-m", "pip", "--isolated", "install",
                        "--disable-pip-version-check", "--no-input", "esptool==5.3.1", "pyserial==3.5"], check=True)
        subprocess.run(verify, check=True)


def firmware_font(root):
    """ビルドに使う同梱字形表と、その照合値を持つファイル。"""
    manifest = root / PROGRAM / "firmware/fonts.json"
    font = json.loads(manifest.read_text(encoding="utf-8"))
    bitmap = checked(root.parent / "fonts" / font["bitmap"])
    if (not bitmap.is_file() or bitmap.stat().st_size > 0x300000
            or hashlib.sha256(bitmap.read_bytes()).hexdigest() != font["sha256"]):
        raise ValueError("同梱字形表が見つからないか、SHA-256が一致しません。frontend_robo/fonts を確認してください。")
    return manifest, bitmap


def build(root=ROOT, *, optional=False):
    with workspace(root, allow_running=True) as work:
        arduino = checked(work / "arduino")
        local_cli = checked(arduino / "bin" / "arduino-cli.exe")
        config = checked(arduino / "arduino-cli.yaml")
        local = sys.platform == "win32" and local_cli.is_file() and config.is_file()
        cli = str(local_cli) if local else shutil.which("arduino-cli")
        if not cli:
            message = "Arduino CLI が見つかりません。TFT_eSPI の設定は 0_hardware/README.md を参照してください。"
            if optional:
                info("esp32dsp ファームウェアのビルドをスキップ: " + message)
                return
            raise ValueError(message)
        if not work.is_dir():
            raise ValueError("先に python _setup.py --target esp32dsp を実行してください。")
        sketch = root / PROGRAM / "firmware/esp32dsp"
        output = checked(work / "firmware")
        font_manifest, bitmap = firmware_font(root)
        settings = ["--config-file", str(config), "--build-path", str(checked(arduino / "build")), "--jobs", "3"] if local else []
        command = [cli, "compile", *settings, "--fqbn", "esp32:esp32:esp32:PartitionScheme=huge_app",
                   "--build-property", f'compiler.S.extra_flags="-Wa,-I{bitmap.parent.as_posix()}"',
                   "--output-dir", str(output), str(sketch)]
        electron._shared_setup()
        from _build_reuse import BuildReuse
        sources = (Path(__file__), sketch, Path(cli).resolve(), font_manifest, bitmap)
        if config.is_file():
            sources += (config,)
        objects = tuple(output / ("esp32dsp.ino" + ext)
                        for ext in (".bin", ".bootloader.bin", ".partitions.bin"))
        cache = BuildReuse(work / ".aidiy-build-firmware.json", sources=sources, outputs=objects,
                           dated_outputs=objects[:1], options=command[2:])
        if cache.ready():
            warn("ソース変更無し、既存の esp32dsp ファームウェアを再利用します。")
            return
        electron.check_closed(work, "esp32dsp")
        cache.begin()
        info("実行中: " + subprocess.list2cmdline(command))
        subprocess.run(command, cwd=root, check=True)
        if not (output / "esp32dsp.ino.bin").is_file():
            raise ValueError("本体用バイナリが生成されませんでした。")
        cache.save()
        ok(f"本体用ファームウェア: {output}")
        info("リモコン用の配布ZIPを更新する場合は esp32dsp で python usb_transfer.py package を実行してください。")


def cleanup(root=ROOT):
    with workspace(root) as work:
        if work.exists():
            for child in work.iterdir():
                checked(child)
            shutil.rmtree(work)
        launcher.remove(root, PROGRAM)
        ok("esp32dsp の専用環境を削除しました。メーカー設定・Arduinoの共通環境は保持します。")
