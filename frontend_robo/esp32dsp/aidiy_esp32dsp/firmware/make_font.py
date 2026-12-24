# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""SIL OFL 1.1 の3書体を本体とプレビュー共通の1ビット字形表に変換。"""
from pathlib import Path
import hashlib
import json
import struct
import sys
import unicodedata

from fontTools.ttLib import TTFont
from PIL import ImageFont, Image, ImageDraw

MANIFEST = json.loads(Path(__file__).with_name("fonts.json").read_text(encoding="utf-8"))


def convert(source, spec, full):
    if hashlib.sha256(source.read_bytes()).hexdigest() != spec["sha256"]:
        raise ValueError(f"{source.name} の内容が異なります。")
    size = spec["size"]
    font = ImageFont.truetype(str(source), size, layout_engine=ImageFont.Layout.BASIC)
    index, bits = bytearray(), bytearray()
    with TTFont(source) as face:
        cmap = face.getBestCmap()
        for code in sorted(cmap):
            char = chr(code)
            if code > 0xffff or unicodedata.category(char)[0] in "CM":
                continue
            # 3 MBのアプリ領域に収めるため、追加書体はJIS X 0208と半角文字を収録する。
            if not full:
                try:
                    char.encode("shift_jis")
                except UnicodeEncodeError:
                    continue
            advance = round(face["hmtx"][cmap[code]][0] * size / face["head"].unitsPerEm)
            advance = min(size, max(1, advance))
            image = Image.new("L", (size, size))
            ImageDraw.Draw(image).text((0, round(size * .875)), char, font=font, fill=255, anchor="ls")
            if not image.getbbox() and not char.isspace():
                continue
            index.extend(struct.pack("<HB", code, advance))
            # 1行ずつのバイト境界を持たず、1文字ずつ詰める。
            strip = Image.frombytes("L", (size * size, 1), image.tobytes())
            bits.extend(strip.point(lambda gray: 255 if gray >= 128 else 0, mode="1").tobytes())
    count = len(index) // 3
    print(f"{source.name}: {count:,} glyphs")
    return struct.pack("<HH", size, count) + index + bits


def build(directory):
    data = bytearray(16)
    data[:4] = b"ADJ1"
    for i, spec in enumerate(MANIFEST["fonts"]):
        struct.pack_into("<I", data, 4 + i * 4, len(data))
        data.extend(convert(directory / (spec["name"] + ".ttf"), spec, i == 0))
    return data


if __name__ == "__main__":
    binary = build(Path(sys.argv[1]))
    print(f"{len(binary):,} bytes  {hashlib.sha256(binary).hexdigest()}")
    Path(sys.argv[2]).write_bytes(binary)
