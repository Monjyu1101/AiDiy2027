"""IPを使わない固定カメラ。BLEの通知で一枚ずつ送り、古いフレームは捨てる。"""
import asyncio
from io import BytesIO
from os import urandom
from struct import pack
from time import monotonic

from piecar_camera import RAW_LIMIT

HEADER = 9
FRESH = 1.25
MAX_FRAME = 4096


def compact_jpeg(source, budget):
    """通信量を抑える。複雑な被写体では画質と解像度を順に落とす。"""
    from PIL import Image, ImageOps
    with Image.open(BytesIO(source), formats=("JPEG",)) as image:
        if not (0 < image.width <= 640 and 0 < image.height <= 480):
            raise ValueError("Invalid preview dimensions")
        rgb = image.convert("RGB")
        sizes = ((320, 200), (240, 150), (160, 100), (112, 70), (80, 50))
        for size in sizes[2 if budget < 1800 else 0:]:
            scaled = ImageOps.fit(rgb, size, Image.Resampling.BILINEAR)
            for quality in (45, 26, 14):
                output = BytesIO()
                scaled.save(output, format="JPEG", subsampling=2, quality=quality, optimize=True)
                if output.tell() <= budget:
                    return output.getvalue()
    raise ValueError("Preview exceeds BLE budget")


async def camera_frames(queue):
    """1回の起動で連続撮影。送信を待つ間もパイプを空にし、最新の1枚だけ保持。"""
    process = await asyncio.create_subprocess_exec(
        "rpicam-vid", "--nopreview", "--timeout", "0", "--codec", "mjpeg",
        "--width", "320", "--height", "200", "--framerate", "6",
        "--quality", "65", "--output", "-", "--flush",
        stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL, limit=RAW_LIMIT,
    )
    try:
        while True:
            raw = await process.stdout.readuntil(b"\xff\xd9")
            if not raw.startswith(b"\xff\xd8") or len(raw) > RAW_LIMIT:
                raise ValueError("Invalid MJPEG frame")
            if queue.full():
                queue.get_nowait()
            queue.put_nowait((monotonic(), raw))
    finally:
        if process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
        await process.communicate()


def packets(cipher, number, jpeg, mtu):
    # BlueZ の通知は購読者を選べない。操作PCと暗号化済み GATT 書込みで
    # 共有した一時鍵を使い、画像全体を認証付き暗号化してから分割する。
    nonce = urandom(12)
    payload = nonce + cipher.encrypt(nonce, jpeg, pack("<I", number))
    capacity = min(max(23, mtu) - 3, 244) - HEADER
    for pos in range(0, len(payload), capacity):
        yield pack("<BIHH", 0xff, number, pos, len(payload)) + payload[pos:pos + capacity]


class LiveStream:
    def __init__(self, tx, clock=monotonic, source=camera_frames):
        self.tx, self.clock, self.source = tx, clock, source
        self.task = self.ack = None
        self.active = False
        self.number = 0
        self.valid_until = 0

    @property
    def fresh(self):
        return self.active and self.clock() < self.valid_until

    def confirm(self, number):
        # 同じ確認の再送で、古い映像の有効期間を延ばさない。
        if self.active and self.ack is not None and number == self.number:
            self.valid_until = self.captured + FRESH
            self.ack.set()

    def start(self, key, mtu):
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        cipher = AESGCM(key)
        self.stop()
        self.active = True
        self.task = asyncio.create_task(self._send(cipher, mtu, self.task))

    def stop(self):
        self.active, self.ack, self.valid_until = False, None, 0
        if self.task is not None and not self.task.done() and not self.task.cancelling():
            self.task.cancel()

    async def close(self):
        self.stop()
        if self.task is not None:
            await asyncio.gather(self.task, return_exceptions=True)

    async def _send(self, cipher, mtu, previous):
        if previous is not None:
            await asyncio.gather(asyncio.shield(previous), return_exceptions=True)
        queue = asyncio.Queue(maxsize=1)
        producer = asyncio.create_task(self.source(queue))
        self.tx.log("camera", f"live mtu={mtu}")
        try:
            missed = 0
            while self.active and self.tx.active:
                if producer.done():
                    producer.result()
                    raise OSError("Camera stopped")
                captured, raw = await asyncio.wait_for(queue.get(), 6)
                if self.clock() - captured > 0.35:
                    continue
                budget = min(3200, max(1100, (mtu - 12) * 85))
                jpeg = await asyncio.to_thread(compact_jpeg, raw, budget)
                self.number = self.number % 0xffffffff + 1
                self.captured = captured
                self.ack = asyncio.Event()
                for packet in packets(cipher, self.number, jpeg, mtu):
                    self.tx.send(packet)
                    # 送信キューを埋めず、制御・停止通知とセンサー監視に時間を渡す。
                    await asyncio.sleep(max(0.004, len(packet) / 8800))
                try:
                    await asyncio.wait_for(self.ack.wait(), 1.0)
                    missed = 0
                except TimeoutError:
                    missed += 1
                    if missed >= 3:
                        raise
                self.ack = None
        except Exception as exc:
            self.tx.log("camera", "live_error " + type(exc).__name__)
            self.valid_until = 0
            self.ack = None
            self.tx.send(b"XJ#")
        finally:
            producer.cancel()
            await asyncio.gather(producer, return_exceptions=True)
