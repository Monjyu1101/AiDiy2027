# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""登録や管理者権限なしで、公式ポータブル版をAiDiy専用のbinへ配置する。"""
import hashlib
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import stat
import sys
from tempfile import TemporaryDirectory
import time
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
import zipfile

VERSION = "3.6.1"
OFFICIAL_HOST = "www.sumatrapdfreader.org"
MAX_ARCHIVE = 24 * 1024 * 1024
MAX_EXE = 48 * 1024 * 1024
RELEASES = {
    "amd64": ("-64", "98b33a518d42986856d225064b0cd2d3643ecf78cbf84ab873d26cc51877a544"),
    "arm64": ("-arm64", "f21091ca6741e4049b0ca375121708a7959803d39336f0468084808943667ffe"),
    "x86": ("", "670e694a5c91633d28ab0df689b4dbf92021183cfe82270ae552cb617a0a07ed"),
}


def windows_arch(env=None):
    env = os.environ if env is None else env
    # WOW64では、Python自身でなくOSネイティブの実行形式を選ぶ。
    arch = (env.get("PROCESSOR_ARCHITEW6432") or env.get("PROCESSOR_ARCHITECTURE") or "").lower()
    return {"amd64": "amd64", "x86_64": "amd64", "arm64": "arm64", "aarch64": "arm64",
            "x86": "x86", "i386": "x86", "i686": "x86"}.get(arch)


class OfficialRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        url = urlsplit(newurl)
        if (url.scheme != "https" or url.netloc != OFFICIAL_HOST or
                not url.path.startswith(f"/dl/rel/{VERSION}/")):
            raise ValueError("公式配布先以外への転送を拒否しました。")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url, archive):
    deadline = time.monotonic() + 45
    received = 0
    with build_opener(OfficialRedirects()).open(url, timeout=12) as response, archive.open("wb") as file:
        while chunk := response.read(64 * 1024):
            received += len(chunk)
            if received > MAX_ARCHIVE or time.monotonic() > deadline:
                raise ValueError("ダウンロードの上限を超えました。")
            file.write(chunk)


def checksum(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def metadata_matches(exe, stamp, arch, archive_sha):
    if not exe.is_file() or exe.is_symlink() or not 0 < exe.stat().st_size <= MAX_EXE:
        return False
    try:
        if not stamp.is_file() or stamp.is_symlink() or stamp.stat().st_size > 1024:
            return False
        current = json.loads(stamp.read_text(encoding="utf-8"))
        return (isinstance(current, dict) and
                (current.get("version"), current.get("architecture"), current.get("archive_sha256"))
                == (VERSION, arch, archive_sha) and current.get("exe_sha256") == checksum(exe))
    except (OSError, ValueError):
        return False


def install(home=None):
    """(結果, 表示文)。通信・検証失敗時は既存exeを消さず、セットアップ本体を続行する。"""
    if sys.platform != "win32":
        return "skip", ""
    arch = windows_arch()
    if arch not in RELEASES:
        return "warning", "SumatraPDF: Windowsのアーキテクチャを確認できなかったため、配置を見送りました。"
    suffix, archive_sha = RELEASES[arch]
    filename = f"SumatraPDF-{VERSION}{suffix}"
    folder = (home if home is not None else Path.home()) / ".aidiy" / "bin"
    exe, stamp = folder / "SumatraPDF.exe", folder / ".sumatrapdf-portable.json"
    try:
        if metadata_matches(exe, stamp, arch, archive_sha):
            return "skip", ""
        folder.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(prefix=".sumatra-", dir=folder) as temp:
            temp = Path(temp)
            archive, candidate, new_stamp = temp / "portable.zip", temp / exe.name, temp / stamp.name
            download(f"https://{OFFICIAL_HOST}/dl/rel/{VERSION}/{filename}.zip", archive)
            if checksum(archive) != archive_sha:
                raise ValueError("公式ZIPの照合値が一致しません。")
            with zipfile.ZipFile(archive) as package:
                name = re.compile(r"SumatraPDF-" + re.escape(VERSION) + r"(?:-64|-arm64)?[.]exe", re.I)
                entries = [entry for entry in package.infolist() if name.fullmatch(entry.filename)]
                if len(entries) != 1 or not 0 < entries[0].file_size <= MAX_EXE or stat.S_ISLNK(entries[0].external_attr >> 16):
                    raise ValueError("公式ZIP内の実行ファイルを確認できません。")
                with package.open(entries[0]) as source:
                    data = source.read(MAX_EXE + 1)
                if len(data) != entries[0].file_size or not data.startswith(b"MZ"):
                    raise ValueError("実行ファイルの形式を確認できません。")
                candidate.write_bytes(data)
            new_stamp.write_text(json.dumps({"version": VERSION, "architecture": arch, "archive_sha256": archive_sha,
                                             "exe_sha256": hashlib.sha256(data).hexdigest()}), encoding="utf-8")
            os.replace(candidate, exe)
            os.replace(new_stamp, stamp)
        return "ok", f"SumatraPDF {VERSION} を配置しました: {exe}"
    except (OSError, HTTPException, ValueError, zipfile.BadZipFile, RuntimeError, NotImplementedError) as exc:
        return "warning", f"SumatraPDFを配置できませんでした（F印刷用）。セットアップは続行します: {exc}"
