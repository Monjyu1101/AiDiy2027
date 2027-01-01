"""小型 PieCar の手動操作。入出力と時刻を注入して実機なしで検証できる。"""
from dataclasses import dataclass
from math import ceil, isfinite, nextafter
import re
from time import monotonic
from piecar_history import History

# 左右の車輪。既存の L/R はその場回転、T/U は内輪停止の左折・右折。
MOTION = {"F": (1, 1), "B": (-1, -1), "L": (-1, 1), "R": (1, -1),
          "T": (0, 1), "U": (1, 0)}
BT_DIRECTION = {b"B": "B", b"L": "T", b"R": "U", b"SL": "L", b"SR": "R"}
BT_PERCENT = rb"(0[1-9]|[1-9][0-9]|100)"
BT_MOTION = re.compile(rb"(STEP,)?(?:F," + BT_PERCENT + rb"|(S[LR]|[BLR]))," + BT_PERCENT + rb"#")
STEP_SECONDS = 0.20
SESSION_SECONDS = 1.5
REST_SECONDS = 0.15
HOLD_SECONDS = 1.95  # Allow time for the independent Pi watchdog tick.
MAX_PWM_PERCENT = 100  # 車体内・通信上の推力指令の上限。
CRAWL_PERCENT = 15  # 推力指令。PWM への変換はハードウェア出力時だけ。
LOW_PERCENT = 25
CRAWL_DISTANCE_CM = 20
BT_KEEP = {b"KEEP#": MAX_PWM_PERCENT,
           b"KEEP,%02d#" % CRAWL_PERCENT: CRAWL_PERCENT,
           b"KEEP,%02d#" % LOW_PERCENT: LOW_PERCENT}
MAX_TURN_ANGLE = 30
INVALID_LINES = "床面センサーの形式が不正です"
BT_REPORT = {"通信期限切れ": b"XC#", "操縦期限切れ": b"XT#", "操縦中または休止中": b"XB#",
             INVALID_LINES: b"XB#"}


def sonar_request(data):
    """BT の短い表現も、共通の絶対角度指定と同じ範囲に制限する。"""
    if (len(data) == 5 and data[:2] in (b"J+", b"J-") and data[2:4].isdigit()
            and data[-1:] == b"#" and abs(int(data[1:4])) <= MAX_TURN_ANGLE):
        return int(data[1:4])
    return None


def motion_request(data):
    """BT の前進は右、左の順。両 BT 経路で共通の操縦パラメーターに戻す。"""
    match = BT_MOTION.fullmatch(data)
    if not match:
        return None
    step, forward_right, direction, power = match.groups()
    if forward_right is not None:
        left, right = int(power), int(forward_right)
    else:
        left, right = (sign * int(power) for sign in MOTION[BT_DIRECTION[direction]])
    params = dict(左輪推力=left / 100, 右輪推力=right / 100, 操縦秒数=STEP_SECONDS if step else HOLD_SECONDS)
    return params, step is None


def peak_percent(left, right):
    # 0.28 * 100 などで整数を 1 ULP だけ超えた値を切り上げない。車輪出力は変えない。
    return ceil(nextafter(max(abs(left), abs(right)), 0.0))


def steering_angle(left, right):
    """直進は正面、片輪停止・逆回転は最大角。緩いカーブは内外輪の推力比に比例。"""
    if left == right:
        return 0
    difference = min(1., abs(left - right) / max(abs(left), abs(right)))
    # 推力を小数に変換したときの丸め誤差を除いて、0.5度を切り上げる。
    degrees = max(1, int(round(MAX_TURN_ANGLE * difference, 10) + .5))
    return -degrees if left < right else degrees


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
    def valid_lines(self):
        # 欠測は "-" で報告する。5 点の形式そのものが壊れた場合とは区別する。
        return isinstance(self.lines, str) and len(self.lines) == 5 and all(bit in "01-" for bit in self.lines)

    @property
    def slow_reason(self):
        if not self.valid_distance:
            return "距離未取得"
        if "1" in self.lines:
            return "ライン検出"
        if self.distance <= CRAWL_DISTANCE_CM:
            return "前方接近"
        if "-" in self.lines:
            return "ライン未取得"
        return None

    @property
    def slow(self):
        return self.slow_reason is not None

    @property
    def valid_distance(self):
        return self.distance is not None and isfinite(self.distance) and self.distance > 0

    def frame(self):
        # 液晶・部品の内部形式は変更しない。
        distance = f"{self.distance:.2f}" if self.valid_distance else "--"
        return f"S{distance},{self.lines}#".encode("ascii")

    def bluetooth_frame(self, angle="---"):
        distance = f"{self.distance:.2f}" if self.valid_distance else "--"
        return f"S,{distance},{self.lines},{angle}#".encode("ascii")


class Control:
    def __init__(self, motor, read=Reading, clock=monotonic):
        self.motor, self.read, self.clock = motor, read, clock
        self.wheels_enabled = True
        self.devices = self.sonar = None
        self.history = History(clock=clock)
        self.reset()

    def set_wheels(self, enabled):
        if type(enabled) is not bool:
            raise ValueError("invalid wheel setting")
        if not enabled:
            # 駆動中も補正待ちも直ちに停止。オンに戻しても同じ動作は再始動させない。
            self.output_live = self.wheels_enabled = False
            self.motor.stop()
        self.wheels_enabled = enabled
        self.history.event("操縦部", "タイヤオン" if enabled else "タイヤオフ")

    def reset(self):
        self.output_live = False
        active = getattr(self, "direction", None)
        self.session = self.until = self.rest = None
        self.image_at = None
        self.hold_limit = MAX_PWM_PERCENT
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
            self.history.event("操縦部", "停止", 理由="接続解除・初期化")

    def halt(self, now, reason="停止指令"):
        if self.direction is not None:
            self.output_live = False
            self.motor.stop()
            self.direction, self.until, self.holding = None, None, False
            self.pwm_percent = 0
            self.wheel_outputs = (0, 0)
            self.thrust = None
            self.duration = None
            self.rest = now + REST_SECONDS
            if self.sonar:
                self.sonar.stopped(now)
            self.history.event("操縦部", "停止", 理由=reason)

    @property
    def can_steer(self):
        return not self.sonar or self.sonar.angle == 0 or self.sonar.following

    @property
    def can_measure(self):
        # 角度の変更中も測距する。中断で向きが分からなくなったときだけ復帰を待つ。
        return not self.sonar or self.sonar.angle is not None or self.sonar.moving

    def _steer(self, angle):
        pan = self.sonar
        previous = pan.target if pan.moving else pan.angle
        pan.start(angle, follow=True)
        if previous != angle:
            self.history.event("前方距離計", "操縦連動", 角度=angle)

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
        pan = self.sonar
        if pan and pan.following:
            # 操縦連動は車体の時計で監視する。端末側のタイマーや停止後の再送に頼らない。
            if pan.moving:
                pan.poll()
            if self.direction is None and pan.return_at is not None and now >= pan.return_at:
                self._steer(0)
        elif self.devices and pan and pan.moving:
            pan.poll()  # BT 専用版の手動操作。共通版の手動操作は Robot の動作として監視。
        if self.direction is not None:
            reading = self.read()
            if now >= self.until:
                self.halt(now, "操縦期限切れ")
                return "操縦期限切れ"
            if not reading.valid_lines:
                self.halt(now, INVALID_LINES)
                return INVALID_LINES
            # 同じ動作の期限と左右比は変えない。押し直すまで上げない。
            try:
                limit = min(self.hold_limit, self.speed_limit(reading))
                if self.pwm_percent > limit:
                    pair = self.slow_pair(self.wheel_outputs, limit)
                    if self.output_live:
                        self.motor.drive_pair(*pair)
                    self.wheel_outputs = pair
                    self.pwm_percent = limit
                    self.history.event("操縦部", "減速", 左輪出力率=pair[0], 右輪出力率=pair[1],
                                       理由=reading.slow_reason or "映像遅延")
                elif self.output_live:
                    self.motor.poll()
            except Exception:
                self.reset()
                raise
        return None

    def speed_limit(self, reading):
        age = self.clock() - self.image_at if self.image_at is not None else 0
        if reading.slow or age >= 1:
            return CRAWL_PERCENT
        return LOW_PERCENT if age >= .65 else MAX_PWM_PERCENT

    @staticmethod
    def slow_pair(pair, limit=CRAWL_PERCENT):
        largest = max(map(abs, pair))
        if largest <= limit:
            return pair
        return tuple((value / largest) * limit for value in pair)

    def start_motion(self, direction, *, pwm_percent, seconds=None, thrust=None):
        """駆動を開始する。指定秒数がなければ長押しとし、どちらにも期限を設ける。"""
        if (direction not in MOTION
                or thrust is not None and (seconds is None or thrust_direction(thrust) != direction)
                or type(pwm_percent) is not int or not 1 <= pwm_percent <= MAX_PWM_PERCENT
                or (seconds is not None and (type(seconds) not in (int, float) or not 0 < seconds <= HOLD_SECONDS))):
            raise ValueError("invalid motor request")
        now = self.clock()
        if self.direction is not None or (self.rest is not None and now < self.rest):
            return "操縦中または休止中"
        reading = self.read()
        if not reading.valid_lines:
            return INVALID_LINES
        if not self.can_steer:
            return "操縦中または休止中"
        self.direction = direction
        self.hold_limit = MAX_PWM_PERCENT
        self.output_live = self.wheels_enabled
        self.holding = seconds is None
        self.duration = HOLD_SECONDS if self.holding else seconds
        self.until = now + self.duration
        try:
            angle = steering_angle(*(thrust or MOTION[direction]))
            # 正面への復帰待ちでも次の操作を受け付ける。横向きの距離で高速発進しない。
            limit = CRAWL_PERCENT if self.sonar and self.sonar.angle != 0 else self.speed_limit(reading)
            if thrust is None:
                wheels = MOTION[direction]
                pwm_percent = min(pwm_percent, limit)
                if self.output_live:
                    self.motor.drive(*wheels, pwm_percent=pwm_percent)
                self.wheel_outputs = tuple(sign * pwm_percent for sign in wheels)
            else:
                # 共通の上限を掛けることで、アプリの制限下でも両輪の比を保つ。
                self.wheel_outputs = tuple(value * pwm_percent for value in thrust)
                self.wheel_outputs = self.slow_pair(self.wheel_outputs, limit)
                if self.output_live:
                    self.motor.drive_pair(*self.wheel_outputs)
                self.thrust = thrust
            self.pwm_percent = peak_percent(*self.wheel_outputs)
            self.history.event("操縦部", "操縦開始" if self.output_live else "操縦指令のみ",
                               左輪出力率=self.wheel_outputs[0], 右輪出力率=self.wheel_outputs[1],
                               操縦秒数=self.duration)
            if self.sonar and (angle or self.sonar.following):
                self._steer(angle)
        except Exception:
            self.reset()
            raise
        return None

    def limit_hold(self, data):
        if self.direction:
            self.hold_limit = min(self.hold_limit, BT_KEEP[data])
        return b"KEEP#"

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
        if self.standard and data in BT_KEEP:
            data = self.limit_hold(data) if self.holding else b"KEEP#"
        now = self.clock()
        report = self.tick()
        if report is not None and notify is not None:
            notify(report)
        if data == b"STOP#" or (self.standard and data == b"END#"):
            self.halt(now)
            if self.sonar and (data == b"END#" or not self.sonar.following):
                self.sonar.cancel()
            return b"OK#"
        if data == b"?#":
            self.halt(now)
            self.session = now + SESSION_SECONDS
            self.standard = False
            return b"PC1#"
        if self.session is None:
            return b"XC#"
        if data == b"PING#":
            self.session = now + SESSION_SECONDS
            return self.devices.telemetry() if self.devices else self.read().bluetooth_frame()
        if data == b"KEEP#" and self.standard:
            return b"OK#" if self.holding and self.renew_motion() else b"XB#"
        if data == b"V4#":
            if self.direction is not None:
                return b"XB#"
            self.standard = True
            return b"V4#"
        if self.standard and data in (b"WHEEL,ON#", b"WHEEL,OFF#"):
            self.set_wheels(data == b"WHEEL,ON#")
            return data
        angle = sonar_request(data)
        if angle is not None and self.standard and self.devices and self.sonar:
            if self.direction is not None or self.sonar.moving or self.sonar.angle is None and angle:
                return b"XB#"
            self.devices.point(angle)
            return b"OK#"
        request = motion_request(data)
        if not self.standard or request is None:
            self.reset()
            return b"XE#"
        params, hold = request
        if self.devices:
            thrust, duration, limit = self.devices.drive(params)
        else:
            thrust = params["左輪推力"], params["右輪推力"]
            duration, limit = params["操縦秒数"], MAX_PWM_PERCENT
        reason = self.start_motion(thrust_direction(thrust), pwm_percent=limit, seconds=duration, thrust=thrust)
        if reason is None:
            self.holding = hold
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
        self.pwm_percent = peak_percent(left, right)
        self.speed = None

    def poll(self):
        pass

    def stop(self):
        self.motion = (0, 0)
        self.speed = 0
        self.pwm_percent = None

    close = stop
