# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
# https://github.com/Monjyu1101/AiDiy2027
"""Verify the documented Helium Standard rates through the pricing lookup."""

from decimal import Decimal
from pathlib import Path
import importlib
import sys
import unittest
from unittest.mock import patch


class GeminiHeliumPricingTest(unittest.TestCase):
    def test_direct_gemini_uses_helium_snapshot(self):
        root = Path(__file__).resolve().parents[1]
        with patch.object(sys, "path", [str(root / "base"), str(root), *sys.path]):
            with patch.dict(sys.modules, {"agent": importlib.import_module("core")}):
                pricing = importlib.import_module("agent.usage_pricing")
                with patch.object(pricing, "fetch_endpoint_model_metadata",
                                  side_effect=AssertionError("unexpected network path")):
                    entry = pricing.get_pricing_entry(
                        "gemini-helium", provider="gemini",
                        base_url="https://generativelanguage.googleapis.com/v1beta",
                    )
        self.assertEqual(entry.source, "official_docs_snapshot")
        self.assertEqual(entry.source_url, "https://aistudio.google.com/docs/pricing#gemini-helium")
        self.assertEqual(
            (entry.input_cost_per_million, entry.output_cost_per_million, entry.cache_read_cost_per_million),
            (Decimal("1.50"), Decimal("7.50"), Decimal("0.075")),
        )
        self.assertIsNone(entry.cache_write_cost_per_million)

    def test_claude_current_prices_and_haiku_long_prompt_tier(self):
        root = Path(__file__).resolve().parents[1]
        with patch.object(sys, "path", [str(root / "base"), str(root), *sys.path]):
            with patch.dict(sys.modules, {"agent": importlib.import_module("core")}):
                pricing = importlib.import_module("agent.usage_pricing")
                for provider, name, rates in (
                    ("anthropic", "claude-opus-5.5", ("4", "20", "0.2", "5")),
                    ("anthropic", "claude-sonnet-5-5", ("2", "10", "0.1", "2.5")),
                    ("anthropic", "claude-opus-5.6", ("4", "20", "0.2", "5")),
                    ("anthropic", "claude-sonnet-5-6", ("2", "10", "0.1", "2.5")),
                    ("bedrock", "us.anthropic.claude-haiku-5-5", ("0.1", "0.5", "0.01", "0.125")),
                ):
                    entry = pricing.get_pricing_entry(name, provider=provider)
                    self.assertEqual((entry.input_cost_per_million, entry.output_cost_per_million,
                                      entry.cache_read_cost_per_million, entry.cache_write_cost_per_million),
                                     tuple(map(Decimal, rates)), name)
                for tokens, expected in ((100_000, "0.0125"), (100_001, "0.062500625")):
                    usage = pricing.CanonicalUsage(cache_write_tokens=tokens)
                    cost = pricing.estimate_usage_cost("claude-haiku-5-5", usage, provider="anthropic")
                    self.assertEqual(cost.amount_usd, Decimal(expected))


if __name__ == "__main__":
    unittest.main()
