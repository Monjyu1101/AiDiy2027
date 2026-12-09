# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text
from sqlalchemy.orm import sessionmaker

import database
import deps
from apps_router import M税率


class TaxRateMastersTest(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(TemporaryDirectory())
        self.engine = database._engine(str(Path(temp) / "test_apps.db"))
        self.addCleanup(self.engine.dispose)
        self.enterContext(patch.object(database, "apps_engine", self.engine))
        with self.engine.begin() as conn:
            conn.exec_driver_sql("CREATE TABLE existing_fixture (value TEXT)")
            conn.exec_driver_sql("INSERT INTO existing_fixture VALUES ('unchanged')")
        database.initialize_apps_tables()
        factory = sessionmaker(bind=self.engine, autoflush=False)
        app = FastAPI()
        app.include_router(M税率.区分ルーター)
        app.include_router(M税率.設定ルーター)

        def db():
            with factory() as session:
                yield session

        self.user = SimpleNamespace(利用者ID="test", 利用者名="検証", 権限ID="1")
        app.dependency_overrides[deps.get_apps_db] = db
        self.app = app
        self.client = self.enterContext(TestClient(app))
        self.assertEqual(self.client.post("/apps/M税率設定/一覧").status_code, 401)
        app.dependency_overrides[deps.get_現在利用者] = lambda: self.user

    def post(self, path, data=None, http=200, error=None):
        resp = self.client.post(f"/apps/{path}", json=data or {})
        self.assertEqual(resp.status_code, http, resp.text)
        body = resp.json()
        if http == 200:
            if error:
                self.assertEqual(body["error"]["code"], error, body)
            else:
                self.assertEqual(body["status"], "OK", body)
        return body

    def test_initial_rates_and_existing_table(self):
        items = self.post("M税率区分/一覧")["data"]["items"]
        self.assertEqual([(r["税率区分ID"], r["税率区分名"]) for r in items],
                         [(1, "標準(一般)"), (2, "軽減(食品等)"), (9, "非課税(国外取引等)")])
        items = self.post("M税率設定/一覧")["data"]["items"]
        self.assertEqual({r["税率適用日付"]: [x["税率"] for x in r["明細"]] for r in items}, {
            "1989-04-01": ["0.03", "0.03", "0"],
            "1997-04-01": ["0.05", "0.05", "0"],
            "2014-04-01": ["0.08", "0.08", "0"],
            "2019-10-01": ["0.10", "0.08", "0"],
        })
        self.assertEqual(inspect(self.engine).get_pk_constraint("M税率設定")["constrained_columns"],
                         ["税率適用日付", "税率区分ID"])
        with self.engine.connect() as conn:
            self.assertEqual(conn.scalar(text("SELECT value FROM existing_fixture")), "unchanged")

    def test_write_validation_and_reinitialization(self):
        body = {"税率適用日付": "2026-12-09", "明細": [
            {"税率区分ID": i, "税率": fraction} for i, fraction in ((1, "0.12"), (2, "0.0624"), (9, "0"))
        ]}
        self.user.権限ID = "2"
        self.post("M税率設定/一覧")
        self.post("M税率設定/登録", body, http=403)
        self.user.権限ID = "1"
        self.post("M税率設定/登録", {**body, "税率適用日付": "2026-02-30"}, http=422)
        self.post("M税率設定/登録", {**body, "明細": body["明細"][:1]}, error="REQUIRED_CATEGORY")
        self.post("M税率設定/登録", {**body, "明細": body["明細"] * 2}, http=422)
        self.post("M税率設定/登録", {**body, "明細": body["明細"][:2] + [{"税率区分ID": 9, "税率": "0.01"}]}, http=422)
        self.post("M税率設定/登録", {**body, "明細": body["明細"][:2] + [{"税率区分ID": 9, "税率": "0.00001"}]}, http=422)
        self.post("M税率設定/登録", body)
        self.post("M税率設定/登録", body, error="ALREADY_EXISTS")
        body["明細"][0]["税率"] = "0.11"
        self.post("M税率設定/変更", body)
        self.post("M税率設定/削除", {"税率適用日付": "1989-04-01"})
        database.initialize_apps_tables()
        current = self.post("M税率設定/取得", {"税率適用日付": body["税率適用日付"]})["data"]
        self.assertEqual(current["明細"], body["明細"])
        self.post("M税率設定/取得", {"税率適用日付": "1989-04-01"}, error="NOT_FOUND")

    def test_category_lifecycle_and_reference_integrity(self):
        self.post("M税率区分/削除", {"税率区分ID": 1}, error="BUILTIN_CATEGORY")
        self.post("M税率区分/登録", {"税率区分ID": 3, "税率区分名": "追加区分"})
        self.post("M税率区分/変更", {"税率区分ID": 3, "税率区分名": "変更後"})
        self.assertEqual(self.post("M税率区分/取得", {"税率区分ID": 3})["data"]["税率区分名"], "変更後")
        day = {"税率適用日付": "2019-10-01"}
        rates = self.post("M税率設定/取得", day)["data"]["明細"]
        self.post("M税率設定/変更", {**day, "明細": rates + [{"税率区分ID": 4, "税率": "0.08"}]}, error="INVALID_CATEGORY")
        self.post("M税率設定/変更", {**day, "明細": rates + [{"税率区分ID": 3, "税率": "0.08"}]})
        self.post("M税率区分/削除", {"税率区分ID": 3}, error="IN_USE")
        self.post("M税率設定/変更", {**day, "明細": rates})
        self.post("M税率区分/削除", {"税率区分ID": 3})
        self.post("M税率区分/取得", {"税率区分ID": 3}, error="NOT_FOUND")


if __name__ == "__main__":
    unittest.main()
