# -*- coding: utf-8 -*-
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""aidiy_codex（command_codex をビルドした Codex）の Code 実行経路を合成fixtureだけで確認する。"""

import importlib.util
import contextlib
import io
import os
from pathlib import Path
import sys
from types import ModuleType
import unittest
from unittest.mock import AsyncMock, Mock, patch
import tempfile

import httpx  # Load before temporary sys.modules isolation for the real HUB HTTP types.


ROOT = Path(__file__).resolve().parents[2]
CORE = ROOT / "backend_server" / "AIコア"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, {name: module}):
        spec.loader.exec_module(module)
    return module


options = load_module("aidiy_codex_options_under_test", CORE / "AI実行オプション.py")
response = load_module("aidiy_codex_response_under_test", CORE / "AI応答.py")
logging_stub = ModuleType("log_config")
logging_stub.get_logger = Mock(return_value=Mock())
pil_stub = ModuleType("PIL")
pil_stub.Image = Mock()
MODULES = {
    "AIコア": ModuleType("AIコア"),
    "AIコア.AIモデル指定": load_module("aidiy_model_spec_under_test", CORE / "AIモデル指定.py"),
    "AIコア.AIハブ番": load_module("aidiy_hub_turn_under_test", CORE / "AIハブ番.py"),
    "AIコア.AI実行オプション": options,
    "AIコア.AI応答": response,
    "AIコア.muse_cli": load_module("muse_cli_under_test", CORE / "muse_cli.py"),
    "AIコア.agy_oauth": load_module("agy_oauth_under_test", CORE / "agy_oauth.py"),
    "AIコア.AIコードPi出力": load_module("aidiy_codex_pi_output_under_test", CORE / "AIコードPi出力.py"),
    "log_config": logging_stub,
    "PIL": pil_stub,
}
with patch.dict(sys.modules, MODULES):
    cli = load_module("aidiy_codex_cli_under_test", CORE / "AIコード_cli.py")
    agents = load_module("aidiy_codex_agents_under_test", ROOT / "backend_tools" / "tools_proc" / "code_agents.py")
with patch.dict(sys.modules, {"httpx": ModuleType("httpx"), "log_config": logging_stub}):
    selection = load_module("aidiy_codex_selection_under_test", CORE / "AIコードモデル選択.py")


class MuseCodeSessionTest(unittest.IsolatedAsyncioTestCase):
    def test_resolver_checks_absolute_install_directory_and_receipt(self):
        muse = MODULES["AIコア.muse_cli"]
        with tempfile.TemporaryDirectory() as root:
            home = Path(root)
            directory = home / "custom bin"
            directory.mkdir()
            windows = os.name == "nt"
            version = "1.2.3-R4"
            launcher = directory / ("muse.cmd" if windows else "muse")
            launcher.touch(mode=0o755)
            if windows:
                (directory / ".muse-launcher.ps1").touch()
            binary = directory / ("muse-bin-" + version + (".exe" if windows else ""))
            binary.touch(mode=0o755)
            receipt = directory / ".muse-version"
            receipt.write_text(version, encoding="utf-8")
            with (patch.object(Path, "home", return_value=home),
                  patch.object(os, "environ", {"PATH":"", "MUSE_INSTALL_DIR":str(directory), "LOCALAPPDATA":root})):
                self.assertEqual(muse.museコマンド(), str(binary.resolve()))
                receipt.write_text(version + " " * 81, encoding="utf-8")
                self.assertEqual(muse.museコマンド(), "")
                receipt.write_text(version, encoding="utf-8")
                with contextlib.chdir(home):
                    os.environ["MUSE_INSTALL_DIR"] = directory.name
                    self.assertEqual(muse.museコマンド(), "")

    async def test_prompt_files_cleanup_and_conversation_scope(self):
        with tempfile.TemporaryDirectory() as root:
            project = Path(root)
            other = project / "別のプロジェクト"
            other.mkdir()
            agent = cli.CodeAI(AI_NAME="muse_cli", AI_MODEL="same", code_permissions="none", 絶対パス=root)
            agent.is_alive = True
            requests = []
            outcomes = iter(["OK", "OK", "OK", "! fixture", "OK"])
            async def run(command, cwd, timeout):
                prompt_file = Path(command[command.index("--prompt-file") + 1])
                requests.append((prompt_file, prompt_file.read_bytes().decode("utf-8"), command))
                return next(outcomes)
            with (patch.object(agent, "_CLI起動コマンド先頭", return_value=(["fixture-muse"], False)),
                  patch.object(agent, "_subprocess実行", side_effect=run),
                  contextlib.redirect_stdout(io.StringIO())):
                long_prompt = '複数行 "\n' * 8000
                for directory, message in [(project,long_prompt),(project,"継続"),(other,"新規"),(other,"失敗"),(other,"再試行")]:
                    await agent.実行(message, 絶対パス=str(directory))
            self.assertEqual(len(requests), 5)
            self.assertIn(long_prompt.strip(), requests[0][1])
            ids = []
            for prompt_file, _, command in requests:
                self.assertFalse(prompt_file.exists())
                self.assertNotIn("--model", command)
                self.assertNotIn("--yolo", command)
                self.assertNotIn(long_prompt, command)
                ids.append(command[command.index("--session-id") + 1])
            self.assertEqual(ids[0], ids[1])
            self.assertNotEqual(ids[1], ids[2])
            self.assertEqual(ids[2], ids[3])
            self.assertNotEqual(ids[3], ids[4])


class AiDiyCodexCommandTest(unittest.TestCase):
    def setUp(self):
        # ホームの解決には試験用の値だけを使い、実環境を書き換えない。
        home = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(cli.os, "environ", {"HOME": home, "USERPROFILE": home}))
        self.enterContext(patch.object(MODULES["AIコア.AIモデル指定"], "_モデル一覧読込", return_value={
            "openai_oauth": {"models": {"gpt-6-luna": {"effort_list": ["medium", "high"]}}},
        }))

    def make(self, model="openai_oauth/gpt-6-luna", readonly=False):
        option = options.AI実行オプション.読取専用予測() if readonly else options.AI実行オプション()
        ai = cli.CodeAI(AI_NAME="aidiy_codex", AI_MODEL=model, 絶対パス="/fixture/project", 実行オプション=option)
        ai._CLI起動コマンド先頭 = Mock(return_value=(["fixture-aidiy-codex"], False))
        return ai

    def test_executable_is_the_compiled_binary_in_home(self):
        ai = cli.CodeAI(AI_NAME="aidiy_codex", AI_MODEL="auto")
        expected = Path.home() / ".aidiy" / "bin" / "codex" / ("aidiy_codex.exe" if cli.os.name == "nt" else "aidiy_codex")
        self.assertEqual(Path(ai._コマンドパス取得()), expected)
        with patch.object(cli.os, "environ", {**cli.os.environ, "AIDIY_CODEX_CLI_PATH": "custom-codex"}):
            self.assertEqual(ai._コマンドパス取得(), "custom-codex")

    def test_openai_oauth_model_is_passed_to_codex_exec(self):
        ai = self.make()
        command = ai._コマンド構築("fixture prompt", 初回=True, repo_path="/fixture/project")
        self.assertEqual(command, [
            "fixture-aidiy-codex", "exec", "--skip-git-repo-check", "--dangerously-bypass-approvals-and-sandbox",
            '--model', 'openai_oauth/gpt-6-luna', '-c', 'model_reasoning_effort="medium"', '-',
        ])

    def test_resume_and_auto_follow_codex_cli(self):
        ai = self.make(model="same")
        ai.codex_セッションID = "session-1"
        command = ai._コマンド構築("next", 初回=False, repo_path="/fixture/project")
        self.assertNotIn("--model", command)
        self.assertEqual(command[-3:], ["resume", "session-1", "-"])

    def test_readonly_prediction_uses_codex_restrictions(self):
        ai = self.make(readonly=True)
        ai._予測CodexMCP設定 = ""
        ai._予測Codex検証パス = "/fixture/project"
        command = ai._コマンド構築("fixture prompt", 初回=True, repo_path="/fixture/project")
        self.assertIn("aidiy_codex", options.読取専用CLI対応方式)
        self.assertEqual(command[0], "fixture-aidiy-codex")
        self.assertIn('sandbox_mode="read-only"', command)
        self.assertEqual(command[command.index("exec"):command.index("exec") + 4],
                         ["exec", "--skip-git-repo-check", "--sandbox", "read-only"])
        self.assertEqual(command[-5:], ['--model', 'openai_oauth/gpt-6-luna', '-c', 'model_reasoning_effort="medium"', '-'])

    def test_model_choices_keep_openai_oauth_prefix(self):
        catalog = {"aidiy_codex": {
            "openai_oauth/gpt-6.2-sol": "sol", "openai_oauth/gpt-6-luna": "luna",
            "openai_oauth/gpt-6-terra": "old terra", "openai_oauth/gpt-6.1-terra": "terra",
            "gpt-6-luna": "no prefix", "google_chat/gemini-3-pro": "other section",
        }}
        values = {item["value"] for item in selection.model_choices("aidiy_codex", catalog)}
        self.assertEqual(values, {"openai_oauth/gpt-6.2-sol", "openai_oauth/gpt-6.1-terra", "openai_oauth/gpt-6-luna"})
        self.assertIn("aidiy_codex", selection.MODEL_INSTRUCTIONS)


class CodexStdinTests(unittest.IsolatedAsyncioTestCase):
    async def test_long_multiline_prompt_uses_stdin_in_both_modes(self):
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        prompt = ('日本語 "引用"\n次の行\n' * 4000) + 'END_MARKER'
        for provider in ('codex_cli', 'aidiy_codex'):
            for readonly in (False, True):
                with self.subTest(provider=provider, readonly=readonly), tempfile.TemporaryDirectory() as project:
                    option = options.AI実行オプション(会話継続=False, 履歴保存=False,
                        ストリーム送信=False, 出力ファイル保存=False, CLI読取専用=readonly)
                    ai = cli.CodeAI(AI_NAME=provider, AI_MODEL='gpt-6-luna', 絶対パス=project, 実行オプション=option)
                    ai.is_alive = True
                    ai._CLI起動コマンド先頭 = Mock(return_value=(['fixture-codex'], False))
                    ai._aidiy参照プロンプト取得 = Mock(return_value='')
                    ai._予測CLI準備 = AsyncMock()
                    ai._予測CodexMCP設定 = ''
                    ai._予測Codex検証パス = Path(project).resolve().as_posix()
                    ai._subprocess実行 = AsyncMock(return_value='fixture answer')
                    self.assertEqual(await ai.実行(prompt, resume=False), 'fixture answer')
                    sent = ai._subprocess実行.call_args.kwargs
                    self.assertEqual(sent['command'][-1], '-')
                    self.assertLess(sum(map(len, sent['command'])), 5000)
                    self.assertIn(prompt, sent['stdin_text'])


class CommandVersionTest(unittest.TestCase):
    def test_code_agents_exposes_numeric_versions_for_bundled_commands(self):
        with tempfile.TemporaryDirectory() as root, \
                patch.dict(sys.modules, MODULES | {"AIコア.AIコード_cli": cli}), \
                patch.object(cli, "CodeAI") as code_ai, patch.object(agents.subprocess, "run") as run:
            target = agents.CodeAgents(root)
            command = code_ai.return_value
            command._コマンドパス取得.return_value = __file__
            command._npmシム直接実行に解決.return_value = None
            command._hermes直接実行コマンド.return_value = [__file__]
            command._pi直接実行コマンド.return_value = [__file__]
            command._gemini直接実行コマンド.return_value = [__file__]
            run.return_value.returncode = 0
            run.return_value.stderr = b""
            for name, numeric in (
                    ("aidiy_hermes", "1.1.2"), ("aidiy_pi", "1.12.0"),
                    ("aidiy_gemini", "0.76.0"), ("aidiy_codex", "0.180.0")):
                with self.subTest(cli=name):
                    run.return_value.stdout = f"{numeric} (2026.12.31) + AiDiy\n".encode()
                    info = target._probe_ai_version(name, {})
                    self.assertTrue(info["ok"])
                    self.assertEqual(info["version"], numeric)
                    target.version_info[name] = info
                    self.assertEqual(target.get_config(root)["version_info"][name]["version"], numeric)
                    self.assertIn(f"{name}({numeric})", target.get_description())
            self.assertNotIn("2026.12.31", target.get_description())
            run.return_value.stdout = b"codex-cli 0.177.3+aidiy\n"
            self.assertEqual(target._probe_ai_version("aidiy_codex", {})["version"], "0.177.3")
            self.assertEqual(target._probe_ai_version("codex_cli", {})["version"], "codex-cli 0.177.3+aidiy")
            for old_banner in (b"AiDiy Hermes v1.1.2+aidiy", b"aidiy_hermes v1.1.2+aidiy"):
                run.return_value.stdout = old_banner + b"\nInstall directory: test\n"
                self.assertEqual(target._probe_ai_version("aidiy_hermes", {})["version"], "1.1.2")
            run.return_value.stdout = b"Error: test failure\n"
            error = target._probe_ai_version("aidiy_gemini", {})
            self.assertFalse(error["ok"])
            self.assertEqual(error["version"], "Error: test failure")
            # 版のように見える出力や Traceback があっても、失敗の詳細は外部へ返さない。
            run.return_value.returncode = 1
            for stdout in (b"", b"1.1.2 (2026.12.31) + AiDiy\n"):
                run.return_value.stdout = stdout
                run.return_value.stderr = b"Traceback (most recent call last):\nprivate details"
                info = target._probe_ai_version("aidiy_hermes", {})
                self.assertFalse(info["ok"])
                self.assertEqual(info["version"], "バージョン確認失敗（終了コード 1）")


class AiDiyCodexAvailabilityTest(unittest.TestCase):
    def test_uncompiled_binary_is_reported_unavailable_without_running(self):
        # 初期化（設定読込・バージョン確認）は行わず、確認処理だけを呼ぶ。
        target = agents.CodeAgents.__new__(agents.CodeAgents)
        with patch.dict(sys.modules, MODULES | {"AIコア.AIコード_cli": cli}), \
                patch.object(cli.CodeAI, "_コマンドパス取得", return_value="/missing/aidiy_codex.exe"), \
                patch.object(agents.subprocess, "run", side_effect=AssertionError("must not run")):
            info = target._probe_ai_version("aidiy_codex", {})
        self.assertFalse(info["ok"])
        self.assertIn("未ビルド", info["version"])


if __name__ == "__main__":
    unittest.main()
