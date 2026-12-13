# -*- coding: utf-8 -*-
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""予測専用CLIの引数・MCP制約・取消しを合成fixtureだけで確認する。"""

import asyncio
import importlib.util
import json
from pathlib import Path
import sys
import tomllib
from types import ModuleType, SimpleNamespace
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch


ROOT = Path(__file__).resolve().parents[2]
CORE = ROOT / "backend_server" / "AIコア"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, {name: module}):
        spec.loader.exec_module(module)
    return module


options = load_module("prediction_readonly_options_under_test", CORE / "AI実行オプション.py")
response = load_module("prediction_readonly_response_under_test", CORE / "AI応答.py")
logging_stub = ModuleType("log_config")
logging_stub.get_logger = Mock(return_value=Mock())
pil_stub = ModuleType("PIL")
pil_stub.Image = Mock()
MODULES = {
    "AIコア": ModuleType("AIコア"),
    "AIコア.AIモデル指定": load_module("prediction_model_spec_under_test", CORE / "AIモデル指定.py"),
    "AIコア.AIハブ番": load_module("prediction_hub_turn_under_test", CORE / "AIハブ番.py"),
    "AIコア.AI実行オプション": options,
    "AIコア.AI応答": response,
    "AIコア.muse_cli": load_module("muse_cli_under_test", CORE / "muse_cli.py"),
    "AIコア.agy_oauth": load_module("agy_oauth_under_test", CORE / "agy_oauth.py"),
    "AIコア.AIコードPi出力": load_module("prediction_pi_output_under_test", CORE / "AIコードPi出力.py"),
    "log_config": logging_stub,
    "PIL": pil_stub,
}
with patch.dict(sys.modules, MODULES):
    cli = load_module("prediction_readonly_cli_under_test", CORE / "AIコード_cli.py")
    agents = load_module("tools_proc.prediction_readonly_agents_under_test", ROOT / "backend_tools" / "tools_proc" / "code_agents.py")


class PredictionReadonlyCommandTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.enterContext(patch.object(sys, "path", [str(ROOT / "backend_tools"), *sys.path]))
        self.modules = patch.dict(sys.modules, {**MODULES,
            "AIコア.AIコードCLI権限": load_module("cli_permissions_under_test", CORE / "AIコードCLI権限.py")})
        self.modules.start()
        self.addCleanup(self.modules.stop)
        self.env = patch.dict(cli.os.environ, {}, clear=True)
        self.env.start()
        self.addCleanup(self.env.stop)

    def make_cli(self, provider="codex_cli", readonly=True, permissions="auto"):
        option = options.AI実行オプション.読取専用予測() if readonly else options.AI実行オプション()
        ai = cli.CodeAI(
            AI_NAME=provider, AI_MODEL="fixture-model", 絶対パス="/fixture/project",
            実行オプション=option, code_permissions=permissions,
        )
        ai._コマンドパス取得 = Mock(return_value="fixture-cli")
        ai._CLI起動コマンド先頭 = Mock(return_value=(["fixture-cli"], False))
        ai.codex_セッションID = "must-not-resume"
        return ai

    def build(self, ai):
        return ai._コマンド構築("fixture prompt", 初回=False, repo_path="/fixture/project")

    def test_muse_readonly_limits_tools_and_overrides_session_environment(self):
        ai = self.make_cli("muse_cli", permissions="full")
        command = self.build(ai)
        self.assertEqual(command[command.index("--permission-profile") + 1], ":read-only")
        self.assertEqual(command[command.index("--model") + 1], "fixture-model")
        for flag in ("--disable-shell", "--disable-write", "--disable-web-tools", "--no-session-log",
                     'run.toolset=["read_file","search"]', "hooks={}", "managed_hooks_path=null"):
            self.assertIn(flag, command)
        for flag in ("--yolo", "--session-id"):
            self.assertNotIn(flag, command)
        from AIコア.AIコードCLI権限 import CLI実行環境
        env = {"MUSE_PERMISSION_PROFILE_FAIL_OPEN": "1", "MUSE_ENABLE_SESSION_MCP": "1"}
        self.assertEqual(set(CLI実行環境(env, "muse_cli", True).values()), {"0"})

    def test_muse_readonly_rejects_a_project_hook_before_launch(self):
        with tempfile.TemporaryDirectory() as project:
            folder = Path(project) / ".muse"
            folder.mkdir()
            (folder / "hooks.json").write_text("{}", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "プロジェクトフック"):
                self.make_cli("muse_cli")._コマンド構築("fixture", repo_path=project)

    def test_readonly_factory_does_not_change_default_or_oneshot(self):
        self.assertFalse(options.AI実行オプション().CLI読取専用)
        self.assertFalse(options.AI実行オプション.単発().CLI読取専用)
        option = options.AI実行オプション.読取専用予測()
        self.assertTrue(option.CLI読取専用)
        for name in ("会話継続", "履歴保存", "ストリーム送信", "出力ファイル保存"):
            self.assertFalse(getattr(option, name))

    async def test_readonly_start_does_not_spawn_version_process(self):
        for provider in ("codex_cli", "copilot_cli", "aidiy_hermes", "aidiy_pi"):
            with self.subTest(provider=provider):
                ai = self.make_cli(provider)
                ai.バージョン確認 = AsyncMock()
                with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock()) as spawn:
                    self.assertTrue(await ai.開始())
                self.assertTrue(ai.is_alive)
                ai.バージョン確認.assert_not_awaited()
                spawn.assert_not_awaited()

    async def test_normal_start_still_checks_version(self):
        ai = self.make_cli(readonly=False)
        ai.バージョン確認 = AsyncMock(return_value="fixture-version")
        self.assertTrue(await ai.開始())
        ai.バージョン確認.assert_awaited_once()
        self.assertEqual(ai.バージョン, "fixture-version")

    def test_pi_readonly_uses_fixed_entry_and_json_without_custom_cli(self):
        ai = self.make_cli("aidiy_pi")
        ai._pi直接実行コマンド = Mock(return_value=["node", "fixture/aidiy_pi.ts"])
        with patch.dict(cli.os.environ, {"AIDIY_PI_CLI_PATH": "unsafe-custom-cli"}):
            command = self.build(ai)
        self.assertEqual(command[:2], ["node", "fixture/aidiy_pi.ts"])
        self.assertIn("--read-only", command)
        self.assertIn("--no-session", command)
        self.assertEqual(command[command.index("--mode") + 1], "json")
        self.assertNotIn("unsafe-custom-cli", command)
        ai.code_model = "codex_cli/same"
        self.assertIn("--read-only", self.build(ai))
        ai._pi直接実行コマンド.return_value = None
        with self.assertRaises(cli.予測読取専用利用不可):
            self.build(ai)

    def test_gemini_uses_fixed_wrapper_and_stdin_for_normal_and_readonly(self):
        ai = self.make_cli("aidiy_gemini")
        ai.code_model = "google_oauth/gemini-4-hydrogen,high"
        ai._gemini直接実行コマンド = Mock(return_value=["node", "same-checkout/aidiy_gemini.mjs"])
        with patch.dict(cli.os.environ, {"AIDIY_GEMINI_CLI_PATH": "wrong-cli"}):
            argv = self.build(ai)
        self.assertEqual(argv, ["node", "same-checkout/aidiy_gemini.mjs", "--aidiy-read-only",
                                "--model", "google_oauth/gemini-4-hydrogen,high"])
        self.assertIn("aidiy_gemini", cli._STDINプロンプトAI)
        self.assertNotIn("fixture prompt", argv)
        ai.実行オプション = options.AI実行オプション()
        self.assertEqual(self.build(ai)[2], "--aidiy-headless")
        for model in ("openai_oauth/gpt-6.2-sol,xhigh", "openrt_chat/openai/gpt-6.2-sol", "ollama_chat/qwen:latest"):
            ai.code_model = model
            self.assertEqual(self.build(ai)[-2:], ["--model", model])
        ai.code_model = "unknown/gpt"
        with self.assertRaisesRegex(ValueError, "経路付き"):
            self.build(ai)
        ai._gemini直接実行コマンド.return_value = None
        ai.実行オプション = options.AI実行オプション.読取専用予測()
        with self.assertRaises(cli.予測読取専用利用不可):
            self.build(ai)

    async def test_codex_uses_verified_readonly_config_and_no_resume(self):
        ai = self.make_cli()
        ai._読取専用MCP一覧 = AsyncMock(side_effect=[[("server.one/@team", True)], [("server.one/@team", False)]])
        await ai._予測CLI準備("/fixture/project")
        cmd = self.build(ai)
        self.assertNotIn("--dangerously-bypass-approvals-and-sandbox", cmd)
        self.assertNotIn("resume", cmd)
        self.assertNotIn("--ignore-user-config", cmd)
        self.assertEqual(cmd[cmd.index("--sandbox") + 1], "read-only")
        self.assertIn("--ephemeral", cmd)
        self.assertIn("--ignore-rules", cmd)
        self.assertIn('approval_policy="never"', cmd)
        self.assertIn('approvals_reviewer="user"', cmd)
        self.assertIn('web_search="disabled"', cmd)
        self.assertIn('history.persistence="none"', cmd)
        self.assertIn('notify=[]', cmd)
        for feature in cli._予測CODEX無効機能:
            self.assertIn(["--disable", feature], [cmd[i:i + 2] for i in range(len(cmd) - 1)])
        override = next(value for value in cmd if value.startswith("mcp_servers="))
        self.assertEqual(tomllib.loads(override), {"mcp_servers": {"server.one/@team": {"enabled": False}}})
        self.assertEqual(cmd[-1], "-")
        first, second = ai._読取専用MCP一覧.await_args_list
        self.assertEqual(first.args[2], "/fixture/project")
        self.assertEqual(second.args[2], "/fixture/project")
        self.assertEqual(second.args[1], first.args[1] + ["-c", override])
        self.assertEqual(cmd[1:cmd.index("exec")], second.args[1])

    async def test_preflight_cannot_be_reused_for_another_project(self):
        ai = self.make_cli()
        ai._読取専用MCP一覧 = AsyncMock(side_effect=[[], []])
        await ai._予測CLI準備("/fixture/other-project")
        with self.assertRaises(cli.予測読取専用利用不可):
            self.build(ai)

    def test_windows_prefers_mxc_without_relaxing_readonly(self):
        ai = self.make_cli()
        with patch.object(cli.os, "name", "nt"):
            args = ai._予測Codex共通引数()
        self.assertIn(["-c", "features.prefer_mxc=true"], [args[i:i + 2] for i in range(len(args) - 1)])
        self.assertIn('sandbox_mode="read-only"', args)
        self.assertIn('approval_policy="never"', args)

    async def test_empty_mcp_config_is_verified_not_assumed_cleared(self):
        ai = self.make_cli()
        ai._読取専用MCP一覧 = AsyncMock(side_effect=[[], []])
        await ai._予測CLI準備("/fixture/project")
        self.assertEqual(ai._読取専用MCP一覧.await_count, 2)
        self.assertNotIn("mcp_servers={}", self.build(ai))

    async def test_mcp_verification_rejects_any_enabled_server(self):
        ai = self.make_cli()
        ai._読取専用MCP一覧 = AsyncMock(side_effect=[[('known', True)], [('new', True)]])
        with self.assertRaises(cli.予測読取専用利用不可):
            await ai._予測CLI準備("/fixture/project")
        with self.assertRaises(cli.予測読取専用利用不可):
            self.build(ai)

    def test_codex_cannot_build_without_preflight(self):
        with self.assertRaises(cli.予測読取専用利用不可):
            self.build(self.make_cli())

    def test_copilot_only_exposes_read_tools(self):
        cmd = self.build(self.make_cli("copilot_cli"))
        for expected in (
            "--available-tools=view,grep,glob", "--allow-tool=read", "--deny-tool=write", "--deny-tool=shell",
            "--disable-builtin-mcps", "--no-custom-instructions", "--no-ask-user",
            "--no-auto-update", "--no-bash-env",
        ):
            self.assertIn(expected, cmd)
        for forbidden in ("--allow-all-tools", "--allow-all-paths", "--continue", "--yolo"):
            self.assertNotIn(forbidden, cmd)
        self.assertEqual(cmd[cmd.index("--add-dir") + 1], "/fixture/project")
        self.assertNotIn("-p", cmd)
        self.assertNotIn("fixture prompt", cmd)

    def test_unsupported_provider_never_uses_normal_builder(self):
        for provider in ("claude_sdk", "unknown_cli"):
            with self.subTest(provider=provider), self.assertRaises(cli.予測読取専用利用不可):
                self.build(self.make_cli(provider))

    def test_antigravity_readonly_uses_session_settings_without_bypass(self):
        cmd = self.build(self.make_cli("antigravity_cli"))
        self.assertEqual(cmd[cmd.index("--mode") + 1], "plan")
        settings = json.loads(cmd[cmd.index("--settings") + 1])
        self.assertIn("write_file(*)", settings["permissions"]["deny"])
        self.assertIn("command(*)", settings["permissions"]["deny"])
        self.assertNotIn("--dangerously-skip-permissions", cmd)
        self.assertNotIn("-c", cmd)

    def test_opencode_readonly_uses_private_server_and_never_auto_approves(self):
        cmd = self.build(self.make_cli("opencode_cli"))
        self.assertEqual(cmd[1:5], ["--standalone", "run", "--agent", "build"])
        self.assertNotIn("--auto", cmd)
        self.assertNotIn("-c", cmd)
        self.assertEqual(cmd[-1], "fixture prompt")

    def test_opencode_yolo_sets_auto_and_normal_does_not(self):
        self.assertIn("--auto", self.build(self.make_cli("opencode_cli", readonly=False, permissions="full")))
        self.assertNotIn("--auto", self.build(self.make_cli("opencode_cli", readonly=False, permissions="none")))

    def test_claude_readonly_uses_only_read_tools_and_disables_customizations(self):
        cmd = self.build(self.make_cli('claude_cli'))
        for flag in ('--restricted', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands'):
            self.assertIn(flag, cmd)
        self.assertEqual(cmd[cmd.index('--tools') + 1], 'Read,Glob,Grep')
        self.assertEqual(cmd[cmd.index('--disallowedTools') + 1], 'mcp__*')
        self.assertEqual(cmd[cmd.index('--permission-mode') + 1], 'dontAsk')
        self.assertNotIn('--dangerously-skip-permissions', cmd)
        self.assertNotIn('--continue', cmd)
        self.assertEqual(cmd[-2:], ['-p', 'fixture prompt'])

    def test_grok_readonly_allows_only_read_tools(self):
        cmd = self.build(self.make_cli('grok_cli'))
        self.assertEqual(cmd[cmd.index('--tools') + 1], 'read_file,grep,list_dir')
        self.assertEqual(cmd[cmd.index('--disallowed-tools') + 1], 'search_tool,use_tool,task')
        self.assertEqual(cmd[cmd.index('--permission-mode') + 1], 'dontAsk')
        self.assertEqual(cmd[cmd.index('--sandbox') + 1], 'read-only')
        self.assertIn('--no-subagents', cmd)
        self.assertNotIn('--always-approve', cmd)
        self.assertEqual(cmd[-2:], ['-p', 'fixture prompt'])

    def test_hermes_uses_only_bundled_adapter_and_stdin(self):
        ai = self.make_cli("aidiy_hermes")
        ai.code_model = "openai_oauth/fixture-model"
        with patch.object(cli.Path, "is_file", return_value=True):
            cmd = self.build(ai)
        expected_python = Path("command_hermes") / ".venv" / ("Scripts/python.exe" if cli.os.name == "nt" else "bin/python")
        self.assertTrue(cmd[0].endswith(str(expected_python)))
        self.assertTrue(cmd[1].endswith(str(Path("command_hermes") / "prediction_main.py")))
        self.assertEqual(cmd[cmd.index("--workdir") + 1], "/fixture/project")
        self.assertEqual(cmd[cmd.index("--model") + 1], "openai_oauth/fixture-model")
        self.assertNotIn("fixture prompt", cmd)
        ai._コマンドパス取得.assert_not_called()

    def test_hermes_blank_model_still_supplies_required_adapter_argument(self):
        ai = self.make_cli("aidiy_hermes")
        ai.code_model = ""
        with patch.object(cli.Path, "is_file", return_value=True):
            cmd = self.build(ai)
        self.assertEqual(cmd[cmd.index("--model") + 1], "auto")

    def test_hermes_no_fallback_if_adapter_environment_unavailable(self):
        ai = self.make_cli("aidiy_hermes")
        with patch.object(cli.Path, "is_file", return_value=False):
            with self.assertRaises(cli.予測読取専用利用不可):
                self.build(ai)
        ai._コマンドパス取得.assert_not_called()

    def test_hermes_nested_cli_models_use_readonly_adapter(self):
        ai = self.make_cli("aidiy_hermes")
        with patch.object(cli.Path, "is_file", return_value=True):
            for model in ("codex_cli/fixture", "copilot-cli/fixture", "opencode/fixture", "claude-code/fixture"):
                with self.subTest(model=model):
                    ai.code_model = model
                    command = self.build(ai)
                    self.assertTrue(command[1].endswith("prediction_main.py"))
                    self.assertEqual(command[command.index("--model") + 1], model)

    def test_normal_code_permissions_none_does_not_enable_yolo(self):
        codex = self.build(self.make_cli(readonly=False, permissions="none"))
        self.assertNotIn("--dangerously-bypass-approvals-and-sandbox", codex)
        self.assertIn("resume", codex)
        copilot = self.build(self.make_cli("copilot_cli", readonly=False, permissions="none"))
        self.assertNotIn("--continue", copilot)
        self.assertIn("--session-id", copilot)
        self.assertNotIn("--allow-all-tools", copilot)
        self.assertNotIn("--available-tools=view,grep,glob", copilot)
        copilot_full = self.build(self.make_cli("copilot_cli", readonly=False))
        self.assertIn("--allow-all-tools", copilot_full)

    async def test_muse_model_error_survives_long_workspace_warning(self):
        agent = self.make_cli("muse_cli", readonly=False)
        stdout, stderr = asyncio.StreamReader(), asyncio.StreamReader()
        stdout.feed_eof()
        reason = "agent loop failed: model does not exist or you lack access"
        stderr.feed_data(("workspace warning: " + "x" * 700 + "\n" + reason + "\n").encode())
        stderr.feed_eof()
        process = SimpleNamespace(returncode=1, stdout=stdout, stderr=stderr, wait=AsyncMock())
        with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)):
            result = await agent._subprocess実行(["fixture-cli"], "/fixture/project", 5)
        self.assertIn(reason, result)
        self.assertNotIn("workspace warning", result)

    async def test_muse_registered_mcp_refusal_marks_only_readonly_as_unavailable(self):
        for readonly in (True, False):
            with self.subTest(readonly=readonly):
                agent = self.make_cli("muse_cli", readonly=readonly)
                stdout, stderr = asyncio.StreamReader(), asyncio.StreamReader()
                stdout.feed_eof()
                stderr.feed_data(b"muse: -c mcpServers.aidiy_backup.enabled: refusing run: the server name is reserved\n")
                stderr.feed_eof()
                process = SimpleNamespace(returncode=1, stdout=stdout, stderr=stderr, wait=AsyncMock())
                command = ["fixture-cli", "exec"]
                if readonly:
                    command.extend(["--permission-profile", ":read-only", "-c", "mcp_servers.aidiy_backup.enabled=false"])
                with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)):
                    result = await agent._subprocess実行(command, "/fixture/project", 5)
                self.assertEqual(agent.予測読取専用利用不可, readonly)
                if readonly:
                    self.assertIn("登録済み MCP", result)
                    self.assertNotIn("aidiy_backup", result)

    async def test_readonly_exit_two_is_capability_failure_without_raw_stderr(self):
        for provider in ("aidiy_hermes", "codex_cli", "copilot_cli"):
            with self.subTest(provider=provider):
                ai = self.make_cli(provider)
                stdout, stderr = asyncio.StreamReader(), asyncio.StreamReader()
                stdout.feed_eof()
                stderr.feed_data(b"fixture-sensitive-error\n")
                stderr.feed_eof()
                process = SimpleNamespace(returncode=2, stdout=stdout, stderr=stderr, wait=AsyncMock())
                with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)):
                    with patch.object(cli, "logger", Mock()) as logger:
                        result = await ai._subprocess実行(["fixture-cli"], "/fixture/project", 5)
                self.assertTrue(ai.予測読取専用利用不可)
                self.assertEqual(result, "! CLIの予測用読取専用モードを利用できません。")
                self.assertEqual(ai.last_stderr_output, "")
                self.assertNotIn("fixture-sensitive-error", str(logger.mock_calls))
                self.assertIsNone(ai.current_process)

    async def test_mcp_listing_uses_same_project_and_drops_sensitive_fields(self):
        ai = self.make_cli()
        process = SimpleNamespace(returncode=0, communicate=AsyncMock(return_value=(json.dumps([
            {"name": "fixture", "enabled": True, "transport": {"headers": {"secret": "fixture-only"}}},
        ]).encode(), b"ignored stderr")))
        with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)) as spawn:
            result = await ai._読取専用MCP一覧(["fixture-cli"], ["-c", 'sandbox_mode="read-only"'], "/fixture/project")
        self.assertEqual(result, [("fixture", True)])
        self.assertEqual(spawn.call_args.kwargs["cwd"], "/fixture/project")
        self.assertEqual(spawn.call_args.args[-3:], ("mcp", "list", "--json"))
        self.assertIsNone(ai.current_process)

    async def test_invalid_or_failed_preflight_fails_closed_without_payload(self):
        cases = [(0, b"invalid-json"), (0, b'[{"name":"fixture"}]'), (1, b"fixture-secret")]
        for code, output in cases:
            with self.subTest(code=code, output=output):
                ai = self.make_cli()
                process = SimpleNamespace(returncode=code, communicate=AsyncMock(return_value=(output, b"fixture-secret")))
                with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)):
                    with self.assertRaises(cli.予測読取専用利用不可) as error:
                        await ai._読取専用MCP一覧(["fixture-cli"], [], "/fixture/project")
                self.assertNotIn("fixture-secret", str(error.exception))

    async def test_cancelled_preflight_terminates_owned_process(self):
        ai = self.make_cli()
        process = SimpleNamespace(returncode=None, communicate=AsyncMock(side_effect=asyncio.CancelledError), wait=AsyncMock())
        process.terminate = Mock(side_effect=lambda: setattr(process, "returncode", -15))
        process.kill = Mock()
        with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)):
            with self.assertRaises(asyncio.CancelledError):
                await ai._読取専用MCP一覧(["fixture-cli"], [], "/fixture/project")
        process.terminate.assert_called_once()
        self.assertIsNone(ai.current_process)

    async def test_cancel_during_spawn_still_cleans_up_process(self):
        ai = self.make_cli()
        started, release = asyncio.Event(), asyncio.Event()
        process = SimpleNamespace(returncode=None, communicate=AsyncMock(), wait=AsyncMock())
        process.terminate = Mock(side_effect=lambda: setattr(process, "returncode", -15))
        process.kill = Mock()

        async def spawn(*args, **kwargs):
            started.set()
            await release.wait()
            return process

        with patch.object(cli.asyncio, "create_subprocess_exec", spawn):
            task = asyncio.create_task(ai._読取専用MCP一覧(["fixture-cli"], [], "/fixture/project"))
            await started.wait()
            task.cancel()
            release.set()
            with self.assertRaises(asyncio.CancelledError):
                await task
        process.terminate.assert_called_once()
        self.assertIsNone(ai.current_process)

    async def test_preflight_timeout_terminates_owned_process(self):
        ai = self.make_cli()
        process = SimpleNamespace(returncode=None, communicate=AsyncMock(side_effect=TimeoutError), wait=AsyncMock())
        process.terminate = Mock(side_effect=lambda: setattr(process, "returncode", -15))
        process.kill = Mock()
        with patch.object(cli.asyncio, "create_subprocess_exec", AsyncMock(return_value=process)):
            with self.assertRaises(cli.予測読取専用利用不可):
                await ai._読取専用MCP一覧(["fixture-cli"], [], "/fixture/project")
        process.terminate.assert_called_once()
        self.assertIsNone(ai.current_process)

    async def test_codeagents_rejects_unsupported_provider_and_self_check_before_init(self):
        service = agents.CodeAgents(str(ROOT))
        service._setup_sys_path = Mock()
        service._resolve_project_path = Mock(return_value="/fixture/project")
        service._resolve_ai_params = Mock(side_effect=lambda name, model: (name, model))
        for provider, loops in [("claude_sdk", 0), ("codex_cli", 1)]:
            result = await service.run_async(
                "fixture prompt", ai_name=provider, self_check_loop=loops,
                実行オプション=options.AI実行オプション.読取専用予測(),
            )
            self.assertEqual(result["status"], "NG")
            self.assertTrue(result["prediction_readonly_unavailable"])

    async def test_codeagents_forwards_option_and_capability_failure(self):
        service = agents.CodeAgents(str(ROOT))
        service._setup_sys_path = Mock()
        service._resolve_project_path = Mock(return_value="/fixture/project")
        service._resolve_ai_params = Mock(side_effect=lambda name, model: (name, model))
        option = options.AI実行オプション.読取専用予測()
        ai = SimpleNamespace(実行=AsyncMock(return_value="! capability unavailable"), 終了=AsyncMock(), 予測読取専用利用不可=True)
        agent = SimpleNamespace(_ensure_ai_instance=AsyncMock(return_value=ai))
        code_stub = ModuleType("AIコア.AIコード")
        code_stub.CodeAgent = Mock(return_value=agent)
        with patch.dict(sys.modules, {**MODULES, "AIコア.AIコード": code_stub}):
            result = await service.run_async("fixture prompt", ai_name="codex_cli", 実行オプション=option)
        self.assertEqual(result["status"], "NG")
        self.assertTrue(result["prediction_readonly_unavailable"])
        self.assertIs(code_stub.CodeAgent.call_args.kwargs["実行オプション"], option)
        ai.終了.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
