"""OSOYOO V4.0 Model X + PWM HAT V1.0 ドライバー。"""
import asyncio
from contextlib import ExitStack, contextmanager
from time import monotonic

from piecar_control import MAX_PWM_PERCENT


# BT と Wi-Fi の固定側で共有。OS 起動時だけ、最低速で左回転・停止・右回転・停止。
BOOT_TURNS = ((-1, 1), (1, -1))
BOOT_PULSE = .080
BOOT_PAUSE = .150


async def connect_sonar(motor, sensors, sleep=asyncio.sleep):
    """認証済みの制御接続で一度だけ。Lesson 3 の超音波用 SG90、PWM15 / 50 Hz。"""
    motor.stop()
    channel = motor.pwm.channels[15]

    def pulse(us):
        channel.duty_cycle = round(us * 65535 / 20_000)

    # 呼び出し側は完了まで測距と走行受付を休止。横向きの値や遅着エコーを持ち越さない。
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

    def __init__(self, motor, sensors, clock=monotonic):
        # 接続時に中央指令を完了した後に生成。模擬試験では入出力を省略できる。
        self.channel = motor.pwm.channels[15] if motor is not None else None
        self.sensors, self.clock = sensors, clock
        self.angle, self.target = 0, None

    @property
    def moving(self):
        return self.target is not None

    def reset_distance(self):
        if self.sensors is not None:
            self.sensors.reset_distance()

    def start(self, angle):
        if (type(angle) is not int or not -45 <= angle <= 45 or self.moving
                or self.angle is None and angle != 0):
            raise ValueError("測距サーボの角度または状態が不正です")
        self.reset_distance()
        self.target, self.angle = angle, None
        try:
            if self.channel is not None:
                # 接続時と同じ向き。左 -15° で 1650 µs、右 +15° で 1350 µs。
                self.channel.duty_cycle = round((1500 - 10 * angle) * 65535 / 20_000)
            self.until = self.clock() + self.SETTLE
        except Exception:
            self.cancel()
            raise

    def cancel(self):
        if self.moving:
            self.target = None
            try:
                if self.channel is not None:
                    self.channel.duty_cycle = 0
            finally:
                self.reset_distance()

    def poll(self):
        if self.moving and self.clock() >= self.until:
            target = self.target
            self.cancel()
            self.angle = target
            return {"角度": target}
        return None


class OsoyooV4:
    GPIO = (23, 24, 27, 22)
    PWM = (0, 1)
    # 起動確認も既定の低速 30% から始める。回転数の実測値ではない。
    DUTY = {level: round(percent * 65535 / 100) for level, percent in enumerate((30, 60, 90), 1)}

    def __init__(self):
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
        self.stop()  # PWMを落としてから方向を切り替える
        if pwm_percent is None:
            duty = self.DUTY[speed]
        else:
            if type(pwm_percent) is not int or not 1 <= pwm_percent <= MAX_PWM_PERCENT:
                raise ValueError("モーター出力が範囲外です")
            duty = round(pwm_percent * 65535 / 100)
        self._apply((left, right), (duty, duty))

    def drive_pair(self, left, right):
        """符号を方向、絶対値を PWM 指令 % とし、整数 % に丸めず個別に変換する。"""
        self.stop()
        values = left, right
        if any(type(v) not in (int, float) or not abs(v) <= MAX_PWM_PERCENT for v in values):
            raise ValueError("左右のモーター出力が範囲外です")
        duties = tuple(round(abs(v) * 65535 / 100) for v in values)
        self._apply(tuple(((v > 0) - (v < 0)) if d else 0 for v, d in zip(values, duties)), duties)

    def _apply(self, wheels, duties):
        for index, movement in enumerate(wheels):
            if movement:
                self.pins[index * 2 + (movement > 0)].on()
                self.pwm.channels[self.PWM[index]].duty_cycle = duties[index]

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
