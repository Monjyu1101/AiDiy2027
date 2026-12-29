"""Bluetooth と Wi-Fi Direct に対応する PieCar のプログラムを Raspberry Pi OS に組み込む。入口は _build.py。"""
import json
from pathlib import Path
from _build import PAYLOAD, programs
from device_bundle import program_paths
from direct_program import FORMAT
from direct_runtime import FORMAT as SYNC
from sd_image import NAME, PRODUCTS, SHA, boot_files, command, digest, direct_protocol, install_packages, install_root

SD = PAYLOAD.parent / "sd"
SERVICE = "aidiy-piecar-wifi.service"


def image_sources():
    yield from program_paths()
    yield PAYLOAD / "device_bundle.py"
    yield PAYLOAD / "direct_app.py"
    from parts_bundle import part_paths
    yield PAYLOAD.parent / "parts_bundle.py"
    yield from part_paths()
    yield PAYLOAD / "bluetooth.sha256"
    yield SD / SERVICE
    yield SD / "PIECAR.TXT"
    yield SD / "issue.txt"


def prepare(work, cache):
    # 初回設定で照合する OS の識別情報。利用案内の文面には依存させない。
    if command("mtype", "-i", work / "boot", "::issue.txt") != (SD / "issue.txt").read_bytes().replace(b"\r\n", b"\n"):
        raise ValueError("PieCar の起動領域の OS 識別情報が一致しません。")
    app = work / "stage/opt/aidiy/piecar-wifi"
    install_packages(app, cache, PAYLOAD / "bluetooth.sha256")
    for name, data in programs().items():
        (app / name).write_bytes(data)
    for src in [SD / "PIECAR.TXT", PAYLOAD.parents[2] / "LICENSE"]:
        if src.is_symlink() or not src.is_file():
            raise ValueError(f"配布ファイルを確認してください: {src}")
        (app / src.name).write_bytes(src.read_bytes().replace(b"\r\n", b"\n"))
    boot_files(work, {"PIECAR.TXT": (app / "PIECAR.TXT").read_bytes()})
    # Pi 5 向けのデバイスツリーも検査する。実際の HAT・給電・カメラの確認は別に行う。
    if not command("mtype", "-i", work / "boot", "::bcm2712-rpi-5-b.dtb"):
        raise ValueError("Pi 5 のデバイスツリーがありません")
    for program in ("usr/sbin/wpa_cli", "usr/sbin/iw", "usr/sbin/ip", "usr/sbin/dnsmasq", "usr/bin/rpicam-vid",
                    "usr/bin/arecord", "usr/bin/aplay", "usr/share/alsa/alsa.conf",
                    "usr/libexec/bluetooth/bluetoothd", "usr/lib/python3/dist-packages/cryptography/__init__.py", "usr/sbin/rfkill", "usr/bin/openssl", "usr/bin/unshare", "usr/bin/setpriv", "usr/bin/prlimit",
                    "usr/lib/python3/dist-packages/gpiozero/__init__.py",
                    "usr/lib/python3/dist-packages/lgpio.py"):
        if b"Inode:" not in command("debugfs", "-R", "stat /" + program, work / "root"):
            raise ValueError(f"Wi-Fi Direct 用のコマンドがありません: {program}")
    manifest = app / "manifest.json"
    manifest.write_text(json.dumps({
        "product": "piecar", "format": PRODUCTS["piecar"],
        **direct_protocol(),
        "base": NAME, "base_sha256": SHA, "target": "Raspberry Pi 4B / 5 (experimental) / Wi-Fi Direct + Bluetooth LE",
        "connections": ["Wi-Fi Direct", "Bluetooth LE"], "exclusive": True,
        "mode": "drive-v4", "startup_motion": True, "startup_sensor_gate": False,
        "connect_sonar": True, "autostart": False,
        "supported_modes": ["drive-v4"], "application_update": FORMAT, "connection_update": SYNC,
        "lcd": "ST7789V 240x240 / SPI0 CE0 / standby + PC-signed program",
        "files": {file.name: digest(file) for file in app.iterdir() if file.is_file()},
    }, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    # 公式 OS の初回設定を保つ。認証ファイルや PC 固有の情報は収録しない。
    # PC がカードを個別に設定し、初回起動時に認証情報を検証してサービスを有効化する。
    install_root(work, app, {
        f"etc/systemd/system/{SERVICE}": (SD / SERVICE).read_bytes().replace(b"\r\n", b"\n"),
        "etc/modules-load.d/aidiy-piecar-wifi.conf": b"i2c-dev\n",
    }, {}, ["mkdir /opt/aidiy"])
    return manifest
