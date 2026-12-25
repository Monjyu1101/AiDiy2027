"""GPIO、I²Cの境界だけを模擬し、Direct版とBT版共通のV4.0ドライバーを通す。"""
from contextlib import ExitStack
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))
from serve import Session
from piecar_control import Control
from piecar_motor import OsoyooV4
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
        self.motor = OsoyooV4()
        cleanup.callback(self.motor.close)
        self.state = Session(Control(self.motor, self.sensors.read, clock), clock=clock)
        self.id = self.state.open("controller")
        self.set_lines("00100")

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
        self.assertIsNone(reading.block("F"))
        self.now += .22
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
        self.assertEqual(self.sensors.read().block("F"), "O")
        self.assertAlmostEqual(self.sensors.read().distance, 1.80075)
        self.now += .05
        self.sensors.update()
        self.now += .04
        self.edge(1, 10.091)
        self.edge(0, 10.121)
        self.now += .05
        self.sensors.update()
        self.assertFalse(self.sensors.read().valid_distance)
        self.edge(1)
        self.now += .001
        self.edge(1)
        self.now += .001
        self.edge(0)
        self.assertFalse(self.sensors.read().valid_distance)

    def outputs(self):
        return [self.pwm.channels[n].duty_cycle for n in (0, 1)]

    def assert_stopped(self):
        self.assertEqual(self.outputs(), [0, 0])
        self.assertFalse(any(self.pins[n].is_active for n in OsoyooV4.GPIO))

    def test_distance_lines_power_release_and_obstacle(self):
        self.assert_stopped()
        self.assertEqual(set(self.pins), {5, 6, 13, 19, 26, 20, 21, 23, 24, 27, 22})
        self.assertTrue(all(c.duty_cycle is None for c in self.pwm.channels[2:]))
        self.echo(.001)
        self.assertEqual(self.frame(), "S17.15,00100#")
        self.assertTrue(self.state.drive(self.id, (25/31, 25/31)))
        self.assertEqual(self.outputs(), [round(65535 * .25)] * 2)
        self.assertEqual([self.pins[n].is_active for n in OsoyooV4.GPIO], [False, True, False, True])
        self.state.stop(self.id)
        self.assert_stopped()
        self.now += .2
        self.assertTrue(self.state.drive(self.id, (0, 28/31)))
        self.assertEqual(self.outputs(), [0, round(65535 * .28)])
        self.echo(.0001)
        self.state.tick()
        self.assertEqual(self.state.blocked, "前方2cm以内")
        self.assert_stopped()
        self.assertFalse(self.state.renew(self.id))

    def test_independent_duties_keep_fraction_and_stop_both_wheels(self):
        self.echo(.001)
        self.frame()
        for left, right in ((.5, .45), (.45, .5), (1, .2), (.2, 0), (0, .2), (-.5, .2)):
            with self.subTest(left=left, right=right):
                self.assertTrue(self.state.drive(self.id, (left, right), .4))
                self.assertEqual(self.outputs(), [round(abs(v) * 31 * 65535 / 100) for v in (left, right)])
                self.assertEqual([self.pins[n].is_active for n in OsoyooV4.GPIO],
                                 [left < 0, left > 0, right < 0, right > 0])
                self.state.stop(self.id)
                self.assert_stopped()
                self.now += .16
                self.echo(.001)
                self.frame()
        self.assertTrue(self.state.drive(self.id, (.5, .45), .4))
        self.now += .081  # 前回の送信から次の測距周期まで待つ。
        self.echo(.000105)
        self.assertAlmostEqual(self.sensors.read().distance, 1.80075)
        self.state.tick()
        self.assert_stopped()
        self.assertEqual(self.state.blocked, "前方2cm以内")
        self.assertEqual(self.state.control.wheel_outputs, (0, 0))

    def test_all_black_disconnect_and_reconnect(self):
        self.assertEqual(self.frame(), "S--,00100#")
        self.assertTrue(self.state.drive(self.id, (-1, -1)))
        self.assertEqual([self.pins[n].is_active for n in OsoyooV4.GPIO], [True, False, True, False])
        self.set_lines("11111")
        self.assertEqual(self.frame(), "S--,11111#")
        self.assertEqual(self.state.blocked, "ライン全点黒")
        self.assert_stopped()
        self.set_lines("10010")
        self.state.stop(self.id)
        self.now += .2
        self.assertEqual(self.frame(), "S--,10010#")
        self.assertTrue(self.state.drive(self.id, (25/31, -25/31)))
        self.state.end()
        self.assert_stopped()
        self.id = self.state.open("controller")
        self.frame()
        self.assertFalse(self.state.renew(self.id))
        self.assert_stopped()
