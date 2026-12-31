"""PieCar のメディア転送。BLE のカメラと車体の USB 音声は別々に起動する。"""
import asyncio
import logging
import subprocess
from array import array
from cmath import exp
from collections import deque
from contextlib import aclosing
from io import BytesIO
from math import cos, log10, pi
from os import urandom
from pathlib import Path
import re
from struct import pack, unpack
from time import monotonic

from piecar_camera import RAW_LIMIT

HEADER = 9
LIVE_WIDTH, LIVE_HEIGHT = 320, 200
COLOR_SIZE = (160, 100)
LOW_MTU_BUDGET, MAX_FRAME = 900, 1500
MONO_MAX_FRAME = 3680  # 一時鍵の通知とは別。暗号化後も PC の 4096 バイトの組立領域に収める。


def live_budget(mtu, color):
    # 小さい MTU では従来の送信量を維持。通常は 64 通知以内を目安とする。
    return min(MAX_FRAME if color else MONO_MAX_FRAME, max(LOW_MTU_BUDGET, (mtu - 12) * 64))


def compact_jpeg(source, budget, *, color=False):
    """通信量を抑える。複雑な被写体では画質と解像度を順に落とす。"""
    from PIL import Image, ImageOps
    with Image.open(BytesIO(source), formats=("JPEG",)) as image:
        if not (0 < image.width <= 640 and 0 < image.height <= 480):
            raise ValueError("Invalid preview dimensions")
        # 白黒は輝度だけを送る。撮影時の画素を使い、転送後の拡大で解像度を補わない。
        pixels = image.convert("RGB" if color else "L")
        sizes = (COLOR_SIZE, (128, 80), (96, 60), (80, 50), (64, 40))
        if not color:
            sizes = ((LIVE_WIDTH, LIVE_HEIGHT), (256, 160), (224, 140), (192, 120)) + sizes
        for size in sizes[1 if budget <= LOW_MTU_BUDGET else 0:]:
            if size[0] > pixels.width or size[1] > pixels.height:
                continue
            scaled = ImageOps.fit(pixels, size, Image.Resampling.BILINEAR)
            for quality in (32, 20, 12):
                output = BytesIO()
                scaled.save(output, format="JPEG", subsampling=2, quality=quality, optimize=True)
                if output.tell() <= budget:
                    return output.getvalue()
    raise ValueError("Preview exceeds BLE budget")


async def camera_frames(spec=None, *, session=None):
    """送信側の anext ごとに一枚だけ JPEG 化する。縮小画像の終端は混ぜない。"""
    if session is not None:
        w, h, fps, quality = 640, 400, session.fps, session.quality
    else:
        w, h, quality = LIVE_WIDTH, LIVE_HEIGHT, 40
        fps = spec.get("毎秒枚数") if spec else 6
        if (type(fps) is not int or not 1 <= fps <= 6
                or spec is not None and spec != {"幅": w, "高さ": h, "毎秒枚数": fps, "形式": "JPEG"}):
            raise ValueError("BLE camera format")
    process = await asyncio.create_subprocess_exec(
        "rpicam-still", "--nopreview", "--timeout", "0", "--keypress", "--zsl", "--thumb", "none",
        "--width", str(w), "--height", str(h), "--viewfinder-width", str(w), "--viewfinder-height", str(h),
        "--quality", str(quality), "--output", "/dev/stdout",
        stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL, limit=RAW_LIMIT,
    )
    if session is not None:
        session.camera_process = process
    try:
        due = 0
        while True:
            await asyncio.sleep(max(0, due-monotonic()))
            due = monotonic() + 1/fps
            process.stdin.write(b"\n")
            await process.stdin.drain()
            raw = await asyncio.wait_for(process.stdout.readuntil(b"\xff\xd9"), 3)
            if not raw.startswith(b"\xff\xd8") or len(raw) > RAW_LIMIT:
                raise ValueError("Invalid JPEG frame")
            yield monotonic(), raw
    finally:
        if session is not None:
            session.camera_process = None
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


def _live_cipher(key):
    # 初回のモジュール読み込みも含めて GATT の操作・通信監視から分離する。
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    return AESGCM(key)


class LiveStream:
    def __init__(self, tx, clock=monotonic, source=camera_frames):
        self.tx, self.clock, self.source = tx, clock, source
        self.task = self.ack = self.preview = None
        self.active = False
        self.number = 0

    def confirm(self, number):
        if self.active and self.ack and not self.ack.is_set() and number == self.number:
            self.ack.set()
            return self.captured

    def start(self, key, mtu, *, color=False):
        self.stop()
        self.active = True
        self.task = asyncio.create_task(self._send(key, mtu, self.task, color))

    def stop(self):
        self.active, self.ack = False, None
        if self.preview:
            self.preview(None)
        if self.task is not None and not self.task.done() and not self.task.cancelling():
            self.task.cancel()

    async def close(self):
        self.stop()
        if self.task is not None:
            await asyncio.gather(self.task, return_exceptions=True)

    async def _send(self, key, mtu, previous, color):
        if previous is not None:
            await asyncio.gather(asyncio.shield(previous), return_exceptions=True)
        source = None
        try:
            cipher = await asyncio.to_thread(_live_cipher, key)
            source = self.source()
            self.tx.log("camera", f"live mtu={mtu} mode={'color' if color else 'mono'}")
            missed = 0
            while self.active and self.tx.active:
                self.captured, raw = await asyncio.wait_for(anext(source), 6)
                # BLE 用の再圧縮前の同じ一枚を、接続中のローカル表示にも使う。
                if self.preview and self.active and self.task is asyncio.current_task():
                    self.preview(raw)
                budget = live_budget(mtu, color)
                jpeg = await asyncio.to_thread(compact_jpeg, raw, budget, color=color)
                self.number = self.number % 0xffffffff + 1
                due = self.clock()
                for packet in packets(cipher, self.number, jpeg, mtu):
                    offset, total = unpack("<HH", packet[5:9])
                    if offset + len(packet) - HEADER == total:
                        self.ack = asyncio.Event()
                    self.tx.send(packet)
                    # 小さい分割ごとのタイマー誤差を蓄積しない。遅れても毎回制御に譲り、
                    # 一度に多数の通知を流さないよう、追い付くのは次の 1 回までとする。
                    now = self.clock()
                    # 通信確認・操舵・停止の ATT 書き込み用に余裕を残す。
                    due = max(now, due + max(0.006, len(packet) / 5200))
                    await asyncio.sleep(due - now)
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
            self.ack = None
            self.tx.send(b"XJ#")
        finally:
            if self.preview and self.task is asyncio.current_task():
                self.preview(None)
            if source is not None:
                await source.aclose()


# 車体共通の音声。Wi-Fi Direct では PC へも送信。長い無音は送らず、最後にしきい値に達した時点から無音も含めて送る。
AUDIO_FORMAT = "pcm16-wav-v1"
AUDIO_RATE, FRAME_MS = 16000, 40
# PC の音声認識と同じく、最初の検出から最後の検出まで 1 秒以上。
MIN_SPEECH_MS = 1000
MOTION_QUIET_SECONDS = .4
PCM_BYTES = AUDIO_RATE * FRAME_MS // 1000 * 2
MAX_WAV = 44 + 12 * AUDIO_RATE * 2
NO_ECHO, LOUD = 0x80000000, 0x40000000


def _fft_table(bits):
    size = 1 << bits
    window = tuple(.42 - .5 * cos(2*pi*i/size) + .08 * cos(4*pi*i/size) for i in range(size))
    order = tuple(int(f"{i:0{bits}b}"[::-1], 2) for i in range(size))
    roots = tuple(exp(-2j*pi*i/size) for i in range(size // 2))
    return window, order, roots


# Web の AIコアと同じ FFT サイズ。入力は128点、出力は256点の先頭64帯域を表示。
_INPUT_FFT, _OUTPUT_FFT = _fft_table(7), _fft_table(8)


def spectrum(pcm, *, playback=False):
    """Web Audio の周波数レベルに合わせ、Blackman 窓を掛けて 0～255 に換算する。"""
    window, order, roots = _OUTPUT_FFT if playback else _INPUT_FFT
    size = len(window)
    samples = array("h", pcm[-size*2:])
    if not any(samples):
        return [0] * len(roots)
    samples.extend([0] * (size - len(samples)))
    bins = [samples[i] * window[i] for i in order]
    half = 1
    while half < size:
        for start in range(0, size, half * 2):
            for j in range(half):
                i = start + j
                odd = bins[i + half] * roots[j * (len(roots) // half)]
                bins[i], bins[i + half] = bins[i] + odd, bins[i] - odd
        half *= 2
    def level(value):
        db = 20 * log10(max(1., abs(value)) / (size * 32768))
        return max(0, min(255, int((db + 100) * 255 / 70)))
    return [level(v) for v in bins[:len(roots)]]


Q5_USB_ID = "1233:1719"
ASOUND = Path("/proc/asound")


def _usb_id(card):
    """製品の VID:PID だけを扱う。デバイス名やシリアル番号はログに出さない。"""
    try:
        value = (card / "usbid").read_text(encoding="ascii").strip().lower()
    except (OSError, UnicodeError):
        return None
    return value if re.fullmatch(r"[0-9a-f]{4}:[0-9a-f]{4}", value) else None


def usb_audio_devices(root=None):
    """Q5+ を優先し、ほかの USB 端子も録音と再生を独立して番号順で選ぶ。"""
    root = ASOUND if root is None else root
    found = {}
    priority = {}
    try:
        for path in root.glob("card*/pcm*"):
            card = re.fullmatch(r"card([0-9]+)", path.parent.name)
            pcm = re.fullmatch(r"pcm([0-9]+)([cp])", path.name)
            if not card or not pcm or not (path.parent / "usbid").is_file():
                continue
            name = "マイク" if pcm[2] == "c" else "スピーカー"
            if path.parent not in priority:
                priority[path.parent] = _usb_id(path.parent) != Q5_USB_ID
            pair = priority[path.parent], int(card[1]), int(pcm[1])
            found[name] = min(found.get(name, pair), pair)
    except OSError:
        return {}  # USB の抜去・ALSA 未認識でも他の機器の準備は続ける。
    return {name: f"plughw:{card},{device}" for name, (_, card, device) in found.items()}


def _port(device):
    match = re.fullmatch(r"plughw:([0-9]{1,3}),([0-9]{1,3})", device or "")
    return {"カード番号": int(match[1]), "PCM番号": int(match[2])} if match else {}


def _mixer_status(text, device):
    """音声端子に対応する ALSA の単純ミキサーを集計する。マイクのモニター出力は除外。"""
    playback = device == "スピーカー"
    side = "Playback" if playback else "Capture"
    volumes, switches = [], []
    ignore = False
    for line in text.splitlines():
        if line.startswith("Simple mixer control"):
            ignore = playback and bool(re.search(r"mic|sidetone|monitor|loopback", line, re.I))
            continue
        if ignore or not re.search(r":\s*" + side + r"\b", line) or "Limits:" in line:
            continue
        value = re.search(r"\[(\d{1,3})%\]", line)
        if value and int(value[1]) <= 100:
            volumes.append(int(value[1]))
        switches.extend(re.findall(r"\[(on|off)\]", line))
    stats = {}
    if volumes:
        stats.update({"最小音量％": min(volumes), "最大音量％": max(volumes)})
    if switches:
        stats.update(全ミュート="on" not in switches, ミュート数=switches.count("off"))
    return stats


def _mixer_snapshot(card):
    # 読み取りのみ。シェル、機器名、amixer の出力や例外文字列はログへ渡さない。
    try:
        report = subprocess.run(["amixer", "-c", str(card), "scontents"], timeout=.6,
                                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        if not report.returncode:
            return report.stdout.decode("utf-8", "replace"), {}
        return "", {"終了コード": report.returncode}
    except (OSError, subprocess.TimeoutExpired):
        return "", {}


def _usb_status(devices):
    mixers, rows = {}, []
    for name in ("マイク", "スピーカー"):
        info = _port(devices.get(name))
        if not info:
            rows.append((name, "USB未接続", {}))
            continue
        card = info["カード番号"]
        usb_id = _usb_id(ASOUND / f"card{card}")
        if usb_id:
            info["USB識別子"] = usb_id
            if usb_id == Q5_USB_ID:
                info["製品名"] = "Q5+"
        if card not in mixers:
            mixers[card] = _mixer_snapshot(card)
        raw, result = mixers[card]
        levels = _mixer_status(raw, name)
        rows.append((name, "USB機器確認", dict(info, **result, **levels, ミキサー取得=bool(levels))))
    return rows


async def report_usb_audio(session, devices):
    # amixer 非搭載、未接続でも他の機能を継続する。カードごとに一度だけ問い合わせる。
    for device, event, fields in await asyncio.to_thread(_usb_status, devices):
        muted = fields.get("全ミュート") or fields.get("最大音量％") == 0
        session.history.event(device, event, level=logging.WARNING if muted else logging.INFO, **fields)


def _q5_output(device, expected):
    port = _port(device)
    if (not port or expected != Q5_USB_ID or usb_audio_devices().get("スピーカー") != device
            or _usb_id(ASOUND / f"card{port['カード番号']}") != expected):
        raise OSError("USB speaker mismatch")
    return port["カード番号"]


def _playback_control(raw):
    # マイクのモニター出力、共通音量、スイッチには書き込まない。
    candidates = []
    for group in raw.split("Simple mixer control ")[1:]:
        control = re.fullmatch(r"'(Speaker|PCM|Headphone|Master|Digital|Playback)',([0-9]{1,3})",
                               group.split("\n", 1)[0].strip())
        if not control or not re.search(r"(?m)^\s*Capabilities:.*\bpvolume\b", group):
            continue
        if re.search(r":\s*Playback\b.*\[\d{1,3}%\]", group):
            candidates.append(f"{control[1]},{control[2]}")
    if len(candidates) != 1:
        raise OSError("ambiguous playback control")
    return candidates[0]


async def _set_q5_volume(session, devices, expected, percent, *, boot=False):
    """起動と明示的な試聴のみ。接続・ログ取得・通常再生では音量を変更しない。"""
    if type(percent) is not int or percent != 30:
        raise ValueError("invalid test volume")
    device = devices["スピーカー"]
    card = _q5_output(device, expected)
    raw, error = await asyncio.to_thread(_mixer_snapshot, card)
    control = _playback_control(raw)
    if error or _q5_output(device, expected) != card:
        raise OSError("USB speaker unavailable")
    process = await asyncio.create_subprocess_exec(
        "amixer", "-q", "-c", str(card), "sset", control, "playback", f"{percent}%",
        stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL)
    try:
        if await asyncio.wait_for(process.wait(), 1):
            raise _AudioExit(process.returncode)
    finally:
        if process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
            await process.wait()
    rows = await asyncio.to_thread(_usb_status, devices)
    for name, event, fields in rows:
        session.history.event(name, event, **fields)
    output = next(fields for name, _, fields in rows if name == "スピーカー")
    # ALSA の段階値を百分率に戻すと 1～2 ポイントずれる機器がある。
    if (output.get("USB識別子") != expected or output.get("全ミュート")
            or any(abs(output.get(k, -100) - percent) > 2 for k in ("最小音量％", "最大音量％"))):
        raise OSError("playback volume not confirmed")
    session.history.event("スピーカー", "起動音量確認" if boot else "試験音量確認", USB識別子=expected, **{"設定音量％": percent},
                          **{k: output[k] for k in ("最小音量％", "最大音量％")})


class _AudioExit(OSError):
    def __init__(self, code):
        self.code = code
        super().__init__("audio process exited")


def _audio_error(exc):
    if isinstance(exc, _AudioExit):
        return {"理由": "ALSA終了", "終了コード": exc.code}
    if isinstance(exc, FileNotFoundError):
        return {"理由": "実行ファイルなし"}
    if isinstance(exc, TimeoutError):
        return {"理由": "時間切れ"}
    if isinstance(exc, asyncio.IncompleteReadError):
        return {"理由": "入力途絶"}
    if isinstance(exc, (ValueError, KeyError)):
        return {"理由": "WAV不正"}
    return {"理由": "機器または入出力"}


def _pcm_peak(pcm):
    samples = array("h")
    samples.frombytes(pcm)  # bytes と WAV の memoryview を同じ PCM16 で読む。
    return max(abs(min(samples)), max(samples))


class MicrophoneGate:
    def __init__(self, spec):
        self.levels = deque(maxlen=2000 // FRAME_MS)
        self.threshold = spec["音量しきい値"]
        self.hold = (spec["送信継続時間"] + FRAME_MS - 1) // FRAME_MS
        self.remaining = 0
        self.frames = 0
        self.excluded = False

    def feed(self, pcm, *, playback=False):
        """True はしきい値以上、False は継続期間、None は送信休止。"""
        if len(pcm) != PCM_BYTES:
            raise ValueError("invalid microphone frame")
        if not self.remaining:
            self.frames = 0
            self.excluded = False
        self.excluded |= playback
        self.peak = peak = _pcm_peak(pcm)
        # 未測定分を 0 で埋めない。変動する環境音の上側を見て、単発の外れ値を除く。
        levels = sorted(self.levels)
        self.floor = levels[(len(levels) - 1) * 9 // 10] if levels else 0
        self.boundary = self.floor + self.threshold
        # 継続中も声の切れ目で学習する。全区間がしきい値以上の定常音に変わった場合も
        # WAV の上限を超えたら再測定する。スピーカーの音や減衰させた音は学習しない。
        if not playback and (peak < self.boundary or self.frames >= (MAX_WAV - 44) // PCM_BYTES):
            self.levels.append(peak)
        self.frames += 1
        if peak >= self.boundary:
            self.remaining = self.hold
            return True
        if self.remaining:
            # 回り込んだ再生音の番号を、再生後の最初の静かな区間で閉じる。
            self.remaining = 0 if self.excluded and not playback else self.remaining - 1
            return False
        return None


def speaker_level(bars):
    return min(1., sum(bars) / len(bars) / 128) if bars else 0.


def suppress_echo(pcm, level):
    # Web の AIコアと同じ符号付き振幅の減算。ALSA の入力ゲイン自体は変更しない。
    if level <= .01:
        return pcm
    amount = round(level * 1.5 * 32768)
    return array("h", (max(0, v - amount) if v >= 0 else min(0, v + amount)
                       for v in array("h", pcm))).tobytes()


async def microphone_frames(device):
    process = await asyncio.create_subprocess_exec(
        "arecord", "-q", "-D", device, "-t", "raw", "-f", "S16_LE", "-c", "1",
        "-r", str(AUDIO_RATE), "-F", "20000", "-B", "80000",
        stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL, limit=PCM_BYTES * 4)
    try:
        while True:
            yield await asyncio.wait_for(process.stdout.readexactly(PCM_BYTES), 2)
    except asyncio.IncompleteReadError:
        # USB 抜去や ALSA が開けない場合の終了コードだけを採取する。
        try:
            code = await asyncio.wait_for(process.wait(), .3)
        except TimeoutError:
            code = None
        if code is not None:
            raise _AudioExit(code) from None
        raise
    finally:
        if process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
        await process.communicate()


def wav_header(size, rate=AUDIO_RATE, bits=16):
    return pack("<4sI8sIHHIIHH4sI", b"RIFF", size + 36, b"WAVEfmt ", 16, 1, 1,
                rate, rate * (bits // 8), bits // 8, bits, b"data", size)


def check_wav(data):
    """この接続で合意した PCM WAV のみ。長さの食い違い、追加チャンクや圧縮は受理しない。"""
    size = len(data) - 44
    if size <= 0 or size % 2 or len(data) > MAX_WAV or data[:44] != wav_header(size):
        raise ValueError("invalid PCM WAV")


NOTICES = ("起動しました", "接続しました", "切断しました")


def _clip(assets, name):
    # 格納時だけ8 bit。男性の案内はTiny:bitと同じ11 kHzの波形を線形補間する。
    mime, wav = assets[name]
    data = wav[44:]
    rate = 11000 if name in NOTICES else AUDIO_RATE
    if (mime != "audio/wav" or not 0 < len(data) <= rate * 3
            or wav[:44] != wav_header(len(data), rate, 8)):
        raise ValueError("invalid voice")
    if rate == AUDIO_RATE:
        return array("h", ((x - 128) * 256 for x in data)).tobytes()
    pcm = array("h")
    # 小型スピーカー向けに強調済み。挨拶との音量差を抑える。
    for t in range(0, len(data) * 16, 11):
        i, frac = divmod(t, 16)
        a, b = data[i], data[min(i+1, len(data)-1)]
        pcm.append(((a - 128) * 16 + (b - a) * frac) * 9)
    return pcm.tobytes()


def voice_wav(*names):
    from robo_assets import read_assets
    assets = read_assets(Path(__file__).with_name("assets.json").read_bytes())
    pcm = bytes(AUDIO_RATE).join(_clip(assets, name) for name in names)
    return wav_header(len(pcm)) + pcm


def greeting_wav(*, test=False):
    return voice_wav("おはようございます", "こんにちは") if test else voice_wav("おはようございます")


async def play_wav(device, data, started):
    check_wav(data)
    process = await asyncio.create_subprocess_exec(
        "aplay", "-q", "-D", device, "-t", "wav", "-F", "20000", "-B", "80000",
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL)
    try:
        started(process)
        await asyncio.wait_for(process.communicate(data), len(data) / (2 * AUDIO_RATE) + 1)
        if process.returncode:
            raise _AudioExit(process.returncode)
    finally:
        if process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
            await process.wait()


class HardwareVoice:
    """基本案内は車体で直列再生する。接続・切断の処理や機器の公開を待たせない。"""
    def __init__(self, session):
        self.session = session
        self.pending = deque(maxlen=3)
        self.task = None
        self.quiet_until = 0.

    def say(self, name):
        self.pending.append(name)
        if not self.task or self.task.done():
            self.task = asyncio.create_task(self._run())

    async def wait(self):
        if self.task and not self.task.done():
            await asyncio.shield(self.task)

    def speaking(self):
        return bool(self.task and not self.task.done()) or self.session.clock() < self.quiet_until

    async def _run(self):
        while self.pending:
            name = self.pending.popleft()
            try:
                async with asyncio.timeout(6):
                    await self._play(name)
            except (OSError, RuntimeError, ValueError, KeyError, TypeError) as exc:
                self.session.history.event("スピーカー", "基本音声省略", 音源=name, **_audio_error(exc))

    async def _play(self, name):
        devices = await asyncio.to_thread(usb_audio_devices)
        device = devices.get("スピーカー")
        if not device:
            self.session.history.event("スピーカー", "USB未接続")
            return
        port = _port(device)
        if name == NOTICES[0] and _usb_id(ASOUND / f"card{port['カード番号']}") == Q5_USB_ID:
            try:
                await _set_q5_volume(self.session, devices, Q5_USB_ID, 30, boot=True)
            except (OSError, RuntimeError, ValueError) as exc:
                self.session.history.event("スピーカー", "起動音量未確認", **_audio_error(exc))
            _q5_output(device, Q5_USB_ID)
        data = await asyncio.to_thread(voice_wav, name)
        if (await asyncio.to_thread(usb_audio_devices)).get("スピーカー") != device:
            return
        await play_wav(device, data, lambda process: None)
        self.quiet_until = self.session.clock() + .4
        self.session.history.event("スピーカー", "基本音声完了", 音源=name, 終了コード=0,
                                   音声ms=round((len(data)-44)/32), **port)


class VehicleAudio:
    """認証済みの制御セッションごとに一つ。操縦や映像を音声の待ち時間に巻き込まない。"""

    def __init__(self, session, devices):
        # listDevices で公開する接続開始時の構成を保持。抜去後も別の機器へ振り替えない。
        self.session, self.devices = session, dict(devices)
        self.voice = getattr(session, "voice", None)
        self.writer = self.capture = self.playback = self.pending = None
        self.remote_playback = None
        self.greeted = self.local_meter = False
        self.output = None
        self.mic_spec = None
        self.reconfigure = asyncio.Event()
        self.sequence = self.last_request = 0
        self.output_mic_peak = None
        self.retry_reported = False
        self.quiet_until = 0.
        self.motion_muted = False
        self.resume_at = None
        self.levels = deque(maxlen=4)
        self.mic_frame = self.wav = None
        self.echo = self.local_playing = self.mic_ready = self.echo_failed = False
        self.clip = None

    @property
    def connected(self):
        return self.writer is not None and not self.writer.is_closing()

    @property
    def listening(self):
        return self.connected or self.echo or self.local_meter

    @property
    def echo_state(self):
        if not {"マイク", "スピーカー"} <= self.devices.keys():
            return "未接続"
        if not self.echo:
            return "オフ"
        if self.echo_failed:
            return "利用不可"
        if self.local_playing and self.playing:
            return "再生中"
        if self.clip is not None:
            return "録音中"
        return "待機中" if self.mic_ready else "準備中"

    def set_echo(self, enabled):
        if enabled and (self.echo_state == "未接続" or not self.mic_spec or
                        self.session.suspended.intersection(("マイク", "スピーカー")) or
                        (not self.connected and getattr(self.session, "owner", None) != "BT")):
            return False
        if self.echo == enabled:
            return True
        if enabled and self.playing:
            return False
        self.echo = enabled
        self.echo_failed = False
        self.clip = None
        if enabled:
            # 設定変化の時だけ一度再生。重複したオン要求では挨拶し直さない。
            if not self.greeted:
                self.local_playing = True
                self.playback = asyncio.create_task(self._play(None, greeting=True))
        elif self.local_playing:
            self.stop()
        self._local_capture()
        self.session.history.event("スピーカー", "オウム返し切替", 有効=enabled)
        return True

    def _local_capture(self):
        if self.connected:
            return  # Wi-Fi は音声接続の serve が管理する。
        if self.listening:
            if not self.capture or self.capture.done():
                self.mic_ready = False
                self.capture = asyncio.create_task(self._capture())
        elif self.capture:
            self.capture.cancel()
            self.capture = self.mic_frame = None
            self.mic_ready = False

    def _echo_duration_ms(self):
        return self.voiced // PCM_BYTES * FRAME_MS if self.clip is not None else 0

    def _echo_frame(self, pcm, loud, first, last, blocked):
        # 最初から最後まで同じ設定で取得できた発話だけを再生する。音声は保存しない。
        if not self.echo or blocked or self.session.suspended.intersection(("マイク", "スピーカー")):
            self.clip = None
            return
        if first and loud:
            self.clip = bytearray()
            self.echo_failed = False
        if self.clip is None:
            return
        if len(self.clip) + PCM_BYTES <= MAX_WAV - 44:
            self.clip.extend(pcm)
            if loud:
                self.voiced = len(self.clip)
        if last:
            duration = self._echo_duration_ms()
            if duration < MIN_SPEECH_MS:
                self.clip = None
                self.session.history.event("マイク", "短音除外", 発話番号=self.sequence, 音声ms=duration)
                return
            # 語間はそのまま。末尾の無音は120 msだけ残す。
            body = bytes(self.clip[:self.voiced + 3 * PCM_BYTES])
            self.clip = None
            self.local_playing = True
            self.playback = asyncio.create_task(self._play(None, wav_header(len(body)) + body, number=self.sequence))

    def configure(self, spec):
        self.clip = None
        self.mic_spec = spec
        self.mic_frame = None
        self.reconfigure.set()

    def switch_microphone(self):
        # 休止の瞬間から未確定の発話と表示を破棄。既存のUSB読み取りも次のフレームで解放する。
        self.clip = self.mic_frame = None
        self.mic_ready = False
        self.reconfigure.set()
        enabled = "マイク" not in self.session.suspended
        if getattr(self.session, "owner", None) == "BT":
            self.local_meter = enabled and self.session.lcd is not None
            self._local_capture()
        self.session.history.event("マイク", "入力設定変更", 有効=enabled)

    def motion_started(self):
        """短い駆動でも次の音声フレームまでに停止したことを見落とさない。"""
        if not self.listening or "マイク" not in self.devices or "マイク" in self.session.suspended:
            return
        self.clip = None
        self.mic_frame = None
        self.resume_at = None
        if not self.motion_muted:
            self.motion_muted = True
            self.session.history.event("マイク", "駆動中の入力停止", 発話番号=self.sequence)

    def _motion_quiet(self, now):
        control = self.session.control
        if (self.session.aligning or control.direction is not None and getattr(control, "output_live", True)
                or control.sonar and control.sonar.moving):
            self.motion_started()
            return False
        if self.motion_muted:
            # 予定時間でなく、延長・停止・首振りの完了を実際に確認してから待つ。
            if self.resume_at is None:
                self.resume_at = now + MOTION_QUIET_SECONDS
            if now < self.resume_at:
                return False
            self.motion_muted = False
            self.session.history.event("マイク", "入力再開")
        return True

    def meters(self):
        """接続中の液晶に、送信判定前の入力と実際に再生している区間を同じ時点で渡す。"""
        now = self.session.clock()
        values = {}
        for name in self.devices:
            bars = None
            if name not in self.session.suspended and (self.listening or self.output is not None):
                if name == "マイク":
                    if self.mic_frame and now - self.mic_frame[0] < .2 and not self.reconfigure.is_set():
                        bars = spectrum(self.mic_frame[1])
                else:
                    bars = self._output_bars(now)[:64]
            values[name] = {"レベル": bars}
        return values

    def _started(self, process):
        self.output = process
        self.started_at = self.session.clock()

    def _output_bars(self, now):
        if self.output is None:
            return [0] * 128
        pos = int((now - self.started_at) * 1000 / FRAME_MS)
        if not self.levels or self.levels[-1][0] != pos:
            offset = 44 + pos * PCM_BYTES
            bars = spectrum(self.wav[offset:offset + PCM_BYTES], playback=True)
            self.levels.append((pos, bars, speaker_level(bars)))
        return self.levels[-1][1]

    def _output_level(self):
        if self.output is None:
            return 0.
        self._output_bars(self.session.clock())
        # USB のバッファとマイクまでの遅れを考慮し、直前の 120 ms も含める。
        return max(level for pos, _, level in self.levels if self.levels[-1][0] - pos <= 3)

    async def _capture(self):
        while self.listening:
            self.reconfigure.clear()
            if "マイク" in self.session.suspended:
                await self.reconfigure.wait()
                continue
            gate = MicrophoneGate(self.mic_spec)
            try:
                device = self.devices["マイク"]
                if (await asyncio.to_thread(usb_audio_devices)).get("マイク") != device:
                    raise OSError("USB microphone unavailable")
                async with aclosing(microphone_frames(device)) as frames:
                    ready = False
                    interrupted = False
                    frames_read = peak = filtered_peak = loud_frames = excluded = 0
                    utterance_frames = utterance_peak = 0
                    blocked_before = False
                    async for pcm in frames:
                        if not self.listening:
                            return
                        if self.reconfigure.is_set():
                            break
                        now = self.session.clock()
                        # USB は読み続けて駆動音を捨てる。表示・環境音の学習・送信に混ぜない。
                        if (self.voice and self.voice.speaking()) or not self._motion_quiet(now):
                            if gate.remaining:
                                # 発話終了ではなく入力中断。待機中は確定済みの返答を取り消さない。
                                gate.remaining = 0
                                interrupted = True
                                ready = False
                                if self.connected:
                                    self.writer.write(pack(">II", 0, 0))
                                    await asyncio.wait_for(self.writer.drain(), .35)
                            continue
                        playback = self.playing or now < self.quiet_until
                        first = not gate.remaining
                        filtered = suppress_echo(pcm, self._output_level())
                        loud = gate.feed(filtered, playback=playback)
                        blocked = gate.excluded
                        raw = gate.peak if filtered is pcm else _pcm_peak(pcm)
                        if self.output is not None:
                            self.output_mic_peak = max(self.output_mic_peak or 0, raw)
                        peak, filtered_peak = max(peak, raw), max(filtered_peak, gate.peak)
                        frames_read += 1
                        loud_frames += int(loud is True)
                        excluded += int(blocked)
                        if frames_read >= 5000 // FRAME_MS:
                            self.session.history.event("マイク", "入力集計", 区間ms=frames_read * FRAME_MS,
                                                       入力ピーク=peak, 抑制後ピーク=filtered_peak,
                                                       環境音=gate.floor, 判定値=round(gate.boundary),
                                                       検出ms=loud_frames * FRAME_MS, 再生除外ms=excluded * FRAME_MS)
                            frames_read = peak = filtered_peak = loud_frames = excluded = 0
                        if interrupted and loud:
                            # 中断した発話の続きだけを新しい指示にしない。
                            gate.remaining = 0
                            continue
                        interrupted = False
                        if not ready:
                            if self.connected:
                                self.writer.write(pack(">II", 0, 1))
                            self.mic_ready = True
                            ready = True
                            self.retry_reported = False
                            self.session.history.event("マイク", "入力開始", **_port(device), 周波数Hz=AUDIO_RATE,
                                                       しきい値=gate.threshold, 継続ms=gate.hold * FRAME_MS)
                        self.mic_frame = (now, pcm)
                        if not self.connected and not self.echo:
                            gate.remaining = 0  # 液晶だけのときは発話を保持しない。
                            continue
                        if loud is None:
                            continue
                        if first:
                            self.sequence += 1
                            utterance_frames = utterance_peak = 0
                            self.session.history.event("マイク", "発話検出", 発話番号=self.sequence, 入力ピーク=raw,
                                                       抑制後ピーク=gate.peak, 判定値=round(gate.boundary), 再生除外=blocked)
                        utterance_frames += 1
                        utterance_peak = max(utterance_peak, gate.peak)
                        flags = (LOUD if loud else 0) | (NO_ECHO if blocked else 0)
                        if blocked and not blocked_before and not first:
                            self.session.history.event("マイク", "再生音除外", 発話番号=self.sequence)
                        blocked_before = blocked
                        if not gate.remaining:
                            self.session.history.event("マイク", "発話終了", 発話番号=self.sequence,
                                                       区間ms=utterance_frames * FRAME_MS, 抑制後ピーク=utterance_peak,
                                                       返送対象=not blocked and self._echo_duration_ms() >= MIN_SPEECH_MS)
                        self._echo_frame(filtered, loud, first, not gate.remaining, blocked)
                        if not self.connected:
                            continue  # BT では PCM を送らず、車体の USB 機器だけで完結。
                        self.writer.write(pack(">II", self.sequence, flags | len(filtered)) + filtered)
                        if not gate.remaining:
                            # 終端を明示。通信途絶やマイク抜去を発話の終了と取り違えない。
                            self.writer.write(pack(">II", self.sequence, 0))
                        await asyncio.wait_for(self.writer.drain(), .35)
            except (OSError, asyncio.IncompleteReadError) as exc:
                if not self.listening:
                    return
                if not self.retry_reported:
                    self.retry_reported = True
                    self.session.history.event("マイク", "音声取得失敗", level=logging.WARNING,
                                               **_port(device), **_audio_error(exc))
            self.clip = self.mic_frame = None
            self.mic_ready = False
            if self.connected:
                self.writer.write(pack(">II", 0, 0))
                await asyncio.wait_for(self.writer.drain(), .35)
            if not self.reconfigure.is_set():
                await asyncio.sleep(2)

    @property
    def playing(self):
        return self.playback is not None and not self.playback.done()

    def request(self, number):
        if (not self.connected or self.playing or number <= self.last_request
                or "スピーカー" not in self.devices or "スピーカー" in self.session.suspended):
            return False
        self.clip = None
        self.last_request = number
        self.pending = asyncio.get_running_loop().create_future()
        self.remote_playback = self.playback = asyncio.create_task(self._play(self.pending))
        return True

    def speaker_test(self, usb_id, percent):
        if (self.playing or self.echo or "スピーカー" not in self.devices
                or "スピーカー" in self.session.suspended or usb_id != Q5_USB_ID
                or type(percent) is not int or percent != 30):
            return False
        self.remote_playback = self.playback = asyncio.create_task(
            self._play(None, test=(usb_id, percent)))
        return True

    async def _play(self, pending, local=None, *, greeting=False, number=0, test=None):
        kind = "試験音声" if test else "挨拶" if greeting else "オウム返し" if local is not None else "受信WAV"
        info = {"音源": kind, **_port(self.devices.get("スピーカー"))}
        if number:
            info["発話番号"] = number
        elif pending is not None:
            info["要求番号"] = self.last_request
        history = self.session.history
        try:
            if self.voice:
                await self.voice.wait()
            if test:
                local = await asyncio.to_thread(greeting_wav, test=True)
                await _set_q5_volume(self.session, self.devices, *test)
                _q5_output(self.devices["スピーカー"], test[0])
            elif greeting:
                local = await asyncio.to_thread(greeting_wav)
            data = local if local is not None else await asyncio.wait_for(pending, 2)
            device = self.devices["スピーカー"]
            if (await asyncio.to_thread(usb_audio_devices)).get("スピーカー") != device:
                raise OSError("USB speaker unavailable")
            check_wav(data)
            info.update(音声ms=round((len(data) - 44) * 500 / AUDIO_RATE),
                        出力ピーク=await asyncio.to_thread(_pcm_peak, memoryview(data)[44:]))
            self.wav = data
            self.output_mic_peak = None
            started_at = self.session.clock()
            history.event("スピーカー", "再生要求", **info)
            await play_wav(device, data, self._started)
            if greeting:
                self.greeted = True
            done = {"試験音声": "試験再生完了", "挨拶": "挨拶再生完了",
                    "オウム返し": "オウム返し再生完了", "受信WAV": "受信音声再生完了"}[kind]
            # aplay の正常終了と、車載マイクで拾えた大きさは別々に残す。音が聞こえたことまでは断定しない。
            history.event("スピーカー", done, **info, 終了コード=0, 実行ms=round((self.session.clock()-started_at)*1000),
                          再生中入力ピーク=self.output_mic_peak)
            return {}
        except asyncio.CancelledError:
            history.event("スピーカー", "再生中断", **info)
            raise
        except (ValueError, OSError, RuntimeError, KeyError) as exc:
            self.echo_failed = self.echo and (greeting or local is not None)
            history.event("スピーカー", "音声再生失敗", level=logging.WARNING, **info, **_audio_error(exc))
            return "音声を再生できません"
        finally:
            self.output = None
            self.local_playing = False
            self.wav = None
            self.levels.clear()
            self.pending = None
            self.quiet_until = self.session.clock() + .4

    def poll(self):
        # 車載の録音再生は PC が発行した action の完了判定に使わない。
        task = self.remote_playback
        if task is None or task.cancelled():
            return "音声の再生中止"
        return task.result() if task.done() else None

    def stop(self):
        if self.playing and not self.playback.cancelling():
            # 共通の停止割り込みで直ちに受信待ちを無効化し、再生プロセスを止める。
            if self.pending and not self.pending.done():
                self.pending.cancel()
            self.pending = None
            self.playback.cancel()
            self.local_playing = False
            if self.output is not None and self.output.returncode is None:
                try:
                    self.output.kill()
                except ProcessLookupError:
                    pass

    async def wait_stopped(self):
        task = self.playback
        if task and task.cancelling() and not task.done():
            # 停止要求への応答を返す前に aplay の終了処理を確認する。
            done, _ = await asyncio.wait([task], timeout=.25)
            if not done or (not task.cancelled() and task.exception()):
                raise OSError("USB speaker stop failed")

    async def _receive(self, reader):
        while True:
            number, size = unpack(">II", await reader.readexactly(8))
            if not 44 < size <= MAX_WAV or not number or number > self.last_request:
                raise ValueError("invalid audio transfer")
            # 停止した動作の残りは読み捨てる。受信中に次の動作へ切り替わる場合もある。
            pending = self.pending
            data = await asyncio.wait_for(reader.readexactly(size), 2)
            if number == self.last_request and self.playing and pending and not pending.done():
                pending.set_result(data)

    def close(self):
        self.local_meter = False
        self.set_echo(False)
        self.stop()
        self.mic_ready = False
        self.clip = self.mic_frame = None
        if self.capture and not self.capture.done() and not self.capture.cancelling():
            self.capture.cancel()
        if self.writer:
            self.writer.close()

    async def serve(self, reader, writer):
        if self.writer is not None:
            return
        self.writer = writer
        receiver = asyncio.create_task(self._receive(reader))
        tasks = [receiver]
        if "マイク" in self.devices:
            self.capture = asyncio.create_task(self._capture())
            tasks.append(self.capture)
        try:
            await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        finally:
            self.close()
            receiver.cancel()
            if self.playback:
                tasks.append(self.playback)
            await asyncio.gather(*tasks, return_exceptions=True)
            self.writer = self.capture = None
