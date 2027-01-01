"""Pi・SPI・液晶を使わずに両版共通の表示と停止の分離を確認する。"""
from contextlib import contextmanager, nullcontext
from pathlib import Path
import sys
from threading import Event
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "piecar/raspi"))
from piecar_control import Control, HOLD_SECONDS, MockMotor, Reading
from piecar_lcd import COLORS, DC, RST, SIDE, SPI_HZ, Display, panel, render, validate
from piecar_monitor import STANDBY, monitor
from piecar_motor import OsoyooV4
from piecar_sensors import LINE_GPIO


def labels(draw):
    return [item[-1] for item in draw if item[0] == "t"]


class Monitor(unittest.TestCase):
    def test_directions_distance_and_sensor_order(self):
        expected = dict(zip(("F", "B", "T", "U", "L", "R", "stop"),
                            ("前進", "後退", "左折", "右折", "左回転", "右回転", "停止")))
        for motion, label in expected.items():
            power = 0 if motion == "stop" else 25
            draw = monitor("S12.34,10-01#", motion, power, "drive-v4")
            words = labels(draw)
            self.assertEqual(words[-8:], list("10-01") + [label, "速度", f"{power}%"])
            self.assertNotIn("PWM", words)
            self.assertIn("実車", words)
            self.assertIn("12.3", words)
            self.assertEqual(len(render(draw)), 240 * 240 * 2)
        for frame, text in (("S--,-----#", "--"), ("S0.01,11111#", "0.0"),
                            ("S99.95,11001#", "100"), ("S514.50,00000#", "514")):
            for mode in ("mock", "sensors-v4", "unavailable", "drive-v4"):
                draw = monitor(frame, "stop", 0, mode)
                self.assertIn(text, labels(draw))
                validate(draw)

    def test_idle_keeps_only_the_gray_standby_display(self):
        for frame in ("S12.34,10-01#", "S--,-----#"):
            draw = monitor(frame, "F", 30, "idle")
            self.assertIs(draw, STANDBY)
            self.assertIn("待機", labels(draw))
            self.assertNotIn("速度", labels(draw))
            self.assertNotIn("12.3", labels(draw))
            self.assertTrue(all(item[5 if item[0] == "r" else 4] in (7, 8, 9) for item in draw))
            self.assertEqual(len(render(draw)), SIDE * SIDE * 2)

    def test_reject_out_of_bounds_and_non_graphics(self):
        for items in ([], [["gpio", 1, 2, 3, 4, 5]], [["r", -1, 0, 1, 2, 2]],
                      [["r", 0, 0, 0, 1, 1]], [["r", 0, 0, 1, 1, len(COLORS)]], [["t", 177, 1, 3, 1, "左回転"]],
                      [["r", 1, 1, 1, 1, True]], [["r", 0, 0, SIDE, SIDE, 1]] * 3,
                      [["t", 0, 0, 1, 0, "pin"]], [["t", 0, 0, 2, 2, "停止"]] * 33):
            with self.subTest(items=items[:1]), self.assertRaises(ValueError):
                render(items)

    def test_stalled_spi_does_not_renew_or_delay_stop(self):
        started, release = Event(), Event()
        received = []

        @contextmanager
        def stalled():
            def show(data):
                received.append(data)
                started.set()
                release.wait(2)
            yield show

        clock = [0.]
        control = Control(MockMotor(), lambda: Reading(12.5, "00100"), lambda: clock[0])
        screen = Display(stalled)
        try:
            for cmd in (b"?#", b"V4#", b"F,25,25#"):
                control.receive(cmd)
            self.assertEqual(control.pwm_percent, 15)
            screen.submit(monitor("S12.50,00100#", "F", control.pwm_percent, "drive-v4"))
            self.assertTrue(started.wait(1))
            clock[0] = 1.
            self.assertEqual(control.receive(b"PING#"), b"S,12.50,00100,---#")
            for _ in range(20):
                screen.submit(monitor("S12.50,00100#", "F", control.pwm_percent, "drive-v4"))
            clock[0] = HOLD_SECONDS
            self.assertEqual(control.tick(), b"XT#")
            self.assertEqual((control.direction, control.pwm_percent, control.motor.motion), (None, 0, (0, 0)))
            self.assertEqual(control.receive(b"KEEP#"), b"XB#")
            screen.submit(None)
            self.assertEqual(len(received), 1)
        finally:
            release.set()
            screen.close()

    def test_blanks_on_missing_updates(self):
        ready, blank = Event(), Event()

        @contextmanager
        def device():
            yield lambda data: (ready if any(data) else blank).set()

        screen = Display(device)
        try:
            screen.submit(monitor("S4.00,00100#", "F", 31, "drive-v4"))
            self.assertTrue(ready.wait(1))
            self.assertTrue(blank.wait(1.5))
        finally:
            screen.close()

    def test_spi_device_gpio_and_byte_order(self):
        self.assertTrue(set((8, 10, 11, DC, RST)).isdisjoint((*OsoyooV4.GPIO, *LINE_GPIO, 2, 3, 20, 21)))
        used = []
        def output(pin, initial_value):
            used.append(pin)
            return nullcontext(Mock())
        spi = Mock()
        spi.spi_open.return_value = 4
        spi.spi_write.return_value = 0
        with patch.dict(sys.modules, {"lgpio": spi, "gpiozero": SimpleNamespace(OutputDevice=output)}), \
                patch("piecar_lcd.sleep"), panel() as show:
            spi.spi_open.assert_called_once_with(0, 0, SPI_HZ, 0)
            self.assertEqual(used, [17, 25])
            spi.spi_write.reset_mock()
            data = render([["r", 0, 0, 1, 1, 4]])
            self.assertEqual(data[:2], bytes.fromhex("4f17"))
            show(data)
            writes = [args[0][1] for args in spi.spi_write.call_args_list]
            self.assertTrue(all(0 < len(block) <= 4096 for block in writes))
            self.assertEqual(b"".join(writes), bytes.fromhex("2a000000ef2b000000ef2c") + data)
        spi.spi_close.assert_called_once_with(4)


if __name__ == "__main__":
    unittest.main()
