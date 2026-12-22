import argparse
from contextlib import contextmanager
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

PATH = Path(__file__).resolve().parents[1] / "raspi" / "start-direct.py"
spec = importlib.util.spec_from_file_location("start_direct", PATH)
start = importlib.util.module_from_spec(spec)
spec.loader.exec_module(start)

GO = "Interface p2p-wlan0-0\n\ttype P2P-GO\n"


class Startup(unittest.TestCase):
    def test_only_selected_radio_go_and_ambiguity(self):
        noise = "Interface wlan0\n\ttype AP\nInterface p2p-wlan1-0\n\ttype P2P-GO\n"
        self.assertIsNone(start.group_interface(noise, "wlan0"))
        self.assertEqual(start.group_interface(noise + GO, "wlan0"), "p2p-wlan0-0")
        self.assertEqual(start.group_interface(noise, "wlan0", "p2p-wlan1-0"), "p2p-wlan1-0")
        with self.assertRaises(ValueError):
            start.group_interface(GO + GO.replace("-0", "-1"), "wlan0")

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
