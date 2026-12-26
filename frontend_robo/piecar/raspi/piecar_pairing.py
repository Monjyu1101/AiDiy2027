"""両版で共有する BlueZ の LE 登録。操作権の認証は各通信方式で行う。"""
import asyncio
import re

from dbus_next import BusType, Message, MessageType, Variant
from dbus_next.aio import MessageBus
from dbus_next.errors import DBusError
from dbus_next.service import ServiceInterface, method

from piecar_gatt import BLUEZ, DEVICE_NAME

ADAPTER = "/org/bluez/hci0"
AGENT = "/org/aidiy/piecar_agent"
MANAGER = "org.bluez.AgentManager1"
DEVICE = "org.bluez.Device1"
ADDRESS = re.compile(r"(?:[0-9A-F]{2}:){5}[0-9A-F]{2}")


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

    def __init__(self, trace):
        self.trace = trace
        super().__init__("org.bluez.Agent1")
        self.closed = False
        self.pending = None

    @method()
    def RequestAuthorization(self, device: "o"):
        if (self.closed or not device.startswith(ADAPTER + "/dev_")
                or self.pending not in (None, device)):
            raise DBusError("org.bluez.Error.Rejected", "Pairing closed")
        self.pending = device
        self.trace("pairing", "authorization")

    @method()
    def Cancel(self):
        self.pending = None
        self.trace("pairing", "cancelled")

    @method()
    def Release(self):
        self.closed = True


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


async def enroll(bus, objects, owner, args, *, trace, notify_ready, state=None):
    agent = Agent(trace)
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
                if state is not None:
                    with state.open("x", encoding="ascii") as stream:
                        stream.write(address + "\n")
                await set_property(bus, "Trusted", "b", True, path)
                args.peer = address
                args.pairing = False
                trace("pairing", "first_pc_trusted")
                if state is not None:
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
