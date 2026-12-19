"""Current curated IDs."""
import ast
import importlib
import importlib.util
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]

class CurrentModelDefaultsTests(unittest.TestCase):
    def test_initial_model_and_oauth_fallback(self):
        tree = ast.parse((ROOT / "cli_main.py").read_text(encoding="utf-8"))
        values = {n.targets[0].id: ast.literal_eval(n.value) for n in tree.body
                  if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name)
                  and n.targets[0].id in {"_AIDIY_INITIAL_MODEL", "_OPENAI_OAUTH_FALLBACK_MODEL"}}
        self.assertEqual(values["_AIDIY_INITIAL_MODEL"], "openai_oauth/gpt-6.2-sol")
        self.assertEqual(values["_OPENAI_OAUTH_FALLBACK_MODEL"], "gpt-6.2-sol")

    def test_curated_and_forward_compat_models(self):
        spec = importlib.util.spec_from_file_location("codex_models", ROOT / "hermes_cli/codex_models.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        self.assertEqual(module.DEFAULT_CODEX_MODELS[:2], ["gpt-6.3-astra", "gpt-6.2-sol"])
        models = module._add_forward_compat_models(["gpt-6.1-sol", "gpt-6-astra"])
        for model in ["gpt-6.2-sol", "gpt-6.3-astra", "gpt-6.1-sol", "gpt-6-astra"]:
            self.assertIn(model, models)

    def test_auxiliary_haiku_keeps_short_outputs_free_of_thinking(self):
        sys.path[:0] = [str(ROOT / "base"), str(ROOT)]
        try:
            with patch.dict(sys.modules, {"agent": importlib.import_module("core")}):
                aux = importlib.import_module("agent.auxiliary_client")
                adapter = importlib.import_module("agent.anthropic_adapter")
                self.assertEqual(aux._get_aux_model_for_provider("anthropic"), "claude-haiku-5-5")
                sent = []

                def capture(_client, kwargs, **_):
                    sent.append(kwargs)
                    raise RuntimeError("captured")

                cls = next(c for c in vars(aux).values() if isinstance(c, type) and "create" in vars(c)
                           and "build_anthropic_kwargs" in c.create.__code__.co_names)
                with patch.object(adapter, "create_anthropic_message", side_effect=capture):
                    for model in ("claude-haiku-5-5", "global.anthropic.claude-haiku-5-5"):
                        for extra in ({}, {"_reasoning_config": {"enabled": True, "effort": "low"}}):
                            client = cls(object(), model)
                            with self.assertRaisesRegex(RuntimeError, "captured"):
                                client.create(messages=[{"role": "user", "content": "hi"}], max_tokens=64,
                                              temperature=0.3, **extra)
                            expected = "adaptive" if extra else "disabled"
                            self.assertEqual(sent[-1]["thinking"]["type"], expected, model)
                            self.assertNotIn("temperature", sent[-1])
        finally:
            del sys.path[:2]

if __name__ == "__main__":
    unittest.main()
