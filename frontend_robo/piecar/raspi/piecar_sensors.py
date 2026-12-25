"""V4.0 センサーを別々に測定する。取得不可は他方の有効値に影響しない。"""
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
        from gpiozero import DigitalInputDevice, InputDevice, OutputDevice

        self.clock = clock
        self.lock = Lock()
        self.triggered = self.start_tick = self.rise = self.last = None
        with ExitStack() as scope:
            self.lines = [scope.enter_context(DigitalInputDevice(pin, pull_up=False)) for pin in LINE_GPIO]
            self.trig = scope.enter_context(OutputDevice(20, initial_value=False))
            self.echo = scope.enter_context(InputDevice(21, pull_up=False))
            self.echo.pin.bounce = None
            self.echo.pin.edges = "both"
            self.echo.pin.when_changed = self._echo_changed
            self.cleanup = scope.pop_all()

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
                    self.last = (self.triggered + elapsed, distance, width * 1_000_000)
            # 1 回の送信に 1 組。二重の立ち上がりや不完全な応答もここで打ち切る。
            self.start_tick = self.rise = None

    def update(self):
        now = self.clock()
        with self.lock:
            if self.triggered is not None and now - self.triggered < PING_EVERY:
                return
            # 直前の測定に応答がなければ古い値を次回へ持ち越さない。
            if self.last is not None and self.triggered is not None and self.last[0] < self.triggered:
                self.last = None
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
                self.start_tick = self.rise = self.last = None

    def read(self):
        lines = []
        for pin in self.lines:
            try:
                lines.append("0" if pin.is_active else "1")
            except OSError:
                lines.append("-")
        with self.lock:
            age = self.clock() - self.last[0] if self.last is not None else None
            fresh = age is not None and 0 <= age <= STALE
            distance = self.last[1] if fresh else None
            echo_us = self.last[2] if fresh and len(self.last) == 3 else None
        return Reading(distance, "".join(lines), round(age * 1000) if fresh else None, echo_us)

    def reset_distance(self):
        with self.lock:
            # 中断したパルスの応答は無視し、次の測定までの間隔は維持する。
            self.start_tick = self.rise = self.last = None
            self.trig.off()

    def close(self):
        self.cleanup.close()
