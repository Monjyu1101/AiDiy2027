"""Wi-Fi Direct 版のプログラムを Raspberry Pi OS に組み込む。入口は _build.py。"""
import json
from _build import COMMON, COMMON_FILES, FILES, PAYLOAD
from sd_image import NAME, PRODUCTS, SHA, boot_files, command, digest, install_packages, install_root

SD = PAYLOAD.parent / "sd"
SERVICE = "aidiy-piecar-direct.service"


def prepare(work, cache):
    app = work / "stage/opt/aidiy/piecar-direct"
    install_packages(app, cache)
    sources = [(COMMON if name in COMMON_FILES else PAYLOAD) / name for name in FILES if name != "README.TXT"]
    for src in [*sources, SD / "PIECAR.TXT", PAYLOAD.parents[2] / "LICENSE"]:
        if src.is_symlink() or not src.is_file():
            raise ValueError(f"配布ファイルを確認してください: {src}")
        (app / src.name).write_bytes(src.read_bytes().replace(b"\r\n", b"\n"))
    boot_files(work, {"PIECAR.TXT": (app / "PIECAR.TXT").read_bytes()})
    for program in ("usr/sbin/wpa_cli", "usr/sbin/iw", "usr/sbin/ip", "usr/sbin/dnsmasq", "usr/bin/rpicam-vid",
                    "usr/bin/openssl", "usr/bin/unshare", "usr/bin/setpriv", "usr/bin/prlimit",
                    "usr/lib/python3/dist-packages/gpiozero/__init__.py",
                    "usr/lib/python3/dist-packages/lgpio.py"):
        if b"Inode:" not in command("debugfs", "-R", "stat /" + program, work / "root"):
            raise ValueError(f"Wi-Fi Direct 用のコマンドがありません: {program}")
    manifest = app / "manifest.json"
    manifest.write_text(json.dumps({
        "product": "piecar_direct", "format": PRODUCTS["piecar_direct"],
        "base": NAME, "base_sha256": SHA, "target": "Raspberry Pi 3B/4B / Wi-Fi Direct",
        "mode": "mock", "startup_motion": False, "autostart": False,
        "supported_modes": ["mock", "drive-v4"], "application_update": "piecar-direct-app-v1",
        "lcd": "ST7789V 240x240 / SPI0 CE0 / PC-signed program",
        "files": {file.name: digest(file) for file in app.iterdir() if file.is_file()},
    }, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    # 公式 OS の初回設定を保つ。認証ファイルや PC 固有の情報は収録しない。
    # ペアリング・認証設定・模擬起動の確認後に利用者がサービスを有効化する。
    install_root(work, app, {
        f"etc/systemd/system/{SERVICE}": (SD / SERVICE).read_bytes().replace(b"\r\n", b"\n"),
        "etc/modules-load.d/aidiy-piecar-direct.conf": b"i2c-dev\n",
    }, {}, ["mkdir /opt/aidiy"])
    return manifest
