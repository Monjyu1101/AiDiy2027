# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""Verify the setup entry points without installing software or printing."""
import importlib.util
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class SetupSumatraChoiceTests(unittest.TestCase):
    def setUp(self):
        self.root = load("root_setup", "_setup.py")
        self.backend = self.root._load_folder_module("backend_server")
        import windows_sumatra

        self.install = self.enterContext(patch.object(
            windows_sumatra, "install", return_value=("ok", "installed")))
        self.enterContext(patch.object(self.backend, "check_uv_installed", return_value=True))
        self.sync = self.enterContext(patch.object(self.backend, "run_command", return_value=True))
        self.enterContext(patch("builtins.print"))

    def test_standalone_asks_only_in_manual_windows_setup(self):
        for platform, keys, expected in [
            ("win32", [b"y", b"y"], True),
            ("win32", [b"y", b"n"], False),
            ("win32", [b"a"], False),
            ("linux", [b"y"], False),
            ("darwin", [b"y"], False),
        ]:
            with self.subTest(platform=platform, keys=keys), patch.object(sys, "platform", platform), \
                    patch.object(sys, "argv", ["_setup.py"]), \
                    patch.object(self.backend, "_read_single_key", side_effect=keys) as read_key:
                self.install.reset_mock()
                self.sync.reset_mock()
                self.backend.main()
                self.sync.assert_called_once()
                self.assertEqual(self.install.call_count, int(expected))
                self.assertEqual(read_key.call_count, len(keys))
                if len(keys) == 2:
                    self.assertEqual(read_key.call_args.args[1], b"n")

    def test_standalone_auto_flag_does_not_prompt_or_install(self):
        with patch.object(sys, "platform", "win32"), patch.object(sys, "argv", ["_setup.py", "--auto"]), \
                patch.object(self.backend, "_read_single_key") as read_key:
            self.backend.main()
        self.sync.assert_called_once()
        read_key.assert_not_called()
        self.install.assert_not_called()

    def test_standalone_cancel_does_not_sync_or_install(self):
        with patch.object(sys, "platform", "win32"), patch.object(sys, "argv", ["_setup.py"]), \
                patch.object(self.backend, "_read_single_key", return_value=b"n"):
            self.backend.main()
        self.sync.assert_not_called()
        self.install.assert_not_called()

    def test_root_passes_manual_choice_and_skips_optional_prompt_in_auto(self):
        for platform, start_key, optional_answer, backend_enabled, auto_flag in [
            ("win32", b"y", True, True, False),
            ("win32", b"y", False, True, False),
            ("win32", b"y", True, False, False),
            ("linux", b"y", True, True, False),
            ("win32", b"a", True, True, False),
            ("win32", None, True, True, True),
        ]:
            with self.subTest(platform=platform, start_key=start_key, answer=optional_answer,
                              backend_enabled=backend_enabled, auto_flag=auto_flag):
                prompts = []
                def read_key(valid, default):
                    if not prompts and start_key is not None:
                        return start_key
                    return default

                real_ask = self.root.ask_yes_no
                def ask(prompt, default="n"):
                    prompts.append(prompt)
                    if prompt.startswith("Core / Apps のセットアップ"):
                        return backend_enabled
                    if "Sumatra PDF" in prompt:
                        self.assertEqual(default, "n")
                        return optional_answer
                    return real_ask(prompt, default)

                self.install.reset_mock()
                with patch.object(sys, "platform", platform), \
                        patch.object(self.root, "_read_single_key", side_effect=read_key), \
                        patch.object(self.root, "ask_yes_no", side_effect=ask), \
                        patch.object(self.root, "ask_download_mode", return_value="no"):
                    choices = self.root.collect_setup_choices(auto=auto_flag)
                    offered = platform == "win32" and start_key == b"y" and backend_enabled
                    self.assertEqual(sum("Sumatra PDF" in p for p in prompts), int(offered))
                    self.assertIs(choices["install_sumatra"], offered and optional_answer)
                    if choices["backend"]:
                        self.assertTrue(self.backend.setup(choices))
                    self.assertEqual(self.install.call_count, int(offered and optional_answer))

    def test_no_opt_in_does_not_install_and_failure_does_not_block_setup(self):
        with patch.object(sys, "platform", "win32"):
            self.assertTrue(self.backend.setup())
            self.install.assert_not_called()
            self.install.return_value = ("warning", "offline")
            self.assertTrue(self.backend.setup({"install_sumatra": True}))
            self.install.assert_called_once()
