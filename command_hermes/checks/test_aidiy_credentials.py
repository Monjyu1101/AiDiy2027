# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import json
import os
import sys
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from hermes_cli import aidiy_credentials as credentials

class CredentialsTest(unittest.TestCase):
    def test_runtime_and_sdk_cannot_adopt_environment_keys(self):
        import core
        sys.modules.setdefault("agent", core)
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "base"))
        from hermes_cli.runtime_provider import resolve_runtime_provider
        from core import auxiliary_client, anthropic_credentials
        with patch.object(os, "environ", {"OPENAI_API_KEY": "env-fixture", "ANTHROPIC_API_KEY": "env-fixture"}), \
             patch.object(credentials, "read_config", return_value={"openai_key_id": "json-openai", "claude_key_id": "json-claude"}), \
             patch.object(auxiliary_client, "_aux_probe_active", return_value=False), \
             patch.object(auxiliary_client, "_openai_http_client_kwargs", return_value={}), \
             patch.object(auxiliary_client, "_apply_required_codex_headers"), \
             patch.object(auxiliary_client, "OpenAI") as sdk:
            self.assertEqual(resolve_runtime_provider(requested="openai")["api_key"], "json-openai")
            auxiliary_client._create_openai_client(api_key="untrusted", base_url="https://api.openai.com/v1")
            self.assertEqual(sdk.call_args.kwargs["api_key"], "json-openai")
            self.assertEqual(anthropic_credentials.resolve_anthropic_api_key("untrusted"), "json-claude")
            with patch.object(credentials, "read_config", return_value={}):
                with self.assertRaisesRegex(ValueError, "AiDiy_key.json"):
                    auxiliary_client._create_openai_client(api_key=None, base_url="https://api.openai.com/v1")
            self.assertEqual(sdk.call_count, 1)

    def test_json_keys_ignore_environment_and_refresh_without_fallback(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(os, "environ", {
            "OPENAI_API_KEY": "env-openai", "ANTHROPIC_API_KEY": "env-claude",
            "GEMINI_API_KEY": "env-google", "OPENROUTER_API_KEY": "env-router",
        }):
            path = Path(folder) / "AiDiy_key.json"
            with patch.object(credentials, "KEY_FILE", path):
                for provider, name in credentials.KEYS.items():
                    if provider == "ollama_chat": continue
                    path.write_text(json.dumps({name: "json-first"}), encoding="utf-8")
                    self.assertEqual(credentials.api_runtime(provider, supplied_key="override")["api_key"], "json-first")
                    path.write_text(json.dumps({name: "json-rotated"}), encoding="utf-8")
                    self.assertEqual(credentials.api_runtime(provider)["api_key"], "json-rotated")
                    for value in ["{}", "invalid", json.dumps({name: "< placeholder >"})]:
                        path.write_text(value, encoding="utf-8")
                        with self.assertRaisesRegex(ValueError, "AiDiy_key.json"):
                            credentials.api_runtime(provider)
                path.write_text('{"openai_key_id":"json-only"}', encoding="utf-8")
                self.assertEqual(credentials.configured_secret("OPENAI_API_KEY"), "json-only")
                self.assertIsNone(credentials.configured_secret("ANTHROPIC_API_KEY"))
                self.assertEqual(os.environ["OPENAI_API_KEY"], "env-openai")
                with self.assertRaises(ValueError):
                    credentials.api_runtime("custom", "https://api.openai.com.attacker.test/v1")

    def test_local_is_keyless_and_freeai_is_separate(self):
        with patch.object(credentials, "read_config", return_value={"google_key_id": "google", "freeai_key_id": "free"}):
            self.assertEqual(credentials.api_runtime("freeai")["api_key"], "free")
            self.assertEqual(credentials.api_runtime("local_chat")["api_key"], "no-key-required")
            self.assertEqual(credentials.api_runtime("ollama_chat")["api_key"], "no-key-required")
            self.assertEqual(credentials.wire_api_key("https://generativelanguage.googleapis.com/v1beta/openai", "free"), "free")
            with self.assertRaises(ValueError):
                credentials.wire_api_key("https://generativelanguage.googleapis.com/v1beta/openai", "env-key")

if __name__ == "__main__": unittest.main()
