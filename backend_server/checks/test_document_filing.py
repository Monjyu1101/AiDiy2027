# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import base64
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

import database
import deps
import core_filing.jobs  # F印刷テーブルの定義をテストDBにも登録
from core_models.F文書 import F文書, initialize_filing
from core_router import F文書 as filing


class FilingTests(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(TemporaryDirectory())
        self.root = Path(temp) / "files"
        self.enterContext(patch.object(filing, "原本ルート", return_value=self.root))
        self.engine = database._engine(str(Path(temp) / "datas" / "files.db"))
        self.addCleanup(self.engine.dispose)
        # 専用DBを初期化しても既存の表は上書きしない。
        with self.engine.begin() as db:
            db.exec_driver_sql("CREATE TABLE existing_fixture (memo TEXT)")
            db.exec_driver_sql("INSERT INTO existing_fixture VALUES ('keep')")
        initialize_filing(self.engine)
        app = FastAPI()
        app.include_router(filing.router)

        def actor(authorization: str | None = Header(default=None)):
            if authorization not in {"Bearer owner", "Bearer other", "Bearer internal", "Bearer inactive"}:
                raise HTTPException(401)
            user = authorization.split()[-1]
            return SimpleNamespace(利用者ID=user, 有効=user != "inactive",
                                   認証種別="internal" if user == "internal" else "normal")

        def db():
            with Session(self.engine) as session:
                yield session

        app.dependency_overrides[deps.get_現在利用者] = actor
        app.dependency_overrides[filing.get_filing_db] = db
        self.client = self.enterContext(TestClient(app))
        self.meta = dict(分類="領収書", 文書日付="2026-12-10", タイトル="開発費 100%", 取引先="サンプル",
                         金額=0, 備考="見本の文書")
        self.content = b"%PDF-1.7\nfixture\0"
        self.body = {**self.meta, "ファイル名": "領収書.pdf",
                     "ファイル内容": base64.b64encode(self.content).decode("ascii")}

    def post(self, name, body, who="owner"):
        headers = {"Authorization": f"Bearer {who}"} if who else {}
        return self.client.post("/core/F文書/" + name, json=body, headers=headers)

    def register(self, **kwargs):
        response = self.post("登録", {**self.body, **kwargs})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]

    def test_roundtrip_and_existing_tables(self):
        row = self.register()
        self.assertEqual((row["金額"], row["バイト数"]), (0, len(self.content)))
        self.assertNotIn("内容", row)
        response = self.post("ファイル", {"文書ID": row["文書ID"]})
        self.assertEqual(response.content, self.content)
        self.assertIn("attachment;", response.headers["content-disposition"])
        self.assertIn("%E9%A0%98", response.headers["content-disposition"])
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")
        with Session(self.engine) as db:
            record = db.get(F文書, row["文書ID"])
            self.assertEqual(record.SHA256, hashlib.sha256(self.content).hexdigest())
            self.assertEqual(record.相対パス, f"領収書/{row['文書ID']}.pdf")
            self.assertEqual((self.root / record.相対パス).read_bytes(), self.content)
            self.assertNotIn("内容", F文書.__table__.columns)
            self.assertNotIn("相対パス", row)
            self.assertEqual(db.connection().exec_driver_sql("SELECT memo FROM existing_fixture").scalar(), "keep")

    def test_auth_and_no_cross_owner_read_or_change(self):
        key = {"文書ID": self.register()["文書ID"]}
        for who, expected in ((None, 401), ("internal", 403), ("inactive", 403)):
            self.assertEqual(self.post("一覧", {}, who).status_code, expected)
            self.assertEqual(self.post("登録", self.body, who).status_code, expected)
        for route, body in (("取得", key), ("ファイル", key), ("変更", {**key, **self.meta, "有効": False})):
            self.assertEqual(self.post(route, body, "other").status_code, 404)
        self.assertEqual(self.post("一覧", {"無効も表示": True}, "other").json()["data"]["total"], 0)
        self.assertEqual(self.post("登録", {**self.body, "利用者ID": "other"}).status_code, 422)

    def test_filters_and_literal_search(self):
        key = self.register()["文書ID"]
        self.register(分類="開発資料", タイトル="仕様書", ファイル名="仕様.txt", 金額=None, 文書日付="2026-11-01")
        for body in ({"キーワード": "%"}, {"キーワード": "領収書"},
                     {"分類": "領収書"}, {"開始日付": "2026-12-01", "終了日付": "2026-12-31"}):
            result = self.post("一覧", body).json()["data"]
            self.assertEqual([r["文書ID"] for r in result["items"]], [key])
        self.assertEqual(self.post("一覧", {"開始日付": "2026-12-15", "終了日付": "2026-12-01"}).status_code, 422)

    def test_edit_archive_restore_without_replacing_document(self):
        key = {"文書ID": self.register()["文書ID"]}
        edit = {**self.meta, **key, "タイトル": "更新後", "有効": False}
        self.assertEqual(self.post("変更", edit).json()["data"]["タイトル"], "更新後")
        self.assertEqual(self.post("一覧", {}).json()["data"]["total"], 0)
        self.assertEqual(self.post("一覧", {"無効も表示": True}).json()["data"]["total"], 1)
        self.assertEqual(self.post("変更", {**edit, "ファイル内容": "YWJj"}).status_code, 422)
        self.assertEqual(self.post("変更", {**edit, "有効": True}).status_code, 200)
        self.assertEqual(self.post("ファイル", key).content, self.content)

    def test_distinct_originals_and_download_integrity(self):
        rows = [self.register(), self.register()]
        paths = [self.root / "領収書" / f"{row['文書ID']}.pdf" for row in rows]
        self.assertNotEqual(*paths)
        self.assertEqual([p.read_bytes() for p in paths], [self.content, self.content])
        paths[0].write_bytes(b"malformed")
        self.assertEqual(self.post("ファイル", {"文書ID": rows[0]["文書ID"]}).status_code, 503)
        paths[1].unlink()
        self.assertEqual(self.post("ファイル", {"文書ID": rows[1]["文書ID"]}).status_code, 503)

    def test_file_write_failure_does_not_publish_row(self):
        with patch.object(filing, "原本を保存", side_effect=PermissionError):
            self.assertEqual(self.post("登録", self.body).status_code, 503)
        self.assertEqual(self.post("一覧", {}).json()["data"]["total"], 0)

    def test_print_confirmation_is_shared_and_idempotent(self):
        key = {"文書ID": self.register()["文書ID"]}
        self.assertIsNone(self.post("取得", key).json()["data"]["印刷確認日時"])
        before = self.post("更新確認", {}).json()["data"]["最終更新日時"]
        self.assertEqual(self.post("ファイル", key).content, self.content)
        self.assertIsNone(self.post("取得", key).json()["data"]["印刷確認日時"])
        self.assertEqual(self.post("印刷確認", key, "other").status_code, 404)
        stamp = self.post("印刷確認", key).json()["data"]["印刷確認日時"]
        self.assertTrue(stamp)
        self.assertGreater(stamp, before)
        self.assertEqual(self.post("一覧", {}).json()["data"]["items"][0]["印刷確認日時"], stamp)
        self.assertEqual(self.post("印刷確認", key).json()["data"]["印刷確認日時"], stamp)
        self.assertEqual(self.post("ファイル", key).content, self.content)

    def test_rejects_bad_data_without_rows(self):
        for override in ({"ファイル名": "../秘密.pdf"}, {"ファイル名": "..\\秘密.pdf"},
                         {"ファイル名": "x\ry.pdf"}, {"ファイル内容": "!!!!"},
                         {"文書日付": "2026-02-30"}, {"金額": True}, {"金額": -1}):
            self.assertEqual(self.post("登録", {**self.body, **override}).status_code, 422, override)
        with patch.object(filing, "最大本文", 32):
            self.assertEqual(self.post("登録", self.body).status_code, 413)
        with patch.object(filing, "最大ファイル", 3):
            self.assertEqual(self.post("登録", self.body).status_code, 413)
        with Session(self.engine) as db:
            self.assertEqual(db.scalars(select(F文書)).all(), [])


if __name__ == "__main__":
    unittest.main()
