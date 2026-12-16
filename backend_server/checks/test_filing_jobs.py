# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""実SQLiteとテスト用デバイスで、発行・スプール制御と中断復旧を検証する。"""
import base64
import hashlib

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient
from core_crud.utils import create_audit_fields
from sqlalchemy.orm import sessionmaker

import database
from database import _engine
from core_models.C採番 import C採番
import deps
from core_filing import devices, jobs, sales
from apps_models.M取引先 import M取引先
from core_models.F文書内容 import F文書内容, F文書分類 as Category, get_filing_db, initialize_filing
from core_router import F文書処理, F文書内容 as documents, F文書分類 as categories

PDF = b"%PDF-1.7\nfixture\n%%EOF\n"
SALE = {"売上伝票ID": "HO00000001", "売上日": "2026-12-10", "売上備考": "<script>no</script>",
        "取引先ID": None, "有効": True, "合計金額": "100",
        "明細一覧": [{"明細SEQ": 1, "商品名": "テスト商品", "商品ID": "P1", "売上数量": 2, "単位": "個",
                   "単価": "50.00", "金額": "100", "明細備考": ""}],
        "税額": {"伝票税抜金額": "100", "伝票税額合計": "10", "伝票税込金額": "110",
               "明細": [{"税率区分名": "標準", "税率": "0.10", "税抜金額": "100", "税額": "10"}]}}


class FilingJobsTest(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(TemporaryDirectory()))
        core = _engine(str(root / "core.db"))
        self.addCleanup(core.dispose)
        C採番.__table__.create(core)
        self.enterContext(patch.object(database, "SessionLocal", sessionmaker(core)))
        self.engine = _engine(str(root / "datas/files_v20261215.db"))
        self.session = sessionmaker(bind=self.engine)
        self.addCleanup(self.engine.dispose)
        self.enterContext(patch.object(documents, "原本ルート", return_value=root / "files"))
        initialize_filing(self.engine)
        M取引先.__table__.create(self.engine)
        with self.session() as db:
            db.add(M取引先(取引先ID="T001", 取引先名="自社の試験会社", 取引先分類ID="0", 有効=True,
                        **create_audit_fields({"端末ID": "fixture"}, timestamp=jobs.now())))
            db.commit()
        self.issue = jobs.Worker(jobs.F文書発行, self.session)
        self.printing = jobs.Worker(jobs.F文書印刷, self.session)
        self.addCleanup(self.issue.shutdown)
        self.addCleanup(self.printing.shutdown)
        self.enterContext(patch.dict(F文書処理.workers, {"F文書発行": self.issue, "F文書印刷": self.printing}))
        app = FastAPI()
        app.include_router(F文書処理.router)
        app.include_router(documents.router)
        app.include_router(categories.router)

        def actor(request: Request):
            who = request.headers.get('authorization')
            if who not in ("owner", "other", "admin"):
                raise HTTPException(401)
            return SimpleNamespace(利用者ID=who, 有効=True, 権限ID="1" if who == "admin" else "2")

        def db():
            with self.session() as session:
                yield session

        self.enterContext(patch("apps_crud.T商品売上.get_T商品売上", return_value=[1]))
        self.enterContext(patch("apps_crud.T商品売上.build_T商品売上_data", side_effect=lambda *_: SALE.copy()))
        app.dependency_overrides.update({deps.get_現在利用者: actor, get_filing_db: db, deps.get_apps_db: db})
        self.client = self.enterContext(TestClient(app))

    def post(self, route, body=None, actor="owner"):
        return self.client.post("/core/" + route, json=body or {}, headers={"authorization": actor})

    def enqueue(self, *, actor="owner", **fields):
        r = self.post("F文書発行/売上登録", {"売上伝票ID": SALE["売上伝票ID"], **fields}, actor=actor)
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()["data"]

    def pdf(self, **fields):
        row = self.enqueue(**fields)
        with patch.object(devices, "render", return_value=PDF):
            self.issue.process(*self.issue.claim())
        return row

    def test_sales_reprint_targets_latest_owned_ready_pdf_and_filters_exactly(self):
        first = self.pdf()
        with patch.dict(SALE, {"売上備考": "2版"}):
            second = self.pdf()
        with patch.dict(SALE, {"売上伝票ID": SALE["売上伝票ID"] + "0"}):
            different = self.pdf()
        with patch.dict(SALE, {"売上備考": "3版・制作待ち"}):
            waiting = self.enqueue()
        with self.session() as db:
            # 時刻を同じにしたテスト実行で並びが乱数キーに依存しないよう固定する。
            db.get(jobs.F文書発行, first["ID"]).受付日時 = "2026-12-10T01:00:00+00:00"
            db.get(jobs.F文書発行, second["ID"]).受付日時 = "2026-12-10T02:00:00+00:00"
            db.commit()
        route = "F文書印刷/売上原本"
        key = {"売上伝票ID": SALE["売上伝票ID"]}
        self.assertEqual(self.post(route, key).json()["data"]["文書ID"], second["文書ID"])
        self.assertIsNone(self.post(route, key, actor="other").json()["data"]["文書ID"])
        self.assertIsNone(self.post(route, {"売上伝票ID": key["売上伝票ID"][:-1]}).json()["data"]["文書ID"])
        listing = "F文書印刷/処理一覧"
        actual = self.post(listing, {"文書ID": second["文書ID"]}).json()["data"]
        self.assertEqual([row["文書ID"] for row in actual["items"]], [second["文書ID"]])
        self.assertEqual(actual["total_all"], 1)
        self.assertEqual(self.post(listing, {"文書ID": second["文書ID"]}, actor="other").json()["data"]["items"], [])
        self.assertEqual(self.post(listing, {"文書ID": waiting["文書ID"]}).json()["data"]["items"], [])
        self.assertNotEqual(different["文書ID"], second["文書ID"])
        with self.session() as db:
            db.get(F文書内容, second["文書ID"]).有効 = False
            db.commit()
        self.assertIsNone(self.post(route, key).json()["data"]["文書ID"])

    def test_reprint_history_shows_three_versions_with_one_active_after_startup(self):
        older, previous, latest = [self.pdf(依頼ID=str(i) * 32) for i in (1, 2, 3)]
        other_owner = self.pdf(actor="other")
        with patch.dict(SALE, {"売上伝票ID": "HO00000002"}):
            other_sale = self.pdf()
        with self.session() as db:
            # 旧実装で全版が有効のまま残り、同じ原本に複数の印刷履歴がある状態。
            for version in (older, previous):
                db.get(F文書内容, version["文書ID"]).有効 = True
            for index, status in enumerate(("スプーラー受付済み", "待機"), 1):
                db.add(jobs.F文書印刷(ID=str(index) * 32, 文書ID=older["文書ID"], 利用者ID="owner",
                                  タイトル="売上伝票の旧版", プリンター="Office", 部数=1, SHA256="fixture",
                                  状態=status, 受付日時=f"2026-12-10T0{index}:00:00+00:00", **create_audit_fields()))
            db.commit()
        initialize_filing(self.engine)
        with self.session() as db:
            self.assertFalse(db.get(F文書内容, older["文書ID"]).有効)
            self.assertFalse(db.get(F文書内容, previous["文書ID"]).有効)
            self.assertTrue(db.get(F文書内容, latest["文書ID"]).有効)
            self.assertTrue(db.get(F文書内容, other_owner["文書ID"]).有効)
            self.assertTrue(db.get(F文書内容, other_sale["文書ID"]).有効)
            self.assertEqual(db.get(jobs.F文書印刷, "1" * 32).状態, "スプーラー受付済み")
            self.assertEqual(db.get(jobs.F文書印刷, "2" * 32).状態, "対象外")
            stamp = db.get(F文書内容, older["文書ID"]).更新日時
        initialize_filing(self.engine)
        with self.session() as db:
            self.assertEqual(db.get(F文書内容, older["文書ID"]).更新日時, stamp)
        req = {"文書ID": latest["文書ID"], "採番ID": "T商品売上", "伝票番号": SALE["売上伝票ID"]}
        route = "F文書印刷/処理一覧"
        rows = self.post(route, req).json()["data"]["items"]
        self.assertEqual([(r["文書ID"], r["有効"]) for r in rows], [(latest["文書ID"], True)])
        expanded = {**req, "無効も表示": True}
        data = self.post(route, expanded).json()["data"]
        self.assertEqual(data["total"], 3)
        self.assertEqual(data["items"][0]["文書ID"], latest["文書ID"])
        self.assertEqual({r["文書ID"]: r["有効"] for r in data["items"]},
                         {latest["文書ID"]: True, older["文書ID"]: False, previous["文書ID"]: False})
        self.assertEqual(self.post(route, expanded, actor="other").json()["data"]["items"], [])
        general = self.post(route, {"無効も表示": True}).json()["data"]["items"]
        self.assertEqual(sum(r["文書ID"] == older["文書ID"] for r in general), 2)

    def test_print_voucher_filters_and_manual_original(self):
        issued = self.pdf()["文書ID"]
        with patch.dict(SALE, {"売上伝票ID": SALE["売上伝票ID"] + "0"}):
            self.pdf()
        manual = self.post("F文書内容/登録", {
            "文書分類ID": "領収書", "文書日付": "2026-12-10", "タイトル": "手動登録",
            "取引先名": "試験商店", "金額": 0,
            "伝票番号": SALE["売上伝票ID"], "ファイル名": "test.pdf",
            "ファイル内容": base64.b64encode(PDF).decode("ascii"),
        }).json()["data"]["文書ID"]
        route = "F文書印刷/処理一覧"
        filters = {"採番ID": "T商品売上", "伝票番号": SALE["売上伝票ID"]}
        for query, expected in [(filters, {issued}), ({"採番ID": "T商品仕入"}, set()),
                                ({"伝票番号": SALE["売上伝票ID"]}, {issued, manual}),
                                ({"文書ID": manual, "伝票番号": SALE["売上伝票ID"]}, {manual}),
                                ({"文書ID": manual, **filters}, set())]:
            data = self.post(route, query).json()["data"]
            self.assertEqual({row["文書ID"] for row in data["items"]}, expected)
            self.assertEqual(data["total_all"], len(expected))
        self.assertEqual(self.post(route, filters, actor="other").json()["data"]["total"], 0)
        choices = self.post("F文書印刷/PDF候補", filters).json()["data"]
        self.assertEqual([row["文書ID"] for row in choices], [issued])

    def test_frozen_html_and_publish_once(self):
        row = self.enqueue()
        self.assertEqual(self.enqueue()["ID"], row["ID"])
        with patch.object(devices, "render", return_value=PDF) as render, patch.dict(SALE, {"売上備考": "更新後"}):
            self.issue.process(*self.issue.claim())
        self.assertIn("&lt;script&gt;no", render.call_args.args[0])
        self.assertNotIn("更新後", render.call_args.args[0])
        self.assertIn("<span>伝票税込金額：</span><span>110 円</span>", render.call_args.args[0])
        with self.session() as db:
            self.assertEqual(db.get(jobs.F文書発行, row["ID"]).状態, "発行済み")
            doc = db.get(F文書内容, row["文書ID"])
            self.assertEqual(doc.相対パス, f"売上伝票/日付：20261210,取引先：取引先なし,金額：110円,T商品売上：HO00000001,作成,{doc.文書ID}.pdf")
            self.assertEqual(doc.金額, 110)
            self.assertEqual(documents.原本パス(doc.相対パス).read_bytes(), PDF)
        self.assertEqual(self.post("F文書発行/処理一覧", actor="other").json()["data"]["total"], 0)

    def test_labeled_sales_original_uses_frozen_partner_and_restores_index(self):
        with self.session() as db:
            db.add(M取引先(取引先ID="T101", 取引先名="サンプル得意先", 取引先分類ID="1", 有効=True,
                        **create_audit_fields({"端末ID": "fixture"}, timestamp=jobs.now())))
            db.commit()
        tax = {**SALE["税額"], "伝票税込金額": "37950"}
        with patch.dict(SALE, {"取引先ID": "T101", "売上伝票ID": "HO0000000008", "売上日": "2026-12-22", "税額": tax}):
            row = self.enqueue()
        self.assertEqual(row["タイトル"], "T商品売上：HO0000000008")
        expected = (f"売上伝票/日付：20261222,T101：サンプル得意先,金額：37950円,"
                    f"T商品売上：HO0000000008,作成,{row['文書ID']}.pdf")
        with self.session() as db:
            self.assertEqual(db.get(jobs.F文書発行, row["ID"]).準備相対パス, expected)
            db.get(M取引先, "T101").取引先名 = "発行依頼の後で変更"
            db.commit()
        self.assertFalse(documents.原本パス(expected).exists())
        issue_route = "F文書内容/発行済み確認"
        source = {"採番ID": "T商品売上", "伝票番号": "HO0000000008"}
        self.assertFalse(self.post(issue_route, source).json()["data"]["発行済み"])
        with patch.object(devices, "render", return_value=PDF):
            self.issue.process(*self.issue.claim())
        self.assertTrue(self.post(issue_route, source).json()["data"]["発行済み"])
        self.assertFalse(self.post(issue_route, {**source, "採番ID": "T商品加工"}).json()["data"]["発行済み"])
        self.assertFalse(self.post(issue_route, source, actor="other").json()["data"]["発行済み"])
        self.assertEqual(self.post(issue_route, {**source, "採番ID": ""}).status_code, 422)
        original = documents.原本パス(expected)
        self.assertEqual(original.read_bytes(), PDF)
        key = "T商品売上：HO0000000008"
        saved = self.post("F文書内容/取得", {"文書ID": row["文書ID"]}).json()["data"]
        self.assertEqual((saved["取引先ID"], saved["取引先名"], saved["伝票キー"]), ("T101", "サンプル得意先", key))
        self.assertEqual(saved["タイトル"], saved["伝票キー"])
        self.assertEqual(saved["原本ファイル名"], original.name)
        self.assertEqual(saved["ファイル名"], "売上伝票_HO0000000008.pdf")
        self.assertEqual((saved["採番ID"], saved["伝票番号"]), ("T商品売上", "HO0000000008"))
        self.assertEqual(self.post("F文書内容/一覧", {"列フィルタ": {"伝票キー": key}}).json()["data"]["total"], 1)
        self.assertEqual(saved["文書伝票ID"], "FD00010001")
        change = {k: saved[k] for k in ("文書ID", "文書分類ID", "文書日付", "タイトル", "有効", "取引先ID")}
        changed = self.post("F文書内容/変更", {**change, "伝票番号": "別の番号", "文書日付": "2026-12-01",
                                            "取引先ID": None, "取引先名": "別の取引先", "金額": 0, "備考": "確認済み"}).json()["data"]
        for field in ("文書伝票ID", "伝票キー", "文書日付", "取引先ID", "取引先名", "金額"):
            self.assertEqual(changed[field], saved[field])
        self.assertEqual(changed["備考"], "確認済み")

        recovered_db = _engine(str(original.parent.parent.parent / "recovered.db"))
        self.addCleanup(recovered_db.dispose)
        initialize_filing(recovered_db)
        with sessionmaker(bind=recovered_db)() as db:
            restored = db.get(F文書内容, row["文書ID"])
            self.assertEqual((restored.文書日付, restored.取引先名, restored.伝票番号, restored.金額),
                             ("2026-12-22", "サンプル得意先", "HO0000000008", 37950))
            self.assertEqual(restored.相対パス, expected)
            self.assertEqual((restored.取引先ID, restored.採番ID), ("T101", "T商品売上"))
            self.assertEqual(restored.タイトル, key)

    def test_labeled_sales_original_is_windows_safe_with_long_or_reserved_values(self):
        from core_filing import naming
        target = naming.売上保存相対パス("売上伝票", "2026-12-22", "T:" * 50, "会社,＿金額：/商事" * 25,
                                          "伝票_商品売上：\\" * 30, -(2**63), "0" * 32, True)
        parts = target.split("/")
        self.assertTrue(naming.妥当な登録名(parts))
        filename = parts[1]
        self.assertLessEqual(len(filename.encode("utf-8")), 190)
        self.assertNotIn(":", filename)
        self.assertNotIn(chr(92), filename)
        self.assertIn(",金額：-9223372036854775808円,", filename)
        self.assertEqual(filename.count(","), 5)
        self.assertTrue(filename.endswith(f",改訂,{'0' * 32}.pdf"))

    def test_sale_pdf_contains_saved_amounts_without_printing(self):
        if not devices.browser():
            self.skipTest("PDF発行用のChromeまたはEdgeが必要")
        import pypdfium2 as pdfium

        row = self.enqueue()
        with patch.object(devices, "spool") as spool:
            self.issue.process(*self.issue.claim())
            spool.assert_not_called()
        self.assertEqual(self.enqueue()["ID"], row["ID"])
        with self.session() as db:
            self.assertEqual(db.get(jobs.F文書発行, row["ID"]).状態, "発行済み")
            doc = db.get(F文書内容, row["文書ID"])
            pdf = documents.原本パス(doc.相対パス).read_bytes()
            self.assertEqual(hashlib.sha256(pdf).hexdigest(), doc.SHA256)
        with pdfium.PdfDocument(pdf) as document:
            text = "".join(page.get_textpage().get_text_bounded() for page in document)
        compact = "".join(text.split()).replace("：", ":")
        for value in ("HO00000001", "1/1", "テスト商品", "明細合計金額:100", "10%消費税額", "伝票税込金額:110"):
            self.assertIn(value, compact)

    def test_paper_is_persisted_and_listed_separately_for_pdf_and_print(self):
        rejected = self.post("F文書発行/売上登録", {"売上伝票ID": SALE["売上伝票ID"], "用紙サイズ": "A5"})
        self.assertEqual(rejected.status_code, 422)
        row = self.pdf()
        self.assertEqual(row["用紙サイズ"], "A4")
        self.assertEqual(self.enqueue(用紙サイズ="A4")["ID"], row["ID"])
        for route in ("F文書発行/処理一覧", "F文書内容/一覧", "F文書印刷/処理一覧"):
            items = self.post(route, {"列フィルタ": {"用紙サイズ": "A4縦"}}).json()["data"]["items"]
            self.assertEqual([x["用紙サイズ"] for x in items], ["A4"])
        self.assertEqual(self.post("F文書印刷/PDF候補").json()["data"][0]["用紙サイズ"], "A4")
        body = {"依頼ID": "e" * 32, "文書ID": row["文書ID"], "プリンター": "Office", "用紙サイズ": "B5"}
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(
                devices, "print_command", return_value=["fixture"]) as command, patch.object(devices, "spool", return_value="1"):
            self.assertEqual(self.post("F文書印刷/登録", body).json()["data"]["用紙サイズ"], "B5")
            self.assertEqual(self.post("F文書印刷/登録", {**body, "用紙サイズ": "A4"}).status_code, 409)
            self.assertEqual(self.post("F文書印刷/登録", {**body, "用紙サイズ": "Illegal"}).status_code, 422)
            self.printing.process(*self.printing.claim())
            self.assertEqual(command.call_args.args[-1], "B5")
        items = self.post("F文書印刷/処理一覧", {"列フィルタ": {"用紙サイズ": "B5縦（JIS）"}}).json()["data"]["items"]
        self.assertEqual([x["用紙サイズ"] for x in items], ["B5"])
        with self.session() as db:
            self.assertEqual(db.get(F文書内容, row["文書ID"]).用紙サイズ, "A4")

    def test_document_contacts_come_from_recipient_and_fixed_issuer(self):
        with self.session() as db:
            issuer = db.get(M取引先, "T001")
            issuer.取引先FAX番号 = "000-0000-0002"
            issuer.インボイス登録番号 = "T0000000000002"
            db.add(M取引先(取引先ID="T101", 取引先名="相手先", 取引先分類ID="1", 有効=True,
                        取引先FAX番号="000-0000-0001", インボイス登録番号="T0000000000001",
                        **create_audit_fields({"端末ID": "fixture"}, timestamp=jobs.now())))
            db.commit()
        with patch.dict(SALE, {"取引先ID": "T101"}):
            row = self.enqueue()
            with self.session() as db:
                html = db.get(jobs.F文書発行, row["ID"]).HTML
                self.assertIn(sales._css文字列("FAX:000-0000-0001"), html)
                left, right = html.split('<section class="party issuer"', 1)
                self.assertIn("相手先 御中", left)
                self.assertIn("登録番号：T0000000000001", left)
                self.assertIn("FAX:000-0000-0002", right)
                self.assertIn("登録番号：T0000000000002", right)
                self.assertNotIn("T0000000000001", right)
                db.get(M取引先, "T001").有効 = False
                db.commit()
            response = self.post("F文書発行/売上登録", {"売上伝票ID": SALE["売上伝票ID"]})
            self.assertEqual(response.status_code, 422)
            self.assertIn("T001", response.json()["detail"])

    def test_sales_pdf_aligns_both_names_below_title_and_labels_detail_table(self):
        if not devices.browser():
            self.skipTest("PDF発行用のChromeまたはEdgeが必要")
        import pypdfium2 as pdfium

        recipient = sales.宛名(名前="株式会社宛先", 郵便番号="100-0000",
                          住所="宛先の住所一行目\n住所二行目", FAX番号="000-0000-0001")
        issuer = sales.宛名(名前="株式会社発行元", 郵便番号="530-0000", 住所="発行元の住所")
        with pdfium.PdfDocument(devices.render(sales.伝票HTML(SALE, recipient, issuer))) as document:
            self.assertEqual(len(document), 1)
            page = document[0]
            text = page.get_textpage()
            try:
                def position(value):
                    search = text.search(value)
                    try:
                        match = search.get_next()
                        self.assertIsNotNone(match, value)
                        left, _, _, top = text.get_charbox(match[0])
                        return left, top
                    finally:
                        search.close()

                left_x, left_y = position("株式会社宛先")
                right_x, right_y = position("株式会社発行元")
                self.assertLess(left_x, right_x)
                self.assertAlmostEqual(left_y, right_y, delta=1)
                self.assertGreater(position("FAX:")[1], position("商品売上伝票")[1])
                self.assertGreater(position("HO00000001")[1], position("商品売上伝票")[1])
                self.assertGreater(position("商品売上伝票")[1], position("売上日")[1])
                self.assertGreater(position("売上日")[1], left_y)
                self.assertGreater(left_y, position("商品明細")[1])
                self.assertGreater(position("商品明細")[1], position("テスト商品")[1])
            finally:
                text.close()
                page.close()

    def test_multipage_pdf_uses_page_counters_and_saved_size(self):
        if not devices.browser():
            self.skipTest("PDF発行用のChromeまたはEdgeが必要")
        import pypdfium2 as pdfium
        rows = [{**SALE["明細一覧"][0], "明細SEQ": i, "商品名": f"ITEM{i:03d}"} for i in range(1, 71)]
        html = sales.伝票HTML({**SALE, "明細一覧": rows},
                             sales.宛名(インボイス登録番号="T0000000000001"), sales.宛名())
        with pdfium.PdfDocument(devices.render(html)) as doc:
            self.assertGreater(len(doc), 1)
            combined = []
            for i, page in enumerate(doc, 1):
                width, height = page.get_size()
                self.assertAlmostEqual(width, 210 * 72 / 25.4, delta=1.5)
                self.assertAlmostEqual(height, 297 * 72 / 25.4, delta=1.5)
                text = "".join(page.get_textpage().get_text_bounded().split())
                self.assertIn(f"HO00000001{i}/{len(doc)}", text)
                self.assertEqual("伝票税込金額" in text, i == len(doc))
                combined.append(text)
            self.assertIn("登録番号：T0000000000001", combined[0])
            self.assertTrue(all(f"ITEM{i:03d}" in "".join(combined) for i in range(1, 71)))

    def test_issue_with_print_enqueues_once_and_uses_default_at_start(self):
        request = {"依頼ID": "e"*32, "印刷依頼": True}
        first = self.pdf(**request)
        self.assertEqual(self.enqueue(**request)["ID"], first["ID"])
        self.assertEqual(self.post("F文書発行/売上登録", {
            "売上伝票ID": SALE["売上伝票ID"], "依頼ID": first["ID"], "印刷依頼": False}).status_code, 409)
        with self.session() as db:
            queued = db.query(jobs.F文書印刷).one()
            original = db.get(F文書内容, first["文書ID"])
            self.assertEqual((queued.文書ID, queued.部数, queued.状態, queued.SHA256),
                             (original.文書ID, 1, "待機", original.SHA256))
            self.assertIsNone(queued.プリンター)
            self.assertFalse(queued.分類指定)
        self.assertIsNone(self.printing.claim())
        self.printing.printer = "Default"
        with patch.object(devices, "queue_idle", return_value=True):
            self.assertEqual(self.printing._ready_printer(), "Default")
        self.assertEqual(self.printing.claim("Default")[0], first["ID"])
        with self.session() as db:
            self.assertEqual(db.get(jobs.F文書印刷, first["ID"]).プリンター, "Default")

    def test_issue_with_class_printer_cancels_superseded_print(self):
        with self.session.begin() as db:
            db.get(Category, "売上伝票").プリンター = "Office"
        first = self.pdf(依頼ID="1"*32, 印刷依頼=True)
        current = self.pdf(依頼ID="2"*32, 印刷依頼=True)
        with self.session() as db:
            self.assertEqual(db.get(jobs.F文書印刷, first["ID"]).状態, "対象外")
            job = db.get(jobs.F文書印刷, current["ID"])
            self.assertEqual((job.分類指定, job.プリンター, job.状態), (True, "Office", "待機"))
        self.printing.printer = "Default"
        self.assertEqual(self.printing.claim("Office")[0], current["ID"])

    def test_print_keyword_identifies_upload_and_restored_sales_has_no_queue_dependency(self):
        body = {"文書分類ID": "領収書", "文書日付": "2026-12-10", "タイトル": "同名",
                "取引先名": "試験商店", "金額": 0,
                "ファイル名": "同名.pdf", "ファイル内容": base64.b64encode(PDF).decode("ascii")}
        a, b = [self.post("F文書内容/登録", body).json()["data"] for _ in range(2)]
        for doc in (a, b):
            result = self.post("F文書印刷/処理一覧", {"文書ID": doc["文書ID"], "キーワード": a["文書伝票ID"]})
            self.assertEqual(result.json()["data"]["total"], int(doc == a))
        endpoint = "F文書印刷/初回登録"
        target = {"文書ID": a["文書ID"]}
        self.assertEqual(self.post(endpoint, target, actor="other").status_code, 404)
        job = self.post(endpoint, target).json()["data"]
        self.assertEqual((job["文書ID"], job["状態"], job["部数"]), (a["文書ID"], "待機", 1))
        self.assertEqual(self.post(endpoint, target).json()["data"]["ID"], job["ID"])
        self.assertEqual(self.post("F文書印刷/処理一覧", {"キーワード": a["文書伝票ID"]}).json()["data"]["total"], 1)
        self.post("F文書内容/印刷確認", target)
        self.assertEqual(self.post(endpoint, target).status_code, 409)
        issued = self.pdf()
        with self.session.begin() as db:
            db.delete(db.get(jobs.F文書発行, issued["ID"]))
        key = self.post("F文書印刷/売上原本", {"売上伝票ID": SALE["売上伝票ID"]}).json()["data"]
        self.assertEqual(key["文書ID"], issued["文書ID"])

    def test_print_list_shows_issued_pdf_before_any_print_request(self):
        first = self.enqueue()
        route = "F文書印刷/処理一覧"
        self.assertEqual(self.post(route).json()["data"]["total"], 0)
        with patch.object(devices, "render", return_value=PDF), patch.object(devices, "spool") as spool:
            self.issue.process(*self.issue.claim())
            data = self.post(route, {"状態": "印刷未依頼", "列フィルタ": {"タイトル": SALE["売上伝票ID"]}}).json()["data"]
            item, = data["items"]
            self.assertEqual((item["文書ID"], item["状態"], item["原本行"]),
                             (first["文書ID"], "印刷未依頼", True))
            self.assertIsNone(item["部数"])
            self.assertEqual(self.post("F文書印刷/更新確認").json()["data"]["件数"], 1)
            self.assertEqual(self.post(route, actor="other").json()["data"]["total"], 0)
            self.assertIsNone(self.printing.claim())
            with patch.object(devices, "printers", return_value=["Office"]), patch.object(
                    devices, "print_command", return_value=["fixture"]):
                result = self.post("F文書印刷/登録", {"依頼ID": "a"*32, "文書ID": first["文書ID"],
                                                 "プリンター": "Office", "部数": 1})
                self.assertEqual(result.status_code, 200, result.text)
            item, = self.post(route).json()["data"]["items"]
            self.assertEqual((item["状態"], item["原本行"]), ("待機", False))
            self.assertEqual(self.post(route, {"伝票番号": SALE["売上伝票ID"]}).json()["data"]["total"], 1)
            self.assertEqual(self.post(route, {"伝票番号": "別の番号"}).json()["data"]["total"], 0)
            with patch.dict(SALE, {"売上備考": "ブラウザー印刷分"}):
                second = self.pdf()["文書ID"]
            self.post("F文書内容/印刷確認", {"文書ID": second})
            item, = self.post(route, {"状態": "印刷済み"}).json()["data"]["items"]
            self.assertEqual(item["文書ID"], second)
            self.assertTrue(item["印刷確認日時"])
            spool.assert_not_called()

    def test_printed_filter_includes_confirmed_pdfs_with_and_without_queue(self):
        manual = self.pdf()["文書ID"]
        with patch.dict(SALE, {"売上伝票ID": "HO00000002"}):
            confirmed = self.pdf()["文書ID"]
        with patch.dict(SALE, {"売上伝票ID": "HO00000003"}):
            waiting_confirmation = self.pdf()["文書ID"]
        with self.session() as db:
            for key in (confirmed, waiting_confirmation):
                db.add(jobs.F文書印刷(ID=key, 文書ID=key, 利用者ID="owner", タイトル="売上伝票",
                               プリンター="Office", 部数=1, SHA256="fixture", 状態="スプーラー受付済み", **create_audit_fields()))
            db.commit()
        for key in (manual, confirmed):
            self.assertEqual(self.post("F文書内容/印刷確認", {"文書ID": key}).status_code, 200)
        route = "F文書印刷/処理一覧"
        for filter_body in ({"状態": "印刷済み"}, {"列フィルタ": {"状態": "印刷済み"}}):
            with self.subTest(filter_body=filter_body):
                data = self.post(route, {**filter_body, "ページ": 30}).json()["data"]
                self.assertEqual(data["total"], 2)
                self.assertEqual(data["ページ"], 1)
                items = {item["文書ID"]: item for item in data["items"]}
                self.assertEqual(set(items), {manual, confirmed})
                self.assertEqual(items[confirmed]["状態"], "スプーラー受付済み")
                self.assertTrue(all(item["印刷確認日時"] for item in items.values()))
        jobs_data = self.post(route, {"状態": "スプーラー受付済み"}).json()["data"]
        self.assertEqual({item["文書ID"] for item in jobs_data["items"]}, {confirmed, waiting_confirmation})

    def test_queue_filters_do_not_change_job_state(self):
        issued = self.pdf()
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(
                devices, "print_command", return_value=["fixture"]):
            result = self.post("F文書印刷/登録", {
                "依頼ID": "a" * 32, "文書ID": issued["文書ID"], "プリンター": "Office", "部数": 1,
            })
            self.assertEqual(result.status_code, 200, result.text)
        with self.session() as db:
            doc = db.get(F文書内容, issued["文書ID"])
            doc.有効 = False
            doc.更新日時 = documents.時計()
            db.commit()
        for kind, state, keyword in (
            ("F文書発行", "発行済み", SALE["売上伝票ID"]), ("F文書印刷", "待機", "Office"),
        ):
            route = f"{kind}/処理一覧"
            self.assertEqual(self.post(route).json()["data"]["total"], 0)
            data = self.post(route, {"無効も表示": True, "状態": state, "キーワード": keyword}).json()["data"]
            self.assertEqual(data["total"], 1)
            self.assertFalse(data["items"][0]["有効"])
            self.assertEqual(data["items"][0]["状態"], state)
            filtered = self.post(route, {"無効も表示": True, "ページ": 19,
                                  "列フィルタ": {"状態": state, ("プリンター・部数" if kind == "F文書印刷" else "取引先名"): "Office" if kind == "F文書印刷" else "不一致"}}).json()["data"]
            self.assertEqual(filtered["total"], int(kind == "F文書印刷"))
            self.assertEqual((filtered["total_all"], filtered["ページ"]), (1, 1))
            self.assertEqual(self.post(route, {"無効も表示": True, "キーワード": "%"}).json()["data"]["total"], 0)
            self.assertEqual(self.post(route, {"無効も表示": True}, actor="other").json()["data"]["total"], 0)

    def test_list_cap_keeps_server_pages(self):
        from core_filing import listing
        self.assertEqual(listing.ページ範囲(10001, 334, True), (10000, 334, 9990, 10))
        self.assertEqual(listing.ページ範囲(10001, 999, False), (10001, 334, 9990, 11))
        self.assertEqual(listing.ページ範囲(0, 999, True), (0, 1, 0, 0))

    def test_crash_after_file_before_index_commit(self):
        row = self.enqueue()
        self.issue.claim()
        with self.session() as db:
            job = db.get(jobs.F文書発行, row["ID"])
            target = job.準備相対パス
            job.準備SHA = hashlib.sha256(PDF).hexdigest()
            job.期限 = 0
            db.commit()
        documents.原本を保存(target, PDF)
        with patch.object(devices, "render", side_effect=AssertionError("must not render again")):
            self.issue.process(*self.issue.claim())
        with self.session() as db:
            self.assertEqual(db.get(jobs.F文書発行, row["ID"]).状態, "発行済み")
            self.assertIsNotNone(db.get(F文書内容, row["文書ID"]))

    def test_reissued_voucher_preserves_original(self):
        original = self.pdf()
        with patch.dict(SALE, {"売上備考": "改訂版"}):
            updated = self.pdf()
        with self.session() as db:
            paths = [documents.原本パス(db.get(F文書内容, row["文書ID"]).相対パス) for row in (original, updated)]
        self.assertEqual(paths[0].parent, paths[1].parent)
        self.assertEqual(paths[0].name, f"日付：20261210,取引先：取引先なし,金額：110円,T商品売上：HO00000001,作成,{original['文書ID']}.pdf")
        self.assertEqual(paths[1].name, f"日付：20261210,取引先：取引先なし,金額：110円,T商品売上：HO00000001,改訂,{updated['文書ID']}.pdf")
        self.assertEqual([p.read_bytes() for p in paths], [PDF, PDF])

    def test_latest_issue_keeps_all_evidence_and_retires_only_its_own_voucher(self):
        other = self.pdf(actor="other")
        first = self.pdf(依頼ID="1" * 32)
        self.assertEqual(self.enqueue(依頼ID="1" * 32)["文書ID"], first["文書ID"])
        first_id = first["文書ID"]
        print_key = "a" * 32
        body = {"依頼ID": print_key, "文書ID": first_id, "プリンター": "Office"}
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(devices, "print_command", return_value=["mock"]):
            self.assertEqual(self.post("F文書印刷/登録", body).status_code, 200)
        failed = self.enqueue(依頼ID="2" * 32)
        with patch.object(devices, "render", side_effect=devices.DeviceError("fixture")):
            self.issue.process(*self.issue.claim())
        with self.session() as db:
            self.assertTrue(db.get(F文書内容, first_id).有効)
            self.assertEqual(db.get(jobs.F文書印刷, print_key).状態, "待機")

        # 日付・取引先名・金額が変わっても同じ売上伝票IDなら改訂版にする。
        tax = {**SALE["税額"], "伝票税込金額": "220"}
        with patch.dict(SALE, {"売上日": "2026-12-11", "取引先ID": "T001", "税額": tax}):
            latest = self.pdf(依頼ID="3" * 32)
        latest_id = latest["文書ID"]
        self.assertEqual(self.post("F文書発行/再試行", {"依頼ID": failed["ID"]}).status_code, 200)
        with patch.object(devices, "render", return_value=PDF):
            self.issue.process(*self.issue.claim())

        with self.session() as db:
            old = db.get(F文書内容, first_id)
            self.assertFalse(old.有効)
            self.assertFalse(db.get(F文書内容, failed["文書ID"]).有効)
            newest_doc = db.get(F文書内容, latest_id)
            self.assertTrue(newest_doc.有効)
            self.assertEqual(newest_doc.相対パス,
                             f"売上伝票/日付：20261211,T001：自社の試験会社,金額：220円,"
                             f"T商品売上：HO00000001,改訂,{latest_id}.pdf")
            other_doc = db.get(F文書内容, other["文書ID"])
            self.assertTrue(other_doc.有効)
            self.assertIn(",作成,", other_doc.相対パス)
            self.assertIn(",作成,", old.相対パス)
            self.assertEqual(db.get(jobs.F文書印刷, print_key).状態, "対象外")
            change = {"文書ID": first_id, "文書分類ID": old.文書分類ID, "文書日付": old.文書日付,
                      "タイトル": old.タイトル, "有効": True}
        self.assertEqual(self.post("F文書内容/変更", change).status_code, 409)
        docs = self.post("F文書内容/一覧", {"無効も表示": True}).json()["data"]["items"]
        self.assertEqual(len({doc["文書伝票ID"] for doc in docs}), 3)
        self.assertEqual({doc["文書ID"]: doc["有効"] for doc in docs},
                         {first_id: False, failed["文書ID"]: False, latest_id: True})
        history = self.post("F文書内容/改訂一覧", {"文書ID": latest_id, "無効も表示": True}).json()["data"]["items"]
        self.assertEqual([doc["文書ID"] for doc in history], [failed["文書ID"], first_id])
        self.assertEqual(self.post("F文書内容/ファイル", {"文書ID": first_id}).content, PDF)
        self.assertEqual(self.post("F文書印刷/登録", body).status_code, 422)
        self.assertEqual([row["文書ID"] for row in self.post("F文書印刷/PDF候補").json()["data"]], [latest_id])
        for queue in ("F文書発行", "F文書印刷"):
            route = queue + "/処理一覧"
            self.assertEqual([row["文書ID"] for row in self.post(route).json()["data"]["items"]], [latest_id])
            items = self.post(route, {"無効も表示": True}).json()["data"]["items"]
            self.assertEqual({row["文書ID"] for row in items if not row["有効"]}, {first_id, failed["文書ID"]})

        # 同じ内容を意図してもう一度発行する場合は、新規IDで別原本を残す。
        same_content = self.pdf(依頼ID="4" * 32)
        self.assertNotEqual(first_id, same_content["文書ID"])
        self.assertEqual(self.post("F文書印刷/売上原本", {"売上伝票ID": SALE["売上伝票ID"]}).json()["data"]["文書ID"],
                         same_content["文書ID"])

    def test_print_printer_copies_and_ambiguous_not_resent(self):
        row = self.pdf()
        body = {"依頼ID": "a"*32, "文書ID": row["文書ID"], "プリンター": "Office", "部数": 2}
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(
                devices, "print_command", return_value=["fixture"]) as command, patch.object(
                devices, "spool", side_effect=TimeoutError) as spool:
            self.assertEqual(self.post("F文書印刷/登録", body, actor="other").status_code, 404)
            self.assertEqual(self.post("F文書印刷/登録", {**body, "プリンター": "Bad"}).status_code, 422)
            self.assertEqual(self.post("F文書印刷/登録", body).status_code, 200)
            self.assertEqual(self.post("F文書印刷/登録", body).status_code, 200)
            self.printing.process(*self.printing.claim())
            self.assertIsNone(self.printing.claim())
            self.assertEqual(spool.call_count, 1)
            self.assertEqual(command.call_args.args[:2], ("Office", 2))
            result = self.post("F文書印刷/処理一覧").json()["data"]
            self.assertEqual([j["状態"] for j in result["items"]], ["要確認"])
            # A restart during submission is also ambiguous, so no resend.
            with patch.dict(SALE, {"売上備考": "別の版"}):
                recovery_doc = self.pdf()
            self.assertEqual(self.post("F文書印刷/登録", {**body, "依頼ID": "b"*32, "文書ID": recovery_doc["文書ID"]}).status_code, 200)
            self.printing.claim()
            with self.session() as db:
                db.get(jobs.F文書印刷, "b"*32).期限 = 0
                db.commit()
            self.assertIsNone(self.printing.claim())
            self.assertEqual(spool.call_count, 1)
        self.assertTrue(all(j["状態"] == "要確認" for j in self.post("F文書印刷/処理一覧").json()["data"]["items"]))

    def test_print_requires_explicit_start_and_only_processes_selected_printer(self):
        row = self.pdf()
        opts = {"文書ID": row["文書ID"], "部数": 1}
        with patch.object(devices, "printers", return_value=["Office", "Other"]), patch.object(
                devices, "print_command", return_value=["fixture"]), patch.object(
                devices, "spool", return_value="Office-123") as spool, patch.object(devices, "queue_idle", return_value=True):
            office = {**opts, "プリンター": "Office", "依頼ID": "c"*32}
            other = {**opts, "プリンター": "Other", "依頼ID": "d"*32}
            # 排他選択を確認するため、対象外プリンターを先に登録する。
            self.assertEqual(self.post("F文書印刷/登録", other).status_code, 200)
            self.assertEqual(self.post("F文書印刷/登録", office).status_code, 200)
            self.assertEqual(self.printing.state(), "停止中")
            spool.assert_not_called()
            self.assertEqual(self.post("F文書印刷/スレッド", {"操作": "開始"}, actor="admin").status_code, 422)
            self.assertEqual(self.post("F文書印刷/スレッド", {"操作": "開始", "プリンター": "Office"},
                                       actor="admin").json()["data"], "稼働中")
            for _ in range(100):
                with self.session() as db:
                    if db.get(jobs.F文書印刷, office["依頼ID"]).状態 == "スプーラー受付済み":
                        break
                Event().wait(.02)
            result = self.post("F文書印刷/処理一覧").json()["data"]
            self.assertEqual(result["処理プリンター"], "Office")
            items = {j["ID"]: j for j in result["items"]}
            self.assertEqual(items[office["依頼ID"]]["OSジョブID"], "Office-123")
            self.assertEqual(items[other["依頼ID"]]["状態"], "待機")
            self.assertEqual(self.post("F文書印刷/更新確認").json()["data"]["件数"], 2)
            self.assertEqual(self.post("F文書印刷/スレッド", {"操作": "開始", "プリンター": "Other"},
                                       actor="admin").status_code, 409)
            self.assertEqual(self.post("F文書印刷/スレッド", {"操作": "停止"}, actor="admin").status_code, 200)
            self.printing.thread.join(3)
            self.assertEqual(self.printing.state(), "停止中")
            spool.assert_called_once()

    def test_category_destination_overrides_default_and_worker_processes_both(self):
        category_doc = self.pdf()["文書ID"]
        with patch.dict(SALE, {"売上伝票ID": "HO00000002"}):
            default_doc = self.pdf()["文書ID"]
        with self.session() as db:
            db.get(F文書内容, default_doc).文書分類ID = "その他"
            db.commit()
        change = {"文書分類ID": "売上伝票", "文書分類名": "売上伝票", "有効": True, "プリンター": "Sales"}
        body = {"依頼ID": "e"*32, "文書ID": category_doc, "プリンター": "Office", "確認先": "Sales"}
        sent = []
        allow_sales = Event()
        def send(command):
            sent.append(command[0])
            return command[0] + "-1"

        with patch.object(devices, "printers", return_value=["Office", "Sales"]), patch.object(
                devices, "print_command", side_effect=lambda printer, *_: [printer]), patch.object(
                devices, "spool", side_effect=send), patch.object(
                devices, "queue_idle", side_effect=lambda printer: printer == "Office" or allow_sales.is_set()):
            self.assertEqual(self.post("F文書分類/変更", change).status_code, 403)
            before = self.post("F文書印刷/更新確認").json()["data"]["最終更新日時"]
            self.assertEqual(self.post("F文書分類/変更", change, actor="admin").status_code, 200)
            self.assertGreater(self.post("F文書印刷/更新確認").json()["data"]["最終更新日時"], before)
            listed = {item["文書ID"]: item["分類プリンター"] for item in self.post("F文書印刷/PDF候補").json()["data"]}
            self.assertEqual(listed, {category_doc: "Sales", default_doc: None})
            self.assertEqual(self.post("F文書印刷/登録", {**body, "確認先": "Office"}).status_code, 409)
            with patch.object(devices, "printers", return_value=["Office"]):
                self.assertEqual(self.post("F文書印刷/登録", body).status_code, 422)
            self.assertEqual(self.post("F文書印刷/登録", body).json()["data"]["プリンター"], "Sales")
            self.assertEqual(self.post("F文書印刷/登録", {**body, "依頼ID": "f"*32, "文書ID": default_doc,
                                                    "確認先": "Office"}).json()["data"]["プリンター"], "Office")
            # 登録後に分類設定を解除しても待機中の送信先を書き換えない。
            cleared = self.post("F文書分類/変更", {**change, "プリンター": None}, actor="admin")
            self.assertIsNone(cleared.json()["data"]["プリンター"])
            self.assertEqual(self.post("F文書印刷/スレッド", {"操作": "開始", "プリンター": "Office"},
                                       actor="admin").status_code, 200)
            for _ in range(100):
                if sent:
                    break
                Event().wait(.02)
            self.assertEqual(sent, ["Office"])
            allow_sales.set()
            for _ in range(160):
                if len(sent) == 2:
                    break
                Event().wait(.02)
            self.assertEqual(sent, ["Office", "Sales"])
            self.printing.shutdown()

    def test_explicit_reprint_latest_only_and_never_duplicate(self):
        doc = self.pdf()["文書ID"]
        route = "F文書印刷/登録"
        body = {"依頼ID": "a"*32, "文書ID": doc, "プリンター": "Office"}
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(
                devices, "print_command", return_value=["fixture"]), patch.object(devices, "spool") as spool:
            spool.return_value = "123"
            self.assertEqual(self.post(route, body).status_code, 200)
            self.printing.process(*self.printing.claim())
            self.post("F文書内容/印刷確認", {"文書ID": doc})
            again = {**body, "依頼ID": "b"*32, "再印刷元ID": body["依頼ID"]}
            self.assertEqual(self.post(route, again).status_code, 200)
            self.assertEqual(self.post(route, again).status_code, 200)
            stale = {**again, "依頼ID": "c"*32}
            self.assertEqual(self.post(route, stale).status_code, 409)
            self.printing.process(*self.printing.claim())
            self.assertEqual(self.post(route, stale).status_code, 409)
            self.assertIsNone(self.printing.claim())
            self.assertEqual(spool.call_count, 2)

    def test_existing_print_jobs_preserve_destinations_when_reinitialized(self):
        row = self.pdf()
        body = {"依頼ID": "a"*32, "文書ID": row["文書ID"], "プリンター": "Office"}
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(devices, "print_command"):
            self.assertEqual(self.post("F文書印刷/登録", body).status_code, 200)
        for _ in range(2):
            initialize_filing(self.engine)
        with self.session() as db:
            self.assertIsNone(db.get(Category, "売上伝票").プリンター)
            job = db.get(jobs.F文書印刷, body["依頼ID"])
            self.assertEqual((job.プリンター, job.分類指定, job.状態), ("Office", False, "待機"))

    def test_confirmed_pdf_is_skipped_and_two_unprinted_wait_for_the_os(self):
        rows = []
        for number in range(1, 4):
            with patch.dict(SALE, {"売上伝票ID": f"HO{number:08d}"}):
                rows.append(self.pdf())
        occupied = Event()
        def spool_result(_):
            occupied.set()
            return "Office-103"
        with patch.object(devices, "printers", return_value=["Office"]), patch.object(
                devices, "print_command", return_value=["fixture"]), patch.object(
                devices, "spool", side_effect=spool_result) as spool, patch.object(
                devices, "queue_idle", side_effect=lambda _: not occupied.is_set()):
            keys = [dict(文書ID=row["文書ID"]) for row in rows]
            for i, key in enumerate(keys, 1):
                r = self.post("F文書印刷/登録", {**key, "プリンター": "Office", "依頼ID": str(i)*32})
                self.assertEqual(r.status_code, 200, r.text)
            confirmed = self.post("F文書内容/印刷確認", keys[0]).json()["data"]["印刷確認日時"]
            self.assertTrue(confirmed)
            self.assertEqual(self.post("F文書印刷/登録", {**keys[0], "プリンター": "Office", "依頼ID": "a"*32}).status_code, 409)
            self.assertEqual(self.post("F文書印刷/スレッド", {"操作": "開始", "プリンター": "Office"},
                                       actor="admin").json()["data"], "稼働中")
            self.assertTrue(occupied.wait(3))
            Event().wait(1.35)  # 1件目を渡した後もOSがビジーなら2件目を渡さない。
            spool.assert_called_once()
            current = self.post("F文書印刷/処理一覧").json()["data"]
            self.assertTrue(current["待機理由"])
            queued = {j["文書ID"]: j for j in current["items"]}
            self.assertEqual(queued[keys[0]["文書ID"]]["状態"], "対象外")
            self.assertEqual(queued[keys[0]["文書ID"]]["印刷確認日時"], confirmed)
            self.assertEqual(sum(j["状態"] == "待機" for j in queued.values()), 1)
            self.assertEqual(sum(j["状態"] == "スプーラー受付済み" for j in queued.values()), 1)
            self.assertEqual(sum(j["印刷確認日時"] is not None for j in queued.values()), 1)
            occupied.clear()
            self.assertTrue(occupied.wait(5))
            self.assertEqual(spool.call_count, 2)
            self.printing.stop()

    def test_admin_start_stop_does_not_claim_next_job(self):
        first = self.enqueue()
        with patch.dict(SALE, {"売上備考": "別の版"}):
            second = self.enqueue()
        started, finish = Event(), Event()
        self.addCleanup(finish.set)
        def render(_):
            started.set()
            if not finish.wait(4):
                raise AssertionError("test did not release")
            return PDF
        with patch.object(devices, "render", side_effect=render):
            self.assertEqual(self.post("F文書発行/スレッド", {"操作": "開始"}).status_code, 403)
            self.assertEqual(self.post("F文書発行/スレッド", {"操作": "開始"}, actor="admin").json()["data"], "稼働中")
            self.assertTrue(started.wait(3))
            self.assertEqual(self.post("F文書発行/スレッド", {"操作": "停止"}, actor="admin").json()["data"], "停止処理中")
            finish.set()
            self.issue.thread.join(3)
            self.assertEqual(self.issue.state(), "停止中")
        with self.session() as db:
            self.assertCountEqual([db.get(jobs.F文書発行, x["ID"]).状態 for x in (first, second)], ["発行済み", "待機"])
