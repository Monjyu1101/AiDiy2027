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
        from gpiozero import DigitalInputDevice, OutputDevice

        self.clock = clock
        self.lock = Lock()
        self.triggered = self.rise = self.last = None
        self.ping_aborted = False
        with ExitStack() as scope:
            self.lines = [scope.enter_context(DigitalInputDevice(pin, pull_up=False)) for pin in LINE_GPIO]
            self.trig = scope.enter_context(OutputDevice(20, initial_value=False))
            self.echo = scope.enter_context(DigitalInputDevice(21, pull_up=False))
            self.echo.when_activated = self._rise
            self.echo.when_deactivated = self._fall
            self.cleanup = scope.pop_all()

    def _rise(self):
        with self.lock:
            now = self.clock()
            if not self.ping_aborted and self.triggered is not None and now - self.triggered <= ECHO_WINDOW:
                self.rise = now

    def _fall(self):
        with self.lock:
            now = self.clock()
            if self.rise is not None and now - self.triggered <= ECHO_WINDOW:
                distance = cm_from_pulse(now - self.rise)
                self.last = (now, distance) if distance is not None else None
            self.rise = None

    def update(self):
        now = self.clock()
        with self.lock:
            if self.triggered is not None and now - self.triggered < PING_EVERY:
                return
            # 直前の測定に応答がなければ古い値を次回へ持ち越さない。
            if self.last is not None and self.triggered is not None and self.last[0] < self.triggered:
                self.last = None
            self.triggered, self.rise = now, None
            self.ping_aborted = False
        try:
            self.trig.on()
            try:
                sleep(0.00001)
            finally:
                self.trig.off()
        except OSError:
            with self.lock:
                self.last = None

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
        return Reading(distance, "".join(lines), round(age * 1000) if fresh else None)

    def reset_distance(self):
        with self.lock:
            # 中断したパルスの応答は無視し、次の測定までの間隔は維持する。
            self.rise = self.last = None
            self.ping_aborted = True
            self.trig.off()

    def close(self):
        self.cleanup.close()
