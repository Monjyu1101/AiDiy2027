"""固定側の ST7789V 出力。表示プログラムには GPIO も SPI も渡さない。"""
from contextlib import contextmanager, ExitStack
from functools import lru_cache
from math import isqrt
from threading import Event, Thread
from time import monotonic, sleep
from piecar_monitor import STANDBY, _title

SIDE = 240
PREVIEW_SIZE = (96, 60)
PREVIEW_AGE = .65
JPEG_LIMIT = 262144
RST, DC = 17, 25  # BCM。SPI0 は MOSI=10、SCLK=11、CE0=8。BL には触れない。
SPI_HZ = 16_000_000
COLORS = tuple(n.to_bytes(2, "big") for n in
               (0x08E4, 0x1968, 0x9D97, 0xF7BF, 0x4F17, 0xFD87, 0x0000,
                0x1082, 0x528A, 0xAD55))  # 待機画面の背景・区切り・文字
MIC_BAR, MIC_TIP = b"\x90\xe6", b"\xf2\x08"
PLAY_BAR, PLAY_TIP = b"\x03\xd1", b"\x06\xdb"
# 文字の各行を左から上位ビットで表す。追加フォントのない OS Lite 用の自作字形。
LATIN = {
    "A": (14, 17, 17, 31, 17, 17, 17), "D": (30, 17, 17, 17, 17, 17, 30),
    "G": (15, 16, 16, 23, 17, 17, 15), "H": (17, 17, 17, 31, 17, 17, 17),
    "O": (14, 17, 17, 17, 17, 17, 14), "R": (30, 17, 17, 30, 20, 18, 17),
    "S": (15, 16, 16, 14, 1, 1, 30), "U": (17, 17, 17, 17, 17, 17, 14),
    "V": (17, 17, 17, 17, 17, 10, 4), "Y": (17, 17, 10, 4, 4, 4, 4),
    "0": (14, 17, 19, 21, 25, 17, 14), "1": (4, 12, 4, 4, 4, 4, 14),
    "2": (14, 17, 1, 2, 4, 8, 31), "3": (30, 1, 1, 14, 1, 1, 30),
    "4": (2, 6, 10, 18, 31, 2, 2), "5": (31, 16, 16, 30, 1, 1, 30),
    "6": (6, 8, 16, 30, 17, 17, 14), "7": (31, 1, 2, 4, 8, 8, 8),
    "8": (14, 17, 17, 14, 17, 17, 14), "9": (14, 17, 17, 15, 1, 2, 12),
    ".": (0, 0, 0, 0, 0, 6, 6), "-": (0, 0, 0, 31, 0, 0, 0),
    "%": (25, 25, 2, 4, 8, 19, 19), ">": (0, 8, 4, 2, 4, 8, 0),
    "P": (30, 17, 17, 30, 16, 16, 16), "i": (4, 0, 12, 4, 4, 4, 14),
    "e": (0, 0, 14, 17, 31, 16, 14), "C": (15, 16, 16, 16, 16, 16, 15),
    "a": (0, 0, 14, 1, 15, 17, 15), "r": (0, 0, 22, 25, 16, 16, 16),
    "c": (0, 0, 15, 16, 16, 16, 15), "m": (0, 0, 26, 21, 21, 21, 21),
    "L": (16, 16, 16, 16, 16, 16, 31), "I": (14, 4, 4, 4, 4, 4, 14),
    "N": (17, 25, 25, 21, 19, 19, 17), "E": (31, 16, 16, 30, 16, 16, 31),
    "B": (30, 17, 17, 30, 17, 17, 30), "T": (31, 4, 4, 4, 4, 4, 4),
    "F": (31, 16, 16, 30, 16, 16, 16),
    "W": (17, 17, 17, 21, 21, 21, 10), "M": (17, 27, 21, 21, 17, 17, 17),
}
KANJI = {
    "自": (0x060, 0x080, 0x3fe, 0x202, 0x202, 0x3fe, 0x202, 0x3fe, 0x202, 0x3fe, 0x202),
    "律": (0x108, 0x27e, 0x40a, 0x17f, 0x20a, 0x67e, 0x208, 0x27e, 0x208, 0x2ff, 0x208),
    "登": (0x392, 0x28d, 0x10a, 0x2fa, 0x401, 0x1fc, 0x104, 0x1fc, 0x088, 0x050, 0x7ff),
    "録": (0x11e, 0x282, 0x45e, 0x382, 0x13f, 0x7c4, 0x125, 0x55e, 0x50d, 0x1e4, 0x60c),
    "確": (0x024, 0x7bf, 0x129, 0x112, 0x3af, 0x2ca, 0x6af, 0x2aa, 0x2af, 0x3aa, 0x03f),
    "認": (0x23f, 0x109, 0x799, 0x015, 0x323, 0x000, 0x788, 0x496, 0x4a9, 0x7a9, 0x48e),
    "無": (0x100, 0x3ff, 0x554, 0x154, 0x7ff, 0x154, 0x154, 0x3fe, 0x000, 0x24a, 0x449),
    "線": (0x108, 0x25e, 0x592, 0x31e, 0x252, 0x7de, 0x108, 0x559, 0x556, 0x525, 0x10c),
    "接": (0x208, 0x23f, 0x792, 0x23f, 0x288, 0x33f, 0x612, 0x224, 0x218, 0x226, 0x641),
    "続": (0x108, 0x27f, 0x488, 0x33e, 0x240, 0x7bf, 0x121, 0x552, 0x552, 0x522, 0x143),
    "証": (0x200, 0x13f, 0x784, 0x004, 0x324, 0x027, 0x7a4, 0x4a4, 0x4a4, 0x7a4, 0x4ff),
    "通": (0x47e, 0x214, 0x008, 0x0ff, 0x689, 0x2ff, 0x289, 0x2ff, 0x289, 0x58b, 0x0ff),
    "信": (0x110, 0x108, 0x2ff, 0x200, 0x67e, 0x200, 0x27e, 0x200, 0x27e, 0x242, 0x27e),
    "準": (0x424, 0x27f, 0x0a4, 0x67e, 0x224, 0x07e, 0x224, 0x47f, 0x020, 0x7ff, 0x020),
    "備": (0x124, 0x17f, 0x224, 0x2ff, 0x684, 0x2bf, 0x2a5, 0x2bf, 0x2a5, 0x33f, 0x325),
    "制": (0x285, 0x3f5, 0x485, 0x085, 0x7f5, 0x085, 0x3f5, 0x295, 0x291, 0x2d1, 0x083),
    "御": (0x247, 0x4f5, 0x055, 0x255, 0x1f5, 0x245, 0x6d5, 0x2d5, 0x2f7, 0x304, 0x204),
    "更": (0x7ff, 0x020, 0x3fe, 0x222, 0x3fe, 0x222, 0x3fe, 0x120, 0x0c0, 0x138, 0x607),
    "新": (0x103, 0x7ec, 0x248, 0x7e8, 0x10f, 0x7ea, 0x10a, 0x38a, 0x552, 0x112, 0x322),
    "器": (0x3de, 0x252, 0x3de, 0x024, 0x7ff, 0x088, 0x707, 0x3de, 0x252, 0x252, 0x3de),
    "中": (0x020, 0x020, 0x3fe, 0x222, 0x222, 0x222, 0x3fe, 0x222, 0x020, 0x020, 0x020),
    "失": (0x020, 0x120, 0x120, 0x3fe, 0x420, 0x020, 0x7ff, 0x050, 0x088, 0x104, 0x603),
    "敗": (0x788, 0x488, 0x79f, 0x492, 0x7aa, 0x48a, 0x784, 0x004, 0x30a, 0x491, 0x421),
    "速": (0x410, 0x2ff, 0x010, 0x0fe, 0x092, 0x6fe, 0x238, 0x254, 0x292, 0x300, 0x4ff),
    "度": (0x020, 0x3ff, 0x244, 0x3ff, 0x244, 0x27c, 0x200, 0x2fe, 0x244, 0x238, 0x4c7),
    "前": (0x104, 0x088, 0x7ff, 0x000, 0x3c2, 0x24a, 0x3ca, 0x24a, 0x3ca, 0x242, 0x2c6),
    "進": (0x024, 0x244, 0x17f, 0x0c8, 0x07f, 0x648, 0x27f, 0x248, 0x27f, 0x500, 0x0ff),
    "後": (0x208, 0x412, 0x10c, 0x212, 0x67f, 0x210, 0x23e, 0x252, 0x214, 0x208, 0x277),
    "退": (0x0fe, 0x282, 0x1fe, 0x082, 0x0fe, 0x692, 0x28c, 0x2e8, 0x286, 0x500, 0x0ff),
    "左": (0x040, 0x040, 0x7ff, 0x080, 0x080, 0x1fe, 0x110, 0x210, 0x410, 0x010, 0x1ff),
    "右": (0x040, 0x040, 0x7ff, 0x080, 0x080, 0x1fe, 0x182, 0x282, 0x482, 0x0fe, 0x082),
    "折": (0x203, 0x23c, 0x7a0, 0x220, 0x23f, 0x3a4, 0x624, 0x224, 0x244, 0x244, 0x684),
    "回": (0x7ff, 0x401, 0x5fd, 0x505, 0x505, 0x505, 0x505, 0x5fd, 0x401, 0x7ff, 0x401),
    "転": (0x100, 0x7df, 0x100, 0x7c0, 0x55f, 0x7c4, 0x548, 0x7ca, 0x109, 0x7df, 0x100),
    "停": (0x108, 0x17f, 0x23e, 0x222, 0x63e, 0x200, 0x27f, 0x241, 0x23e, 0x208, 0x218),
    "止": (0x020, 0x020, 0x020, 0x220, 0x23e, 0x220, 0x220, 0x220, 0x220, 0x220, 0x7ff),
    "実": (0x020, 0x7ff, 0x421, 0x1fc, 0x020, 0x1fc, 0x020, 0x7ff, 0x050, 0x088, 0x707),
    "車": (0x020, 0x7ff, 0x020, 0x3fe, 0x222, 0x3fe, 0x222, 0x3fe, 0x020, 0x7ff, 0x020),
    "計": (0x104, 0x384, 0x7c4, 0x004, 0x3bf, 0x004, 0x384, 0x004, 0x384, 0x284, 0x384),
    "測": (0x0f1, 0x495, 0x2f5, 0x095, 0x4f5, 0x295, 0x0f5, 0x005, 0x251, 0x289, 0x48b),
    "模": (0x212, 0x27f, 0x792, 0x23e, 0x322, 0x3be, 0x622, 0x23e, 0x27f, 0x214, 0x263),
    "擬": (0x24e, 0x2e2, 0x78c, 0x2e4, 0x24f, 0x2e5, 0x64c, 0x2ef, 0x24c, 0x2ac, 0x693),
    "異": (0x3fe, 0x222, 0x3fe, 0x222, 0x3fe, 0x088, 0x3fe, 0x088, 0x7ff, 0x088, 0x306),
    "常": (0x222, 0x124, 0x7ff, 0x401, 0x1fc, 0x104, 0x1fc, 0x020, 0x3fe, 0x222, 0x226),
    "待": (0x108, 0x23e, 0x508, 0x27f, 0x204, 0x67f, 0x204, 0x224, 0x214, 0x204, 0x20c),
    "機": (0x24c, 0x2aa, 0x7ad, 0x2ba, 0x369, 0x38a, 0x6ff, 0x249, 0x266, 0x294, 0x29b),
}


def connection_frame(transport, code, failed=False, channel=None):
    """車体が観測した接続段階だけを表示。SSID・アドレス・例外文を描画引数にしない。"""
    from piecar_history import CONNECTION_STEPS
    if transport not in ("BT", "Wi-Fi") or code not in CONNECTION_STEPS or type(failed) is not bool:
        raise ValueError("invalid connection stage")
    index, title = CONNECTION_STEPS[code]
    white, mint, orange, muted, panel = 3, 4, 5, 2, 1
    accent = orange if failed else mint
    label = "接続失敗" if failed else "接続中"
    # 通常の車体画面と同じ位置・大きさで通信方式を示す。
    scale = 3 if transport == "BT" else 2
    draw = [
        *_title(12, 14, mint, white),
        ["t", 228 - (len(transport)*6 - 1)*scale, 22 - 7*scale//2, scale, mint, transport],
        ["r", 12, 43, 216, 2, panel],
        ["t", 13, 58, 2, accent, label],
        ["t", (240 - (len(title)*12 - 1)*4)//2, 100, 4, white, title],
        ["t", (240 - (len(code)*6 - 1)*4)//2, 161, 4, accent, code],
    ]
    if transport == "Wi-Fi" and type(channel) is int and 1 <= channel <= 196:
        tag = "CH" + str(channel)
        draw.append(["t", 228 - (len(tag)*6 - 1)*2, 62, 2, muted, tag])
    for n in range(1, 6):
        draw.append(["r", 12 + 44*(n-1), 211, 40, 8, accent if n == index else panel])
    return draw


def valid_eyes(pair):
    return type(pair) is str and len(pair) == 2 and all(ch in "⭕Xxー➡⬅⬆⬇v^><" for ch in pair)


@lru_cache(maxsize=12)
def _eye(symbol, mirror=False):
    """固定サイズの片目。絵文字フォントは使わず、同じ目は一度だけ生成する。"""
    side = 108
    tile = bytearray(COLORS[0] * side * side)

    def disk(x, y, radius, ink, oval=False):
        for dy in range(-radius, radius + 1):
            half = isqrt(radius * radius - dy * dy)
            if oval:
                half = (half * 3 + 2) // 4
            start = ((y + dy) * side + x - half) * 2
            tile[start:start + 4 * half + 2] = ink * (2 * half + 1)

    if symbol == "X":
        for dx in range(-39, 40):
            dy = dx // 2
            disk(54 + dx, 54 + dy, 6, COLORS[5])
            disk(54 + dx, 54 - dy, 6, COLORS[5])
    elif symbol in "><":
        for dx in range(-32, 33):
            dy = (32 - dx if symbol == ">" else 32 + dx) * 3 // 8
            disk(54 + dx, 54 + dy, 6, COLORS[4])
            disk(54 + dx, 54 - dy, 6, COLORS[4])
    elif symbol == "^":
        for offset in range(-34, 35):
            disk(54 + offset, 38 + offset * offset // 34, 7, COLORS[4])
    elif symbol == "ー":
        for x in range(17, 92):
            disk(x, 54, 7, COLORS[4])
    else:
        # 車体の右は正面から見た画面の左。上・下は反転させない。
        angry = symbol == "v"
        dx, dy = {"⭕": (0, 0), "v": (-4 if mirror else 4, 7), "➡": (-13, 0), "⬅": (13, 0),
                  "⬆": (0, -17), "⬇": (0, 17)}[symbol]
        x, y = 54 + dx, 54 + dy
        disk(54, 54, 52, COLORS[1], True)
        disk(54, 54, 49, COLORS[3], True)
        disk(x, y, 32, b"\x04\x51", True)
        disk(x, y, 29, COLORS[5 if angry else 4], True)
        disk(x, y - 2, 25, COLORS[0], True)
        disk(x - 7, y - (7 if angry else 13), 8, COLORS[3])
        disk(x + 9, y + 8, 4, COLORS[3])
        if angry:
            # 上まぶたを鼻側へ傾ける。左右で反転するのは傾きと瞳の寄せ方だけ。
            slope = -1 if mirror else 1
            for col in range(13, 96):
                lid = 43 + slope * (col - 54) // 2
                for row in range(lid + 3):
                    at = (row * side + col) * 2
                    tile[at:at + 2] = COLORS[0]
            for col in range(16, 93):
                disk(col, 43 + slope * (col - 54) // 2, 5, COLORS[5])
    return bytes(tile)


def validate(draw):
    """受信した描画命令の種類・座標・文字量を制限する。デバイス命令は受け付けない。"""
    if not isinstance(draw, list) or not 1 <= len(draw) <= 32:
        raise ValueError("invalid LCD frame")
    area = letters = 0
    has_preview = has_meter = False
    for item in draw:
        if not isinstance(item, list) or len(item) != 6:
            raise ValueError("invalid LCD item")
        kind, x, y, a, b, c = item
        if kind in ("r", "v"):
            w, h, color = a, b, c
            if kind == "v":
                if has_preview or (w, h) != PREVIEW_SIZE:
                    raise ValueError("invalid LCD camera viewport")
                has_preview = True
        elif kind == "e":
            if has_preview or (x, y, a, b) != (0, 46, SIDE, 132) or not valid_eyes(c):
                raise ValueError("invalid LCD eyes viewport")
            has_preview = True
            w, h, color = a, b, 0
        elif kind == "a":
            if has_meter or (x, y) != (0, 180):
                raise ValueError("invalid LCD meter viewport")
            for bars in (a, b):
                if bars is not None and (not isinstance(bars, list) or len(bars) != 64 or
                                         any(type(v) is not int or not 0 <= v <= 255 for v in bars)):
                    raise ValueError("invalid LCD meter values")
            w, h, color = SIDE, 60, c
            has_meter = True
        elif (kind == "t" and type(a) is int and 1 <= a <= 6 and isinstance(c, str)
              and 1 <= len(c) <= 16 and all(ch in LATIN or ch in KANJI for ch in c)):
            color = b
            w = (sum(6 if ch in LATIN else 12 for ch in c) - 1) * a
            h = (7 if c.isascii() else 11) * a
            letters += len(c)
        else:
            raise ValueError("invalid LCD operation")
        if (not all(type(n) is int for n in (x, y, w, h, color)) or not 0 <= color < len(COLORS)
                or not (0 <= x < x + w <= SIDE and 0 <= y < y + h <= SIDE)):
            raise ValueError("invalid LCD coordinates")
        area += w * h
    if area > 2 * SIDE * SIDE or letters > 48:
        raise ValueError("excessive LCD frame")


def _thumbnail(jpeg):
    """同一カメラの JPEG を縮小する。画像の不具合は計器表示を巻き込まない。"""
    if (not isinstance(jpeg, bytes) or not 4 <= len(jpeg) <= JPEG_LIMIT
            or not jpeg.startswith(b"\xff\xd8") or not jpeg.endswith(b"\xff\xd9")):
        return None
    try:
        from io import BytesIO
        from PIL import Image
        with Image.open(BytesIO(jpeg), formats=("JPEG",)) as image:
            w, h = image.size
            if not (0 < w <= 640 and 0 < h <= 400 and w * 5 == h * 8):
                return None
            image.draft("RGB", PREVIEW_SIZE)
            scaled = image.convert("RGB").resize(PREVIEW_SIZE, Image.Resampling.BILINEAR)
            # 液晶の小窓だけ鏡像にし、送信用 JPEG と追跡座標はそのまま使う。
            rgb = scaled.transpose(Image.Transpose.FLIP_LEFT_RIGHT).tobytes()
    except Exception:
        return None
    # ST7789V は RGB565 の上位バイトから送る。BGR に入れ替えない。
    pixels = bytearray(PREVIEW_SIZE[0] * PREVIEW_SIZE[1] * 2)
    for i, (r, g, b) in enumerate(zip(rgb[0::3], rgb[1::3], rgb[2::3])):
        pixels[i * 2] = (r & 0xf8) | (g >> 5)
        pixels[i * 2 + 1] = ((g & 0x1c) << 3) | (b >> 3)
    return pixels


def render(draw, preview=None):
    """RGB565、上から下、上位バイト先行。"""
    validate(draw)
    if preview is not None and len(preview) != PREVIEW_SIZE[0] * PREVIEW_SIZE[1] * 2:
        raise ValueError("invalid LCD preview")
    frame = bytearray(COLORS[0] * (SIDE * SIDE))

    def rect(x, y, w, h, color):
        row = (COLORS[color] if type(color) is int else color) * w
        start = (y * SIDE + x) * 2
        for _ in range(h):
            frame[start:start + len(row)] = row
            start += SIDE * 2

    meter = False
    for kind, x, y, a, b, c in draw:
        if kind == "e":
            for left, symbol in zip((8, 124), c):
                tile = _eye("X" if symbol == "x" else symbol, symbol == "v" and left == 124)
                for row in range(108):
                    start = ((y + 12 + row) * SIDE + left) * 2
                    frame[start:start + 216] = tile[row * 216:(row + 1) * 216]
            continue
        if kind == "a":
            # 下段の背景だけに赤（入力）とシアン（再生）を積む。方向・速度は後で前面に描く。
            rect(x, y, SIDE, 60, c)
            meter = True
            for i in range(64):
                left = 9 + i * 226 // 64
                width = 9 + (i + 1) * 226 // 64 - left - 1
                heights = [1 + bars[i] * 53 // 255 if bars is not None else 0 for bars in (a, b)]
                scale = min(1, 54 / max(1, sum(heights)))
                bottom = SIDE - 3
                for height, fill, tip in zip(heights, (MIC_BAR, PLAY_BAR), (MIC_TIP, PLAY_TIP)):
                    if height:
                        size = max(1, round(height * scale))
                        bottom -= size
                        rect(left, bottom, width, size, fill)
                        rect(left, bottom, width, 1, tip)
            continue
        if kind == "v" and preview is not None:
            for row in range(b):
                offset = ((y + row) * SIDE + x) * 2
                frame[offset:offset + a * 2] = preview[row * a * 2:(row + 1) * a * 2]
            continue
        if kind in ("r", "v"):
            rect(x, y, a, b, c)
            continue
        for ch in c:
            width, rows = (5, LATIN[ch]) if ch in LATIN else (11, KANJI[ch])
            # シアンの棒と緑の方向表示が重なっても読めるよう、下段の文字だけ暗い縁を置く。
            outline = meter and 180 < y < SIDE - len(rows) * a and 0 < x < SIDE - width * a
            for pad in ((1, 0) if outline else (0,)):
                for i, row in enumerate(rows):
                    for j in range(width):
                        if row & (1 << (width - 1 - j)):
                            rect(x + j * a - pad, y + i * a - pad, a + 2*pad, a + 2*pad, 0 if pad else b)
            x += (width + 1) * a
    return bytes(frame)


@contextmanager
def panel():
    """専用起動イメージの lgpio と gpiozero を使用。SPI0 の CE0 のみ。"""
    import lgpio
    from gpiozero import OutputDevice

    with ExitStack() as stack:
        spi = lgpio.spi_open(0, 0, SPI_HZ, 0)
        if spi < 0:
            raise OSError("SPI0 CE0")
        stack.callback(lgpio.spi_close, spi)
        rst = stack.enter_context(OutputDevice(RST, initial_value=True))
        dc = stack.enter_context(OutputDevice(DC, initial_value=True))

        def write(data):
            # spidev の標準バッファ 4096 バイト以内に収める。
            for pos in range(0, len(data), 4096):
                if lgpio.spi_write(spi, data[pos:pos + 4096]) < 0:
                    raise OSError("SPI write")

        def command(code, data=b""):
            dc.off()
            write(bytes([code]))
            dc.on()
            write(data)

        def show(frame):
            if len(frame) != SIDE * SIDE * 2:
                raise ValueError("invalid RGB565 frame")
            command(0x2A, b"\x00\x00\x00\xef")
            command(0x2B, b"\x00\x00\x00\xef")
            command(0x2C, frame)

        rst.off()
        sleep(.02)
        rst.on()
        sleep(.15)
        command(0x11)  # SLPOUT
        sleep(.12)
        command(0x3A, b"\x55")  # RGB565
        command(0x36, b"\x00")  # 240×240、原点 (0,0)
        command(0x21)  # IPS 反転表示
        command(0x13)
        show(bytes(SIDE * SIDE * 2))
        command(0x29)
        try:
            yield show
        finally:
            command(0x28)  # DISPOFF


class Display:
    """操縦監視側は最新の一枚だけを渡す。SPI の開閉・描画・待機は専用スレッド。"""

    def __init__(self, output=panel, *, on_display=None):
        self.on_display = on_display
        self.changed = Event()
        self.latest = self.camera_frame = None
        self.closed = False
        self.thread = Thread(target=self._run, args=(output,), daemon=True, name="PieCar-LCD")
        self.thread.start()

    def camera(self, jpeg):
        # 制御側ではデコードも SPI 転送もせず、最新一枚の参照だけを置き換える。
        if jpeg is None:
            self.camera_frame = None
            self.changed.set()
        else:
            item = self.latest
            if not self.closed and item and item[1] is not STANDBY and len(item) == 2:
                self.camera_frame = (monotonic(), jpeg)

    def connection(self, transport, code, failed=False, channel=None):
        # 固定側だけが作れる期限付きの案内。通常の描画命令には 0.5 秒の期限を維持する。
        if self.closed:
            return
        draw = connection_frame(transport, code, failed, channel)
        now = monotonic()
        self.camera_frame = None
        from piecar_history import BT_REGISTRATION_SECONDS
        duration = 6 if failed else {"BT": BT_REGISTRATION_SECONDS, "GO": 65, "WPS": 65, "TLS": 65}.get(code, 25)
        self.latest = (now, draw, now + duration, failed)
        self.changed.set()

    def submit(self, draw):
        if not self.closed:
            if not draw or draw is STANDBY:
                self.camera_frame = None
            item = self.latest
            if draw is STANDBY and item:
                if item[1] is STANDBY or (len(item) == 4 and item[3] and monotonic() < item[2]):
                    return  # 失敗の直後に待機通知が届いても、理由を読める時間を確保する。
            self.latest = (monotonic(), draw) if draw else None
            self.changed.set()

    def close(self):
        self.closed = True
        self.camera_frame = None
        self.changed.set()
        self.thread.join(.35)  # モーターを止めた後だけ呼ぶ。機器故障でも終了を妨げない。

    def _run(self, output):
        blank = bytes(SIDE * SIDE * 2)
        try:
            with output() as show:
                previous = source = pixels = shown = None
                while not self.closed:
                    # 固定側の待機画面だけは次の指示まで保持。転送された絵には必ず期限を設ける。
                    self.changed.wait(None if previous is STANDBY else .10)
                    self.changed.clear()
                    item = self.latest
                    # 切断時や表示プログラムが止まったときは古い操縦状態を消す。
                    if item and len(item) == 4:
                        draw = item[1] if monotonic() < item[2] else STANDBY
                    else:
                        draw = item[1] if item and (item[1] is STANDBY or monotonic() - item[0] < .50) else None
                    camera = self.camera_frame if draw and any(op[0] == "v" for op in draw) else None
                    if camera and monotonic() - camera[0] >= PREVIEW_AGE:
                        camera = None
                    if not self.closed and (draw != previous or source is not camera):
                        if source is not camera:
                            pixels = _thumbnail(camera[1]) if camera else None
                        frame = render(draw, pixels) if draw else blank
                        # 縮小中の切断・休止を優先し、以前の画像を待機画面に重ねない。
                        if self.closed or self.latest is not item or (camera and self.camera_frame is None):
                            previous = object()  # 次回は静止した同じ計器でも必ず描き直す。
                            source = pixels = None
                            continue
                        show(frame)
                        # SPI への転送が完了した画面の右上だけを確認する。
                        # 描画要求のまま破棄したフレーム、画像や任意の文字列は記録しない。
                        if self.on_display and draw is not previous:
                            badge = next((op[-1] for op in draw or () if op[0] == "t" and op[1] >= 150
                                          and op[2] < 30 and op[-1] in ("BT", "Wi-Fi")), None)
                            state = (badge, len(item) == 4) if badge else None
                            if state and state != shown:
                                try:
                                    self.on_display(*state)
                                except Exception:
                                    pass  # ログの失敗で液晶の更新を止めない。
                            shown = state
                        previous, source = draw, camera
        except Exception as error:
            print(f"[LCD] 表示を停止しました ({type(error).__name__})", flush=True)
        finally:
            self.closed = True
