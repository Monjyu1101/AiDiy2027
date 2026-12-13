# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from aidiy_postgres_control import query


class PostgresCredentialsTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.path = Path(self.folder.name) / "AiDiy_key.json"
        self.enterContext(patch.object(query.PgQuery, "_KEY_FILE", self.path))
        self.system = {key: os.environ[key] for key in ("SYSTEMROOT", "WINDIR") if key in os.environ}
        self.fixture = {
            "AIDIY_PG_DSN": "host=untrusted password=env-fixture",
            "AIDIY_PG_PASSWORD": "env-fixture", "PGPASSWORD": "env-fixture",
            "PGSSLPASSWORD": "env-fixture",
            "PGPASSFILE": "env-file", "PGSSLCERT": "env-cert", "PGSSLKEY": "env-key",
        }
        self.enterContext(patch.object(os, "environ", self.fixture))
        self.connect = self.enterContext(patch.object(query.psycopg, "connect"))
        self.pg = query.PgQuery()

    def write_config(self, dsn):
        self.path.write_text(json.dumps({"postgres_dsn": dsn}), encoding="utf-8")

    def test_json_rotation_and_explicit_dsn_ignore_environment(self):
        for password in ("json-first", "json-rotated"):
            self.write_config(f"host=127.0.0.1 user=fixture dbname=fixture password={password}")
            self.pg._connect(None, True)
            self.assertEqual(self.connect.call_args.kwargs["password"], password)
            self.assertIn("default_transaction_read_only=on", self.connect.call_args.kwargs["options"])
        self.pg._connect("host=127.0.0.1 password=explicit-fixture", False)
        self.assertEqual(self.connect.call_args.kwargs["password"], "explicit-fixture")
        self.assertEqual(os.environ["PGPASSWORD"], "env-fixture")

    def test_missing_or_invalid_config_cannot_use_environment(self):
        for text in (None, "{}", "invalid", '{"postgres_dsn":"< placeholder >"}'):
            if text is not None:
                self.path.write_text(text, encoding="utf-8")
            with self.assertRaisesRegex(query.PgQueryError, "AiDiy_key.json"):
                self.pg._connect(None, True)
        self.connect.assert_not_called()

    def test_library_fallback_is_blocked_and_error_hides_credentials(self):
        self.write_config("host=127.0.0.1 user=fixture dbname=fixture options='-c application_name=test'")
        self.pg._connect(None, True)
        params = self.connect.call_args.kwargs
        for name in ("password", "sslpassword", "sslcert", "sslkey"):
            self.assertEqual(params[name], "")
        self.assertEqual(params["passfile"], os.devnull)
        # libpq は Python の os.environ の差し替えを参照しない。
        # 合成値を渡した子プロセスでのみネイティブの環境変数補完を確認する。
        native_params = {key: value for key, value in params.items() if key not in {"row_factory", "autocommit"}}
        probe = subprocess.run(
            [sys.executable, "-I", "-B", "-X", "utf8", str(Path(__file__).resolve()), "--libpq-probe"],
            cwd=self.folder.name, input=json.dumps(native_params).encode("utf-8"),
            env={**self.system, **{k: v for k, v in self.fixture.items() if k.startswith("PG")}},
            capture_output=True, timeout=20,
        )
        self.assertEqual(probe.returncode, 0, "分離した libpq 補完試験が失敗しました")
        self.connect.side_effect = RuntimeError("password=secret-fixture")
        with self.assertRaises(query.PgQueryError) as caught:
            self.pg._connect(None, True)
        self.assertNotIn("secret-fixture", str(caught.exception))
        self.assertTrue(caught.exception.__suppress_context__)

    def _check_native(self, native_params):
        # 自分が作成したループバックの待受に対して接続開始のみ。認証・SQL送信は行わない。
        self.assertEqual(os.environ.get("PGPASSWORD"), "env-fixture")
        self.assertEqual(native_params["host"], "127.0.0.1")
        self.assertNotIn("hostaddr", native_params)
        self.assertNotIn("service", native_params)
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            listener.listen()
            native_params["port"] = str(listener.getsockname()[1])
            conn = query.psycopg.pq.PGconn.connect_start(query.psycopg.conninfo.make_conninfo(**native_params).encode())
            try:
                self.assertNotEqual(conn.status, query.psycopg.pq.ConnStatus.BAD)
                actual = {item.keyword.decode(): item.val for item in conn.info}
                for name in ("password", "sslpassword", "sslcert", "sslkey"):
                    self.assertIn(actual[name], (None, b""))
                self.assertEqual(actual["passfile"], os.devnull.encode())
            finally:
                conn.finish()

    def test_ambient_service_configuration_is_rejected_before_connecting(self):
        self.write_config("host=127.0.0.1 user=fixture dbname=fixture password=json-fixture")
        for name in ("PGSERVICE", "PGSERVICEFILE"):
            with patch.object(os, "environ", {**self.fixture, name: "env-fixture"}):
                with self.assertRaisesRegex(query.PgQueryError, "PGSERVICE"):
                    self.pg._connect(None, True)
        self.connect.assert_not_called()


class StdioCredentialsTest(unittest.IsolatedAsyncioTestCase):
    async def test_bridge_never_injects_environment_authorization(self):
        from mcp_stdio import BackendMcpBridge
        bridge = BackendMcpBridge("http://127.0.0.1:8095/aidiy_dialy_control/sse", 5, 30)
        with patch.object(os, "environ", {"AIDIY_DIARY_AUTHORIZATION": "Bearer aaa.bbb.ccc"}):
            async with bridge._http_client() as client:
                self.assertNotIn("Authorization", client.headers)
            async with bridge._http_client(headers={"Authorization": "Bearer explicit.fixture.token"}) as client:
                self.assertEqual(client.headers["Authorization"], "Bearer explicit.fixture.token")


if __name__ == "__main__":
    if sys.argv[1:] == ["--libpq-probe"]:
        PostgresCredentialsTest()._check_native(json.load(sys.stdin))
    else:
        unittest.main()
