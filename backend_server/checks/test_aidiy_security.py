"""A保護の保存・送信コピー。合成文字列だけを使う。"""
import ast
import hashlib
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import aidiy_security as security
from core_router import A保護
from internal_auth import is_internal_credential_path


class SecurityTests(unittest.TestCase):
    def setUp(self):
        td = TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.home = Path(td.name)
        self.project = self.home / "開発"
        self.project.mkdir()
        self.other = self.home / "別"
        self.other.mkdir()
        mock = patch.object(Path, "home", return_value=self.home)
        mock.start()
        self.addCleanup(mock.stop)
        app = FastAPI()
        app.include_router(A保護.router)
        user = SimpleNamespace(権限ID="1")
        self.user = user
        app.dependency_overrides[A保護.deps.get_現在利用者] = lambda: user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def post(self, end, project=None, **body):
        return self.client.post(f"/core/A保護/{end}", json={
            "プロジェクトパス": str(project or self.project), **body,
        })

    def test_save_lookup_and_redact_without_returning_secret(self):
        secret = "fake😀key"
        response = self.post("保存", 更新版="", 文字列=[{"ラベル": "接続先", "値": secret}, {"ラベル": "試験鍵", "値": "KEY"}])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertNotIn("fake", response.text)
        folder, file = security.プロジェクト識別(self.project)
        key = Path(folder).as_posix()
        if os.name == "nt":
            key = "".join(ch.lower() for ch in key)
        self.assertEqual(file.name, hashlib.sha256(key.encode()).hexdigest() + ".json")
        self.assertEqual(json.loads(file.read_text(encoding="utf-8"))["文字列"][0]["値"], secret)
        if os.name != "nt":
            self.assertEqual(file.stat().st_mode & 0o777, 0o600)
        self.assertTrue(is_internal_credential_path(file))
        self.assertEqual(security.保護(f"A {secret} KEY!", self.project), "A *****接続先は保護されています***** *****試験鍵は保護されています*****!")
        self.assertEqual(security.保護(secret, self.other), secret)
        with self.assertRaisesRegex(security.保護文字列あり, "^接続先の保護文字列"):
            security.依頼保護検査(self.project, "KEY", secret)
        data = self.post("取得").json()["data"]
        self.assertEqual(data["文字列"][0]["文字数"], len(secret))
        self.assertEqual(data["文字列"][0]["ラベル"], "接続先")
        self.assertNotIn("fake", json.dumps(data))
        self.assertEqual(self.post("保存", 更新版="", 文字列=[]).status_code, 409)
        saved = self.post("保存", 更新版=data["更新版"], 文字列=[{"id": data["文字列"][1]["id"], "ラベル": "改名した鍵"}])
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.json()["data"]["文字列"][0]["ラベル"], "改名した鍵")
        self.assertEqual(security.保護(secret + " KEY", self.project), secret + " *****改名した鍵は保護されています*****")

    def test_disable_toggle_persists_without_ever_returning_value(self):
        secret = "fixture-prod-db"
        response = self.post("保存", 更新版="", 文字列=[{"ラベル": "本番DB", "値": secret}, {"ラベル": "接続用", "値": "other-rule"}])
        data = response.json()["data"]
        first, second = data["文字列"]
        self.assertFalse(first["無効"])
        disabled = self.post("保存", 更新版=data["更新版"], 文字列=[
            {"id": first["id"], "ラベル": "本番DB", "無効": True}, {"id": second["id"], "ラベル": "接続用"}])
        self.assertEqual(disabled.status_code, 200)
        loaded = self.post("取得")
        self.assertTrue(loaded.json()["data"]["文字列"][0]["無効"])
        self.assertNotIn(secret, loaded.text)
        self.assertEqual(security.保護(secret, self.project, 拒否=True), secret)
        self.assertEqual(security.保護("other-rule", self.project), "*****接続用は保護されています*****")
        self.assertEqual(self.post("保存", 更新版=loaded.json()["data"]["更新版"],
                                   文字列=[{"id": first["id"], "ラベル": "本番DB", "無効": "false"}]).status_code, 400)
        restored = self.post("保存", 更新版=loaded.json()["data"]["更新版"],
                             文字列=[{"id": first["id"], "ラベル": "本番DB", "無効": False}, {"id": second["id"], "ラベル": "接続用"}])
        self.assertEqual(restored.status_code, 200)
        self.assertFalse(restored.json()["data"]["文字列"][0]["無効"])
        with self.assertRaises(security.保護文字列あり):
            security.依頼保護検査(self.project, secret)

    def test_json_tool_arguments_and_result_are_masked_after_decoding(self):
        value = "秘密123"
        encoded = json.dumps({"name": value, value: ["保持"]})
        data = [
            {"role": "assistant", "tool_calls": [{"id": "call", "function": {"name": "test", "arguments": encoded}}]},
            {"role": "tool", "tool_call_id": "call", "content": encoded},
        ]
        masked = security.テキスト値保護(data, {value: "秘密の名前"})
        call = masked[0]["tool_calls"][0]
        self.assertEqual(call["function"]["name"], "test")
        self.assertEqual(call["id"], "call")
        self.assertEqual(json.loads(call["function"]["arguments"]), {"name": "*****秘密の名前は保護されています*****", "*****秘密の名前は保護されています*****": ["保持"]})
        self.assertEqual(json.loads(masked[1]["content"]), {"name": "*****秘密の名前は保護されています*****", "*****秘密の名前は保護されています*****": ["保持"]})
        self.assertEqual(data[1]["content"], encoded)

    def test_missing_and_invalid_settings_are_unconfigured(self):
        self.assertEqual(security.保護("unchanged", self.project), "unchanged")
        _, file = security.プロジェクト識別(self.project)
        file.parent.mkdir(parents=True)
        for content in ("{", '[]', '{"形式":1,"更新版":"r","文字列":[{"id":"bad","値":""}]}'):
            with self.subTest(content=content):
                file.write_text(content, encoding="utf-8")
                self.assertEqual(security.保護("unchanged", self.project), "unchanged")
                self.assertEqual(self.post("取得").json()["data"]["文字列"], [])
        self.assertEqual(self.post("保存", 更新版="", 文字列=[{"ラベル": "更新テスト", "値": "updated"}]).status_code, 200)
        self.assertEqual(security.保護("updated", self.project), "*****更新テストは保護されています*****")

    def test_label_is_required_and_cannot_echo_a_protected_value(self):
        for row in ({"値": "never-return"}, {"ラベル": " ", "値": "never-return"},
                    {"ラベル": "あ" * 121, "値": "never-return"},
                    {"ラベル": "名前 never-return", "値": "never-return"},
                    {"ラベル": "通常ラベル", "値": "*****"}):
            with self.subTest(fields=list(row)):
                response = self.post("保存", 更新版="", 文字列=[row])
                self.assertEqual(response.status_code, 400)
                self.assertNotIn("never-return", response.text)

    def test_unlabelled_file_is_not_auto_upgraded_or_exposed(self):
        _, file = security.プロジェクト識別(self.project)
        security.保存(file, [{"id": "legacy", "値": "was-protected"}])
        original = file.read_bytes()
        for end in ("取得", "保存"):
            response = self.post(end, 更新版="", 文字列=[])
            self.assertEqual(response.status_code, 409)
            self.assertIn("ラベル", response.text)
            self.assertNotIn("was-protected", response.text)
        self.assertEqual(file.read_bytes(), original)
        with self.assertRaisesRegex(security.保護エラー, "要求は送信していません"):
            security.保護("was-protected", self.project)

    def test_admin_and_validation(self):
        response = self.post("保存", 更新版="", 文字列=[{"ラベル": "入力テスト", "値": ["never-return"]}])
        self.assertEqual(response.status_code, 400)
        self.assertNotIn("never-return", response.text)
        self.assertEqual(self.post("取得", Path("relative-project")).status_code, 400)
        self.user.権限ID = "2"
        self.assertEqual(self.post("取得").status_code, 403)
        self.assertEqual(self.post("保存", 更新版="", 文字列=[]).status_code, 403)

    def test_production_database_literals_only(self):
        production, testing = "192.0.2.11", "198.51.100.21"
        prod_pw, test_pw = "prod-fixture-only", "test-fixture-only"
        r = self.post("保存", 更新版="", 文字列=[{"ラベル": "接続先", "値": production}, {"ラベル": "パスワード", "値": prod_pw}])
        self.assertEqual(r.status_code, 200)
        prompt = f"本番 host={production} password={prod_pw} / テスト host={testing} password={test_pw}"
        expected = f"本番 host=*****接続先は保護されています***** password=*****パスワードは保護されています***** / テスト host={testing} password={test_pw}"
        self.assertEqual(security.保護(prompt, self.project), expected)

    def test_manual_input_refuses_before_redaction_without_echoing_value(self):
        self.assertEqual(self.post("保存", 更新版="", 文字列=[{"ラベル": "本番鍵", "値": "prod-fixture-key"}]).status_code, 200)
        text = "DB prod-fixture-key"
        with self.assertRaises(security.保護文字列あり) as error:
            security.保護(text, self.project, 拒否=True)
        self.assertEqual(str(error.exception), "本番鍵の保護文字列が含まれています。AIへの送信は出来ません。")
        self.assertNotIn("prod-fixture-key", str(error.exception))
        self.assertEqual(security.保護(text, self.project), "DB *****本番鍵は保護されています*****")
        self.assertEqual(security.保護(text, self.other, 拒否=True), text)

    def test_overlaps_unicode_and_payload_copy(self):
        self.assertEqual(security.伏せ字("aba😀鍵! ABA", {"aba": "先行", "a😀": "中間", "😀鍵": "末尾"}), "*****先行は保護されています*****! ABA")
        self.assertEqual(security.伏せ字("aaaa", {"aa": "連続"}), "*****連続は保護されています*****")
        data = [{"role": "user", "content": [{"type": "text", "text": "data:fake-key"},
                                           {"type": "image_url", "image_url": {"url": "data:fake-key"}}]}]
        masked = security.テキスト値保護(data, {"fake-key": "試験鍵", "user": "名前"})
        self.assertEqual(masked[0]["role"], "user")
        self.assertEqual(masked[0]["content"][0]["text"], "data:*****試験鍵は保護されています*****")
        self.assertEqual(masked[0]["content"][1], data[0]["content"][1])
        self.assertEqual(data[0]["content"][0]["text"], "data:fake-key")


class OutboundTests(unittest.IsolatedAsyncioTestCase):
    async def test_websocket_guard_rejects_code_and_live_before_dispatch(self):
        # 実ルーターの受付ブロックを実行し、下流の AI/DB は呼ばない。
        from AIコア.AI要求相関 import ナビ要求相関
        source = Path(__file__).resolve().parents[1] / "core_router" / "AIコア.py"
        route = next(n for n in ast.parse(source.read_text(encoding="utf-8")).body
                     if isinstance(n, ast.AsyncFunctionDef) and n.name == "websocket_endpoint")
        accept = next(n for n in ast.walk(route) if isinstance(n, ast.If)
                      and ast.unparse(n.test) == "メッセージ識別 in ('input_text', 'input_request', 'input_file')")
        fixture = ast.parse("""
async def check(受信データ, セッション, WebSocket接続):
    セッションID = 'fixture'
    メッセージ識別 = 受信データ['メッセージ識別']
    入力相関 = {'入力要求ID': 'abcd'}
    for _ in [0]:
        pass
    return False
""").body[0]
        fixture.body[3].body = [accept, ast.Return(value=ast.Constant(value=True))]
        scope = dict(保護=security.保護, 保護エラー=security.保護エラー, 保護文字列あり=security.保護文字列あり,
                     コードチャンネル一覧=["1", "2"], 数値チャンネル一覧=["0", "1", "2"], ナビ要求相関=ナビ要求相関,
                     要求履歴パス確定=lambda session, packet: session.project)
        exec(compile(ast.fix_missing_locations(ast.Module(body=[fixture], type_ignores=[])), str(source), "exec"), scope)
        with TemporaryDirectory() as work, patch.object(Path, "home", return_value=Path(work)):
            project = Path(work) / "project"
            project.mkdir()
            _, path = security.プロジェクト識別(project)
            security.保存(path, [{"id": "x", "ラベル": "試験ラベル", "値": "fixture-only-secret"}])
            session = SimpleNamespace(project=project, send_to_channel=AsyncMock())
            for kind, channel, mode in [("input_text","1",""), ("input_text","0","Live"),
                                        ("input_text","input",""), ("input_request","0","Code1")]:
                with self.subTest(kind=kind, channel=channel, mode=mode):
                    sock = SimpleNamespace(send_json=AsyncMock())
                    packet = {"メッセージ識別":kind, "チャンネル":channel, "送信モード":mode, "メッセージ内容":"fixture-only-secret"}
                    self.assertFalse(await scope["check"](packet, session, sock))
                    error = sock.send_json.call_args.args[0]
                    self.assertEqual(error["エラーコード"], "PROTECTED_INPUT")
                    self.assertEqual(error["メッセージ内容"], "試験ラベルの保護文字列が含まれています。AIへの送信は出来ません。")
                    self.assertEqual(error["入力要求ID"], "abcd")
                    self.assertNotIn("fixture-only-secret", str(error))
            session.send_to_channel.assert_not_called()
            packet = {"メッセージ識別":"input_text", "チャンネル":"0", "メッセージ内容":"fixture-only-secret"}
            self.assertTrue(await scope["check"](packet, session, sock))
            self.assertEqual(packet["メッセージ内容"], "*****試験ラベルは保護されています*****")

    async def test_chat_tool_loop_uses_turn_project_not_storage_directory(self):
        import asyncio
        from AIコア.AIチャット_openrt import ChatAI
        from AIコア.AI履歴コンテキスト import 履歴要求コンテキスト

        with TemporaryDirectory() as home, patch.object(Path, "home", return_value=Path(home)):
            root = Path(home)
            project = root / "project"
            project.mkdir()
            _, file = security.プロジェクト識別(project)
            security.保存(file, [{"id": "1", "ラベル": "試験ラベル", "値": "turn-only"}])
            chat = ChatAI(セッションID="one", 絶対パス=str(root), api_key="synthetic")
            send = Mock(return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="ok", tool_calls=None))],
            ))
            chat.client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=send)))
            result = [{"role": "tool", "content": '{"detail":"turn-only"}'}]
            tool = {"type": "function", "function": {"name": "fixture", "description": "turn-only"}}
            with 履歴要求コンテキスト("one", str(project)):
                self.assertEqual(await asyncio.to_thread(chat._同期実行, result, completions_tools={"tools": [tool]}), "ok")
            self.assertNotIn("turn-only", repr(send.call_args))
            self.assertIn("*****試験ラベルは保護されています*****", repr(send.call_args))
            self.assertIn("turn-only", repr(result))
            self.assertIn("turn-only", repr(tool))

    async def test_direct_text_attachment_flows_into_protected_prompt(self):
        from AIコア.AIチャット import Chat
        from AIコア.AI履歴コンテキスト import 履歴要求コンテキスト

        with TemporaryDirectory() as home, patch.object(Path, "home", return_value=Path(home)):
            root = Path(home)
            project = root / "project"
            project.mkdir()
            _, file = security.プロジェクト識別(project)
            security.保存(file, [{"id": "1", "ラベル": "試験ラベル", "値": "attachment-only"}])
            attachment = root / "sample.txt"
            attachment.write_text("db=attachment-only", encoding="utf-8")
            ai = SimpleNamespace(実行=AsyncMock(return_value="ok"), last_output_files=[])
            with patch("AIコア.AIチャット._load_or_create_chat_context", return_value="system"):
                chat = Chat(親=SimpleNamespace(), セッションID="one", 絶対パス=str(root),
                            AI_NAME="google_chat", 接続=SimpleNamespace(send_to_channel=AsyncMock()))
            chat._ensure_ai_instance = AsyncMock(return_value=ai)
            packet = {"ファイル名": str(attachment), "メッセージ内容": "読んで"}
            with 履歴要求コンテキスト("one", str(project)):
                await chat._処理_input_file(packet)
            args = ai.実行.call_args.kwargs
            self.assertIn("db=*****試験ラベルは保護されています*****", args["要求テキスト"])
            self.assertIsNone(args["file_path"])
            self.assertEqual(attachment.read_text(encoding="utf-8"), "db=attachment-only")
            self.assertEqual(packet["メッセージ内容"], "読んで")

    async def test_live_setup_masks_appended_history_and_design(self):
        from AIコア.AIライブ_openai import LiveAI as OpenAI
        from AIコア.AIライブ_google import LiveAI as Gemini

        with TemporaryDirectory() as home, patch.object(Path, "home", return_value=Path(home)):
            project = Path(home)
            _, file = security.プロジェクト識別(project)
            security.保存(file, [{"id": "1", "ラベル": "試験ラベル", "値": "fixture-db"}])
            history = SimpleNamespace(メッセージタイプ="input_text", メッセージ内容="history fixture-db")
            parent = SimpleNamespace(_システム設計取得=AsyncMock(return_value="design fixture-db"),
                                     _履歴データ取得=AsyncMock(return_value=[history]))
            for provider in (OpenAI, Gemini):
                with patch("google.genai.Client"):
                    live = provider("fixture", parent_manager=parent, api_key="synthetic", system_instruction="system fixture-db")
                live.保護プロジェクト = lambda: project
                config = await live._設定構成作成()
                text = config["instructions"] if isinstance(config, dict) else config.system_instruction.parts[0].text
                self.assertIn("system *****試験ラベルは保護されています*****", text)
                self.assertIn("design *****試験ラベルは保護されています*****", text)
                self.assertIn("history *****試験ラベルは保護されています*****", text)
                self.assertNotIn("fixture-db", text)
                self.assertEqual(history.メッセージ内容, "history fixture-db")

    async def test_chat_and_live_send_redacted_text_to_transport(self):
        from AIコア.AIチャット_openrt import ChatAI
        from AIコア.AIライブ_openai import LiveAI

        with TemporaryDirectory() as home, patch.object(Path, "home", return_value=Path(home)):
            project = Path(home) / "project"
            project.mkdir()
            _, file = security.プロジェクト識別(project)
            security.保存(file, [{"id": "1", "ラベル": "試験ラベル", "値": "api-test-key"}])
            chat = ChatAI(絶対パス=str(project), api_key="synthetic-only")
            send = Mock(return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="ok", tool_calls=None))],
            ))
            chat.client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=send)))
            payload = [{"role": "user", "content": "question api-test-key"}]
            self.assertEqual(chat._同期実行(payload), "ok")
            self.assertEqual(send.call_args.kwargs["messages"][0]["content"], "question *****試験ラベルは保護されています*****")
            self.assertEqual(payload[0]["content"], "question api-test-key")

            live = LiveAI("fixture", api_key="synthetic-only")
            live.保護プロジェクト = lambda: project
            live.ws_session = Mock()
            self.assertTrue(await live.テキスト送信("question api-test-key"))
            wire = live.ws_session.send.call_args_list[0].args[0]
            self.assertNotIn("api-test-key", wire)
            self.assertEqual(json.loads(wire)["item"]["content"][0]["text"], "question *****試験ラベルは保護されています*****")


if __name__ == "__main__":
    unittest.main()
