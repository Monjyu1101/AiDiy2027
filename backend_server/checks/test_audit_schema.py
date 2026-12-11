# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest


class AuditSchemaTest(unittest.TestCase):
    def test_all_first_party_tables_are_classified(self):
        root = Path(__file__).resolve().parents[2]
        script = """
import sqlite3
import apps_models
import database
from audit_columns import 保守列
from database_paths import database_path
from apps_crud.日誌DB import 日誌DB初期化
from core_models.F文書内容 import initialize_filing
from task_proc import tasks_db
from team_proc import team_db, team_exp_db, team_goal_db, team_pdca_db, team_work_db, team_talk_db, team_status_db

database.initialize_core_tables()
database.AppsBase.metadata.create_all(database.apps_engine)
日誌DB初期化().dispose()
initialize_filing()
for module in (tasks_db, team_db, team_exp_db, team_goal_db, team_pdca_db, team_work_db, team_talk_db):
    module.初期化()
with team_status_db.接続取得() as conn:
    team_status_db._テーブル確保(conn)

内部管理 = {"Aチーム状況", "Aハブ_管理", "Aハブ_窓", "Aハブ_依頼", "Aハブ_確保", "Aハブ_掲示"}
例外 = set()
for kind in ("core", "apps", "diary", "files"):
    with sqlite3.connect(database_path(kind)) as db:
        for (name,) in db.execute("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'"):
            cols = {r[1] for r in db.execute("PRAGMA table_info(" + chr(34) + name.replace(chr(34), chr(34)*2) + chr(34) + ")")}
            missing = set(保守列) - cols
            if missing:
                assert kind == "core" and name in 内部管理, (kind, name, missing)
                例外.add(name)
assert 例外 == 内部管理, 例外
"""
        with TemporaryDirectory() as home:
            env = {**os.environ, "HOME": home, "USERPROFILE": home,
                   "PYTHONPATH": os.pathsep.join(str(root / p) for p in ("backend_server", "backend_taskteam", "backend_tools"))}
            result = subprocess.run([sys.executable, "-c", script], cwd=root, env=env,
                                    capture_output=True, text=True, encoding="utf-8", timeout=45)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
