# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import contextlib
import io
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch

import httpx
from test_code_aidiy_codex import cli, options, MODULES

hub = MODULES["AIコア.AIハブ番"]


class HubTurnCodeTest(unittest.IsolatedAsyncioTestCase):
    async def test_fresh_snapshot_is_only_in_the_target_cli_prompt(self):
        ticket = "turn-0123456789abcdef"
        calls = []
        async def tools(request):
            calls.append(request)
            self.assertEqual(request.headers["X-AiDiy-Hub-Ticket"], ticket)
            self.assertEqual(request.url.path, "/aidiy_agents_hub_control/turn")
            return httpx.Response(200, json={"状態": "稼働", "窓": [{"id": "agent", "名称": f"fresh-{len(calls)}", "有効": True}],
                                            "掲示": [{"本文": "private-board-text"}]})

        output = self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        with tempfile.TemporaryDirectory() as project, patch.object(hub, "_URL", return_value="http://127.0.0.1:8095/aidiy_agents_hub_control/turn"):
            transport = httpx.MockTransport(tools)
            clients = [httpx.AsyncClient(transport=transport) for _ in range(2)]
            with patch.object(hub.httpx, "AsyncClient", side_effect=clients) as factory:
                one = await hub.HUB状況取得(project, {"札": ticket, "窓": "root", "範囲": []})
                second = await hub.HUB状況取得(project, {"札": ticket, "窓": "root", "範囲": []})
                self.assertEqual(factory.call_count, 2)
                factory.assert_called_with(timeout=3.0, trust_env=False)
            ai = cli.CodeAI(AI_NAME="copilot_cli", AI_MODEL="same", 絶対パス=project, 実行オプション=options.AI実行オプション(
                会話継続=True, 履歴保存=False, ストリーム送信=False, 出力ファイル保存=False,
            ))
            ai.is_alive = True
            ai._CLI起動コマンド先頭 = Mock(return_value=(["fixture"], False))
            ai._aidiy参照プロンプト取得 = Mock(return_value="")
            environments = []
            async def spawn(**kwargs):
                environments.append(hub.HUB環境())
                return "fixture reply"
            ai._subprocess実行 = AsyncMock(side_effect=spawn)
            for info, name in ((one, "fresh-1"), (second, "fresh-2")):
                token = hub.HUB送信中.set(info)
                try:
                    await ai.実行("おはようを送って")
                finally:
                    hub.HUB送信中.reset(token)
                stdin = ai._subprocess実行.call_args.kwargs["stdin_text"]
                self.assertIn(name, stdin)
                self.assertLess(stdin.index("現在のHUB連携情報"), stdin.index("【今回の依頼】"))
                self.assertIn("hub_request", stdin)
                self.assertNotIn(ticket, stdin)
                self.assertNotIn("private-board-text", stdin)
            await ai.実行("通常の依頼")
            self.assertNotIn("現在のHUB連携情報", ai._subprocess実行.call_args.kwargs["stdin_text"])
            self.assertEqual([env.get("AIDIY_HUB_TICKET") for env in environments], [ticket, ticket, None])
            self.assertNotIn("fresh-", repr(ai.履歴辞書))
            self.assertNotIn("fresh-", output.getvalue())

    async def test_http_error_is_not_treated_as_no_members(self):
        url = "http://127.0.0.1:8095/aidiy_agents_hub_control/turn"
        client = httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(409)))
        with patch.object(hub, "_URL", return_value=url), patch.object(hub.httpx, "AsyncClient", return_value=client):
            with self.assertRaisesRegex(ValueError, "HTTP 409.*依頼は送信していません"):
                await hub.HUB状況取得("/project", {"札": "turn-0123456789abcdef"})
