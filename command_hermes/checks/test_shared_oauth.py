# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""共有ログインのテスト。通信や実際の認証ストアは使わない。"""

from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
import json
from types import SimpleNamespace
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import hermes_main  # noqa: F401, CLI と同じ import 経路にする
from hermes_cli import auth
from hermes_cli.runtime_provider import resolve_runtime_provider


class SharedOAuthTest(unittest.TestCase):
    def setUp(self):
        home = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.object(os, "environ", {**os.environ,
            "HOME": str(home), "USERPROFILE": str(home), "HERMES_HOME": str(home / "hermes"),
            "CODEX_HOME": str(home / "codex"), "GROK_HOME": str(home / "grok"),
        }))
        self.profile = home / "hermes" / "auth.json"
        self.shared = home / "codex" / "auth.json"
        self.profile.parent.mkdir()
        self.shared.parent.mkdir()
        self.enterContext(patch.object(auth, "_global_auth_file_path", return_value=None))
        self.tokens = {"access_token": "access-fixture", "refresh_token": "refresh-fixture"}

    def test_priority_and_logout(self):
        self.profile.write_text(json.dumps({"providers": {"openai-codex": {"tokens": {
            **self.tokens, "access_token": "other-fixture"}}, "other": {"preserved": True}}}), encoding="utf-8")
        self.shared.write_text(json.dumps({"tokens": self.tokens, "extra": True}), encoding="utf-8")
        with patch.object(auth, "refresh_codex_oauth_pure", side_effect=AssertionError("refresh")):
            self.assertTrue(auth.get_codex_auth_status()["logged_in"])
            self.assertEqual(auth.resolve_codex_runtime_credentials(read_only=True)["api_key"], "access-fixture")
        self.assertEqual(json.loads(self.profile.read_text(encoding="utf-8"))["providers"],
                         {"other": {"preserved": True}})
        self.assertTrue(auth.clear_provider_auth("openai-codex"))
        self.assertEqual(json.loads(self.shared.read_text(encoding="utf-8")), {"extra": True})
        self.assertFalse(auth.get_codex_auth_status()["logged_in"])

    def test_migration_retries_after_write_error(self):
        payload = {"providers": {"openai-codex": {"tokens": self.tokens}}}
        self.profile.write_text(json.dumps(payload), encoding="utf-8")
        with patch.object(auth, "_write_codex_cli_auth", side_effect=OSError("fixture")):
            with self.assertRaises(OSError):
                auth._read_codex_tokens()
        self.assertEqual(json.loads(self.profile.read_text(encoding="utf-8")), payload)
        self.assertEqual(auth._read_codex_tokens()["tokens"], self.tokens)
        self.assertEqual(json.loads(self.shared.read_text(encoding="utf-8"))["tokens"], self.tokens)

    def test_refresh_uses_only_shared_file_and_honors_expected_account(self):
        auth._save_codex_tokens(self.tokens)
        new_tokens = {"access_token": "new-access", "refresh_token": "new-refresh"}
        with patch.object(auth, "refresh_codex_oauth_pure", return_value=new_tokens) as refresh:
            with self.assertRaises(auth.AuthError):
                auth.resolve_codex_runtime_credentials(force_refresh=True, expected_access_token="another-account")
            refresh.assert_not_called()
            self.assertEqual(auth.resolve_codex_runtime_credentials(
                force_refresh=True, expected_access_token="access-fixture")["api_key"], "new-access")
            refresh.assert_called_once()
        self.assertEqual(json.loads(self.shared.read_text(encoding="utf-8"))["tokens"], new_tokens)
        self.assertFalse(self.profile.exists())

    def test_grok_runtime_and_refresh(self):
        auth._write_grok_cli_tokens(self.tokens)
        with patch("hermes_cli.auth_xai._xai_access_token_is_expiring", return_value=False):
            rt = resolve_runtime_provider(requested="grok_oauth")
            self.assertEqual((rt["api_mode"], rt["api_key"]), ("codex_responses", "access-fixture"))
        with patch("hermes_cli.auth_xai._xai_resolve_token_endpoint", return_value="https://fixture.invalid/"), \
             patch.object(auth, "refresh_xai_oauth_pure", return_value={
                 "access_token": "refreshed", "refresh_token": "new-refresh", "last_refresh": "2026-01-01"
             }) as refresh:
            auth.resolve_grok_oauth_runtime_credentials(force_refresh=True)
            refresh.assert_called_once()
        self.assertEqual(auth._read_grok_oauth_tokens()["tokens"]["access_token"], "refreshed")
        self.assertFalse(self.profile.exists())

    def test_auth_add_uses_shared_store_only_and_status_omits_tokens(self):
        from hermes_cli import auth_commands
        output = StringIO()
        with redirect_stdout(output), redirect_stderr(output), \
             patch.object(auth_commands, "load_pool", side_effect=AssertionError("pool")), \
             patch.object(auth_commands, "_codex_login", return_value={"tokens": self.tokens}), \
             patch.object(auth, "_xai_oauth_device_code_login", return_value={"tokens": self.tokens}) as login:
            for provider in ("openai-codex", "grok_oauth"):
                args = SimpleNamespace(provider=provider, auth_action="add", no_browser=True)
                auth_commands.auth_command(args)
                args.auth_action = "status"
                auth_commands.auth_command(args)
            self.assertFalse(login.call_args.kwargs["open_browser"])
        self.assertEqual(json.loads(self.shared.read_text(encoding="utf-8"))["tokens"], self.tokens)
        self.assertEqual(auth._read_grok_oauth_tokens()["tokens"]["access_token"], "access-fixture")
        self.assertEqual(output.getvalue().count("ログイン済み"), 2)
        self.assertNotIn("fixture", output.getvalue())
        self.assertFalse(self.profile.exists())

    def test_auth_rejects_key_input_before_opening_pool(self):
        from hermes_cli import auth_commands
        with patch.object(auth_commands, "load_pool", side_effect=AssertionError("pool")), \
             patch.object(auth_commands, "_codex_login", side_effect=AssertionError("oauth")):
            for name in ("anthropic", "openai-codex", "openrouter", "grok_oauth"):
                with self.assertRaisesRegex(SystemExit, "AiDiy_key.json"):
                    auth_commands.auth_command(SimpleNamespace(provider=name, auth_action="add", api_key="fixture"))
        self.assertFalse(self.profile.exists())
        self.assertFalse(self.shared.exists())
