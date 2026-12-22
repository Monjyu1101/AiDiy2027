"""Raspberry Pi OS Lite に PieCar を組み込む。Linux / WSL。物理デバイスは開かない。"""
from __future__ import annotations

import argparse
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
from urllib.request import urlopen
import zipfile

HERE = Path(__file__).resolve().parent
SD = HERE / "sd"
PI = HERE / "aidiy_piecar_bt" / "raspi"
from _build import COMMON, COMMON_FILES

NAME = "2026-12-18-raspios-trixie-armhf-lite.img.xz"
BASE = "https://downloads.raspberrypi.com/raspios_lite_armhf/images/raspios_lite_armhf-2026-12-18/" + NAME
SHA = "e6cf74d7dc6eed69aa6a5f4761296c33af87a4cbe4865ee2bf61e98d54c13d7a"
PARTITIONS = ((0x0C, 16384, 1048576), (0x83, 1064960, 4440064))
SERVICE = "aidiy-piecar.service"
LOG_SERVICE = "aidiy-piecar-log.service"
V4_IMAGE = "PieCar-for-OSOYOO-V4.0-Model-X+PWM-HAT-V1.0-Pi3B-v4.img"
APP = "opt/aidiy-piecar"
MODULES = ("piecar_ble.py", "piecar_camera.py", "piecar_check.py", "piecar_control.py",
           "piecar_motor.py", "piecar_sensors.py", "piecar_stream.py", "requirements-runtime.txt")
CHUNK = 2**20


def digest(path):
    with path.open("rb") as data:
        return hashlib.file_digest(data, "sha256").hexdigest()


def fetch(url, expected, directory):
    destination = directory / url.rsplit("/", 1)[1]
    if not url.startswith("https://") or destination.is_symlink():
        raise ValueError("取得先または保存先が不正です。")
    if not destination.exists():
        directory.mkdir(parents=True, exist_ok=True)
        print(f"取得中: {destination.name}", flush=True)
        with tempfile.TemporaryDirectory(dir=directory) as scratch:
            tmp = Path(scratch) / "download"
            with urlopen(url, timeout=90) as response, tmp.open("xb") as output:
                shutil.copyfileobj(response, output, CHUNK)
            if digest(tmp) != expected:
                raise ValueError(f"取得ファイルのSHA-256不一致: {destination.name}")
            os.link(tmp, destination)
    if not destination.is_file() or digest(destination) != expected:
        raise ValueError(f"キャッシュのSHA-256不一致: {destination.name}")
    return destination


def command(*args, cwd=None):
    return subprocess.run(args, cwd=cwd, check=True, capture_output=True).stdout


def unpack_os(source, work):
    with lzma.open(source, "rb") as image:
        mbr = image.read(512)
        entries = tuple(struct.unpack_from("<B3xII", mbr, 450 + index * 16) for index in range(2))
        if mbr[510:512] != b"\x55\xaa" or entries != PARTITIONS:
            raise ValueError("想定外のパーティション構成です。")
        image.seek(0)
        for name, count in (("header", entries[0][1]), ("boot", entries[0][2]), ("root", entries[1][2])):
            left = count * 512
            with (work / name).open("xb") as output:
                while left:
                    data = image.read(min(CHUNK, left))
                    if not data:
                        raise ValueError("OSイメージが途中で終了しました。")
                    output.write(data)
                    left -= len(data)
        if image.read(1):
            raise ValueError("OSイメージの末尾に余分なデータがあります。")


def boot_data(name, v4):
    path = SD / ("PIECAR.LOG.template" if name == "PIECAR.LOG" else name)
    data = path.read_bytes().replace(b"\r\n", b"\n")
    if v4 and name == "piecar.toml":
        for old, new in ((b'mode = "mock"', b'mode = "drive-v4"'),
                         (b"startup_motion = false", b"startup_motion = true"),
                         (b"startup_sonar = false", b"startup_sonar = true"),
                         (b"camera = false", b"camera = true")):
            if data.count(old) != 1:
                raise ValueError("起動用の車体設定を確認してください。")
            data = data.replace(old, new)
    return data


def stage(directory, cache, *, v4=False):
    app = directory / APP
    vendor = app / "vendor"
    modules = vendor / "usr/lib/python3/dist-packages"
    modules.mkdir(parents=True)
    for line in (SD / "packages.sha256").read_text(encoding="utf-8").splitlines():
        sha, url = line.split()
        package = fetch(url, sha, cache)
        if package.name.endswith("-none-any.whl"):
            with zipfile.ZipFile(package) as archive:
                archive.extractall(modules)
        elif package.suffix == ".deb":
            # パッケージの管理スクリプトを実行せず、アプリ専用の場所にライブラリと著作権表示を保持。
            command("dpkg-deb", "-x", package, vendor)
        else:
            raise ValueError(f"未対応の依存ファイル: {package.name}")
    for src in [*((COMMON if name in COMMON_FILES else PI) / name for name in MODULES), SD / "piecar_boot.py", SD / "piecar_log.py", SD / "ready-led.sh",
                SD / "packages.sha256", HERE.parents[1] / "LICENSE"]:
        if src.is_symlink() or not src.is_file():
            raise ValueError(f"配布ファイルを確認してください: {src}")
        (app / src.name).write_bytes(src.read_bytes().replace(b"\r\n", b"\n"))
    manifest = {file.name: digest(file) for file in app.iterdir() if file.is_file()}
    boot_settings = {name: hashlib.sha256(boot_data(name, v4)).hexdigest()
                     for name in (SERVICE, LOG_SERVICE, "piecar.toml", "PIECAR.TXT", "PIECAR.LOG")}
    (app / "manifest.json").write_text(json.dumps({
        "format": "aidiy-piecar-sd-v4", "base": NAME, "base_sha256": SHA,
        "target": "Raspberry Pi 3 Model B / Bluetooth LE",
        "kit": "PieCar for OSOYOO V4.0 Model X + PWM HAT V1.0",
        "mode": "drive-v4" if v4 else "mock", "startup_motion": v4,
        "startup_sensor_gate": False, "startup_sonar": v4, "camera": v4,
        "peer": "first connected bonded device on each boot",
        "files": manifest, "settings": boot_settings,
    }, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return app


def boot_files(work, *, v4=False):
    boot = work / "boot"
    config = command("mtype", "-i", boot, "::config.txt")
    if b"#dtparam=i2c_arm=on" not in config:
        raise ValueError("I2C設定を確認できません。")
    files = {"config.txt": config.replace(b"#dtparam=i2c_arm=on", b"dtparam=i2c_arm=on"),
             **{name: boot_data(name, v4) for name in ("piecar.toml", "PIECAR.TXT", "PIECAR.LOG")}}
    for name, data in files.items():
        path = work / name
        path.write_bytes(data)
        command("mcopy", "-o", "-i", boot, path, "::" + name)
        if command("mtype", "-i", boot, "::" + name) != data:
            raise ValueError(f"ブート領域の照合失敗: {name}")
    if b"root=PARTUUID=69e3a714-02" not in command("mtype", "-i", boot, "::cmdline.txt"):
        raise ValueError("起動先の指定が不正です。")
    for name in ("bootcode.bin", "start.elf", "kernel7.img", "initramfs7", "bcm2710-rpi-3-b.dtb"):
        if not command("mtype", "-i", boot, "::" + name):
            raise ValueError(f"Pi 3B の起動ファイルがありません: {name}")
    command("fsck.fat", "-n", boot)


def root_files(work, app):
    root = work / "root"
    def read(name):
        return command("debugfs", "-R", f"cat /{name}", root)

    conf = read("etc/bluetooth/main.conf")
    if b"#ControllerMode = dual" not in conf:
        raise ValueError("BlueZの初期設定が想定と異なります。")
    files = {
        f"etc/systemd/system/{SERVICE}": (SD / SERVICE).read_bytes().replace(b"\r\n", b"\n"),
        f"etc/systemd/system/{LOG_SERVICE}": boot_data(LOG_SERVICE, False),
        # Lite の NSS は files のみ。D-Bus が UID を解決できるよう専用のログイン不可ユーザーを作る。
        "usr/lib/sysusers.d/aidiy-piecar.conf": (
            b'u! aidiy-piecar - "AiDiy PieCar" /var/lib/aidiy-piecar /usr/sbin/nologin\n'
        ),
        "etc/cloud/cloud-init.disabled": b"",
        "etc/modules-load.d/aidiy-piecar.conf": b"i2c-dev\n",
        "etc/bluetooth/main.conf": conf.replace(b"#ControllerMode = dual", b"ControllerMode = le"),
    }
    # 公式の起動時拡張は維持。対話式ユーザー作成を止め、ロック中のアカウントはそのまま使わない。
    links = {"etc/systemd/system/userconfig.service": "/dev/null",
             f"etc/systemd/system/multi-user.target.wants/{SERVICE}": "../" + SERVICE}
    batch = ["rm /etc/bluetooth/main.conf"]
    for name, data in files.items():
        local = work / name.replace("/", "_")
        local.write_bytes(data)
        local.chmod(0o644)
        batch.append(f"write {local.name} /{name}")
    for name, target in links.items():
        batch.append(f"symlink /{name} {target}")
    for path in [app, *sorted(app.rglob("*"))]:
        relative = path.relative_to(work).as_posix()
        name = path.relative_to(work / "stage").as_posix()
        if not re.fullmatch(r"[\w+=.,:@/~-]+", name):
            raise ValueError(f"不正なファイル名: {name}")
        if path.is_symlink():
            target = os.readlink(path)
            if not re.fullmatch(r"[\w+=.,:@/~-]+", target):
                raise ValueError(f"不正なリンク先: {name}")
            batch.append(f"symlink /{name} {target}")
        elif path.is_dir():
            batch.append(f"mkdir /{name}")
        else:
            path.chmod(0o644)
            batch.append(f"write {relative} /{name}")
    (work / "debugfs.txt").write_text("\n".join(batch) + "\n", encoding="utf-8")
    # debugfs は個別コマンド失敗時にも終了コード0を返すため、ファイルを全件読み戻す。
    command("debugfs", "-w", "-f", "debugfs.txt", root, cwd=work)
    for name, data in files.items():
        if read(name) != data or b"Inode:" not in command("debugfs", "-R", "stat /" + name, root):
            raise ValueError(f"OS設定の照合失敗: {name}")
    for name, target in links.items():
        if f'"{target}"'.encode() not in command("debugfs", "-R", "stat /" + name, root):
            raise ValueError(f"自動起動設定の照合失敗: {name}")
    (work / "verify").mkdir()
    command("debugfs", "-R", f"rdump /{APP} verify", root, cwd=work)
    for src in app.rglob("*"):
        dst = work / "verify" / app.name / src.relative_to(app)
        if src.is_symlink():
            good = dst.is_symlink() and os.readlink(src) == os.readlink(dst)
        elif src.is_dir():
            good = dst.is_dir()
        else:
            good = dst.is_file() and digest(src) == digest(dst)
        if not good:
            raise ValueError(f"Linux領域の照合失敗: {src.relative_to(app)}")
    command("e2fsck", "-fn", root)


def publish(work, output):
    output.parent.mkdir(parents=True, exist_ok=True)
    checksum = output.with_suffix(".img.sha256")
    with tempfile.TemporaryDirectory(dir=output.parent) as scratch:
        tmp = Path(scratch) / output.name
        sha = hashlib.sha256()
        with tmp.open("xb") as out:
            for part in ("header", "boot", "root"):
                with (work / part).open("rb") as data:
                    while block := data.read(CHUNK):
                        out.write(block)
                        sha.update(block)
        if digest(tmp) != sha.hexdigest():
            raise ValueError("全体イメージの再読込でSHA-256が一致しません。")
        (Path(scratch) / checksum.name).write_text(f"{sha.hexdigest()}  {output.name}\n", encoding="ascii")
        shutil.copyfile(work / "stage" / APP / "manifest.json", tmp.with_suffix(".manifest.json"))
        shutil.copyfile(work / "PIECAR.TXT", tmp.with_suffix(".txt"))
        for path in (tmp.with_suffix(".manifest.json"), tmp.with_suffix(".txt"), Path(scratch) / checksum.name, tmp):
            os.link(path, output.parent / path.name)
        print(f"[OK] {output}\nSHA-256: {sha.hexdigest()}")


def build(aidiy, *, v4=False):
    cache = aidiy / "chache"
    output = aidiy / "bin/piecar" / (V4_IMAGE if v4 else "piecar-sd.img")
    if any(os.path.lexists(output.with_suffix(ext)) for ext in (".img", ".img.sha256", ".manifest.json", ".txt")):
        raise FileExistsError("既存の起動用イメージと照合ファイルは上書きしません。別の保存先を指定してください。")
    for tool in ("dpkg-deb", "debugfs", "e2fsck", "mtype", "mcopy", "fsck.fat"):
        if not shutil.which(tool):
            raise RuntimeError(f"{tool} がありません。Linux / WSL の必要パッケージを確認してください。")
    source = fetch(BASE, SHA, cache)
    with tempfile.TemporaryDirectory(prefix="piecar-sd-") as scratch:
        work = Path(scratch)
        app = stage(work / "stage", cache / "piecar-sd", v4=v4)
        print("検証済みの公式OSを展開しています。", flush=True)
        unpack_os(source, work)
        print("ブート・Linux領域を作成し、ファイルを照合しています。", flush=True)
        boot_files(work, v4=v4)
        root_files(work, app)
        print("全体イメージを出力し、再読込しています。", flush=True)
        publish(work, output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--aidiy", type=Path, default=Path.home() / ".aidiy",
                        help="WSLではWindows側の .aidiy を /mnt/c/... で指定")
    parser.add_argument("--osoyoo-v4", action="store_true",
                        help="確認済みのModel X + PWM HAT V1.0 用。実機駆動と起動時の左右回転を有効化")
    try:
        args = parser.parse_args()
        build(args.aidiy.absolute(), v4=args.osoyoo_v4)
    except subprocess.CalledProcessError as exc:
        parser.exit(1, f"{exc}\n{(exc.stdout + exc.stderr).decode('utf-8', 'replace')[-1200:]}\n")
    except (ValueError, OSError, RuntimeError) as exc:
        parser.exit(1, f"{exc}\n")
