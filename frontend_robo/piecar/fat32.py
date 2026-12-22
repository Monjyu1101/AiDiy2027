"""Read and verify regular-file FAT32 payloads without touching physical disks."""
import os
from pathlib import Path
import tempfile

IMAGE_BYTES = 64 * 1024 * 1024

def verify_image(image: Path, files: dict[str, bytes], *, directory: str) -> None:
    from pyfatfs.PyFat import PyFat
    from pyfatfs.PyFatFS import PyFatFS

    with PyFatFS(str(image), read_only=True) as filesystem:
        if filesystem.fs.fat_type != PyFat.FAT_TYPE_FAT32 or image.stat().st_size != IMAGE_BYTES:
            raise ValueError("Unexpected FAT type or image size")
        if set(filesystem.listdir("/")) != {directory}:
            raise ValueError("Unexpected entries in the image root")
        if set(filesystem.listdir(f"/{directory}")) != set(files):
            raise ValueError("Unexpected payload file list")
        for name, expected in files.items():
            if filesystem.readbytes(f"/{directory}/{name}") != expected:
                raise ValueError(f"Image contents do not match: {name}")


def build_image(output: Path, files: dict[str, bytes], *, replace: bool, directory: str, label: str) -> str:
    from pyfatfs.PyFat import PyFat
    from pyfatfs.PyFatFS import PyFatFS

    if output.suffix.lower() != ".img" or output.is_symlink():
        raise ValueError("The output must be a regular .img file")
    if output.exists():
        if not output.is_file():
            raise ValueError("The output path is not a regular file")
        if not replace:
            verify_image(output, files, directory=directory)
            return "Existing image verified"
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".piecar-build-", dir=output.parent) as scratch:
        work = Path(scratch) / "piecar.img"
        work.touch(exist_ok=False)
        formatter = PyFat()
        try:
            formatter.mkfs(str(work), fat_type=PyFat.FAT_TYPE_FAT32, size=IMAGE_BYTES, label=label)
        finally:
            if formatter.initialized:
                formatter.close()
        with PyFatFS(str(work)) as filesystem:
            filesystem.makedir(f"/{directory}")
            for name, data in files.items():
                filesystem.writebytes(f"/{directory}/{name}", data)
        verify_image(work, files, directory=directory)
        if replace:
            os.replace(work, output)
        else:
            # Publish without clobbering a file created during the build.
            os.link(work, output)
    return "Built and verified"
