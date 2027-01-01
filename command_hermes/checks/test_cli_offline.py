# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""実際の CLI、履歴、ツール実行を一時ホームとループバック内で検証する。"""
from __future__ import annotations

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import runpy
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest

ROOT = Path(__file__).resolve().parents[1]
MODEL = "local_chat/aidiy-fixture"
ANSWER = "日本語のテスト応答"
PROMPT = '複数行の質問\n"引用" $(literal) がそのまま届きますか'


def run_isolated():
    """子プロセスで共通設定の場所をテスト用に差し替え、外部通信を止める。"""
    def only_local(event, args):
        if event in ("socket.getaddrinfo", "socket.connect"):
            host = args[0] if event == "socket.getaddrinfo" else args[1][0]
            if host not in (None, "localhost", "127.0.0.1", "::1"):
                raise OSError("offline fixture")

    sys.addaudithook(only_local)
    resolve = socket.getaddrinfo
    socket.getaddrinfo = lambda host, *args, **kw: resolve(
        "127.0.0.1" if host == "localhost" else host, *args, **kw)
    sys.path[:0] = [str(ROOT), str(ROOT / "base")]
    from hermes_cli import aidiy_credentials, aidiy_mcp
    aidiy_credentials.KEY_FILE = Path.cwd() / "AiDiy_key.json"
    aidiy_mcp.MCP_FILE = Path.cwd() / "AiDiy_mcp.json"
    sys.argv = sys.argv[2:]
    runpy.run_path(str(ROOT / sys.argv[0]), run_name="__main__")


class ChatEndpoint(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _reply(self, data, stream=False):
        body = (data if stream else json.dumps(data, ensure_ascii=False)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream" if stream else "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._reply({"object": "list", "data": [{"id": "aidiy-fixture", "object": "model"}]})

    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if not self.path.endswith("/chat/completions"):
            self._reply({})  # ローカルモデル情報の照会
            return
        self.server.requests.append(request)
        message = {"role": "assistant", "content": ANSWER}
        if self.server.calls and len(self.server.requests) == 1:
            message = {"role": "assistant", "content": None, "tool_calls": [
                {"id": f"call_{idx}", "index": idx, "type": "function",
                 "function": {"name": name, "arguments": json.dumps(arguments)}}
                for idx, (name, arguments) in enumerate(self.server.calls)]}
        reason = "tool_calls" if "tool_calls" in message else "stop"
        base = {"id": "local", "created": int(time.time()), "model": "aidiy-fixture",
                "usage": {"prompt_tokens": 12, "completion_tokens": 8, "total_tokens": 20}}
        if request.get("stream"):
            frames = [{**base, "object": "chat.completion.chunk",
                       "choices": [{"index": 0, "finish_reason": finish, "delta": delta}]}
                      for finish, delta in [(None, message), (reason, {})]]
            self._reply("".join("data: " + json.dumps(f, ensure_ascii=False) + "\n\n" for f in frames)
                        + "data: [DONE]\n\n", stream=True)
        else:
            self._reply({**base, "object": "chat.completion",
                         "choices": [{"index": 0, "finish_reason": reason, "message": message}]})


class OfflineCliTest(unittest.TestCase):
    def setUp(self):
        self.home = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.profile = self.home / ".hermes"
        self.profile.mkdir()
        (self.profile / "config.yaml").write_text("display: [invalid\n", encoding="utf-8")
        self.server = self.enterContext(ThreadingHTTPServer(("127.0.0.1", 0), ChatEndpoint))
        self.server.requests = []
        self.server.calls = []
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(self.server.shutdown)
        (self.home / "AiDiy_key.json").write_text(
            json.dumps({"PORT_LOCAL": self.server.server_port, "CHAT_LOCAL_MODEL": "aidiy-fixture"}),
            encoding="utf-8-sig")

    def cli(self, *args, stdin=PROMPT, expected=0):
        env = {k: os.environ[k] for k in (
            "WINDIR", "SYSTEMROOT", "COMSPEC", "PATH", "PATHEXT", "TEMP", "TMP", "SYSTEMDRIVE",
            "PROGRAMFILES", "PROGRAMFILES(X86)", "PROCESSOR_ARCHITECTURE", "OS") if k in os.environ}
        env.update(HOME=str(self.home), USERPROFILE=str(self.home), HERMES_HOME=str(self.profile),
                   APPDATA=str(self.home), LOCALAPPDATA=str(self.home), HERMES_NO_BROWSER="1",
                   HERMES_NO_UPDATE_CHECK="1", PYTHONUTF8="1", PYTHONIOENCODING="utf-8", NO_COLOR="1")
        proc = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--fixture", *args],
                              cwd=self.home, input=stdin, text=True, env=env, encoding="utf-8",
                              capture_output=True, timeout=100)
        self.assertEqual(proc.returncode, expected, proc.stderr[-1800:])
        self.assertNotIn("formatting error", proc.stderr)
        self.assertFalse((self.profile / "backups" / "config").exists())
        return proc

    def history(self):
        path = self.profile / "state.db"
        if not path.exists():
            return [], []
        conn = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)
        try:
            return (conn.execute("SELECT id, source, model FROM sessions").fetchall(),
                    conn.execute("SELECT role, content FROM messages ORDER BY id").fetchall())
        finally:
            conn.close()

    def test_utf8_stream_and_resume_without_model_or_server(self):
        path = self.home / "質問 ファイル.txt"
        path.write_bytes(PROMPT.encode("utf-8-sig"))
        proc = self.cli("cli_main.py", "--safe-mode", "-m", MODEL, "--format", "stream-json",
                        "--query-file", str(path), "--source", "example", "--max-tokens", "237")
        events = [json.loads(line) for line in proc.stdout.splitlines()]
        self.assertEqual((events[0]["type"], events[-1]["type"]), ("system", "result"))
        self.assertEqual((events[-1]["text"], events[-1]["exit_code"]), (ANSWER, 0))
        sid = events[-1]["session_id"]
        self.assertEqual(self.server.requests[0]["max_tokens"], 237)
        self.assertEqual(self.server.requests[0]["messages"][-1]["content"], PROMPT)
        result = self.cli("cli_main.py", "--safe-mode", "--resume", sid, "--oneshot-stdin", stdin="続きを教えて")
        self.assertEqual(result.stdout.strip(), ANSWER)
        self.assertEqual([m["content"] for m in self.server.requests[-1]["messages"][-3:]],
                         [PROMPT, ANSWER, "続きを教えて"])
        sessions, messages = self.history()
        self.assertEqual(sessions, [(sid, "example", "aidiy-fixture")])
        self.assertEqual(messages, [("user", PROMPT), ("assistant", ANSWER),
                                    ("user", "続きを教えて"), ("assistant", ANSWER)])

    def test_stream_without_credentials_closes_before_creating_session(self):
        for entry in (("cli_main.py",), ("hermes_main.py", "chat")):
            with self.subTest(entry=entry):
                proc = self.cli(*entry, "--safe-mode", "--model", "openai_chat/fixture",
                                "--format", "stream-json", "-q", "認証なし", expected=1)
                events = [json.loads(line) for line in proc.stdout.splitlines()]
                self.assertEqual([event["type"] for event in events], ["system", "result"])
                self.assertEqual(events[0]["subtype"], "init")
                self.assertEqual(events[-1]["exit_code"], 1)
                self.assertEqual(events[-1]["session_id"], "")
                self.assertIn("AiDiy_key.json", events[-1]["error"])
        self.assertFalse(self.server.requests)
        self.assertEqual(self.history(), ([], []))

    def test_management_cli_stream_and_usage_errors(self):
        args = ("hermes_main.py", "chat", "--safe-mode", "--model", MODEL, "--format", "stream-json")
        for extra, reason in [((), "requires -q/--query"), (("-q", "q", "--tui"), "cannot be used with --tui")]:
            with self.subTest(extra=extra):
                proc = self.cli(*args, *extra, expected=2)
                self.assertIn(reason, proc.stderr)
                self.assertFalse(proc.stdout.strip())
        self.assertFalse(self.server.requests)
        proc = self.cli(*args, "--query-file", "-")
        events = [json.loads(line) for line in proc.stdout.splitlines()]
        self.assertEqual(events[0]["type"], "system")
        self.assertEqual(events[-1]["type"], "result")
        self.assertEqual((events[-1]["text"], events[-1]["exit_code"]), (ANSWER, 0))
        self.assertEqual(self.server.requests[0]["messages"][-1]["content"], PROMPT)
        self.assertTrue(events[-1]["session_id"])

    def test_prediction_entry_does_not_record_the_prompt(self):
        proc = self.cli("prediction_main.py", "--workdir", str(self.home), "--model", MODEL)
        self.assertEqual(proc.stdout.strip(), ANSWER)
        self.assertEqual(self.server.requests[0]["messages"][-1]["content"], PROMPT)
        self.assertEqual({tool["function"]["name"] for tool in self.server.requests[0]["tools"]},
                         {"read_file", "search_files"})
        self.assertEqual(self.history(), ([], []))

    def test_read_only_wins_over_yolo_and_blocks_unlisted_tools(self):
        note = self.home / "note.txt"
        note.write_text("読み取り成功", encoding="utf-8")
        forbidden = self.home / "forbidden.txt"
        self.server.calls = [
            ("read_file", {"path": str(note)}),
            ("write_file", {"path": str(forbidden), "content": "blocked"}),
            ("execute_code", {"code": "print('blocked')"})]
        result = self.cli("cli_main.py", "-m", MODEL, "--read-only", "--yolo",
                          "--max-turns", "4", "--oneshot-stdin")
        self.assertEqual(result.stdout.strip(), ANSWER)
        self.assertFalse(forbidden.exists())
        self.assertEqual(len(self.server.requests), 2)
        for request in self.server.requests:
            self.assertEqual({tool["function"]["name"] for tool in request["tools"]}, {"read_file", "search_files"})
        results = {m["tool_call_id"]: m["content"] for m in self.server.requests[-1]["messages"]
                   if m["role"] == "tool"}
        self.assertIn("読み取り成功", results["call_0"])
        for key in ("call_1", "call_2"):
            self.assertRegex(results[key], "not allowed|does not exist")
        self.assertEqual(self.history(), ([], []))


if __name__ == "__main__":
    if sys.argv[1:2] == ["--fixture"]:
        run_isolated()
    else:
        unittest.main()
