"""PieCar Wi-Fi Direct application transport; the radio group is configured separately."""
import argparse
import asyncio
from collections import deque
from contextlib import ExitStack, aclosing
from dataclasses import replace
from hashlib import sha256
from ipaddress import IPv4Address
import json
import logging
from pathlib import Path
import re
import secrets
import signal
import ssl
import struct
import subprocess
import sys
from time import monotonic

# Source layout or flat FAT32 payload; no Bluetooth modules are required.
_here = Path(__file__).resolve().parent
if _here.parent.name == "piecar" and _here.name == "raspi":
    sys.path.insert(0, str(_here.parents[1] / "protocol"))
from piecar_control import Control, MockMotor, Reading, MAX_PWM_PERCENT, HOLD_SECONDS, thrust_direction
from piecar_lcd import Display
from piecar_monitor import STANDBY
from piecar_camera import FACE_FORMAT, VideoFaces
from piecar_stream import AUDIO_FORMAT, VehicleAudio, camera_frames, report_usb_audio, usb_audio_devices
from piecar_motor import SonarPan, connect_sonar
from piecar_history import History, WIFI_EVENTS
from direct_program import Application, ERRORS, Programs, Worker, factory_source
from direct_methods import TIMING, create_robot
from direct_modules import Devices
from piecar_devices import state_board
from robo_protocol import MAX_LINE, PROTOCOL, VERSION, Fault, decode, encode

MAX_FRAME = 262144
LEASE = TIMING["timeoutMs"] / 1000
FRESH = 1.0
WAIT_CONTROL = 60


class Session:
    def __init__(self, control, require_video=True, clock=monotonic, *, lcd=None, sensors=None):
        self.control, self.require_video, self.clock = control, require_video, clock
        self.mode = "mock" if isinstance(control.motor, MockMotor) else "drive-v4"
        self.lcd, self.sensors = lcd, sensors
        self.aligning = False
        if self.mode == "mock":
            control.sonar = SonarPan(None, None, clock)
        self.history = control.history
        self.runtime = None
        self.audio = None
        self.camera_process = None
        self.camera_generation = 0
        self.latest = None
        self.serial = 0
        self.changed = asyncio.Event()
        self.displayed = asyncio.Event()
        self.video_output = asyncio.Lock()
        self.faces = None
        self.session_ready = asyncio.Event()
        self.suspended = set()
        self.sent = deque(maxlen=32)
        self.robot = None
        self.end()

    def end(self):
        robot, self.robot = self.robot, None
        connected = getattr(self, "id", None) is not None
        self.session_ready.clear()
        self.video_attached = False
        if self.faces:
            self.faces.configure(dict(self.faces.settings, 自律操縦=False))
            self.faces = None
        self.suspended.clear()
        self.eyes = None
        self.id = self.peer = None
        self.received = 0.0
        self.blocked = ""
        self.init_failed = False
        self.preparing = self.trial = False
        self.fps, self.quality = 15, 70
        self.policy = None
        self.control.reset()
        self.invalidate_frames()
        if self.camera_process is not None:
            self.restart_camera()
        if connected:
            self.history.event("車体", "切断")
        if robot:
            robot.close()
        if self.audio:
            self.audio.close()
            self.audio = None
        if self.lcd:
            self.lcd.submit(STANDBY)

    def open(self, peer, preparing=False, *, local_time=None, transport="Wi-Fi"):
        self.tick()
        if self.id:
            raise ValueError("controller already connected")
        self.history.begin(transport, local_time)
        self.id, self.peer = secrets.token_urlsafe(24), peer
        self.preparing = preparing
        if not preparing:
            self.ready()
        return self.id

    def ready(self):
        self.received = self.clock()
        self.min_frame = self.serial + 1
        self.preparing = False
        self.session_ready.set()

    def standby(self):
        # 引き渡し後は、ロードしたアプリが表示を消したときも上書きしない。
        if self.lcd and not self.session_ready.is_set():
            self.lcd.submit(STANDBY)

    async def align(self, report):
        if self.mode != "drive-v4":
            self.control.sonar = SonarPan(None, None, self.clock)
            return
        self.aligning = True
        try:
            if report:
                report("sonar sweep")
            await connect_sonar(self.control.motor, self.sensors)
            motor = None if isinstance(self.control.motor, MockMotor) else self.control.motor
            self.control.sonar = SonarPan(motor, self.sensors, self.clock)
            self.history.event("前方距離計", "中央指令完了")
            if report:
                report("sonar centered")
        except Exception:
            self.history.event("前方距離計", "初期化失敗", level=logging.ERROR)
            if report:
                report("sonar failed")
            raise
        finally:
            self.aligning = False

    def preview(self, jpeg):
        # 映像枠に対応しない表示装置では通常の計器表示だけを継続する。
        sink = getattr(self.lcd, "camera", None)
        if sink and (jpeg is None or self.id and self.session_ready.is_set()
                     and not self.suspended.intersection(("液晶", "車載カメラ"))):
            sink(jpeg)

    def publish(self, jpeg):
        if "車載カメラ" in self.suspended:
            return
        if 4 <= len(jpeg) <= MAX_FRAME and jpeg.startswith(b"\xff\xd8") and jpeg.endswith(b"\xff\xd9"):
            self.serial = self.serial % 0xFFFFFFFF + 1
            self.latest = self.serial, self.clock(), jpeg
            self.preview(jpeg)
            self.changed.set()

    def sent_frame(self, ident, number, captured):
        if self.id == ident and number >= self.min_frame:
            self.sent.append((number, captured))

    def fresh(self):
        now = self.clock()
        return bool(self.shown and now - self.shown_at < FRESH
                    and self.latest and now - self.latest[1] < FRESH)

    def tick(self):
        if self.preparing:
            return
        if self.id and self.clock() - self.received >= LEASE:
            self.history.event("車体", "通信確認期限切れ", level=logging.WARNING,
                               通信=getattr(self, "owner", None) or "Wi-Fi")
            self.control.halt(self.clock(), "通信期限切れ")
            self.end()
            return
        held = self.control.holding
        reason = self.control.monitor()
        if reason and (held or reason != "操縦期限切れ"):
            self.blocked = reason
        if self.policy and self.control.direction:
            pair = self.control.thrust
            limit = self.policy["pwm"]
            over = (any(abs(output) > abs(value) * limit for output, value in zip(self.control.wheel_outputs, pair))
                    if pair else self.control.pwm_percent > limit)
            if over or self.forbidden(self.control.direction, pair):
                self.blocked = "車体アプリの停止条件"
                self.control.halt(self.clock(), self.blocked)
        if self.robot:
            self.robot.tick()
            if self.robot.modules and self.robot.modules.pilot:
                self.robot.modules.pilot.watch()

    def _check(self, ident):
        self.tick()
        if self.id != ident or not ident or self.preparing:
            raise ValueError("controller session expired")

    def synchronize(self, ident, number):
        self._check(ident)
        # 遅着しても撮影時刻は更新しない。遅延中の指令には車体側で速度上限を掛ける。
        timestamp = next((at for num, at in self.sent if num == number), None)
        if number > self.shown and timestamp is not None:
            self.shown, self.shown_at = number, timestamp
            self.control.image_at = timestamp
            if self.latest and number == self.latest[0]:
                self.displayed.set()
        self.received = self.clock()

    def invalidate_frames(self):
        if self.latest is not None:
            self.preview(None)
        self.latest = None
        self.sent.clear()
        self.min_frame = self.serial + 1
        self.shown = 0
        self.shown_at = 0.0
        self.control.image_at = None
        self.displayed.set()
        self.changed.set()

    def reset_wheels(self):
        rest = self.control.rest
        self.control.reset()
        self.control.rest = rest
        if self.shown:
            self.control.image_at = self.shown_at

    def restart_camera(self):
        self.camera_generation += 1
        self.displayed.set()
        process = self.camera_process
        if process is not None and process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass

    def reset_line_sensor(self):
        reading = self.sensors.read()
        if len(reading.lines) != 5 or any(value not in "01" for value in reading.lines):
            raise OSError("line sensor unavailable")

    def read_sensors(self):
        """休止中の GPIO を読まず、掲示板にも休止前の測定値を再掲しない。"""
        distance = "前方距離計" not in self.suspended
        lines = "床面センサー" not in self.suspended
        if not (distance or lines) or not self.session_ready.is_set():
            return Reading()
        if not lines:
            if self.sensors:
                return self.sensors.read(lines_enabled=False)
            return replace(self.control.read(), lines="-----")
        reading = self.control.read()
        return reading if distance else Reading(lines=reading.lines)

    def reset_lcd(self):
        self.eyes = None
        if self.lcd.closed:
            raise OSError("LCD unavailable")
        self.lcd.submit(None)

    def stop(self, ident):
        if ident and self.id == ident:
            self.control.halt(self.clock())
            self.blocked = ""

    def can_drive(self, ident):
        self._check(ident)
        return not (self.trial or self.init_failed or self.blocked or (self.robot and self.robot.locked)
                    or self.suspended.intersection(("操縦部", "前方距離計", "床面センサー", "車載カメラ"))
                    or (self.robot and self.robot.modules and self.robot.modules.pending)
                    or (self.require_video and not self.shown))

    def forbidden(self, direction, thrust):
        blocked = self.policy["block"]
        # わずかな推力差や片輪の逆転で、車体アプリの前進・後退禁止を迂回させない。
        if direction in blocked or not thrust:
            return direction in blocked
        return ("F" in blocked and max(thrust) > 0) or ("B" in blocked and min(thrust) < 0)

    def drive(self, ident, thrust, seconds=HOLD_SECONDS, *, limit=MAX_PWM_PERCENT):
        motor = thrust_direction(thrust)
        if (type(limit) is not int or not 1 <= limit <= MAX_PWM_PERCENT
                or type(seconds) not in (int, float) or not .1 <= seconds <= HOLD_SECONDS):
            raise ValueError("invalid drive request")
        if not self.can_drive(ident):
            return False
        if self.policy:
            if self.forbidden(motor, thrust):
                self.blocked = "車体アプリの停止条件"
                return False
            limit = min(limit, self.policy["pwm"])
        reason = self.control.start_motion(motor, pwm_percent=limit, seconds=seconds, thrust=thrust)
        if reason and reason != "操縦中または休止中":
            self.blocked = reason
        return reason is None

    def renew(self, ident):
        return self.can_drive(ident) and self.control.renew_motion()


async def line(reader, timeout=2):
    return decode(await asyncio.wait_for(reader.readline(), timeout))


async def receive_requests(reader, queue, session, ident, robot):
    """Stop and disconnect must not wait behind work in the isolated translator."""
    try:
        while session.id == ident:
            request = await line(reader, LEASE)
            if session.id != ident:
                return
            robot.preempt(request)
            queue.put_nowait(request)
    except (OSError, TimeoutError, ValueError, RecursionError, asyncio.QueueFull, Fault):
        pass
    finally:
        try:
            if session.id == ident:
                session.end()
        finally:
            if not queue.full():
                queue.put_nowait(None)


async def confirm_trial(session, ident, app, modules, runtime, proof, report):
    """映像を確認した接続で一度だけ確定する。操縦の許可は要求ループで行う。"""
    started = monotonic()
    try:
        if session.id != ident or not session.fresh() or app.worker.process.returncode is not None:
            return False
        await app.confirm(session, ident, release=False)
        if session.id != ident or app.trial:
            return False
        if proof:
            await modules.confirm()
            if session.id != ident or app.worker.process.returncode is not None:
                return False
            if runtime.trial:
                await asyncio.to_thread(runtime.confirm, app.sha)
                if report:
                    report("runtime confirmed")
            session.history.event("車体", "更新確定", アプリ=app.sha[:8], 制御=runtime.sha[:8],
                                  確定処理ms=round((monotonic() - started) * 1000))
        return True
    except ERRORS:
        session.history.event("車体", "更新確定失敗", level=logging.ERROR,
                              確定処理ms=round((monotonic() - started) * 1000))
        if session.id == ident:
            session.end()
        return False


def handler(session, token, report=None, open_programs=None, *, one_session=False, second=None):
    from direct_runtime import FORMAT as SYNC
    slots = asyncio.Semaphore(6)
    video = None
    control_busy = False
    warned_rejection = False
    controller = None
    allowed = [sha256(token.encode()).digest()]
    if second:
        allowed.append(bytes.fromhex(second["照合値"]))

    async def handle(reader, writer):
        nonlocal video, control_busy, warned_rejection, controller
        ident = None
        feed = app = factory = receiver = modules = face_reader = confirmation = None
        admitted = False
        try:
            if slots.locked():
                return
            await slots.acquire()
            admitted = True
            if report:
                report("TLS connected")
            peer = writer.get_extra_info("peername")[0]
            try:
                hello = await line(reader)
            except (OSError, ValueError, RuntimeError, asyncio.IncompleteReadError, RecursionError) as exc:
                if report and not session.id:
                    report("control hello timeout" if isinstance(exc, TimeoutError) else "control hello invalid")
                return
            credential = hello.get("token") if isinstance(hello, dict) else None
            identity = sha256(credential.encode()).digest() if isinstance(credential, str) else None
            if identity is None or not any(secrets.compare_digest(identity, expected) for expected in allowed):
                if not warned_rejection:
                    warned_rejection = True
                    session.history.event("車体", "認証失敗", level=logging.WARNING)
                    if report:
                        report("token rejected")
                return
            role = hello.get("role")
            primary = secrets.compare_digest(identity, allowed[0])
            runtime = session.runtime
            sync = (role == "control" and hello.get("sync") == SYNC and primary
                    and runtime is not None and open_programs is not None)
            if role == "control" and (("sync" in hello or runtime and runtime.trial) and not sync
                                      or not primary and "program" in hello):
                if report:
                    report("runtime rejected")
                writer.write(encode({"error": "sync"}))
                await asyncio.wait_for(writer.drain(), .35)
                return
            if (hello.get("protocol") != PROTOCOL or not isinstance(hello.get("version"), str)
                    or hello["version"] != VERSION and not sync):
                if report:
                    report("protocol rejected")
                writer.write(encode({"error": "protocol"}))
                await asyncio.wait_for(writer.drain(), .35)
                return
            if role == "control":
                if control_busy or session.id:
                    if report:
                        report("control busy")
                    return
                try:
                    ident = session.open(peer, preparing=True, local_time=hello.get("localTime"))
                except ValueError:
                    if report:
                        report("control busy" if getattr(session, "owner", None) else "control hello invalid")
                    return
                control_busy = True
                controller = identity
                if report:
                    report("control authenticated")
                program = hello.get("program")
                proof = store = None
                if sync:
                    if report:
                        report("runtime checking")
                    try:
                        # 認証済み PC A だけ。ドライバーの交換時は首振り・アプリ起動より前に終了する。
                        store = await asyncio.to_thread(open_programs)
                        response = await runtime.exchange(store, reader, writer, line, encode)
                        if response is None:
                            session.history.event("車体", "制御プログラム受信済み")
                            return
                        proof, program = response
                    except (*ERRORS, SyntaxError, RecursionError, KeyError, TypeError):
                        if report:
                            report("runtime rejected")
                        session.history.event("車体", "更新照合失敗", level=logging.ERROR)
                        writer.write(encode({"error": "sync"}))
                        await asyncio.wait_for(writer.drain(), .35)
                        return
                    if hello["version"] != VERSION:
                        if report:
                            report("protocol rejected")
                        writer.write(encode({"error": "protocol"}))
                        await asyncio.wait_for(writer.drain(), .35)
                        return
                if reader.at_eof() or writer.is_closing() or session.id != ident:
                    return
                # この後に一度だけ首振りし、続いてアプリ・機器を起動する。
                await session.align(report)
                if reader.at_eof() or writer.is_closing() or session.id != ident:
                    return
                welcome = {"session": ident, "protocol": PROTOCOL, "version": VERSION, "mode": session.mode}
                if session.require_video and hello.get("face") == FACE_FORMAT:
                    welcome["face"] = FACE_FORMAT
                if open_programs and report:
                    report("program loading")
                if session.mode == "drive-v4":
                    devices = await asyncio.to_thread(usb_audio_devices)
                    await report_usb_audio(session, devices)
                    if devices and session.id == ident:
                        session.audio = VehicleAudio(session, devices)
                if "face" in welcome:
                    session.faces = VideoFaces(state_board(session.clock, session.audio.devices if session.audio else (), remote=True))
                if open_programs:
                    try:
                        async with asyncio.timeout(18):
                            app = Application(store or await asyncio.to_thread(open_programs), report)
                            await app.negotiate(program, reader, writer, session, protocol=PROTOCOL, version=VERSION)
                            if proof and (app.sha != proof["app"] or app.status not in ("same", "testing")):
                                raise ValueError("requested application unavailable")
                            modules = Devices(app, session, pilot=primary and "face" in welcome)
                            await modules.start(proof["parts"] if proof else None)
                            if proof:
                                welcome["runtime"] = runtime.sha
                                if runtime.trial or modules.superseded:
                                    session.trial = True
                                    app.status = "testing"
                    except ERRORS as exc:
                        session.history.event("車体", "部品ロード失敗", level=logging.ERROR)
                        if report:
                            report("program timeout" if isinstance(exc, TimeoutError) else "program rejected")
                        writer.write(b'{"error":"program"}\n')
                        await asyncio.wait_for(writer.drain(), .35)
                        return
                    welcome.update(program=app.status, sha=app.sha)
                else:
                    factory = Worker()
                    await factory.start(factory_source())
                if reader.at_eof() or writer.is_closing() or session.id != ident:
                    return
                # 追加登録 PC は確定済みの機器を使えるが、カタログの変更権限を持たない。
                robot = session.robot = create_robot(session, ident, modules or factory, modules=modules,
                                                     allow_updates=primary)
                if factory and "マイク" in robot.devices:
                    session.audio.configure(factory.microphone_spec)
                session.ready()
                session.history.event("車体", "部品ロード完了", 通信="Wi-Fi",
                                      アプリ=app.sha[:8] if app else "標準", 制御=runtime.sha[:8] if runtime else "標準",
                                      機器=list(modules.targets) if modules else list(robot.devices))
                if app:
                    app.task = asyncio.create_task(app.monitor(session, ident))
                writer.write(encode(welcome))
                await asyncio.wait_for(writer.drain(), .35)
                displayed = False
                queue = asyncio.Queue(maxsize=16)
                receiver = asyncio.create_task(receive_requests(reader, queue, session, ident, robot))
                while session.id == ident:
                    request = await queue.get()
                    session.tick()
                    if session.id != ident:
                        return
                    result = await robot.handle(request)
                    if session.audio:
                        await session.audio.wait_stopped()
                    if modules and modules.pilot and modules.pilot.intent and result["result"] == "OK":
                        # 掲示された新規観測一件だけを処理する。外部の要求番号は再発行しない。
                        await modules.pilot.advance(request["sync"])
                        result["data"] = modules.pilot.status()
                    if session.id != ident:
                        return
                    if report and not displayed and session.shown:
                        displayed = True
                        report("frame acknowledged")
                    if (app and session.trial and session.fresh() and request.get("method") == "heartbeat"
                            and result["result"] == "OK" and app.worker.process.returncode is None):
                        if confirmation is None:
                            # 通常の保存なら最初の表示応答までに完了する。遅い SD では次の通信確認を
                            # 待たせず、試用中のまま操縦・機器更新を拒否する。期限は延長しない。
                            confirmation = asyncio.create_task(
                                confirm_trial(session, ident, app, modules, runtime, proof, report))
                            await asyncio.wait({confirmation}, timeout=TIMING["syncMs"] / 1000)
                        if session.id != ident:
                            return
                        if confirmation.done():
                            if not confirmation.result():
                                return
                            session.trial = False
                    writer.write(encode(result))
                    await asyncio.wait_for(writer.drain(), .35)
                    if robot.closed:
                        return
            elif (role == "audio" and hello.get("audio") == AUDIO_FORMAT and session.audio
                  and not session.preparing and session.id and hello.get("session") == session.id
                  and peer == session.peer and controller is not None and secrets.compare_digest(identity, controller)):
                # 音声だけが終了しても制御・映像用のセッションは続ける。
                await session.audio.serve(reader, writer)
            elif (role == "video" and not session.preparing and session.id and video != session.id
                  and session.require_video and hello.get("device") == "車載カメラ"
                  and hello.get("session") == session.id
                  and peer == session.peer and controller is not None and secrets.compare_digest(identity, controller)):
                video = feed = session.id
                session.video_attached = True
                if report:
                    report("video authenticated")
                ident_video = session.id
                faces = session.faces
                if faces and hello.get("face") != FACE_FORMAT:
                    raise ValueError("video capability mismatch")
                if faces:
                    face_reader = asyncio.create_task(faces.receive(reader, writer))
                num = 0
                sent = False
                while session.id == ident_video and not reader.at_eof() and not writer.is_closing():
                    session.changed.clear()
                    item = session.latest
                    if item and item[0] >= session.min_frame and item[0] != num and session.clock() - item[1] < FRESH:
                        async with session.video_output:
                            num, captured, jpeg = item
                            # 検出は当該 JPEG のみを使い、制御と定期確認を待たせない。古い画像の枠は流用しない。
                            meta = await faces.metadata(jpeg, captured, session.clock) if faces else b""
                            if (meta is None or session.id != ident_video or num < session.min_frame
                                    or session.clock() - captured >= FRESH or writer.is_closing()):
                                continue
                            session.sent_frame(ident_video, num, captured)
                            devices = session.robot.modules if session.robot else None
                            if devices and devices.pilot:
                                devices.pilot.remember(num, captured, meta)
                            size = len(jpeg) | (0x80000000 if meta else 0)
                            writer.write(struct.pack(">II", num, size) + meta + jpeg)
                            await asyncio.wait_for(writer.drain(), .35)
                            if report and not sent:
                                sent = True
                                report("first frame sent")
                    else:
                        try:
                            await asyncio.wait_for(session.changed.wait(), .3)
                        except TimeoutError:
                            pass
        except (OSError, TimeoutError, ValueError, RuntimeError, asyncio.IncompleteReadError, RecursionError):
            pass
        finally:
            if session.id and session.id in (ident, feed):
                session.end()
            if face_reader:
                face_reader.cancel()
                await asyncio.gather(face_reader, return_exceptions=True)
            if feed and feed == video:
                video = None
            if admitted:
                slots.release()
            writer.close()
            if ident:
                try:
                    if receiver:
                        receiver.cancel()
                        await asyncio.gather(receiver, return_exceptions=True)
                    if confirmation:
                        # 切断時は先に停止し、進行中の保存が終わるまでは別の接続に引き渡さない。
                        await asyncio.gather(confirmation, return_exceptions=True)
                    try:
                        if app:
                            await app.close()
                    finally:
                        if modules:
                            await modules.close()
                    if factory:
                        await factory.close()
                finally:
                    # 専用 SD はグループごとに一人。終了処理中の再接続は受け付けない。
                    control_busy = one_session
                    controller = None
                    if session.runtime and session.runtime.trial:
                        session.runtime.restart.set()
                    if report:
                        report("control closed")
            try:
                await asyncio.wait_for(writer.wait_closed(), .35)
            except (OSError, TimeoutError):
                # 圏外になった相手から TLS の終了応答は返らない。
                writer.transport.abort()

    return handle


async def camera(session):
    while True:
        await session.session_ready.wait()
        # 制御だけでは撮影を開始しない。映像認証より先に標準の stop を適用できる。
        if (not session.id or session.preparing or not session.require_video
                or not session.video_attached or "車載カメラ" in session.suspended):
            await asyncio.sleep(.1)
            continue
        ident, generation = session.id, session.camera_generation
        def current():
            return session.id == ident and session.camera_generation == generation and session.video_attached

        try:
            async with aclosing(camera_frames(session=session)) as source:
                while current():
                    # 表示待ちが失効しても、認識や前の書き出しが続く間は撮影しない。
                    async with session.video_output:
                        if not current():
                            break
                        _, frame = await anext(source)
                    if not current():
                        break
                    session.displayed.clear()
                    session.publish(frame)
                    # 未表示の一枚は期限で破棄。同期・停止・音声は待たせない。
                    try:
                        await asyncio.wait_for(session.displayed.wait(), FRESH)
                    except TimeoutError:
                        pass
        except (OSError, ValueError, asyncio.LimitOverrunError, asyncio.IncompleteReadError) as exc:
            if current():
                session.history.event("車載カメラ", "撮影失敗", 理由=type(exc).__name__)
                session.invalidate_frames()
        if session.camera_generation == generation:
            await asyncio.sleep(1)


def bound_address(interface):
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,15}", interface):
        raise ValueError("invalid interface")
    info = subprocess.check_output(["iw", "dev", interface, "info"], text=True, timeout=3)
    if not re.search(r"^\s*type P2P-(?:GO|client)\s*$", info, re.M):
        raise ValueError("a real Wi-Fi Direct group interface is required")
    rows = json.loads(subprocess.check_output(["ip", "-j", "-4", "addr", "show", "dev", interface],
                                               text=True, timeout=3))
    ips = [a["local"] for r in rows for a in r["addr_info"] if a["scope"] == "global"
           and IPv4Address(a["local"]).is_private and not IPv4Address(a["local"]).is_loopback]
    if len(ips) != 1:
        raise ValueError("configure exactly one private IPv4 on the Wi-Fi Direct interface")
    return ips[0]


async def watch(session):
    while True:
        if not session.session_ready.is_set():
            # 認証と初期化が終わるまで、センサーを読まず静止画を保持する。
            session.standby()
            await session.session_ready.wait()
            continue
        session.tick()
        if not session.session_ready.is_set():
            continue
        sonar = session.control.sonar
        if (session.sensors and not session.aligning and "前方距離計" not in session.suspended
                and (not sonar or sonar.angle is not None)):
            session.sensors.update()
            session.sensors.report(session.history)
        await asyncio.sleep(.02)


async def run(args, ip, tls, token, control, sensors, lcd=None, *, shared=None, shutdown=None, log=None):
    stop = shutdown or asyncio.Event()
    if shared is None:
        for sig in (signal.SIGINT, signal.SIGTERM):
            asyncio.get_running_loop().add_signal_handler(sig, stop.set)
        if args.one_session and args.drive:
            control.history = History(WIFI_EVENTS)
    session = shared or Session(control, require_video=not args.no_camera, lcd=lcd, sensors=sensors)
    # 初回の Windows 登録では一度切れてから再参加する。制御認証がない
    # グループだけに期限を設け、接続中のチャンネルとセッションは維持する。
    def expire():
        session.history.event("車体", "制御接続待ち期限切れ", level=logging.WARNING)
        report("waiting for control expired")
        stop.set()

    expiry = None

    # The supervisor writes only these stage names to the SD, outside the motor watchdog loop.
    def report(stage):
        if args.one_session:
            if stage == "control authenticated" and expiry:
                expiry.cancel()
            elif stage == "control closed":
                stop.set()
        if log:
            log(stage)
        else:
            print("[Direct]", stage, flush=True)

    def open_programs():
        return session.runtime.programs() if session.runtime else Programs(args.cert)

    load = open_programs if args.cert.with_name("update.pub").is_file() else None
    from direct_radio import second_controller
    second = second_controller(args.cert) if args.one_session else None
    serve = handler(session, token, report, load, one_session=args.one_session, second=second)
    clients = set()

    async def accept(reader, writer):
        if stop.is_set():
            writer.close()
            return
        task = asyncio.current_task()
        clients.add(task)
        try:
            await serve(reader, writer)
        finally:
            clients.discard(task)

    srv = await asyncio.start_server(accept, ip, args.port, ssl=tls,
                                     ssl_handshake_timeout=2, ssl_shutdown_timeout=.5,
                                     limit=MAX_LINE, backlog=8, start_serving=False)
    tasks = [asyncio.create_task(stop.wait())]
    if shared is None:
        tasks.append(asyncio.create_task(watch(session)))
    if not args.no_camera:
        tasks.append(asyncio.create_task(camera(session)))
    try:
        if args.one_session:
            expiry = asyncio.get_running_loop().call_later(WAIT_CONTROL, expire)
        await srv.start_serving()
        report("server ready")
        print(f"PieCar Wi-Fi Direct: {ip}:{args.port} / {'実機' if args.drive else '模擬'}", flush=True)
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for t in done:
            t.result()
    finally:
        # Server の終了待ちは既存の接続がすべて閉じるまで返らない場合がある。
        # 新規受付を閉じ、車体と各クライアントを停止してから待つ。
        srv.close()
        if expiry:
            expiry.cancel()
        stop.set()
        if not shared or shared.owner == "Wi-Fi":
            session.end()
        # グループ消滅時、未認証の接続や画像処理を次の利用者に持ち越さない。
        tasks.extend(clients)
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        try:
            await asyncio.wait_for(srv.wait_closed(), 1)
        except TimeoutError:
            # 途中で切れたハンドシェイクや送信待ちで BT と次のグループを占有しない。
            if hasattr(srv, "abort_clients"):
                srv.abort_clients()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interface", required=True)
    parser.add_argument("--port", type=int, default=18473)
    parser.add_argument("--cert", type=Path, required=True)
    parser.add_argument("--key", type=Path, required=True)
    parser.add_argument("--token-file", type=Path, required=True)
    parser.add_argument("--drive", action="store_true", help="V4 Model X + HAT V1.0 専用。既定は模擬")
    parser.add_argument("--no-camera", action="store_true", help="模擬でのみ許可")
    parser.add_argument("--one-session", action="store_true", help="制御切断後は親に戻り、接続待機をやり直す")
    args = parser.parse_args()
    try:
        if (args.no_camera and args.drive) or not 1024 <= args.port <= 65535:
            raise ValueError("physical movement requires camera mode and a valid unprivileged port")
        ip = bound_address(args.interface)
        token = args.token_file.read_text(encoding="utf-8").strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", token):
            raise ValueError("invalid token; use a random 32-byte secret")
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.minimum_version = ssl.TLSVersion.TLSv1_2
        tls.load_cert_chain(args.cert, args.key)
        with ExitStack() as cleanup:
            sensors, motor = None, MockMotor()
            if args.drive:
                from piecar_motor import OsoyooV4
                from piecar_sensors import OsoyooSensors
                component = "sensor"
                try:
                    sensors = OsoyooSensors()
                    cleanup.callback(sensors.close)
                    component = "motor"
                    motor = OsoyooV4()
                except Exception:
                    if args.one_session:
                        History(WIFI_EVENTS).event("操縦部" if component == "motor" else "車体",
                                                   "機器初期化失敗", level=logging.ERROR, 対象=component)
                    print(f"[Direct] {component} initialization failed", flush=True)
                    print("[Direct] hardware initialization failed", flush=True)
                    raise
                print("[Direct] hardware ready", flush=True)
            cleanup.callback(motor.close)
            lcd = None
            if Path("/dev/spidev0.0").exists() and args.cert.with_name("update.pub").is_file():
                try:
                    lcd = Display()
                except RuntimeError:
                    print("[LCD] 表示を開始できませんでした", flush=True)
            try:
                asyncio.run(run(args, ip, tls, token, Control(motor, sensors.read if sensors else Reading), sensors, lcd))
            finally:
                if lcd:
                    lcd.close()
    except (ValueError, OSError, subprocess.SubprocessError, ImportError, RuntimeError) as exc:
        parser.exit(1, f"[NG] {exc}\n")


if __name__ == "__main__":
    main()
