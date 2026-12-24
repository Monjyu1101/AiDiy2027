"""小型 PieCar の手動操作。入出力と時刻を注入して実機なしで検証できる。"""
from dataclasses import dataclass
from math import isfinite
from time import monotonic

# 左右の車輪。既存の L/R はその場回転、T/U は内輪停止の左折・右折。
MOTION = {"F": (1, 1), "B": (-1, -1), "L": (-1, 1), "R": (1, -1),
          "T": (0, 1), "U": (1, 0)}
STANDARD = dict(zip("ABCDEF", ("F", "B", "T", "U", "L", "R")))
STEP_SECONDS = 0.20
SESSION_SECONDS = 1.5
REST_SECONDS = 0.15
HOLD_SECONDS = 1.95  # Allow time for the independent Pi watchdog tick.
MAX_PWM_PERCENT = 31  # 従来の高速 (0x4FFF) を超えない整数のデューティ比。
SENSOR_STOP = {"L": "ライン全点黒", "O": "前方2cm以内"}
BT_REPORT = {"通信期限切れ": b"XC#", "走行期限切れ": b"XT#", "走行中または休止中": b"XB#",
             "ライン全点黒": b"XL#", "前方2cm以内": b"XO#"}


def pwm_request(data):
    """BLE の方向に続く出力率は必ず10進2桁。"""
    return (len(data) == 5 and data[:1] in (b"G", b"P") and chr(data[1]) in STANDARD
            and data[-1:] == b"#" and data[2:4].isdigit() and 1 <= int(data[2:4]) <= MAX_PWM_PERCENT)


@dataclass(frozen=True)
class Reading:
    distance: float | None = None
    lines: str = "-----"  # 1=黒、0=白、-=取得不可
    age_ms: int | None = None  # 取得時刻が分かる距離測定のみ。BLE のフレーム形式は維持。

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
            self.motor.stop()
            self.direction, self.until, self.holding = None, None, False
            self.pwm_percent = 0
            self.rest = now + REST_SECONDS

    def monitor(self):
        """車体の停止判定。Direct と Bluetooth はそれぞれの通信側で応答を組み立てる。"""
        now = self.clock()
        if self.session is not None and now >= self.session:
            self.session = None
            self.standard = False
            self.halt(now)
            return "通信期限切れ"
        if self.direction is not None:
            reason = self.read().block(self.direction)
            if reason is not None or now >= self.until:
                self.halt(now)
                return SENSOR_STOP[reason] if reason else "走行期限切れ"
        return None

    def start_motion(self, direction, *, pwm_percent, seconds=None):
        """駆動を開始する。指定秒数がなければ長押しとし、どちらにも期限を設ける。"""
        if (direction not in MOTION
                or type(pwm_percent) is not int or not 1 <= pwm_percent <= MAX_PWM_PERCENT
                or (seconds is not None and (type(seconds) not in (int, float) or not 0 < seconds <= HOLD_SECONDS))):
            raise ValueError("invalid motor request")
        now = self.clock()
        if self.direction is not None or (self.rest is not None and now < self.rest):
            return "走行中または休止中"
        reason = self.read().block(direction)
        if reason is not None:
            return SENSOR_STOP[reason]
        self.direction = direction
        self.holding = seconds is None
        self.until = now + (HOLD_SECONDS if self.holding else seconds)
        try:
            self.motor.drive(*MOTION[direction], pwm_percent=pwm_percent)
            self.pwm_percent = pwm_percent
        except Exception:
            self.reset()
            raise
        return None

    def renew_motion(self):
        now = self.clock()
        if not self.holding or self.direction is None or now >= self.until:
            return False
        self.until = now + HOLD_SECONDS
        return True

    def tick(self):
        return BT_REPORT.get(self.monitor())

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
            return b"OK#" if self.renew_motion() else b"XB#"
        if data == b"V3#":
            if self.direction is not None:
                return b"XB#"
            self.standard = True
            return b"V3#"
        if not self.standard or not pwm_request(data):
            self.reset()
            return b"XE#"
        direction = STANDARD[chr(data[1])]
        seconds = None if data[:1] == b"G" else STEP_SECONDS
        reason = self.start_motion(direction, pwm_percent=int(data[2:4]), seconds=seconds)
        return BT_REPORT[reason] if reason else b"OK#"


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
