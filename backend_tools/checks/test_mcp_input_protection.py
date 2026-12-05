"""MCP/HTTP の保護拒否を合成データで確認する。実AI・履歴DBへ接続しない。"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import unittest
from unittest.mock import AsyncMock, Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "backend_tools"), str(ROOT / "backend_server")]
import aidiy_security as protection
from tools_proc import conversation_history, tools_agents, tools_chat
from tools_proc.chat_llm import ChatLLM
from tools_proc.code_agents import CodeAgents
from tools_proc.task_agents import TaskAgents
from tools_proc.team_agents import TeamAgents

SECRET = "fixture-only-prod-key"
LABEL = "試験用の保護値"


class ProtectionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        home = Path(folder.name)
        self.project = home / "プロジェクト"
        self.project.mkdir()
        self.enterContext(patch.object(Path, "home", return_value=home))
        _, file = protection.プロジェクト識別(self.project)
        protection.保存(file, [{"id": "id", "ラベル": LABEL, "値": SECRET}])
        self.code = CodeAgents(str(self.project))
        self.chat = ChatLLM(str(self.project))
        self.code.version_info = {"aidiy_pi": {"ok": True, "version": "fixture"}}
        self.chat.version_info = {"openai_chat": {"ok": True, "version": "fixture"}}

    async def test_actual_mcp_tools_reject_before_runner_and_history(self):
        for module, worker, name in ((tools_agents, self.code, "code_agents_run"),
                                     (tools_chat, self.chat, "chat_llms_run")):
            server = MCPServer(name)
            with patch.object(worker, "run_async", new_callable=AsyncMock) as run, patch.object(
                    conversation_history, "_save", new_callable=AsyncMock) as save:
                module.register_tools(server, worker)
                with self.assertRaisesRegex(ToolError, "PROTECTED_INPUT") as error:
                    await server.call_tool(name, {"project_path": str(self.project), "prompt": f"依頼 {SECRET}"})
                self.assertNotIn(SECRET, str(error.exception))
                with self.assertRaisesRegex(ToolError, "PROTECTED_INPUT"):
                    await server.call_tool(name, {"prompt": "依頼", "system_instruction": SECRET})
                run.assert_not_awaited()
                save.assert_not_awaited()

    async def test_decisions_check_rejects_before_provider_call(self):
        from tools_proc import tools_decisions
        from tools_proc.decisions_check import Decision

        decision = Decision(config={"CODE_BASE_PATH": str(self.project)})
        decision.availability = {"openai_decisions": {"ok": True, "model": "fixture", "reason": ""}}
        server = MCPServer("decisions")
        tools_decisions.register_tools(server, decision)
        app = FastAPI()
        app.include_router(tools_decisions.create_router(decision))
        with patch.object(decision, "resolve") as resolve, TestClient(app) as client:
            common = {"input": "調べて", "questions": [{"type": "predicate", "name": "test", "instructions": SECRET}]}
            with self.assertRaisesRegex(ToolError, "PROTECTED_INPUT") as error:
                await server.call_tool("decisions_check", {**common, "project_path": str(self.project)})
            self.assertNotIn(SECRET, str(error.exception))
            response = client.post("/aidiy_decisions_check/check", json=common)
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.json()["code"], "PROTECTED_INPUT")
            self.assertNotIn(SECRET, response.text)
            resolve.assert_not_called()

    async def test_prediction_both_routes_mask_only_the_selected_project(self):
        from tools_proc import prediction_llm

        worker = prediction_llm.PredictionLLM()
        other = self.project.parent / "other"
        other.mkdir()
        history = [
            {"role": "user", "turn_id": 1, "content": f"host {SECRET} demo-db"},
            {"role": "assistant", "turn_id": 1, "content": f"response {SECRET}"},
        ]
        chat = AsyncMock(return_value={"status": "OK", "content": "prediction"})
        cli = AsyncMock(return_value={"status": "OK", "result": prediction_llm._CLI_MARKER + " prediction"})
        with patch.object(worker._chat, "complete_async", chat), patch.object(worker._code, "run_async", cli), patch.object(
                prediction_llm, "read_prediction_history", return_value=history):
            for disabled in (False, True, False):
                _, file = protection.プロジェクト識別(self.project)
                protection.保存(file, [{"id": "id", "ラベル": LABEL, "値": SECRET, "無効": disabled}])
                for name, expected in (("openai_chat", chat), ("aidiy_pi", cli)):
                    with patch.object(worker, "_resolve", return_value=(name, "fixture")):
                        result = await worker.run_async(str(self.project))
                        other_result = await worker.run_async(str(other))
                    self.assertEqual((result["status"], other_result["status"]), ("OK", "OK"))
                    args, args_other = [call.kwargs for call in expected.call_args_list[-2:]]
                    self.assertEqual(Path(args["project_path"]).resolve(), self.project.resolve())
                    prompt = args["messages"][-1]["content"] if "messages" in args else args["prompt"]
                    prompt_other = args_other["messages"][-1]["content"] if "messages" in args_other else args_other["prompt"]
                    self.assertIn("demo-db", prompt)
                    self.assertIn(SECRET, prompt_other)
                    self.assertEqual(SECRET in prompt, disabled)
                    if not disabled:
                        self.assertEqual(prompt.count(f"*****{LABEL}は保護されています*****"), 2)
            self.assertIn(SECRET, history[0]["content"])

    async def test_direct_runs_are_protected_before_ai_initialization(self):
        for worker in (self.code, self.chat):
            with patch.object(worker, "_resolve_ai_params", new_callable=Mock) as selection:
                result = await worker.run_async(SECRET, project_path=str(self.project))
                self.assertEqual(result["code"], "PROTECTED_INPUT")
                selection.assert_not_called()

    def test_rest_and_openai_sse_return_error_without_history(self):
        app = FastAPI()
        app.include_router(tools_agents.create_router(self.code))
        app.include_router(tools_chat.create_router(self.chat))
        app.include_router(tools_chat.create_completions_router(self.chat))
        with TestClient(app) as client, patch.object(conversation_history, "_save", new_callable=AsyncMock) as save:
            for path in ("/aidiy_code_agents/run", "/aidiy_chat_llms/run"):
                reply = client.post(path, json={"prompt": SECRET, "project_path": str(self.project)}).json()
                self.assertEqual(reply["code"], "PROTECTED_INPUT")
                self.assertFalse(reply["history_input_saved"])
                self.assertNotIn(SECRET, str(reply))
            for stream in (False, True):
                response = client.post("/aidiy_chat_completions/v1/chat/completions", json={
                    "project_path": str(self.project), "stream": stream,
                    "model": "openai_chat/fixture",
                    "messages": [{"role": "user", "content": "安全"}, {"role": "assistant", "content": SECRET}],
                })
                self.assertEqual(response.status_code, 400, response.text)
                self.assertEqual(response.json()["error"]["code"], "PROTECTED_INPUT")
            save.assert_not_awaited()

    def test_explicit_task_and_team_rejection_before_internal_http(self):
        for client, method in ((TaskAgents(), "_post_task_api"), (TeamAgents(), "_post_team_api")):
            with patch.object(client, method) as post:
                result = client.submit(SECRET, project_path=str(self.project))
                self.assertEqual(result["code"], "PROTECTED_INPUT")
                self.assertNotIn(SECRET, str(result))
                post.assert_not_called()
                post.return_value = {"status": "OK", "data": {"item": {}}}
                self.assertEqual(client.submit("安全なテスト用の依頼", project_path=str(self.project))["status"], "OK")
                post.assert_called_once()
