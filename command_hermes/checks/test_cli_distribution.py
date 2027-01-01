"""The CLI distribution has no upstream dashboard and keeps shared runtime features."""

import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import hermes_main  # Install the same module layout as the management CLI.
from hermes_cli import profile_model


class CliDistributionTests(unittest.TestCase):
    def test_management_help_keeps_cli_commands_without_dashboard(self):
        with tempfile.TemporaryDirectory() as home:
            result = subprocess.run(
                [sys.executable, str(ROOT / "hermes_main.py"), "--help"],
                env={**os.environ, "HOME": home, "USERPROFILE": home, "HERMES_HOME": home},
                capture_output=True, encoding="utf-8", errors="replace", timeout=30, check=True,
            )
        commands = {line.split()[0] for line in result.stdout.splitlines() if line.startswith("  ") and line.strip()}
        self.assertTrue({"auth", "model", "doctor", "mcp", "profile", "acp", "tools"} <= commands)
        self.assertFalse({"dashboard", "serve", "desktop", "gui", "update", "uninstall", "webapp"} & commands)
        self.assertIn("prompt_toolkit TUI", result.stdout)
        self.assertIn("auth add openai-codex", result.stdout)
        self.assertIn("auth add grok_oauth", result.stdout)
        self.assertIn("AiDiy_key.json", result.stdout)
        self.assertNotIn("auth remove", result.stdout)
        self.assertNotIn("pooled credential", result.stdout)

    def test_management_cli_rejects_inline_key_without_echo(self):
        with tempfile.TemporaryDirectory() as home:
            env = {k: os.environ[k] for k in ("SYSTEMROOT", "WINDIR", "COMSPEC", "PATH", "TEMP", "TMP")
                   if k in os.environ}
            env.update(HOME=home, USERPROFILE=home, HERMES_HOME=home, PYTHONUTF8="1")
            for args in (["chat", "--api-key", "rejected-fixture"], ["--api-key=rejected-fixture", "chat"]):
                with self.subTest(args=args):
                    result = subprocess.run([sys.executable, str(ROOT / "hermes_main.py"), *args],
                                            env=env, capture_output=True, encoding="utf-8", timeout=30)
                    self.assertEqual(result.returncode, 2)
                    self.assertIn("AiDiy_key.json", result.stderr)
                    self.assertNotIn("rejected-fixture", result.stdout + result.stderr)

    def test_profile_model_write_preserves_same_provider_endpoint_without_dashboard(self):
        from hermes_constants import get_hermes_home

        with tempfile.TemporaryDirectory() as profile:
            with patch.object(profile_model, "load_config", return_value={
                "model": {"provider": "openrouter", "base_url": "https://example.invalid",
                          "context_length": 42}
            }), patch.object(profile_model, "save_config") as save:
                save.side_effect = lambda _: self.assertEqual(get_hermes_home(), Path(profile))
                profile_model._write_profile_model(Path(profile), "openrouter", "test/model")
                saved = save.call_args.args[0]["model"]
        self.assertEqual(saved["base_url"], "https://example.invalid")
        self.assertEqual(saved["default"], "test/model")
        self.assertNotIn("context_length", saved)
        self.assertNotIn("hermes_cli.web_server", sys.modules)
