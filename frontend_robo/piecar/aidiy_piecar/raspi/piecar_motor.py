"""OSOYOO V4.0 Model X + PWM HAT V1.0 ドライバー。"""
from contextlib import ExitStack


class OsoyooV4:
    GPIO = (23, 24, 27, 22)
    PWM = (0, 1)
    # 従来の低速を基準に段階を分ける。回転数の実測値ではない。
    DUTY = {1: 0x2FFF, 2: 0x3FFF, 3: 0x4FFF}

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

    def drive(self, left, right, *, speed=1):
        self.stop()  # PWMを落としてから方向を切り替える
        duty = self.DUTY[speed]
        for index, movement in enumerate((left, right)):
            if movement:
                self.pins[index * 2 + (movement > 0)].on()
                self.pwm.channels[self.PWM[index]].duty_cycle = duty

    def close(self):
        self.cleanup.close()
