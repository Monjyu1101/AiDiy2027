# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from tools_proc import tools_agents_hub_control as tool
from tools_proc.project_hub import エージェントハブ


class HubTurnHTTPTest(unittest.TestCase):
    def setUp(self):
        self.project = self.enterContext(TemporaryDirectory())
        self.hub = エージェントハブ(Path(self.project) / "isolated.db")
        self.members = [{"id": m, "名称": m, "有効": True, "準備済": True} for m in ("one", "two", "three")]
        self.op("同期", {"窓": self.members})
        self.op("依頼", {"要求ID": "root", "本文": "挨拶", "元": "one", "宛先": "two",
                      "範囲": [{"path": ".", "mode": "read"}]})
        self.turn = self.op("取得", {"窓": "two"})
        self.headers = {"X-AiDiy-Hub-Ticket": self.turn["札"]}
        self.enterContext(patch.object(tool, "service", return_value=self.hub))
        app = FastAPI()
        app.include_router(tool.create_router())
        self.client = self.enterContext(TestClient(app, base_url="http://127.0.0.1:8095", client=("127.0.0.1", 10000)))

    def op(self, name, data=None):
        return self.hub.操作(self.project, "owner", name, data)

    def post(self, method, args=None, headers=None, project=None):
        return self.client.post("/aidiy_agents_hub_control/turn", headers=self.headers if headers is None else headers,
                                json={"tool": method, "project": project or self.project, "arguments": args or {}})

    def test_members_refresh_and_request_reuse_mcp_scopes(self):
        first = self.post("hub_members")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.headers["cache-control"], "no-store")
        members = {m["id"]: m for m in first.json()["窓"]}
        self.assertTrue(members["two"]["実行中"])
        self.assertTrue(members["three"]["有効"])
        self.members[2]["有効"] = False
        self.op("同期", {"窓": self.members})
        self.assertFalse(next(m for m in self.post("hub_members").json()["窓"] if m["id"] == "three")["有効"])
        self.members[2]["有効"] = True
        self.op("同期", {"窓": self.members})
        args = {"request_id": "greeting", "text": "おはよう", "target": "three", "scopes": [{"path": ".", "mode": "read"}]}
        response = self.post("hub_request", args)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["id"], self.post("hub_request", args).json()["id"])
        self.assertEqual(response.json()["親"], self.turn["id"])
        self.assertNotIn(self.turn["札"], self.post("hub_status").text)
        self.op("終了報告", {"id": self.turn["id"], "実行ID": self.turn["実行ID"], "成功": True, "終了確認": True, "結果": ""})
        self.assertEqual(self.post("hub_members").status_code, 409)

    def test_scope_and_loopback_checks(self):
        self.assertEqual(self.post("hub_members", headers={}).status_code, 401)
        self.assertEqual(self.post("hub_members", headers={**self.headers, "Origin": "http://external.example"}).status_code, 403)
        self.assertEqual(self.post("hub_members", headers={**self.headers, "X-Forwarded-For": "127.0.0.1"}).status_code, 403)
        self.assertEqual(self.post("hub_members", project=str(Path(self.project) / "other")).status_code, 409)
        self.assertEqual(self.post("全停止").status_code, 400)
        self.assertEqual(self.post("hub_members", {"ticket": self.turn["札"]}).status_code, 400)
        self.assertEqual(self.post("hub_request", {"text": 1}).status_code, 422)
