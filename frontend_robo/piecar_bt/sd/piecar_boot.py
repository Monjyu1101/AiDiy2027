"""画面のないPi用。起動後最初にBLE接続が成立した1台だけに操作を許可する。"""
import asyncio
from contextlib import ExitStack
import os
from pathlib import Path
import re
import signal
import socket
import time
import tomllib
from types import SimpleNamespace

from piecar_log import Diagnostics

trace = Diagnostics() if __name__ == "__main__" else Diagnostics(None)
trace("service", "loading")

from dbus_next import BusType, Message, MessageType, Variant
from dbus_next.aio import MessageBus
from dbus_next.errors import DBusError
from dbus_next.service import ServiceInterface, method

from piecar_ble import BLUEZ, DEVICE_NAME, run
from piecar_control import Control, MockMotor, MOTION, Reading

ADAPTER = "/org/bluez/hci0"
AGENT = "/org/aidiy/piecar_agent"
MANAGER = "org.bluez.AgentManager1"
DEVICE = "org.bluez.Device1"
CONFIG = Path("/boot/firmware/piecar.toml")
PEER = Path("/run/aidiy-piecar/peer")  # OS再起動で消え、サービス再起動では残る。
STARTUP = PEER.with_name("startup-done")
POWEROFF = 42  # 専用の systemd ユニットだけが終了コードを解釈する。
ADDRESS = re.compile(r"(?:[0-9A-F]{2}:){5}[0-9A-F]{2}")


class SdControl(Control):
    """登録済みPCからの明示的な終了要求。駆動停止と後片付けを先に完了させる。"""

    def __init__(self, motor, read=Reading, mode="mock"):
        self.poweroff = asyncio.Event()
        self.mode = mode
        super().__init__(motor, read)

    def receive(self, data, notify=None):
        if self.poweroff.is_set():
            return b"OFF#"
        if data == b"OFF#":
            self.tick()
            if not self.standard or self.session is None:
                return b"XC#"
            if self.direction is not None:
                self.reset()
                return b"XB#"
            self.reset()
            self.poweroff.set()
            return b"OFF#"
        reply = super().receive(data, notify)
        if reply == b"PC1#" and notify:
            trace("protocol", "hello")
            notify({"mock": b"CSD#", "sensors-v4": b"CSDS#", "drive-v4": b"CSD4#",
                    "unavailable": b"CSDE#"}[self.mode])
        elif reply == b"V3#":
            trace("protocol", "V3")
        return reply


def settings(config=CONFIG, state=PEER):
    data = tomllib.loads(config.read_text(encoding="utf-8-sig"))
    data.setdefault("startup_sonar", False)
    if (set(data) != {"mode", "camera", "startup_motion", "startup_sonar"}
            or type(data["startup_sonar"]) is not bool
            or data["mode"] not in ("mock", "sensors-v4", "drive-v4")
            or type(data["camera"]) is not bool or type(data["startup_motion"]) is not bool):
        raise ValueError("piecar.toml の設定を確認してください。")
    peer = state.read_text(encoding="ascii").strip() if state.exists() else None
    if peer is not None and not ADDRESS.fullmatch(peer):
        raise ValueError("今回の操作PCの情報が不正です。Piを再起動してください。")
    return SimpleNamespace(adapter="hci0", peer=peer, pairing=peer is None, camera=data["camera"],
                           lcd=Path("/dev/spidev0.0").exists(),
                           mode=data["mode"], startup=data["mode"] == "drive-v4" and data["startup_motion"],
                           sonar=data["mode"] == "drive-v4" and data["startup_motion"] and data["startup_sonar"],
                           sensors=data["mode"] != "mock", drive=data["mode"] == "drive-v4")


def first_start(args, marker=STARTUP):
    # 停止・例外・サービス再起動で、起動動作を途中から再開したり繰り返したりしない。
    try:
        marker.touch(mode=0o600, exist_ok=False)
    except FileExistsError:
        return False
    return args.startup and args.peer is None


async def startup_sonar(motor, sleep):
    """Lesson 3 の超音波用 SG90。走行用 PWM 0/1 と同じ 50 Hz の 15 番。"""
    motor.stop()
    channel = motor.pwm.channels[15]
    def pulse(us):
        channel.duty_cycle = round(us * 65535 / 20000)

    trace("sonar", "centering")
    try:
        for us in (1500, 1650, 1350):
            pulse(us)
            await sleep(0.35)
    finally:
        try:
            pulse(1500)
            await sleep(0.45)
        finally:
            channel.duty_cycle = 0
    trace("sonar", "center_command_complete")


async def startup_motion(motor, sample, clock=time.monotonic, sleep=asyncio.sleep, *, sonar=False):
    """起動時の定位置回転だけはセンサー判定を行わず、停止後に診断値を記録する。"""
    reason = "interrupted"

    async def wait(seconds):
        nonlocal reason
        end = clock() + seconds
        while True:
            remaining = end - clock()
            if remaining < -0.05:
                reason = "timing"
                return False
            if remaining <= 0:
                return True
            await sleep(min(remaining, 0.01))

    trace("startup", "rotation_sonar" if sonar else "rotation_only")
    motor.stop()
    phase = "before"
    try:
        if not await wait(1.0):
            return False
        for direction in ("L", "R"):
            if direction == "R" and not await wait(0.40):
                return False
            phase = "left" if direction == "L" else "right"
            motor.drive(*MOTION[direction], speed=1)
            if not await wait(0.12):
                return False
            motor.stop()
            phase = "pause"
        if sonar:
            phase = "sonar"
            await startup_sonar(motor, sleep)
        phase = "complete"
    finally:
        motor.stop()
        trace("startup", "complete" if phase == "complete" else f"{phase} {reason}")

    # 超音波の応答待ちや読み取りエラーで駆動時間を延ばさない。
    if sample is not None:
        try:
            sample.update()
            await sleep(0.05)
            reading = sample.read()
            distance = f"{reading.distance:.2f}" if reading.valid_distance else "--"
            trace("sensors", f"cm={distance} lines={reading.lines}")
        except Exception as exc:
            trace.error("startup_sample", exc)
    return True


def hardware(args, scope):
    if args.sensors:
        stage = "sensor_init"
        try:
            from piecar_sensors import OsoyooSensors
            from piecar_motor import OsoyooV4
            sample = OsoyooSensors()
            scope.callback(sample.close)
            trace("hardware", "sensors_ready")
            stage = "motor_init"
            motor = OsoyooV4() if args.drive else MockMotor()
            trace("hardware", "motor_ready" if args.drive else "sensors_only")
            return motor, sample
        except Exception as exc:
            # 基板なしでPi単体を起動しても、PCから接続して終了できるようにする。
            scope.close()
            trace.error(stage, exc)
            trace("hardware", "unavailable")
            print(f"[NG] 車体初期化失敗。模擬に切り替えます ({type(exc).__name__})", flush=True)
            args.mode, args.drive, args.sensors = "unavailable", False, False
    return MockMotor(), None


def bonds(objects):
    result = {}
    for path, interfaces in objects.items():
        if not path.startswith(ADAPTER + "/dev_") or DEVICE not in interfaces:
            continue
        props = {key: val.value for key, val in interfaces[DEVICE].items()}
        address = props.get("Address", "").upper()
        if (ADDRESS.fullmatch(address) and props.get("Paired") and props.get("Bonded")
                and not props.get("Blocked")):
            result[address] = (path, props.get("Trusted", False))
    return result


async def call(bus, path, interface, member, signature, body):
    msg = Message(destination=BLUEZ, path=path, interface=interface, member=member,
                  signature=signature, body=body)
    reply = await asyncio.wait_for(bus.call(msg), 5)
    if reply.message_type != MessageType.METHOD_RETURN:
        raise RuntimeError(f"{member}: {reply.error_name}")
    return reply.body


async def set_property(bus, name, kind, value, path=ADAPTER):
    interface = "org.bluez.Adapter1" if path == ADAPTER else DEVICE
    await call(bus, path, "org.freedesktop.DBus.Properties", "Set", "ssv",
               [interface, name, Variant(kind, value)])


async def prepare(args):
    bus = await asyncio.wait_for(MessageBus(bus_type=BusType.SYSTEM).connect(), 5)
    try:
        await set_property(bus, "Powered", "b", True)
        await set_property(bus, "Pairable", "b", False)
        await set_property(bus, "Alias", "s", DEVICE_NAME)
        if args.peer:
            objects, = await call(bus, "/", "org.freedesktop.DBus.ObjectManager", "GetManagedObjects", "", [])
            saved = bonds(objects).get(args.peer)
            if not saved or not saved[1]:
                raise RuntimeError("今回の操作PCのペアリング・信頼情報を確認できません。")
    finally:
        bus.disconnect()


class Agent(ServiceInterface):
    """最初の1台が決まるまでの LE Just Works だけを受け付ける。"""

    def __init__(self):
        super().__init__("org.bluez.Agent1")
        self.closed = False
        self.pending = None

    @method()
    def RequestAuthorization(self, device: "o"):
        if (self.closed or not device.startswith(ADAPTER + "/dev_")
                or self.pending not in (None, device)):
            raise DBusError("org.bluez.Error.Rejected", "Pairing closed")
        self.pending = device
        trace("pairing", "authorization")

    @method()
    def Cancel(self):
        self.pending = None
        trace("pairing", "cancelled")

    @method()
    def Release(self):
        self.closed = True


def notify_ready():
    address = os.environ.get("NOTIFY_SOCKET")
    if address:
        if address.startswith("@"):
            address = "\0" + address[1:]
        with socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM) as sock:
            sock.sendto(b"READY=1", address)


def first_connected(objects, order):
    # 保存済みのペアリングだけでは選ばない。D-Busが通知した接続順を優先する。
    candidates = {path: address for address, (path, _) in bonds(objects).items()
                  if objects[path][DEVICE].get("Connected", Variant("b", False)).value}
    for path in order:
        if path in candidates:
            return path, candidates[path]
    # 監視開始時点で複数台なら、列挙順で操作権を割り当てない。
    if len(candidates) == 1:
        return next(iter(candidates.items()))
    return None


async def enroll(bus, objects, owner, args, state=PEER):
    agent = Agent()
    order = {}

    def connected(path, props):
        if not path.startswith(ADAPTER + "/dev_") or "Connected" not in props:
            return
        if props["Connected"].value:
            order.setdefault(path, None)
            trace("link", "connected")
        else:
            order.pop(path, None)
            trace("link", "disconnected")

    def added(path, interfaces):
        connected(path, interfaces.get(DEVICE, {}))

    def only_bluez(msg):
        if msg.message_type == MessageType.METHOD_CALL and msg.path == AGENT and msg.sender != owner:
            return Message.new_error(msg, "org.bluez.Error.NotAuthorized", "BlueZ only")
        if (msg.message_type == MessageType.SIGNAL and msg.sender == owner
                and msg.interface == "org.freedesktop.DBus.Properties" and msg.member == "PropertiesChanged"
                and len(msg.body) == 3 and msg.body[0] == DEVICE):
            connected(msg.path, msg.body[1])

    bus.add_message_handler(only_bluez)
    objects.on_interfaces_added(added)
    bus.export(AGENT, agent)
    await call(bus, "/org/bluez", MANAGER, "RegisterAgent", "os", [AGENT, "NoInputNoOutput"])
    try:
        await call(bus, "/org/bluez", MANAGER, "RequestDefaultAgent", "o", [AGENT])
        await set_property(bus, "PairableTimeout", "u", 0)
        await set_property(bus, "Pairable", "b", True)
        trace("pairing", "waiting")
        notify_ready()
        while not agent.closed:
            devices = await asyncio.wait_for(objects.call_get_managed_objects(), 5)
            for path, interfaces in devices.items():
                props = interfaces.get(DEVICE, {})
                if path.startswith(ADAPTER + "/dev_") and props.get("Connected") and props["Connected"].value:
                    paired = bool(props.get("Paired") and props["Paired"].value)
                    bonded = bool(props.get("Bonded") and props["Bonded"].value)
                    trace("pairing", f"paired={int(paired)} bonded={int(bonded)}")
            selected = first_connected(devices, order)
            if selected:
                path, address = selected
                agent.closed = True
                await set_property(bus, "Pairable", "b", False)
                with state.open("x", encoding="ascii") as stream:
                    stream.write(address + "\n")
                await set_property(bus, "Trusted", "b", True, path)
                args.peer = address
                args.pairing = False
                trace("pairing", "first_pc_trusted")
                print("[OK] 最初に接続したPCを、Piの次の起動まで操作PCにしました。", flush=True)
                return
            await asyncio.sleep(0.1)
        raise RuntimeError("Bluetoothの接続受付が終了しました。")
    finally:
        agent.closed = True
        if bus.connected:
            await call(bus, "/org/bluez", MANAGER, "UnregisterAgent", "o", [AGENT])
            await set_property(bus, "Pairable", "b", False)
        bus.unexport(AGENT)
        objects.off_interfaces_added(added)
        bus.remove_message_handler(only_bluez)


async def main():
    try:
        args = settings()
    except (ValueError, FileNotFoundError) as error:
        trace.error("config", error)
        print(f"[NG] {error}", flush=True)
        return 78
    animate = first_start(args)
    trace("mode", args.mode)
    if not animate:
        trace("startup", "already_checked" if args.startup else "disabled")

    async def ready(bus, objects, owner):
        if args.peer:
            trace("pairing", "restored_after_service_restart")
            notify_ready()
        else:
            await enroll(bus, objects, owner, args)
        await control.poweroff.wait()
        trace("service", "shutdown_requested")
        await asyncio.sleep(0.6)  # 終了受付の通知をPCへ返してから切断する。

    with ExitStack() as scope:
        motor, sample = hardware(args, scope)
        scope.callback(motor.close)
        control = SdControl(motor, sample.read if sample else Reading, args.mode)
        if animate and not args.drive:
            trace("startup", "hardware_unavailable")
        if animate and args.drive:
            loop = asyncio.get_running_loop()
            loop.add_signal_handler(signal.SIGTERM, asyncio.current_task().cancel)
            try:
                if not await startup_motion(motor, sample, sonar=args.sonar):
                    print("[INFO] 処理の遅れにより起動動作を中止しました。", flush=True)
            finally:
                loop.remove_signal_handler(signal.SIGTERM)
        trace("bluetooth", "preparing")
        await prepare(args)
        trace("bluetooth", "adapter_ready")
        await run(args, control, sample, on_ready=ready, diagnostics=trace)
    trace("service", "stopped")
    if control.poweroff.is_set():
        return POWEROFF
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(asyncio.run(main()))
    except Exception as exc:
        trace.error("service", exc)
        raise
