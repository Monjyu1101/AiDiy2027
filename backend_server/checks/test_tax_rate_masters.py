# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date, timedelta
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
from apps_router import M商品, M取引先, M税率, V商品, V取引先
from apps_crud.M税率 import 監査値
from apps_models import M税率設定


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
        for module in (M商品, M取引先, V商品, V取引先):
            app.include_router(module.router)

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

    def test_tax_detail_audit_keeps_first_writer_for_both_slips(self):
        from apps_crud.伝票税額 import 税額明細を保存
        from apps_models import T商品売上_税額, T商品仕入_税額
        from sqlalchemy.orm import Session

        first = {"利用者ID": "first", "利用者名": "登録者", "端末ID": "a"}
        second = {"利用者ID": "second", "利用者名": "更新者", "端末ID": "b"}
        from apps_crud.utils import create_audit_fields
        values = lambda *keys: {"明細": [
            dict(税率区分ID=k, 税率=0, 税抜金額=100, 税額=0) for k in keys
        ]}
        for model, key in ((T商品売上_税額, "売上伝票ID"), (T商品仕入_税額, "仕入伝票ID")):
            with self.subTest(table=model.__tablename__), Session(self.engine) as db:
                税額明細を保存(db, model, key, "test", values(1, 2), create_audit_fields(first))
                db.commit()
                税額明細を保存(db, model, key, "test", values(1, 9), create_audit_fields(second), 更新=True)
                db.commit()
                rows = {r.税率区分ID: r for r in db.query(model).all()}
                self.assertEqual(set(rows), {1, 9})
                self.assertEqual((rows[1].登録利用者ID, rows[1].登録端末ID), ("first", "a"))
                self.assertEqual((rows[1].更新利用者ID, rows[1].更新端末ID), ("second", "b"))
                self.assertEqual(rows[9].登録利用者ID, "second")

    def test_product_tax_category_roundtrip(self):
        item = {"商品ID": "TEST", "商品名": "試験品", "単位": "個", "商品分類ID": "TEST"}
        for value in (None, "2", 0):
            self.post("M商品/登録", {**item, "税率区分ID": value}, http=422)
        self.post("M商品/登録", {**item, "税率区分ID": 999}, error="INVALID_CATEGORY")
        self.assertEqual(self.post("M商品/登録", item)["data"]["税率区分ID"], 1)
        key = {"商品ID": "TEST"}
        self.post("M商品/変更", {**key, "税率区分ID": 2})
        self.post("M商品/変更", {**key, "商品備考": "部分更新"})
        self.assertEqual(self.post("M商品/取得", key)["data"]["税率区分ID"], 2)
        row = self.post("V商品/一覧")["data"]["items"][0]
        self.assertEqual((row["税率区分ID"], row["税率区分名"]), (2, "軽減(食品等)"))

        cat = {"税率区分ID": 12, "税率区分名": "試験税率区分"}
        self.post("M税率区分/登録", cat)
        self.post("M商品/変更", {**key, "税率区分ID": 12})
        self.post("M税率区分/削除", {"税率区分ID": 12})
        self.post("M商品/変更", {**key, "税率区分ID": 12, "商品備考": "既存割当を維持"})
        self.post("M商品/登録", {**item, "商品ID": "TEST2", "税率区分ID": 12}, error="INACTIVE_CATEGORY")
        self.post("M商品/変更", {**key, "税率区分ID": 1})
        self.post("M商品/変更", {**key, "税率区分ID": 12}, error="INACTIVE_CATEGORY")
        self.assertEqual(self.post("M商品/取得", key)["data"]["税率区分ID"], 1)

    def test_partner_tax_exempt_roundtrip(self):
        item = {"取引先ID": "TEST", "取引先名": "試験取引先", "取引先分類ID": "1"}
        売上 = "非課税取引先チェック_売上時"
        仕入 = "非課税取引先チェック_仕入時"
        for field in (売上, 仕入):
            self.post("M取引先/登録", {**item, field: "true"}, http=422)
        created = self.post("M取引先/登録", item)["data"]
        self.assertEqual((created[売上], created[仕入]), (False, False))
        self.assertNotIn("非課税取引先", created)
        key = {"取引先ID": "TEST"}
        self.post("M取引先/変更", {**key, 売上: True})
        self.post("M取引先/変更", {**key, "取引先備考": "部分更新"})
        read = self.post("M取引先/取得", key)["data"]
        self.assertEqual((read[売上], read[仕入]), (True, False))
        listed = self.post("V取引先/一覧")["data"]["items"][0]
        self.assertEqual((listed[売上], listed[仕入]), (True, False))
        switched = self.post("M取引先/変更", {**key, 売上: False, 仕入: True})["data"]
        self.assertEqual((switched[売上], switched[仕入]), (False, True))

    def test_partner_optional_invoice_number_is_nullable(self):
        item = {"取引先ID": "INV1", "取引先名": "旧版の取引先", "取引先分類ID": "1"}
        field = "インボイス登録番号"
        self.assertIsNone(self.post("M取引先/登録", item)["data"][field])
        with self.engine.begin() as conn:
            columns = {row[1]: row for row in conn.exec_driver_sql('PRAGMA table_info("M取引先")')}
            self.assertEqual(columns[field][3], 0)
        key = {"取引先ID": "INV1"}
        self.assertIsNone(self.post("M取引先/取得", key)["data"][field])
        for invalid in ("1234567890123", "T12345", "T１２３４５６７８９０１２３", 1234567890123):
            self.post("M取引先/変更", {**key, field: invalid}, http=422)
        number = "T1234567890123"
        updated = self.post("M取引先/変更", {**key, field: number})["data"]
        self.assertEqual(updated[field], number)
        self.assertFalse(updated["非課税取引先チェック_売上時"])
        self.assertFalse(updated["非課税取引先チェック_仕入時"])
        self.post("M取引先/変更", {**key, "取引先備考": "部分更新"})
        self.assertEqual(self.post("M取引先/一覧")["data"]["items"][0][field], number)
        self.post("M取引先/変更", {**key, field: None})
        self.assertIsNone(self.post("M取引先/取得", key)["data"][field])
        item["取引先ID"] = "INV2"
        self.assertEqual(self.post("M取引先/登録", {**item, field: number})["data"][field], number)

    def test_partner_fax_preserved_when_omitted_and_cleared_explicitly(self):
        key = {"取引先ID": "FAX-TEST"}
        item = {**key, "取引先名": "試験取引先", "取引先分類ID": "1"}
        fax = "取引先FAX番号"
        self.assertIsNone(self.post("M取引先/登録", item)["data"][fax])
        value = "000-0000-0101"
        self.post("M取引先/変更", {**key, fax: value})
        self.post("M取引先/変更", {**key, "取引先備考": "部分更新"})
        self.assertEqual(self.post("V取引先/一覧")["data"]["items"][0][fax], value)
        self.post("M取引先/変更", {**key, fax: " "})
        self.assertIsNone(self.post("M取引先/取得", key)["data"][fax])

    def test_seed_data_uses_master_defaults(self):
        from sqlalchemy.orm import Session
        from apps_crud.M商品 import init_M商品_data
        from apps_crud.M取引先 import init_M取引先_data
        from apps_models import M商品 as 商品行, M取引先 as 取引先行

        with Session(self.engine) as db:
            init_M商品_data(db)
            init_M取引先_data(db)
            company = db.get(取引先行, "T001")
            self.assertEqual(company.取引先分類ID, "0")
            self.assertEqual(company.取引先FAX番号, "000-0000-0002")
            self.assertIn("要設定", company.取引先名)
            self.assertEqual({row.税率区分ID for row in db.query(商品行)}, {1})
            self.assertEqual({(row.非課税取引先チェック_売上時, row.非課税取引先チェック_仕入時) for row in db.query(取引先行)}, {(False, False)})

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
        deleted_day = {"税率適用日付": "1989-04-01"}
        inactive = self.post("M税率設定/取得", deleted_day)["data"]
        self.assertFalse(inactive["有効"])
        self.assertEqual(inactive["更新利用者名"], "検証")
        self.assertEqual(len(inactive["明細"]), 3)
        default = self.post("M税率設定/一覧")["data"]
        self.assertNotIn("1989-04-01", [item["税率適用日付"] for item in default["items"]])
        self.assertEqual(default["limit"], 1000)
        all_rows = self.post("M税率設定/一覧", {"無効も表示": True, "件数制限": False})["data"]
        self.assertEqual(all_rows["total"], default["total"] + 1)
        self.assertIsNone(all_rows["limit"])
        self.post("M税率設定/変更", {**deleted_day, "明細": inactive["明細"], "有効": True})
        self.assertTrue(self.post("M税率設定/取得", deleted_day)["data"]["有効"])

    def test_category_lifecycle_and_reference_integrity(self):
        self.post("M税率区分/削除", {"税率区分ID": 1}, error="BUILTIN_CATEGORY")
        self.post("M税率区分/登録", {"税率区分ID": 3, "税率区分名": "追加区分", "税率区分備考": "追加メモ"})
        self.post("M税率区分/変更", {"税率区分ID": 3, "税率区分名": "変更後", "税率区分備考": "変更メモ"})
        detail = self.post("M税率区分/取得", {"税率区分ID": 3})["data"]
        self.assertEqual(detail["税率区分名"], "変更後")
        self.assertEqual(detail["税率区分備考"], "変更メモ")
        self.assertEqual(detail["登録利用者名"], "検証")
        day = {"税率適用日付": "2019-10-01"}
        rates = self.post("M税率設定/取得", day)["data"]["明細"]
        self.post("M税率設定/変更", {**day, "明細": rates + [{"税率区分ID": 4, "税率": "0.08"}]}, error="INVALID_CATEGORY")
        self.post("M税率設定/変更", {**day, "明細": rates + [{"税率区分ID": 3, "税率": "0.08"}]})
        self.post("M税率区分/削除", {"税率区分ID": 3})
        default = self.post("M税率区分/一覧")["data"]
        self.assertEqual(default["total"], 3)
        self.assertEqual(default["limit"], 1000)
        all_rows = self.post("M税率区分/一覧", {"件数制限": False, "無効も表示": True})["data"]
        self.assertIsNone(all_rows["limit"])
        disabled = next(item for item in all_rows["items"] if item["税率区分ID"] == 3)
        self.assertFalse(disabled["有効"])
        self.assertEqual(disabled["税率区分備考"], "変更メモ")
        historical = self.post("M税率設定/取得", day)["data"]["明細"]
        self.assertEqual(len(historical), 4)
        self.post("M税率設定/変更", {**day, "明細": historical})
        self.post("M税率設定/登録", {"税率適用日付": "2025-01-01", "明細": historical}, error="INACTIVE_CATEGORY")
        self.post("M税率区分/変更", {
            "税率区分ID": 3, "税率区分名": "変更後", "税率区分備考": "", "有効": True
        })
        reactivated = self.post("M税率区分/取得", {"税率区分ID": 3})["data"]
        self.assertTrue(reactivated["有効"])
        self.assertEqual(reactivated["税率区分備考"], "")

    def test_limit_counts_complete_dates_not_rate_lines(self):
        with self.engine.begin() as conn:
            conn.execute(M税率設定.__table__.insert(), [
                dict(税率適用日付=date(2020, 1, 1) + timedelta(days=offset), 税率区分ID=key, 税率=rate,
                     **監査値("system", "system", 新規=True))
                for offset in range(1001)
                for key, rate in ((1, 0.1), (2, 0.08), (9, 0))
            ])
        limited = self.post("M税率設定/一覧")["data"]
        self.assertEqual(limited["total"], 1005)
        self.assertEqual(len(limited["items"]), 1000)
        self.assertTrue(all(len(item["明細"]) == 3 for item in limited["items"]))
        unlimited = self.post("M税率設定/一覧", {"件数制限": False})["data"]
        self.assertEqual(len(unlimited["items"]), 1005)


if __name__ == "__main__":
    unittest.main()
