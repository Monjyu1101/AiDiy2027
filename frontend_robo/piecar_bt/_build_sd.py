"""Bluetooth 版固有のサービスと車体設定。起動用イメージの生成入口は _build.py。"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SD = HERE / "sd"
PI = HERE / "aidiy_piecar_bt" / "raspi"
from _build import COMMON, COMMON_FILES
from parts_bundle import parts_source, part_paths

from sd_image import NAME, PRODUCTS, SHA, command, digest, install_packages, install_root, boot_files

SERVICE = "aidiy-piecar.service"
LOG_SERVICE = "aidiy-piecar-log.service"
EVENTS_SERVICE = "aidiy-piecar-events.service"
APP = "opt/aidiy-piecar"
MODULES = ("piecar_ble.py", "piecar_camera.py", "piecar_check.py", *COMMON_FILES,
           "piecar_stream.py", "requirements-runtime.txt")
SETTINGS = (SERVICE, LOG_SERVICE, EVENTS_SERVICE, "piecar.toml", "PIECAR.TXT", "PIECAR.LOG")


def program_paths():
    yield COMMON.parents[1] / "protocol/robo_protocol.py"
    yield COMMON.parents[1] / "protocol/robo_log.py"
    for name in MODULES:
        yield (COMMON if name in COMMON_FILES else PI) / name
    yield from (SD / name for name in ("piecar_boot.py", "piecar_log.py", "ready-led.sh"))


def boot_path(name):
    return SD / ("PIECAR.LOG.template" if name == "PIECAR.LOG" else name)


def image_sources():
    yield from program_paths()
    yield Path(__file__).resolve().parent.parent / "piecar/parts_bundle.py"
    yield from part_paths()
    yield SD / "packages.sha256"
    yield from map(boot_path, SETTINGS)


def boot_data(name):
    data = boot_path(name).read_bytes().replace(b"\r\n", b"\n")
    if name == "piecar.toml":
        for old, new in ((b'mode = "mock"', b'mode = "drive-v4"'),
                         (b"startup_motion = false", b"startup_motion = true"),
                         (b"connect_sonar = false", b"connect_sonar = true"),
                         (b"camera = false", b"camera = true")):
            if data.count(old) != 1:
                raise ValueError("起動用の車体設定を確認してください。")
            data = data.replace(old, new)
    return data


def stage(directory, cache):
    app = directory / APP
    install_packages(app, cache, SD / "packages.sha256")
    for src in [*program_paths(), HERE.parents[1] / "LICENSE"]:
        if src.is_symlink() or not src.is_file():
            raise ValueError(f"配布ファイルを確認してください: {src}")
        (app / src.name).write_bytes(src.read_bytes().replace(b"\r\n", b"\n"))
    (app / "piecar_parts.py").write_bytes(parts_source())
    manifest = {file.name: digest(file) for file in app.iterdir() if file.is_file()}
    boot_settings = {name: hashlib.sha256(boot_data(name)).hexdigest() for name in SETTINGS}
    (app / "manifest.json").write_text(json.dumps({
        "product": "piecar_bt", "format": PRODUCTS["piecar_bt"], "base": NAME, "base_sha256": SHA,
        "target": "Raspberry Pi 3B/4B / Bluetooth LE",
        "kit": "PieCar for OSOYOO V4.0 Model X + PWM HAT V1.0",
        "mode": "drive-v4", "startup_motion": True,
        "startup_sensor_gate": False, "connect_sonar": True, "camera": True,
        "lcd": "ST7789V 240x240 / SPI0 CE0 / bundled",
        "peer": "first connected bonded device on each boot",
        "files": manifest, "settings": boot_settings,
    }, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return app


def root_files(work, app):
    root = work / "root"
    def read(name):
        return command("debugfs", "-R", f"cat /{name}", root)

    if (not any(row.startswith(b"spi:") for row in read("etc/group").splitlines())
            or b"def spi_write(" not in read("usr/lib/python3/dist-packages/lgpio.py")):
        raise ValueError("OS の SPI グループと lgpio を確認してください。")
    conf = read("etc/bluetooth/main.conf")
    if b"#ControllerMode = dual" not in conf:
        raise ValueError("BlueZの初期設定が想定と異なります。")
    files = {
        f"etc/systemd/system/{SERVICE}": boot_data(SERVICE),
        f"etc/systemd/system/{LOG_SERVICE}": boot_data(LOG_SERVICE),
        f"etc/systemd/system/{EVENTS_SERVICE}": boot_data(EVENTS_SERVICE),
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
    install_root(work, app, files, links, batch)


def prepare(work, cache):
    app = stage(work / "stage", cache)
    boot_files(work, {name: boot_data(name) for name in ("piecar.toml", "PIECAR.TXT", "PIECAR.LOG")})
    root_files(work, app)
    return app / "manifest.json"
