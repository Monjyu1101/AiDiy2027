"""起動用SDの初回登録・再起動・安全側への停止を、実機やOSの無線を使わず確認。"""
import asyncio
from contextlib import ExitStack
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from dbus_next import Variant

PIECAR = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(PIECAR / "sd"), str(PIECAR / "aidiy_piecar_bt/raspi"),
                str(PIECAR.with_name("piecar") / "raspi")]
import piecar_boot as boot
from piecar_log import Diagnostics, export_latest
from piecar_ble import Advertisement, Rx, Tx, authorized_path, refresh_peer
from piecar_control import Control, MockMotor, Reading

sys.path.insert(0, str(PIECAR))
import _build_sd as builder


PC = "00:11:22:33:44:55"
OTHER = "00:11:22:33:44:66"


def device(address=PC, **changes):
    flags = dict(Paired=True, Trusted=False, Bonded=True, Blocked=False, Connected=True)
    flags.update(changes)
    props = {name: Variant("b", value) for name, value in flags.items()}
    props["Address"] = Variant("s", address)
    return {boot.ADAPTER + "/dev_" + address.replace(":", "_"): {boot.DEVICE: props}}


class Headless(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.config = self.root / "piecar.toml"
        self.config.write_bytes((PIECAR / "sd/piecar.toml").read_bytes())
        self.peer = self.root / "peer"
        self.marker = self.root / "startup-done"
        self.args = boot.settings(self.config, self.peer)
        self.bus = Mock(connected=True)
        self.trace = Diagnostics(self.root / "events.log")
        swap = patch.object(boot, "trace", self.trace)
        swap.start()
        self.addCleanup(swap.stop)
        self.call = AsyncMock()
        self.notify = Mock()
        for name, value in (("call", self.call), ("notify_ready", self.notify)):
            swap = patch.object(boot, name, value)
            swap.start()
            self.addCleanup(swap.stop)

    async def enroll(self, *frames):
        objects = Mock(call_get_managed_objects=AsyncMock(side_effect=frames))
        await asyncio.wait_for(boot.enroll(self.bus, objects, ":1.2", self.args, self.peer), 2)
        objects.off_interfaces_added.assert_called_once()

    def properties(self):
        return [(args[5][1], args[5][2].value) for args, _ in self.call.call_args_list if args[3] == "Set"]

    async def test_advertisement_matches_bluez_alias(self):
        name = Advertisement(asyncio.Event()).LocalName
        self.assertEqual(name, "AiDiy PieCar BT")
        with patch.object(boot, "MessageBus") as factory:
            factory.return_value.connect = AsyncMock(return_value=self.bus)
            await boot.prepare(self.args)
        self.assertIn(("Alias", name), self.properties())

    def test_generic_image_never_drives(self):
        self.assertTrue(self.args.pairing)
        self.assertIsNone(self.args.peer)
        self.assertFalse(self.args.drive or self.args.sensors or self.args.camera or self.args.startup)
        self.assertIsNone(authorized_path(device(Trusted=True), boot.ADAPTER, self.args.peer))

    def test_shutdown_only_in_a_live_idle_session(self):
        motor = MockMotor()
        control = boot.SdControl(motor)
        notices = []
        self.assertEqual(control.receive(b"OFF#"), b"XC#")
        self.assertEqual(control.receive(b"?#", notices.append), b"PC1#")
        self.assertEqual(notices, [b"CSD#"])
        self.assertEqual(control.receive(b"OFF#"), b"XC#")
        self.assertEqual(control.receive(b"V3#"), b"V3#")
        self.assertEqual(control.receive(b"PA25#"), b"OK#")
        self.assertEqual(control.receive(b"OFF#"), b"XB#")
        self.assertFalse(control.poweroff.is_set())
        self.assertEqual(motor.motion, (0, 0))
        control.receive(b"?#")
        control.receive(b"V3#")
        control.session = control.clock() - 1
        self.assertEqual(control.receive(b"OFF#"), b"XC#")
        self.assertFalse(control.poweroff.is_set())
        control.receive(b"?#")
        control.receive(b"V3#")
        self.assertEqual(control.receive(b"OFF#"), b"OFF#")
        self.assertTrue(control.poweroff.is_set())
        self.assertIsNone(control.session)
        for frame in (b"?#", b"V3#", b"PA25#"):
            self.assertEqual(control.receive(frame), b"OFF#")
        self.assertEqual(motor.motion, (0, 0))

    async def test_slow_bluez_stops_and_requires_a_new_handshake(self):
        objects = SimpleNamespace(call_get_managed_objects=AsyncMock(
            side_effect=[device(Trusted=True), asyncio.TimeoutError, device(Trusted=True)]))
        motor = MockMotor()
        control = Control(motor)
        rx = Rx(control, Tx(control.reset))
        await refresh_peer(objects, boot.ADAPTER, None, rx)
        objects.call_get_managed_objects.assert_not_awaited()
        await refresh_peer(objects, boot.ADAPTER, PC, rx)
        self.assertIsNotNone(rx.peer_path)
        self.assertEqual(control.receive(b"?#"), b"PC1#")
        self.assertEqual(control.receive(b"V3#"), b"V3#")
        self.assertEqual(control.receive(b"PA25#"), b"OK#")
        self.assertEqual(motor.motion, (1, 1))
        await refresh_peer(objects, boot.ADAPTER, PC, rx)
        self.assertIsNone(rx.peer_path)
        self.assertEqual(motor.motion, (0, 0))
        await refresh_peer(objects, boot.ADAPTER, PC, rx)
        self.assertIsNotNone(rx.peer_path)
        self.assertEqual(control.receive(b"PA25#"), b"XC#")
        self.assertEqual(motor.motion, (0, 0))

    def test_motion_requires_explicit_v4_settings_and_runs_once_per_boot(self):
        for text in ('mode="drive-v4"\ncamera=false', 'mode="mock"\ncamera=0\nstartup_motion=false',
                     'mode="drive-v4"\ncamera=false\nstartup_motion=1',
                     'mode="mock"\ncamera=false\nstartup_motion=false\nextra=true'):
            self.config.write_text(text, encoding="utf-8")
            with self.assertRaises(ValueError):
                boot.settings(self.config, self.peer)
        self.config.write_bytes(builder.boot_data("piecar.toml"))
        self.peer.write_text("*", encoding="ascii")
        with self.assertRaises(ValueError):
            boot.settings(self.config, self.peer)
        self.peer.unlink()
        args = boot.settings(self.config, self.peer)
        self.assertTrue(args.sensors and args.drive and args.startup)
        self.assertTrue(args.camera and args.sonar)
        self.assertIsNone(args.peer)
        self.assertTrue(boot.first_start(args, self.marker))
        self.assertFalse(boot.first_start(args, self.marker))
        self.marker.unlink()
        self.peer.write_text(PC, encoding="ascii")
        self.assertFalse(boot.first_start(boot.settings(self.config, self.peer), self.marker))
        for mode in ("mock", "sensors-v4"):
            self.config.write_text(f'mode="{mode}"\ncamera=false\nstartup_motion=true', encoding="utf-8")
            self.assertFalse(boot.settings(self.config, self.peer).startup)

    async def test_startup_turns_ignore_sensors_but_honor_stop_and_deadline(self):
        def clock():
            return round(now[0], 6)

        async def sleep(delay):
            now[0] += delay
            if late and now[0] >= 1.05:
                now[0] += 0.2
            if cancel and now[0] >= 1.05:
                raise asyncio.CancelledError

        class Wheels(MockMotor):
            def drive(self, left, right, *, speed=1):
                events.append((clock(), (left, right), speed))
                super().drive(left, right, speed=speed)

            def stop(self):
                if self.motion != (0, 0):
                    events.append((clock(), (0, 0), 0))
                super().stop()

        motor, events, now, cancel, late = Wheels(), [], [0.0], False, False
        expected = [(1, (-1, 1), 1), (1.12, (0, 0), 0),
                    (1.52, (1, -1), 1), (1.64, (0, 0), 0)]
        sample = Mock()
        samples_at = []
        sample.update.side_effect = lambda: samples_at.append((clock(), motor.motion))
        for reading in (Reading(), Reading(1, "11111"), Reading(40, "00-00"), Reading(43.8, "11111")):
            with self.subTest(reading=reading):
                events.clear()
                samples_at.clear()
                now[0] = 0
                sample.read.return_value = reading
                self.assertTrue(await boot.startup_motion(motor, sample, lambda: now[0], sleep))
                self.assertEqual(events, expected)
                self.assertEqual(samples_at, [(1.64, (0, 0))])
                self.assertEqual(self.trace.summary["startup"], "complete")
        self.assertIn(b"sensors cm=43.80 lines=11111", self.trace.snapshot())
        events.clear()
        now[0] = 0
        sample.read.side_effect = OSError
        self.assertTrue(await boot.startup_motion(motor, sample, lambda: now[0], sleep))
        self.assertEqual(events, expected)
        self.assertEqual(self.trace.summary["error"], "startup_sample OSError")
        events.clear()
        now[0], late = 0, True
        self.assertFalse(await boot.startup_motion(motor, sample, lambda: now[0], sleep))
        self.assertEqual(motor.motion, (0, 0))
        self.assertEqual(len(events), 2)
        self.assertEqual(self.trace.summary["startup"], "left timing")
        now[0], cancel, late = 0, True, False
        with self.assertRaises(asyncio.CancelledError):
            await boot.startup_motion(motor, sample, lambda: now[0], sleep)
        self.assertEqual(motor.motion, (0, 0))
        self.assertEqual(self.trace.summary["startup"], "left interrupted")
        now[0], cancel = 0, False
        with patch.object(motor, "drive", side_effect=OSError), patch.object(motor, "stop", wraps=motor.stop) as stop:
            with self.assertRaises(OSError):
                await boot.startup_motion(motor, sample, lambda: now[0], sleep)
            self.assertEqual(stop.call_count, 2)

    async def test_sonar_sweeps_after_wheels_and_returns_to_center_even_on_cancel(self):
        motor = MockMotor()
        writes = []
        class Servo:
            @property
            def duty_cycle(self):
                return writes[-1][0]
            @duty_cycle.setter
            def duty_cycle(self, value):
                writes.append((value, motor.motion))
        motor.pwm = Mock(channels={15: Servo()})
        now = [0.0]
        async def sleep(delay):
            now[0] += delay
        self.assertTrue(await boot.startup_motion(motor, None, lambda:now[0], sleep, sonar=True))
        self.assertEqual(writes, [(round(n * 65535 / 20000), (0, 0)) for n in (1500,1650,1350,1500,0)])
        writes.clear()
        async def interrupter(delay):
            if len(writes) == 2:
                raise asyncio.CancelledError
        with self.assertRaises(asyncio.CancelledError):
            await boot.startup_sonar(motor, interrupter)
        self.assertEqual(writes[-2:], [(4915, (0, 0)), (0, (0, 0))])

    def test_hardware_failure_is_visible_and_disables_motor(self):
        self.config.write_bytes(builder.boot_data("piecar.toml"))
        args = boot.settings(self.config, self.peer)
        with ExitStack() as scope, patch("piecar_sensors.OsoyooSensors") as sensors, \
                patch("piecar_motor.OsoyooV4", side_effect=OSError):
            motor, sample = boot.hardware(args, scope)
            sensors.return_value.close.assert_called_once()
            self.assertIsNone(sample)
            self.assertIsInstance(motor, MockMotor)
            self.assertFalse(args.drive or args.sensors)
            self.assertEqual(args.mode, "unavailable")
            self.assertEqual(self.trace.summary["error"], "motor_init OSError")
            self.assertEqual(self.trace.summary["hardware"], "unavailable")

    def test_log_export_is_bounded_survives_restart_and_contains_no_peer_ids(self):
        self.trace("mode", "drive-v4")
        self.trace("startup", "before all_black")
        self.trace("peer", PC)
        self.trace.error("sensor_init", OSError(5, PC))
        for index in range(300):
            self.trace("link", "connected" if index % 2 else "disconnected")
        self.assertLess(len(self.trace.report()), 16384)
        self.assertNotIn(PC.encode(), self.trace.report())
        self.assertIn(b"error sensor_init OSError errno=5", self.trace.report())
        resumed = Diagnostics(self.trace.path)
        resumed("service", "restart")
        self.assertIn(b"startup before all_black", resumed.snapshot())
        self.assertLessEqual(len(resumed.snapshot()), 480)
        bootfs = self.root / "PIECAR.LOG"
        bootfs.write_bytes(b"x" * 20000)
        with bootfs.open("r+b") as stream:
            data = export_latest(stream.fileno(), None, self.trace.path)
            with patch("piecar_log.os.fsync") as sync:
                self.assertEqual(export_latest(stream.fileno(), data, self.trace.path), data)
                sync.assert_not_called()
        self.assertEqual(bootfs.read_bytes(), resumed.report())
        self.assertNotIn(PC.encode(), bootfs.read_bytes())

    def test_missing_log_path_never_blocks_diagnostics(self):
        trace = Diagnostics(self.root / "missing" / "file")
        trace("mode", "drive-v4")
        self.assertIn(b"drive-v4", trace.snapshot())
        self.assertIsNone(export_latest(-1, None, trace.path))

    async def test_first_connection_closes_pairing_and_locks_this_boot(self):
        await self.enroll({}, device(Bonded=False), device())
        self.assertIn(b"paired=1 bonded=0", self.trace.report())
        self.assertIn(b"pairing first_pc_trusted", self.trace.snapshot())
        self.assertNotIn(PC.encode(), self.trace.report())
        self.notify.assert_called_once()
        props = self.properties()
        self.assertIn(("Pairable", True), props)
        self.assertLess(props.index(("Pairable", False)), props.index(("Trusted", True)))
        self.assertEqual(self.args.peer, PC)
        self.assertFalse(self.args.pairing)
        saved = boot.settings(self.config, self.peer)
        self.assertEqual(saved.peer, PC)
        for invalid in (device(OTHER, Trusted=True), device(Trusted=False), device(Paired=False, Trusted=True),
                        device(Connected=False, Trusted=True), device(Trusted=True, Blocked=True)):
            self.assertIsNone(authorized_path(invalid, boot.ADAPTER, saved.peer))
        self.assertIsNotNone(authorized_path(device(Trusted=True), boot.ADAPTER, saved.peer))

    async def test_new_boot_accepts_another_pc_despite_saved_bonds(self):
        self.assertEqual(boot.PEER.parent, Path("/run/aidiy-piecar"))
        await self.enroll(device(PC, Trusted=True))
        self.assertEqual(self.args.peer, PC)
        self.peer.unlink()  # OS再起動による /run の初期化
        self.args = boot.settings(self.config, self.peer)
        old = device(PC, Trusted=True, Connected=False)
        await self.enroll(old, {**old, **device(OTHER, Trusted=True)})
        self.assertEqual(self.args.peer, OTHER)
        self.assertIsNone(authorized_path(device(PC, Trusted=True), boot.ADAPTER, self.args.peer))
        self.assertIsNone(authorized_path({}, boot.ADAPTER, self.args.peer))
        self.assertIsNotNone(authorized_path(device(OTHER, Trusted=True), boot.ADAPTER, self.args.peer))
        self.assertEqual(self.peer.read_text(encoding="ascii").strip(), OTHER)

    def test_connection_order_wins_over_listing_order_and_ambiguous_start_is_ignored(self):
        both = {**device(PC), **device(OTHER)}
        first, second = both
        self.assertEqual(boot.first_connected(both, [second, first]), (second, OTHER))
        self.assertEqual(boot.first_connected(both, [first, second]), (first, PC))
        self.assertIsNone(boot.first_connected(both, []))
        self.assertIsNone(boot.first_connected(device(Connected=False, Trusted=True), []))

    def test_incomplete_blocked_or_wrong_adapter_is_ignored(self):
        self.assertFalse(boot.bonds(device(Blocked=True)))
        self.assertFalse(boot.bonds(device(Paired=False)))
        self.assertFalse(boot.bonds(device(Bonded=False)))
        self.assertFalse(boot.bonds({"/org/bluez/hci1/dev_x": next(iter(device().values()))}))


if __name__ == "__main__":
    unittest.main()
