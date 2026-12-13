# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""登録や管理者権限なしで、公式ポータブル版を~/.aidiy/bin/sumatrapdfへ配置する。"""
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
from urllib.request import HTTPRedirectHandler, Request, build_opener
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
        if not req:
            raise ValueError("転送元のリクエストがありません。")
        filename = urlsplit(req.full_url).path.rsplit("/", 1)[-1]
        targets = {
            (OFFICIAL_HOST, f"/dl/rel/{VERSION}/{filename}"),
            ("files.sumatrapdfreader.org", f"/software/sumatrapdf/rel/{VERSION}/{filename}"),
        }
        if url.scheme != "https" or (url.netloc, url.path) not in targets or url.query or url.fragment:
            raise ValueError("公式配布先以外への転送を拒否しました。")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url, archive):
    deadline = time.monotonic() + 45
    received = 0
    request = Request(url, headers={"User-Agent": "AiDiy/2027 (SumatraPDF setup)"})
    with build_opener(OfficialRedirects()).open(request, timeout=12) as response, archive.open("wb") as file:
        while chunk := response.read(64 * 1024):
            received += len(chunk)
            if received > MAX_ARCHIVE or time.monotonic() > deadline:
                raise ValueError("ダウンロードの上限を超えました。")
            file.write(chunk)


def checksum(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def safe_stat(path, is_directory=False):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return None
    valid_type = stat.S_ISDIR if is_directory else stat.S_ISREG
    if (not valid_type(info.st_mode) or
            getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT):
        raise ValueError("リンクまたは通常ではないファイル・フォルダです。")
    return info


def managed_paths(home=None):
    root = (home if home is not None else Path.home()) / ".aidiy"
    folder = root / "bin" / "sumatrapdf"
    safe_stat(root, is_directory=True)
    safe_stat(folder.parent, is_directory=True)
    safe_stat(folder, is_directory=True)
    return folder / "SumatraPDF.exe", folder / ".sumatrapdf-portable.json"


def read_stamp(stamp):
    info = safe_stat(stamp)
    if info is None:
        return None
    if not 0 < info.st_size <= 1024:
        raise ValueError("配置記録を確認できません。")
    record = json.loads(stamp.read_text(encoding="utf-8"))
    if (not isinstance(record, dict) or not re.fullmatch(r"[0-9]+(?:[.][0-9]+){2}", str(record.get("version")))
            or record.get("architecture") not in RELEASES
            or any(not re.fullmatch(r"[0-9a-f]{64}", str(record.get(key)))
                   for key in ("archive_sha256", "exe_sha256"))):
        raise ValueError("配置記録を確認できません。")
    return record


def managed_state(home=None):
    """AiDiyの固定配置先だけを確認する。PATHや外部インストールは変更対象外。"""
    try:
        exe, stamp = managed_paths(home)
        info = safe_stat(exe)
        record = read_stamp(stamp)
        if info is None:
            return "missing", None
        if record and 0 < info.st_size <= MAX_EXE and record["exe_sha256"] == checksum(exe):
            return "managed", record
    except (OSError, ValueError, TypeError, RuntimeError):
        pass
    return "unmanaged", None


def install(home=None, *, force=False, expected=None):
    """(結果, 表示文)。通信・検証失敗時は既存exeを消さない。"""
    if sys.platform != "win32":
        return "skip", ""
    arch = windows_arch()
    if arch not in RELEASES:
        return "warning", "SumatraPDF: Windowsのアーキテクチャを確認できなかったため、配置を見送りました。"
    suffix, archive_sha = RELEASES[arch]
    filename = f"SumatraPDF-{VERSION}{suffix}"
    try:
        state, record = managed_state(home)
        if state == "unmanaged" or (expected is not None and state != expected):
            raise ValueError("AiDiyの配置先・所有元を確認できないか、導入状況が変わりました。")
        if not force and record and (record["version"], record["architecture"], record["archive_sha256"]) == (VERSION, arch, archive_sha):
            return "skip", ""
        exe, stamp = managed_paths(home)
        folder = exe.parent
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
            if managed_state(home) != (state, record):
                raise ValueError("配置状況が変わったため、書き換えません。")
            os.replace(candidate, exe)
            os.replace(new_stamp, stamp)
        return "ok", f"SumatraPDF {VERSION} を配置しました: {exe}"
    except (OSError, HTTPException, ValueError, zipfile.BadZipFile, RuntimeError, NotImplementedError) as exc:
        return "warning", f"SumatraPDFを配置できませんでした（F文書印刷用）: {exc}"


def remove(home=None):
    if sys.platform != "win32":
        return "warning", "Windows専用です。"
    if managed_state(home)[0] != "managed":
        return "warning", "AiDiyが配置したSumatra PDFを確認できないため、削除しません。"
    try:
        exe, stamp = managed_paths(home)
        exe.unlink()
        stamp.unlink()
    except (OSError, ValueError) as exc:
        return "warning", f"Sumatra PDFを削除できませんでした。使用中の場合は閉じてから再試行してください: {exc}"
    return "ok", "AiDiyが配置したSumatra PDFを削除しました。別途導入した版や設定は変更していません。"


def main(args):
    if sys.platform != "win32" or len(args) != 1:
        return 2
    action = args[0]
    if action == "status":
        print(json.dumps({"state": managed_state()[0]}))
        return 0
    if action == "remove":
        status, message = remove()
    elif action in ("install", "reinstall"):
        force = action == "reinstall"
        status, message = install(force=force, expected="managed" if force else "missing")
    else:
        return 2
    print(message)
    return 0 if status == "ok" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
