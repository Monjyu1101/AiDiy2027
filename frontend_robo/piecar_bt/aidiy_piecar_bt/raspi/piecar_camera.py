"""One color still per capture request; authenticated GATT reads transfer pages."""
import asyncio
from io import BytesIO
from struct import pack
from time import monotonic
from zlib import crc32

SIZE = (640, 400)
JPEG_LIMIT = 96 * 1024
PAGE_LIMIT = 480  # 8-byte metadata + 480-byte data fits the 512-byte attribute limit.
RAW_LIMIT = 768 * 1024
IDLE_TTL = 18.0
TOTAL_TTL = 180.0
CAPTURE_TIMEOUT = 6.0
IDLE, CAPTURING, READY, FAILED = range(4)


def preview_jpeg(source):
    from PIL import Image, ImageOps

    try:
        with Image.open(BytesIO(source), formats=("JPEG",)) as image:
            if not (0 < image.width <= 1920 and 0 < image.height <= 1080):
                raise ValueError("Unexpected camera image dimensions")
            color = ImageOps.fit(image.convert("RGB"), SIZE, Image.Resampling.LANCZOS)
            for quality in (72, 60, 48, 36, 24, 14, 8):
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
        "--width", str(SIZE[0]), "--height", str(SIZE[1]), "--quality", "82",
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
