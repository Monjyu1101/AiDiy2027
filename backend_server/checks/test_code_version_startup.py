# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""CLI開始前のバージョン確認は初回起動の猶予を持ち、期限超過では子を回収する。"""
import asyncio
import unittest
from unittest.mock import AsyncMock, Mock, patch

from test_code_aidiy_codex import cli


class VersionStartupTest(unittest.IsolatedAsyncioTestCase):
    async def test_claude_cold_start_budget_and_existing_provider_limits(self):
        for provider, budget in [("claude_cli", 30), ("aidiy_hermes", 30), ("codex_cli", 10)]:
            with self.subTest(provider=provider):
                proc = Mock(communicate=AsyncMock(return_value=(b"fixture 1.0\n", b"")))
                async def finish(coroutine, timeout):
                    self.assertEqual(timeout, budget)
                    return await coroutine
                with (patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=proc)),
                      patch.object(cli.asyncio, "wait_for", side_effect=finish)):
                    result = await cli.CodeAI(AI_NAME=provider)._バージョン確認実行("fixture")
                self.assertEqual(result, "fixture 1.0")
                proc.kill.assert_not_called()

    async def test_timeout_reaps_process_and_returns_failure(self):
        proc = Mock(communicate=AsyncMock(return_value=(b"", b"")))
        async def expire(coroutine, timeout):
            coroutine.close()
            raise asyncio.TimeoutError
        with (patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=proc)),
              patch.object(cli.asyncio, "wait_for", side_effect=expire)):
            self.assertEqual(await cli.CodeAI(AI_NAME="claude_cli")._バージョン確認実行("fixture"), "")
        proc.kill.assert_called_once()
        self.assertEqual(proc.communicate.call_count, 2)


if __name__ == "__main__":
    unittest.main()
