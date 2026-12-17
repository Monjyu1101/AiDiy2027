# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import base64
import hashlib
import os
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from urllib.parse import unquote

from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from core_crud.utils import create_audit_fields
from apps_models.M取引先 import M取引先
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

import database
import deps
import core_filing.jobs  # F文書印刷テーブルの定義をテストDBにも登録
from core_models.C採番 import C採番
from core_models.F文書内容 import F文書内容, initialize_filing
from core_router import F文書内容 as filing, F文書分類 as classes


class FilingTests(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(TemporaryDirectory())
        self.root = Path(temp) / "files"
        self.temp_input = Path(temp) / "temp" / "input"
        self.enterContext(patch.object(filing.staging, "root", return_value=self.temp_input))
        core = database._engine(str(Path(temp) / "core.db"))
        self.addCleanup(core.dispose)
        C採番.__table__.create(core)
        self.enterContext(patch.object(database, "SessionLocal", sessionmaker(core)))
        self.enterContext(patch.object(filing, "原本ルート", return_value=self.root))
        self.engine = database._engine(str(Path(temp) / "datas" / "files_v20261214.db"))
        self.addCleanup(self.engine.dispose)
        # 専用DBを初期化しても既存の表は上書きしない。
        with self.engine.begin() as db:
            db.exec_driver_sql("CREATE TABLE existing_fixture (memo TEXT)")
            db.exec_driver_sql("INSERT INTO existing_fixture VALUES ('keep')")
        initialize_filing(self.engine)
        M取引先.__table__.create(self.engine)
        app = FastAPI()
        app.include_router(filing.router)
        app.include_router(classes.router)

        def actor(authorization: str | None = Header(default=None)):
            if authorization not in {"Bearer owner", "Bearer other", "Bearer internal", "Bearer inactive", "Bearer admin"}:
                raise HTTPException(401)
            user = authorization.split()[-1]
            return SimpleNamespace(利用者ID=user, 有効=user != "inactive", 権限ID="1" if user == "admin" else "2",
                                   認証種別="internal" if user == "internal" else "normal")

        def db():
            with Session(self.engine) as session:
                yield session

        app.dependency_overrides[deps.get_現在利用者] = actor
        app.dependency_overrides[filing.get_filing_db] = db
        app.dependency_overrides[deps.get_apps_db] = db
        self.client = self.enterContext(TestClient(app))
        self.meta = dict(文書分類ID="領収書", 文書日付="2026-12-10", タイトル="開発費 100%", 取引先名="サンプル",
                         金額=0, 備考="見本の文書")
        self.content = b"%PDF-1.7\nfixture\0"
        self.body = {**self.meta, "ファイル名": "領収書.pdf",
                     "ファイル内容": base64.b64encode(self.content).decode("ascii")}

    def post(self, name, body, who="owner"):
        headers = {"Authorization": f"Bearer {who}"} if who else {}
        return self.client.post("/core/F文書内容/" + name, json=body, headers=headers)

    def master(self, route, payload, user="admin"):
        return self.client.post("/core/F文書分類/" + route, json=payload,
                                headers={"Authorization": f"Bearer {user}"})

    def test_default_required_fields_and_zero_amount(self):
        rows = self.master("一覧", {}).json()["data"]
        for row in rows:
            seeded_slip = row["文書分類ID"] in {"領収書", "納品書", "売上伝票"}
            self.assertEqual(row["必須項目"], dict(文書日付=True, タイトル=True, 取引先ID=False,
                取引先名=seeded_slip, 金額=seeded_slip, 伝票番号=False, 備考=False))
        token = self.stage()
        for blank in ({"文書分類ID": ""}, {"文書日付": ""}, {"タイトル": " "}, {"取引先名": ""}, {"金額": None}):
            rejected = self.post("登録", {**self.meta, "取込ID": token, **blank})
            self.assertEqual(rejected.status_code, 422, rejected.text)
            self.assertTrue(filing.staging.path_for("owner", token).exists())
        saved = self.post("登録", {**self.meta, "取込ID": token})
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertEqual(saved.json()["data"]["金額"], 0)

    def test_editable_rules_keep_existing_database_and_document(self):
        existing = self.register()
        with self.engine.begin() as db:
            db.exec_driver_sql('DROP TABLE "F文書分類入力条件"')
        initialize_filing(self.engine)
        self.assertEqual(self.original(existing).read_bytes(), self.content)
        created = self.master("登録", {"文書分類名": "試験用",
            "必須項目": {"文書日付": False, "タイトル": False, "取引先ID": True, "伝票番号": True, "備考": True}})
        self.assertEqual(created.status_code, 200, created.text)
        key = created.json()["data"]["文書分類ID"]
        self.assertEqual(self.master("変更", {"文書分類ID": key, "文書分類名": "試験用", "有効": True,
            "必須項目": {"備考": False}}, user="owner").status_code, 403)
        self.assertEqual(self.master("変更", {"文書分類ID": key, "文書分類名": "試験用", "有効": True,
            "必須項目": {"備考": "false"}}).status_code, 422)
        payload = {**self.body, "文書分類ID": key, "文書日付": "", "タイトル": "", "取引先名": "", "備考": "", "金額": None}
        rejected = self.post("登録", payload)
        self.assertEqual(rejected.status_code, 422)
        self.assertEqual(rejected.json()["detail"], "必須項目を入力してください：取引先ID、伝票番号、備考")
        with Session(self.engine) as db:
            db.add(M取引先(取引先ID="T101", 取引先名="取引先マスター", 取引先分類ID="1", 有効=True,
                **create_audit_fields({"端末ID": "fixture"}, timestamp=filing.時計())))
            db.commit()
        saved = self.register(**{**payload, "取引先ID": "T101", "伝票番号": "001", "備考": "確認"})
        self.assertEqual((saved["文書日付"], saved["タイトル"], saved["取引先名"]), ("", "", "取引先マスター"))
        file = self.original(saved)
        self.assertIn("_日付なし_", file.name)
        self.assertEqual(self.post("ファイル", {"文書ID": saved["文書ID"]}).content, self.content)
        from core_filing import recovery
        self.assertEqual(recovery._名前の情報([file.parent.name, file.name], file.stat().st_mtime)[1], "")
        changed = {"文書ID": saved["文書ID"], "文書分類ID": key, "伝票番号": "001", "備考": "確認", "有効": True}
        self.assertEqual(self.post("変更", {**changed, "取引先ID": None}).status_code, 422)
        self.assertEqual(self.post("変更", changed).status_code, 200)
        initialize_filing(self.engine)
        self.assertTrue(self.master("取得", {"文書分類ID": key}).json()["data"]["必須項目"]["取引先ID"])
        # 一部の設定だけを変更しても、他のチェックは維持する。
        changed_rule = self.master("変更", {"文書分類ID": key, "文書分類名": "試験用", "有効": True,
            "必須項目": {"備考": False}})
        self.assertEqual(changed_rule.status_code, 200, changed_rule.text)
        self.assertTrue(changed_rule.json()["data"]["必須項目"]["取引先ID"])
        self.assertEqual(self.post("変更", {**changed, "備考": ""}).status_code, 200)

    def register(self, **kwargs):
        response = self.post("登録", {**self.body, **kwargs})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]

    def original(self, row):
        with Session(self.engine) as db:
            relative = db.get(F文書内容, row["文書ID"]).相対パス
        return filing.原本パス(relative)

    def stage(self):
        upload = {k: self.body[k] for k in ("ファイル名", "ファイル内容")}
        self.assertEqual(self.post("取込", upload, who=None).status_code, 401)
        self.assertEqual(self.post("取込", {**upload, "ファイル名": "../escape.pdf"}).status_code, 422)
        response = self.post("取込", upload)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["取込ID"]

    def test_staging_keeps_owner_only_and_commits_exact_original_once(self):
        token = self.stage()
        self.assertFalse(self.root.exists() and list(self.root.rglob("*.pdf")))
        stage = filing.staging.path_for("owner", token)
        self.assertTrue(stage.is_relative_to(self.temp_input))
        self.assertTrue(stage.read_bytes().endswith(self.content))
        registration = {**self.meta, "タイトル": "確認後の表題", "取込ID": token}
        self.assertEqual(self.post("登録", registration, "other").status_code, 404)
        self.assertEqual(self.post("取込取消", {"取込ID": token}, "other").status_code, 200)
        self.assertTrue(stage.exists())
        self.assertEqual(self.post("登録", {**registration, "文書分類ID": "unknown"}).status_code, 422)
        self.assertTrue(stage.exists(), "validation failure must allow retry")
        saved = self.post("登録", registration)
        self.assertEqual(saved.status_code, 200, saved.text)
        row = saved.json()["data"]
        self.assertEqual(row["タイトル"], "確認後の表題")
        self.assertEqual(row["ファイル名"], "領収書.pdf")
        self.assertEqual(self.original(row).read_bytes(), self.content)
        self.assertFalse(stage.exists())
        self.assertEqual(self.post("登録", registration).status_code, 404)

    def test_staging_cancellation_and_expiration(self):
        token = self.stage()
        req = {**self.meta, "取込ID": token}
        self.assertEqual(self.post("取込取消", {"取込ID": token}).status_code, 200)
        self.assertEqual(self.post("登録", req).status_code, 404)
        token = self.stage()
        stage = filing.staging.path_for("owner", token)
        with patch.object(filing.staging, "time", return_value=stage.stat().st_mtime + filing.staging.TTL):
            self.assertEqual(self.post("登録", {**req, "取込ID": token}).status_code, 404)
        self.assertFalse(stage.exists())

    def test_master_partner_selection_and_external_reference(self):
        with Session(self.engine) as db:
            db.add(M取引先(取引先ID="T101", 取引先名="取引先マスター", 取引先分類ID="1", 有効=True,
                        **create_audit_fields({"端末ID": "fixture"}, timestamp=filing.時計())))
            db.commit()
        row = self.register(取引先ID="T101", 取引先名="要求本文の名称", 伝票番号="HO00000001")
        self.assertEqual((row["取引先ID"], row["取引先名"]), ("T101", "取引先マスター"))
        filters = {"列フィルタ": {"取引先ID": "101", "取引先名": "マスター"}}
        self.assertEqual(self.post("一覧", filters).json()["data"]["total"], 1)
        self.assertEqual(row["伝票番号"], "HO00000001")
        self.assertIsNone(row["採番ID"])
        self.assertIsNone(row["伝票キー"])
        issued = self.post("発行済み確認", {"採番ID": "T商品売上", "伝票番号": row["伝票番号"]})
        self.assertEqual(issued.json()["data"], {"発行済み": False})
        self.assertEqual(self.post("登録", {**self.body, "採番ID": "T商品売上"}).status_code, 422)
        self.assertEqual(self.post("登録", {**self.body, "取引先ID": "missing"}).status_code, 422)
        change = {**self.meta, "文書ID": row["文書ID"], "有効": True, "取引先ID": None, "取引先名": "未登録の取引先"}
        saved = self.post("変更", change).json()["data"]
        self.assertEqual((saved["取引先ID"], saved["取引先名"]), (None, "未登録の取引先"))
        self.assertEqual(self.post("一覧", {"列フィルタ": {"取引先ID": "101"}}).json()["data"]["total"], 0)
        self.assertEqual(self.post("一覧", {"列フィルタ": {"取引先名": "未登録"}}).json()["data"]["total"], 1)
        self.assertEqual(self.post("一覧", {"列フィルタ": {"伝票キー": "HO00000001"}}).json()["data"]["total"], 0)

    def test_windows_original_signature_compares_birthtime_and_file_identity(self):
        from core_filing import recovery
        fields = dict(st_dev=1, st_ino=2, st_mode=3, st_size=4, st_mtime_ns=5,
                      st_ctime_ns=6, st_birthtime_ns=7)
        with patch.object(recovery.os, "name", "nt"):
            expected = recovery._signature(SimpleNamespace(**fields))
            fields["st_ctime_ns"] += 1
            self.assertEqual(recovery._signature(SimpleNamespace(**fields)), expected)
            for field in fields.keys() - {"st_ctime_ns"}:
                changed = SimpleNamespace(**{**fields, field: fields[field] + 1})
                self.assertNotEqual(recovery._signature(changed), expected, field)

    def test_new_filing_database_rebuilds_index_without_touching_originals(self):
        first = self.register(伝票番号="R20")
        revised = self.register(伝票番号="R20")
        from core_filing import naming

        custom_key = "8" * 32
        custom = naming.保存相対パス("研究資料", "2026-12-02", "メーカー", "S-1", None,
                                  "source.pdf", custom_key, False)
        legacy_flat_key = "e" * 32
        legacy_flat = f"研究資料/研究資料_20261202_メーカー_S-1_金額なし_改訂_20261211_123000_123456_{legacy_flat_key}.pdf"
        old_key = "9" * 32
        legacy = f"F-{'1' * 24}/{old_key}.pdf"
        nested_key = "a" * 32
        nested = f"納品書/20261201_テスト社_-5/作成_20261211_123001_123456_{nested_key}.pdf"
        unclear_key = "c" * 32
        unclear = naming.保存相対パス("研究資料", "2026-12-02", "社_本社", "S-2", 100,
                                   "source.pdf", unclear_key, False)
        large_key, large_amount = "d" * 32, 9_007_199_254_740_993
        large = naming.保存相対パス("領収書", "2026-12-02", "メーカー", "S-3", large_amount,
                                 "source.pdf", large_key, False)
        for name in [custom, legacy, nested, legacy_flat, unclear, large, "研究資料/作業用.tmp"]:
            file = self.root / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(self.content)
        mtime = int(datetime(2026, 12, 12, 4, 31, tzinfo=timezone.utc).timestamp())
        os.utime(self.root / custom, (mtime, mtime))
        os.utime(self.root / legacy_flat, (mtime, mtime))
        prior = {p: (p.read_bytes(), p.stat().st_mtime_ns) for p in self.root.rglob("*") if p.is_file()}
        if hasattr(__import__("os"), "symlink"):
            linked_key = "f" * 32
            try:
                (self.root / f"領収書/{linked_key}.pdf").symlink_to(self.root / custom)
            except OSError:
                pass  # Windowsではシンボリックリンクが許されない環境もある。

        previous_db = Path(self.engine.url.database)
        old_contents = previous_db.read_bytes()
        next_db = self.root.parent / "datas" / "files_v20261215.db"
        self.engine = database._engine(str(next_db))
        self.addCleanup(self.engine.dispose)
        initialize_filing(self.engine)
        self.assertEqual(previous_db.read_bytes(), old_contents)
        with Session(self.engine) as db:
            docs = {row.文書ID: row for row in db.scalars(select(F文書内容))}
            self.assertEqual(set(docs), {first["文書ID"], revised["文書ID"], custom_key,
                                         old_key, nested_key, unclear_key, large_key, legacy_flat_key})
            self.assertEqual(docs[first["文書ID"]].文書束ID, docs[revised["文書ID"]].文書束ID)
            self.assertEqual(docs[first["文書ID"]].金額, 0)
            self.assertIsNone(docs[first["文書ID"]].用紙サイズ)
            self.assertEqual((docs[custom_key].取引先名, docs[custom_key].伝票番号,
                              docs[custom_key].金額, docs[custom_key].登録日時),
                             ("メーカー", "S-1", None, "2026-12-12T04:31:00.000000+00:00"))
            self.assertEqual(docs[legacy_flat_key].登録日時, "2026-12-11T03:30:00.123456+00:00")
            self.assertEqual(docs[legacy_flat_key].文書束ID, docs[custom_key].文書束ID)
            self.assertEqual(docs[custom_key].文書日付, "2026-12-02")
            self.assertEqual(docs[nested_key].金額, -5)
            self.assertIn("伝票日付が保存名にない", docs[old_key].備考)
            self.assertIn("社_本社_S-2", docs[unclear_key].備考)
            self.assertEqual(docs[unclear_key].文書束ID, unclear_key)
            self.assertEqual(db.get(classes.F文書分類, docs[custom_key].文書分類ID).文書分類名, "研究資料")
            for table in ("F文書発行", "F文書印刷", "F文書印刷確認"):
                self.assertEqual(db.connection().exec_driver_sql(f'SELECT COUNT(*) FROM "{table}"').scalar(), 0)
        # 復元された負数・ブラウザーで丸めが発生する大きな整数も、備考だけの更新では再送しない。
        for key, original, amount in ((nested_key, nested, -5), (large_key, large, large_amount)):
            with self.subTest(金額=amount):
                row = self.post("取得", {"文書ID": key}, who="admin").json()["data"]
                payload = {field: row[field] for field in (
                    "文書ID", "文書分類ID", "文書日付", "タイトル", "伝票番号", "取引先名", "有効"
                )}
                changed = self.post("変更", {**payload, "備考": "索引だけ更新"}, who="admin")
                self.assertEqual(changed.status_code, 200, changed.text)
                self.assertEqual(changed.json()["data"]["金額"], amount)
                self.assertEqual(changed.json()["data"]["文書束ID"], row["文書束ID"])
                with Session(self.engine) as db:
                    saved = db.get(F文書内容, key)
                    self.assertEqual((saved.文書ID, saved.相対パス, saved.金額), (key, original, amount))
                    self.assertEqual(saved.SHA256, hashlib.sha256(self.content).hexdigest())
                self.assertEqual(self.post("ファイル", {"文書ID": key}, who="admin").content, self.content)
                self.assertEqual(self.post("変更", {**payload, "金額": None}, who="admin").status_code, 422)
                category = self.master("取得", {"文書分類ID": row["文書分類ID"]}).json()["data"]
                relaxed = self.master("変更", {"文書分類ID": category["文書分類ID"], "文書分類名": category["文書分類名"],
                    "有効": category["有効"], "必須項目": {"金額": False}})
                self.assertEqual(relaxed.status_code, 200, relaxed.text)
                for replacement in (123, None):
                    changed = self.post("変更", {**payload, "金額": replacement}, who="admin")
                    self.assertEqual(changed.status_code, 200, changed.text)
                    self.assertEqual(changed.json()["data"]["金額"], replacement)
                self.assertEqual(self.post("変更", {**payload, "金額": -5}, who="admin").status_code, 422)
                self.assertEqual(self.post("ファイル", {"文書ID": key}, who="admin").content, self.content)
        self.assertEqual(self.post("ファイル", {"文書ID": custom_key}, who="admin").content, self.content)
        self.assertEqual(self.post("ファイル", {"文書ID": custom_key}, who="other").status_code, 404)
        self.assertEqual({p: (p.read_bytes(), p.stat().st_mtime_ns) for p in prior}, prior)
        later_key = "b" * 32
        (self.root / f"納品書/{later_key}.pdf").write_bytes(self.content)
        initialize_filing(self.engine)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(F文書内容, later_key))


    def test_list_search_by_partner_and_amount(self):
        with Session(self.engine) as db:
            db.add(M取引先(取引先ID="T101", 取引先名="サンプル商店", 取引先分類ID="1", 有効=True,
                **create_audit_fields({"利用者ID": "owner", "端末": "test"})))
            db.commit()
        coded = self.register(取引先ID="T101", 金額=1250, タイトル="コード登録")
        manual = self.register(取引先名="商店100%支店", 金額=1500, タイトル="名称登録")
        zero = self.register(取引先名="商店1000支店", 金額=0, タイトル="零円")
        self.register(取引先ID="T101", 金額=900, タイトル="名称登録", 文書日付="2026-12-09")

        def matching(query, user="owner"):
            response = self.post("一覧", query, who=user)
            self.assertEqual(response.status_code, 200, response.text)
            return {row["文書ID"] for row in response.json()["data"]["items"]}

        self.assertEqual(matching({"取引先ID": "T101", "取引先名": "異なる名前",
            "開始日付": "2026-12-10", "終了日付": "2026-12-10", "文書分類ID": "領収書"}), {coded["文書ID"]})
        self.assertEqual(matching({"取引先名": "100%", "キーワード": "名称"}), {manual["文書ID"]})
        self.assertEqual(matching({"開始金額": 1250}), {coded["文書ID"]})
        self.assertEqual(matching({"開始金額": 1250, "終了金額": 1500}), {coded["文書ID"], manual["文書ID"]})
        self.assertEqual(matching({"開始金額": 0, "終了金額": 0}), {zero["文書ID"]})
        self.assertEqual(matching({"終了金額": 0}), {zero["文書ID"]})
        self.assertEqual(matching({"開始金額": 1250}, "other"), set())
        self.assertEqual(self.post("一覧", {"開始金額": 1500, "終了金額": 1250}).status_code, 422)
        self.assertEqual(self.post("一覧", {"開始金額": True}).status_code, 422)

    def test_column_filters_precede_paging(self):
        target = self.register(タイトル="古い文書 100%", 文書日付="2026-12-01", 金額=1200)
        for i in range(31):
            self.register(タイトル=f"新しい文書{i}", 文書日付="2026-12-10")
        self.assertNotIn(target["文書ID"], [r["文書ID"] for r in self.post("一覧", {}).json()["data"]["items"]])
        filtered = self.post("一覧", {"ページ": 2, "列フィルタ": {"タイトル": "100%", "文書日付": "2026/12/01",
                             "文書分類名": "領収", "金額": "1,200円", "印刷状況": "印刷未確認"}}).json()["data"]
        self.assertEqual((filtered["total"], filtered["total_all"], filtered["ページ"]), (1, 32, 1))
        self.assertEqual(filtered["items"][0]["文書ID"], target["文書ID"])
        self.assertEqual(self.post("一覧", {"列フィルタ": {"タイトル": "100%"}}, who="other").json()["data"]["total"], 0)
        self.assertEqual(self.post("一覧", {"列フィルタ": {"タイトル": "a" * 161}}).status_code, 422)
        data = self.client.post("/core/F文書分類/一覧", json={"ページ": 1, "列フィルタ": {"文書分類名": "領収"}},
                                headers={"Authorization": "Bearer owner"}).json()["data"]
        self.assertEqual([row["文書分類名"] for row in data["items"]], ["領収書"])
        self.assertGreater(data["total_all"], data["total"])

    def test_pdf_download_name(self):
        from core_filing.naming import ダウンロード名
        for title, expected in [
            ('報告:12/14?*<>|"\\', '報告_12_14_______.pdf'),
            ("T商品売上：HO00000008", "T商品売上：HO00000008.pdf"),
            ("申請.PDF", "申請.pdf"), ("CON", "_CON.pdf"), ("...", "文書.pdf"),
        ]:
            self.assertEqual(ダウンロード名(title, "元.PDF"), expected)
        self.assertEqual(ダウンロード名("画像", "写真.jpg"), "写真.jpg")
        self.assertLessEqual(len(ダウンロード名("文" * 160, "元.pdf").encode()), 255)

    def test_roundtrip_and_existing_tables(self):
        row = self.register()
        self.assertEqual((row["金額"], row["バイト数"]), (0, len(self.content)))
        self.assertNotIn("内容", row)
        response = self.post("ファイル", {"文書ID": row["文書ID"]})
        self.assertEqual(response.content, self.content)
        self.assertIn("attachment;", response.headers["content-disposition"])
        self.assertEqual(unquote(response.headers["content-disposition"]), "attachment; filename*=UTF-8''開発費 100%.pdf")
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")
        with Session(self.engine) as db:
            record = db.get(F文書内容, row["文書ID"])
            self.assertEqual(record.SHA256, hashlib.sha256(self.content).hexdigest())
            self.assertEqual(record.相対パス, f"領収書/領収書_20261210_サンプル_番号なし_0_作成_{row['文書ID']}.pdf")
            self.assertEqual((self.root / record.相対パス).read_bytes(), self.content)
            self.assertNotIn("内容", F文書内容.__table__.columns)
            self.assertNotIn("相対パス", row)
            self.assertEqual(row["原本ファイル名"], Path(record.相対パス).name)
            self.assertEqual(db.connection().exec_driver_sql("SELECT memo FROM existing_fixture").scalar(), "keep")

    def test_soft_delete_keeps_original_and_allows_restore(self):
        saved = self.register()
        key = {"文書ID": saved["文書ID"]}
        path = self.original(saved)
        for _ in range(2):
            deleted = self.post("削除", key).json()["data"]
            self.assertFalse(deleted["有効"])
            for field in ("タイトル", "文書束ID", "金額", "原本ファイル名"):
                self.assertEqual(deleted[field], saved[field])
        self.assertEqual(self.post("一覧", {}).json()["data"]["total"], 0)
        items = self.post("一覧", {"無効も表示": True}).json()["data"]["items"]
        self.assertEqual([(row["文書ID"], row["有効"]) for row in items], [(key["文書ID"], False)])
        self.assertEqual(path.read_bytes(), self.content)
        self.assertEqual(self.post("ファイル", key).content, self.content)
        self.assertTrue(self.post("変更", {**key, **self.meta, "有効": True}).json()["data"]["有効"])
        self.assertEqual(self.post("一覧", {}).json()["data"]["total"], 1)

    def test_auth_and_no_cross_owner_read_or_change(self):
        key = {"文書ID": self.register()["文書ID"]}
        for who, expected in ((None, 401), ("internal", 403), ("inactive", 403)):
            self.assertEqual(self.post("一覧", {}, who).status_code, expected)
            self.assertEqual(self.post("登録", self.body, who).status_code, expected)
        for route, body in (("取得", key), ("ファイル", key), ("削除", key), ("変更", {**key, **self.meta, "有効": False})):
            self.assertEqual(self.post(route, body, "other").status_code, 404)
        self.assertEqual(self.post("一覧", {"無効も表示": True}, "other").json()["data"]["total"], 0)
        self.assertEqual(self.post("登録", {**self.body, "利用者ID": "other"}).status_code, 422)

    def test_filters_and_literal_search(self):
        key = self.register()["文書ID"]
        self.register(文書分類ID="開発資料", タイトル="仕様書", ファイル名="仕様.txt", 金額=None, 文書日付="2026-11-01")
        for body in ({"キーワード": "%"}, {"キーワード": "領収書"},
                     {"文書分類ID": "領収書"}, {"開始日付": "2026-12-01", "終了日付": "2026-12-31"}):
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
        rows = [self.register(伝票番号="A-001"), self.register(伝票番号="A-001")]
        paths = [self.original(row) for row in rows]
        self.assertEqual(paths[0].parent, paths[1].parent)
        self.assertIn("_A-001_0_作成_", paths[0].name)
        self.assertIn("_A-001_0_改訂_", paths[1].name)
        with self.assertRaises(FileExistsError):
            filing.原本を保存(paths[0].relative_to(self.root).as_posix(), b"overwrite")
        self.assertNotEqual(*paths)
        self.assertEqual([p.read_bytes() for p in paths], [self.content, self.content])
        paths[0].write_bytes(b"malformed")
        self.assertEqual(self.post("ファイル", {"文書ID": rows[0]["文書ID"]}).status_code, 503)
        paths[1].unlink()
        self.assertEqual(self.post("ファイル", {"文書ID": rows[1]["文書ID"]}).status_code, 503)

    def test_document_numbers_follow_originals_and_remain_searchable(self):
        first = self.register(伝票番号="INV-01")
        latest = self.register(伝票番号="INV-01")
        self.assertEqual((first["文書伝票ID"], latest["文書伝票ID"]), ("FD00010001", "FD00010002"))
        self.assertEqual(self.post("一覧", {"キーワード": first["文書伝票ID"]}).json()["data"]["total"], 0)
        for query in ({"列フィルタ": {"文書伝票ID": "10001"}}, {"キーワード": "fd00010001"}):
            data = self.post("一覧", {**query, "無効も表示": True}).json()["data"]
            self.assertEqual([row["文書ID"] for row in data["items"]], [first["文書ID"]])
        self.assertEqual(self.post("登録", {**self.body, "文書伝票ID": "FD00010001"}).status_code, 422)
        with database.SessionLocal.begin() as db:
            db.get(C採番, "F文書内容").最終採番値 = 1
        self.assertEqual(self.register()["文書伝票ID"], "FD00010003")
        with database.SessionLocal.begin() as db:
            db.get(C採番, "F文書内容").有効 = False
        self.assertEqual(self.post("登録", self.body).status_code, 409)
        self.assertEqual(self.post("一覧", {"無効も表示": True}).json()["data"]["total"], 3)

    def test_document_id_is_stored_on_original_and_stable_across_restarts(self):
        rows = [self.register() for _ in range(2)]
        columns = F文書内容.__table__.c
        self.assertTrue(columns.文書伝票ID.unique)
        self.assertFalse(columns.文書伝票ID.nullable)
        self.assertIn("取引先名", columns)
        self.assertNotIn("取引先", columns)
        initialize_filing(self.engine)
        initialize_filing(self.engine)
        for i, row in enumerate(rows):
            saved = self.post("取得", {"文書ID": row["文書ID"]}).json()["data"]
            self.assertEqual(saved["文書伝票ID"], f"FD0001000{i + 1}")
            self.assertEqual(saved["更新日時"], row["更新日時"])

    def test_list_each_revision_and_search_older_filename(self):
        first = self.register(伝票番号="INV-01", ファイル名="初版.pdf")
        latest = self.register(伝票番号="INV-01", ファイル名="最新版.pdf")
        separated = [
            self.register(伝票番号="INV-02"), self.register(伝票番号="INV-01", 金額=100),
            self.register(), self.register(),
        ]
        data = self.post("一覧", {}).json()["data"]
        self.assertEqual(data["total"], 5)
        self.assertEqual({row["文書ID"] for row in data["items"]}, {latest["文書ID"], *(r["文書ID"] for r in separated)})
        data = self.post("一覧", {"無効も表示": True}).json()["data"]
        self.assertEqual(data["total"], 6)
        self.assertEqual([row["文書ID"] for row in data["items"] if not row["有効"]], [first["文書ID"]])
        data = self.post("一覧", {"無効も表示": True, "列フィルタ": {"ファイル名": "初版"}}).json()["data"]
        self.assertEqual((data["total"], data["total_all"]), (1, 6))
        self.assertEqual([row["文書ID"] for row in data["items"]], [first["文書ID"]])
        self.assertEqual(self.post("改訂一覧", {"文書ID": latest["文書ID"]}, who="other").status_code, 404)
        self.assertEqual(self.post("改訂一覧", {"文書ID": latest["文書ID"]}).json()["data"]["items"], [])
        old = self.post("改訂一覧", {"文書ID": latest["文書ID"], "無効も表示": True}).json()["data"]["items"][0]
        self.assertEqual(old["文書ID"], first["文書ID"])
        self.assertFalse(old["有効"])
        self.assertIn("_INV-01_0_改訂_", self.original(latest).name)

    def test_only_latest_revision_can_be_active(self):
        body = {**self.body, "伝票番号": "INV-03"}
        other = self.post("登録", body, who="other").json()["data"]
        with patch.object(filing, "時計", return_value="2026-12-10T23:00:00.123456+00:00"):
            first, middle, latest = [self.register(伝票番号="INV-03") for _ in range(3)]
        def get(row):
            return self.post("取得", {"文書ID": row["文書ID"]}).json()["data"]
        self.assertEqual([get(row)["有効"] for row in (first, middle, latest)], [False, False, True])
        self.assertTrue(get(first)["旧版"])
        self.assertEqual(self.post("一覧", {}, who="other").json()["data"]["items"][0]["文書ID"], other["文書ID"])
        self.post("削除", {"文書ID": latest["文書ID"]})
        self.assertEqual(self.post("一覧", {}).json()["data"]["total"], 0)
        edit = {**self.meta, "伝票番号": "INV-03", "有効": True}
        self.assertEqual(self.post("変更", {**edit, "文書ID": middle["文書ID"]}).status_code, 409)
        self.assertEqual(self.post("変更", {**edit, "文書ID": latest["文書ID"]}).status_code, 200)
        with Session(self.engine) as db:
            db.get(F文書内容, first["文書ID"]).有効 = True
            db.commit()
        initialize_filing(self.engine)
        self.assertFalse(get(first)["有効"])
        self.assertTrue(get(latest)["有効"])
        with patch.object(filing, "原本を保存", side_effect=OSError):
            self.assertEqual(self.post("登録", body).status_code, 503)
        self.assertTrue(get(latest)["有効"])

    def test_edit_merging_revision_groups(self):
        first = self.register(伝票番号="INV-04")
        last = self.register(伝票番号="INV-05")
        edit = {**self.meta, "有効": True, "伝票番号": "INV-04", "文書ID": last["文書ID"]}
        self.assertEqual(self.post("変更", edit).status_code, 200)
        self.assertFalse(self.post("取得", {"文書ID": first["文書ID"]}).json()["data"]["有効"])
        rows = self.post("一覧", {}).json()["data"]["items"]
        self.assertEqual([r["文書ID"] for r in rows], [last["文書ID"]])

    def test_windows_safe_metadata_and_file_name_has_no_saved_timestamp(self):
        partner = "../A:営業/本部 " + "長" * 80
        with patch.object(filing, "時計", return_value="2026-12-10T23:00:00.123456+00:00"):
            original = self.register(文書分類ID="その他", 取引先名=partner, 金額=None, ファイル名="写真.JPG")
        stored = self.original(original)
        self.assertEqual(stored.parent.name, "その他")
        self.assertIn("_番号なし_金額なし_", stored.name)
        self.assertNotIn(":", stored.name)
        self.assertTrue(stored.name.endswith(f"_作成_{original['文書ID']}.jpg"))
        self.assertNotIn("20261211", stored.name)
        self.assertEqual(original["登録日時"], "2026-12-10T23:00:00.123456+00:00")
        data = self.post("一覧", {"列フィルタ": {"登録日時": "2026/12/11 08:00:00"}}).json()["data"]
        self.assertEqual([row["文書ID"] for row in data["items"]], [original["文書ID"]])
        self.assertEqual(self.post("一覧", {"列フィルタ": {"登録日時": "2026/12/10"}}).json()["data"]["total"], 0)
        self.assertEqual(stored.suffix, ".jpg")
        self.assertEqual(self.post("取得", {"文書ID": original["文書ID"]}).json()["data"]["取引先名"], partner)
        with self.assertRaises(OSError):
            filing.原本パス("領収書/../" + stored.name)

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

    def test_classification_master_stable_directory_and_admin(self):
        def master(route, body, user="admin"):
            return self.client.post("/core/F文書分類/" + route, json=body,
                                    headers={"Authorization": f"Bearer {user}"})
        self.assertEqual(master("登録", {"文書分類名": "見積書"}, "owner").status_code, 403)
        category = master("登録", {"文書分類名": "見積書"}).json()["data"]
        key = category["文書分類ID"]
        self.assertEqual(master("登録", {"文書分類名": "見積書"}).status_code, 409)
        row = self.register(文書分類ID=key)
        self.assertTrue(self.original(row).is_file())
        self.assertNotEqual(self.original(row).parent.parent.name, key)
        changed = master("変更", {"文書分類ID": key, "文書分類名": "見積書保管", "有効": False})
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertEqual(self.post("登録", {**self.body, "文書分類ID": key}).status_code, 422)
        result = self.post("一覧", {"文書分類ID": key}).json()["data"]
        self.assertEqual(result["items"][0]["文書分類名"], "見積書保管")
        self.assertEqual(self.post("ファイル", {"文書ID": row["文書ID"]}).content, self.content)
        self.assertEqual(master("変更", {"文書分類ID":"売上伝票","文書分類名":"売上伝票","有効":False}).status_code, 409)

    def test_filing_maintenance_records_authenticated_actor_and_keeps_registration(self):
        row = self.register()
        self.assertEqual(row["登録利用者ID"], "owner")
        self.assertEqual(row["登録端末ID"], "testclient")
        self.assertEqual(row["更新日時"], row["登録日時"])
        key = {"文書ID": row["文書ID"]}
        changed = self.post("変更", {**self.meta, **key, "有効": True}).json()["data"]
        self.assertEqual(changed["登録日時"], row["登録日時"])
        self.assertEqual(changed["更新利用者ID"], "owner")
        self.assertNotEqual(changed["更新日時"], row["更新日時"])
        self.assertEqual(self.post("印刷確認", key).status_code, 200)
        with self.engine.connect() as conn:
            audit = conn.exec_driver_sql(
                "SELECT 登録利用者ID, 登録端末ID FROM F文書印刷確認 WHERE 文書ID=?", (row["文書ID"],)
            ).one()
        self.assertEqual(tuple(audit), ("owner", "testclient"))

    def test_reinitialization_preserves_original_confirmation_and_pending_issue(self):
        doc = self.register()
        key = {"文書ID": doc["文書ID"]}
        edited = self.post("変更", {**self.meta, **key, "有効": True, "文書分類ID":"開発資料"})
        self.assertEqual(edited.status_code, 200)
        stamp = self.post("印刷確認", key).json()["data"]["印刷確認日時"]
        with Session(self.engine) as db:
            db.add(core_filing.jobs.F文書発行(ID="a"*32, 利用者ID="owner", 文書ID="b"*32, タイトル="売上",
                   伝票番号="TEST", 文書日付="2026-12-10", 取引先名="", 金額=0, HTML="sample", 依頼署名="c"*64, **create_audit_fields()))
            db.commit()
        for _ in range(2):
            initialize_filing(self.engine)
        item = self.post("取得", key).json()["data"]
        self.assertEqual(item["文書分類ID"], "開発資料")
        self.assertEqual(item["印刷確認日時"], stamp)
        self.assertEqual(self.post("ファイル", key).content, self.content)
        self.assertTrue(self.original(doc).is_file())
        with Session(self.engine) as db:
            self.assertEqual(db.get(core_filing.jobs.F文書発行, "a"*32).状態, "待機")
            self.assertEqual(db.connection().exec_driver_sql('PRAGMA foreign_key_list("F文書印刷確認")').first()[2], "F文書内容")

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
            self.assertEqual(db.scalars(select(F文書内容)).all(), [])


if __name__ == "__main__":
    unittest.main()
