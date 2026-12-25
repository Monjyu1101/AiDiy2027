# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""ESP32用の書体と字形表の共有キャッシュ。通信はセットアップのときだけ行う。"""
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import ssl
import tempfile
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener, getproxies, proxy_bypass
import zipfile

from _robo_messages import info

LIMIT = 8 * 1024 * 1024


def font_directory():
    return Path.home() / ".aidiy" / "chache" / "fonts"


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def download(url):
    # この取得時点の設定を使う。他処理のグローバル opener に依存しない。
    proxies = getproxies()
    endpoint = urlsplit(url)
    via_proxy = bool(proxies.get(endpoint.scheme)) and not proxy_bypass(endpoint.netloc)
    route = "プロキシ経由" if via_proxy else "直接接続"
    try:
        with build_opener(ProxyHandler(proxies)).open(url, timeout=45) as response:
            data = response.read(LIMIT + 1)
    except OSError as exc:
        # プロキシURL・認証情報など、生の例外文字列はログに出さない。
        raise ValueError(f"{endpoint.hostname}、{route}：{download_error(exc)}") from exc
    except ValueError as exc:
        raise ValueError(f"{endpoint.hostname}、{route}：接続設定の形式が不正です。") from exc
    if len(data) > LIMIT:
        raise ValueError("フォントが想定サイズを超えています。")
    return data


def download_error(exc):
    if isinstance(exc, HTTPError):
        return "プロキシ認証が必要です（HTTP 407）。" if exc.code == 407 else f"HTTP {exc.code}"
    reason = exc.reason if isinstance(exc, URLError) else exc
    if isinstance(reason, ssl.SSLCertVerificationError):
        return "TLS証明書を検証できません。信頼済みCAを確認してください。"
    if isinstance(reason, TimeoutError):
        return "接続または受信がタイムアウトしました。"
    if isinstance(reason, socket.gaierror):
        return "接続先の名前を解決できません。"
    tunnel = re.match(r"Tunnel connection failed: ([1-5][0-9]{2})\b", str(reason))
    if tunnel:
        status = tunnel[1]
        return "プロキシ認証が必要です（HTTP 407）。" if status == "407" else f"プロキシのCONNECTが拒否されました（HTTP {status}）。"
    if isinstance(reason, ConnectionRefusedError):
        return "接続が拒否されました。"
    return "通信に失敗しました。"


def cache_file(path, expected, fetch):
    if path.is_symlink() or path.resolve() != path:
        raise ValueError(f"リンク先のフォントは変更しません。{path}")
    if path.is_file() and path.stat().st_size <= LIMIT and sha256(path.read_bytes()) == expected:
        return False
    data = fetch()
    if sha256(data) != expected:
        raise ValueError(f"{path.name} のSHA-256が一致しないため保存しません。")
    with tempfile.TemporaryDirectory(dir=path.parent) as scratch:
        temp = Path(scratch) / path.name
        temp.write_bytes(data)
        os.replace(temp, path)
    return True


def embedded_font(app, expected):
    """転送用アプリから同一の字形表を取り出す。PCごとの描画エンジン差を避ける。"""
    start = app.find(b"ADJ1")
    while start >= 0:
        # 先頭16バイトの末尾に最終書体の位置、各書体の先頭に縦横のドット数と字数がある。
        last = start + int.from_bytes(app[start+12:start+16], "little")
        size = int.from_bytes(app[last:last+2], "little")
        count = int.from_bytes(app[last+2:last+4], "little")
        end = last + 4 + count * (3 + (size * size + 7) // 8)
        if start + 16 <= last < end <= len(app) and sha256(app[start:end]) == expected:
            return app[start:end]
        start = app.find(b"ADJ1", start + 4)
    raise ValueError("転送用ZIPに対応する日本語の字形表がありません。")


def prepare_fonts(root, *, directory=None):
    directory = directory or font_directory()
    firmware = root / "aidiy_esp32dsp" / "firmware"
    manifest = json.loads((firmware / "fonts.json").read_text(encoding="utf-8"))
    if directory.resolve() != directory:
        raise ValueError(f"リンク先のフォント保存場所は変更しません。{directory}")
    directory.mkdir(parents=True, exist_ok=True)
    for font in manifest["fonts"]:
        license_file = firmware / (font["name"] + "-OFL.txt")
        cache_file(directory / license_file.name, sha256(license_file.read_bytes()), license_file.read_bytes)
        path = directory / (font["name"] + ".ttf")
        def fetch_font():
            try:
                return download(font["url"])
            except ValueError as exc:
                raise ValueError(f"{font['label']} の取得に失敗しました。{exc}") from exc

        fetched = cache_file(path, font["sha256"], fetch_font)
        info(f"{font['label']} を{'取得' if fetched else '再利用'}しました。")

    def from_package():
        with zipfile.ZipFile(root / "3_プログラムガイド" / "esp32dsp-USB.zip") as archive:
            name = "esp32dsp.ino.bin"
            if archive.getinfo(name).file_size > 0x300000:
                raise ValueError("転送用アプリのサイズが不正です。")
            return embedded_font(archive.read(name), manifest["sha256"])

    cache_file(directory / manifest["bitmap"], manifest["sha256"], from_package)
    info(f"日本語フォント保存先　{directory}")
