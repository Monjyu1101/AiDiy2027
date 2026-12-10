# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
from contextlib import closing
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from aidiy_sqlite_control import query as sqlite_query, routes as sqlite_routes


class SqliteDatabaseSelectionTests(unittest.TestCase):
    def test_connections_close_after_success_write_and_error(self):
        with tempfile.TemporaryDirectory(prefix="aidiy-sqlite-close-") as directory:
            file = Path(directory) / 'fixture.db'
            with closing(sqlite3.connect(file)) as conn:
                conn.execute('CREATE TABLE T試験 (id INTEGER PRIMARY KEY, 更新日時 TEXT, 更新利用者名 TEXT)')
            query = sqlite_query.SqliteQuery(str(file))
            original = query._connect
            connections = []

            def connect(*args, **kwargs):
                conn = original(*args, **kwargs)
                connections.append(conn)
                return conn

            with patch.object(query, '_connect', side_effect=connect):
                query.list_tables()
                query.describe_table('T試験')
                query.count('T試験')
                query.audit_summary('T試験')
                query.query('INSERT INTO T試験 VALUES (?, ?, ?)', [1, '2026-12-05', 'fixture'], allow_write=True)
                self.assertEqual(query.query('SELECT id FROM T試験')['rows'], [{'id': 1}])
                with self.assertRaises(sqlite_query.SqliteQueryError):
                    query.query('SELECT missing FROM T試験')
                with self.assertRaises(sqlite_query.SqliteQueryError):
                    query.describe_table('不存在')
                for conn in connections:
                    with self.assertRaises(sqlite3.ProgrammingError):
                        conn.execute('SELECT 1')
            self.assertEqual(len(connections), 8)

    def test_http_selects_only_current_apps_or_core(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy 日本語 ") as directory:
            root = Path(directory)
            db_dir = root / ".aidiy" / "datas"
            db_dir.mkdir(parents=True)
            old = root / "_data" / "AiDiy" / "core_v20261101.db"
            old.parent.mkdir(parents=True)
            old.write_bytes(b"do not use")
            with patch.object(Path, "home", return_value=root):
                apps = sqlite_query.SqliteQuery()
                core = apps.for_database("core")
                self.assertEqual(Path(apps.db_path), db_dir / "apps_v20261206.db")
                self.assertEqual(Path(core.db_path), db_dir / "core_v20261101.db")
                with self.assertRaisesRegex(sqlite_query.SqliteQueryError, "core_v20261101"):
                    core.list_tables()
                for query, table in ((apps, "T配車"), (core, "C採番")):
                    with closing(sqlite3.connect(query.db_path)) as conn:
                        conn.execute(f"CREATE TABLE {table} (id INTEGER PRIMARY KEY)")
                app = FastAPI()
                app.include_router(sqlite_routes.create_sqlite_router(apps))
                with TestClient(app) as client:
                    url = "/aidiy_sqlite_control/list_tables"
                    self.assertEqual(client.post(url, json={}).json()["tables"], [{"name": "T配車", "type": "table"}])
                    self.assertEqual(client.post(url, json={"database": "core"}).json()["tables"], [{"name": "C採番", "type": "table"}])
                    self.assertEqual(client.post(url, json={"database": "database.db"}).status_code, 422)
            self.assertEqual(old.read_bytes(), b"do not use")
