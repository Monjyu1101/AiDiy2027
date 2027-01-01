"""OSOYOO V4.0 Model X + PWM HAT V1.0 ドライバー。"""
import asyncio
from contextlib import ExitStack, contextmanager
from time import monotonic

from piecar_control import LOW_PERCENT, MAX_PWM_PERCENT, MAX_TURN_ANGLE


# BT と Wi-Fi の固定側で共有。OS 起動時だけ、低速で左回転・停止・右回転・停止。
BOOT_TURNS = ((-1, 1), (1, -1))
BOOT_PULSE = .080
BOOT_PAUSE = .150


async def connect_sonar(motor, sensors, sleep=asyncio.sleep):
    """認証済みの制御接続で一度だけ。Lesson 3 の超音波用 SG90、PWM15 / 50 Hz。"""
    motor.stop()
    channel = motor.pwm.channels[15]

    def pulse(us):
        channel.duty_cycle = round(us * 65535 / 20_000)

    # 呼び出し側は完了まで測距と操縦受付を休止。横向きの値や遅着エコーを持ち越さない。
    sensors.reset_distance()
    try:
        for us in (1650, 1350):  # 左、右
            pulse(us)
            await sleep(.35)
    finally:
        try:
            pulse(1500)  # 中断した場合も中央に戻してから PWM を切る。
            try:
                await sleep(.45)
            except asyncio.CancelledError:
                # ちょうど中央へ戻している途中の切断でも、このパルスは保持する。
                await sleep(.45)
                raise
        finally:
            channel.duty_cycle = 0
            sensors.reset_distance()


class SonarPan:
    """PWM15 の指令位置を追跡する。機械的な角度を読み返す機能はない。"""
    SETTLE = .45
    RETURN_DELAY = 2.0

    def __init__(self, motor, sensors, clock=monotonic):
        # 接続時に中央指令を完了した後に生成。模擬試験では入出力を省略できる。
        self.channel = motor.pwm.channels[15] if motor is not None else None
        self.sensors, self.clock = sensors, clock
        self.angle, self.target = 0, None
        self.pulsing = False
        self.following, self.return_at = False, None

    @property
    def moving(self):
        return self.target is not None

    def reset_distance(self):
        if self.sensors is not None:
            self.sensors.reset_distance()

    def stopped(self, now):
        # 停止の再送で復帰時刻を延ばさない。直進に切り替えて正面に戻る途中なら予約不要。
        if self.following and self.return_at is None and (self.target if self.moving else self.angle):
            self.return_at = now + self.RETURN_DELAY

    def start(self, angle, *, follow=False):
        # 操縦から次の操縦への切替時だけ、移動中の指令角を変更できる。
        redirect = follow and self.following
        if (type(angle) is not int or abs(angle) > MAX_TURN_ANGLE
                or not redirect and (self.moving or self.angle is None and angle != 0)):
            raise ValueError("測距サーボの角度または状態が不正です")
        self.following, self.return_at = follow, None
        if redirect and (self.target if self.moving else self.angle) == angle:
            return
        # 操縦連動中は GPIO の送受信を中断しない。手動の角度指定は定点測定に限定する。
        if not follow:
            self.reset_distance()
        self.target, self.angle = angle, None
        try:
            if self.channel is not None:
                # 接続時と同じ向き。左 -15° で 1650 µs、右 +15° で 1350 µs。
                self.pulsing = True
                self.channel.duty_cycle = round((1500 - 10 * angle) * 65535 / 20_000)
            self.until = self.clock() + self.SETTLE
        except Exception:
            self.cancel()
            raise

    def cancel(self):
        self.following, self.return_at = False, None
        if self.moving:
            self.target = None
            try:
                self._stop_pulse()
            finally:
                self.reset_distance()

    def _stop_pulse(self):
        if self.pulsing:
            self.channel.duty_cycle = 0
            self.pulsing = False

    def poll(self):
        if self.moving and self.clock() >= self.until:
            # PWM は従来どおり 450 ms で切り、測定の完了は非同期で確認する。
            self._stop_pulse()
            if self.following:
                if self.sensors is not None and not self.sensors.finish_turn(self.until):
                    return None
            else:
                self.reset_distance()
            target = self.target
            self.target = None
            self.angle = target
            if target == 0:
                self.following = False
            return {"角度": target}
        return None


# 50 Hz の 5 周期。指令が小さい輪だけ始動時に 30% 固定で駆動する。
START_SECONDS = .100
START_PERCENT = 30


def motor_duty(command, *, starting):
    """符号付き速度を PWM HAT の値に変換する。指令 0 は停止、向きは GPIO で決める。"""
    if command == 0:
        return 0
    percent = START_PERCENT if starting and abs(command) <= START_PERCENT else 10 + abs(command) * .9
    return round(percent * 65535 / 100)


class OsoyooV4:
    GPIO = (23, 24, 27, 22)
    PWM = (0, 1)
    SPEEDS = {1: LOW_PERCENT, 2: 40, 3: 80}

    def __init__(self, clock=monotonic):
        self.clock = clock
        import board
        import busio
        from adafruit_pca9685 import PCA9685
        from gpiozero import OutputDevice

        with ExitStack() as scope:
            bus = busio.I2C(board.SCL, board.SDA)
            scope.callback(bus.deinit)
            self.pwm = PCA9685(bus)
            scope.callback(self.pwm.deinit)
            self.pwm.frequency = 50
            for index in self.PWM:
                self.pwm.channels[index].duty_cycle = 0
            self.pins = [scope.enter_context(OutputDevice(pin, initial_value=False)) for pin in self.GPIO]
            scope.callback(self.stop)
            self.stop()
            self.cleanup = scope.pop_all()

    def stop(self):
        # 先に予約を消し、停止後の監視で再び出力しない。
        self.commands = (0, 0)
        self.start_until = [None, None]
        # 片側で書き込みが失敗しても残る全出力に停止を試みる。
        error = None
        for index in self.PWM:
            try:
                self.pwm.channels[index].duty_cycle = 0
            except Exception as exc:
                error = error or exc
        for pin in self.pins:
            try:
                pin.off()
            except Exception as exc:
                error = error or exc
        if error is not None:
            raise error

    def drive(self, left, right, *, speed=1, pwm_percent=None):
        # 起動確認は低速。通常の操縦と同じ変換を通す。
        value = self.SPEEDS.get(speed) if pwm_percent is None else pwm_percent
        if type(value) is not int or not 1 <= value <= MAX_PWM_PERCENT:
            self.stop()
            raise ValueError("モーター指令が範囲外です")
        self.drive_pair(left * value, right * value)

    def drive_pair(self, left, right):
        """各輪の停止からの始動・反転にだけ始動補正を掛ける。"""
        values = left, right
        try:
            # 左右とも検証し終えるまで、片側も駆動しない。
            if any(type(v) not in (int, float) or not abs(v) <= MAX_PWM_PERCENT for v in values):
                raise ValueError("モーター指令が範囲外です")
            now = self.clock()
            for i, (old, new) in enumerate(zip(self.commands, values)):
                # 減速は定常値へ直接切り替える。同じ指令の継続では始動期限を延ばさない。
                start = new != 0 and old * new <= 0
                until = now + START_SECONDS if start else self.start_until[i]
                starting = (0 < abs(new) <= START_PERCENT and (start or new == old)
                            and until is not None and now < until)
                duty = motor_duty(new, starting=starting)
                channel = self.pwm.channels[self.PWM[i]]
                if old and (start or new == 0):
                    channel.duty_cycle = 0
                    self.pins[2 * i + (old > 0)].off()
                if start:
                    self.pins[2 * i + (new > 0)].on()
                if new:
                    channel.duty_cycle = duty
                self.start_until[i] = until if starting else None
            self.commands = values
        except Exception:
            self.stop()
            raise

    def poll(self):
        """BT と Wi-Fi 共通の監視周期で実行。待ち時間を設けず、停止を優先する。"""
        now = self.clock()
        for i, until in enumerate(self.start_until):
            if until is not None and now >= until:
                duty = motor_duty(self.commands[i], starting=False)
                self.pwm.channels[self.PWM[i]].duty_cycle = duty
                self.start_until[i] = None

    def close(self):
        self.cleanup.close()


class CameraPan:
    """V4 Lesson 6 camera-only servo, PWM HAT channel 15, with calibrated endpoints."""
    CHANNEL = 15
    SETTLE = 0.45

    @staticmethod
    def valid(pulses):
        left, center, right = pulses
        return (all(1000 <= value <= 2000 for value in pulses)
                and (left < center < right or right < center < left))

    def __init__(self, channel, pulses, clock=monotonic):
        if not self.valid(pulses):
            raise ValueError("Invalid camera servo calibration")
        self.channel, self.pulses, self.clock = channel, pulses, clock
        self.position, self.until = 1, 0
        self.channel.duty_cycle = 0  # No movement on startup.

    @property
    def moving(self):
        return self.clock() < self.until

    def step(self, direction):
        if direction not in (-1, 1):
            raise ValueError("Invalid camera pan direction")
        target = max(0, min(2, self.position + direction))
        if target != self.position:
            duty = round(self.pulses[target] * 0xffff / 20_000)  # 50 Hz, microseconds
            self.channel.duty_cycle = duty
            self.position = target
            self.until = self.clock() + self.SETTLE

    def close(self):
        self.channel.duty_cycle = 0


@contextmanager
def camera_pan(pulses, shared_pwm=None):
    with ExitStack() as scope:
        if shared_pwm is None:
            import board
            import busio
            from adafruit_pca9685 import PCA9685

            bus = busio.I2C(board.SCL, board.SDA)
            scope.callback(bus.deinit)
            shared_pwm = PCA9685(bus)
            scope.callback(shared_pwm.deinit)
            shared_pwm.frequency = 50
        pan = CameraPan(shared_pwm.channels[CameraPan.CHANNEL], pulses)
        scope.callback(pan.close)
        yield pan
