"""DB MCP 改名時に旧設定・ルートを残さない。"""

import importlib.util
import json
from pathlib import Path
import tempfile
import tomllib
import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from aidiy_postgres_control.routes import create_postgres_router
from aidiy_sqlite_control.routes import create_sqlite_router
from db_mcp_names import DB_MCP_RENAMES, migrate_enabled

spec = importlib.util.spec_from_file_location(
    "db_mcp_setup", Path(__file__).resolve().parents[1] / "_setup.py"
)
setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup)


class DbMcpControlNamesTests(unittest.TestCase):
    def test_routes_use_only_new_names(self):
        app = FastAPI()
        app.include_router(create_sqlite_router(None))
        app.include_router(create_postgres_router(None))
        with TestClient(app) as client:
            for old, new in DB_MCP_RENAMES.items():
                self.assertEqual(client.get(f"/{old}/docs").status_code, 404)
                self.assertEqual(client.post(f"/{old}/query", json={}).status_code, 404)
                self.assertEqual(client.get(f"/{new}/docs").json()["service"], new)

    def test_disabled_and_conflicting_selection(self):
        self.assertEqual(
            migrate_enabled({"aidiy_sqlite": False, "aidiy_postgres": False,
                             "aidiy_postgres_control": True}),
            {"aidiy_sqlite_control": False, "aidiy_postgres_control": True},
        )

    def test_json_registration_moves_options_without_overwriting_new(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "mcp.json"
            for key in ("mcpServers", "servers", "mcp"):
                path.write_text(json.dumps({key: {
                    "aidiy_sqlite": {"url": "http://localhost:8095/aidiy_sqlite/sse", "enabled": False,
                                     "tools": ["sqlite_query"]},
                    "aidiy_postgres": {"url": "http://127.0.0.1:8095/aidiy_postgres/sse", "tools": ["old"]},
                    "aidiy_postgres_control": {"tools": ["new"]},
                    "unrelated": {"command": "dummy"},
                }}))
                entries = [(new, {"url": f"http://127.0.0.1:8095/{new}/sse", "enabled": True})
                           for new in DB_MCP_RENAMES.values()]
                self.assertTrue(setup.upsert_json_mcp_servers(path, entries, top_key=key))
                servers = json.loads(path.read_text())[key]
                self.assertFalse(set(DB_MCP_RENAMES) & servers.keys())
                self.assertFalse(servers["aidiy_sqlite_control"]["enabled"])
                self.assertEqual(servers["aidiy_sqlite_control"]["tools"], ["sqlite_query"])
                self.assertEqual(servers["aidiy_postgres_control"]["tools"], ["new"])
                self.assertEqual(servers["unrelated"]["command"], "dummy")

    def test_toml_renames_preserve_local_settings(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "config.toml"
            path.write_text(
                "[mcp_servers.aidiy_sqlite]\nurl = 'http://localhost:8095/aidiy_sqlite/mcp'\nenabled=false\n"
                "[mcp_servers.aidiy_postgres]\nurl = 'http://127.0.0.1:8095/aidiy_postgres/mcp'\n"
                "[mcp_servers.aidiy_postgres_control]\nurl = 'http://127.0.0.1:8095/aidiy_postgres_control/mcp'\n"
                "[mcp_servers.unrelated]\ncommand = 'dummy'\n"
            )
            self.assertTrue(setup.migrate_toml_db_mcp_names(path, set(DB_MCP_RENAMES.values())))
            servers = tomllib.loads(path.read_text())["mcp_servers"]
            self.assertFalse(set(DB_MCP_RENAMES) & servers.keys())
            self.assertFalse(servers["aidiy_sqlite_control"]["enabled"])
            self.assertEqual(servers["aidiy_sqlite_control"]["url"],
                             "http://127.0.0.1:8095/aidiy_sqlite_control/mcp")
            self.assertEqual(servers["unrelated"]["command"], "dummy")
