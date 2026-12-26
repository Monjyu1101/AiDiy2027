"""V4.0 センサーを別々に測定する。取得不可は他方の有効値に影響しない。"""
from collections import Counter, deque
from contextlib import ExitStack
from threading import Lock
from time import monotonic, sleep

from piecar_control import Reading

LINE_GPIO = (5, 6, 13, 19, 26)
ECHO_WINDOW = 0.030
PING_EVERY = 0.080
STALE = 0.250


def cm_from_pulse(seconds):
    return seconds * 17150 if 0 < seconds <= ECHO_WINDOW else None


class OsoyooSensors:
    def __init__(self, clock=monotonic):
        from gpiozero import InputDevice, OutputDevice

        self.clock = clock
        self.lock = Lock()
        self.stats = Counter()
        self.next_report = clock() + 10
        self.triggered = self.start_tick = self.rise = None
        # GPIO の一送信につき一件。状態取得と表示の周期では履歴を進めない。
        self.echoes = deque(maxlen=5)
        with ExitStack() as scope:
            # ラインは要求時だけ読む。待機中も変化通知が発生するイベント監視は使わない。
            self.lines = [scope.enter_context(InputDevice(pin, pull_up=False)) for pin in LINE_GPIO]
            self.trig = scope.enter_context(OutputDevice(20, initial_value=False))
            self.echo = scope.enter_context(InputDevice(21, pull_up=False))
            self.echo.pin.bounce = None
            self.echo.pin.edges = "both"
            self.echo.pin.when_changed = self._echo_changed
            self.cleanup = scope.pop_all()

    def _record(self, at, width=None):
        if self.echoes and at - self.echoes[-1][0] > STALE:
            self.echoes.clear()
        self.echoes.append((at, width))

    def _echo_changed(self, ticks, level):
        # lgpio がまとめて通知した場合も、信号の幅は GPIO の時刻同士で測る。
        with self.lock:
            if self.start_tick is None:
                return
            diff = self.echo.pin_factory.ticks_diff
            elapsed = diff(ticks, self.start_tick)
            if not 0 <= elapsed <= ECHO_WINDOW:
                return
            if level == 1 and self.rise is None:
                self.rise = ticks
                return
            if level == 0 and self.rise is not None:
                width = diff(ticks, self.rise)
                distance = cm_from_pulse(width)
                # 遅延した通知の受信時刻で測定の有効期間を延ばさない。
                if distance is not None:
                    self._record(self.triggered + elapsed, width * 1_000_000)
                    self.stats["正常"] += 1
                else:
                    self._record(self.triggered + elapsed)
                    self.stats["幅異常"] += 1
            else:
                self._record(self.triggered + elapsed)
                self.stats["エッジ不整合"] += 1
            # 1 回の送信に 1 組。二重の立ち上がりや不完全な応答もここで打ち切る。
            self.start_tick = self.rise = None

    def update(self):
        now = self.clock()
        with self.lock:
            if self.triggered is not None and now - self.triggered < PING_EVERY:
                return
            # 診断用の集計。反射が始まらない場合と、終了が窓内に届かない場合を分ける。
            if self.start_tick is not None:
                self.stats["立上りなし" if self.rise is None else "立下りなし"] += 1
                self._record(self.triggered + ECHO_WINDOW)
            self.triggered, self.rise = now, None
            self.start_tick = self.echo.pin_factory.ticks()
        try:
            self.trig.on()
            try:
                sleep(0.00001)
            finally:
                self.trig.off()
        except OSError:
            with self.lock:
                if self.start_tick is not None:
                    self._record(now)
                self.start_tick = self.rise = None
                self.stats["送信失敗"] += 1

    def report(self, history):
        now = self.clock()
        if now < self.next_report:
            return
        self.next_report = now + 10
        with self.lock:
            counts, self.stats = self.stats, Counter()
        if counts:
            history.event("前方距離計", "測定集計", **counts)

    def read(self, *, lines_enabled=True):
        lines = []
        for pin in self.lines if lines_enabled else ():
            try:
                lines.append("0" if pin.is_active else "1")
            except OSError:
                lines.append("-")
        bits = "".join(lines) if lines_enabled else "-----"
        with self.lock:
            now = self.clock()
            events = tuple(self.echoes) if self.echoes and 0 <= now - self.echoes[-1][0] <= STALE else ()
        # 固定側の近接判定には最新の有効パルスを使う。平均は前方距離計の部品だけが計算する。
        last = next(((at, us) for at, us in reversed(events) if us is not None), None)
        widths = tuple(us for _, us in events)
        if last is None:
            return Reading(None, bits, echoes=widths)
        at, us = last
        return Reading(cm_from_pulse(us / 1_000_000), bits, round((now - at) * 1000), us, widths)

    def reset_distance(self):
        with self.lock:
            # 中断したパルスの応答は無視し、次の測定までの間隔は維持する。
            self.start_tick = self.rise = None
            self.echoes.clear()
            self.trig.off()

    def close(self):
        self.cleanup.close()
