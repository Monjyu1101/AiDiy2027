# -*- coding: utf-8 -*-
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""Copilot の長文をモデル呼出しなしで argv / UTF-8 stdin 境界まで検証する。"""
import asyncio
import contextlib
import io
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch
from uuid import UUID

from test_code_aidiy_codex import cli, options


class CopilotStdinTests(unittest.IsolatedAsyncioTestCase):
    def make(self, project, readonly=False):
        option = options.AI実行オプション(会話継続=not readonly, 履歴保存=False,
            ストリーム送信=False, 出力ファイル保存=False, CLI読取専用=readonly)
        ai = cli.CodeAI(AI_NAME='copilot_cli', AI_MODEL='claude-sonnet-5.5',
                        絶対パス=project, 実行オプション=option)
        ai.is_alive = True
        ai._CLI起動コマンド先頭 = Mock(return_value=(['fixture-copilot'], False))
        ai._aidiy参照プロンプト取得 = Mock(return_value='')
        ai._予測CLI準備 = AsyncMock()
        return ai

    async def test_long_prompt_initial_resume_readonly_and_cmd_fallback(self):
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        prompt = ('日本語 "引用"\n次の行 & %PATH% | >\n' * 4000) + 'END_MARKER'
        for readonly in (False, True):
            for cmd_fallback in (False, True):
                with self.subTest(readonly=readonly, cmd_fallback=cmd_fallback), tempfile.TemporaryDirectory() as project:
                    ai = self.make(project, readonly)
                    ai._CLI起動コマンド先頭 = Mock(return_value=(['fixture-copilot'], cmd_fallback))
                    ai._subprocess実行 = AsyncMock(return_value='fixture answer')
                    for resume in (False, True):
                        self.assertEqual(await ai.実行(prompt, resume=resume), 'fixture answer')
                        sent = ai._subprocess実行.call_args.kwargs
                        command = sent['command']
                        self.assertNotIn('-p', command)
                        self.assertNotIn('--prompt', command)
                        self.assertLess(sum(map(len, command)), 5000)
                        self.assertIn(prompt, sent['stdin_text'])
                        self.assertEqual(command[command.index('--model') + 1], 'claude-sonnet-5.5')
                        self.assertNotIn('--continue', command)
                        self.assertEqual('--session-id' in command, not readonly)
                        self.assertEqual('--allow-all-tools' in command, not readonly)
                        if readonly:
                            for flag in ('--deny-tool=write', '--deny-tool=shell', '--disable-builtin-mcps'):
                                self.assertIn(flag, command)

    def test_passthrough_explicit_effort_and_native_defaults_do_not_change_permissions(self):
        cases = (
            ("copilot_cli", "gpt-6.2-sol", "--reasoning-effort", "high"),
            ("grok_cli", "grok-4.7", "--reasoning-effort", "xhigh"),
            ("muse_cli", "muse-spark-1.3", "--reasoning-effort", "high"),
            ("claude_cli", "claude-sonnet-5-5", "--effort", "max"),
            ("codex_cli", "gpt-6.2-sol", "-c", 'model_reasoning_effort="high"'),
            ("antigravity_cli", "gemini-4-neon", "--effort", "xhigh"),
            ("agy_cli", "gemini-4-neon", "--effort", "xhigh"),
        )
        with tempfile.TemporaryDirectory() as project:
            for provider, model, flag, value in cases:
                with self.subTest(provider=provider):
                    effort = "high" if provider == "codex_cli" else value
                    ai = self.make(project)
                    ai.code_ai = provider
                    ai.code_permissions = "none"
                    ai.実行オプション = options.AI実行オプション(CLIエフォート既定補完=False)
                    ai._CLI起動コマンド先頭 = Mock(return_value=(["fixture"], False))
                    # Program discovery differs per provider; only the argv builder is under test.
                    ai._コマンドパス取得 = Mock(return_value="fixture")
                    ai.code_model = f"{model},{effort}"
                    command = ai._コマンド構築("fixture prompt", 初回=True, repo_path=project)
                    self.assertEqual(command[command.index("--model") + 1], model)
                    self.assertEqual(command[command.index(flag) + 1], value)
                    self.assertNotIn("--allow-all-tools", command)
                    self.assertNotIn("--always-approve", command)
                    self.assertNotIn("--dangerously-skip-permissions", command)
                    ai.code_model = model
                    default = ai._コマンド構築("fixture prompt", 初回=True, repo_path=project)
                    self.assertNotIn(flag, default)
                    self.assertEqual(default[default.index("--model") + 1], model)

            ai = self.make(project)
            ai.code_ai = "opencode_cli"
            ai._コマンドパス取得 = Mock(return_value="fixture")
            ai.code_model = "openai/gpt-6.1-sol,high"
            command = ai._コマンド構築("fixture prompt", 初回=True, repo_path=project)
            self.assertEqual(command[command.index("--model") + 1], "openai/gpt-6.1-sol#high")

    def test_code_and_config_use_the_exact_cli_not_same_name_api(self):
        with tempfile.TemporaryDirectory() as project:
            for readonly in (False, True):
                ai = self.make(project, readonly)
                ai._コマンドパス取得 = Mock(return_value="fixture")
                for value in ("gemini-3.8-flash", "gemini-3.8-flash,high"):
                    ai.code_model = value
                    command = ai._コマンド構築("fixture", 初回=True, repo_path=project)
                    self.assertEqual(command[command.index("--model") + 1], "gemini-3.8-flash")
                    self.assertNotIn("--reasoning-effort", command)
                ai.code_model = "gpt-6.2-sol,high"
                command = ai._コマンド構築("fixture", 初回=True, repo_path=project)
                self.assertEqual(command[command.index("--reasoning-effort") + 1], "high")
                ai.code_model = "same"
                command = ai._コマンド構築("fixture", 初回=True, repo_path=project)
                self.assertNotIn("--model", command)
                self.assertNotIn("--reasoning-effort", command)

    def test_code_effort_api_and_nested_cli_arguments(self):
        from test_code_aidiy_codex import MODULES
        model_spec = MODULES["AIコア.AIモデル指定"]
        models = {"copilot_cli": {"gemini-3.8-flash": "Flash", "gpt-6.2-sol": "Sol"},
                  "aidiy_pi": {"copilot_cli/gemini-3.8-flash": "Flash", "grok_cli/grok-4.7": "Grok"}}
        info = model_spec.モデルエフォート一覧(models)
        self.assertEqual(info["copilot_cli"]["gemini-3.8-flash"], [])
        self.assertIn("high", info["copilot_cli"]["gpt-6.2-sol"])
        self.assertEqual(info["aidiy_pi"]["copilot_cli/gemini-3.8-flash"], [])
        self.assertEqual(info["aidiy_pi"]["grok_cli/grok-4.7"], ["high", "xhigh"])
        self.assertEqual(model_spec.CLIモデル引数("aidiy_pi", "copilot_cli/gemini-3.8-flash,high"),
                         ["--model", "copilot_cli/gemini-3.8-flash"])
        self.assertEqual(model_spec.CLIモデル引数("aidiy_codex", "grok_cli/grok-4.7,xhigh"),
                         ["--model", "grok_cli/grok-4.7", "-c", 'model_reasoning_effort="xhigh"'])

    async def test_alternating_windows_keep_exact_conversation_ids(self):
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        with tempfile.TemporaryDirectory() as project, tempfile.TemporaryDirectory() as other:
            a, b = self.make(project), self.make(project)
            for ai in (a, b):
                ai._subprocess実行 = AsyncMock(return_value='fixture answer')

            async def turn(ai, text, **kwargs):
                await ai.実行(text, **kwargs)
                sent = ai._subprocess実行.call_args.kwargs
                args = sent['command']
                self.assertNotIn('--continue', args)
                self.assertIn(text, sent['stdin_text'])
                session = args[args.index('--session-id') + 1]
                self.assertEqual(UUID(session).version, 4)
                return session

            first = await turn(a, 'Aの目印', resume=False)
            second = await turn(b, 'Bの目印', resume=False)
            self.assertNotEqual(first, second)
            self.assertEqual(await turn(a, 'Aの続き'), first)
            self.assertEqual(await turn(b, 'Bの続き'), second)
            moved = await turn(a, '別プロジェクト', 絶対パス=other)
            self.assertNotIn(moved, (first, second))
            reset = await turn(a, '新規チャット', 絶対パス=other, resume=False)
            self.assertNotIn(reset, (first, second, moved))
            self.assertEqual(await turn(a, '新規チャットの続き', 絶対パス=other), reset)

    async def test_registered_string_is_masked_before_cli_spawn(self):
        from pathlib import Path
        from aidiy_security import プロジェクト識別, 保存

        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        with tempfile.TemporaryDirectory() as work, patch.object(Path, "home", return_value=Path(work)):
            project = Path(work) / "project"
            project.mkdir()
            _, file = プロジェクト識別(project)
            保存(file, [{"id": "fixture", "ラベル": "APIキー", "値": "fake-api-key"}])
            ai = self.make(str(project))
            ai._subprocess実行 = AsyncMock(return_value="fixture answer")
            self.assertEqual(await ai.実行("依頼 fake-api-key", resume=False), "fixture answer")
            call = ai._subprocess実行.call_args.kwargs
            self.assertNotIn("fake-api-key", call["stdin_text"])
            self.assertIn("依頼 *****APIキーは保護されています*****", call["stdin_text"])

    async def test_native_pipe_writes_exact_utf8_and_eof_without_shell(self):
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        prompt = '日本語 "引用"\r\n& | > %PATH%\n' * 4000
        with tempfile.TemporaryDirectory() as project:
            ai = self.make(project)
            stdout, stderr = asyncio.StreamReader(), asyncio.StreamReader()
            stdout.feed_eof()
            stderr.feed_eof()
            stdin = Mock(drain=AsyncMock())
            process = SimpleNamespace(returncode=0, stdout=stdout, stderr=stderr,
                                      stdin=stdin, wait=AsyncMock(return_value=0))
            command = ai._コマンド構築(prompt, 初回=True, repo_path=project)
            with patch.object(cli.asyncio, 'create_subprocess_exec', AsyncMock(return_value=process)) as spawn:
                await ai._subprocess実行(command, project, 5, stdin_text=prompt)
            stdin.write.assert_called_once_with(prompt.encode('utf-8'))
            stdin.drain.assert_awaited_once()
            stdin.close.assert_called_once()
            args, kwargs = spawn.call_args
            self.assertNotIn(prompt, args)
            self.assertNotIn('shell', kwargs)
            self.assertEqual(kwargs['stdin'], asyncio.subprocess.PIPE)
            self.assertLess(sum(len(str(arg)) for arg in args), 5000)
            self.assertEqual(list(args[args.index('--') + 1:]), command)


if __name__ == '__main__':
    unittest.main()
