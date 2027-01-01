"""実機を使わず、定義値・BLEの認可・停止処理を検証する。"""
import asyncio
from pathlib import Path
import shutil
import subprocess
from struct import pack, unpack
import sys
import tempfile
from types import SimpleNamespace
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))

from dbus_next import Message, Variant
from dbus_next.aio import MessageBus
from dbus_next.auth import AuthAnnonymous
from dbus_next.errors import DBusError

from piecar_gatt import (ADV, APP, IMAGE_CHAR, IMAGE_CTRL, IMAGE_META, IMAGE_PAN, LOG_CHAR, SERVICE,
                        Advertisement, Rx, Tx,
                        authorized_path, export_gatt, lcd_frame, protect_callbacks)
from piecar_control import Control, HOLD_SECONDS, MockMotor, Reading
from piecar_motor import CameraPan, OsoyooV4
from piecar_camera import Snapshot
from piecar_sensors import OsoyooSensors, Ping, cm_from_pulse
from piecar_lcd import render
from piecar_monitor import monitor


class CarDisplay(unittest.TestCase):
    def test_only_fixed_standby_persists_without_measurements_or_spi_refresh(self):
        from contextlib import contextmanager
        from queue import Empty, Queue
        from piecar_lcd import Display
        from piecar_monitor import STANDBY
        frames = Queue()

        @contextmanager
        def panel():
            yield frames.put

        control = Control(MockMotor(), lambda: self.fail("idle GPIO read"))
        self.assertIs(lcd_frame(control, "drive-v4"), STANDBY)
        self.assertEqual({op[5] if op[0] == "r" else op[4] for op in STANDBY}, {7, 8, 9})
        display = Display(panel)
        try:
            display.submit(STANDBY)
            self.assertEqual(frames.get(timeout=1), render(STANDBY))
            display.submit(STANDBY)
            with self.assertRaises(Empty):
                frames.get(timeout=.65)
            active = monitor("S100.00,00000#", "F", 100, "drive-v4")
            display.submit(active)
            self.assertEqual(frames.get(timeout=1), render(active))
            self.assertEqual(frames.get(timeout=1.5), bytes(240 * 240 * 2))
        finally:
            display.close()

    def test_connection_labels_fit_and_never_hide_diagnostics(self):
        from piecar_monitor import STANDBY
        for link in ("BT", "Wi-Fi"):
            for mode, label in (("drive-v4", link), ("mock", "模擬"), ("sensors-v4", "計測"),
                                ("unavailable", "異常"), ("idle", "待機")):
                draw = monitor("S100,00000#", "L", 100, mode, link)
                self.assertEqual(len(render(draw)), 240 * 240 * 2)
                self.assertIn(label, [op[-1] for op in draw if op[0] == "t"])
                if mode == "idle":
                    self.assertIs(draw, STANDBY)
                if mode == "drive-v4":
                    badge = next(op for op in draw if op[-1] == link)
                    self.assertGreater(badge[1], 162)
                    self.assertEqual(badge[1]+(len(label)*6-1)*badge[3], 228)

    def test_display_follows_accepted_motion_and_sensor_limit(self):
        sample = [Reading(34.5, "01000")]
        control = Control(MockMotor(), lambda: sample[0])
        self.assertEqual(lcd_frame(control, "drive-v4"), monitor("S34.50,01000#", "stop", 0, "idle"))
        for value in (b"?#", b"V4#", b"F,25,25#"):
            control.receive(value)
        expected = monitor("S34.50,01000#", "F", 15, "drive-v4", "BT")
        self.assertEqual(render(lcd_frame(control, "drive-v4")), render(expected))
        sample[0] = Reading(1.5, "00100")
        self.assertIsNone(control.tick())
        self.assertEqual(lcd_frame(control, "drive-v4"), monitor("S1.50,00100#", "F", 15, "drive-v4", "BT"))
        control.reset()
        self.assertEqual(lcd_frame(control, "drive-v4"), monitor("S1.50,00100#", "stop", 0, "idle"))


class Pan(unittest.TestCase):
    def test_calibrated_steps_are_bounded_and_reversible(self):
        channel, clock = SimpleNamespace(duty_cycle=-1), [0]
        pan = CameraPan(channel, (1750, 1500, 1250), lambda: clock[0])
        self.assertEqual(channel.duty_cycle, 0)
        pan.step(-1)
        self.assertEqual((pan.position, channel.duty_cycle), (0, 5734))
        self.assertTrue(pan.moving)
        clock[0] = 1
        pan.step(-1)
        self.assertFalse(pan.moving)
        pan.step(1)
        self.assertEqual((pan.position, channel.duty_cycle), (1, 4915))
        clock[0] = 2
        pan.step(1)
        self.assertEqual((pan.position, channel.duty_cycle), (2, 4096))
        pan.close()
        self.assertEqual(channel.duty_cycle, 0)

    def test_invalid_calibration_does_not_touch_pwm(self):
        for pulses in ((600, 1500, 1900), (1500, 1400, 1500), (1200, 1200, 1800)):
            channel = SimpleNamespace(duty_cycle=-1)
            with self.assertRaises(ValueError):
                CameraPan(channel, pulses)
            self.assertEqual(channel.duty_cycle, -1)


class Motion(unittest.TestCase):
    def setUp(self):
        self.now = 10.0
        self.sample = Reading(25, "00000")
        self.motor = MockMotor()
        self.control = Control(self.motor, lambda: self.sample, lambda: self.now)

    def test_handshake_only_arms_not_drives(self):
        self.assertEqual(self.control.receive(b"PF1#"), b"XC#")
        self.assertEqual(self.control.receive(b"?#"), b"PC1#")
        self.assertEqual(self.motor.motion, (0, 0))

    def test_numeric_power_only_after_negotiation_and_within_limits(self):
        self.control.receive(b"?#")
        self.assertEqual(self.control.receive(b"STEP,F,25,25#"), b"XE#")
        for frame in (b"F,00,00#", b"B,101#", b"F,099,099#", b"STEP,F+1#", b"F2 #", b"F,025,025#"):
            self.control.receive(b"?#")
            self.control.receive(b"V4#")
            self.assertEqual(self.control.receive(frame), b"XE#")
            self.assertEqual(self.motor.motion, (0,0))
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.sample = Reading(1)
        self.assertEqual(self.control.receive(b"F,25,25#"), b"OK#")
        self.assertEqual(self.motor.pwm_percent, 15)
        self.control.receive(b"STOP#")
        self.now += .2
        self.sample = Reading(45, "00000")
        self.assertEqual(self.control.receive(b"F,25,25#"), b"OK#")
        self.assertEqual(self.motor.pwm_percent,25)
        self.assertEqual(self.control.receive(b"KEEP#"), b"OK#")
        self.assertEqual(self.control.receive(b"STOP#"), b"OK#")
        self.assertIsNone(self.motor.pwm_percent)
        self.now += .25
        self.assertEqual(self.control.receive(b"STEP,SL,31#"), b"OK#")
        self.assertEqual(self.motor.pwm_percent,31)
        self.now += .21
        self.assertEqual(self.control.tick(), b"XT#")
        self.assertEqual(self.motor.motion, (0,0))

    def test_forward_right_then_left_latches_crawl_without_changing_deadline(self):
        for frame, full, slow in [(b"F,30,60#", (60, 30), (15, 7.5)),
                                  (b"F,60,30#", (30, 60), (7.5, 15)),
                                  (b"STEP,F,10,05#", (5, 10), (5, 10))]:
            for sensor in [Reading(20, "00000"), Reading(35, "10000"), Reading(35, "00001"),
                           Reading(35, "00-00"), Reading(35, "-----"), Reading()]:
                with self.subTest(frame=frame, sensor=sensor):
                    self.sample = Reading(20.01, "00000")
                    self.control.reset()
                    self.control.receive(b"?#")
                    self.control.receive(b"V4#")
                    self.assertEqual(self.control.receive(frame), b"OK#")
                    self.assertEqual(self.control.wheel_outputs, full)
                    deadline = self.control.until
                    self.now += .04
                    self.sample = sensor
                    self.control.tick()
                    self.assertEqual(self.control.wheel_outputs, slow)
                    self.assertEqual(self.control.until, deadline)
                    self.sample = Reading(44, "00000")
                    self.control.tick()
                    self.assertEqual(self.control.wheel_outputs, slow)
                    self.assertEqual(self.control.receive(b"STOP#"), b"OK#")
                    self.assertEqual(self.motor.motion, (0, 0))

    def test_six_manual_directions_match_both_wheels(self):
        for frame, expected in [
            (b"STEP,F,25,25#", (1, 1)), (b"STEP,B,25#", (-1, -1)),
            (b"STEP,L,25#", (0, 1)), (b"STEP,R,25#", (1, 0)),
            (b"STEP,SL,25#", (-1, 1)), (b"STEP,SR,25#", (1, -1)),
        ]:
            with self.subTest(frame=frame):
                self.control.reset()
                self.control.receive(b"?#")
                self.control.receive(b"V4#")
                self.assertEqual(self.control.receive(frame), b"OK#")
                self.assertEqual(self.motor.motion, expected)
                self.assertEqual(self.control.receive(b"STOP#"), b"OK#")
                self.assertEqual(self.motor.motion, (0, 0))

    def test_turns_and_spins_keep_the_same_obstacle_guards(self):
        for frame in (b"STEP,L,25#", b"STEP,R,25#", b"STEP,SL,25#", b"STEP,SR,25#"):
            with self.subTest(frame=frame):
                self.control.reset()
                self.control.receive(b"?#")
                self.control.receive(b"V4#")
                self.sample = Reading(2)
                self.assertEqual(self.control.receive(frame), b"OK#")
                self.assertEqual(self.motor.pwm_percent, 15)
                self.control.receive(b"STOP#")
                self.now += .2
                self.sample = Reading(None, "11111")
                self.assertEqual(self.control.receive(frame), b"OK#")
                self.assertEqual(self.motor.pwm_percent, 15)
                self.control.receive(b"STOP#")
                self.now += .2
                self.sample = Reading(None, "-----")
                self.assertEqual(self.control.receive(frame), b"OK#")
                self.now += .25
                self.assertEqual(self.control.tick(), b"XT#")
                self.assertEqual(self.motor.motion, (0, 0))

    def test_negotiated_directions_and_power(self):
        for direction, wheels in zip(("F", "B", "L", "R", "SL", "SR"), [(1, 1), (-1, -1), (0, 1), (1, 0), (-1, 1), (1, -1)]):
            for speed in range(1, 101):
                with self.subTest(direction=direction, speed=speed):
                    self.control.reset()
                    self.control.receive(b"?#")
                    self.assertEqual(self.control.receive(b"V4#"), b"V4#")
                    args = f"{speed:02d},{speed:02d}" if direction == "F" else f"{speed:02d}"
                    self.assertEqual(self.control.receive(f"STEP,{direction},{args}#".encode()), b"OK#")
                    self.assertEqual(self.motor.motion, wheels)
                    self.assertEqual(self.control.pwm_percent, speed)
                    self.assertEqual(self.motor.pwm_percent, speed)
                    self.assertEqual(self.control.receive(b"END#"), b"OK#")
                    self.assertEqual(self.motor.motion, (0, 0))

    def test_no_motion_with_missing_negotiation_or_one_digit_speed(self):
        for frame in (b"PF1#", b"GA1#", b"STEP,F,25,25#", b"F,25,25#"):
            self.control.receive(b"?#")
            self.assertEqual(self.control.receive(frame), b"XE#")
            self.assertEqual(self.motor.motion, (0, 0))
        for frame in (b"F1#", b"STEP,SR1#", b"GA90#", b"PA30#", b"R#", b"V3#", b"R30#", b"R,3#",
                      b"F,30#", b"STEP,F,30#", b"F,25,00#", b"F,101,25#", b"F,01,5#", b"B,25,25#", b"L,30,30#"):
            self.control.receive(b"?#")
            self.control.receive(b"V4#")
            self.assertEqual(self.control.receive(frame), b"XE#")
            self.assertEqual(self.motor.motion, (0, 0))

    def test_heartbeat_delivers_stop_even_when_it_arrives_on_step_deadline(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.control.receive(b"STEP,F,31,31#")
        self.now += .198
        self.assertIsNone(self.control.tick())
        self.now += .004
        reports = []
        self.assertTrue(self.control.receive(b"PING#", reports.append).startswith(b"S"))
        self.assertEqual(reports, [b"XT#"])
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.control.receive(b"STEP,F,31,31#"), b"XB#")

    def test_continuous_on_lease_not_renewed_by_normal_heartbeat(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.assertEqual(self.control.receive(b"F,28,28#"), b"OK#")
        self.now += 1
        self.control.receive(b"PING#")
        self.assertEqual(self.control.receive(b"KEEP#"), b"OK#")
        self.now += 1
        self.control.receive(b"PING#")
        self.assertEqual(self.motor.motion, (1,1))
        self.now += HOLD_SECONDS - 1 + .01
        self.assertEqual(self.control.tick(), b"XT#")
        self.assertEqual(self.control.receive(b"KEEP#"), b"XB#")
        self.assertEqual(self.motor.motion, (0,0))
        self.now += .2
        self.assertEqual(self.control.receive(b"SR,25#"), b"OK#")
        self.control.receive(b"STOP#")
        self.assertEqual(self.control.receive(b"KEEP#"), b"XB#")
        self.assertEqual(self.motor.motion, (0,0))

    def test_pwm_levels_and_direction_with_mock_outputs(self):
        motor = object.__new__(OsoyooV4)
        motor.clock = lambda: self.now
        motor.pwm = SimpleNamespace(channels=[SimpleNamespace(duty_cycle=-1) for _ in range(2)])
        values = [False] * 4
        def pin(i):
            return SimpleNamespace(on=lambda: values.__setitem__(i, True), off=lambda: values.__setitem__(i, False))
        motor.pins = [pin(i) for i in range(4)]
        motor.stop()
        for speed, duty in [(1, 19660), (2, 30146), (3, 53739)]:
            motor.drive(1, -1, speed=speed)
            self.assertEqual(values, [False, True, True, False])
            self.assertEqual([x.duty_cycle for x in motor.pwm.channels], [duty, duty])
            motor.stop()
            self.assertEqual(values, [False]*4)
            self.assertEqual([x.duty_cycle for x in motor.pwm.channels], [0, 0])
        motor.drive(1,0,pwm_percent=25)
        self.assertEqual([x.duty_cycle for x in motor.pwm.channels], [19660,0])
        for value in (False, 0, 1.2, 101, 999):
            with self.assertRaises(ValueError):
                motor.drive(1,1,pwm_percent=value)
            self.assertEqual([x.duty_cycle for x in motor.pwm.channels], [0,0])

    def test_hold_and_heartbeat_do_not_extend_and_no_reverse(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.assertEqual(self.control.receive(b"STEP,F,25,25#"), b"OK#")
        self.now += 0.1
        self.assertEqual(self.control.receive(b"STEP,B,25#"), b"XB#")
        self.assertTrue(self.control.receive(b"PING#").startswith(b"S"))
        self.assertEqual(self.motor.motion, (1, 1))
        self.now += 0.15
        self.assertEqual(self.control.tick(), b"XT#")
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.control.receive(b"STEP,F,25,25#"), b"XB#")

    def test_expired_session_and_manual_stop(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.control.receive(b"STEP,SR,25#")
        self.assertEqual(self.control.receive(b"STOP#"), b"OK#")
        self.assertEqual(self.motor.motion, (0, 0))
        self.now += 2
        self.assertEqual(self.control.receive(b"STEP,B,25#"), b"XC#")

    def test_disconnect_and_reconnect_no_auto_resume(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.control.receive(b"STEP,SR,25#")
        self.control.reset()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.control.receive(b"?#"), b"PC1#")
        self.assertEqual(self.motor.motion, (0, 0))

    def test_boundary_before_rounding(self):
        for distance, expected in [(1.99, True), (2.0, True), (2.0001, True), (20, True), (20.01, False)]:
            with self.subTest(distance=distance):
                pulse = distance / 17150
                self.assertEqual(Reading(cm_from_pulse(pulse), "00000").slow, expected)

    def test_missing_readings_independent(self):
        cases = [
            (Reading(2, "-----"), "前方接近"), (Reading(45, "11111"), "ライン検出"),
            (Reading(45, "00-00"), "ライン未取得"), (Reading(45, "-----"), "ライン未取得"),
            (Reading(None, "1111-"), "距離未取得"), (Reading(None, "-----"), "距離未取得"),
            (Reading(0, "00000"), "距離未取得"), (Reading(float("nan")), "距離未取得"),
        ]
        for sample, expected in cases:
            with self.subTest(sample=sample):
                self.assertEqual(sample.slow_reason, expected)

    def test_bt_limited_keep_never_starts_or_accelerates(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.sample = Reading(35, "00000")
        self.assertEqual(self.control.receive(b"F,40,80#"), b"OK#")
        for command, expected in [(b"KEEP,25#", (25,12.5)), (b"KEEP,15#", (15,7.5)), (b"KEEP#", (15,7.5))]:
            self.assertEqual(self.control.receive(command), b"OK#")
            self.assertEqual(self.control.wheel_outputs, expected)
        self.control.receive(b"STOP#")
        self.assertEqual(self.control.receive(b"KEEP,15#"), b"XB#")
        self.assertEqual(self.motor.motion, (0,0))

    def test_crawl_on_sensor_change_during_motion(self):
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.control.receive(b"STEP,F,25,25#")
        self.sample = Reading(2.0)
        self.assertIsNone(self.control.tick())
        self.assertEqual(self.motor.motion, (1, 1))
        self.assertEqual(self.motor.pwm_percent, 15)

    def test_reject_partial_combined_or_unsupported_packets(self):
        for frame in (b"P", b"STEP,F25#STEP,B25#", b"PF2#", b"foo"):
            self.control.receive(b"?#")
            self.control.receive(b"V4#")
            self.assertEqual(self.control.receive(frame), b"XE#")
            self.assertEqual(self.motor.motion, (0, 0))

    def test_distance_frame_is_bounded_with_unavailable_values(self):
        self.assertEqual(Reading().frame(), b"S--,-----#")
        self.assertEqual(Reading(2, "01000").frame(), b"S2.00,01000#")
        self.assertEqual(Reading().bluetooth_frame(), b"S,--,-----,---#")
        self.assertEqual(Reading(2, "01000").bluetooth_frame(), b"S,2.00,01000,---#")
        self.assertIsNone(cm_from_pulse(0))
        self.assertIsNone(cm_from_pulse(.1))


class SensorInput(unittest.TestCase):
    def test_missing_pin_and_stale_echo_are_reported_independently(self):
        from threading import Lock

        class MissingPin:
            @property
            def is_active(self):
                raise OSError("sensor missing")

        sensors = object.__new__(OsoyooSensors)
        sensors.clock, sensors.lock = lambda: 10.0, Lock()
        sensors.lines = [SimpleNamespace(is_active=False)] * 4 + [MissingPin()]
        sensors.echoes = [Ping(9.899, 9.9, 100)]
        reading = sensors.read()
        self.assertEqual(reading.lines, "1111-")
        self.assertTrue(reading.slow)
        sensors.lines = [None] * 5  # アクセスすれば失敗するピン
        distance_only = sensors.read(lines_enabled=False)
        self.assertEqual((distance_only.lines, distance_only.distance), ("-----", reading.distance))
        sensors.lines = [SimpleNamespace(is_active=True)] * 5
        sensors.echoes = [Ping(8.999, 9.0, 100)]
        reading = sensors.read()
        self.assertIsNone(reading.distance)
        self.assertEqual(reading.slow_reason, "距離未取得")


class Bluetooth(unittest.TestCase):
    def setUp(self):
        self.motor = MockMotor()
        self.control = Control(self.motor)
        self.tx = Tx(self.control.reset)
        self.rx = Rx(self.control, self.tx)
        self.peer = "/org/bluez/hci0/dev_test"
        self.options = {"device": Variant("o", self.peer)}

    def test_car_appearance_and_complete_name_fit_legacy_advertising(self):
        advert = Advertisement(asyncio.Event())
        self.assertEqual(advert.LocalName, "AiDiy PieCar BT")
        self.assertEqual(advert.Appearance, 0x08C1)
        props = {p.name: p.signature for p in advert.introspect().properties}
        self.assertEqual(props["Appearance"], "q")
        self.assertEqual(advert.Type, "peripheral")
        self.assertTrue(advert.Discoverable)
        self.assertLessEqual(3 + 4 + 2 + len(advert.LocalName.encode("utf-8")), 31)

    def test_peer_requires_paired_trusted_connected_and_not_blocked(self):
        props = {"Address": Variant("s", "AA:AA:AA:AA:AA:AA"),
                 **{k: Variant("b", True) for k in ("Trusted", "Paired", "Connected")}}
        snapshot = {self.peer: {"org.bluez.Device1": props}}
        def peer():
            return authorized_path(snapshot, "/org/bluez/hci0", "AA:AA:AA:AA:AA:AA")
        self.assertEqual(peer(), self.peer)
        for k in ("Trusted", "Paired", "Connected"):
            props[k] = Variant("b", False)
            self.assertIsNone(peer())
            props[k] = Variant("b", True)
        props["Blocked"] = Variant("b", True)
        self.assertIsNone(peer())

    def test_host_process_cannot_call_bluez_callbacks(self):
        call = Message(path=SERVICE + "/rx", member="WriteValue", serial=1, sender=":1.6")
        self.assertEqual(protect_callbacks(":1.5", call).error_name, "org.bluez.Error.NotAuthorized")
        self.assertIsNone(protect_callbacks(":1.6", call))
        pan = Message(path=IMAGE_PAN, member="WriteValue", serial=1, sender=":1.6")
        self.assertEqual(protect_callbacks(":1.5", pan).error_name, "org.bluez.Error.NotAuthorized")

    def test_disconnect_binding_stops_motor(self):
        self.tx.active = True
        self.rx.update_peer(self.peer)
        self.control.receive(b"?#")
        self.control.receive(b"V4#")
        self.control.receive(b"STEP,F,25,25#")
        self.rx.update_peer(None)
        self.assertEqual(self.motor.motion, (0, 0))

    @unittest.skipUnless(shutil.which("dbus-daemon"), "requires private dbus-daemon")
    def test_dbus_exports_and_write_authorization(self):
        async def check(address):
            server = await MessageBus(bus_address=address, auth=AuthAnnonymous()).connect()
            client = await MessageBus(bus_address=address, auth=AuthAnnonymous()).connect()
            try:
                started, finish = asyncio.Event(), asyncio.Event()
                jpeg = b"\xff\xd8" + bytes(200) + b"\xff\xd9"

                async def capture():
                    started.set()
                    await finish.wait()
                    return jpeg

                camera = self.rx.snapshot = Snapshot(lambda: True, capture)
                pan_clock = [0]
                self.rx.pan = CameraPan(SimpleNamespace(duty_cycle=0), (1250, 1500, 1750), lambda: pan_clock[0])
                diagnostics = SimpleNamespace(snapshot=lambda: b"PIECAR-LOG/1\nstartup complete\n")
                export_gatt(server, self.rx, self.tx, camera, diagnostics)
                server.export(ADV, Advertisement(asyncio.Event()))
                service = server.unique_name
                adv = client.get_proxy_object(service, ADV, await client.introspect(service, ADV))
                ble = adv.get_interface("org.bluez.LEAdvertisement1")
                self.assertEqual(await ble.get_appearance(), 0x08C1)
                self.assertEqual(await ble.get_local_name(), "AiDiy PieCar BT")
                root = client.get_proxy_object(service, APP, await client.introspect(service, APP))
                objects = await root.get_interface("org.freedesktop.DBus.ObjectManager").call_get_managed_objects()
                self.assertIn(SERVICE + "/rx", objects)
                self.assertIn(IMAGE_CHAR, objects)
                self.assertIn(IMAGE_PAN, objects)
                self.assertIn(LOG_CHAR, objects)
                logs = client.get_proxy_object(service, LOG_CHAR, await client.introspect(service, LOG_CHAR))
                log = logs.get_interface("org.bluez.GattCharacteristic1")
                self.assertIn("encrypt-read", await log.get_flags())
                with self.assertRaisesRegex(DBusError, "Trusted peer"):
                    await log.call_read_value(self.options)
                char = SERVICE + "/rx"
                proxy = client.get_proxy_object(service, char, await client.introspect(service, char))
                api = proxy.get_interface("org.bluez.GattCharacteristic1")
                with self.assertRaisesRegex(DBusError, "Paired and trusted"):
                    await api.call_write_value(b"STEP,F,25,25#", self.options)
                notify = SERVICE + "/tx"
                proxy_tx = client.get_proxy_object(service, notify, await client.introspect(service, notify))
                notify_api = proxy_tx.get_interface("org.bluez.GattCharacteristic1")
                await notify_api.call_start_notify()
                self.rx.update_peer(self.peer)
                self.assertEqual(await log.call_read_value(self.options), diagnostics.snapshot())
                self.assertEqual(await log.call_read_value({**self.options, "offset": Variant("q", 8)}),
                                 diagnostics.snapshot()[8:])
                with self.assertRaises(DBusError):
                    await log.call_read_value({"device": Variant("o", "/wrong")})
                self.assertEqual(self.motor.motion, (0, 0))
                with self.assertRaises(DBusError):
                    await api.call_write_value(b"?#", {"device": Variant("o", "/wrong")})
                with self.assertRaises(DBusError):
                    await api.call_write_value(b"?#", {**self.options, "offset": Variant("q", 1)})
                advertised = []
                def record(interface, changed, _invalidated):
                    if interface == "org.bluez.GattCharacteristic1" and "Value" in changed:
                        advertised.append(bytes(changed["Value"].value))
                notify_proxy = await client.introspect(service, notify)
                notify_obj = client.get_proxy_object(service, notify, notify_proxy)
                notify_obj.get_interface("org.freedesktop.DBus.Properties").on_properties_changed(record)
                await api.call_write_value(b"?#", self.options)
                self.assertEqual(self.tx.value, b"PC1#")
                self.assertEqual(advertised, [b"C3#", b"C4#", b"C5#", b"C6#", b"CI#", b"PC1#"])
                await api.call_write_value(b"V4#", self.options)
                self.assertEqual(self.tx.value, b"V4#")
                await api.call_write_value(b"STEP,SR,31#", self.options)
                self.assertEqual(self.motor.motion, (1, -1))
                self.assertEqual(self.motor.pwm_percent, 15)
                await api.call_write_value(b"STOP#", self.options)
                self.assertEqual(self.motor.motion, (0, 0))
                await asyncio.sleep(.17)  # The stop-to-restart guard also covers a new handshake.
                await api.call_write_value(b"?#", self.options)
                await api.call_write_value(b"V4#", self.options)
                def proxy(path):
                    async def cache():
                        interface = client.get_proxy_object(service, path, await client.introspect(service, path))
                        return interface.get_interface("org.bluez.GattCharacteristic1")
                    return cache()
                image = await proxy(IMAGE_CHAR)
                meta = await proxy(IMAGE_META)
                photo = await proxy(IMAGE_CTRL)
                self.assertIn("encrypt-read", await image.get_flags())
                pan = await proxy(IMAGE_PAN)
                self.assertIn("encrypt-write", await pan.get_flags())
                for val, opts in [(b"R", {}), (b"up", self.options)]:
                    with self.assertRaises(DBusError):
                        await pan.call_write_value(val, opts)
                await pan.call_write_value(b"L", self.options)
                self.assertEqual(self.rx.pan.position, 0)
                await api.call_write_value(b"STEP,F,25,25#", self.options)
                self.assertEqual(self.motor.motion, (0, 0))
                pan_clock[0] = 1
                await pan.call_write_value(b"R", self.options)
                self.assertEqual(self.rx.pan.position, 1)
                pan_clock[0] = 2
                await photo.call_write_value(b"\x01", self.options)
                await started.wait()
                with self.assertRaisesRegex(DBusError, "wait for the camera"):
                    await pan.call_write_value(b"R", self.options)
                await api.call_write_value(b"STEP,F,25,25#", self.options)
                self.assertEqual(self.motor.motion, (1, 1))
                await api.call_write_value(b"STOP#", self.options)
                self.assertEqual(self.motor.motion, (0, 0))
                finish.set()
                await camera.task
                _version, _state, generation, length, _crc, _limit = unpack(
                    "<BBIIIH", await meta.call_read_value(self.options))
                await photo.call_write_value(pack("<BIIH", 2, generation, 0, length), self.options)
                self.assertEqual(await image.call_read_value(self.options), pack("<II", generation, 0) + jpeg)
                self.assertEqual(await image.call_read_value({**self.options, "offset": Variant("q", 22)}),
                                 jpeg[14:])
                await photo.call_write_value(b"\x03", self.options)
                await asyncio.sleep(.16)
                await api.call_write_value(b"STEP,F,25,25#", self.options)
                self.assertEqual(self.motor.motion, (1, 1))
                with self.assertRaisesRegex(DBusError, "Stop the vehicle"):
                    await pan.call_write_value(b"R", self.options)
                await notify_api.call_stop_notify()
                self.assertEqual(self.motor.motion, (0, 0))

                # 統合版の GATT は認証後にページ番号を選んで同じ特性から読み出す。
                from piecar_gatt import LogPages
                import json
                session = SimpleNamespace(bt_stop=asyncio.Event())
                class Receiver(SimpleNamespace):
                    @property
                    def control_authorized(self):
                        return self.owns and not self.session.bt_stop.is_set()
                receiver = Receiver(session=session, peer_path=self.peer, control=self.control,
                    owns=False, image_authorized=False, rejection=lambda opts: None, ident="session",
                    log_page=lambda n: dict(page=n, next=None, entries=[dict(イベント="起動")]))
                server.unexport(LOG_CHAR)
                server.export(LOG_CHAR, LogPages(receiver))
                logs = client.get_proxy_object(service, LOG_CHAR, await client.introspect(service, LOG_CHAR))
                log = logs.get_interface("org.bluez.GattCharacteristic1")
                self.assertIn("encrypt-write", await log.get_flags())
                with self.assertRaisesRegex(DBusError, "Active controller required"):
                    await log.call_write_value(b"LOG,01,01#", self.options)
                receiver.owns = True
                with self.assertRaises(DBusError):
                    await log.call_write_value(bytes([1]), self.options)
                await log.call_write_value(b"LOG,01,01#", self.options)
                body = await log.call_read_value(self.options)
                self.assertEqual(json.loads(body)["entries"][0]["イベント"], "起動")
                self.assertEqual(await log.call_read_value({**self.options, "offset": Variant("q", 3)}), body[3:])
                session.bt_stop.set()
                with self.assertRaises(DBusError):
                    await log.call_read_value(self.options)
            finally:
                client.disconnect()
                server.disconnect()
                await asyncio.gather(client.wait_for_disconnect(), server.wait_for_disconnect())

        with tempfile.TemporaryDirectory(prefix="piecar-dbus-") as tmp:
            config = Path(tmp) / "dbus.conf"
            # 模擬オブジェクトだけの一時バス。Pi実行時はこのバス設定を使用しない。
            config.write_text(
                '<busconfig><type>session</type>'
                '<listen>tcp:host=127.0.0.1,port=0,family=ipv4</listen>'
                '<auth>ANONYMOUS</auth><allow_anonymous/>'
                '<policy context="default"><allow send_destination="*"/>'
                '<allow receive_sender="*"/><allow own="*"/></policy></busconfig>',
                encoding="utf-8",
            )
            with subprocess.Popen(["dbus-daemon", f"--config-file={config}", "--nofork",
                                   "--print-address=1"], stdout=subprocess.PIPE, text=True) as bus:
                try:
                    address = bus.stdout.readline().strip()
                    self.assertTrue(address.startswith("tcp:host=127.0.0.1,"))
                    asyncio.run(asyncio.wait_for(check(address), 6))
                finally:
                    if bus.poll() is None:
                        bus.terminate()
