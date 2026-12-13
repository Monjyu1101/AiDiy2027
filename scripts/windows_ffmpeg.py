# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""Diag の Windows x64 用 FFmpeg 一式。PATH や別のインストール先は変更しない。"""
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
import time
from urllib.request import HTTPRedirectHandler, Request, build_opener
import zipfile

if __package__:
    from .windows_sumatra import checksum, safe_stat, windows_arch
else:
    # Diag は -I で起動するため、同梱スクリプトの場所だけを追加する。
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from windows_sumatra import checksum, safe_stat, windows_arch

PACKAGE = "ffmpeg-9.1-essentials_build"
URL = f"https://www.gyan.dev/ffmpeg/builds/packages/{PACKAGE}.zip"
SHA256 = "b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd"
FILES = ("ffmpeg.exe", "ffprobe.exe", "ffplay.exe", "LICENSE", "README.txt")
STAMP = ".ffmpeg-portable.json"


class DirectOnly(HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("固定配布先以外への転送は許可していません。")


def download(archive):
    request = Request(URL, headers={"User-Agent": "AiDiy/2027 (FFmpeg setup)"})
    end = time.monotonic() + 540
    with build_opener(DirectOnly()).open(request, timeout=45) as response, archive.open("xb") as out:
        while chunk := response.read(256 * 1024):
            out.write(chunk)
            if out.tell() % (16 * 1024**2) == 0:
                print(f"FFmpeg ZIP: {out.tell() // 1024**2} MiB 取得", flush=True)
            if out.tell() > 180 * 1024**2 or time.monotonic() > end:
                raise ValueError("ダウンロードの上限を超えました。")


def folder_for(home):
    root = home / ".aidiy"
    folder = root / "bin" / "ffmpeg"
    for path in (root, folder.parent, folder):
        safe_stat(path, is_directory=True)
    return folder


def state(home):
    """記録のない配置・追加ファイル・リンク・変更済みファイルには触れない。"""
    try:
        folder = folder_for(home)
        if not folder.exists() or not any(folder.iterdir()):
            return "missing"
        if {p.name for p in folder.iterdir()} != {*FILES, STAMP}:
            return "unmanaged"
        if not 0 < safe_stat(folder / STAMP).st_size <= 2048:
            return "unmanaged"
        record = json.loads((folder / STAMP).read_text(encoding="utf-8"))
        if not isinstance(record, dict) or record.get("owner") != "aidiy-ffmpeg":
            return "unmanaged"
        for name in FILES:
            path = folder / name
            if not 0 < safe_stat(path).st_size <= 256 * 1024**2 or checksum(path) != record[name]:
                return "unmanaged"
        return "managed"
    except (OSError, ValueError, KeyError, AttributeError):
        return "unmanaged"


def prepare(temp):
    archive = temp / "ffmpeg.zip"
    download(archive)
    if checksum(archive) != SHA256:
        raise ValueError("配布 ZIP の SHA-256 が一致しません。")
    new = temp / "new"
    new.mkdir()
    record = {"owner": "aidiy-ffmpeg", "package": PACKAGE}
    with zipfile.ZipFile(archive) as z:
        for name in FILES:
            source = PACKAGE + ("/bin/" if name.endswith(".exe") else "/") + name
            info = z.getinfo(source)
            if not 0 < info.file_size <= 256 * 1024**2:
                raise ValueError("配布ファイルのサイズが不正です。")
            with z.open(info) as src, (new / name).open("xb") as dst:
                shutil.copyfileobj(src, dst)
            record[name] = checksum(new / name)
    (new / STAMP).write_text(json.dumps(record), encoding="utf-8")
    return new


def change(home, action):
    expected = {"install": "missing", "reinstall": "managed", "remove": "managed"}[action]
    folder = folder_for(home)
    if state(home) != expected:
        raise ValueError("配置状況が変わったか、管理対象外です。")
    folder.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".ffmpeg-", dir=folder.parent) as tmp:
        new = None if action == "remove" else prepare(Path(tmp))
        if state(home) != expected:
            raise ValueError("配置状況が変わったため中止しました。")
        # 旧版は交換成功まで作業用一時領域の外に残す。
        old = folder.with_name(".ffmpeg-previous")
        if expected == "managed":
            if old.exists() or old.is_symlink():
                raise ValueError("前回の退避先を確認してください。")
            folder.rename(old)
        elif folder.exists():
            folder.rmdir()
        try:
            if new:
                new.rename(folder)
        except OSError:
            if expected == "managed":
                old.rename(folder)
            raise
        if expected == "managed":
            for name in (*FILES, STAMP):
                (old / name).unlink()
            old.rmdir()


if __name__ == "__main__":
    home = Path.home()
    if sys.platform != "win32" or windows_arch() != "amd64":
        print(json.dumps({"state": "unsupported"}))
        sys.exit(0 if sys.argv[1:] == ["status"] else 1)
    if sys.argv[1:] == ["status"]:
        print(json.dumps({"state": state(home)}))
    elif len(sys.argv) == 2 and sys.argv[1] in {"install", "reinstall", "remove"}:
        try:
            change(home, sys.argv[1])
            print("FFmpeg 一式の操作が完了しました。")
        except Exception as exc:
            print(f"FFmpeg の操作に失敗しました: {exc}")
            sys.exit(1)
    else:
        sys.exit(2)
