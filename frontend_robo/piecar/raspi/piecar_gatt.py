"""Pi用：BlueZ に PieCar 専用の BLE リモコンを登録する。既定はモーター模擬。"""
import argparse
import asyncio
import logging
from contextlib import ExitStack
from pathlib import Path
import re
import signal
import sys
from struct import unpack

from dbus_next import BusType, Message, MessageType
from dbus_next.aio import MessageBus
from dbus_next.errors import DBusError
from dbus_next.service import ServiceInterface, dbus_property, method
from dbus_next.constants import PropertyAccess

from piecar_control import BT_KEEP, Control, MockMotor, Reading, motion_request
from piecar_camera import Snapshot, capture_jpeg
from piecar_stream import LiveStream, camera_frames
from piecar_motor import CameraPan, SonarPan, camera_pan, connect_sonar
from piecar_lcd import Display
from piecar_monitor import STANDBY, monitor

APP = "/org/aidiy/piecar"
SERVICE = APP + "/service0"
LOG_CHAR = SERVICE + "/diagnostics"
ADV = "/org/aidiy/piecar_advertisement"
IMAGE_SERVICE = APP + "/image0"
IMAGE_CHAR = IMAGE_SERVICE + "/jpeg"
IMAGE_CTRL = IMAGE_SERVICE + "/control"
IMAGE_META = IMAGE_SERVICE + "/metadata"
IMAGE_PAN = IMAGE_SERVICE + "/pan"
IMAGE_SERVICE_UUID = "d8591001-ec99-40ec-bd32-6940b3d6dbb6"
IMAGE_CHAR_UUID = "d8591002-ec99-40ec-bd32-6940b3d6dbb6"
IMAGE_CTRL_UUID = "d8591003-ec99-40ec-bd32-6940b3d6dbb6"
IMAGE_PAN_UUID = "d8591005-ec99-40ec-bd32-6940b3d6dbb6"
IMAGE_META_UUID = "d8591004-ec99-40ec-bd32-6940b3d6dbb6"
NUS = "6e40000{}-b5a3-f393-e0a9-e50e24dcca9e"
BLUEZ = "org.bluez"
DEVICE_NAME = "AiDiy PieCar BT"
CAR_APPEARANCE = 0x08C1  # Bluetooth SIG, Motorized Vehicle / Car


def authorized_path(objects, adapter, peer):
    if peer is None:
        return None
    for path, interfaces in objects.items():
        if not path.startswith(adapter + "/"):
            continue
        values = {k: v.value for k, v in interfaces.get("org.bluez.Device1", {}).items()}
        if (values.get("Address", "").upper() == peer
                and all(values.get(k, False) for k in ("Trusted", "Paired", "Connected"))
                and not values.get("Blocked", False)):
            return path
    return None


async def refresh_peer(objects, adapter, peer, rx):
    # 初回登録中は登録処理だけが BlueZ を照会する。許可が確認できなければ停止する。
    path = None
    if peer is not None:
        try:
            devices = await asyncio.wait_for(objects.call_get_managed_objects(), 0.30)
        except asyncio.TimeoutError:
            pass
        else:
            path = authorized_path(devices, adapter, peer)
    rx.update_peer(path)


class GattService(ServiceInterface):
    def __init__(self, uuid=NUS.format(1)):
        super().__init__("org.bluez.GattService1")
        self.uuid = uuid

    @dbus_property(access=PropertyAccess.READ)
    def UUID(self) -> "s":
        return self.uuid

    @dbus_property(access=PropertyAccess.READ)
    def Primary(self) -> "b":
        return True


class Characteristic(ServiceInterface):
    def __init__(self, index, flags, service=SERVICE, uuid=None):
        super().__init__("org.bluez.GattCharacteristic1")
        self.uuid, self.service, self.flags = uuid or NUS.format(index), service, flags

    @dbus_property(access=PropertyAccess.READ)
    def UUID(self) -> "s":
        return self.uuid

    @dbus_property(access=PropertyAccess.READ)
    def Service(self) -> "o":
        return self.service

    @dbus_property(access=PropertyAccess.READ)
    def Flags(self) -> "as":
        return self.flags


class Tx(Characteristic):
    def __init__(self, on_stop, diagnostics=None):
        super().__init__(3, ["notify"])
        self.log = diagnostics or (lambda *_: None)
        self.active, self.value, self.on_stop = False, b"", on_stop

    @dbus_property(access=PropertyAccess.READ)
    def Value(self) -> "ay":
        return self.value

    @dbus_property(access=PropertyAccess.READ)
    def Notifying(self) -> "b":
        return self.active

    @method()
    def StartNotify(self):
        self.active = True
        self.log("notify", "enabled")
        self.emit_properties_changed({"Notifying": True})

    @method()
    def StopNotify(self):
        self.active = False
        self.on_stop()
        self.log("notify", "disabled")
        self.emit_properties_changed({"Notifying": False})

    def send(self, value):
        if value is not None and self.active:
            self.value = value
            self.emit_properties_changed({"Value": value})


class Rx(Characteristic):
    fixed = True

    @property
    def camera(self):
        return self.control.devices.camera

    def receive(self, value):
        return self.control.receive(value, self.tx.send)

    def __init__(self, control, tx, snapshot=None, pan=None, live=None, *, sonar=None):
        super().__init__(2, ["write", "encrypt-write"])
        self.control, self.tx, self.peer_path = control, tx, None
        self.snapshot, self.pan = snapshot, pan
        self.live = live
        self.sonar = sonar
        self.sweep = None
        self.session_started = False
        self.prepared = sonar is None
        self.failed = False

    @property
    def aligning(self):
        return self.sweep is not None and not self.sweep.done()

    def disconnect(self):
        self.control.reset()
        if self.control.devices:
            self.control.devices.board.clear()
            self.control.devices = None
        if self.session_started:
            self.session_started = False
            self.control.history.event("車体", "切断")
            self.tx.log("session", "closed")
        self.prepared = self.sonar is None
        self.failed = False
        if self.aligning and not self.sweep.cancelling():
            self.sweep.cancel()
        if self.live:
            self.live.stop()

    async def prepare(self):
        self.tx.log("sonar", "sweep")
        try:
            await connect_sonar(self.control.motor, self.sonar)
            motor = None if isinstance(self.control.motor, MockMotor) else self.control.motor
            self.control.sonar = SonarPan(motor, self.sonar, self.control.clock)
        except Exception:
            self.failed = True
            self.tx.log("sonar", "failed")
            self.control.history.event("前方距離計", "初期化失敗", level=logging.ERROR)
            return
        self.tx.log("sonar", "center_command_complete")
        self.control.history.event("前方距離計", "中央指令完了")
        self.reply(b"?#")

    def update_peer(self, path):
        if self.peer_path != path:
            self.disconnect()
            if self.snapshot:
                self.snapshot.clear()
            self.peer_path = path
            self.tx.log("peer", "authorized" if path else "released")

    def rejection(self, options):
        peer = options["device"].value if "device" in options else None
        if not self.peer_path or peer != self.peer_path or not self.tx.active:
            self.tx.log("rx", "not_authorized" if not self.peer_path or peer != self.peer_path else "notify_required")
            return "org.bluez.Error.NotAuthorized", "Paired and trusted peer with notifications required"
        if (("offset" in options and options["offset"].value)
                or ("prepare-authorize" in options and options["prepare-authorize"].value)
                or ("type" in options and options["type"].value != "request")):
            self.tx.log("rx", "unsupported_write")
            return "org.bluez.Error.NotSupported", "Use a single ATT write request"
        return None

    @method()
    def WriteValue(self, value: "ay", options: "a{sv}"):
        rejection = self.rejection(options)
        if rejection:
            raise DBusError(*rejection)
        self.input(bytes(value), options)

    def input(self, value, options):
        # アドレスと暗号化済み書込みの確認後だけ。再送で時計や準備をリセットしない。
        timed = re.fullmatch(rb"\?(\d{13})([+-]\d{3})#", value)
        if timed or value == b"?#":
            if self.control.devices is None and not self.aligning and not self.failed:
                stamp = dict(unixMs=int(timed[1]), offsetMinutes=int(timed[2])) if timed else None
                try:
                    self.control.history.begin("BT", stamp)
                    self.session_started = True
                except ValueError:
                    self.tx.send(b"XE#")
                    return
            value = b"?#"
        # 初回の正規の接続要求だけで開始。再送と操縦要求は保留・再生しない。
        if not self.prepared:
            if value == b"?#" and not self.aligning and not self.failed:
                self.sweep = asyncio.create_task(self.prepare())
            return
        self.reply(value, options)

    def reply(self, value, options=None):
        if value == b"?#" and self.fixed and self.control.devices is None:
            # 認証済みの制御接続だけ。再送や画像の購読ではロードし直さない。
            from piecar_devices import FixedDevices
            mode = getattr(self.control, "mode", "mock" if isinstance(self.control.motor, MockMotor) else "drive-v4")
            try:
                self.control.devices = FixedDevices(self.control, mode)
            except Exception:
                self.control.reset()
                self.prepared, self.failed = False, True
                self.tx.log("session", "load_failed")
                self.control.history.event("車体", "部品ロード失敗", level=logging.ERROR)
                return
            self.prepared = True
            self.control.history.event("車体", "部品ロード完了", 方式="固定")
            self.tx.log("session", "parts_loaded")
        if self.live:
            if value == b"\xf1":
                self.live.stop()
                self.control.image_at = None
                return
            # 0xf0、白黒 0 / カラー 1、従来の一時鍵 16 バイト。ATT の最小 20 バイト以内。
            if value[:1] == b"\xf0":
                self.control.tick()
                if (len(value) != 18 or value[1] not in (0, 1) or not getattr(self, "image_authorized", True)
                        or not self.control.standard or self.control.session is None
                        or (self.snapshot is not None and self.snapshot.busy)):
                    self.tx.send(b"XJ#")
                    return
                mtu = options["mtu"].value if "mtu" in options else 23
                self.live.start(value[2:], mtu, color=value[1] == 1)
                return
            if self.live.active and len(value) >= 6 and value.endswith(b"#"):
                # 操縦・継続・通信確認のみ、区切りの直前に表示済み画像番号を付けられる。
                command = value[:-5] + b"#"
                if command == b"PING#" or command in BT_KEEP or motion_request(command):
                    captured = self.live.confirm(unpack("<I", value[-5:-1])[0])
                    if captured is not None:
                        self.control.image_at = captured
                    value = command
        if value == b"?#":
            self.tx.log("rx", "hello_received")
        if self.pan and self.pan.moving and (value in BT_KEEP or motion_request(value)):
            self.tx.send(b"XB#")
        else:
            reply = self.receive(value)
            if reply == b"PC1#":
                self.tx.send(b"C3#")
                self.tx.send(b"C4#")
                self.tx.send(b"C5#")  # PCから数値のモーター出力率を受け取れる。
                self.tx.send(b"C6#")  # F/B/L/R/SL/SR、STEP、KEEP。
                if self.snapshot:
                    self.tx.send(b"CI#")
                if self.live:
                    self.tx.send(b"CJ#")
            if reply is not None:
                self.tx.send(reply)

    def tick(self):
        reply = self.control.tick()
        if self.control.devices and self.control.session is None:
            self.disconnect()
        if self.live and self.live.active and self.control.session is None:
            self.live.stop()
        self.tx.send(reply)


class LogPages(Characteristic):
    """認証済みの持ち主だけが getLogs のページを選択できる。内容の書き換えは行わない。"""
    def __init__(self, rx):
        super().__init__(4, ["read", "encrypt-read", "write", "encrypt-write"])
        self.rx = rx
        self.page = b""
        self.session_id = self.ticket = self.next_page = None

    def rejection(self, options):
        peer = options.get("device")
        if (not peer or not peer.value or peer.value != self.rx.peer_path or not self.rx.control_authorized
                or self.rx.control.direction is not None):
            return "org.bluez.Error.NotAuthorized", "Active controller required"
        return None

    def select(self, value, options):
        import json
        from robo_protocol import Fault
        self.page = b""
        rejection = self.rejection(options) or self.rx.rejection(options)
        if rejection:
            raise DBusError(*rejection)
        match = re.fullmatch(rb"LOG,([0-9]{2}),([0-9]{2})#", value)
        if not match or match[1] == b"00" or not 1 <= int(match[2]) <= 64:
            raise DBusError("org.bluez.Error.InvalidValueLength", "LOG request required")
        ticket, number = match[1], int(match[2])
        if number != 1 and (self.rx.ident != self.session_id or ticket != self.ticket or number != self.next_page):
            raise DBusError("org.bluez.Error.NotPermitted", "Unexpected log page")
        try:
            result = self.rx.log_page(number)
            page = json.dumps(result, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
            if len(page) > 480:
                raise ValueError
        except (Fault, ValueError, TypeError) as exc:
            raise DBusError("org.bluez.Error.Failed", "Log unavailable") from exc
        self.session_id, self.page = self.rx.ident, page
        self.ticket, self.next_page = ticket, result["next"]

    def read(self, options):
        rejection = self.rejection(options)
        if rejection:
            raise DBusError(*rejection)
        if not self.page or self.rx.ident != self.session_id:
            raise DBusError("org.bluez.Error.NotPermitted", "Select a page")
        offset = options["offset"].value if "offset" in options else 0
        if not 0 <= offset <= len(self.page):
            raise DBusError("org.bluez.Error.InvalidOffset", "Invalid log offset")
        return self.page[offset:]

    @method()
    def WriteValue(self, value: "ay", options: "a{sv}"):
        self.select(value, options)

    @method()
    def ReadValue(self, options: "a{sv}") -> "ay":
        return self.read(options)


class DiagnosticRead(Characteristic):
    """SD版の今回の起動情報。読み出しは操作権のある接続からのみ。"""
    def __init__(self, rx, diagnostics):
        super().__init__(4, ["read", "encrypt-read"])
        self.rx, self.diagnostics = rx, diagnostics
        self.snapshot = b""

    def rejection(self, options):
        peer = options["device"].value if "device" in options else None
        if not peer or peer != self.rx.peer_path:
            return "org.bluez.Error.NotAuthorized", "Trusted peer required"
        return None

    @method()
    def ReadValue(self, options: "a{sv}") -> "ay":
        rejection = self.rejection(options)
        if rejection:
            raise DBusError(*rejection)
        offset = options["offset"].value if "offset" in options else 0
        if offset == 0:
            self.snapshot = self.diagnostics.snapshot()
        if not 0 <= offset <= len(self.snapshot):
            raise DBusError("org.bluez.Error.InvalidOffset", "Invalid log offset")
        return self.snapshot[offset:]


def require_image_peer(rx, options):
    peer = options["device"].value if "device" in options else None
    if not peer or peer != rx.peer_path or not getattr(rx, "image_authorized", True):
        raise DBusError("org.bluez.Error.NotAuthorized", "Trusted peer required for snapshots")


class JpegRead(Characteristic):
    def __init__(self, rx, snapshot, *, meta=False):
        super().__init__(0, ["read", "encrypt-read"], IMAGE_SERVICE,
                         IMAGE_META_UUID if meta else IMAGE_CHAR_UUID)
        self.rx, self.snapshot, self.meta = rx, snapshot, meta

    @method()
    def ReadValue(self, options: "a{sv}") -> "ay":
        require_image_peer(self.rx, options)
        offset = options["offset"].value if "offset" in options else 0
        try:
            if not self.meta:
                return self.snapshot.data(offset)
            value = self.snapshot.metadata()
            if offset > len(value):
                raise IndexError("Invalid metadata offset")
            return value[offset:]
        except IndexError as exc:
            raise DBusError("org.bluez.Error.InvalidOffset", str(exc)) from exc


class JpegControl(Characteristic):
    def __init__(self, rx, snapshot):
        super().__init__(0, ["write", "encrypt-write"], IMAGE_SERVICE, IMAGE_CTRL_UUID)
        self.rx, self.snapshot = rx, snapshot

    @method()
    def WriteValue(self, value: "ay", options: "a{sv}"):
        require_image_peer(self.rx, options)
        if getattr(self.rx, "live", None) and self.rx.live.active:
            raise DBusError("org.bluez.Error.InProgress", "Live preview is active")
        keys = {key: item.value for key, item in options.items()}
        if keys.get("offset") or keys.get("prepare-authorize") or keys.get("type", "request") != "request":
            raise DBusError("org.bluez.Error.NotSupported", "Use a single ATT write request")
        try:
            if value == b"\x01":
                self.snapshot.start()
            elif len(value) == 11 and value[0] == 2:
                self.snapshot.select(*unpack("<IIH", value[1:]))
            elif value == b"\x03":
                self.snapshot.clear()
            else:
                raise DBusError("org.bluez.Error.NotSupported", "Unrecognized camera command")
        except IndexError as exc:
            raise DBusError("org.bluez.Error.InvalidOffset", str(exc)) from exc
        except BlockingIOError as exc:
            raise DBusError("org.bluez.Error.InProgress", str(exc)) from exc


class CameraPanWrite(Characteristic):
    def __init__(self, rx, snapshot, pan):
        super().__init__(0, ["write", "encrypt-write"], IMAGE_SERVICE, IMAGE_PAN_UUID)
        self.rx, self.snapshot, self.pan = rx, snapshot, pan

    def rejection(self, value, options):
        rejection = self.rx.rejection(options)
        if rejection:
            return rejection
        if bytes(value) not in (b"L", b"R"):
            return ("org.bluez.Error.NotSupported", "Use L or R")
        self.snapshot.drop_expired()
        if self.snapshot.busy or self.pan.moving or self.rx.control.direction is not None:
            return ("org.bluez.Error.InProgress", "Stop the vehicle and wait for the camera")
        return None

    @method()
    def WriteValue(self, value: "ay", options: "a{sv}"):
        rejection = self.rejection(value, options)
        if rejection:
            raise DBusError(*rejection)
        try:
            self.pan.step(-1 if bytes(value) == b"L" else 1)
        except (OSError, RuntimeError) as exc:
            raise DBusError("org.bluez.Error.Failed", "Camera servo write failed") from exc


class Advertisement(ServiceInterface):
    def __init__(self, stop):
        super().__init__("org.bluez.LEAdvertisement1")
        self.stop = stop

    @dbus_property(access=PropertyAccess.READ)
    def Type(self) -> "s":
        return "peripheral"

    @dbus_property(access=PropertyAccess.READ)
    def LocalName(self) -> "s":
        return DEVICE_NAME

    @dbus_property(access=PropertyAccess.READ)
    def Appearance(self) -> "q":
        return CAR_APPEARANCE

    @dbus_property(access=PropertyAccess.READ)
    def Discoverable(self) -> "b":
        # 従来サイズの広告に収め、接続時は名前で選ぶ。GATT側のNUS UUIDは不変。
        return True

    @method()
    def Release(self):
        self.stop.set()


def protect_callbacks(bluez_owner, msg):
    # System bus上の別プロセスからハードウェア用コールバックを直接呼べないようにする。
    if (msg.message_type == MessageType.METHOD_CALL
            and msg.path in (SERVICE + "/rx", SERVICE + "/tx", LOG_CHAR, IMAGE_CHAR, IMAGE_META, IMAGE_CTRL, IMAGE_PAN, ADV)
            and msg.member in ("WriteValue", "ReadValue", "StartNotify", "StopNotify", "Release")
            and msg.sender != bluez_owner):
        return Message.new_error(msg, "org.bluez.Error.NotAuthorized", "BlueZ only")
    return None


def export_gatt(bus, rx, tx, snapshot=None, diagnostics=None):
    pan_write = CameraPanWrite(rx, snapshot, rx.pan) if snapshot is not None and rx.pan is not None else None
    log_read = (LogPages(rx) if hasattr(rx, "log_page") else
                DiagnosticRead(rx, diagnostics) if diagnostics is not None else None)

    def reject_request(msg):
        # Normal rejection is not an unexpected dbus-next service exception.
        if msg.message_type != MessageType.METHOD_CALL:
            return None
        reason = None
        if msg.path == LOG_CHAR and log_read and msg.member == "ReadValue" and msg.signature == "a{sv}":
            reason = log_read.rejection(msg.body[0])
        elif msg.member != "WriteValue" or msg.signature != "aya{sv}":
            return None
        elif msg.path == LOG_CHAR and isinstance(log_read, LogPages):
            reason = log_read.rejection(msg.body[1])
        elif msg.path == SERVICE + "/rx":
            reason = rx.rejection(msg.body[1])
        elif msg.path == IMAGE_PAN and pan_write is not None:
            reason = pan_write.rejection(*msg.body)
        if reason:
            return Message.new_error(msg, *reason)
        return None

    bus.add_message_handler(reject_request)
    # dbus-next adds the standard ObjectManager to explicitly exported paths.
    bus.export(APP, ServiceInterface("org.aidiy.PieCar1"))
    bus.export(SERVICE, GattService())
    bus.export(SERVICE + "/rx", rx)
    bus.export(SERVICE + "/tx", tx)
    if log_read:
        bus.export(LOG_CHAR, log_read)
    if snapshot is not None:
        bus.export(IMAGE_SERVICE, GattService(IMAGE_SERVICE_UUID))
        bus.export(IMAGE_CHAR, JpegRead(rx, snapshot))
        bus.export(IMAGE_META, JpegRead(rx, snapshot, meta=True))
        bus.export(IMAGE_CTRL, JpegControl(rx, snapshot))
        if pan_write is not None:
            bus.export(IMAGE_PAN, pan_write)


def lcd_frame(control, mode):
    if control.session is None:
        return STANDBY
    if control.devices:
        return control.devices.display()
    return monitor(control.read().frame().decode("ascii"), control.direction or "stop",
                   control.pwm_percent, mode, "BT")


async def display_loop(control, mode, live=None):
    # 任意の周辺機器。表示の失敗で Bluetooth や停止監視を終了しない。
    screen = None
    try:
        screen = Display()
        if live:
            live.preview = screen.camera
        while not screen.closed:
            screen.submit(lcd_frame(control, mode))
            await asyncio.sleep(.1)
    except Exception as error:
        print(f"[LCD] 表示を停止しました ({type(error).__name__})", flush=True)
    finally:
        if live:
            live.preview = None
        if screen:
            await asyncio.to_thread(screen.close)


async def run(args, control, sample, pan=None, *, on_ready=None, diagnostics=None, rx_factory=Rx, shutdown=None):
    stop = shutdown or asyncio.Event()
    if shutdown is None:
        loop = asyncio.get_running_loop()
        for signum in (signal.SIGINT, signal.SIGTERM):
            loop.add_signal_handler(signum, stop.set)
    bus = await asyncio.wait_for(MessageBus(bus_type=BusType.SYSTEM).connect(), 5)
    tasks = []
    lcd = registration = None
    rx = None
    async def capture():
        if pan and pan.moving:
            await asyncio.sleep(max(0, pan.until - pan.clock()))
        return await capture_jpeg()

    snapshot = Snapshot(lambda: True, capture) if args.camera else None
    live = None
    try:
        owner_call = Message(destination="org.freedesktop.DBus", path="/org/freedesktop/DBus",
                             interface="org.freedesktop.DBus", member="GetNameOwner", signature="s", body=[BLUEZ])
        owner = await asyncio.wait_for(bus.call(owner_call), 5)
        if owner.message_type != MessageType.METHOD_RETURN:
            raise RuntimeError("BlueZ (bluetoothd) が見つかりません。")
        bus.add_message_handler(lambda msg: protect_callbacks(owner.body[0], msg))
        root = bus.get_proxy_object(BLUEZ, "/", await asyncio.wait_for(bus.introspect(BLUEZ, "/"), 5))
        objects = root.get_interface("org.freedesktop.DBus.ObjectManager")
        initial_objects = await asyncio.wait_for(objects.call_get_managed_objects(), 5)
        adapter = "/org/bluez/" + args.adapter
        if not {"org.bluez.GattManager1", "org.bluez.LEAdvertisingManager1"}.issubset(initial_objects.get(adapter, {})):
            raise RuntimeError(f"{args.adapter}: BlueZ の GATT/LE 広告が使えません。")
        adapter_obj = bus.get_proxy_object(BLUEZ, adapter, await asyncio.wait_for(bus.introspect(BLUEZ, adapter), 5))
        gatt = adapter_obj.get_interface("org.bluez.GattManager1")
        advertising = adapter_obj.get_interface("org.bluez.LEAdvertisingManager1")
        tx = Tx(lambda: rx.disconnect(), diagnostics)
        if snapshot:
            live = LiveStream(tx, source=lambda: camera_frames(rx.camera))
        sonar = sample if args.drive and getattr(args, "sonar", True) and pan is None else None
        rx = rx_factory(control, tx, snapshot, pan, live, sonar=sonar)
        export_gatt(bus, rx, tx, snapshot, diagnostics)
        bus.export(ADV, Advertisement(stop))
        await asyncio.wait_for(gatt.call_register_application(APP, {}), 5)
        tx.log("bluetooth", "gatt_ready")
        await asyncio.wait_for(advertising.call_register_advertisement(ADV, {}), 5)
        tx.log("bluetooth", "advertising")

        def on_removed(path, _):
            if path == rx.peer_path:
                rx.update_peer(None)
        objects.on_interfaces_removed(on_removed)

        def on_signal(msg):
            if (msg.message_type == MessageType.SIGNAL and msg.sender == owner.body[0]
                    and msg.path == rx.peer_path and msg.member == "PropertiesChanged"
                    and msg.interface == "org.freedesktop.DBus.Properties" and len(msg.body) == 3
                    and msg.body[0] == "org.bluez.Device1"):
                _interface, changed, invalidated = msg.body
                keys = ("Trusted", "Paired", "Connected")
                if (any(key in invalidated or (key in changed and not changed[key].value) for key in keys)
                        or ("Blocked" in changed and changed["Blocked"].value)):
                    rx.update_peer(None)
        bus.add_message_handler(on_signal)
        match = Message(destination="org.freedesktop.DBus", path="/org/freedesktop/DBus",
                        interface="org.freedesktop.DBus", member="AddMatch", signature="s",
                        body=["type='signal',sender='org.bluez',interface='org.freedesktop.DBus.Properties',member='PropertiesChanged'"])
        reply = await asyncio.wait_for(bus.call(match), 5)
        if reply.message_type != MessageType.METHOD_RETURN:
            raise RuntimeError("BlueZ の切断通知を登録できません。")

        async def watchdog():
            while not stop.is_set():
                if sample and control.session is not None and not rx.aligning and (not control.sonar or control.sonar.angle is not None):
                    sample.update()
                    sample.report(control.history)
                rx.tick()
                if snapshot is not None:
                    snapshot.drop_expired()
                await asyncio.sleep(0.02)

        async def observe():
            while not stop.is_set():
                await refresh_peer(objects, adapter, args.peer, rx)
                await asyncio.sleep(0.05)

        tasks = [asyncio.create_task(f()) for f in (watchdog, observe, stop.wait, bus.wait_for_disconnect)]
        if getattr(args, "lcd", False):
            mode = getattr(args, "mode", "drive-v4" if args.drive else "sensors-v4" if sample else "mock")
            lcd = asyncio.create_task(display_loop(control, mode, live))
        if on_ready is not None:
            # SD版は広告と停止監視の両方が動いてから初回登録を受け付ける。
            registration = asyncio.create_task(on_ready(bus, objects, owner.body[0]))
            tasks.append(registration)
        print(f"[OK] {DEVICE_NAME}: " + ("ペアリング専用" if args.pairing else
              "実機駆動" if args.drive else "模擬駆動"), flush=True)
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
    finally:
        try:
            if rx is not None:
                rx.disconnect()
            elif shutdown is None:
                control.reset()
        finally:
            if lcd:
                tasks.append(lcd)
            for task in tasks:
                task.cancel()
            if rx is not None and rx.sweep is not None:
                tasks.append(rx.sweep)  # 中央に戻す処理を待ってから PWM HAT を解放する。
            if live:
                await live.close()
            if snapshot is not None:
                await snapshot.close()
            # 登録処理が Pairable を閉じてからバスを切る。Wi-Fi 占有中に登録を残さない。
            if registration:
                await asyncio.gather(registration, return_exceptions=True)
            bus.disconnect()
            await asyncio.gather(*tasks, return_exceptions=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--pairing", action="store_true", help="操縦コマンドを受け付けず広告する")
    mode.add_argument("--peer", type=str.upper, help="ペアリング・信頼設定済み PC の Bluetooth アドレス")
    parser.add_argument("--adapter", default="hci0")
    parser.add_argument("--drive", choices=["osoyoo-v4"], help="対象基板でモーターを有効にする")
    parser.add_argument("--sensors", choices=["osoyoo-v4"], help="対象基板でセンサーを有効にする")
    parser.add_argument("--camera", action="store_true", help="許可済みPCへのJPEG静止画返却を有効化")
    parser.add_argument("--lcd", action="store_true", help="DIANN ST7789V 液晶にセンサーと駆動状態を表示")
    parser.add_argument("--camera-pan-us", nargs=3, type=int, metavar=("LEFT", "CENTER", "RIGHT"),
                        help="PWM15の実測済み3位置（マイクロ秒）。未指定は方向操作なし")
    parser.add_argument("--camera-pan-mount", choices=("camera-only", "fixed-distance"),
                        help="超音波なし、または超音波が別マウントで正面固定")
    args = parser.parse_args()
    if bool(args.camera_pan_us) != bool(args.camera_pan_mount) or (args.camera_pan_us and (
            not args.camera or not CameraPan.valid(args.camera_pan_us)
            or bool(args.sensors) != (args.camera_pan_mount == "fixed-distance"))):
        parser.error("カメラ方向には --camera と確認済み3位置・マウント種別が必要です。超音波の共回りは禁止です。")
    if (not re.fullmatch(r"hci\d+", args.adapter)
            or (args.peer is not None and not re.fullmatch(r"(?:[0-9A-F]{2}:){5}[0-9A-F]{2}", args.peer))
            or (args.pairing and (args.drive or args.sensors or args.camera)) or (args.drive and not args.sensors)):
        parser.error("アダプター・アドレスを確認してください。実機駆動にはセンサー指定も必要です。")
    try:
        with ExitStack() as scope:
            sample = None
            if args.sensors:
                from piecar_sensors import OsoyooSensors
                sample = OsoyooSensors()
                scope.callback(sample.close)
            motor = MockMotor()
            if args.drive:
                from piecar_motor import OsoyooV4
                motor = OsoyooV4()
            scope.callback(motor.close)
            control = Control(motor, sample.read if sample else Reading)
            pan = scope.enter_context(camera_pan(args.camera_pan_us, getattr(motor, "pwm", None))) if args.camera_pan_us else None
            asyncio.run(run(args, control, sample, pan))
    except (OSError, RuntimeError, DBusError, ImportError, asyncio.TimeoutError) as exc:
        parser.exit(1, f"[NG] PieCar BLE: {exc}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
