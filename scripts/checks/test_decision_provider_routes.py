# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""AI判断の実アダプターを合成HTTPで検証。キー・外部AIへは接続しない。"""
import importlib
import json
import logging
from pathlib import Path
import sys
import unittest
import types
from unittest.mock import AsyncMock, patch

try:
    import httpx
except ImportError:  # backend_tools / backend_server の Python で実行する。
    raise unittest.SkipTest('httpx が無い環境（backend_tools/.venv の Python で実行）')

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'backend_server'))
# アダプターの間接importで実運用ログを作らない。
sys.modules.setdefault('log_config', types.SimpleNamespace(get_logger=logging.getLogger))
from AIコア.AI判断 import Decision, PROVIDERS
from AIコア.AI判断共通 import DecisionError, DecisionRequest

ANSWERS = {'answers': [{'type': 'predicate', 'name': 'greeting', 'probability': 0.9}]}
QUESTION = [{'type': 'predicate', 'name': 'greeting', 'instructions': 'Is this a greeting?'}]


class DecisionRoutes(unittest.IsolatedAsyncioTestCase):
    def service(self, transport):
        return Decision(config={'DECISION_AI_NAME': 'auto', 'openai_key_id': 'synthetic-openai',
                                'google_key_id': 'synthetic-gemini', 'freeai_key_id': 'synthetic-freeai'},
                        transport=httpx.MockTransport(transport))

    async def test_google_decisions_dedicated_protocol_and_separate_keys(self):
        seen = []
        def transport(request):
            self.assertEqual(str(request.url), "https://generativelanguage.googleapis.com/v1beta/decisions")
            seen.append(request.headers["x-goog-api-key"])
            payload = json.loads(request.content)
            self.assertEqual(payload["model"], "gemini-decision-2")
            self.assertEqual(payload["input"][1], {"type":"image", "mime_type":"image/png", "data":"AAAA"})
            self.assertEqual(payload["questions"]["q1"]["type"], "noul")
            self.assertEqual(list(payload["questions"]["q2"]["criteria"]), ["c0000", "c0001"])
            self.assertEqual(len(payload["questions"]["q3"]["criteria"]), 2)
            return httpx.Response(200, json={"answers":{
                "q1":{"type":"noul","noul":0.9},
                "q2":{"type":"choice","choice":"c0001","confidence":0.8,"probabilities":{"c0000":0.2,"c0001":0.8}},
                "q3":{"type":"score","score":0.75,"confidence":0.8,"probabilities":{"0":0.25,"1":0.75}}
            }})
        service = self.service(transport)
        questions = QUESTION + [
            {"type":"choice","name":"choice","instructions":"Choose", "choices":[{"value":"A"}, {"value":"日本語"}]},
            {"type":"score","name":"score","instructions":"Score", "levels":[{"label":"low"},{"label":"high"}]},
        ]
        for name in ("freeai_decisions","google_decisions"):
            result = await service.実行({"input":[{"content":[{"type":"input_text","text":"hello"},
                {"type":"input_image","image_url":"data:image/png;base64,AAAA"}]}], "questions":questions, "ai_name":name})
            answers = result["data"]["answers"]
            self.assertEqual([answer["type"] for answer in answers], ["predicate","choice","score"])
            self.assertEqual((answers[0]["probability"],answers[1]["choice"],answers[2]["score"]), (0.9,"日本語",0.75))
        self.assertEqual(seen, ["synthetic-freeai", "synthetic-gemini"])

    async def test_google_decisions_never_uses_other_key(self):
        service = Decision(config={"google_key_id":"synthetic-gemini"},
                           transport=httpx.MockTransport(lambda _: self.fail("unexpected Google request")))
        with self.assertRaisesRegex(DecisionError,"freeai_key_id"):
            await service.実行({"ai_name":"freeai_decisions", "input":"hello","questions":QUESTION})
        service.availability = {"freeai_chat":{"ok":True}, "google_agy":{"ok":True}}
        with self.assertRaisesRegex(DecisionError,"現在利用不可"):
            await service.実行({"input":[{"content":[{"type":"input_image","image_url":"data:image/png;base64,AAAA"}]}],
                             "questions":QUESTION})

    async def test_all_registered_adapters_import(self):
        for provider in PROVIDERS.values():
            self.assertTrue(callable(importlib.import_module(provider.module).DecisionAI))

    async def test_explicit_routes_and_auto_oauth(self):
        requests = []
        def transport(request):
            payload = json.loads(request.content)
            requests.append((request.url.host, request.url.path, payload['model'] if 'model' in payload else None))
            if request.url.host == 'chatgpt.com':
                self.assertEqual(payload['model'], 'gpt-6-luna')
                event = {'type': 'response.completed', 'response': {'status': 'completed', 'output': [
                    {'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps(ANSWERS)}]}]}}
                return httpx.Response(200, text='data: ' + json.dumps(event) + '\n\n')
            if request.url.host == 'api.openai.com':
                self.assertEqual(request.url.path, '/v1/decisions')
                self.assertEqual(request.headers['Authorization'], 'Bearer synthetic-openai')
                self.assertEqual(payload['questions'][0]['name'], 'greeting')
                return httpx.Response(200, json=ANSWERS)
            self.assertEqual(request.url.host, 'generativelanguage.googleapis.com')
            self.assertIn(request.headers['x-goog-api-key'], ('synthetic-freeai', 'synthetic-gemini'))
            self.assertIn('responseJsonSchema', payload['generationConfig'])
            return httpx.Response(200, json={'candidates': [{'finishReason': 'STOP', 'content': {
                'parts': [{'text': json.dumps(ANSWERS)}]}}]})
        service = self.service(transport)
        service.availability = {name: {'ok': True, 'model': provider.default_model} for name, provider in PROVIDERS.items()}
        with patch('AIコア.AI判断_openai_jsonchat.oauth_headers', return_value={'Authorization': 'Bearer synthetic'}):
            for name, model in [('auto', 'auto'), ('openai_oauth', 'gpt-6-luna'),
                                ('openai_decisions', 'gpt-6-luna'), ('freeai_chat', 'auto'), ('google_chat', 'auto')]:
                result = await service.実行(DecisionRequest(input='hello', questions=QUESTION, ai_name=name, ai_model=model))
                self.assertEqual(result['status'], 'OK')
                self.assertEqual(result['data']['ai_name'], 'openai_oauth' if name == 'auto' else name)
        self.assertEqual(requests[0], requests[1])
        self.assertEqual(len(requests), 5)

    async def test_google_auto_default_and_explicit_models_preserved(self):
        for name, field in [('freeai_chat', 'DECISION_FREEAI_MODEL'), ('google_chat', 'DECISION_GOOGLE_MODEL')]:
            requests = []
            def transport(request):
                requests.append((request.url.path, request.headers["x-goog-api-key"]))
                return httpx.Response(200, json={'candidates': [{'finishReason': 'STOP', 'content': {
                    'parts': [{'text': json.dumps(ANSWERS)}]}}]})
            service = self.service(transport)
            for model in ['auto', 'gemini-flash-lite-latest']:
                result = await service.実行(DecisionRequest(input='hello', questions=QUESTION, ai_name=name, ai_model=model))
                expected = 'gemini-4-hydrogen' if model == 'auto' else model
                self.assertEqual(result['data']['model'], name + '/' + expected)
                path, api_key = requests[-1]
                self.assertTrue(path.endswith('/' + expected + ':generateContent'))
                self.assertEqual(api_key, 'synthetic-freeai' if name == 'freeai_chat' else 'synthetic-gemini')
            req = DecisionRequest(input='hello', questions=QUESTION, ai_name=name)
            self.assertEqual(service.resolve(req, {field: 'gemini-flash-lite-latest'}),
                             (name, 'gemini-flash-lite-latest'))
            self.assertEqual(service.resolve(req, {field: 'auto'}), (name, 'gemini-4-hydrogen'))

    async def test_google_login_decision_priority_and_validates_json(self):
        service = Decision(config={"DECISION_AI_NAME": "google_agy"}, transport=httpx.MockTransport(
            lambda request: self.fail(f"must not use an API: {request.url}")
        ))
        request = DecisionRequest(input="おはよう", questions=QUESTION)
        with patch("AIコア.AI判断_google_agy.ChatAI") as launch:
            chat = launch.return_value
            chat.開始 = AsyncMock(return_value=True)
            chat.実行 = AsyncMock(return_value="```json\n" + json.dumps(ANSWERS) + "\n```")
            chat.終了 = AsyncMock()
            actual = await service.実行(request)
            self.assertEqual(actual["data"]["model"], "google_agy/gemini-4-hydrogen")
            self.assertEqual(actual["data"]["answers"], ANSWERS["answers"])
            self.assertEqual(launch.call_args.kwargs["AI_MODEL"], "gemini-4-hydrogen")
            self.assertNotIn("api_key", launch.call_args.kwargs)
            self.assertIn("JSON Schema", launch.call_args.kwargs["system_instruction"])
            chat.終了.assert_awaited_once()
            chat.実行.return_value = "not JSON"
            with self.assertRaises(DecisionError):
                await service.実行(request)
            launch.reset_mock()
            with self.assertRaisesRegex(DecisionError, "テキスト専用"):
                await service.実行({"input": [{"content": [{"type": "input_image",
                    "image_url": "data:image/png;base64,AAAA"}]}], "questions": QUESTION})
            launch.assert_not_called()
        service.availability = {name: {"ok": True} for name in ("google_agy", "freeai_decisions", "google_decisions", "openai_decisions")}
        self.assertEqual(service.resolve(request, {})[0], "google_agy")
        image = DecisionRequest(input=[{"content": [{"type": "input_image",
            "image_url": "data:image/png;base64,AAAA"}]}], questions=QUESTION)
        self.assertEqual(service.resolve(image, {})[0], "freeai_decisions")
        service.availability["google_agy"]["ok"] = False
        self.assertEqual(service.resolve(request, {})[0], "freeai_decisions")
        service.availability["freeai_decisions"]["ok"] = False
        self.assertEqual(service.resolve(request, {})[0], "google_decisions")

    async def test_api_http_failure_is_not_import_error_and_hides_body(self):
        for name, expected in [('openai_decisions', 'Decisions API HTTP 403'),
                               ('google_chat', 'Gemini JSON判断 HTTP 403'),
                               ('freeai_chat', 'Gemini JSON判断 HTTP 403')]:
            service = self.service(lambda request: httpx.Response(403, text='synthetic-secret-do-not-expose'))
            with self.assertRaises(DecisionError) as caught:
                await service.実行(DecisionRequest(input='hello', questions=QUESTION, ai_name=name))
            self.assertIn(expected, str(caught.exception))
            self.assertNotIn('synthetic-secret', str(caught.exception))

    async def test_auto_uses_startup_snapshot_and_explicit_keeps_provider(self):
        service = self.service(lambda request: httpx.Response(500))
        service.availability = {'openai_oauth': {'ok': False, 'model': 'gpt-6-luna'},
                                'freeai_decisions': {'ok': True, 'model': 'gemini-decision-2'}}
        default = DecisionRequest(input='hello', questions=QUESTION)
        self.assertEqual(service.resolve(default, service._load_config())[0], 'freeai_decisions')
        explicit = DecisionRequest(input='hello', questions=QUESTION, model='openai_oauth/gpt-6-luna')
        self.assertEqual(service.resolve(explicit, service._load_config()), ('openai_oauth', 'gpt-6-luna'))

    async def test_configured_provider_and_model_win_over_auto_priority(self):
        service = self.service(lambda request: httpx.Response(500))
        service.availability = {'openai_oauth': {'ok': True, 'model': 'gpt-6-luna'}}
        request = DecisionRequest(input='hello', questions=QUESTION)
        self.assertEqual(service.resolve(request, {'DECISION_AI_NAME': 'google_chat', 'DECISION_GOOGLE_MODEL': 'custom'}),
                         ('google_chat', 'custom'))


if __name__ == '__main__':
    unittest.main()
