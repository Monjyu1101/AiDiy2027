"""piecar_bt の起動用 SD イメージを生成する。物理デバイスには書き込まない。"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "piecar"))
import fat32
from parts_bundle import parts_source

PAYLOAD = Path(__file__).resolve().parent / "aidiy_piecar_bt" / "raspi"
COMMON = PAYLOAD.parents[2] / "piecar" / "raspi"
COMMON_FILES = ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py", "piecar_monitor.py",
                "commands.json", "piecar_devices.py", "piecar_history.py")
IMAGE_BYTES = fat32.IMAGE_BYTES
FILES = ("README.TXT", "piecar_check.py", "piecar_ble.py", *COMMON_FILES, "piecar_camera.py", "piecar_stream.py",
         "requirements-runtime.txt")


def payload_files() -> dict[str, bytes]:
    files = {"piecar_parts.py": parts_source(),
             "robo_log.py": (COMMON.parents[1] / "protocol/robo_log.py").read_bytes(),
             "robo_protocol.py": (COMMON.parents[1] / "protocol/robo_protocol.py").read_bytes()}
    for name in FILES:
        source = COMMON if name in COMMON_FILES else PAYLOAD
        path = source / name
        if path.is_symlink() or not path.is_file() or path.resolve().parent != source:
            raise ValueError(f"Invalid payload file: {path}")
        files[name] = path.read_bytes()
    files["manifest.json"] = (
        json.dumps(
            {
                "format": "aidiy-piecar-data-v1",
                "bootable": False,
                "stage": "experimental-ble-manual-control",
                "files": {name: hashlib.sha256(data).hexdigest() for name, data in files.items()},
            },
            indent=2,
            sort_keys=True,
        ) + "\n"
    ).encode("utf-8")
    return files


def verify_image(image: Path, files: dict[str, bytes]) -> None:
    fat32.verify_image(image, files, directory="PIECAR")


def build_image(output: Path, *, replace: bool) -> str:
    return fat32.build_image(output, payload_files(), replace=replace, directory="PIECAR", label="AIDIYPIECAR")


def main() -> int:
    from _build_environment import run_build
    return run_build(Path(__file__), "piecar_bt", "piecar-fat32.img", build_image,
                     lambda output: verify_image(output, payload_files()))


if __name__ == "__main__":
    raise SystemExit(main())
