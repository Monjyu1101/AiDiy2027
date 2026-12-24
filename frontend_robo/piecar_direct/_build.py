"""piecar_direct の起動用 SD イメージを生成する。物理デバイスには書き込まない。"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "piecar"))
import fat32
from sd_image import direct_protocol

PAYLOAD = Path(__file__).resolve().parent / "raspi"
sys.path.insert(0, str(PAYLOAD))
from device_bundle import programs
IMAGE_BYTES = fat32.IMAGE_BYTES


def payload_files() -> dict[str, bytes]:
    files = programs()
    files["README.TXT"] = (PAYLOAD / "README.TXT").read_bytes()
    files["README.md"] = (PAYLOAD.parent / "README.md").read_bytes()
    files["manifest.json"] = (
        json.dumps(
            {
                "format": "aidiy-piecar-direct-data-v1",
                "bootable": False,
                "stage": "experimental-wifi-direct",
                **direct_protocol(),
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
