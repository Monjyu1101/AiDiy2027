"""esp32dsp 専用のセットアップ・成果物生成。USB書き込みは行わない。"""
import contextlib
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
ROBO = ROOT.parent
if str(ROBO) not in sys.path:
    sys.path.insert(0, str(ROBO))

import _robo_electron as electron
import _robo_launcher as launcher
from _robo_messages import USB_PROGRAM_INFO, info, ok, warn
from _robo_targets import remove_owned_workspace, workspace_lock
from esp32dsp import font_pack, usb_transfer

PROGRAM = "aidiy_esp32dsp"
OWNER = PROGRAM + "_v1"
BINARY_FILES = ("esp32dsp.ino.bin", "esp32dsp.ino.bootloader.bin",
                "esp32dsp.ino.partitions.bin", "esp32dsp.ino.merged.bin")


def checked(path):
    if os.path.lexists(path) and (path.is_symlink() or path.resolve() != path):
        raise ValueError("リンク先には書き込み・削除を行いません: " + str(path))
    return path


@contextlib.contextmanager
def workspace(root, create=False):
    checked(root)
    with workspace_lock(root / ".esp32dsp.lock", "esp32dsp"):
        work = checked(root / ".esp32dsp")
        if not work.exists() and create:
            work.mkdir()
            (work / ".owner").write_text(OWNER, encoding="utf-8")
        if work.exists():
            marker = checked(work / ".owner")
            if not work.is_dir() or not marker.is_file() or marker.read_text(encoding="utf-8") != OWNER:
                raise ValueError("所有印のない環境は変更しません。")
        yield work


def setup(root=ROOT):
    with workspace(root, create=True) as work:
        cache, _ = electron.setup_reuse(root, work)
        reused = cache.ready()
        if reused:
            warn("ソース変更なし。Electron を再利用し、USB 転送環境と起動コマンドを確認します。")
        else:
            electron.check_closed(work, "esp32dsp")
            cache.begin()
            electron.install_runtime(work, "esp32dsp", "aidiy-esp32dsp-runtime")
        if sys.platform == "win32":
            setup_usb(work)
        launcher.install(root, PROGRAM)
        if not reused:
            cache.save()
        info(USB_PROGRAM_INFO)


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


def firmware_assets_changed(previous, assets):
    # アセンブラの .incbin は Arduino CLI の依存一覧に入らない。
    # 前回の本体イメージに今回の素材がない場合は、古いオブジェクトの再利用を避ける。
    if not previous.is_file():
        return False
    image = previous.read_bytes()
    return any(asset.read_bytes() not in image for asset in assets)


def publish_firmware(build_dir, output, source):
    """Arduino の作業領域から検証済みの成果物だけを bin に配置する。"""
    if output.resolve() != output:
        raise ValueError(f"ファームウェアの出力先がリンクです: {output}")
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as tmp:
        stage = Path(tmp)
        for name in BINARY_FILES:
            shutil.copyfile(checked(build_dir / name), stage / name)
        try:
            parts = usb_transfer.firmware_parts(stage, extract_boot_app=True)
        except usb_transfer.Problem as exc:
            raise ValueError(str(exc)) from exc
        manifest = usb_transfer.firmware_manifest(parts)
        if source != manifest["source"]:
            raise ValueError("ビルド中にソースが変更されました。再ビルドしてください。")
        (stage / "boot_app0.bin").write_bytes(dict(parts)[0xe000])
        for name in ("esp32dsp.ino.elf", "esp32dsp.ino.map", "partitions.csv", "sdkconfig",
                     "flash_args", "build.options.json"):
            src = checked(build_dir / name)
            if src.is_file():
                shutil.copyfile(src, stage / name)
        # 全ファイルの配置後に照合情報を更新する。途中で中断した場合は ZIP 作成時の照合で止める。
        files = [(file, checked(output / file.name)) for file in stage.iterdir()]
        destination = checked(output / usb_transfer.BUILD_MANIFEST)
        receipt = stage / usb_transfer.BUILD_MANIFEST
        receipt.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        for file, target in files:
            file.replace(target)
        receipt.replace(destination)


def build(root=ROOT, *, optional=False):
    with workspace(root) as work:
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
        output = checked(usb_transfer.BUILD)
        build_dir = checked(arduino / "build")
        font_manifest, bitmap = firmware_font(root)
        packed = checked(work / "esp32dsp-jp-z1.bin")
        raw = bitmap.read_bytes()
        data = font_pack.pack(raw)
        font_pack.check_image(data, raw)
        if not packed.is_file() or packed.read_bytes() != data:
            packed.write_bytes(data)
        detector = checked(sketch.parent / "assets/facefinder.bin")
        if hashlib.sha256(detector.read_bytes()).hexdigest() != "d8014993e7298c7b1865d1f8b855d6dbf4ec5c808bf879e2091ab6837abf90cd":
            raise ValueError("顔検出用のデータを確認できません。")
        logo = checked(sketch.parent / "assets/AiDiy_6464.rgb565")
        ui_font = checked(sketch.parent / "assets/ui-font-v1.bin")
        if not logo.is_file() or logo.stat().st_size != 64 * 64 * 2:
            raise ValueError("待受アイコンは64×64のRGB565画像が必要です。")
        if not ui_font.is_file() or not ui_font.read_bytes().startswith(b"UIA1"):
            raise ValueError("待受・タッチ画面用の字形表がありません。")
        settings = ["--config-file", str(config), "--jobs", "3"] if local else []
        # --output-dir は ESP32 の savehex フックも呼び、スケッチ直下に build/ を作る。
        command = [cli, "compile", *settings, "--fqbn", "esp32:esp32:esp32:PartitionScheme=huge_app",
                   "--build-property", f'compiler.S.extra_flags="-Wa,-I{packed.parent.as_posix()},-I{logo.parent.as_posix()}"',
                   "--build-path", str(build_dir), "--export-binaries=false", str(sketch)]
        electron._shared_setup()
        from _build_reuse import BuildReuse
        sources = (Path(__file__), Path(font_pack.__file__), Path(usb_transfer.__file__), sketch, Path(cli).resolve(), font_manifest,
                   bitmap, packed, logo, ui_font, detector)
        if config.is_file():
            sources += (config,)
        objects = tuple(output / name for name in (*BINARY_FILES, "boot_app0.bin", usb_transfer.BUILD_MANIFEST))
        cache = BuildReuse(work / ".aidiy-build-firmware.json", sources=sources, outputs=objects,
                           dated_outputs=objects[:1], options=command[2:])
        if cache.ready():
            warn("ソース変更無し、既存の esp32dsp ファームウェアを再利用します。")
            return
        electron.check_closed(work, "esp32dsp")
        cache.begin()
        source = usb_transfer.source_id()
        if firmware_assets_changed(checked(build_dir / BINARY_FILES[0]), (packed, logo, ui_font, detector)):
            command.insert(2, "--clean")
        info("実行中: " + subprocess.list2cmdline(command))
        subprocess.run(command, cwd=root, check=True)
        publish_firmware(build_dir, output, source)
        cache.save()
        ok(f"本体用ファームウェア: {output}")
        info("リモコン用の配布ZIPを更新する場合は esp32dsp で python usb_transfer.py package を実行してください。")


def cleanup(root=ROOT):
    with workspace(root) as work:
        if work.exists():
            remove_owned_workspace(work, "esp32dsp")
        launcher.remove(root, PROGRAM)
        ok("esp32dsp の専用環境を片付けました。生成済みファームウェア・メーカー設定・Arduinoの共通環境は保持します。")
