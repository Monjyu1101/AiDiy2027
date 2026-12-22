"""Build a read-verified FAT32 data image without touching physical disks."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile

PAYLOAD = Path(__file__).resolve().parent / "aidiy_piecar_bt" / "raspi"
COMMON = PAYLOAD.parents[2] / "piecar" / "raspi"
COMMON_FILES = ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py")
DESTINATION = Path.home() / ".aidiy" / "bin" / "piecar" / "piecar-fat32.img"
IMAGE_BYTES = 64 * 1024 * 1024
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
    from pyfatfs.PyFat import PyFat
    from pyfatfs.PyFatFS import PyFatFS

    with PyFatFS(str(image), read_only=True) as filesystem:
        if filesystem.fs.fat_type != PyFat.FAT_TYPE_FAT32 or image.stat().st_size != IMAGE_BYTES:
            raise ValueError("Unexpected FAT type or image size")
        if set(filesystem.listdir("/")) != {"PIECAR"}:
            raise ValueError("Unexpected entries in the image root")
        if set(filesystem.listdir("/PIECAR")) != set(files):
            raise ValueError("Unexpected payload file list")
        for name, expected in files.items():
            if filesystem.readbytes(f"/PIECAR/{name}") != expected:
                raise ValueError(f"Image contents do not match: {name}")


def build_image(output: Path, *, replace: bool) -> str:
    from pyfatfs.PyFat import PyFat
    from pyfatfs.PyFatFS import PyFatFS

    if output.suffix.lower() != ".img" or output.is_symlink():
        raise ValueError("The output must be a regular .img file")
    files = payload_files()
    if output.exists():
        if not output.is_file():
            raise ValueError("The output path is not a regular file")
        if not replace:
            verify_image(output, files)
            return "Existing image verified"
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".piecar-build-", dir=output.parent) as scratch:
        work = Path(scratch) / "piecar.img"
        work.touch(exist_ok=False)
        formatter = PyFat()
        try:
            formatter.mkfs(str(work), fat_type=PyFat.FAT_TYPE_FAT32, size=IMAGE_BYTES, label="AIDIYPIECAR")
        finally:
            if formatter.initialized:
                formatter.close()
        with PyFatFS(str(work)) as filesystem:
            filesystem.makedir("/PIECAR")
            for name, data in files.items():
                filesystem.writebytes(f"/PIECAR/{name}", data)
        verify_image(work, files)
        if replace:
            os.replace(work, output)
        else:
            # Publish without clobbering a file created during the build.
            os.link(work, output)
    return "Built and verified"


def main() -> int:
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
