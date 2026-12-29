import argparse
from contextlib import contextmanager, nullcontext
import logging
import importlib.util
from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest
from unittest.mock import Mock, call, patch

PATH = Path(__file__).resolve().parents[1] / "raspi" / "core.py"
spec = importlib.util.spec_from_file_location("start_direct", PATH)
start = importlib.util.module_from_spec(spec)
spec.loader.exec_module(start)

GO = "Interface p2p-wlan0-0\n\ttype P2P-GO\n"


class Startup(unittest.TestCase):
    def test_boot_motion_is_once_per_os_boot_and_before_radio(self):
        with tempfile.TemporaryDirectory() as tmp:
            marker = Path(tmp) / "start"
            motor, factory = Mock(), Mock()
            factory.return_value = motor
            with patch.object(start, "sleep") as wait:
                self.assertTrue(start.boot_motion(factory, marker))
                self.assertFalse(start.boot_motion(factory, marker))
            factory.assert_called_once_with()
            self.assertEqual(motor.mock_calls, [call.stop(), call.drive(-1, 1, speed=1), call.stop(),
                                                call.drive(1, -1, speed=1), call.stop(), call.close()])
            self.assertEqual(wait.call_args_list, [call(.08), call(.15), call(.08)])
        events = []
        @contextmanager
        def radio(*args):
            events.append("radio")
            yield object()
        args = argparse.Namespace(managed_radio=True, drive=True, radio="wlan0", cert=PATH)
        device = SimpleNamespace(pin_factory=SimpleNamespace(close=lambda: events.append("GPIO closed")))
        with patch.dict("sys.modules", {"gpiozero": SimpleNamespace(Device=device),
                                        "piecar_motor": SimpleNamespace(OsoyooV4=factory),
                                        "direct_radio": SimpleNamespace(managed_radio=radio, mark=events.append)}), \
             patch.object(start, "boot_motion", side_effect=lambda _: events.append("boot") or True), \
             patch.object(start, "supervise", side_effect=lambda *_: events.append("listen")), \
             patch.object(start, "dual_standby", side_effect=lambda *_: events.append("dual")):
            start.start_radio(args)
            self.assertTrue(args.announce_boot)
            args.drive = False
            start.start_radio(args)
            args.managed_radio, args.drive = False, True
            start.start_radio(args)
        self.assertIsNone(device.pin_factory)
        self.assertEqual(events, ["boot", "GPIO closed", "boot motion stopped", "radio", "dual",
                                  "radio", "listen", "listen"])

    def test_boot_error_releases_gpio_without_starting_radio(self):
        args = argparse.Namespace(managed_radio=True, drive=True)
        factory = Mock()
        device = SimpleNamespace(pin_factory=factory)
        radio = Mock()
        history = Mock()
        with patch.dict("sys.modules", {"gpiozero": SimpleNamespace(Device=device),
                                        "piecar_motor": SimpleNamespace(OsoyooV4=Mock()),
                                        "direct_radio": radio}), \
             patch.object(start, "log_export", return_value=nullcontext(history)), \
             patch.object(start, "boot_motion", side_effect=RuntimeError("interrupted")), \
             self.assertRaisesRegex(RuntimeError, "interrupted"):
            start.start_radio(args)
        history.event.assert_called_with("走行部", "ブート確認失敗", level=logging.ERROR)
        factory.close.assert_called_once_with()
        self.assertIsNone(device.pin_factory)
        radio.managed_radio.assert_not_called()

    def test_interrupted_motion_stops_without_automatic_retry(self):
        with tempfile.TemporaryDirectory() as tmp:
            marker = Path(tmp) / "motion"
            motor = Mock()
            with patch.object(start, "sleep", side_effect=KeyboardInterrupt), self.assertRaises(KeyboardInterrupt):
                start.boot_motion(lambda: motor, marker)
            self.assertEqual(motor.mock_calls[-2:], [call.stop(), call.close()])
            with self.assertRaises(RuntimeError):
                start.boot_motion(lambda: motor, marker)
            motor.drive.assert_called_once_with(-1, 1, speed=1)

    def test_only_selected_radio_go_and_ambiguity(self):
        noise = "Interface wlan0\n\ttype AP\nInterface p2p-wlan1-0\n\ttype P2P-GO\n"
        self.assertIsNone(start.group_interface(noise, "wlan0"))
        self.assertEqual(start.group_interface(noise + GO, "wlan0"), "p2p-wlan0-0")
        self.assertEqual(start.group_interface(noise, "wlan0", "p2p-wlan1-0"), "p2p-wlan1-0")
        with self.assertRaises(ValueError):
            start.group_interface(GO + GO.replace("-0", "-1"), "wlan0")

    def test_resuming_discovery_and_changing_mode_reset_progress_once(self):
        args = argparse.Namespace(radio="wlan0", group_interface=None, drive=False)
        managed = Mock(group=None, serving=False, needs_discovery=False, passive=False)
        # 探索中に交渉を開始。解放後に探索を再開し、受信待機を一度挟んで探索へ。
        moments = iter([0., 1., 21., 66., 111., 156.])
        now = 0.

        def poll():
            nonlocal now
            now = next(moments, None)
            if now is None:
                raise KeyboardInterrupt
            if now == 1.:
                managed.needs_discovery = True

        def discover():
            if now == 1.:
                return None
            managed.needs_discovery = False
            managed.passive = now == 66.
            return True

        managed.poll.side_effect = poll
        managed.discover.side_effect = discover
        with patch.dict("sys.modules", direct_radio=Mock(DISCOVERY_SECONDS=45)), patch.object(start, "output", return_value=""), \
             patch.object(start, "monotonic", lambda: now), patch.object(start, "sleep"), \
             self.assertRaises(KeyboardInterrupt):
            start.supervise(args, managed)
        self.assertEqual(managed.report.call_args_list, [
            call("p2p scanning"), call("p2p scanning"), call("p2p listening"), call("p2p scanning")])
        managed.command.assert_called_once_with("p2p_stop_find")

    def test_managed_discovery_recovers_after_both_modes_were_unavailable(self):
        args = argparse.Namespace(radio="wlan0", group_interface=None, drive=False)
        managed = Mock(group=None, serving=False, needs_discovery=False, passive=False)
        now = 0.
        attempts = []

        def wait(seconds):
            nonlocal now
            now = round(now + seconds, 3)
            if now > 91:
                raise KeyboardInterrupt

        def discover():
            attempts.append(now)
            managed.retry_find_at = 45. if now < 45 else 90.
            return now >= 90

        managed.discover.side_effect = discover
        with patch.dict("sys.modules", direct_radio=Mock(DISCOVERY_SECONDS=45)), \
             patch.object(start, "output", return_value=""), patch.object(start, "sleep", wait), \
             patch.object(start, "monotonic", lambda: now), self.assertRaises(KeyboardInterrupt):
            start.supervise(args, managed)
        self.assertEqual(attempts, [0., 2., 4., 6., 8., 10., 45., 90.])
        self.assertEqual(managed.report.call_args_list, [call("discovery unavailable"), call("p2p scanning")])

    def test_managed_disconnect_stops_server_then_ip_then_group_and_listens_again(self):
        iface = "p2p-wlan0-0"
        events = []
        managed = Mock(group=None, serving=False)

        def command(*args):
            events.append(args[0])
            if args[0] == "p2p_find":
                self.assertFalse(managed.serving)
                if events.count("p2p_find") == 2:
                    raise KeyboardInterrupt
                managed.group = iface
            elif args[0] == "p2p_group_remove":
                self.assertEqual(args, ("p2p_group_remove", iface))
                managed.group = None
            return "OK"

        def output(*args):
            if args[:2] == ("iw", "dev"):
                return GO if managed.group else ""
            return "inet 172.31.250.1/24"

        @contextmanager
        def child(*args, monitor):
            if monitor == "service":
                self.assertIn("--one-session", args)
            events.append("start-" + monitor)
            proc = Mock()
            proc.poll.return_value = 0 if monitor == "service" else None
            yield proc
            events.append("stop-" + monitor)

        managed.discover.side_effect = lambda: command("p2p_find") == "OK"
        managed.command.side_effect = command
        args = argparse.Namespace(radio="wlan0", group_interface=None, cert="cert", key="key",
                                  token_file="token", drive=False, no_camera=False)
        with patch.dict("sys.modules", direct_radio=Mock(DISCOVERY_SECONDS=45)), patch.object(start, "output", output), \
             patch.object(start, "child", child), patch.object(start, "sleep"), self.assertRaises(KeyboardInterrupt):
            start.supervise(args, managed)
        self.assertEqual(events, ["p2p_find", "start-network", "start-service", "stop-service",
                                  "stop-network", "p2p_group_remove", "p2p_find"])

    def test_go_visible_before_started_discards_previous_station_state_once(self):
        managed = Mock(group=None, serving=False)
        args = argparse.Namespace(radio="wlan0", group_interface=None, drive=False)
        # STARTED が来ず、WPS 中に iw からも消える場合。サービスは起動しない。
        with patch.dict("sys.modules", direct_radio=Mock(DISCOVERY_SECONDS=45)), \
             patch.object(start, "output", side_effect=[GO, "", "", KeyboardInterrupt]), \
             patch.object(start, "sleep"), patch.object(start, "child") as launch, \
             self.assertRaises(KeyboardInterrupt):
            start.supervise(args, managed)
        managed.begin_group.assert_called_once_with("p2p-wlan0-0")
        managed.note_station.assert_called_once()
        managed.lost_before_service.assert_called_once_with()
        launch.assert_not_called()

    def test_release_never_selects_a_different_group_or_reuses_a_stuck_one(self):
        remove = Mock()
        start.release_group("p2p-wlan0-0", lambda: "p2p-wlan0-1", remove)
        remove.assert_not_called()
        with patch.object(start, "monotonic", side_effect=[0, 5]), self.assertRaises(RuntimeError):
            start.release_group("p2p-wlan0-0", lambda: "p2p-wlan0-0", remove)
        remove.assert_called_once_with("p2p_group_remove", "p2p-wlan0-0")

    def test_listen_start_fresh_group_and_stop_in_reverse_order(self):
        events = []
        groups = iter(["", GO, GO, GO, "", ""])
        proc = type("Process", (), {"poll": lambda self: None})()

        def commands(*args):
            if args[:2] == ("iw", "dev"):
                try:
                    return next(groups)
                except StopIteration:
                    raise KeyboardInterrupt
            if args[0] == "wpa_cli":
                events.append(args[3])
                return "OK"
            return "inet 172.31.250.1/24"

        @contextmanager
        def child(*args):
            kind = "ip" if args[0] == "sh" else "serve"
            events.append("start-" + kind)
            self.assertNotIn("--drive", args)
            yield proc
            events.append("stop-" + kind)

        args = argparse.Namespace(radio="wlan0", group_interface=None, cert="cert", key="key",
                                  token_file="token", drive=False, no_camera=False)
        with patch.object(start, "output", commands), patch.object(start, "child", child), patch.object(start, "sleep"):
            with self.assertRaises(KeyboardInterrupt):
                start.supervise(args)
        self.assertEqual(events, ["p2p_listen", "start-ip", "start-serve", "stop-serve", "stop-ip",
                                  "p2p_listen", "p2p_stop_find"])
