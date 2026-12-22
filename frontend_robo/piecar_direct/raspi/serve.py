"""PieCar Wi-Fi Direct application transport; the radio group is configured separately."""
import argparse
import asyncio
from collections import deque
from contextlib import ExitStack
from ipaddress import IPv4Address
import json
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
if _here.parent.name == "piecar_direct" and _here.name == "raspi":
    sys.path.insert(0, str(_here.parents[1] / "piecar" / "raspi"))
from piecar_control import Control, MAX_PWM_PERCENT, MockMotor, Reading, pwm_request

MAX_FRAME = 262144
LEASE = 0.75
FRESH = 1.0


class Session:
    def __init__(self, control, require_video=True, clock=monotonic):
        self.control, self.require_video, self.clock = control, require_video, clock
        self.latest = None
        self.serial = 0
        self.changed = asyncio.Event()
        self.sent = deque(maxlen=32)
        self.end()

    def end(self):
        self.id = self.peer = None
        self.received = 0.0
        self.shown = 0
        self.shown_at = 0.0
        self.sent.clear()
        self.blocked = False
        self.control.reset()

    def open(self, peer):
        self.tick()
        if self.id:
            raise ValueError("controller already connected")
        self.control.receive(b"?#")
        self.control.receive(b"V3#")
        self.received = self.clock()
        self.id, self.peer = secrets.token_urlsafe(24), peer
        self.min_frame = self.serial + 1
        return self.id

    def publish(self, jpeg):
        if 4 <= len(jpeg) <= MAX_FRAME and jpeg.startswith(b"\xff\xd8") and jpeg.endswith(b"\xff\xd9"):
            self.serial = self.serial % 0xFFFFFFFF + 1
            self.latest = self.serial, self.clock(), jpeg
            self.changed.set()

    def sent_frame(self, ident, number, captured):
        if self.id == ident and number >= self.min_frame:
            self.sent.append((number, captured))

    def fresh(self):
        now = self.clock()
        return bool(self.shown and now - self.shown_at < FRESH
                    and self.latest and now - self.latest[1] < FRESH)

    def tick(self):
        if self.id and self.clock() - self.received >= LEASE:
            self.end()
        if self.require_video and not self.fresh() and self.control.direction is not None:
            self.blocked = True
            self.control.halt(self.clock())
        was_holding = self.control.holding
        report = self.control.tick()
        if report in (b"XO#", b"XL#") or (was_holding and report is not None):
            self.blocked = True

    def dispatch(self, ident, command):
        self.tick()
        if self.id != ident or not ident:
            raise ValueError("controller session expired")
        if command == "stop":
            self.blocked = False
            self.control.receive(b"0#")
            return "OK#"
        if type(command) is int:
            # Only a newer, recent frame sent in this session may renew the video indication.
            timestamp = next((at for num, at in self.sent if num == command), None)
            if command > self.shown and timestamp is not None and self.clock() - timestamp < FRESH:
                self.shown, self.shown_at = command, timestamp
            self.received = self.clock()
            return self.control.receive(b"H#").decode()
        if isinstance(command, str) and (command == "R#" or re.fullmatch(r"[PG][A-F][1-3]#", command)
                                         or (command.isascii() and pwm_request(command.encode("ascii")))):
            if self.blocked or (self.require_video and not self.fresh()):
                return "XB#"
            reply = self.control.receive(command.encode("ascii")).decode()
            if reply in ("XO#", "XL#"):
                self.blocked = True
            return reply
        raise ValueError("unknown command")


async def line(reader, timeout=2):
    raw = await asyncio.wait_for(reader.readline(), timeout)
    if not raw or len(raw) > 512:
        raise ValueError("invalid request")
    return json.loads(raw)


def handler(session, token, report=None):
    slots = asyncio.Semaphore(6)
    video = False
    warned_rejection = False

    async def handle(reader, writer):
        nonlocal video, warned_rejection
        ident = None
        feed = False
        admitted = False
        try:
            if slots.locked():
                return
            await slots.acquire()
            admitted = True
            if report:
                report("TLS connected")
            peer = writer.get_extra_info("peername")[0]
            hello = await line(reader)
            if not isinstance(hello, dict) or not isinstance(hello.get("token"), str) or not secrets.compare_digest(
                    hello["token"].encode(), token.encode()):
                if report and not warned_rejection:
                    warned_rejection = True
                    report("token rejected")
                return
            role = hello.get("role")
            if role == "control":
                ident = session.open(peer)
                if report:
                    report("control authenticated")
                writer.write((json.dumps({"session": ident, "hold": True, "pwmMax": MAX_PWM_PERCENT,
                                          "mode": "mock" if isinstance(session.control.motor, MockMotor) else "drive-v4"}) + "\n").encode())
                await asyncio.wait_for(writer.drain(), .35)
                displayed = False
                while True:
                    reply = session.dispatch(ident, await line(reader, LEASE))
                    if report and not displayed and session.shown:
                        displayed = True
                        report("frame acknowledged")
                    writer.write((json.dumps({"reply": reply, "motion": session.control.direction or "stop"}) + "\n").encode())
                    await asyncio.wait_for(writer.drain(), .35)
            elif (role == "video" and not video and session.id and hello.get("session") == session.id
                  and peer == session.peer):
                video = feed = True
                if report:
                    report("video authenticated")
                ident_video = session.id
                num = 0
                sent = False
                while session.id == ident_video:
                    session.changed.clear()
                    item = session.latest
                    if item and item[0] >= session.min_frame and item[0] != num and session.clock() - item[1] < FRESH:
                        num, captured, jpeg = item
                        # Record before the first await: a fast client can consume buffered bytes immediately.
                        session.sent_frame(ident_video, num, captured)
                        writer.write(struct.pack(">II", num, len(jpeg)) + jpeg)
                        await asyncio.wait_for(writer.drain(), .35)
                        if report and not sent:
                            sent = True
                            report("first frame sent")
                    else:
                        try:
                            await asyncio.wait_for(session.changed.wait(), .3)
                        except TimeoutError:
                            pass
        except (OSError, TimeoutError, ValueError, RuntimeError):
            pass
        finally:
            if ident and session.id == ident:
                session.end()
            if ident and report:
                report("control closed")
            if feed:
                video = False
            if admitted:
                slots.release()
            writer.close()
            try:
                await asyncio.wait_for(writer.wait_closed(), .35)
            except (OSError, TimeoutError):
                pass

    return handle


async def camera(session):
    while True:
        if not session.id:
            await asyncio.sleep(.1)
            continue
        ident = session.id
        process = await asyncio.create_subprocess_exec(
            "rpicam-vid", "-n", "-t", "0", "--codec", "mjpeg", "--width", "640", "--height", "400",
            "--framerate", "15", "--quality", "70", "--flush", "-o", "-", stdout=asyncio.subprocess.PIPE,
            limit=MAX_FRAME, stderr=asyncio.subprocess.DEVNULL,
        )
        try:
            while session.id == ident:
                frame = await asyncio.wait_for(process.stdout.readuntil(b"\xff\xd9"), 2)
                if session.id == ident:
                    session.publish(frame)
        except (asyncio.IncompleteReadError, asyncio.LimitOverrunError, TimeoutError):
            session.latest = None
        finally:
            if process.returncode is None:
                try:
                    process.kill()
                except ProcessLookupError:
                    pass
            await process.communicate()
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


async def run(args, ip, tls, token, control, sensors):
    stop = asyncio.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        asyncio.get_running_loop().add_signal_handler(sig, stop.set)
    session = Session(control, require_video=not args.no_camera)
    # The supervisor writes only these stage names to the SD, outside the motor watchdog loop.
    def report(stage):
        print("[Direct]", stage, flush=True)

    srv = await asyncio.start_server(handler(session, token, report), ip, args.port, ssl=tls,
                                     ssl_handshake_timeout=2, limit=512, backlog=8)

    async def watch():
        while True:
            if sensors:
                sensors.update()
            session.tick()
            await asyncio.sleep(.02)

    tasks = [asyncio.create_task(watch()), asyncio.create_task(stop.wait())]
    if not args.no_camera:
        tasks.append(asyncio.create_task(camera(session)))
    try:
        async with srv:
            report("server ready")
            print(f"PieCar Wi-Fi Direct: {ip}:{args.port} / {'実機' if args.drive else '模擬'}", flush=True)
            done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for t in done:
                t.result()
    finally:
        session.end()
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interface", required=True)
    parser.add_argument("--port", type=int, default=18473)
    parser.add_argument("--cert", type=Path, required=True)
    parser.add_argument("--key", type=Path, required=True)
    parser.add_argument("--token-file", type=Path, required=True)
    parser.add_argument("--drive", action="store_true", help="V4 Model X + HAT V1.0 専用。既定は模擬")
    parser.add_argument("--no-camera", action="store_true", help="模擬でのみ許可")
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
                sensors = OsoyooSensors()
                cleanup.callback(sensors.close)
                motor = OsoyooV4()
            cleanup.callback(motor.close)
            asyncio.run(run(args, ip, tls, token, Control(motor, sensors.read if sensors else Reading), sensors))
    except (ValueError, OSError, subprocess.SubprocessError, ImportError, RuntimeError) as exc:
        parser.exit(1, f"[NG] {exc}\n")


if __name__ == "__main__":
    main()
