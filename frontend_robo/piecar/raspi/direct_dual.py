"""専用 SD の二方式待機。GPIO、監視、セッションの所有権は一つのイベントループに置く。"""
import asyncio
from contextlib import contextmanager, ExitStack
from hashlib import sha256
import logging
from pathlib import Path
import ssl
from threading import Event
from types import SimpleNamespace

import serve
from direct_radio import LOG, mark, second_controller
from piecar_control import Control
from piecar_history import History, WIFI_EVENTS, radio_events
from piecar_lcd import Display


class SharedSession(serve.Session):
    """ペアリングや P2P グループだけでは占有しない。認証後に一度だけ取得する。"""

    def __init__(self, *args, **kwargs):
        self.owner = None
        self.paused = Event()
        self.bt_stop = asyncio.Event()
        self.wifi_stop = None
        self.available = asyncio.Event()
        self.available.set()
        super().__init__(*args, **kwargs)

    def open(self, peer, preparing=False, *, local_time=None, transport="Wi-Fi"):
        # この検査から所有者の設定までは await を挟まない。
        if self.runtime and (self.runtime.restart.is_set() or transport == "BT" and self.runtime.trial):
            raise ValueError("runtime update in progress")
        if self.owner or transport not in ("BT", "Wi-Fi"):
            raise ValueError("controller already connected")
        ident = super().open(peer, preparing, local_time=local_time, transport=transport)
        self.owner = transport
        self.available.clear()
        self.require_video = transport == "Wi-Fi"
        if transport == "BT":
            self.paused.set()
            if self.wifi_stop:
                self.wifi_stop.set()
        else:
            self.bt_stop.set()
        return ident

    def release(self, transport):
        # 負けた側の遅れて届いた切断では、使用中の車体や表示を初期化しない。
        if self.owner != transport:
            return
        if self.id:
            self.end()
        self.invalidate_frames()
        self.require_video = True
        self.owner = None
        self.paused.clear()
        self.available.set()
        self.history.event("車体", "接続待機", 通信="BT/Wi-Fi")


class RadioBridge:
    """wpa_supplicant と DHCP は別スレッド。車体の操作は常にメインループに戻す。"""

    def __init__(self, session, args, token, tls):
        self.loop = asyncio.get_running_loop()
        self.session, self.args = session, args
        self.token, self.tls = token, tls
        self.paused = session.paused
        self.stopping = Event()
        self.contacted = Event()
        self.authenticated = Event()
        self.logs = asyncio.Queue(maxsize=128)

    def inactive(self):
        return self.stopping.is_set() or self.paused.is_set()

    def log(self, stage):
        # 診断キューの混雑と無関係に TLS 到達と所有権取得を区別する。
        if stage == "TLS connected":
            self.contacted.set()
        if stage == "control authenticated":
            self.authenticated.set()
        if not self.logs.full():
            self.logs.put_nowait(stage)

    async def write_log(self):
        while True:
            stage = await self.logs.get()
            await asyncio.to_thread(mark, stage)
            if stage in ("control authenticated", "BT control authenticated", "frame acknowledged", "BT parts ready"):
                # 接続前に成立しなかったグループも含め、読み取りは制御ループの外で一度行う。
                self.session.history.radio = await asyncio.to_thread(radio_events, LOG)

    async def listen(self, iface, stop):
        s = self.session
        if self.inactive() or stop.is_set():
            return
        s.wifi_stop = stop
        try:
            ip = await asyncio.to_thread(serve.bound_address, iface)
            if self.inactive() or stop.is_set():
                return
            s.history.event("車体", "無線グループ成立", 通信="Wi-Fi")
            settings = SimpleNamespace(cert=self.args.cert, drive=True, one_session=True, no_camera=False, port=18473)
            await serve.run(settings, ip, self.tls, self.token, s.control, s.sensors, s.lcd,
                            shared=s, shutdown=stop, log=self.log)
        finally:
            s.wifi_stop = None
            s.release("Wi-Fi")

    @contextmanager
    def service(self, iface):
        self.contacted.clear()
        self.authenticated.clear()
        stop = asyncio.Event()

        def abandon():
            # ポーリングの直後に届いた接続を切らないようイベントループ上で再確認。
            if not self.inactive() and not self.contacted.is_set() and not self.authenticated.is_set():
                self.log("station left before TLS")
                stop.set()

        future = asyncio.run_coroutine_threadsafe(self.listen(iface, stop), self.loop)
        try:
            yield SimpleNamespace(poll=lambda: 0 if future.done() else None,
                                  abandon=lambda: self.loop.call_soon_threadsafe(abandon))
        finally:
            self.loop.call_soon_threadsafe(stop.set)
            future.result()


async def bluetooth(bridge, credentials):
    s = bridge.session
    while True:
        await s.available.wait()
        if s.runtime and (s.runtime.trial or s.runtime.restart.is_set()):
            await asyncio.sleep(.2)
            continue
        s.bt_stop = asyncio.Event()
        try:
            from direct_bluetooth import standby
            await standby(s, bridge.args.cert, credentials, bridge.log)
        except Exception as exc:
            # HCI がない環境でも既存の Wi-Fi 制御を止めない。例外に機器情報を出さない。
            bridge.log("BT unavailable " + type(exc).__name__)
            s.history.event("車体", "BT待機失敗", level=logging.WARNING, 種別=type(exc).__name__)
            await asyncio.sleep(3)
        finally:
            s.release("BT")
        await asyncio.sleep(.2)


async def supervise_sessions(bridge, radio, supervise):
    s = bridge.session
    keys = [sha256(bridge.token.encode("ascii")).digest()]
    second = second_controller(bridge.args.cert)
    if second:
        keys.append(bytes.fromhex(second["照合値"]))
    s.history.event("車体", "接続待機", 通信="BT/Wi-Fi")
    wifi = asyncio.create_task(asyncio.to_thread(supervise, bridge.args, radio, bridge))
    tasks = [asyncio.create_task(serve.watch(s)), asyncio.create_task(bluetooth(bridge, keys)),
             asyncio.create_task(bridge.write_log())]
    deadline = None
    if s.runtime:
        tasks.append(asyncio.create_task(s.runtime.restart.wait()))
        # 起動から再接続・映像確認までに上限を設ける。未確定なら以前の一式に戻す。
        def expire():
            if s.runtime.trial:
                s.history.event("車体", "制御プログラム試用期限切れ", level=logging.WARNING)
                s.runtime.restart.set()
        deadline = asyncio.get_running_loop().call_later(240, expire) if s.runtime.trial else None
    try:
        done, _ = await asyncio.wait([wifi, *tasks], return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
    finally:
        if deadline:
            deadline.cancel()
        bridge.stopping.set()
        s.bt_stop.set()
        if s.wifi_stop:
            s.wifi_stop.set()
        s.end()
        for task in tasks:
            task.cancel()
        await asyncio.gather(wifi, *tasks, return_exceptions=True)


async def run(args, radio, supervise):
    from piecar_motor import OsoyooV4
    from piecar_sensors import OsoyooSensors
    token = args.token_file.read_text(encoding="ascii").strip()
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.minimum_version = ssl.TLSVersion.TLSv1_2
    tls.load_cert_chain(args.cert, args.key)
    history = History(WIFI_EVENTS)
    with ExitStack() as cleanup:
        component = "sensor"
        try:
            sensors = OsoyooSensors()
            cleanup.callback(sensors.close)
            component = "motor"
            motor = OsoyooV4()
            cleanup.callback(motor.close)
        except Exception:
            history.event("車体", "機器初期化失敗", level=logging.ERROR, 対象=component)
            mark(component + " initialization failed")
            raise
        mark("hardware ready")
        lcd = None
        if Path("/dev/spidev0.0").exists():
            try:
                lcd = Display()
                cleanup.callback(lcd.close)
            except RuntimeError:
                history.event("液晶", "初期化失敗", level=logging.WARNING)
        control = Control(motor, sensors.read)
        control.history = history
        session = SharedSession(control, lcd=lcd, sensors=sensors)
        session.runtime = getattr(args, "runtime", None)
        await supervise_sessions(RadioBridge(session, args, token, tls), radio, supervise)
