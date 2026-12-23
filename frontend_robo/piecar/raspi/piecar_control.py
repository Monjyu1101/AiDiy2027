"""小型 PieCar の手動操作。入出力と時刻を注入して実機なしで検証できる。"""
from dataclasses import dataclass
from math import isfinite
from time import monotonic

from piecar_motor import OsoyooV4

# 左右の車輪。既存の L/R はその場回転、T/U は内輪停止の左折・右折。
MOTION = {"F": (1, 1), "B": (-1, -1), "L": (-1, 1), "R": (1, -1),
          "T": (0, 1), "U": (1, 0)}
STANDARD = dict(zip("ABCDEF", ("F", "B", "T", "U", "L", "R")))
STEP_SECONDS = 0.25
STANDARD_STEP_SECONDS = 0.20
SESSION_SECONDS = 1.5
REST_SECONDS = 0.15
HOLD_SECONDS = 1.95  # Allow time for the independent Pi watchdog tick.
MAX_PWM_PERCENT = 31  # 従来の高速 (0x4FFF) を超えない整数のデューティ比。


def pwm_request(data):
    """標準方向の後ろに10進2桁の出力率。従来の1桁の速度段階とは区別する。"""
    return (len(data) == 5 and data[:1] in (b"G", b"P") and chr(data[1]) in STANDARD
            and data[-1:] == b"#" and data[2:4].isdigit() and 1 <= int(data[2:4]) <= MAX_PWM_PERCENT)


@dataclass(frozen=True)
class Reading:
    distance: float | None = None
    lines: str = "-----"  # 1=黒、0=白、-=取得不可

    def block(self, direction):
        if self.lines == "11111":
            return "L"
        if direction != "B" and self.valid_distance and self.distance <= 2.0:
            return "O"
        return None

    @property
    def valid_distance(self):
        return self.distance is not None and isfinite(self.distance) and self.distance > 0

    def frame(self):
        distance = f"{self.distance:.2f}" if self.valid_distance else "--"
        return f"S{distance},{self.lines}#".encode("ascii")


class Control:
    def __init__(self, motor, read=Reading, clock=monotonic):
        self.motor, self.read, self.clock = motor, read, clock
        self.reset()

    def reset(self):
        self.session = self.until = self.rest = None
        self.direction = None
        self.pwm_percent = 0
        self.standard = self.holding = False
        self.motor.stop()

    def halt(self, now):
        if self.direction is not None:
            self.direction, self.until, self.holding = None, None, False
            self.pwm_percent = 0
            self.rest = now + REST_SECONDS
            self.motor.stop()

    def tick(self):
        now = self.clock()
        if self.session is not None and now >= self.session:
            self.session = None
            self.standard = False
            self.halt(now)
            return b"XC#"
        if self.direction is not None:
            reason = self.read().block(self.direction)
            if reason is not None or now >= self.until:
                self.halt(now)
                return f"X{reason or 'T'}#".encode("ascii")
        return None

    def receive(self, data, notify=None):
        now = self.clock()
        report = self.tick()
        if report is not None and notify is not None:
            notify(report)
        if data == b"0#" or (self.standard and data == b"N#"):
            self.halt(now)
            return b"OK#"
        if data == b"?#":
            self.halt(now)
            self.session = now + SESSION_SECONDS
            self.standard = False
            return b"PC1#"
        if self.session is None:
            return b"XC#"
        if data == b"H#":
            self.session = now + SESSION_SECONDS
            return self.read().frame()
        if data == b"R#" and self.standard:
            if not self.holding or self.direction is None:
                return b"XB#"
            self.until = now + HOLD_SECONDS
            return b"OK#"
        if data == b"V3#":
            if self.direction is not None:
                return b"XB#"
            self.standard = True
            return b"V3#"
        table = STANDARD if self.standard else MOTION
        speeds = b"123" if self.standard else b"1"
        hold = self.standard and data[:1] == b"G"
        percent = self.standard and pwm_request(data)
        if not percent and (len(data) != 4 or (data[:1] != b"P" and not hold) or data[3:] != b"#"
                            or data[2] not in speeds or chr(data[1]) not in table):
            self.reset()
            return b"XE#"
        # 走行中の連打・逆転・休止中の予約を受け付けない。
        if self.direction is not None or (self.rest is not None and now < self.rest):
            return b"XB#"
        code = chr(data[1])
        direction = STANDARD[code] if self.standard else code
        speed = int(data[2:-1])
        reason = self.read().block(direction)
        if reason is not None:
            return f"X{reason}#".encode("ascii")
        duration = HOLD_SECONDS if hold else STANDARD_STEP_SECONDS if self.standard else STEP_SECONDS
        self.direction, self.until, self.holding = direction, now + duration, hold
        try:
            if percent:
                self.motor.drive(*MOTION[direction], pwm_percent=speed)
                self.pwm_percent = speed
            else:
                self.motor.drive(*MOTION[direction], speed=speed)
                self.pwm_percent = round(OsoyooV4.DUTY[speed] * 100 / 65535)
        except Exception:
            self.reset()
            raise
        return b"OK#"


class MockMotor:
    def __init__(self):
        self.motion = (0, 0)

    def drive(self, left, right, *, speed=1, pwm_percent=None):
        self.motion = left, right
        self.speed = speed
        self.pwm_percent = pwm_percent

    def stop(self):
        self.motion = (0, 0)
        self.speed = 0
        self.pwm_percent = None

    close = stop
