# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""実通信・認証・DBを使わずモデル指定から送信パラメータまでを確認する。"""
import json
import tempfile
from pathlib import Path
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import httpx
from AIコア.AIモデル指定 import CLIモデル引数, モデルエフォート解決, モデル指定分離
from AIコア import AIモデル指定 as model_specs
from AIコア import AIチャット_openrt as openrt, AIチャット_google as gemini
from AIコア import AI判断_openai_jsonchat as oauth, AI判断_google_jsonchat as judgment


class ModelEffortTest(unittest.IsolatedAsyncioTestCase):
    def test_each_engine_catalog_and_explicit_unsupported(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for engine, levels in [('aidiy_hermes', ['medium', 'high']), ('aidiy_pi', ['low', 'high']), ('aidiy_codex', ['medium', 'max'])]:
                row = {'label': engine, 'max_tokens': 200000, 'effort_list': levels}
                entry = {'models': {'vendor/test': row}} if engine == 'aidiy_hermes' else {'models': {'vendor/test': engine}, 'model_info': {'vendor/test': row}}
                (root / f'{engine}_models_info.json').write_text(json.dumps({'openrt_chat': entry}), encoding='utf-8')
            with patch.object(model_specs, 'モデル一覧パス', root / 'aidiy_pi_models_info.json'):
                models = {engine: {'openrt_chat/vendor/test': 'Test', 'same': 'Keep'} for engine in ['aidiy_hermes', 'aidiy_pi', 'aidiy_codex']}
                info = model_specs.モデルエフォート一覧(models)
                self.assertEqual(info['aidiy_hermes']['openrt_chat/vendor/test'], ['medium', 'high'])
                self.assertEqual(info['aidiy_pi']['openrt_chat/vendor/test'], ['low', 'high'])
                self.assertEqual(info['aidiy_codex']['openrt_chat/vendor/test'], ['medium', 'max'])
                self.assertEqual(info['aidiy_codex']['same'], [])

    def test_model_flags_and_controls(self):
        for provider, model, flag in [('aidiy_hermes', 'route/model', '--reasoning'),
                                      ('aidiy_pi', 'route/model', '--thinking'),
                                      ('copilot_cli', 'gpt-6.2-sol', '--reasoning-effort'),
                                      ('agy_cli', 'gemini-4-neon', '--effort')]:
            self.assertEqual(CLIモデル引数(provider, f'{model},high'), ['--model', model, flag, 'high'])
        self.assertEqual(CLIモデル引数('aidiy_codex', 'openai_oauth/gpt-6-luna,high'),
                         ['--model', 'openai_oauth/gpt-6-luna', '-c', 'model_reasoning_effort="high"'])
        with patch.object(model_specs, '_モデル一覧読込', return_value={
            'openai_chat': {'models': {'gpt-6.1-sol': {'effort_list': ['medium', 'high']}}}
        }):
            self.assertEqual(モデルエフォート解決('openai_chat', 'gpt-6.1-sol'), ('gpt-6.1-sol', 'medium'))
        for control in ['auto', 'same', '']:
            self.assertEqual(モデルエフォート解決('aidiy_pi', control), (control, None))
        self.assertEqual(モデル指定分離('route/model:cloud, HIGH'), ('route/model:cloud', 'high'))
        with self.assertRaises(ValueError): モデル指定分離('model,hgi')

    def test_openai_openrouter_and_oauth_wire(self):
        for provider in ['openai_chat', 'openrt_chat', 'openai_oauth']:
            with self.subTest(provider=provider), tempfile.TemporaryDirectory() as folder:
                ai = openrt.ChatAI(AI_NAME=provider, AI_MODEL='fixture,high', 絶対パス=folder, api_key='fixture')
                create = Mock(return_value=SimpleNamespace(choices=[]))
                ai.client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
                with patch.object(openrt, '保護文字列', return_value=[]):
                    ai._同期実行([{'role': 'user', 'content': 'test'}])
                wire = create.call_args.kwargs
                self.assertEqual(wire['model'], 'fixture')
                self.assertEqual(wire.get('reasoning_effort') if provider=='openai_chat' else wire['extra_body']['reasoning']['effort'], 'high')

    async def test_gemini_tools_wire(self):
        with tempfile.TemporaryDirectory() as folder:
            ai = gemini.ChatAI(AI_NAME='google_chat', AI_MODEL='gemini-3.8-flash,high', 絶対パス=folder, api_key='fixture')
            create = Mock(return_value=SimpleNamespace(candidates=[]))
            ai.client = SimpleNamespace(models=SimpleNamespace(generate_content=create))
            with patch.object(gemini, '保護文字列', return_value=[]):
                await ai._実行_function_calling({'messages':[{'role':'user','content':'test'}]}, 5)
            self.assertEqual(create.call_args.kwargs['model'], 'gemini-3.8-flash')
            self.assertEqual(create.call_args.kwargs['config'].thinking_config.thinking_level.value, 'HIGH')

    async def test_decision_wire(self):
        # 本文スキーマの検証は既存判断テストへ任せ、実HTTP組立をMockTransportで捕捉する。
        request = SimpleNamespace(questions=[], model_dump=lambda **_: {'input':'test','questions':[]})
        captured=[]
        def transport(req):
            captured.append((str(req.url),json.loads(req.content)))
            if 'responses' in str(req.url):
                return httpx.Response(200,text='data: {"type":"response.output_text.delta","delta":"{}"}\n\ndata: {"type":"response.completed","response":{"status":"completed"}}\n\n')
            return httpx.Response(200,json={'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':'{}'}]}}]})
        async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
            with patch.object(oauth,'oauth_headers',return_value={}), patch.object(oauth,'parse_json_answers',return_value={}):
                await oauth.DecisionAI().実行(request,'gpt-6-luna,high',{},client)
            with patch.object(judgment,'parse_json_answers',return_value={}):
                await judgment.DecisionAI().実行(request,'gemini-3.8-flash,high',{'google_key_id':'fixture'},client)
        self.assertEqual(captured[0][1]['model'],'gpt-6-luna')
        self.assertEqual(captured[0][1]['reasoning'],{'effort':'high'})
        self.assertNotIn(',',captured[1][0])
        self.assertEqual(captured[1][1]['generationConfig']['thinkingConfig'],{'thinkingLevel':'HIGH'})

if __name__ == '__main__': unittest.main()
