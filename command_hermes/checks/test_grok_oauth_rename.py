"""Grok OAuth grants created before the AiDiy provider rename."""
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "base"))
import core
sys.modules.setdefault("agent", core)
from hermes_cli import auth


class GrokOAuthRenameTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        self.store = root / "hermes" / "auth.json"
        self.store.parent.mkdir()
        self.global_store = root / "global.json"
        self.enterContext(patch.object(os, "environ", {
            "HOME": str(root), "USERPROFILE": str(root),
            "HERMES_HOME": str(self.store.parent), "GROK_HOME": str(root / "grok"),
        }))
        self.enterContext(patch.object(auth, "_global_auth_file_path", return_value=self.global_store))
        self.tokens = {"access_token": "test-access", "refresh_token": "test-refresh"}

    def save(self, payload):
        self.store.write_text(json.dumps(payload), encoding="utf-8")

    def load(self):
        return json.loads(self.store.read_text(encoding="utf-8"))

    def test_migrates_provider_state_and_active_selection_once(self):
        self.save({"providers": {"xai_oauth": {"tokens": self.tokens}, "other": {"id": 1}},
                   "active_provider": "xai_oauth"})
        self.assertEqual(auth.get_active_provider(), "grok_oauth")
        self.assertEqual(auth._read_grok_oauth_tokens()["tokens"], self.tokens)
        self.assertEqual(self.load()["providers"], {"other": {"id": 1}})
        self.assertEqual(self.load()["active_provider"], "grok_oauth")
        with patch.object(auth, "_write_grok_cli_tokens", side_effect=AssertionError("second import")):
            self.assertEqual(auth._read_grok_oauth_tokens()["tokens"], self.tokens)

    def test_uses_old_pool_if_current_grant_is_incomplete(self):
        api_key = {"auth_type": "api_key", "access_token": "test-api-key"}
        self.save({"providers": {"grok_oauth": {"tokens": {"access_token": "incomplete"}}},
                   "credential_pool": {"xai_oauth": [self.tokens, api_key]}})
        self.assertEqual(auth._read_grok_oauth_tokens()["tokens"], self.tokens)
        self.assertEqual(self.load()["credential_pool"], {"grok_oauth": [api_key]})

    def test_old_api_key_is_available_without_shared_login(self):
        from agent.credential_pool import load_pool

        keys = [{"auth_type": "api_key", "id": name, "access_token": name}
                for name in ("current-test-key", "legacy-test-key")]
        self.save({"credential_pool": {"grok_oauth": [keys[0]], "xai_oauth": [keys[1]]}})
        self.assertEqual([entry.id for entry in load_pool("grok_oauth").entries()],
                         [key["id"] for key in keys])
        self.assertFalse(auth._grok_cli_auth_path().exists())

    def test_shared_login_has_priority_over_both_stored_names(self):
        auth._write_grok_cli_tokens(self.tokens)
        other = {"access_token": "other-access", "refresh_token": "other-refresh"}
        self.save({"providers": {"xai_oauth": {"tokens": other}, "grok_oauth": {"tokens": other}}})
        self.assertEqual(auth._read_grok_oauth_tokens()["tokens"], self.tokens)
        self.assertEqual(self.load()["providers"], {})

    def test_current_name_has_priority_over_old_name_in_same_file(self):
        self.save({"providers": {"xai_oauth": {"tokens": {**self.tokens, "access_token": "old"}}},
                   "credential_pool": {"grok_oauth": [self.tokens]}})
        self.assertEqual(auth._read_grok_oauth_tokens()["tokens"], self.tokens)

    def test_write_failure_preserves_legacy_grant(self):
        payload = {"providers": {"xai_oauth": {"tokens": self.tokens}}}
        self.save(payload)
        with patch.object(auth, "_write_grok_cli_tokens", side_effect=OSError("test write failure")):
            with self.assertRaises(OSError):
                auth._read_grok_oauth_tokens()
        self.assertEqual(self.load(), payload)

    def test_logout_before_first_read_clears_profile_and_global_copies(self):
        payload = {"providers": {"xai_oauth": {"tokens": self.tokens}}, "active_provider": "xai_oauth"}
        self.save(payload)
        self.global_store.write_text(json.dumps(payload), encoding="utf-8")
        self.assertTrue(auth.clear_provider_auth())
        self.assertIsNone(auth.get_active_provider())
        with self.assertRaises(auth.AuthError) as caught:
            auth._read_grok_oauth_tokens()
        self.assertEqual(caught.exception.code, "grok_auth_missing")
