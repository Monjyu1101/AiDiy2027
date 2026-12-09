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
    def test_openai_codex_62_keeps_max_and_excludes_none(self):
        path = ROOT / "core/reasoning_effort.py"
        spec = importlib.util.spec_from_file_location("reasoning_effort", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        for model in ("gpt-6.2-sol", "openai_oauth/gpt-6.2-astra"):
            allowed = module.codex_supported_efforts(model)
            self.assertNotIn("none", allowed)
            self.assertEqual(module.clamp_effort("max", allowed), "max")

    def test_gemini_thinking_levels_do_not_collapse_xhigh_or_minimal(self):
        build = load_function("core/transports/chat_completions.py", "_build_gemini_thinking_config", {})
        for model, effort in (("gemini-4-neon", "xhigh"), ("gemini-4-hydrogen", "xhigh"),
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
            path.write_text('{"gemini_chat":{"models":{"gemini-4-neon":{"label":"Neon","effort_list":["xhigh"]}}}}')
            with patch.object(module, "catalog_path", return_value=path):
                self.assertEqual(selected("https://generativelanguage.googleapis.com/v1beta/openai", "gemini-4-neon", {"effort": "xhigh"}), "xhigh")
                self.assertIsNone(selected("https://generativelanguage.googleapis.com.example.test/openai", "gemini-4-neon", {"effort": "xhigh"}))
                self.assertIsNone(selected("https://generativelanguage.googleapis.com/v1beta/openai", "gemini-4-neon", {"effort": "max"}))
