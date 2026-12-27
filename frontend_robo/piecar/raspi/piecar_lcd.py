"""固定側の ST7789V 出力。表示プログラムには GPIO も SPI も渡さない。"""
from contextlib import contextmanager, ExitStack
from threading import Event, Thread
from time import monotonic, sleep
from piecar_monitor import STANDBY

SIDE = 240
PREVIEW_SIZE = (96, 60)
PREVIEW_AGE = .65
JPEG_LIMIT = 262144
RST, DC = 17, 25  # BCM。SPI0 は MOSI=10、SCLK=11、CE0=8。BL には触れない。
SPI_HZ = 16_000_000
COLORS = tuple(n.to_bytes(2, "big") for n in
               (0x08E4, 0x1968, 0x9D97, 0xF7BF, 0x4F17, 0xFD87, 0x0000,
                0x1082, 0x528A, 0xAD55))  # 待機画面の背景・区切り・文字
# 文字の各行を左から上位ビットで表す。追加フォントのない OS Lite 用の自作字形。
LATIN = {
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


def validate(draw):
    """受信した描画命令の種類・座標・文字量を制限する。デバイス命令は受け付けない。"""
    if not isinstance(draw, list) or not 1 <= len(draw) <= 32:
        raise ValueError("invalid LCD frame")
    area = letters = 0
    has_preview = False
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
        row = COLORS[color] * w
        start = (y * SIDE + x) * 2
        for _ in range(h):
            frame[start:start + len(row)] = row
            start += SIDE * 2

    for kind, x, y, a, b, c in draw:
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
            for i, row in enumerate(rows):
                for j in range(width):
                    if row & (1 << (width - 1 - j)):
                        rect(x + j * a, y + i * a, a, a, b)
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
    """走行監視側は最新の一枚だけを渡す。SPI の開閉・描画・待機は専用スレッド。"""

    def __init__(self, output=panel):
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
        elif not self.closed and self.latest and self.latest[1] is not STANDBY:
            self.camera_frame = (monotonic(), jpeg)

    def submit(self, draw):
        if not self.closed:
            if not draw or draw is STANDBY:
                self.camera_frame = None
            if draw is STANDBY and self.latest and self.latest[1] is STANDBY:
                return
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
                previous = source = pixels = None
                while not self.closed:
                    # 固定側の待機画面だけは次の指示まで保持。転送された絵には必ず期限を設ける。
                    self.changed.wait(None if previous is STANDBY else .10)
                    self.changed.clear()
                    item = self.latest
                    # 切断時や表示プログラムが止まったときは古い走行状態を消す。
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
                        previous, source = draw, camera
        except Exception as error:
            print(f"[LCD] 表示を停止しました ({type(error).__name__})", flush=True)
        finally:
            self.closed = True
