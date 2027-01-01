# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""ideaspark ESP32 2.8 Touch のUSB転送。全体バックアップは独立した操作。"""
import argparse
import contextlib
import ctypes
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
import time
import zipfile
import zlib

ROOT = Path(__file__).resolve().parent
SKETCH = ROOT / "aidiy_esp32dsp/firmware/esp32dsp"
BOOT_LOGO = SKETCH.parent / "assets/AiDiy_6464.rgb565"
UI_FONT = SKETCH.parent / "assets/ui-font-v1.bin"
FACE_MODEL = SKETCH.parent / "assets/facefinder.bin"
BUILD = Path.home() / ".aidiy/bin/esp32dsp"
BUILD_MANIFEST = "esp32dsp.manifest.json"
PACKAGE = ROOT / "3_プログラムガイド/esp32dsp-USB.zip"
BACKUPS = Path.home() / ".aidiy/frontend_robo/esp32dsp/backups"
BLOCK = 128 * 1024
READ_RETRIES = 3
APP_PROBE = 4096
# ESP32 Dev Module / Huge APP。NVS・SPIFFSと先頭4KBには書かない。
PARTS = (
    (0x1000, "esp32dsp.ino.bootloader.bin", 0x7000),
    (0x8000, "esp32dsp.ino.partitions.bin", 0x1000),
    (0xe000, "boot_app0.bin", 0x2000),
    (0x10000, "esp32dsp.ino.bin", 0x300000),
)
NOTICES = {
    "licenses/Arduino-ESP32/LICENSE.md": PACKAGE.parent / "ライセンス/Arduino-ESP32/LICENSE.md",
    "licenses/NimBLE-Arduino/LICENSE": PACKAGE.parent / "ライセンス/NimBLE-Arduino/LICENSE",
    "licenses/NimBLE-Arduino/NOTICE": PACKAGE.parent / "ライセンス/NimBLE-Arduino/NOTICE",
    "licenses/TFT_eSPI/license.txt": PACKAGE.parent / "ライセンス/TFT_eSPI/license.txt",
    "licenses/JPEGDEC/LICENSE": PACKAGE.parent / "ライセンス/JPEGDEC/LICENSE",
    "licenses/pico/LICENSE": PACKAGE.parent / "ライセンス/pico/LICENSE",
    **{f"licenses/fonts/{name}-OFL.txt": ROOT.parent / "fonts" / f"{name}-OFL.txt"
       for name in ("BIZUDGothic-Bold", "BIZUDMincho-Regular", "ZenMaruGothic-Bold")},
}


class Problem(Exception):
    pass


class ReadInterrupted(Problem):
    """フラッシュを変更する前に、読み出し自体が通信エラーで止まった。"""


def report(**data):
    print(json.dumps(data, ensure_ascii=False), file=sys.__stdout__, flush=True)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def source_id():
    files = [p for p in SKETCH.rglob("*") if p.suffix in {".h", ".ino", ".S", ".cpp", ".inl"}]
    files.extend([SKETCH.parent / "fonts.json", ROOT / "font_pack.py"])
    sources = [p.read_bytes().replace(b"\r\n", b"\n") for p in sorted(files, key=lambda p: p.relative_to(ROOT).as_posix())]
    # RGB565の画素値は改行変換しない。
    return digest(b"\0".join([*sources, BOOT_LOGO.read_bytes(), UI_FONT.read_bytes(), FACE_MODEL.read_bytes()]))


def ports():
    from serial.tools import list_ports
    # 付属基板のCH340。仮想COM、他製品、BluetoothのCOMを開かない。
    return sorted(p.device for p in list_ports.comports()
                  if (p.vid, p.pid) == (0x1A86, 0x7523) and
                  (os.name != "nt" or re.fullmatch(r"COM[1-9][0-9]*", p.device)))


def usb_status():
    if os.name == "nt":
        # 現在接続中の機器だけを照会。識別子や他の機器名は出力しない。
        cfg = ctypes.windll.cfgmgr32
        count = ctypes.c_ulong()
        if cfg.CM_Get_Device_ID_List_SizeW(ctypes.byref(count), None, 0x100) == 0:
            buf = ctypes.create_unicode_buffer(count.value)
            if cfg.CM_Get_Device_ID_ListW(None, buf, count.value, 0x100) == 0:
                ids = buf[:].upper().split("\0")
                if any(i.startswith("USB\\VID_1A86&PID_7523\\") for i in ids):
                    return "COM未割り当て", "CH340を検出しました。COMポートとドライバーを確認してください。"
                for device in ids:
                    if not device.startswith("USB\\VID_0000&PID_0002\\"):
                        continue
                    node, status, code = ctypes.c_ulong(), ctypes.c_ulong(), ctypes.c_ulong()
                    if (cfg.CM_Locate_DevNodeW(ctypes.byref(node), device, 0) == 0
                            and cfg.CM_Get_DevNode_Status(ctypes.byref(status), ctypes.byref(code), node, 0) == 0
                            and code.value == 43):
                        return "認識エラー 43", "識別できないUSB機器があります。ケーブル・端子の確認方法は「使い方」へ。"
    return "未検出", "本体をデータ通信対応のUSBケーブルでPCに接続してください。"


def verify_parts(parts):
    if [addr for addr, _ in parts] != [addr for addr, _, _ in PARTS]:
        raise Problem("書き込み先のアドレスを確認できません。")
    for (_, _, limit), (_, data) in zip(PARTS, parts):
        if not 0 < len(data) <= limit:
            raise Problem("転送ファイルのサイズが不正です。")
    boot, table, ota, app = (data for _, data in parts)
    logo = BOOT_LOGO.read_bytes()
    if len(logo) != 64 * 64 * 2 or logo not in app:
        raise Problem("本体用プログラムと待受アイコンが一致しません。再ビルドしてください。")
    ui_font = UI_FONT.read_bytes()
    if not ui_font.startswith(b"UIA1") or ui_font not in app:
        raise Problem("本体用プログラムと待受・タッチ画面の字形表が一致しません。再ビルドしてください。")
    model = FACE_MODEL.read_bytes()
    if digest(model) != "d8014993e7298c7b1865d1f8b855d6dbf4ec5c808bf879e2091ab6837abf90cd" or model not in app:
        raise Problem("本体用プログラムと顔検出データが一致しません。再ビルドしてください。")
    if b"84f434a0-7a7d-4bcf-b5b4-fd0d1d55d604" not in app or b"gattRevision" not in app:
        raise Problem("本体用プログラムにBluetoothのログ特性または変更通知の版がありません。再ビルドしてください。")
    if (boot[:1] != b"\xe9" or app[:1] != b"\xe9" or b"AiDiy ESP32 Display" not in app
            or b"ideaspark" not in app[:APP_PROBE].lower() or b"esp3228lcd" not in app[:APP_PROBE].lower()
            or b"84f434a0-7a7d-4bcf-b5b4-fd0d1d55d601" not in app
            or len(ota) != 8192 or ota == b"\xff" * len(ota)
            or table[:2] != b"\xaaP" or table[64:76] != bytes.fromhex("aa50 0010 00000100 00003000")):
        raise Problem("ESP32用のAiDiy版とHuge APPの組み合わせを確認できません。")


def load_package(package=PACKAGE):
    if not package.is_file() or package.is_symlink():
        raise Problem("転送ファイルがありません。3_プログラムガイドを確認してください。")
    try:
        with zipfile.ZipFile(package) as z:
            expected = ["manifest.json", *(name for _, name, _ in PARTS), *NOTICES]
            if sorted(z.namelist()) != sorted(expected):
                raise ValueError()
            if z.getinfo("manifest.json").file_size > 4096:
                raise ValueError()
            for name, source in NOTICES.items():
                if z.getinfo(name).file_size > 65536 or z.read(name).replace(b"\r\n", b"\n") != source.read_bytes().replace(b"\r\n", b"\n"):
                    raise ValueError()
            meta = json.loads(z.read("manifest.json").decode("utf-8"))
            if meta["source"] != source_id():
                raise Problem("ソースと転送ファイルの版が異なります。再ビルドしてください。")
            result = []
            for address, name, limit in PARTS:
                if z.getinfo(name).file_size > limit:
                    raise ValueError()
                data = z.read(name)
                if meta["sha256"][name] != digest(data):
                    raise ValueError()
                result.append((address, data))
            verify_parts(result)
            return result
    except (KeyError, ValueError, TypeError, zipfile.BadZipFile) as exc:
        raise Problem("転送ファイルの照合に失敗しました。") from exc


def firmware_parts(output, *, extract_boot_app=False):
    # コンパイル直後は boot_app0.bin を結合版から取り出す。ZIP 作成時は全4領域を再照合する。
    merged = (output / "esp32dsp.ino.merged.bin").read_bytes()
    parts = []
    for address, name, limit in PARTS:
        if extract_boot_app and name == "boot_app0.bin":
            data = merged[address:address + limit]
        else:
            data = (output / name).read_bytes()
        if merged[address:address + len(data)] != data:
            raise Problem("結合版と個別ファイルの内容が異なります。")
        parts.append((address, data))
    verify_parts(parts)
    return parts


def firmware_manifest(parts):
    return {"source": source_id(), "sha256": {name: digest(data) for (_, name, _), (_, data) in zip(PARTS, parts)}}


def package_build(output=None, package=PACKAGE):
    output = BUILD if output is None else output
    # bin は配置元をまたいで共有する。別のソースで作成した成果物を現在の版として配布しない。
    try:
        saved = json.loads((output / BUILD_MANIFEST).read_text(encoding="utf-8"))
        parts = firmware_parts(output)
    except (OSError, ValueError) as exc:
        raise Problem("ビルド結果を読み込めません。python _build.py --target esp32dsp を実行してください。") from exc
    meta = firmware_manifest(parts)
    if saved != meta:
        raise Problem("ソースまたはビルド結果が変更されています。esp32dsp を再ビルドしてください。")
    font = json.loads((SKETCH.parent / "fonts.json").read_text(encoding="utf-8"))
    bitmap = (ROOT.parent / "fonts" / font["bitmap"]).read_bytes()
    if digest(bitmap) != font["sha256"]:
        raise Problem("本体とPCの日本語フォントが一致しません。セットアップと再ビルドを行ってください。")
    if __package__:
        from .font_pack import check_image
    else:
        from font_pack import check_image
    try:
        check_image(parts[-1][1], bitmap)
    except ValueError as exc:
        raise Problem(str(exc)) from exc
    with tempfile.TemporaryDirectory(dir=package.parent) as temp:
        archive = Path(temp) / package.name
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as z:
            z.writestr("manifest.json", json.dumps(meta, indent=2))
            for (_, name, _), (_, data) in zip(PARTS, parts):
                z.writestr(name, data)
            for name, source in NOTICES.items():
                z.writestr(name, source.read_bytes())
        load_package(archive)
        os.replace(archive, package)


def save_backup(data, size, directory=BACKUPS, *, stage=None):
    if not data or len(data) != size or data == data[:1] * size:
        raise Problem("フラッシュ全体を読み出せなかったため中止しました。")
    directory.mkdir(parents=True, exist_ok=True)
    dest = stage.parent if stage else Path(tempfile.mkdtemp(prefix=time.strftime("%Y%m%d-%H%M%S-"), dir=directory))
    binary = dest / "flash.bin"
    if stage:
        if stage.read_bytes() != data or binary.exists():
            raise Problem("分割バックアップの照合に失敗しました。")
        stage.rename(binary)
    else:
        with binary.open("xb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
    if binary.read_bytes() != data:
        raise Problem("バックアップの保存後の照合に失敗しました。")
    checksum = digest(data) + "  flash.bin\n"
    (dest / "flash.sha256").write_text(checksum, encoding="utf-8")
    if (dest / "flash.sha256").read_text(encoding="utf-8") != checksum:
        raise Problem("バックアップの照合値を保存できませんでした。")
    return binary


def previous_backup(directory, size):
    """前回の保存データは照合用の候補。別の基板や古いデータをそのまま流用しない。"""
    candidates = []
    for folder in directory.iterdir():
        if folder.is_symlink() or not folder.is_dir():
            continue
        for name in ("flash.bin", f"flash-{size}.partial"):
            file = folder / name
            if file.is_symlink() or not file.is_file():
                continue
            stat = file.stat()
            if BLOCK <= stat.st_size <= size:
                candidates.append((stat.st_size, stat.st_mtime_ns, file))
    for length, _, file in sorted(candidates, reverse=True):
        try:
            if file.suffix == ".partial":
                return file.read_bytes()
            checksum = file.with_suffix(".sha256")
            if length == size and not checksum.is_symlink() and checksum.stat().st_size <= 128:
                data = file.read_bytes()
                if checksum.read_text(encoding="utf-8").strip() == digest(data) + "  flash.bin":
                    return data
        except (OSError, UnicodeError):
            continue
    return b""


def read_backup(tool, esp, size, directory):
    """128 KiBずつ本体と照合し、一致した区間だけを新しい保存先に再利用。"""
    cache = previous_backup(directory, size)
    dest = Path(tempfile.mkdtemp(prefix=time.strftime("%Y%m%d-%H%M%S-"), dir=directory))
    stage = dest / f"flash-{size}.partial"
    data = bytearray()
    report(phase="backup", size=size, received=0, current=0, total=size // BLOCK)
    with stage.open("xb") as f:
        for offset in range(0, size, BLOCK):
            length = min(BLOCK, size - offset)
            part = cache[offset:offset + length]
            # 再起動でNVSなどが変わることがある。相違があればその区間は必ず読み直す。
            if len(part) == length:
                try:
                    tool.verify_flash(esp, [(offset, part)])
                except Exception:
                    part = b""
            if len(part) != length:
                try:
                    part = tool.read_flash(esp, offset, length, no_progress=True)
                except Exception as exc:
                    raise ReadInterrupted(
                        f"読み出しが{offset // BLOCK} / {size // BLOCK}で中断しました（{type(exc).__name__}）。"
                        "書き込み前です。次回は本体と一致する区間を再利用します。") from exc
            if not part or len(part) != length:
                raise Problem("読み出しサイズが異なるため書き込みは行いません。")
            f.write(part)
            f.flush()
            data.extend(part)
            report(phase="backup", size=size, received=len(data), current=len(data) // BLOCK, total=size // BLOCK)
        os.fsync(f.fileno())
    return save_backup(bytes(data), size, directory, stage=stage)


def write_parts(tool, esp, parts):
    """esptoolの一括書き込みを保ち、転送済みのブロック数と送信量を通知。"""
    block = esp.FLASH_WRITE_SIZE
    def blocks(n):
        return (n + block - 1) // block

    # esptool 5 の通常書き込みは4バイト境界に揃え、圧縮した方が小さい場合だけ圧縮する。
    images = [data + b"\xff" * (-len(data) % 4) for _, data in parts]
    sizes = [min(len(data), len(zlib.compress(data, 9))) for data in images]
    region = 0
    def progress(cur_iter, total_iters, **_):
        nonlocal region
        if region >= len(sizes) or not 0 <= cur_iter <= total_iters or not total_iters:
            return
        sizes[region] = total_iters
        done = sizes[:region]
        report(phase="write", received=sum(done) + cur_iter, size=sum(sizes),
               current=sum(map(blocks, done)) + blocks(cur_iter), total=sum(map(blocks, sizes)))
        if cur_iter == total_iters:
            region += 1

    # 専用の転送プロセス内だけで進捗コールバックを差し替え、例外時にも元に戻す。
    original = tool.log.progress_bar
    try:
        tool.log.progress_bar = progress
        tool.write_flash(esp, parts, compress=True, no_progress=False)
    finally:
        tool.log.progress_bar = original


def backup_only(tool, esp, size, directory):
    directory.mkdir(parents=True, exist_ok=True)
    if shutil.disk_usage(directory).free < size + 1024 * 1024:
        raise Problem("バックアップ先に十分な空き容量がありません。")
    path = read_backup(tool, esp, size, directory)
    report(phase="check", backup=str(path))
    data = path.read_bytes()
    try:
        tool.verify_flash(esp, [(0, data)])
    except Exception as exc:
        raise Problem("バックアップと本体を照合できませんでした。書き込みはしていません。") from exc
    lower = data.lower()
    identified = b"esp3228lcd" in lower or b"ideaspark" in lower or b"aidiy esp32 display" in lower
    report(phase="saved", backup=str(path), identified=identified)
    return path


def changed_parts(tool, esp, parts):
    """基板の識別に必要なアプリ先頭だけを読み、4領域の差分は本体側で計算する。"""
    try:
        header = tool.read_flash(esp, PARTS[-1][0], APP_PROBE, no_progress=True)
    except Exception as exc:
        raise Problem("本体の識別情報を読めません。書き込みはしていません。") from exc
    if (not header or len(header) != APP_PROBE or header[:1] != b"\xe9"
            or b"esp3228lcd" not in header.lower() or b"ideaspark" not in header.lower()):
        raise Problem("ideaspark ESP32 2.8インチの本体を識別できません。書き込みはしていません。")
    changed = []
    for offset, part in parts:
        try:
            checksum = esp.flash_md5sum(offset, len(part))
            if not re.fullmatch(r"[a-fA-F0-9]{32}", checksum):
                raise ValueError()
        except Exception as exc:
            raise Problem("転送先の内容を確認できません。書き込みはしていません。") from exc
        if checksum.lower() != hashlib.md5(part, usedforsecurity=False).hexdigest():
            changed.append((offset, part))
    return changed


def program(tool, chip, parts, directory=BACKUPS, baud=115200):
    if chip.CHIP_NAME != "ESP32" or chip.secure_download_mode or chip.get_secure_boot_enabled() or chip.get_flash_encryption_enabled():
        raise Problem("対象外のチップまたは保護された本体です。書き込みません。")
    esp = tool.run_stub(chip)
    tool.attach_flash(esp)
    capacity = tool.detect_flash_size(esp)
    if capacity not in ("4MB", "8MB", "16MB"):
        raise Problem("ESP32の対応フラッシュ容量を確認できません。")
    if baud != 115200:
        esp.change_baud(baud)
    if parts is None:
        return backup_only(tool, esp, tool.flash_size_bytes(capacity), directory)

    verify_parts(parts)
    report(phase="compare")
    changed = changed_parts(tool, esp, parts)
    if changed:
        try:
            write_parts(tool, esp, changed)
        except Exception as exc:
            raise Problem("書き込みが中断されました。USB接続を確認してください。") from exc
    report(phase="verify")
    try:
        tool.verify_flash(esp, parts)
    except Exception as exc:
        raise Problem("転送ファイルと本体の照合に失敗しました。USB接続を確認してください。") from exc


def connect(esptool, port):
    from serial import SerialException
    if port not in ports():
        raise Problem("選択したCH340のCOMポートがありません。USBを再確認してください。")
    try:
        return esptool.detect_chip(port=port, connect_attempts=4)
    except (esptool.FatalError, SerialException, OSError) as exc:
        if "PermissionError" in str(exc) or "Access is denied" in str(exc):
            raise Problem(f"{port}を開けません。別の転送やシリアルモニターが使用していないか確認してください。") from exc
        raise Problem("ESP32と通信できません。シリアルモニターを閉じ、使い方のBOOT手順を確認してください。") from exc


def transfer(port, write, baud=115200):
    import esptool
    parts = load_package() if write else None
    report(phase="connect")
    board = None
    for attempt in range(1 if write else READ_RETRIES + 1):
        if attempt:
            report(phase="retry", current=attempt, total=READ_RETRIES)
            time.sleep(1.5)
        with connect(esptool, port) as chip:
            completed = False
            try:
                # 同じCOM番号への差し替えも検知。識別値は手元のメモリにのみ保持する。
                if chip.CHIP_NAME != "ESP32" or chip.secure_download_mode:
                    raise Problem("対象外のチップまたは保護された本体です。書き込みません。")
                identity = chip.read_mac()
                if not identity or (attempt and identity != board):
                    raise Problem("同じ本体であることを確認できないため、転送を中止しました。")
                board = identity
                result = program(esptool, chip, parts, baud=baud)
                completed = True
                return result
            except ReadInterrupted:
                if write or attempt == READ_RETRIES:
                    raise
            finally:
                # 通信断後のリセット失敗で、本来のエラーや照合結果を消さない。
                try:
                    esptool.reset_chip(chip)
                except Exception as exc:
                    if completed:
                        raise Problem("照合済みですが、本体の再起動を確認できませんでした。") from exc


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("list", "diagnose", "backup", "install", "package"))
    parser.add_argument("--port")
    parser.add_argument("--baud", type=int, choices=(115200, 460800, 512000), default=115200)
    parser.add_argument("--confirm-write", action="store_true")
    args = parser.parse_args()
    if args.action == "package":
        package_build()
        report(package=str(PACKAGE))
        return
    if args.action in ("list", "diagnose"):
        devices = ports()
        label, hint = ("CH340", "") if devices else usb_status()
        if args.action == "list":
            report(ports=devices, label=label, hint=hint)
        else:
            print("AiDiy ESP32 Display　｜　USB 接続の確認")
            print("USB　", label, "・".join(devices) or hint)
            load_package()
            print("転送用ZIP　スケッチ・構成・各ファイルの照合済み")
            print("この診断では本体の読み書きや再起動は行いません。")
        return
    if args.action == "install" and not args.confirm_write:
        raise Problem("書き込みの確認が必要です。")
    # esptoolの機器識別情報やログは画面・ログファイルへ渡さない。
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        backup = transfer(args.port, args.action == "install", args.baud)
    if backup is None:
        report(ok=True)
    else:
        report(ok=True, backup=str(backup))


if __name__ == "__main__":
    try:
        main()
    except Problem as exc:
        report(error=str(exc))
        sys.exit(1)
    except ImportError:
        report(error="専用Pythonにesptoolがありません。esp32dspのセットアップを実行してください。")
        sys.exit(1)
    except Exception as exc:
        report(error=f"USB処理が中断されました（{type(exc).__name__}）。接続とポートの使用状況を確認してください。")
        sys.exit(1)
