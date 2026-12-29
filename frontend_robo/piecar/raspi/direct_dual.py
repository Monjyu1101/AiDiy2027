"""専用 SD の二方式待機。GPIO、監視、セッションの所有権は一つのイベントループに置く。"""
import asyncio
from contextlib import contextmanager, ExitStack
from hashlib import sha256
import logging
import re
from pathlib import Path
import ssl
from threading import Event
from time import monotonic
from types import SimpleNamespace

import serve
from direct_radio import LOG, mark, second_controller
from piecar_control import Control
from piecar_history import BT_REGISTRATION_SECONDS, History, WIFI_EVENTS, connection_stage, radio_events
from piecar_lcd import Display
from piecar_stream import HardwareVoice


class SharedSession(serve.Session):
    """ペアリングや P2P グループだけでは占有しない。認証後に一度だけ取得する。"""

    def __init__(self, *args, **kwargs):
        self.owner = self.voice = None
        self.paused = Event()
        self.bt_stop = asyncio.Event()
        self.wifi_stop = None
        self.available = asyncio.Event()
        self.available.set()
        self.reset_progress()
        super().__init__(*args, **kwargs)

    def reset_progress(self):
        self.connecting = self.channel = self.phase = None
        self.bt_panel_until = 0.
        self.failed = self.tls_waiting = self.wireless_pending = self.group_removed = False

    def connection_progress(self, stage):
        """待機画面だけを更新。所有者の確定や駆動可否は従来の制御処理に任せる。"""
        if not self.lcd or self.session_ready.is_set() or self.lcd.closed:
            return
        transport = "BT" if stage.startswith("BT ") else "Wi-Fi"
        if self.owner and self.owner != transport:
            return
        # 認証前に届いた別方式の無線通知で、BT の登録表示を一瞬上書きしない。
        # ここは表示だけを保つ。Wi-Fi が先に認証されればその所有者に即座に譲る。
        if stage == "BT bonded":
            # 切断直後にも BlueZ が同じペアリングを再通知する。識別要求までは待機を維持する。
            if not self.owner and not self.connecting:
                self.bt_panel_until = self.clock() + BT_REGISTRATION_SECONDS
            return
        if not self.owner and transport == "Wi-Fi" and not self.failed and self.clock() < self.bt_panel_until:
            return
        if stage == "BT challenge" and self.owner:
            return  # 認証済みの画面を遅い登録通知で巻き戻さない。
        if stage == "BT listening":
            self.bt_panel_until = 0.
        if stage in ("p2p scanning", "p2p listening", "control closed", "BT listening"):
            if self.connecting == transport:
                self.reset_progress()
                self.standby()  # 失敗表示は液晶側で期限まで保持する。
            return
        if stage == "P2P-GROUP-REMOVED":
            self.group_removed = True
            return
        if stage.startswith("DHCP") and (self.group_removed or not self.connecting):
            return  # 終了済みの配布プロセスの通知で接続失敗を表示しない。
        if stage in ("P2P-GROUP-STARTED", "group ready", "GO detected without event"):
            self.group_removed = False
        measured = re.fullmatch(r"GO channel ([1-9][0-9]{0,2})", stage)
        channel = int(measured[1]) if measured and int(measured[1]) <= 196 else None
        item = connection_stage(stage)
        if not item and not channel:
            return
        if self.connecting != transport or stage == "P2P-INVITATION-RECEIVED" or (
                self.failed and stage in ("BT challenge", "pbc accepted", "P2P-GROUP-STARTED", "TLS connected")):
            self.reset_progress()
            self.connecting = transport
        if self.failed:
            return  # 最初の失敗を後片付けの通知で隠さない。
        code, failed = item or (self.phase or "GO", False)
        if not failed:
            if stage in ("station connected", "station pending", "station waiting"):
                self.wireless_pending = True
            elif stage in ("WPS-SUCCESS", "station authorized", "DHCPDISCOVER", "TLS connected"):
                self.wireless_pending = False
                if self.tls_waiting and code == "WPS":
                    code = "TLS"
            elif stage in ("group ready", "GO detected without event", "IP preparing", "server starting", "server ready"):
                self.tls_waiting |= stage == "server ready"
                if self.wireless_pending:
                    return
            if self.phase and (self.phase == code and not channel or
                               self.phase in ("AUTH", "SYNC", "SONAR", "LOAD", "V4")
                               and code in ("PBC", "GO", "WPS", "IP", "DHCP", "TLS")):
                return
        if stage == "BT challenge":
            self.bt_panel_until = self.clock() + BT_REGISTRATION_SECONDS
        self.phase, self.failed = code, failed
        self.channel = channel or self.channel
        try:
            self.lcd.connection(transport, code, failed, self.channel)
        except Exception:
            self.history.event("液晶", "接続表示失敗", level=logging.WARNING)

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
        if self.voice:
            self.voice.say("接続しました")
        return ident

    def end(self):
        connected = getattr(self, "id", None) is not None
        super().end()  # 走行とアプリの音声を先に止める。重複した終了処理は発声しない。
        if connected and self.voice:
            self.voice.say("切断しました")

    def release(self, transport):
        # 負けた側の遅れて届いた切断では、使用中の車体や表示を初期化しない。
        if self.owner != transport:
            if transport == "BT" and not self.owner:
                self.bt_panel_until = 0.
                if self.connecting == "BT":
                    # 応答前に GATT が閉じた場合も、次の正規の接続に表示を譲る。
                    self.reset_progress()
                    self.standby()
            return
        if self.id:
            self.end()
        self.invalidate_frames()
        self.require_video = True
        self.owner = None
        self.reset_progress()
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

    def radio_stage(self, stage):
        # wpa / iw / DHCP からの通知。記録そのものは無線スレッドで一度だけ行う。
        if not self.inactive() and not self.loop.is_closed():
            self.loop.call_soon_threadsafe(self.session.connection_progress, stage)

    def log(self, stage):
        # 診断キューの混雑と無関係に TLS 到達と所有権取得を区別する。
        if stage == "TLS connected":
            self.contacted.set()
        if stage == "control authenticated":
            self.authenticated.set()
        if stage.startswith("sonar ") and self.session.owner == "BT":
            stage = "BT " + stage
        self.session.connection_progress(stage)
        if not self.logs.full():
            self.logs.put_nowait((monotonic(), stage))

    async def write_log(self):
        while True:
            observed, stage = await self.logs.get()
            await asyncio.to_thread(mark, stage, observed=observed)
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
    radio.on_stage = bridge.radio_stage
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
        radio.on_stage = None
        s.bt_stop.set()
        if s.wifi_stop:
            s.wifi_stop.set()
        s.end()
        for task in tasks:
            task.cancel()
        await asyncio.gather(wifi, *tasks, return_exceptions=True)
        if s.voice:
            await s.voice.wait()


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
                loop = asyncio.get_running_loop()
                lcd = Display(on_display=lambda transport, connecting:
                              loop.call_soon_threadsafe(history.displayed, transport, connecting))
                cleanup.callback(lcd.close)
            except RuntimeError:
                history.event("液晶", "初期化失敗", level=logging.WARNING)
        control = Control(motor, sensors.read)
        control.history = history
        session = SharedSession(control, lcd=lcd, sensors=sensors)
        session.runtime = getattr(args, "runtime", None)
        session.voice = HardwareVoice(session)
        if getattr(args, "announce_boot", False):
            session.voice.say("起動しました")
        await supervise_sessions(RadioBridge(session, args, token, tls), radio, supervise)
