# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""FFmpeg 3本の既定名は AiDiy 専用配置、PATH の順に解決する。"""
from pathlib import Path
import shutil
import sys


def resolve_ffmpeg(command: str) -> str | None:
    windows = sys.platform == "win32"
    name = command.lower().removesuffix(".exe") if windows else command
    if name in ("ffmpeg", "ffprobe", "ffplay"):
        binary = Path.home() / ".aidiy" / "bin" / "ffmpeg" / (name + (".exe" if windows else ""))
        if binary.is_file():
            return str(binary)
    return shutil.which(command)
