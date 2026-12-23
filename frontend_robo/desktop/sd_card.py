"""PieCar の SD 書き込み専用ヘルパー。入力は機種と列挙済みの媒体・イメージの照合値のみ。"""
from __future__ import annotations

import ctypes as ct
from ctypes import wintypes as wt
import hashlib
import json
import mmap
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import time
import uuid

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "piecar")]
import sd_image
import sd_windows as win

CHUNK = 2**22


def list_cards(image):
    result = {"image": image.name, "bytes": sd_image.IMAGE_BYTES, "cards": []}
    try:
        result["sha"] = sd_image.metadata(image)
    except (OSError, ValueError) as error:
        result["error"] = str(error)
    for disk in win.cards():
        letters = [f"{p['letter']}: {p['label']}".strip() for p in disk["parts"] if p["letter"]]
        result["cards"].append({
            "id": win.fingerprint(disk), "number": disk["number"], "bytes": disk["size"],
            "name": disk["model"], "drives": " / ".join(letters) or "ドライブ文字なし",
        })
    return result


def transfer(source, target, size, sha, report):
    """物理ディスク・模擬ディスク共通の処理。書き込んだ範囲を全て読み戻す。"""
    if size <= 0 or size % 512:
        raise ValueError("イメージのサイズが不正です。")
    # 非バッファー I/O に必要なページ境界のメモリを確保する。
    with mmap.mmap(-1, CHUNK) as memory:
        for write, phase in ((True, "write"), (False, "verify")):
            target.seek(0)
            digest = hashlib.sha256()
            report(phase, 0)
            for offset in range(0, size, CHUNK):
                length = min(CHUNK, size - offset)
                with memoryview(memory)[:length] as block:
                    if write and source.readinto(block) != length:
                        raise OSError("起動イメージの読み込みが途中で終了しました。")
                    target.transfer(block, write=write)
                    if not write:
                        digest.update(block)
                report(phase, (offset + length) * 100 // size)
            if write:
                target.flush()
            elif digest.hexdigest() != sha:
                raise ValueError("SDカードの読み戻し結果が一致しません。カードを使用しないでください。")


def write_card(image, identity, expected, report):
    if image.resolve() != image or sd_image.metadata(image) != expected:
        raise ValueError("起動イメージが選択時から変わりました。")
    with open(image, "rb", opener=win.image_reader) as source:
        report("check", 0)
        sd_image.check_header(source.read(512))
        source.seek(0)
        size = os.fstat(source.fileno()).st_size
        digest = hashlib.sha256()
        while block := source.read(CHUNK):
            digest.update(block)
            report("check", source.tell() * 100 // size)
        if size != sd_image.IMAGE_BYTES or digest.hexdigest() != expected:
            raise ValueError("イメージの SHA-256 が一致しません。SDカードは変更していません。")
        source.seek(0)
        report("lock", 0)
        with win.locked_card(identity, size, image) as target:
            transfer(source, target, size, expected, report)


class ShellInfo(ct.Structure):
    _fields_ = [
        ("size", wt.DWORD), ("mask", wt.ULONG), ("window", wt.HWND), ("verb", wt.LPCWSTR),
        ("file", wt.LPCWSTR), ("args", wt.LPCWSTR), ("directory", wt.LPCWSTR), ("show", ct.c_int),
        ("instance", wt.HINSTANCE), ("items", wt.LPVOID), ("class_name", wt.LPCWSTR),
        ("key", wt.HKEY), ("hotkey", wt.DWORD), ("icon", wt.HANDLE), ("process", wt.HANDLE),
    ]


PHASES = ("elevate", "check", "lock", "write", "verify")
CHANNEL = "AiDiy-PieCar-SD-"


def progress_state(phase, percent):
    return PHASES.index(phase) * 1000 + percent


def elevated(product, identity, sha, report):
    # 管理者権限は固定スクリプトだけに付与。進捗の受け渡し先は一時ファイルではなく共有メモリ。
    from multiprocessing.shared_memory import SharedMemory

    kernel = win.kernel
    kernel.WaitForSingleObject.argtypes = [wt.HANDLE, wt.DWORD]
    kernel.GetExitCodeProcess.argtypes = [wt.HANDLE, wt.LPDWORD]
    shell = ct.WinDLL("shell32", use_last_error=True)
    shell.ShellExecuteExW.argtypes = [ct.POINTER(ShellInfo)]
    channel = SharedMemory(name=CHANNEL + uuid.uuid4().hex, create=True, size=2048)
    try:
        args = ["-I", "-S", "-B", "-X", "utf8", str(Path(__file__).resolve()), "worker", product, identity, sha, channel.name]
        info = ShellInfo(size=ct.sizeof(ShellInfo), mask=0x40 | 0x100, verb="runas",
                         file=sys._base_executable, args=subprocess.list2cmdline(args), directory=str(HERE), show=0)
        report("elevate", 0)
        if not shell.ShellExecuteExW(ct.byref(info)):
            if ct.get_last_error() == 1223:
                raise ValueError("管理者の承認がキャンセルされました。SDカードは変更していません。")
            raise ct.WinError(ct.get_last_error())
        try:
            previous = 0
            while True:
                wait = kernel.WaitForSingleObject(info.process, 200)
                state, = struct.unpack_from("<I", channel.buf)
                index, percent = divmod(state, 1000)
                if state != previous and index < len(PHASES) and percent <= 100:
                    report(PHASES[index], percent)
                    previous = state
                if wait == 0:
                    break
                if wait != 258:
                    raise ct.WinError(ct.get_last_error())
            code = wt.DWORD()
            win.checked(kernel.GetExitCodeProcess(info.process, ct.byref(code)))
            if code.value != 0 or state != progress_state("verify", 100):
                message = bytes(channel.buf[4:]).split(b"\0", 1)[0].decode("utf-8", "replace")
                raise ValueError(message or "SD書き込み処理が中断されました。カードの内容を確認してください。")
        finally:
            kernel.CloseHandle(info.process)
    finally:
        channel.close()


def worker(image, identity, sha, name):
    from multiprocessing.shared_memory import SharedMemory
    shared = SharedMemory(name=name)
    stage = "check"

    def report(phase, percent):
        nonlocal stage
        stage = phase
        struct.pack_into("<I", shared.buf, 0, progress_state(phase, percent))

    try:
        write_card(image, identity, sha, report)
        return 0
    except Exception as exc:
        hint = {"check": "イメージを確認できません。", "lock": "カードを使用中のアプリを閉じ、再度選択してください。",
                "write": "書き込み失敗。カードは未完成です。", "verify": "書き込み後の確認に失敗しました。"}[stage]
        detail = str(exc) if isinstance(exc, (ValueError, OSError)) else "ドライブと権限を確認してください。"
        message = (hint + " " + detail).encode("utf-8")[:2000]
        shared.buf[4:4 + len(message)] = message
        return 1
    finally:
        shared.close()


def emit(**data):
    print(json.dumps(data), flush=True)


def direct_partition(before, disks):
    # 書き込みで変わるディスク署名・パーティション・ドライブ文字は選択の根拠にしない。
    keys = ("number", "size", "sector", "bus", "pnp", "device", "reader", "change")
    matches = [disk for disk in disks if disk["number"] == before["number"]]
    if not matches:
        return None
    if len(matches) != 1 or any(before[k] != matches[0][k] for k in keys):
        raise ValueError("選択したSDカードの識別情報が変わりました。")
    parts = [p for p in matches[0]["parts"] if p["offset"] == 8388608 and p["size"] == 536870912
             and p["letter"] and p["label"] == "bootfs"]
    if len(parts) != 1:
        return None
    volumes = [v for v in parts[0]["paths"] if win.VOLUME.fullmatch(v)]
    if len(volumes) != 1:
        raise ValueError("起動領域を一つに特定できません。")
    return parts[0]["letter"], volumes[0]


def setup_direct(before, card, previous, peers, report, *, drive=False):
    report("mount", 0)
    deadline = time.monotonic() + 40
    while True:
        target = direct_partition(before, win.cards())
        if target:
            break
        if time.monotonic() >= deadline:
            raise ValueError("書き込んだカードの bootfs が見つかりません。")
        time.sleep(1)
    letter, volume = target
    if card.windows_info(letter, expected_disk=before["number"]) != peers:
        raise ValueError("PCのWi-Fi Directアダプターが変わりました。")
    # 別の機器にドライブ文字が再割り当てされても書き込まないよう、確認したボリュームGUIDを使う。
    with win.device(volume[:-1]) as handle:
        if win.device_number(handle) != before["number"] or card.pc_identity(card.PC, True) != previous:
            raise ValueError("カードまたはPCの接続設定が変わりました。")
        with win.device(win.physical_path(before)) as physical:
            if (win.reader_signature(physical, before) != before["reader"]
                    or win.media_number(physical) != before["change"]):
                raise ValueError("カードが取り外されました。")
            report("setup", 0)
            card.prepare(Path(volume), card.PC, peers, "JP", drive=drive, channel=11, archive_existing=True)


def write_and_setup(product, identity, sha, report, *, drive=False):
    # 初回設定は利用者のPCに紐付く。昇格するのは従来の物理書き込み・読み戻しのみ。
    if product != "piecar_direct":
        raise ValueError("Direct版専用の初回設定です。")
    sys.path.insert(0, str(HERE.parent / "piecar_direct" / "sd"))
    import prepare_card as card
    card.find_openssl()
    previous = card.pc_identity(card.PC, True)
    peers = card.windows_info()
    before = win.selected(identity, sd_image.IMAGE_BYTES)
    card.update_public_key(card.PC)
    elevated(product, identity, sha, report)
    try:
        setup_direct(before, card, previous, peers, report, drive=drive)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        detail = str(exc) if isinstance(exc, (OSError, ValueError)) else "Windowsの確認または証明書作成に失敗しました。"
        raise ValueError("イメージ照合済み。初回設定は未確認です。再消去や起動をせず「使い方」の初回設定を確認してください。\n" + detail) from exc


def main(args):
    if os.name != "nt" or len(args) < 2:
        return 2
    action, product, *values = args
    image = sd_image.destination(Path.home() / ".aidiy", product)
    if action == "list" and not values:
        emit(**list_cards(image))
        return 0
    if len(values) < 2 or any(not re.fullmatch("[a-f0-9]{64}", v) for v in values[:2]):
        return 2
    if action == "worker" and len(values) == 3 and re.fullmatch(CHANNEL + "[0-9a-f]{32}", values[2]):
        return worker(image, *values)
    if len(values) != 2:
        return 2
    def report(phase, percent):
        emit(phase=phase, percent=percent)
    if action in ("write-setup", "write-setup-drive") and product == "piecar_direct":
        drive = action == "write-setup-drive"
        write_and_setup(product, *values, report, drive=drive)
        emit(done=True, configured=True, drive=drive)
    elif action == "write":
        elevated(product, *values, report)
        emit(done=True)
    else:
        return 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        emit(error=str(error) if isinstance(error, (ValueError, OSError)) else "ドライブ一覧を取得できませんでした。")
        sys.exit(1)
