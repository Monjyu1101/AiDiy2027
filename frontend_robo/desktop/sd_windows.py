"""Windows の取り外し可能な SD の列挙・照合・排他。ドライブ文字は表示専用。"""
from contextlib import contextmanager, ExitStack
import ctypes as ct
from ctypes import wintypes as wt
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess


# ドライブ文字のないカードも物理ディスクごとに収集する。個体識別情報は画面に出さない。
INVENTORY = r"""
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$devices = @(Get-CimInstance -ClassName Win32_DiskDrive)
$drives = @(Get-CimInstance -ClassName Win32_LogicalDisk -Filter "DriveType=2")
$cards = @(foreach ($d in Get-Disk) {
    if ([string]$d.BusType -notin 'SD','MMC','USB') { continue }
    $dev = @($devices | Where-Object { $_.Index -eq $d.Number })
    if ($dev.Count -ne 1) { continue }
    $dev = $dev[0]
    $parts = @()
    if ($d.NumberOfPartitions -gt 0 -and !$d.IsOffline) {
        $parts = @(Get-Partition -DiskNumber $d.Number | Sort-Object Offset | ForEach-Object {
            $letter = [string]$_.DriveLetter -replace '[^A-Z]', ''
            $volume = $drives | Where-Object { $_.DeviceID -eq ($letter + ':') }
            [ordered]@{
                letter=$letter; label=[string]$volume.VolumeName; serial=[string]$volume.VolumeSerialNumber
                offset=$_.Offset; size=$_.Size; paths=@($_.AccessPaths | Sort-Object)
                boot=$_.IsBoot; system=$_.IsSystem
            }
        })
    }
    [ordered]@{
        number=$d.Number; model=$d.FriendlyName; bus=[string]$d.BusType; size=$d.Size
        sector=$d.LogicalSectorSize; id=$d.UniqueId; pnp=$dev.PNPDeviceID; device=$d.Path
        media=($dev.Capabilities -contains 7); loaded=$dev.MediaLoaded
        offline=$d.IsOffline; readonly=$d.IsReadOnly; boot=$d.IsBoot; system=$d.IsSystem
        clustered=$d.IsClustered; online=($d.OperationalStatus -contains 'Online')
        style=[string]$d.PartitionStyle; signature=$d.Signature; guid=$d.Guid
        count=$d.NumberOfPartitions; parts=$parts
    }
})
ConvertTo-Json -InputObject $cards -Depth 6 -Compress
"""

BUS = {"USB": 7, "SD": 12, "MMC": 13}
VOLUME = re.compile(r"\\\\\?\\Volume\{[0-9a-f-]{36}\}\\", re.I)
GENERIC_RW = 0xC0000000
IOCTL_STORAGE_GET_DEVICE_NUMBER = 0x2D1080
IOCTL_STORAGE_CHECK_VERIFY2 = 0x2D0800
IOCTL_STORAGE_QUERY_PROPERTY = 0x2D1400
IOCTL_DISK_GET_LENGTH_INFO = 0x7405C
IOCTL_DISK_IS_WRITABLE = 0x70024
IOCTL_DISK_UPDATE_PROPERTIES = 0x70140
FSCTL_LOCK_VOLUME = 0x90018
FSCTL_DISMOUNT_VOLUME = 0x90020


def eligible(disk):
    parts = disk.get("parts")
    return (
        disk.get("bus") in BUS and (disk["bus"] == "SD" or disk.get("media") is True)
        and disk.get("loaded") is True and disk.get("online") is True
        and all(disk.get(k) is False for k in ("boot", "system", "offline", "readonly", "clustered"))
        and type(disk.get("number")) is int and 0 <= disk["number"] < 65536
        and bool(disk.get("pnp")) and bool(disk.get("device")) and disk.get("sector") == 512
        and type(disk.get("size")) is int and disk["size"] > 0
        and isinstance(parts, list) and disk.get("count") == len(parts)
        and all(isinstance(p, dict) and p.get("boot") is False and p.get("system") is False
                and isinstance(p.get("letter"), str) and re.fullmatch("[A-Z]?", p["letter"]) and p["letter"] != "C"
                and isinstance(p.get("paths"), list) and all(isinstance(v, str) for v in p["paths"])
                and (not p["letter"] or any(VOLUME.fullmatch(v) for v in p["paths"])) for p in parts)
    )


def inventory():
    powershell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    args = [powershell, "-NoProfile", "-NonInteractive", "-Command", INVENTORY]
    # Windows のストレージ情報が更新中の場合、読み取り専用の列挙だけを1回やり直す。
    for timeout in (12, 25):
        try:
            result = subprocess.run(args, capture_output=True, check=True, timeout=timeout,
                                    creationflags=subprocess.CREATE_NO_WINDOW)
            return [d for d in json.loads(result.stdout.decode("utf-8-sig")) if eligible(d)]
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as error:
            if timeout == 25:
                reason = "時間がかかっています" if isinstance(error, subprocess.TimeoutExpired) else "失敗しました"
                raise ValueError(f"Windows のドライブ一覧の取得に{reason}。少し待って「一覧を更新」を押してください。") from error


def fingerprint(disk):
    return hashlib.sha256(json.dumps(disk, sort_keys=True).encode("utf-8")).hexdigest()


def physical_path(disk):
    return rf"\\.\PhysicalDrive{disk['number']}"


if os.name == "nt":
    kernel = ct.WinDLL("kernel32", use_last_error=True)
    kernel.CreateFileW.argtypes = [wt.LPCWSTR, wt.DWORD, wt.DWORD, wt.LPVOID, wt.DWORD, wt.DWORD, wt.HANDLE]
    kernel.CreateFileW.restype = wt.HANDLE
    kernel.CloseHandle.argtypes = [wt.HANDLE]
    kernel.DeviceIoControl.argtypes = [wt.HANDLE, wt.DWORD, wt.LPVOID, wt.DWORD, wt.LPVOID, wt.DWORD,
                                       wt.LPDWORD, wt.LPVOID]
    kernel.FlushFileBuffers.argtypes = [wt.HANDLE]
    kernel.SetFilePointerEx.argtypes = [wt.HANDLE, ct.c_longlong, wt.LPVOID, wt.DWORD]
    kernel.WriteFile.argtypes = kernel.ReadFile.argtypes = [wt.HANDLE, wt.LPVOID, wt.DWORD, wt.LPDWORD, wt.LPVOID]
    kernel.CreateMutexW.argtypes = [wt.LPVOID, wt.BOOL, wt.LPCWSTR]
    kernel.CreateMutexW.restype = wt.HANDLE


def checked(result):
    if not result:
        raise ct.WinError(ct.get_last_error())


def image_reader(path, flags):
    """同じファイルを照合から書き込み完了まで、変更・置換を許可せず開いておく。"""
    import msvcrt
    handle = kernel.CreateFileW(path, 0x80000000, 1, None, 3, 0, None)
    if handle == wt.HANDLE(-1).value:
        raise ct.WinError(ct.get_last_error())
    try:
        return msvcrt.open_osfhandle(handle, flags | os.O_BINARY)
    except OSError:
        kernel.CloseHandle(handle)
        raise


@contextmanager
def device(path, access=0, flags=0):
    handle = kernel.CreateFileW(path, access, 3, None, 3, flags, None)  # SHARE_READ | SHARE_WRITE, OPEN_EXISTING
    if handle == wt.HANDLE(-1).value:
        raise ct.WinError(ct.get_last_error())
    try:
        yield handle
    finally:
        kernel.CloseHandle(handle)


def ioctl(handle, code, length=0, data=b""):
    count = wt.DWORD()
    output = ct.create_string_buffer(length) if length else None
    checked(kernel.DeviceIoControl(handle, code, data or None, len(data), output, length, ct.byref(count), None))
    return output.raw[:count.value] if output else b""


def media_number(handle):
    try:
        return ioctl(handle, IOCTL_STORAGE_CHECK_VERIFY2, 4).hex()
    except OSError as exc:
        if exc.winerror not in (1, 50, 87):  # 変更回数を返さないリーダー
            raise
        return ""


def reader_signature(handle, disk):
    descriptor = ioctl(handle, IOCTL_STORAGE_QUERY_PROPERTY, 4096, bytes(12))
    if (len(descriptor) < 36 or struct.unpack_from("<I", descriptor, 28)[0] != BUS[disk["bus"]]
            or (disk["bus"] != "SD" and not descriptor[10]) or device_number(handle) != disk["number"]):
        raise ValueError("SDカードリーダーの情報が一致しません。")
    return hashlib.sha256(descriptor).hexdigest()


def cards():
    for disk in inventory():
        try:
            with device(physical_path(disk)) as handle:
                disk["reader"] = reader_signature(handle, disk)
                disk["change"] = media_number(handle)
        except (OSError, ValueError):
            # 取り外し中やリムーバブルと確認できない機器は候補にしない。
            continue
        yield disk


def selected(identity, size):
    matches = [d for d in cards() if fingerprint(d) == identity]
    if len(matches) != 1:
        raise ValueError("ドライブが取り外されたか、選択時から変わりました。一覧を更新してください。")
    disk = matches[0]
    if disk["size"] < size:
        raise ValueError("SDカードの容量が不足しています。")
    return disk


def device_number(handle):
    return struct.unpack("<III", ioctl(handle, IOCTL_STORAGE_GET_DEVICE_NUMBER, 12))[1]


def validate_handle(handle, disk):
    if (reader_signature(handle, disk) != disk["reader"]
            or struct.unpack("<Q", ioctl(handle, IOCTL_DISK_GET_LENGTH_INFO, 8))[0] != disk["size"]
            or media_number(handle) != disk["change"]):
        raise ValueError("SDカードの識別情報が変わったため中止しました。")
    ioctl(handle, IOCTL_DISK_IS_WRITABLE)


class RawDisk:
    def __init__(self, handle):
        self.handle = handle

    def seek(self, position):
        checked(kernel.SetFilePointerEx(self.handle, position, None, 0))

    def flush(self):
        checked(kernel.FlushFileBuffers(self.handle))

    def transfer(self, buffer, *, write):
        count = wt.DWORD()
        fn = kernel.WriteFile if write else kernel.ReadFile
        checked(fn(self.handle, ct.byref(ct.c_char.from_buffer(buffer)), len(buffer), ct.byref(count), None))
        if count.value != len(buffer):
            raise OSError("SDカードの読み書きが途中で終了しました。")


@contextmanager
def locked_card(identity, size, image):
    # 版をまたぐ同時起動も禁止。カードは開いたハンドルを検証・書き込み・読み戻しに使い続ける。
    mutex = kernel.CreateMutexW(None, False, r"Local\AiDiy.PieCar.SD")
    checked(mutex)
    try:
        if ct.get_last_error() == 183:
            raise ValueError("別の PieCar でSD書き込み中です。")
        disk = selected(identity, size)
        paths = [v for p in disk["parts"] for v in p["paths"]]
        for location in (image, Path(__file__)):
            if any(location.resolve().is_relative_to(Path(v)) for v in paths):
                raise ValueError("書き込み元と同じドライブは選択できません。")
        # FILE_FLAG_WRITE_THROUGH | FILE_FLAG_NO_BUFFERING
        with device(physical_path(disk), GENERIC_RW, 0xA0000000) as handle:
            validate_handle(handle, disk)
            with ExitStack() as stack:
                volumes = []
                for path in paths:
                    if VOLUME.fullmatch(path):
                        volume = stack.enter_context(device(path[:-1], GENERIC_RW))
                        if device_number(volume) != disk["number"]:
                            raise ValueError("対象外のボリュームを検出しました。")
                        ioctl(volume, FSCTL_LOCK_VOLUME)
                        volumes.append(volume)
                for volume in volumes:
                    ioctl(volume, FSCTL_DISMOUNT_VOLUME)
                validate_handle(handle, disk)
                yield RawDisk(handle)
            ioctl(handle, IOCTL_DISK_UPDATE_PROPERTIES)
    finally:
        kernel.CloseHandle(mutex)
