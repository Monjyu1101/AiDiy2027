"""piecar_direct の起動用 SD イメージを生成する。物理デバイスには書き込まない。"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "piecar"))
import fat32

PAYLOAD = Path(__file__).resolve().parent / "raspi"
COMMON = PAYLOAD.parents[1] / "piecar" / "raspi"
COMMON_FILES = ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py")
IMAGE_BYTES = fat32.IMAGE_BYTES
FILES = ("README.TXT", "serve.py", "start-direct.py", "direct_radio.py", "direct_program.py",
         "direct_app.py", "pair-p2p.sh", "direct-ip.sh", *COMMON_FILES)


def payload_files() -> dict[str, bytes]:
    files = {}
    for name in FILES:
        source = COMMON if name in COMMON_FILES else PAYLOAD
        path = source / name
        if path.is_symlink() or not path.is_file() or path.resolve().parent != source:
            raise ValueError(f"Invalid payload file: {path}")
        data = path.read_bytes()
        files[name] = data.replace(b"\r\n", b"\n") if name.endswith(".sh") else data
    files["README.md"] = (PAYLOAD.parent / "README.md").read_bytes()
    files["manifest.json"] = (
        json.dumps(
            {
                "format": "aidiy-piecar-direct-data-v1",
                "bootable": False,
                "stage": "experimental-wifi-direct",
                "files": {name: hashlib.sha256(data).hexdigest() for name, data in files.items()},
            },
            indent=2,
            sort_keys=True,
        ) + "\n"
    ).encode("utf-8")
    return files


def verify_image(image: Path, files: dict[str, bytes]) -> None:
    fat32.verify_image(image, files, directory="PIECAR-DIRECT")


def build_image(output: Path, *, replace: bool) -> str:
    return fat32.build_image(output, payload_files(), replace=replace, directory="PIECAR-DIRECT", label="AIDIYDIRECT")


def main() -> int:
    from _build_environment import run_build
    return run_build(Path(__file__), "piecar_direct", "piecar-direct-fat32.img", build_image,
                     lambda output: verify_image(output, payload_files()))


if __name__ == "__main__":
    raise SystemExit(main())
