# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
from pathlib import Path
import os
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from sqlalchemy import inspect

import database
from database_paths import database_dir, database_path
from apps_crud.日誌DB import 日誌DB初期化


class DatabaseHomePathTest(unittest.TestCase):
    def test_first_use_creates_only_the_four_current_home_databases(self):
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory) / "project"
            home = Path(directory) / "home"
            old = project / "_data" / "AiDiy" / "core_v20261101.db"
            old.parent.mkdir(parents=True)
            old.write_bytes(b"keep")
            with patch.object(Path, "home", return_value=home):
                names = {"core": "core_v20261101.db", "apps": "apps_v20261212.db", "diary": "diary_v20261211.db",
                         "files": "files_v20261215.db"}
                paths = {kind: database_path(kind) for kind in names}
                self.assertEqual(paths, {kind: home / ".aidiy" / "datas" / name for kind, name in names.items()})
                self.assertFalse(database_dir().exists(), "パス取得だけでは保存先を作らない")
                old_apps = database_dir() / "apps_v20261207.db"
                old_apps.parent.mkdir(parents=True)
                old_apps.write_bytes(b"legacy apps")
                for kind in ("core", "apps"):
                    engine = database._engine(str(paths[kind]))
                    try:
                        self.assertFalse(paths[kind].exists())
                        self.assertEqual(inspect(engine).get_table_names(), [])
                    finally:
                        engine.dispose()
                diary = 日誌DB初期化()
                try:
                    self.assertEqual(set(inspect(diary).get_table_names()), {"T日誌作業", "T日誌明細"})
                finally:
                    diary.dispose()
                legacy_files = database_dir() / "files.db"
                legacy_files.write_bytes(b"legacy filing index")
                previous_files = database_dir() / "files_v20261214.db"
                previous_files.write_bytes(b"previous filing index")
                original = home / ".aidiy" / "files" / "領収書" / "original.pdf"
                original.parent.mkdir(parents=True)
                original.write_bytes(b"fixture original")
                # 本番のデフォルト接続先を、ホストHOMEから分離した別プロセスで確認。
                env = {**os.environ, "HOME": str(home), "USERPROFILE": str(home)}
                subprocess.run([sys.executable, "-c",
                    "from core_models.F文書内容 import initialize_filing; initialize_filing(); initialize_filing()"],
                    cwd=Path(__file__).resolve().parents[1], env=env, check=True, capture_output=True)
                filing = database._engine(str(paths["files"]))
                try:
                    self.assertEqual(set(inspect(filing).get_table_names()),
                                     {"F文書内容", "F文書分類", "F文書分類入力条件", "F文書印刷確認",
                                      "F文書発行", "F文書印刷", "F文書再印刷"})
                    self.assertIn("プリンター", {col["name"] for col in inspect(filing).get_columns("F文書分類")})
                finally:
                    filing.dispose()
                self.assertEqual(legacy_files.read_bytes(), b"legacy filing index")
                self.assertEqual(original.read_bytes(), b"fixture original")
                self.assertEqual({path.name for path in database_dir().glob("*.db")}, {*names.values(), old_apps.name, legacy_files.name, previous_files.name})
                self.assertEqual(previous_files.read_bytes(), b"previous filing index")
                self.assertEqual(old_apps.read_bytes(), b"legacy apps")
            self.assertEqual(old.read_bytes(), b"keep")
