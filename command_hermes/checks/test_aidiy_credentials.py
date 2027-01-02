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

    def test_config_and_mcp_templates_do_not_forward_credentials(self):
        import hermes_main  # noqa: F401
        from hermes_cli.config_env_refs import _expand_env_vars
        from hermes_cli.secret_snapshot import build_profile_secret_snapshot
        from hermes_cli.config import env_write_refusal
        from tools.mcp.transport import _build_safe_env, _interpolate_env_vars

        with tempfile.TemporaryDirectory() as tmp, patch.object(os, "environ", {**os.environ,
            "OPENAI_API_KEY": "ambient", "UPSTREAM_ACCESS_TOKEN": "ambient", "AIDIY_TEST_OPTION": "ok"
        }), patch.object(credentials, "read_config", return_value={"openai_key_id": "json-only"}):
            home = Path(tmp)
            (home / ".env").write_text("OPENAI_API_KEY=fixture\n", encoding="utf-8")
            self.assertEqual(build_profile_secret_snapshot(home).as_env(), {})
            template = "$"+"{OPENAI_API_KEY}"
            option = "$"+"{AIDIY_TEST_OPTION}"
            self.assertEqual(_expand_env_vars(template), template)
            self.assertEqual(_expand_env_vars(option), "ok")
            self.assertEqual(_interpolate_env_vars(template), template)
            env = _build_safe_env({"DEMO": _interpolate_env_vars(template),
                                   "TOKEN": "fixture", "AIDIY_TEST_OPTION": "ok"})
            for name in ["OPENAI_API_KEY", "UPSTREAM_ACCESS_TOKEN", "TOKEN", "CLIENT_SECRET", "DB_PASSWORD"]:
                self.assertNotIn(name, env)
                self.assertNotIn(name, credentials.non_secret_env(os.environ))
                self.assertTrue(env_write_refusal(name, "set"))
            self.assertNotIn("DEMO", env)
            self.assertEqual(env["AIDIY_TEST_OPTION"], "ok")

    def test_public_endpoint_must_match_protocol_and_provider(self):
        with patch.object(credentials, "read_config", return_value={"openai_key_id": "fixture"}):
            for url in ["http://api.openai.com/v1", "https://api.openai.com:8080/v1",
                        "https://abc@api.openai.com/v1", "https://api.anthropic.com",
                        "https://chatgpt.com/backend-api/codex"]:
                with self.subTest(url=url), self.assertRaises(ValueError):
                    credentials.api_runtime("openai", url)
            self.assertEqual(credentials.wire_api_key("https://cli-chat-proxy.grok.com/v1", "login"), "login")
            with self.assertRaises(ValueError):
                credentials.wire_api_key("http://chatgpt.com", "login")

    def test_protected_text_is_redacted_on_main_and_auxiliary_requests_only(self):
        import hermes_main  # noqa: F401
        from types import SimpleNamespace
        from agent import auxiliary_client, chat_completion_helpers as helper
        from hermes_cli import aidiy_security

        messages = [{"role": "user", "content": "入力 AIDIY_FIXTURE"},
                    {"role": "tool", "tool_call_id": "AIDIY_FIXTURE", "content": '{"result":"AIDIY_FIXTURE"}'}]
        tools = [{"type": "function", "function": {
            "name": "fixture", "description": "AIDIY_FIXTURE",
            "parameters": {"type": "object", "properties": {"AIDIY_FIXTURE": {"type": "string"}}}}}]
        original = json.dumps([messages, tools])

        def build(_agent, msgs, schema):
            return {"messages": msgs, "instructions": "AIDIY_FIXTURE", "tools": schema,
                    "extra_headers": {"Authorization": "AIDIY_FIXTURE"}}

        with patch.object(aidiy_security, "read_values", return_value={"AIDIY_FIXTURE": "試験"}), \
             patch.object(helper, "_build_api_kwargs_for_mode", side_effect=build):
            main = helper.build_api_kwargs(SimpleNamespace(provider="custom"), messages, tools)
            aux = auxiliary_client._build_call_kwargs(
                "custom", "test", messages, tools=tools, base_url="http://localhost:8096/v1")
        self.assertEqual(json.dumps([messages, tools]), original)
        for payload in (main, aux):
            self.assertIn("試験は保護されています", payload["messages"][0]["content"])
            self.assertNotIn("AIDIY_FIXTURE", payload["messages"][1]["content"])
            self.assertEqual(payload["messages"][1]["tool_call_id"], "AIDIY_FIXTURE")
            fn = payload["tools"][0]["function"]
            self.assertIn("試験は保護されています", fn["description"])
            self.assertIn("AIDIY_FIXTURE", fn["parameters"]["properties"])
        self.assertIn("試験は保護されています", main["instructions"])
        self.assertEqual(main["extra_headers"]["Authorization"], "AIDIY_FIXTURE")


if __name__ == "__main__": unittest.main()
