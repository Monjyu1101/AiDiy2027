"""PieCar の BLE 入り口。短い BT フレームを共通ロボットの操作に変換する。"""
import asyncio
import hmac
import logging
import re
import secrets
from types import SimpleNamespace

from direct_methods import create_robot
from direct_modules import Devices
from direct_program import Application, Programs
from piecar_control import BT_KEEP, BT_REPORT, SESSION_SECONDS, motion_request, sonar_request
from piecar_devices import bluetooth_frame
from piecar_gatt import Rx, run
from piecar_history import BT_REGISTRATION_SECONDS
from piecar_stream import LIVE_WIDTH, LIVE_HEIGHT, VehicleAudio, report_usb_audio, usb_audio_devices
from piecar_pairing import enroll, prepare
from robo_protocol import Fault, PROTOCOL, VERSION


ECHO = {"オフ": b"ECHO,OFF#", "準備中": b"ECHO,START#", "待機中": b"ECHO,ON#",
        "録音中": b"ECHO,REC#", "再生中": b"ECHO,PLAY#", "利用不可": b"ECHO,ERROR#"}
SPEAKER_TEST = b"SPK,1233:1719,30#"
MIC = (b"MIC,OFF#", b"MIC,ON#")
WHEEL = (b"WHEEL,OFF#", b"WHEEL,ON#")


def rejected(value):
    for prefix in (b"SPK,", b"ECHO,", b"MIC,", b"WHEEL,"):
        if value.startswith(prefix):
            return prefix + b"NG#"
    return b"XB#"


class BluetoothRx(Rx):
    fixed = False

    def __init__(self, *args, session, cert, keys, log, **kwargs):
        super().__init__(*args, **kwargs)
        self.session, self.cert, self.keys, self.log = session, cert, keys, log
        self.challenge = self.ident = self.stamp = None
        self.app = self.modules = self.pending = None
        self.disabling = None
        self.polling = False
        self.echo_report = None
        self.speaker_action = None
        self.request_id = self.epoch = 0
        self.action = self.spec = None
        self.prepared = False
        self.negotiating = None
        if self.live and self.session.lcd:
            self.live.preview = self._preview

    def _preview(self, jpeg):
        if self.owns and (jpeg is None or self.image_authorized):
            self.session.preview(jpeg)

    @property
    def camera(self):
        return self.spec

    @property
    def control_authorized(self):
        return self.prepared and self.owns and self.control.standard and not self.session.bt_stop.is_set()

    @property
    def image_authorized(self):
        return self.control_authorized and "車載カメラ" not in self.session.suspended

    @property
    def owns(self):
        return self.ident is not None and self.session.owner == "BT" and self.session.id == self.ident

    def log_page(self, number):
        if not self.control_authorized or self.control.direction is not None:
            raise Fault("PRECONDITION", "BT 制御接続を確認してください")
        return self.session.robot.read_logs(number)

    def input(self, value, options):
        if self.session.bt_stop.is_set():
            return
        timed = re.fullmatch(rb"\?(\d{13})([+-]\d{3})#", value)
        if self.ident is None:
            if timed or value == b"?#":
                if not self.challenge:
                    self.challenge = secrets.token_bytes(16)
                    self.log("BT challenge")
                    self.stamp = dict(unixMs=int(timed[1]), offsetMinutes=int(timed[2])) if timed else None
                self.tx.send(b"\xf2" + self.challenge)
            elif len(value) == 17 and value[0] == 0xf3 and self.challenge:
                challenge, self.challenge = self.challenge, None
                message = b"AiDiy PieCar BT/1\0" + challenge
                if not any(hmac.compare_digest(hmac.digest(key, message, "sha256")[:16], value[1:])
                           for key in self.keys):
                    self.log("BT registration rejected")
                    self.tx.send(b"XE#")
                    self.session.bt_stop.set()
                    return
                try:
                    self.ident = self.session.open("BT", True, local_time=self.stamp, transport="BT")
                except ValueError:
                    self.log("BT control busy")
                    self.tx.send(b"XB#")
                    self.session.bt_stop.set()
                    return
                self.log("BT control authenticated")
                self.sweep = asyncio.create_task(self.prepare())
            return
        if self.owns and self.negotiating is not None:
            if value == b"V4#":
                self.negotiating.set()
            return
        if self.owns and self.prepared:
            self.reply(b"?#" if timed else value, options)

    async def invoke(self, method, **fields):
        self.request_id += 1
        return await self.session.robot.handle(dict(id=self.request_id, method=method, **fields))

    async def prepare(self):
        s = self.session
        try:
            async with asyncio.timeout(16):
                # 首振り中は共有の距離測定も止める。BT では転送・試用・確定要求を受け付けない。
                await s.align(self.log)
                if not self.owns:
                    return
                self.log("BT loading")
                store = await asyncio.to_thread(s.runtime.programs) if s.runtime else await asyncio.to_thread(Programs, self.cert)
                self.app = Application(store, self.log)
                await self.app.negotiate(None, None, None, s, protocol=PROTOCOL, version=VERSION)
                if s.mode == "drive-v4":
                    devices = await asyncio.to_thread(usb_audio_devices)
                    await report_usb_audio(s, devices)
                    if not self.owns:
                        return
                    if devices:
                        s.audio = VehicleAudio(s, devices)
                self.modules = Devices(self.app, s)
                await self.modules.start()
                if not self.owns:
                    return
                s.robot = create_robot(s, self.ident, self.modules, modules=self.modules,
                                       bt_camera=self.live.stop if self.live else None)
                # Windows が通知を受け取り V4 を返すまでは停止したまま準備中。
                # まだ接続の有効期限を開始せず、操縦・カメラ・ログ操作も受け付けない。
                self.negotiating = asyncio.Event()
                if "マイク" in s.robot.devices:
                    # PC の設定が届くまでは USB 入力を開かない。
                    s.suspended.add("マイク")
                    self.tx.send(b"MIC#")
                self.log("BT version wait")
                self.tx.send(b"LOG#")
                self.reply(b"?#")
                await asyncio.wait_for(self.negotiating.wait(), 5)
                if not self.owns:
                    return
                await self.invoke("listDevices", includeInit=True, includeLifecycle=True)
                camera = await self.invoke("executeCommand", device="車載カメラ", command="映像仕様を取得", params={})
                if camera["result"] != "OK":
                    raise ValueError("camera specification")
                # 同じカメラの JPEG を BLE の転送量に収める。
                self.spec = dict(camera["data"], 幅=LIVE_WIDTH, 高さ=LIVE_HEIGHT,
                                 毎秒枚数=min(6, camera["data"]["毎秒枚数"]))
                if not self.owns:
                    return
                s.ready()
                await self.invoke("heartbeat")
                self.app.task = asyncio.create_task(self.app.monitor(s, self.ident))
                s.history.event("車体", "部品ロード完了", 通信="BT", 方式="保存済み" if self.app.programs.active else "標準",
                                アプリ=self.app.sha[:8], 制御=s.runtime.sha[:8] if s.runtime else "標準",
                                機器={k: t.sha[:8] for k, t in self.modules.targets.items()})
                self.prepared = True
                self.log("BT parts ready")
                self.negotiating = None
                self.control.session = s.clock() + SESSION_SECONDS
                self.reply(b"V4#")
        except Exception as exc:
            s.history.event("車体", "部品ロード失敗", level=logging.ERROR, 種別=type(exc).__name__)
            if isinstance(exc, TimeoutError) and self.negotiating is not None and not self.negotiating.is_set():
                self.log("BT version timeout")
                s.history.event("車体", "BT開始応答待ち失敗", level=logging.WARNING)
            else:
                self.log("BT load timeout" if isinstance(exc, TimeoutError) else "BT load failed")
            self.tx.send(b"XE#")
            self.disconnect()

    def report_echo(self, state, *, force=False):
        frame = ECHO.get(state)
        if frame and (force or frame != self.echo_report):
            self.echo_report = frame
            self.tx.send(frame)

    def receive(self, value):
        # 停止は他の変換を待たせない。停止直前の未実行要求も無効にする。
        if value in (b"STOP#", b"END#"):
            self.epoch += 1
            self.action = None
            pan = self.control.sonar
            if value == b"STOP#" and (pan and pan.following or self.session.audio and self.session.audio.echo):
                # 車輪を止めても操縦連動の正面復帰と音声設定は保つ。手動首振りは中断する。
                self.session.robot.stop_now("操縦部", ("左右車輪",))
                if pan and not pan.following:
                    self.session.robot.stop_now("前方距離計", ("測距サーボ",))
            else:
                self.session.robot.stop_now()
            return b"OK#"
        if value == b"?#":
            if self.control.standard:
                return None
            self.control.session = self.session.clock() + SESSION_SECONDS
            return b"PC1#"
        if value == b"V4#" and not self.control.standard:
            self.control.standard = True
            return b"V4#"
        if self.action and value in BT_KEEP:
            value = self.control.limit_hold(value)
        setting = value in (b"ECHO,ON#", b"ECHO,OFF#", SPEAKER_TEST, *MIC, *WHEEL)
        if not self.control.standard or not (setting or value in (b"PING#", b"INIT#") or value in BT_KEEP
                                             or motion_request(value) or sonar_request(value) is not None):
            self.disconnect()
            return b"XE#"
        if self.pending and not self.pending.done():
            if value == b"PING#":
                return None
            if value == b"WHEEL,OFF#":
                # 直前の操縦・継続が応答待ちでも即時停止する。設定は同じ接続内で一度だけ
                # 標準の「車体／タイヤを設定」に渡し、停止や切断を越えて再始動させない。
                if self.pending is not self.disabling:
                    self.epoch += 1
                    self.action = None
                    self.polling = False
                    self.session.robot.stop_now("操縦部", ("左右車輪",))
                    self.pending = self.disabling = asyncio.create_task(self.disable_after(self.pending, self.ident))
                return None
            # ATT の書き込み完了後も機器の状態取得が続く場合がある。
            # 測定中だけ 1 件を短時間待たせ、停止・切断をまたいだ指令は破棄する。
            if not self.polling or not (setting or value == b"KEEP#" or motion_request(value)):
                return rejected(value)
            self.polling = False
            end = self.session.clock() + .15
            self.pending = asyncio.create_task(self.after_poll(self.pending, value, self.epoch, end))
            return None
        self.polling = value == b"PING#"
        self.pending = asyncio.create_task(self.dispatch(value, self.epoch))
        if value == b"WHEEL,OFF#":
            self.disabling = self.pending
        return None

    async def disable_after(self, previous, ident):
        await previous
        if self.owns and self.ident == ident:
            await self.dispatch(b"WHEEL,OFF#", self.epoch)

    async def after_poll(self, poll, value, epoch, end):
        await poll
        if epoch != self.epoch or not self.owns:
            return
        if self.session.clock() > end:
            self.tx.send(rejected(value))
            return
        await self.dispatch(value, epoch)

    async def dispatch(self, value, epoch):
        try:
            if not self.owns or (epoch != self.epoch and value != b"WHEEL,OFF#"):
                return
            reply = await self.invoke("heartbeat")
            if reply["result"] != "OK" or not self.owns:
                raise ValueError("heartbeat")
            if epoch != self.epoch and value != b"WHEEL,OFF#":
                return
            self.control.session = self.session.clock() + SESSION_SECONDS
            sync = reply["data"]["sync"]
            if value == b"PING#":
                response = await self.invoke("executeCommand", device="車体", command="状態を取得", params={})
                if response["result"] != "OK":
                    raise ValueError("status")
                if self.owns:
                    self.tx.send(bluetooth_frame(response["data"], self.control.sonar is not None))
                    self.report_echo(response["data"]["オウム返し"])
                    if self.speaker_action:
                        result = await self.invoke("getActionStatus", device="スピーカー", action=self.speaker_action)
                        state = (result.get("data") or {}).get("state")
                        if self.owns and state != "running":
                            self.speaker_action = None
                            self.tx.send(b"SPK,DONE#" if state == "completed" else b"SPK,NG#")
                return
            if epoch != self.epoch:
                return
            if value in WHEEL:
                params = {"有効": value == b"WHEEL,ON#"}
                result = await self.invoke("executeCommand", device="車体", command="タイヤを設定",
                                           params=params, sync=sync)
                if self.owns and (epoch == self.epoch or value == b"WHEEL,OFF#"):
                    ok = result["result"] == "OK" and result["data"] == params
                    self.tx.send(value if ok else b"WHEEL,NG#")
                return
            if value in MIC:
                if value == b"MIC,ON#":
                    result = await self.invoke("start", device="マイク", sync=sync)
                else:
                    result = await self.invoke("stop", device="マイク")
                if self.owns and epoch == self.epoch:
                    if result["result"] == "OK":
                        if value == b"MIC,OFF#":
                            self.report_echo(self.session.audio.echo_state)
                        self.tx.send(value)
                    else:
                        self.tx.send(b"MIC,NG#")
                return
            if value == SPEAKER_TEST:
                if self.speaker_action:
                    self.tx.send(b"SPK,NG#")
                    return
                result = await self.invoke("executeCommand", device="スピーカー", command="試験再生",
                                           params={"USB識別子": "1233:1719", "再生音量": 30}, sync=sync)
                if self.owns and epoch == self.epoch:
                    if result["result"] == "OK":
                        self.speaker_action = result["data"]["action"]
                        self.tx.send(b"SPK,START#")
                    else:
                        self.tx.send(b"SPK,NG#")
                return
            if value in (b"ECHO,ON#", b"ECHO,OFF#"):
                result = await self.invoke("executeCommand", device="スピーカー", command="オウム返しを設定",
                                           params={"有効": value == b"ECHO,ON#"}, sync=sync)
                if self.owns and epoch == self.epoch:
                    if result["result"] == "OK":
                        self.report_echo(self.session.audio.echo_state, force=True)
                    else:
                        self.tx.send(b"ECHO,NG#")
                return
            if value == b"INIT#":
                # 初期化は共通の init。操縦部リセットで消える BLE の通信状態だけを戻す。
                self.action = None
                result = await self.invoke("init", device="車体", sync=sync)
                if not self.owns or epoch != self.epoch:
                    return
                self.control.standard = True
                self.control.session = self.session.clock() + SESSION_SECONDS
                devices = (result.get("data") or {}).get("devices", {})
                ok = bool(devices) and all(item["result"] == "OK" for item in devices.values())
                self.tx.send(b"INIT,OK#" if ok else b"INIT,NG#")
                return
            hold = False
            angle = sonar_request(value)
            if angle is not None:
                result = await self.invoke("executeCommand", device="前方距離計", command="角度を指定",
                                           params={"角度": angle}, sync=sync)
            elif value in BT_KEEP:
                if not self.action:
                    self.tx.send(b"XB#")
                    return
                result = await self.invoke("renewAction", device="操縦部", action=self.action, sync=sync)
            else:
                params, hold = motion_request(value)
                result = await self.invoke("executeCommand", device="操縦部", command="操縦", params=params, sync=sync)
            if not self.owns or self.epoch != epoch:
                return
            if result["result"] == "OK":
                if value not in BT_KEEP:
                    self.action = result["data"]["action"] if hold else None
                self.tx.send(b"OK#")
            else:
                self.tx.send(BT_REPORT.get(self.session.blocked, b"XB#"))
        except Exception:
            self.disconnect()

    def tick(self):
        if self.ident and (not self.owns or self.session.robot and self.session.robot.closed):
            self.disconnect()
        elif self.action and self.control.direction is None:
            self.action = None
            self.tx.send(BT_REPORT.get(self.session.blocked, b"XT#"))

    def disconnect(self):
        self.challenge = None
        self.epoch += 1
        if self.owns:
            self.session.end()
        if self.ident or self.peer_path:
            self.session.bt_stop.set()
        if self.live:
            self.live.stop()
        if self.aligning and self.sweep is not asyncio.current_task() and not self.sweep.cancelling():
            self.sweep.cancel()

    async def close(self):
        self.disconnect()
        if self.pending:
            await asyncio.gather(self.pending, return_exceptions=True)
        if self.sweep:
            await asyncio.gather(self.sweep, return_exceptions=True)
        try:
            if self.app:
                await self.app.close()
        finally:
            if self.modules:
                await self.modules.close()


async def standby(session, cert, keys, log):
    args = SimpleNamespace(adapter="hci0", peer=None, pairing=True, drive=True, camera=True, lcd=False)
    rx = None

    def factory(*parts, **options):
        nonlocal rx
        rx = BluetoothRx(*parts, **options, session=session, cert=cert, keys=keys, log=log)
        return rx

    async def ready(bus, objects, owner):
        await enroll(bus, objects, owner, args, trace=lambda *_: None, notify_ready=lambda: log("BT listening"))
        log("BT bonded")
        # Windows の登録だけで利用を固定しない。制御認証がなければ待ち受け直す。
        deadline = session.clock() + BT_REGISTRATION_SECONDS
        while not session.bt_stop.is_set():
            if not rx.ident and session.clock() >= deadline:
                if rx.challenge:
                    log("BT registration timeout")
                return
            await asyncio.sleep(.1)

    await prepare(args)
    if session.bt_stop.is_set():
        return
    try:
        await run(args, session.control, None, on_ready=ready, rx_factory=factory, shutdown=session.bt_stop)
    finally:
        if rx is not None:
            await rx.close()
