# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""ESP32用の同梱書体・字形表を照合し、通信せず共有キャッシュを用意する。"""
import hashlib
import json
import os
from pathlib import Path
import tempfile
import zipfile

from _robo_messages import info

LIMIT = 8 * 1024 * 1024


def font_directory():
    return Path.home() / ".aidiy" / "chache" / "fonts"


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def bundled_bytes(path):
    if path.is_symlink() or path.resolve() != path or not path.is_file():
        raise ValueError(f"同梱フォントまたはライセンスが見つかりません: {path.name}。AiDiyの配布ファイルを確認してください。")
    with path.open("rb") as source:
        data = source.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError(f"同梱ファイルのサイズが不正です: {path.name}")
    return data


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
    bundled = root.parent / "fonts"
    manifest = json.loads((firmware / "fonts.json").read_text(encoding="utf-8"))
    if directory.resolve() != directory:
        raise ValueError(f"リンク先のフォント保存場所は変更しません。{directory}")
    directory.mkdir(parents=True, exist_ok=True)
    for font in manifest["fonts"]:
        license_file = bundled / (font["name"] + "-OFL.txt")
        notice = bundled_bytes(license_file)
        cache_file(directory / license_file.name, sha256(notice), lambda: notice)
        path = directory / (font["name"] + ".ttf")
        copied = cache_file(path, font["sha256"], lambda: bundled_bytes(bundled / path.name))
        info(f"{font['label']} を{'同梱フォントから配置' if copied else '再利用'}しました。")

    def from_package():
        with zipfile.ZipFile(root / "3_プログラムガイド" / "esp32dsp-USB.zip") as archive:
            name = "esp32dsp.ino.bin"
            if archive.getinfo(name).file_size > 0x300000:
                raise ValueError("転送用アプリのサイズが不正です。")
            return embedded_font(archive.read(name), manifest["sha256"])

    cache_file(directory / manifest["bitmap"], manifest["sha256"], from_package)
    info(f"日本語フォント保存先　{directory}")
