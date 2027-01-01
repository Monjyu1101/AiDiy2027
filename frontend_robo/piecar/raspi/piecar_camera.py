"""BT の静止画転送と Wi-Fi の車載映像に対する任意の顔検出。"""
import asyncio
from functools import lru_cache
from io import BytesIO
from struct import pack, unpack
from time import monotonic
from zlib import crc32

SIZE = (192, 120)
JPEG_LIMIT = 8 * 1024
PAGE_LIMIT = 480  # 8-byte metadata + 480-byte data fits the 512-byte attribute limit.
RAW_LIMIT = 768 * 1024
IDLE_TTL = 18.0
TOTAL_TTL = 180.0
CAPTURE_TIMEOUT = 6.0
IDLE, CAPTURING, READY, FAILED = range(4)


# Wi-Fi 専用。ESP32DSP と同じ pico facefinder の木を読み、個人の識別・保存はしない。
# Copyright (c) 2013 Nenad Markus, MIT. ライセンスは esp32dsp/3_プログラムガイド/ライセンス/pico/LICENSE。
FACE_FORMAT = "pico-v2"
FACE_BYTES = 239632
FACE_SHA256 = "d8014993e7298c7b1865d1f8b855d6dbf4ec5c808bf879e2091ab6837abf90cd"
FACE_EMPTY = (0, 0, 0, 0, 0)
FACE_ERROR = (3, 0, 0, 0, 0)


# コンパイル対象は署名済みの制御プログラムに含めた固定ソースだけ。
# 機器モジュールや受け取ったモデル、JPEG はソースや引数に含めない。
_SCANNER = r"""
// pico facefinder model, Copyright (c) 2013 Nenad Markus (MIT).
// The caller passes a verified little-endian cascade and one 320 x 200 grayscale plane.
#include <stdint.h>
#include <string.h>

static inline float number(const uint8_t *p) {
    float f;
    memcpy(&f, p, sizeof f);
    return f;
}

static inline float score(const uint8_t *pixels, const uint8_t *tree, int x, int y, int size) {
    float sum = 0.0f, cut = 0.0f;
    for (int i = 0; i < 468; ++i, tree += 512) {
        int node = 0;
        for (int level = 0; level < 6; ++level) {
            const int8_t *d = (const int8_t *)(tree + 4 * node);
            const int a = ((y * 256 + d[0] * size) >> 8) * 320 + ((x * 256 + d[1] * size) >> 8);
            const int b = ((y * 256 + d[2] * size) >> 8) * 320 + ((x * 256 + d[3] * size) >> 8);
            node = 2 * node + 1 + (pixels[a] <= pixels[b]);
        }
        sum += number(tree + 252 + 4 * (node - 63));
        cut = number(tree + 508);
        if (sum <= cut) return 0.0f;
    }
    return sum - cut;
}

int scan_faces(const uint8_t *pixels, const uint8_t *model, float *hits, int capacity) {
    int count = 0;
    for (int size = 198; size >= 32; size -= size / 8) {
        const int r = (size + 1) / 2;
        const int step = size >= 128 ? 5 : (size / 15 > 2 ? size / 15 : 2);
        for (int y = r; y <= 200-r; y += step) {
            for (int x = r; x <= 320-r; x += step) {
                float q = score(pixels, model + 16, x, y, size);
                if (q <= 0.0f) continue;
                if (count == capacity) return -1;
                hits[4 * count] = (float)x;
                hits[4 * count + 1] = (float)y;
                hits[4 * count + 2] = (float)size;
                hits[4 * count + 3] = q;
                ++count;
            }
        }
    }
    return count;
}
"""


def _scanner(dll):
    """判定木の走査だけをネイティブで行う。枠の集約・検査は Python と共通。"""
    import ctypes
    scan = dll.scan_faces
    scan.argtypes = (ctypes.c_char_p, ctypes.c_char_p, ctypes.POINTER(ctypes.c_float), ctypes.c_int)
    scan.restype = ctypes.c_int

    def detect(pixels, model):
        if len(pixels) != 320 * 200 or len(model) != FACE_BYTES:
            raise ValueError("invalid detector buffers")
        hits = (ctypes.c_float * (4 * 320))()
        count = scan(pixels, model, hits, 320)
        if not 0 <= count <= 320:
            raise ValueError("too many candidates")
        return (hits[i:i + 4] for i in range(0, count * 4, 4))

    return detect


@lru_cache(maxsize=1)
def _native_scan():
    """Pi の標準コンパイラがあれば初回オン時に一度だけ準備。生成物は残さない。"""
    import sys
    if not sys.platform.startswith("linux") or sys.byteorder != "little":
        return None
    import subprocess
    import tempfile
    try:
        import ctypes
        with tempfile.TemporaryDirectory(prefix="piecar-camera-") as tmp:
            library = tmp + "/scanner.so"
            subprocess.run(["/usr/bin/cc", "-std=c11", "-O3", "-fPIC", "-shared",
                            "-x", "c", "-o", library, "-"], input=_SCANNER.encode("ascii"),
                           env={"PATH": "/usr/bin:/bin", "TMPDIR": tmp}, cwd=tmp,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=10)
            return _scanner(ctypes.CDLL(library))
    except (ImportError, OSError, AttributeError, subprocess.SubprocessError):
        return None


class FaceFinder:
    """320 × 200 の輝度面から異なる大きさの顔を探す。コンパイラなしでも実行可能。"""

    WIDTHS = (42, 50, 59, 70, 83, 98, 116, 137, 162, 192, 228)
    STRIDE = WIDTHS[-1]

    def __init__(self, model):
        from hashlib import sha256
        from struct import unpack_from

        if len(model) != FACE_BYTES or sha256(model).hexdigest() != FACE_SHA256:
            raise ValueError("invalid facefinder model")
        self.scan = _native_scan()
        if self.scan:
            self.model = bytes(model)
            return
        self.trees = []
        for base in range(16, FACE_BYTES, 512):
            code = unpack_from("252b", model, base)
            offsets = [((y*24) >> 8)*self.STRIDE + ((x*24) >> 8) for y, x in zip(code[::2], code[1::2])]
            outputs = unpack_from("<65f", model, base+252)
            self.trees.append((list(zip(offsets[::2], offsets[1::2])), outputs, outputs[-1]))

    def find(self, jpeg):
        from PIL import Image

        with Image.open(BytesIO(jpeg), formats=("JPEG",)) as source:
            if source.size != (640, 400):
                raise ValueError("unexpected camera size")
            source.draft("L", (320, 200))
            gray = source.convert("L")
        groups = []
        if self.scan:
            if gray.size != (320, 200):
                gray = gray.resize((320, 200), Image.Resampling.BILINEAR)
            for x, y, size, confidence in self.scan(gray.tobytes(), self.model):
                self._group(groups, x / 320, y / 200, size / 320, confidence)
        else:
            self._python_scan(gray, groups)

        # 重なった検出をまとめ、複数人なら表示だけにして自律操縦へは渡さない。
        valid = [g for g in groups if g[3] >= 2 and g[4] >= 5]
        if not valid:
            return FACE_EMPTY
        x, y, size, _, _ = max(valid, key=lambda g: g[2])
        width, height = round(size*10000), round(size*16000)
        left = max(0, min(10000-width, round(x*10000-width/2)))
        top = max(0, min(10000-height, round(y*10000-height/2)))
        return (1 if len(valid) == 1 else 2, left, top, width, height)

    def _python_scan(self, gray, groups):
        from PIL import Image

        for w in self.WIDTHS:
            h = round(w*5/8)
            small = gray.resize((w, h), Image.Resampling.BILINEAR)
            pixels = small.tobytes("raw", "L", self.STRIDE, 1)
            for y in range(12, h-11, 2):
                for x in range(12, w-11, 2):
                    pos = y*self.STRIDE+x
                    score = 0.0
                    for nodes, predictions, cutoff in self.trees:
                        node = 0
                        for _ in range(6):
                            a, b = nodes[node]
                            node = node*2+1+(pixels[pos+a] <= pixels[pos+b])
                        score += predictions[node-63]
                        if score <= cutoff:
                            break
                    else:
                        self._group(groups, x/w, y/h, 24/w, score-cutoff)

    @staticmethod
    def _group(groups, x, y, size, score):
        for g in groups:
            if size > g[2]*.5 and abs(g[0]-x) < size*.35 and abs(g[1]-y) < size*.56:
                g[3] += 1
                for i, value in enumerate((x, y, size)):
                    g[i] += (value-g[i])/g[3]
                g[4] += score
                return
        if len(groups) < 24:
            groups.append([x, y, size, 1, score])


class VideoFaces:
    """認証済み映像ソケット専用の追加情報。カメラやモーターを直接操作しない。"""

    def __init__(self, board):
        self.board = board
        self.serial = 0
        self.pending = None
        self.detector = None
        self.failed = False

    @property
    def settings(self):
        return self.board.read_values("リモコン")

    @staticmethod
    def visual(settings):
        return settings["自律操縦"] and settings["音声解析"] == "オフ"

    def configure(self, settings):
        # 有効化の権限は制御回線だけにある。同じ設定を再送しても検出を再起動しない。
        before = self.settings
        visual = self.visual(settings)
        detect = visual and settings["顔追従"]
        changed = visual != self.visual(before) or detect != before["画像認識"]
        result = self.board.set_values("リモコン", dict(settings, 画像認識=detect, 切替番号=self.serial + int(changed)))
        if changed:
            self.serial = result["切替番号"]
            self.detector = None
            self.failed = False
        return result

    async def receive(self, reader, writer):
        last = 0
        try:
            while True:
                serial, = unpack(">I", await reader.readexactly(4))
                if not last < serial <= self.serial:
                    raise ValueError("invalid face model serial")
                last = serial
                model = await asyncio.wait_for(reader.readexactly(FACE_BYTES), 5)
                # もう一方のTLS回線でオフになったら、転送中・準備中のモデルは破棄する。
                if serial != self.serial or not self.settings["画像認識"]:
                    continue
                detector = await asyncio.to_thread(FaceFinder, model)
                if serial == self.serial and self.settings["画像認識"]:
                    self.detector = detector
        except (asyncio.IncompleteReadError, TimeoutError, ValueError, OSError):
            writer.close()

    async def metadata(self, jpeg, captured, clock):
        serial = self.serial
        settings = self.settings
        if not self.visual(settings):
            return b""
        if not settings["画像認識"]:
            # 指差しだけなら映像番号の照合用に切替番号と経過時間だけを返す。検出器は不要。
            result = (4, 0, 0, 0, 0)
        elif self.failed:
            result = FACE_ERROR
        elif self.detector is None:
            return b""
        else:
            # 時間内に終わらない画像は枠なしで返す。同じ検出を重ねず、
            # 遅れて出た結果は次の画像にも自律操縦にも渡さない。
            if self.pending is not None and not self.pending.done():
                return b""
            task = self.pending = asyncio.create_task(asyncio.to_thread(self.detector.find, jpeg))
            task.add_done_callback(lambda done: None if done.cancelled() else done.exception())
            budget = .18 if getattr(self.detector, "scan", None) else .50
            await asyncio.wait({task}, timeout=budget)
            if serial != self.serial:
                return None
            if not task.done() or clock() - captured >= .6:
                return b""
            try:
                result = task.result()
            except (OSError, ValueError, ImportError, TimeoutError):
                if serial != self.serial:
                    return None
                self.failed = True
                result = FACE_ERROR
        if serial != self.serial:
            return None  # 処理中に設定が変わった画像は破棄する
        age = min(65535, max(0, round((clock()-captured)*1000)))
        return pack(">I6H", serial, *result, age)


def preview_jpeg(source):
    from PIL import Image, ImageOps

    try:
        with Image.open(BytesIO(source), formats=("JPEG",)) as image:
            if not (0 < image.width <= 1920 and 0 < image.height <= 1080):
                raise ValueError("Unexpected camera image dimensions")
            color = ImageOps.fit(image.convert("RGB"), SIZE, Image.Resampling.LANCZOS)
            for quality in (36, 26, 18, 10, 6):
                output = BytesIO()
                color.save(output, format="JPEG", subsampling=2, quality=quality, optimize=True)
                data = output.getvalue()
                if len(data) <= JPEG_LIMIT:
                    return data
    except OSError as exc:
        raise ValueError("Invalid camera JPEG") from exc
    raise ValueError("Camera JPEG exceeds the transfer size limit")


async def capture_jpeg():
    process = await asyncio.create_subprocess_exec(
        "rpicam-still", "--nopreview", "--timeout", "500",
        "--width", str(SIZE[0]), "--height", str(SIZE[1]), "--quality", "45",
        "--thumb", "none", "--encoding", "jpg", "--output", "-",
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL,
        stdin=asyncio.subprocess.DEVNULL,
    )
    try:
        async with asyncio.timeout(CAPTURE_TIMEOUT):
            try:
                await process.stdout.readexactly(RAW_LIMIT + 1)
            except asyncio.IncompleteReadError as end:
                data = end.partial
            else:
                raise ValueError("Camera output is too large")
            if await process.wait() or not data:
                raise ValueError("Camera capture failed")
            return await asyncio.to_thread(preview_jpeg, data)
    finally:
        if process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
            await process.communicate()


class Snapshot:
    def __init__(self, idle, capture=capture_jpeg, clock=monotonic):
        self.idle, self.capture, self.clock = idle, capture, clock
        self.task = None
        self.generation = 0
        self.clear()

    @property
    def busy(self):
        return self.phase in (CAPTURING, READY) or (self.task is not None and not self.task.done())

    def clear(self):
        self.phase, self.checksum = IDLE, 0
        self.frame = self.page = None
        self.deadline = self.expires = 0.0
        task = self.task
        if task is not None and not task.done() and not task.cancelling():
            task.cancel()

    async def close(self):
        self.clear()
        if self.task is not None:
            await asyncio.gather(self.task, return_exceptions=True)

    def start(self):
        self.drop_expired()
        if self.busy or not self.idle():
            raise BlockingIOError("Stop the vehicle before taking a picture")
        self.clear()
        self.generation = (self.generation % 0xffffffff) + 1
        self.phase = CAPTURING
        self.deadline = self.clock() + TOTAL_TTL
        self.task = asyncio.create_task(self._capture())

    async def _capture(self):
        try:
            data = await asyncio.wait_for(self.capture(), CAPTURE_TIMEOUT + 1)
            if not (4 <= len(data) <= JPEG_LIMIT and data.startswith(b"\xff\xd8") and data.endswith(b"\xff\xd9")):
                raise ValueError("Invalid or oversized snapshot")
        except (OSError, TimeoutError, ValueError, ImportError):
            if self.phase == CAPTURING:
                self.phase = FAILED
            return
        if self.phase == CAPTURING:
            self.frame, self.checksum, self.phase = data, crc32(data), READY
            self._keep()

    def _keep(self):
        self.expires = min(self.deadline, self.clock() + IDLE_TTL)

    def drop_expired(self):
        now = self.clock()
        if ((self.phase == READY and now >= self.expires)
                or (self.phase in (CAPTURING, READY) and now >= self.deadline)):
            self.clear()

    def metadata(self):
        self.drop_expired()
        return pack("<BBIIIH", 2, self.phase, self.generation, len(self.frame or b""), self.checksum, PAGE_LIMIT)

    def select(self, generation, offset, length):
        self.drop_expired()
        if (self.frame is None or generation != self.generation or not 0 <= offset < len(self.frame)
                or not 1 <= length <= PAGE_LIMIT):
            raise IndexError("Snapshot expired or page is out of range")
        self.page = pack("<II", generation, offset) + self.frame[offset:offset + length]
        self._keep()

    def data(self, offset):
        self.drop_expired()
        if self.page is None or not 0 <= offset <= len(self.page):
            raise IndexError("No selected image page or invalid ATT offset")
        self._keep()
        return self.page[offset:]
