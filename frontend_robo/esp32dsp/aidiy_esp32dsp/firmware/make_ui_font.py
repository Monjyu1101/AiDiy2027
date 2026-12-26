# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""待受・タッチ画面用。使う文字だけを実寸の16階調で収録する。再生成時のみPillowが必要。"""
import hashlib
import json
from pathlib import Path
import re
import struct

from PIL import ImageFont

ROOT = Path(__file__).resolve().parent
FONTS = ROOT.parents[2] / "fonts"
OUTPUT = ROOT / "assets/ui-font-v1.bin"


def characters():
    # 共通ラベルは16px。大きい文字は指定したサイズだけを収録する。
    ui = "".join((ROOT / f"esp32dsp/{name}.h").read_text(encoding="utf-8")
                 for name in ("ui_draw", "touch_ui"))
    labels = "".join(re.findall(r'u"([^"]*)"', ui))
    digits = "0123456789"
    states = "在席離席出張会議休憩退社"
    return {
        14: "上下にスワイプ　・　長押しで補正3回タップで戻るドラッグで移動　タップで発射メニュー",
        15: "https://github.com/Monjyu1101/AiDiy2027 Starting Bluetooth... Bluetooth init MTU start failed",
        16: labels + digits + "3回タップでメニューAiDiy ESP32 Display B,MiB SDimages未検出検索中枚読込エラー写真なし準備形式非対応不足",
        18: digits + "左上右下中央 /",
        19: "キャリブレーションタッチメニュー機器状況もぐらタッチ",
        20: digits + "Bluetooth ready",
        23: "補正完了補正をやり直します",
        24: digits + "＋−×÷＝±←AC.%時間です",
        28: digits + "AiDiy ESP32 Display GAME OVER WAVE CLEAR-.:",
        32: states,
        44: digits + ".:",
        120: states,
    }


def compress(pixels):
    """完全な透明・不透明が連続する部分を「値、個数」にする。画素値は変えない。"""
    result = bytearray()
    i = 0
    while i < len(pixels):
        value = pixels[i]
        result.append(value)
        i += 1
        if value in (0, 255):
            start = i - 1
            while i < len(pixels) and i - start < 255 and pixels[i] == value:
                i += 1
            result.append(i - start)
    return result


def build():
    spec = json.loads((ROOT / "fonts.json").read_text(encoding="utf-8"))["fonts"]
    for entry in (spec[0], spec[2]):
        path = FONTS / (entry["name"] + ".ttf")
        if hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
            raise ValueError(f"{path.name} の照合に失敗しました。")
    index, data = bytearray(), bytearray()
    for size, chars in sorted(characters().items()):
        # 数字とスコアは同じ幅で揃え、見出し・URLは丸ゴシックで組む。
        fonts = [ImageFont.truetype(FONTS / (f["name"] + ".ttf"), size,
                                    layout_engine=ImageFont.Layout.BASIC) for f in (spec[0], spec[2])]
        for char in sorted(set(chars)):
            score = (size == 16 and char.isascii()) or (size in (18, 20, 24, 44) and char.isdigit())
            font = fonts[0 if score else 1]
            mask, (dx, dy) = font.getmask2(char, mode="L", anchor="ls")
            width, height = mask.size
            index.extend(struct.pack("<II", size << 16 | ord(char), len(data)))
            # 画素の被覆率を2点ずつ詰める。各字形はバイト境界から始まる。
            levels = [(v + 8) // 17 for v in mask] + [0]
            pixels = bytes(a << 4 | b for a, b in zip(levels[::2], levels[1::2]))
            runs = compress(pixels)
            if width >= 128:
                raise ValueError("字形の幅が127画素を超えています。")
            if len(runs) < len(pixels):
                width |= 128
                pixels = runs
            data.extend(struct.pack("<BBBbb", round(font.getlength(char)), width, height,
                                    dx, dy + round(size * 0.84)))
            data.extend(pixels)
    return b"UIA1" + struct.pack("<I", len(index) // 8) + index + data


if __name__ == "__main__":
    blob = build()
    OUTPUT.write_bytes(blob)
    print(f"{OUTPUT.name}  {len(blob):,} bytes")
