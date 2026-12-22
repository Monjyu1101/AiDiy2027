"""Build a read-verified FAT32 data image without touching physical disks."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "piecar"))
import fat32

PAYLOAD = Path(__file__).resolve().parent / "aidiy_piecar_bt" / "raspi"
COMMON = PAYLOAD.parents[2] / "piecar" / "raspi"
COMMON_FILES = ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py")
DESTINATION = Path.home() / ".aidiy" / "bin" / "piecar" / "piecar-fat32.img"
IMAGE_BYTES = fat32.IMAGE_BYTES
FILES = ("README.TXT", "piecar_check.py", "piecar_ble.py", "piecar_control.py",
         "piecar_motor.py", "piecar_sensors.py", "piecar_camera.py", "piecar_stream.py",
         "requirements-runtime.txt")


def payload_files() -> dict[str, bytes]:
    files = {}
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
    from _build_environment import use_prepared_python
    delegated = use_prepared_python(Path(__file__))
    if delegated is not None:
        return delegated
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DESTINATION, help="Output .img file")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--replace", action="store_true", help="Replace an existing image after verification")
    group.add_argument("--check", action="store_true", help="Read and verify an existing image only")
    args = parser.parse_args()
    try:
        output = args.output.absolute()
        if args.check:
            verify_image(output, payload_files())
            result = "Verified"
        else:
            result = build_image(output, replace=args.replace)
    except ModuleNotFoundError as error:
        parser.exit(1, f"Build dependency missing: {error}. Install requirements-build.txt.\n")
    except Exception as error:
        parser.exit(1, f"PieCar image verification/build failed: {error}\n")
    with output.open("rb") as image:
        digest = hashlib.file_digest(image, "sha256").hexdigest() if hasattr(hashlib, "file_digest") else hashlib.sha256(image.read()).hexdigest()
    print(f"[OK] {result}: {output}")
    print(f"[INFO] SHA-256: {digest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
