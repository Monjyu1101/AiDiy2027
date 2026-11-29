"""Standard-library tests for the outbound filter shared by Core and Hermes."""

import copy
import json
import unittest

from backend_server.aidiy_security import テキスト値保護, ツール説明保護


class PayloadProtectionTests(unittest.TestCase):
    def test_provider_tool_payloads_decode_escaped_results_and_preserve_binary(self):
        secret = "test😀key"
        encoded = json.dumps({"name": secret, secret: [secret]})
        opaque = {"type": "base64", "media_type": "image/png", "data": secret}
        data = [
            {"type": "tool_use", "name": secret, "id": "call", "input": {"name": secret}},
            {"type": "tool_result", "tool_use_id": secret, "content": [
                {"type": "text", "text": encoded}, {"type": "image", "source": opaque},
            ]},
            {"type": "function_call_output", "call_id": "call", "output": encoded},
            {"role": "tool", "tool_call_id": "call", "content": encoded},
        ]
        original = copy.deepcopy(data)
        masked = テキスト値保護(data, (secret,))
        stars = "*" * len(secret)
        expected = {"name": stars, stars: [stars]}
        self.assertEqual(masked[0]["name"], secret)
        self.assertEqual(masked[0]["input"], {"name": stars})
        self.assertEqual(masked[1]["tool_use_id"], secret)
        self.assertEqual(json.loads(masked[1]["content"][0]["text"]), expected)
        self.assertEqual(masked[1]["content"][1]["source"], opaque)
        self.assertEqual(json.loads(masked[2]["output"]), expected)
        self.assertEqual(json.loads(masked[3]["content"]), expected)
        self.assertEqual(data, original)

    def test_tool_contract_and_input_prompt_unchanged_without_matching_rules(self):
        tools = [{"name": "sample", "description": "sample", "parameters": {"type": "object"}}]
        self.assertIs(ツール説明保護(tools, ()), tools)
        self.assertEqual(ツール説明保護(tools, ("sample",)), [
            {"name": "sample", "description": "******", "parameters": {"type": "object"}},
        ])
        self.assertEqual(tools[0]["description"], "sample")


if __name__ == "__main__":
    unittest.main()
