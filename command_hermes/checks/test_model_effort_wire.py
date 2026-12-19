# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
"""Verify exact reasoning levels in the wire policy without contacting providers."""
from __future__ import annotations
import importlib.util
import sys
import tempfile
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
from test_transport_body_limits import load_function

ROOT = Path(__file__).resolve().parents[1]

class ModelEffortWireTests(TestCase):
    def test_openai_codex_sol_and_astra_keep_max_and_exclude_none(self):
        path = ROOT / "core/reasoning_effort.py"
        spec = importlib.util.spec_from_file_location("reasoning_effort", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        for model in ("gpt-6.2-sol", "openai_oauth/gpt-6.3-astra"):
            allowed = module.codex_supported_efforts(model)
            self.assertNotIn("none", allowed)
            self.assertEqual(module.clamp_effort("max", allowed), "max")

    def test_gemini_thinking_levels_do_not_collapse_xhigh_or_minimal(self):
        build = load_function("core/transports/chat_completions.py", "_build_gemini_thinking_config", {})
        for model, effort in (("gemini-4-neon", "xhigh"), 
                              ("gemini-helium", "minimal"), ("gemini-helium", "xhigh"),
                              ("gemini-4-carbon", "medium"), ("gemini-3.6-flash", "minimal"),
                              ("gemini-3.1-pro-preview", "medium")):
            self.assertEqual(build(model, {"effort": effort})["thinkingLevel"], effort)

    def test_direct_chat_effort_does_not_leak_to_custom_hosts(self):
        helpers = ROOT / "hermes_cli/aidiy_model_catalog.py"
        spec = importlib.util.spec_from_file_location("hermes_cli.aidiy_model_catalog", helpers)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        selected = load_function("core/transports/chat_completions.py", "_aidiy_first_party_effort", {
            "requested_effort": lambda cfg: cfg.get("effort"),
        })
        with tempfile.TemporaryDirectory() as folder, patch.dict(sys.modules, {"hermes_cli.aidiy_model_catalog": module}):
            path = Path(folder) / "models.json"
            path.write_text(
                '{"google_chat":{"models":{"gemini-4-neon":{"label":"Neon","effort_list":["xhigh"]}}},'
                '"openai_chat":{"models":{"gpt-6.2-sol":{"label":"Sol","effort_list":["medium","high"]}}}}'
            )
            with patch.object(module, "catalog_path", return_value=path):
                self.assertEqual(selected("https://api.openai.com/v1", "gpt-6.2-sol", {"effort": "high"}), "high")
                self.assertIsNone(selected("https://api.openai.com/v1", "gpt-6.2-sol", {"effort": "max"}))
                self.assertEqual(selected("https://generativelanguage.googleapis.com/v1beta/openai", "gemini-4-neon", {"effort": "xhigh"}), "xhigh")
                self.assertIsNone(selected("https://generativelanguage.googleapis.com.example.test/openai", "gemini-4-neon", {"effort": "xhigh"}))
                self.assertIsNone(selected("https://generativelanguage.googleapis.com/v1beta/openai", "gemini-4-neon", {"effort": "max"}))

    def test_oauth_context_uses_diag_window_before_server_advertisement(self):
        helpers = ROOT / "hermes_cli/aidiy_model_catalog.py"
        spec = importlib.util.spec_from_file_location("hermes_cli.aidiy_model_catalog", helpers)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        probes = []
        def probe(token):
            probes.append(token)
            return {"gpt-6.2-sol": 272000, "other": 400000}, True
        resolve = load_function("core/model_metadata.py", "_resolve_codex_oauth_context_length_with_source", {
            "_strip_provider_prefix": lambda model: model,
            "_bare_codex_slug": lambda model: model,
            "is_codex_900k_base": lambda model: False,
            "strip_codex_context_variant_suffix": lambda model: model,
            "_fetch_codex_oauth_context_lengths_with_source": probe,
        })
        with tempfile.TemporaryDirectory() as folder, patch.dict(sys.modules, {"hermes_cli.aidiy_model_catalog": module}):
            path = Path(folder) / "models.json"
            path.write_text('{"openai_oauth":{"models":{"gpt-6.2-sol":"Sol"},"model_info":{"gpt-6.2-sol":{"max_tokens":1050000}}}}', encoding="utf-8")
            with patch.object(module, "catalog_path", return_value=path):
                self.assertEqual(resolve("gpt-6.2-sol", "fixture"), (1050000, "diag"))
                self.assertEqual(probes, [])
                self.assertEqual(resolve("other", "fixture"), (400000, "live"))
                self.assertEqual(probes, ["fixture"])
