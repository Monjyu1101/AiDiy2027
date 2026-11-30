"""Standard-library tests for the outbound filter shared by Core and Hermes."""

import copy
import json
import unittest

from backend_server.aidiy_security import JSONテキスト保護, テキスト値保護, ツール説明保護, 保護エラー, 伏せ字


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
        masked = テキスト値保護(data, {secret: "接続先"})
        stars = "*****接続先は保護されています*****"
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
        self.assertIs(ツール説明保護(tools, {}), tools)
        self.assertEqual(ツール説明保護(tools, {"sample": "説明"}), [
            {"name": "sample", "description": "*****説明は保護されています*****", "parameters": {"type": "object"}},
        ])
        self.assertEqual(tools[0]["description"], "sample")

    def test_overlap_repeated_and_reintroduced_values(self):
        rules = {"a": "短", "abc": "長", "def": "別"}
        self.assertEqual(伏せ字("abcdef", rules), "*****長は保護されています**********別は保護されています*****")
        rules = {"FOO*****": "名前", "value": "別"}
        with self.assertRaises(保護エラー):
            JSONテキスト保護('"FOOvalue"', rules)
        with self.assertRaisesRegex(保護エラー, "同じ項目名"):
            JSONテキスト保護('{"lhs": 1, "rhs": 2}', {"lhs": "同名", "rhs": "同名"})


if __name__ == "__main__":
    unittest.main()
