"""小型 PieCar の手動操作。入出力と時刻を注入して実機なしで検証できる。"""
from dataclasses import dataclass
from math import ceil, isfinite
from time import monotonic
from piecar_history import History

# 左右の車輪。既存の L/R はその場回転、T/U は内輪停止の左折・右折。
MOTION = {"F": (1, 1), "B": (-1, -1), "L": (-1, 1), "R": (1, -1),
          "T": (0, 1), "U": (1, 0)}
STANDARD = dict(zip("ABCDEF", ("F", "B", "T", "U", "L", "R")))
STEP_SECONDS = 0.20
SESSION_SECONDS = 1.5
REST_SECONDS = 0.15
HOLD_SECONDS = 1.95  # Allow time for the independent Pi watchdog tick.
MAX_PWM_PERCENT = 100  # 推力 1.0 で PWM を連続オン。
CRAWL_PERCENT = 20
SENSOR_STOP = {"O": "前方2cm以内"}
BT_REPORT = {"通信期限切れ": b"XC#", "走行期限切れ": b"XT#", "走行中または休止中": b"XB#",
             "測定値の欠落": b"XB#", "前方2cm以内": b"XO#"}


def sonar_request(data):
    """BT の短い表現も、共通の絶対角度指定と同じ範囲に制限する。"""
    if (len(data) == 5 and data[:2] in (b"J+", b"J-") and data[2:4].isdigit()
            and data[-1:] == b"#" and abs(int(data[1:4])) <= 45):
        return int(data[1:4])
    return None


def pwm_request(data):
    """BLE の方向に続く出力率は 01～99 または 100。"""
    return (len(data) in (5, 6) and data[:1] in (b"G", b"P") and chr(data[1]) in STANDARD
            and data[-1:] == b"#"
            and (data[2:-1] == b"100" or len(data) == 5 and data[2:4].isdigit() and int(data[2:4]) > 0))


def thrust_direction(thrust):
    """左右の符号と差から表示・停止判定用の方向を求める。停止は独立した命令。"""
    if (type(thrust) is not tuple or len(thrust) != 2
            or any(type(v) not in (int, float) or not -1 <= v <= 1 for v in thrust) or not any(thrust)):
        raise ValueError("invalid wheel thrust")
    left, right = thrust
    if max(thrust) <= 0:
        return "B"
    if min(thrust) < 0:
        return "L" if left < 0 else "R"
    return "F" if left == right else "T" if left < right else "U"


@dataclass(frozen=True)
class Reading:
    distance: float | None = None
    lines: str = "-----"  # 1=黒、0=白、-=取得不可
    age_ms: int | None = None  # 取得時刻が分かる距離測定のみ。BLE のフレーム形式は維持。
    echo_us: float | None = None  # GPIO で測定したパルス幅。未測定時は推定しない。

    echoes: tuple[float | None, ...] = ()  # 完了順の直近5回。欠測は None。

    @property
    def slow(self):
        return not self.valid_distance or "1" in self.lines

    def block(self, direction):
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
        self.devices = self.sonar = None
        self.history = History(clock=clock)
        self.reset()

    def reset(self):
        active = getattr(self, "direction", None)
        self.session = self.until = self.rest = None
        self.direction = None
        self.pwm_percent = 0
        self.wheel_outputs = (0, 0)
        self.thrust = None
        self.duration = None
        self.standard = self.holding = False
        try:
            self.motor.stop()
        finally:
            if self.sonar:
                self.sonar.cancel()
        if active:
            self.history.event("走行部", "停止", 理由="接続解除・初期化")

    def halt(self, now, reason="停止指令"):
        if self.direction is not None:
            self.motor.stop()
            self.direction, self.until, self.holding = None, None, False
            self.pwm_percent = 0
            self.wheel_outputs = (0, 0)
            self.thrust = None
            self.duration = None
            self.rest = now + REST_SECONDS
            self.history.event("走行部", "停止", 理由=reason)

    def monitor(self):
        """車体の停止判定。Direct と Bluetooth はそれぞれの通信側で応答を組み立てる。"""
        now = self.clock()
        if self.session is not None and now >= self.session:
            self.session = None
            self.standard = False
            if self.sonar:
                self.sonar.cancel()
            self.halt(now, "通信期限切れ")
            return "通信期限切れ"
        if self.devices and self.sonar and self.sonar.moving:
            self.sonar.poll()  # BT 専用版。Wi-Fi 版の両経路では共通 Robot が監視する。
        if self.direction is not None:
            reading = self.read()
            reason = reading.block(self.direction)
            if reason is not None or now >= self.until:
                cause = SENSOR_STOP[reason] if reason else "走行期限切れ"
                self.halt(now, cause)
                return cause
            # 同じ動作の期限と左右比は変えない。押し直すまで上げない。
            if reading.slow and self.pwm_percent > CRAWL_PERCENT:
                pair = self.slow_pair(self.wheel_outputs)
                try:
                    self.motor.drive_pair(*pair)
                except Exception:
                    self.reset()
                    raise
                self.wheel_outputs = pair
                self.pwm_percent = CRAWL_PERCENT
                self.history.event("走行部", "減速", 左輪出力率=pair[0], 右輪出力率=pair[1],
                                   理由="距離未取得" if not reading.valid_distance else "ライン検出")
        return None

    @staticmethod
    def slow_pair(pair):
        largest = max(map(abs, pair))
        if largest <= CRAWL_PERCENT:
            return pair
        return tuple((value / largest) * CRAWL_PERCENT for value in pair)

    def start_motion(self, direction, *, pwm_percent, seconds=None, thrust=None):
        """駆動を開始する。指定秒数がなければ長押しとし、どちらにも期限を設ける。"""
        if (direction not in MOTION
                or thrust is not None and (seconds is None or thrust_direction(thrust) != direction)
                or type(pwm_percent) is not int or not 1 <= pwm_percent <= MAX_PWM_PERCENT
                or (seconds is not None and (type(seconds) not in (int, float) or not 0 < seconds <= HOLD_SECONDS))):
            raise ValueError("invalid motor request")
        now = self.clock()
        if self.direction is not None or (self.rest is not None and now < self.rest):
            return "走行中または休止中"
        reading = self.read()
        if self.sonar and self.sonar.angle != 0:
            return "走行中または休止中"
        reason = reading.block(direction)
        if reason is not None:
            return SENSOR_STOP[reason]
        self.direction = direction
        self.holding = seconds is None
        self.duration = HOLD_SECONDS if self.holding else seconds
        self.until = now + self.duration
        try:
            if thrust is None:
                wheels = MOTION[direction]
                if reading.slow:
                    pwm_percent = min(pwm_percent, CRAWL_PERCENT)
                self.motor.drive(*wheels, pwm_percent=pwm_percent)
                self.wheel_outputs = tuple(sign * pwm_percent for sign in wheels)
            else:
                # 共通の上限を掛けることで、アプリの制限下でも両輪の比を保つ。
                self.wheel_outputs = tuple(value * pwm_percent for value in thrust)
                if reading.slow:
                    self.wheel_outputs = self.slow_pair(self.wheel_outputs)
                self.motor.drive_pair(*self.wheel_outputs)
                self.thrust = thrust
            self.pwm_percent = ceil(max(map(abs, self.wheel_outputs)))
            self.history.event("走行部", "走行開始", 左輪出力率=self.wheel_outputs[0], 右輪出力率=self.wheel_outputs[1],
                               走行秒数=self.duration)
        except Exception:
            self.reset()
            raise
        return None

    def renew_motion(self):
        now = self.clock()
        if (not self.holding and self.thrust is None) or self.direction is None or now >= self.until:
            return False
        self.holding = True
        self.until = now + self.duration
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
            if self.sonar:
                self.sonar.cancel()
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
            return self.devices.telemetry() if self.devices else self.read().frame()
        if data == b"R#" and self.standard:
            return b"OK#" if self.holding and self.renew_motion() else b"XB#"
        if data == b"V3#":
            if self.direction is not None:
                return b"XB#"
            self.standard = True
            return b"V3#"
        angle = sonar_request(data)
        if angle is not None and self.standard and self.devices and self.sonar:
            if self.direction is not None or self.sonar.moving or self.sonar.angle is None and angle:
                return b"XB#"
            self.devices.point(angle)
            return b"OK#"
        if not self.standard or not pwm_request(data):
            self.reset()
            return b"XE#"
        direction = STANDARD[chr(data[1])]
        seconds = None if data[:1] == b"G" else STEP_SECONDS
        percent = int(data[2:-1])
        if self.devices:
            thrust, duration, limit = self.devices.drive(direction, percent, seconds)
            reason = self.start_motion(direction, pwm_percent=limit, seconds=duration, thrust=thrust)
            if reason is None:
                self.holding = seconds is None
        else:
            reason = self.start_motion(direction, pwm_percent=percent, seconds=seconds)
        return BT_REPORT[reason] if reason else b"OK#"


class MockMotor:
    def __init__(self):
        self.motion = (0, 0)

    def drive(self, left, right, *, speed=1, pwm_percent=None):
        self.motion = left, right
        self.speed = speed
        self.pwm_percent = pwm_percent

    def drive_pair(self, left, right):
        self.motion = tuple((v > 0) - (v < 0) for v in (left, right))
        self.pwm_percent = ceil(max(abs(left), abs(right)))
        self.speed = None

    def stop(self):
        self.motion = (0, 0)
        self.speed = 0
        self.pwm_percent = None

    close = stop
