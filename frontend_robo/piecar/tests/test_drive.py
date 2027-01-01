"""GPIO、I²Cの境界だけを模擬し、Direct版とBT版共通のV4.0ドライバーを通す。"""
import asyncio
from contextlib import ExitStack
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))
from serve import Session, watch
from piecar_control import Control, steering_angle
from piecar_motor import OsoyooV4, SonarPan, motor_duty
from piecar_devices import FixedDevices
from piecar_sensors import OsoyooSensors, LINE_GPIO


class Pin:
    def __init__(self, initial_value=False):
        self.is_active = initial_value

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.off()

    def on(self):
        self.is_active = True

    def off(self):
        self.is_active = False


class DriveTest(unittest.TestCase):
    def setUp(self):
        pins = self.pins = {}

        def pin(number, *, initial_value=False, pull_up=False):
            self.assertNotIn(number, pins)
            pins[number] = Pin(initial_value)
            pins[number].pin = pins[number]
            pins[number].pin_factory = SimpleNamespace(ticks=clock, ticks_diff=lambda later, earlier: later - earlier)
            return pins[number]

        self.now = 10.0
        clock = lambda: self.now
        self.pwm = SimpleNamespace(channels=[SimpleNamespace(duty_cycle=None) for _ in range(16)], deinit=Mock())
        bus = Mock()
        cleanup = ExitStack()
        self.addCleanup(cleanup.close)
        cleanup.enter_context(patch.dict(sys.modules, {
            "gpiozero": SimpleNamespace(OutputDevice=pin, DigitalInputDevice=pin, InputDevice=pin),
            "board": SimpleNamespace(SCL=3, SDA=2),
            "busio": SimpleNamespace(I2C=lambda scl, sda: bus),
            "adafruit_pca9685": SimpleNamespace(PCA9685=lambda i2c: self.pwm),
        }))
        self.sensors = OsoyooSensors(clock)
        cleanup.callback(self.sensors.close)
        self.motor = OsoyooV4(clock)
        cleanup.callback(self.motor.close)
        self.state = Session(Control(self.motor, self.sensors.read, clock), clock=clock)
        self.id = self.state.open("controller")
        self.set_lines("00100")

    def test_last_five_physical_pings_ignore_missing_samples_and_polling_frequency(self):
        # 連続欠測は次の送信直前に確定。表示や heartbeat では履歴を進めない。
        control = self.state.control
        control.sonar = SonarPan(self.motor, self.sensors, lambda: self.now)
        fixed = control.devices = FixedDevices(control, "drive-v4")
        self.echo(.001)
        self.now += .095
        self.sensors.update()
        for missed in range(1, 5):
            self.now += .093
            self.sensors.update()
            self.assertEqual(len(self.sensors.read().echoes), missed + 1)
            for _ in range(8):
                self.assertEqual(fixed.telemetry(), b"S,17.15,00100,+00#")
        self.assertGreater(self.sensors.read().age_ms, 250)
        self.now += .093
        self.sensors.update()
        self.assertEqual(self.sensors.read().echoes, (None,) * 5)
        self.assertEqual(fixed.telemetry(), b"S,--,00100,+00#")
        self.edge(1)
        self.now += .002
        self.edge(0)
        self.assertEqual(fixed.telemetry(), b"S,34.30,00100,+00#")
        self.now += .09
        self.echo(.004)
        self.assertEqual(fixed.telemetry(), b"S,51.45,00100,+00#")
        self.now += .09
        self.echo(.0001)
        self.assertEqual(fixed.telemetry(), b"S,34.87,00100,+00!#")
        self.assertTrue(control.read().slow)
        self.assertLessEqual(control.read().distance, 2)
        self.sensors.reset_distance()
        self.assertEqual(fixed.telemetry(), b"S,--,00100,+00#")

    def test_five_ping_window_all_missing_patterns_and_interrupted_sampling(self):
        fixed = FixedDevices(self.state.control, "drive-v4")
        for mask in range(32):
            with self.subTest(valid=mask):
                self.sensors.reset_distance()
                widths = []
                for index in range(5):
                    self.now += .095
                    if mask & (1 << index):
                        width = (index + 1) * .001
                        widths.append(width)
                        self.echo(width)
                    else:
                        self.sensors.update()
                # 次のトリガーで 5 回目までの無応答が確定する。
                self.now += .095
                self.sensors.update()
                self.assertEqual(len(self.sensors.read().echoes), 5)
                result = fixed.acquire()["掲示板"]["前方距離計"]
                if widths:
                    self.assertAlmostEqual(result["距離"], sum(widths) * 17150 / len(widths))
                else:
                    self.assertIsNone(result["距離"])
        # 測定自体が中断したときは古い窓を使わない。復帰後は再開した値だけを使う。
        self.sensors.reset_distance()
        self.now += .095
        self.echo(.0021)
        self.now += .249
        self.assertIsNotNone(fixed.acquire()["掲示板"]["前方距離計"]["距離"])
        self.now += .002
        self.assertIsNone(fixed.acquire()["掲示板"]["前方距離計"]["距離"])
        self.echo(.0015)
        self.assertAlmostEqual(fixed.acquire()["掲示板"]["前方距離計"]["距離"], 25.725)

    def test_servo_pulse_cutoff_unknown_angle_and_center_crawl(self):
        control = self.state.control
        control.sonar = pan = SonarPan(self.motor, self.sensors, lambda: self.now)
        control.devices = FixedDevices(control, "drive-v4")
        self.echo(.001)
        control.receive(b"?#")
        control.receive(b"V4#")
        for bad in (-31, 31, True, 0.5):
            with self.assertRaises(ValueError):
                pan.start(bad)
        self.assertEqual(control.receive(b"J-15#"), b"OK#")
        channel = self.pwm.channels[15]
        self.assertEqual(channel.duty_cycle, round(1650 * 65535 / 20000))
        self.assertEqual(control.receive(b"PING#"), b"S,--,00100,***#")
        self.assertEqual(control.receive(b"F,30,30#"), b"XB#")
        self.assertEqual(control.receive(b"J+30#"), b"XB#")
        self.now += .46
        control.tick()
        self.assertEqual((pan.angle, channel.duty_cycle), (-15, 0))
        self.echo(.002)
        self.assertEqual(control.receive(b"PING#"), b"S,34.30,00100,-15#")
        self.assertEqual(control.receive(b"F,30,30#"), b"XB#")
        self.assertEqual(control.receive(b"J+30#"), b"OK#")
        self.assertEqual(channel.duty_cycle, round(1200 * 65535 / 20000))
        self.assertEqual(control.receive(b"STOP#"), b"OK#")
        self.assertEqual((pan.angle, channel.duty_cycle), (None, 0))
        self.assertEqual(control.receive(b"PING#"), b"S,--,00100,???#")
        self.assertEqual(control.receive(b"J-15#"), b"XB#")
        self.assertEqual(control.receive(b"J+00#"), b"OK#")
        self.assertEqual(channel.duty_cycle, round(1500 * 65535 / 20000))
        self.now += .46
        control.tick()
        self.assertEqual((pan.angle, channel.duty_cycle), (0, 0))
        self.assertEqual(control.receive(b"F,30,30#"), b"OK#")
        self.assertEqual(control.wheel_outputs, (15, 15))
        control.receive(b"STOP#")
        self.now += .16
        self.echo(.003)
        self.assertEqual(control.receive(b"PING#"), b"S,51.45,00100,+00#")
        self.assertEqual(control.receive(b"F,30,30#"), b"OK#")
        self.assertEqual(control.receive(b"J+15#"), b"XB#")
        control.receive(b"STOP#")
        self.assert_stopped()

    def test_steering_calculation_and_physical_pan_limits(self):
        for left, right, expected in [(0, 0, 0), (1, 1, 0), (-1, -1, 0), (.20, .75, -22),
                                       (.45, .25, 13), (.30, .60, -15), (.99, 1, -1),
                                       (1, 0, 30), (-1, 1, -30), (-.9, -.1, -27)]:
            self.assertEqual(steering_angle(left, right), expected)
            self.assertEqual(steering_angle(right, left), -expected)
        control = self.state.control
        control.sonar = pan = SonarPan(self.motor, self.sensors, lambda: self.now)
        control.devices = FixedDevices(control, "drive-v4")
        control.receive(b"?#")
        control.receive(b"V4#")
        self.set_lines("00000")
        self.echo(.002)
        self.assertEqual(control.receive(b"L,30#"), b"OK#")
        channel = self.pwm.channels[15]
        self.assertEqual(channel.duty_cycle, round(1800 * 65535 / 20000))
        self.assertTrue(control.read().valid_distance)
        self.now += .10
        control.receive(b"STOP#")
        self.now += .16
        self.assertEqual(control.receive(b"SR,30#"), b"OK#")
        self.assertEqual(channel.duty_cycle, round(1200 * 65535 / 20000))
        self.assertIsNone(pan.return_at)
        self.now += .46
        control.tick()
        self.assertEqual((pan.angle, channel.duty_cycle), (30, 0))
        self.echo(.0001)
        self.assertIsNone(control.tick())
        self.assertEqual(control.wheel_outputs, (15, -15))
        control.receive(b"STOP#")
        self.assert_stopped()
        self.assertEqual(control.receive(b"J-15#"), b"OK#")
        for _ in range(5):
            self.now += .5
            control.receive(b"PING#")
        self.assertEqual((pan.angle, pan.following, pan.return_at), (-15, False, None))
        self.assertEqual(control.receive(b"F,30,30#"), b"XB#")

    def test_watch_keeps_measuring_through_steering_without_false_crawl(self):
        # 実際の監視ループで GPIO の送信を待ち、反射と時計だけを模擬する。
        control = self.state.control
        self.state.sensors = self.sensors
        control.sonar = pan = SonarPan(self.motor, self.sensors, lambda: self.now)
        fixed = FixedDevices(control, "drive-v4")
        self.set_lines("00000")
        self.echo(.002)
        self.frame()
        self.assertTrue(self.state.drive(self.id, (.4, .8), 1.0))
        pings = []
        start = self.now

        async def advance(seconds):
            self.now += seconds
            if self.sensors.start_tick is not None:
                sent = self.sensors.triggered
                width = .003 if sent < pan.until else .004
                self.edge(1, sent + .001)
                self.edge(0, sent + .001 + width)
                pings.append(sent)
            self.frame()
            self.assertEqual(control.wheel_outputs, (40, 80))
            sample = fixed.acquire()["掲示板"]["前方距離計"]
            self.assertIsNotNone(sample["距離"])
            if pan.moving and pings:
                self.assertTrue(sample["角度変更中"])
                self.assertIsNone(sample["角度"])
                self.assertEqual(fixed.telemetry(), b"S,51.45,00000,~~~#")
            if self.now - start >= .64:
                raise StopAsyncIteration

        with patch("serve.asyncio.sleep", advance), self.assertRaises(StopAsyncIteration):
            asyncio.run(watch(self.state))
        self.assertGreaterEqual(sum(t < pan.until for t in pings), 4)
        self.assertTrue(all(b - a >= .08 for a, b in zip(pings, pings[1:])))
        self.assertEqual((pan.angle, self.pwm.channels[15].duty_cycle), (-15, 0))
        self.assertEqual(fixed.telemetry(), b"S,68.60,00000,L15#")
        self.state.stop(self.id)
        self.assert_stopped()

    def test_following_does_not_relabel_a_pulse_in_flight_or_hide_missing_echoes(self):
        control = self.state.control
        control.sonar = pan = SonarPan(self.motor, self.sensors, lambda: self.now)
        fixed = FixedDevices(control, "drive-v4")
        self.set_lines("00000")
        self.echo(.002)
        self.frame()
        self.assertTrue(self.state.drive(self.id, (0, .25)))
        for _ in range(4):
            self.now += .083
            self.echo(.003)
            self.state.tick()
        self.now = pan.until - .002
        self.echo(.004)  # センサーが動いている間に送信し、静定後に受信。
        self.state.tick()
        self.assertEqual(self.pwm.channels[15].duty_cycle, 0)
        self.assertEqual(fixed.telemetry(), b"S,68.60,00000,~~~#")
        self.assertEqual(control.wheel_outputs, (0, 25))
        for _ in range(6):
            self.now += .085
            self.sensors.update()
            self.frame()
        self.assertEqual(fixed.telemetry(), b"S,--,00000,L30#")
        self.assertEqual(control.wheel_outputs, (0, 15))
        self.edge(1)
        self.now += .003
        self.edge(0)
        self.state.tick()
        self.assertEqual(fixed.telemetry(), b"S,51.45,00000,L30#")
        self.assertEqual(control.wheel_outputs, (0, 15))
        self.state.stop(self.id)
        self.assert_stopped()

    def test_reset_distance_discards_echo_without_shortening_ping_interval(self):
        sensor = self.sensors
        sensor.update()
        original = sensor.triggered
        self.now += .001
        self.edge(1)
        self.now += .001
        self.edge(0)
        self.assertTrue(sensor.read().valid_distance)
        sensor.reset_distance()
        self.assertFalse(sensor.read().valid_distance)
        self.now += .001
        sensor.update()
        self.assertEqual(sensor.triggered, original)
        self.edge(1)
        self.now += .001
        self.edge(0)
        self.assertFalse(sensor.read().valid_distance)
        self.now = original + .09
        sensor.update()
        self.assertGreater(sensor.triggered, original)
        self.now += .001
        self.edge(1)
        self.now += .001
        self.edge(0)
        self.assertTrue(sensor.read().valid_distance)

    def set_lines(self, bits):
        for number, value in zip(LINE_GPIO, bits):
            self.pins[number].is_active = value == "0"

    def frame(self):
        self.state.publish(b"\xff\xd8fixture\xff\xd9")
        self.state.sent_frame(self.id, self.state.serial, self.now)
        self.state.synchronize(self.id, self.state.serial)
        return self.state.control.read().frame().decode()

    def edge(self, level, ticks=None):
        self.pins[21].when_changed(self.now if ticks is None else ticks, level)

    def echo(self, duration):
        self.sensors.update()
        self.assertFalse(self.pins[20].is_active)
        self.edge(1)
        self.now += duration
        self.edge(0)

    def test_delayed_callbacks_use_edge_time_for_distance_and_age(self):
        echo = self.pins[21]
        self.assertEqual(echo.edges, "both")
        self.assertIsNone(echo.bounce)
        # GPIO の時計は別の起点。10 ms のパルスの両端を 105 µs 間隔でまとめて通知。
        echo.pin_factory.ticks = lambda: self.now + 50
        self.sensors.update()
        self.now += .050
        self.edge(1, 60.001)
        self.now += .000105
        self.edge(0, 60.011)
        reading = self.sensors.read()
        self.assertAlmostEqual(reading.distance, 171.5)
        self.assertEqual(reading.age_ms, 39)
        self.assertTrue(reading.valid_distance)
        self.now += .22
        self.assertFalse(self.sensors.read().valid_distance)

    def test_diagnose_missing_edges_without_reviving_a_reading(self):
        reports = []
        self.echo(.001)
        self.now += .1
        self.sensors.update()
        self.now += .1
        self.sensors.update()
        self.edge(1)
        self.now += .1
        self.sensors.update()
        self.assertAlmostEqual(self.sensors.read().distance, 17.15)
        self.assertEqual(self.sensors.read().echoes[1:], (None, None))
        self.now += 10
        history = SimpleNamespace(event=lambda *_, **fields: reports.append(fields))
        self.sensors.report(history)
        self.sensors.report(history)
        self.assertEqual(reports, [{"正常": 1, "立上りなし": 1, "立下りなし": 1}])
        self.assertFalse(self.sensors.read().valid_distance)

    def test_only_first_complete_pulse_in_trigger_window_counts(self):
        self.sensors.update()
        self.now += .04
        self.edge(1, 9.99)
        self.edge(0, 9.991)
        self.assertFalse(self.sensors.read().valid_distance)
        self.edge(1, 10.001)
        self.edge(0, 10.001105)
        self.edge(1, 10.002)
        self.edge(0, 10.012)
        self.assertTrue(self.sensors.read().slow)
        self.assertAlmostEqual(self.sensors.read().distance, 1.80075)
        self.now += .05
        self.sensors.update()
        self.now += .04
        self.edge(1, 10.091)
        self.edge(0, 10.121)
        self.now += .05
        self.sensors.update()
        self.assertEqual(self.sensors.read().echoes[1:], (None,))
        self.edge(1)
        self.now += .001
        self.edge(1)
        self.now += .001
        self.edge(0)
        self.assertEqual(self.sensors.read().echoes[1:], (None, None))
        self.assertTrue(self.sensors.read().slow)

    def outputs(self):
        return [self.pwm.channels[n].duty_cycle for n in (0, 1)]

    def assert_stopped(self):
        self.assertEqual(self.outputs(), [0, 0])
        self.assertFalse(any(self.pins[n].is_active for n in OsoyooV4.GPIO))

    def test_distance_lines_power_release_and_obstacle(self):
        self.assert_stopped()
        self.assertEqual(set(self.pins), {5, 6, 13, 19, 26, 20, 21, 23, 24, 27, 22})
        self.assertTrue(all(c.duty_cycle is None for c in self.pwm.channels[2:]))
        self.echo(.002)
        self.assertEqual(self.frame(), "S34.30,00100#")
        self.set_lines("00000")
        self.assertTrue(self.state.drive(self.id, (25/100, 25/100)))
        self.assertEqual(self.outputs(), [round(65535 * .30)] * 2)
        self.assertEqual([self.pins[n].is_active for n in OsoyooV4.GPIO], [False, True, False, True])
        self.state.stop(self.id)
        self.assert_stopped()
        self.now += .2
        self.assertTrue(self.state.drive(self.id, (0, 28/100)))
        self.assertEqual(self.outputs(), [0, round(65535 * .30)])
        self.echo(.0001)
        self.state.tick()
        self.assertFalse(self.state.blocked)
        self.assertEqual(self.state.control.wheel_outputs, (0, 15))
        self.assertTrue(self.state.renew(self.id))
        self.state.stop(self.id)
        self.assert_stopped()

    def test_motor_duty_maps_only_nonzero_wheel_commands_once(self):
        for value, pwm, running in [(0, 0, 0), (.5, 30, 10.45), (1, 30, 10.9), (5, 30, 14.5),
                                     (10, 30, 19), (15, 30, 23.5), (25, 30, 32.5),
                                     (30, 30, 37), (31, 37.9, 37.9),
                                     (40, 46, 46), (80, 82, 82), (100, 100, 100)]:
            duty = round(pwm * 65535 / 100)
            for sign in (1, -1):
                self.assertEqual(motor_duty(sign * value, starting=True), duty)
                self.assertEqual(motor_duty(sign * value, starting=False), round(running * 65535 / 100))
                self.motor.drive_pair(sign * value, 0)
                self.assertEqual(self.outputs(), [duty, 0])
                self.motor.drive_pair(0, sign * value)
                self.assertEqual(self.outputs(), [0, duty])
        for invalid in (True, 101, -101, None, "2", float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                self.motor.drive_pair(10, invalid)
            self.assert_stopped()

    def test_bt_crawl_forward_long_then_short_has_one_start_per_press(self):
        c = self.state.control
        c.devices = FixedDevices(c, "drive-v4")
        self.set_lines("00000")
        self.echo(.003)
        self.assertEqual(c.receive(b"?#"), b"PC1#")
        self.assertEqual(c.receive(b"V4#"), b"V4#")
        for duration in (2100, 400):
            with self.subTest(hold_ms=duration):
                start = self.now
                self.assertEqual(c.receive(b"F,15,15#"), b"OK#")
                for ms in range(0, duration + 1, 10):
                    self.now = start + ms / 1000
                    self.assertIsNone(c.tick())
                    if ms and ms % 150 == 0:
                        self.assertTrue(c.receive(b"PING#").startswith(b"S"))
                    if ms and ms % 1000 == 0:
                        self.assertEqual(c.receive(b"KEEP#"), b"OK#")
                    self.assertEqual(c.wheel_outputs, (15, 15))
                    self.assertEqual(c.pwm_percent, 15)
                    self.assertEqual(self.outputs(), [round((.30 if ms < 100 else .235) * 65535)] * 2)
                self.assertEqual(c.receive(b"STOP#"), b"OK#")
                self.assert_stopped()
                self.now += .2
                self.assertIsNone(c.tick())
                self.assert_stopped()

    def test_bt_curve_preserves_command_and_angle_but_boosts_inner_wheel_on_hardware(self):
        c = self.state.control
        c.sonar = SonarPan(self.motor, self.sensors, lambda: self.now)
        c.devices = FixedDevices(c, "drive-v4")
        c.receive(b"?#")
        c.receive(b"V4#")
        self.set_lines("00000")
        self.echo(.001)  # 17.15 cm。微速でも角度は元の左右差から計算。
        self.assertEqual(c.receive(b"F,19,05#"), b"OK#")
        self.assertEqual(c.sonar.target, -22)
        self.assertAlmostEqual(c.wheel_outputs[0], 5 * 15 / 19)
        self.assertEqual(c.wheel_outputs[1], 15)
        self.assertEqual(c.pwm_percent, 15)
        self.assertEqual(self.outputs(), [round(.30 * 65535)] * 2)
        self.now += .060
        self.assertEqual(c.receive(b"KEEP#"), b"OK#")
        self.now += .045
        c.tick()
        self.assertEqual(self.outputs(), [round((10 + 67.5 / 19) * 65535 / 100), round(.235 * 65535)])
        self.assertAlmostEqual(c.wheel_outputs[0], 5 * 15 / 19)
        self.assertEqual(c.pwm_percent, 15)
        self.assertEqual(c.receive(b"STOP#"), b"OK#")
        self.assert_stopped()

    def test_boost_only_on_start_or_reversal_and_never_after_stop(self):
        motor = self.motor
        motor.drive_pair(10, 0)
        self.now += .050
        motor.drive_pair(5, -10)
        self.now += .049
        motor.poll()
        self.assertEqual(self.outputs(), [round(.145 * 65535), round(.30 * 65535)])
        self.now += .002
        motor.poll()
        self.assertEqual(self.outputs(), [round(.145 * 65535), round(.30 * 65535)])
        self.now += .050
        motor.poll()
        self.assertEqual(self.outputs(), [round(.145 * 65535), round(.19 * 65535)])
        motor.drive_pair(10, 10)
        self.assertEqual(self.outputs(), [round(.19 * 65535), round(.30 * 65535)])
        self.assertEqual([self.pins[n].is_active for n in motor.GPIO], [False, True, False, True])
        motor.stop()
        self.now += .15
        motor.poll()
        self.assert_stopped()
        motor.drive_pair(-5, 0)
        self.assertEqual(self.outputs(), [round(.30 * 65535), 0])

    def test_start_threshold_is_per_wheel_and_not_renewed_by_same_command(self):
        self.motor.drive_pair(30, -31)
        self.assertEqual(self.outputs(), [round(.30 * 65535), round(.379 * 65535)])
        self.assertIsNone(self.motor.start_until[1])
        self.now += .099
        self.motor.drive_pair(30, -31)
        self.assertEqual(self.outputs(), [round(.30 * 65535), round(.379 * 65535)])
        self.now += .0011
        self.motor.poll()
        self.assertEqual(self.outputs(), [round(.37 * 65535), round(.379 * 65535)])
        self.assertEqual(self.motor.start_until, [None, None])

    def test_wifi_boost_renew_stop_and_expiry_preserve_logical_speed(self):
        self.set_lines("00000")
        self.echo(.003)
        self.frame()
        c = self.state.control
        self.assertTrue(self.state.drive(self.id, (.10, .05), .4))
        self.assertEqual(self.outputs(), [round(.30 * 65535)] * 2)
        self.now += .070
        self.assertTrue(self.state.renew(self.id))
        self.now += .035
        self.state.tick()
        self.assertEqual(c.wheel_outputs, (10, 5))
        self.assertEqual(self.outputs(), [round(.19 * 65535), round(.145 * 65535)])
        self.state.stop(self.id)
        self.assert_stopped()
        self.now += .16
        self.echo(.003)
        self.frame()
        self.assertTrue(self.state.drive(self.id, (.10, .05), .10))
        self.now += .12
        self.state.tick()
        self.motor.poll()
        self.assert_stopped()

    def test_independent_duties_keep_fraction_and_stop_both_wheels(self):
        self.set_lines("00000")
        self.echo(.002)
        self.frame()
        for left, right in ((.5, .45), (.45, .5), (1, .2), (.2, 0), (0, .2), (-.5, .2)):
            with self.subTest(left=left, right=right):
                self.assertTrue(self.state.drive(self.id, (left, right), .4))
                self.assertEqual(self.outputs(), [round((30 if abs(v) <= .30 else 10 + abs(v)*90) * 65535 / 100)
                                                  if v else 0 for v in (left, right)])
                self.assertEqual([self.pins[n].is_active for n in OsoyooV4.GPIO],
                                 [left < 0, left > 0, right < 0, right > 0])
                self.state.stop(self.id)
                self.assert_stopped()
                self.now += .16
                self.echo(.002)
                self.frame()
        self.assertTrue(self.state.drive(self.id, (.5, .45), .4))
        self.now += .081  # 前回の送信から次の測距周期まで待つ。
        self.echo(.000105)
        self.assertAlmostEqual(self.sensors.read().distance, 1.80075)
        self.state.tick()
        self.assertFalse(self.state.blocked)
        self.assertEqual(self.state.control.wheel_outputs, (15, 13.5))
        self.state.stop(self.id)
        self.assert_stopped()

    def test_new_echo_slows_a_running_curve_before_averaged_display_catches_up(self):
        self.set_lines("00000")
        self.echo(.003)  # 51.45 cm
        self.frame()
        self.assertTrue(self.state.drive(self.id, (.45, .90), .6))
        c = self.state.control
        self.assertEqual(c.wheel_outputs, (45, 90))
        before = c.until
        self.now += .09
        self.echo(.001)  # 17.15 cm。直近 2 回の平均はまだ 34.3 cm。
        self.state.tick()
        self.assertEqual(c.wheel_outputs, (7.5, 15))
        self.assertEqual(self.outputs(), [round(65535 * .1675), round(65535 * .235)])
        self.assertEqual(c.until, before)
        self.now += .09
        self.echo(.003)
        self.state.tick()
        self.assertEqual(c.wheel_outputs, (7.5, 15))
        self.assertEqual(self.outputs(), [round(65535 * .1675), round(65535 * .235)])
        self.now += .09
        self.echo(.0001)
        self.state.tick()
        self.assertEqual(c.wheel_outputs, (7.5, 15))
        self.assertEqual(self.outputs(), [round(65535 * .1675), round(65535 * .235)])
        self.assertEqual(c.until, before)
        self.state.stop(self.id)
        self.assert_stopped()

    def test_risk_during_curve_limits_both_wheels_until_release_without_renewing(self):
        self.set_lines("00000")
        self.echo(.003)
        self.frame()
        c = self.state.control
        self.assertTrue(self.state.drive(self.id, (.9, .45), .6))
        self.assertEqual(c.wheel_outputs, (90, 45))
        before = c.until
        self.now += .05
        self.set_lines("00010")
        self.state.tick()
        self.assertEqual(c.wheel_outputs, (15, 7.5))
        self.assertEqual(self.outputs(), [round(65535 * .235), round(65535 * .1675)])
        self.assertEqual(c.until, before)
        self.set_lines("00000")
        self.now += .15
        self.echo(.002)
        self.frame()
        self.assertTrue(self.state.renew(self.id))
        self.assertEqual(c.wheel_outputs, (15, 7.5))
        self.state.stop(self.id)
        self.now += .16
        self.echo(.002)
        self.frame()
        self.assertTrue(self.state.drive(self.id, (.9, .9), .4))
        self.assertEqual(c.wheel_outputs, (90, 90))
        self.sensors.reset_distance()
        before = c.until
        self.state.tick()
        self.assertEqual(c.wheel_outputs, (15, 15))
        self.assertEqual(c.until, before)
        self.now = before
        self.state.tick()
        self.assert_stopped()

    def test_all_black_disconnect_and_reconnect(self):
        self.assertEqual(self.frame(), "S--,00100#")
        self.assertTrue(self.state.drive(self.id, (-1, -1)))
        self.assertEqual([self.pins[n].is_active for n in OsoyooV4.GPIO], [True, False, True, False])
        self.set_lines("11111")
        self.assertEqual(self.frame(), "S--,11111#")
        self.assertEqual(self.state.blocked, "")
        self.assertEqual(self.state.control.wheel_outputs, (-15, -15))
        self.set_lines("10010")
        self.state.stop(self.id)
        self.now += .2
        self.assertEqual(self.frame(), "S--,10010#")
        self.assertTrue(self.state.drive(self.id, (25/100, -25/100)))
        self.state.end()
        self.assert_stopped()
        self.id = self.state.open("controller")
        self.frame()
        self.assertFalse(self.state.renew(self.id))
        self.assert_stopped()
