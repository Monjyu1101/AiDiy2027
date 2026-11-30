"""補完先を含む Task/Team の保護拒否。DB・プロセス・AI 呼び出しは使わない。"""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "backend_taskteam"), str(ROOT / "backend_server")]
from task_proc import tasks_api
from team_proc import team_api
import aidiy_security

SECRET = "fixture-prod-only"


class TaskTeamProtectionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        home = TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.home = Path(home.name)
        self.project = self.home / "project"
        self.project.mkdir()
        self.enterContext(patch.object(Path, "home", return_value=self.home))
        _, path = aidiy_security.プロジェクト識別(self.project)
        aidiy_security.保存(path, [{"id": "1", "ラベル": "試験ルール", "値": SECRET}])

    async def test_task_default_project_refuses_before_id_and_schedule(self):
        with patch.object(tasks_api.tasks_db, "タスク要求新規既定値", return_value={"プロジェクト": str(self.project)}), patch.object(
                tasks_api.tasks_db, "新規タスクID") as allocate, patch.object(tasks_api.tasks_db, "仮タスク登録") as register:
            response = await tasks_api.タスク要求AI登録(tasks_api.タスク要求AI登録リクエスト(利用者ID="fixture", 要求内容=SECRET))
        self.assertEqual(response["code"], "PROTECTED_INPUT")
        self.assertEqual(response["message"], "試験ルールの保護文字列が含まれています。AIへの送信は出来ません。")
        self.assertNotIn(SECRET, str(response))
        allocate.assert_not_called()
        register.assert_not_called()

    async def test_task_update_does_not_stop_running_work_on_refusal(self):
        request = tasks_api.タスク要求更新登録リクエスト(タスクID="fixture", プロジェクト=str(self.project), 要求内容=SECRET)
        with patch.object(tasks_api.tasks_db, "タスク要求取得", return_value={"状態": "作業中"}), patch.object(
                tasks_api.tasks_db, "タスクPID一覧") as pids:
            response = await tasks_api.タスク要求更新登録(request)
        self.assertEqual(response["code"], "PROTECTED_INPUT")
        self.assertEqual(response["message"], "試験ルールの保護文字列が含まれています。AIへの送信は出来ません。")
        pids.assert_not_called()

    async def test_team_default_project_refuses_before_registration(self):
        with patch.object(team_api.team_work_db, "依頼新規既定値", return_value={"プロジェクト":str(self.project)}), patch.object(
                team_api.team_work_db, "依頼登録") as register:
            response = await team_api.チーム依頼登録(team_api.チーム依頼保存要求(要員ID="fixture", 要求内容=SECRET))
        self.assertEqual(response["code"], "PROTECTED_INPUT")
        self.assertEqual(response["message"], "試験ルールの保護文字列が含まれています。AIへの送信は出来ません。")
        self.assertNotIn(SECRET, str(response))
        register.assert_not_called()
