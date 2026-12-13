# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""backend_server で python -m checks.sales_web。Core・Apps・文書・署名鍵は一時領域のみ。"""
import hashlib
import argparse
from pathlib import Path
import socket
import subprocess
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

from fastapi import FastAPI
import pypdfium2 as pdfium
from sqlalchemy.orm import sessionmaker
import uvicorn

import auth
import database
from auth_keyring import CoreKeyring
from core_crud.C採番 import init_C採番_data
from core_crud.utils import create_audit_fields
from core_models import C利用者
from core_models.F文書内容 import F文書内容, F文書印刷確認, get_filing_db, initialize_filing
from core_router import auth as login, F文書内容 as documents, F文書処理
from core_filing import jobs, devices
from apps_router import M税率, M商品, M取引先, T商品売上, V商品売上


class SalesWeb(unittest.TestCase):
    evidence = None
    camera = False
    manual_print = False

    def check_printed_pdf(self, root):
        from PIL import ImageChops

        def ink(image):
            return sum((255 - i) * n for i, n in enumerate(image.histogram()))

        with pdfium.PdfDocument(root / "download.pdf") as source, pdfium.PdfDocument(root / "printed.pdf") as output:
            self.assertGreater(len(source), 0)
            self.assertEqual(len(source), len(output))
            for expected, actual in zip(source, output):
                a = expected.render(scale=0.8).to_pil().convert("L")
                b = actual.render(scale=0.8).to_pil().convert("L")
                for x, y in zip(a.size, b.size):
                    self.assertLessEqual(abs(x - y), 2)
                self.assertGreater(ink(a), 100000)
                diff = ImageChops.difference(a, b.resize(a.size))
                # 白い余白を分母に含めず、文字・罫線の欠落を検出する。
                ratio = sum(i * n for i, n in enumerate(diff.histogram())) / ink(a)
                print(f"F-701 原本と印刷結果の濃度差 / 原本濃度 = {ratio:.4f}")
                self.assertLess(ratio, 0.12)

    def test_tax_and_sales(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        core, apps, filing = [database._engine(str(root / (name + ".db"))) for name in ("core", "apps", "filing")]
        for engine in (core, apps, filing):
            self.addCleanup(engine.dispose)
        self.enterContext(patch.multiple(database, engine=core, apps_engine=apps,
                          SessionLocal=sessionmaker(core, autoflush=False), AppsSessionLocal=sessionmaker(apps, autoflush=False)))
        self.enterContext(patch.object(auth, "_keyring", CoreKeyring(root)))
        auth.get_keyring().initialize()
        database.initialize_core_tables()
        database.initialize_apps_tables()
        with database.SessionLocal() as db:
            init_C採番_data(db)
            for name, role in (("writer", "1"), ("reader", "2")):
                db.add(C利用者(利用者ID=name, 利用者名=name, 権限ID=role, パスワード="training-only", **create_audit_fields()))
            db.commit()
        self.enterContext(patch.object(documents, "原本ルート", return_value=root / "files"))
        initialize_filing(filing)
        sessions = sessionmaker(filing)
        issue = jobs.Worker(jobs.F文書発行, sessions)
        self.addCleanup(issue.shutdown)
        workers = {"F文書発行": issue}
        if self.manual_print:
            workers["F文書印刷"] = jobs.Worker(jobs.F文書印刷, sessions)
            self.addCleanup(workers["F文書印刷"].shutdown)
        self.enterContext(patch.dict(F文書処理.workers, workers, clear=True))

        def db_files():
            with sessions() as db:
                yield db

        app = FastAPI()
        app.get("/test-scope")(lambda: "sales-web-temporary")
        app.dependency_overrides[get_filing_db] = db_files
        for router in (login.router, M税率.区分ルーター, M税率.設定ルーター, M商品.router, M取引先.router,
                       T商品売上.router, V商品売上.router, F文書処理.router, documents.router):
            app.include_router(router)
        sock = self.enterContext(socket.socket())
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, access_log=False, log_level="error"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(200):
                if server.started:
                    break
                time.sleep(0.05)
            self.assertTrue(server.started)
            with patch.object(devices, "spool") as spool:
                issue.start()
                try:
                    subprocess.run(["node", "checks/sales-web.mjs", str(sock.getsockname()[1]), str(root / "download.pdf"),
                                    *(["--camera"] if self.camera else []),
                                    *(["--manual-print"] if self.manual_print else [])],
                                   cwd=Path(__file__).resolve().parents[2] / "frontend_web", check=True, timeout=360)
                finally:
                    issue.shutdown()
                spool.assert_not_called()
        finally:
            server.should_exit = True
            thread.join(10)
        with sessions() as db:
            if self.camera:
                photo = db.query(F文書内容).filter_by(ファイル名="camera-test.jpg").one()
                self.assertEqual(photo.利用者ID, "writer")
                image = documents.原本パス(photo.相対パス).read_bytes()
                self.assertEqual(hashlib.sha256(image).hexdigest(), photo.SHA256)
                print("F-303 一時DBの記録と保存原本のSHA-256一致")
            row = db.query(jobs.F文書発行).one()
            self.assertEqual(row.状態, "発行済み")
            self.assertEqual(row.利用者ID, "writer")
            doc = db.get(F文書内容, row.文書ID)
            if self.manual_print:
                confirmed = db.get(F文書印刷確認, doc.文書ID)
                self.assertIsNotNone(confirmed)
                self.assertIsNotNone(confirmed.確認日時)
                self.assertEqual(db.query(jobs.F文書印刷).count(), 0)
                self.check_printed_pdf(root)
            self.assertEqual(doc.金額, 223)
            pdf = documents.原本パス(doc.相対パス).read_bytes()
            self.assertEqual(hashlib.sha256(pdf).hexdigest(), doc.SHA256)
            self.assertEqual(hashlib.sha256((root / "download.pdf").read_bytes()).hexdigest(), doc.SHA256)
            if self.evidence:
                with self.evidence.open("xb") as file:
                    file.write(pdf)
            with pdfium.PdfDocument(pdf) as document:
                text = "".join(page.get_textpage().get_text_bounded() for page in document)
            compact = "".join(text.split()).replace("：", ":")
            for value in (row.伝票ID, "追加品", "軽減品", "伝票税抜金額:200", "税額合計:23", "伝票税込金額:223",
                          "売上日:2026-12-10", "追加区分0.150010015", "軽減(食品等)0.08001008"):
                self.assertIn(value, compact)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--evidence-pdf", type=Path)
    parser.add_argument("--manual-print", action="store_true", help="ChromeのPDF保存を使いF-701を検証")
    parser.add_argument("--camera", action="store_true", help="実カメラから1枚撮影し、一時領域で登録と取得を確認")
    options, rest = parser.parse_known_args()
    SalesWeb.camera = options.camera
    SalesWeb.manual_print = options.manual_print
    SalesWeb.evidence = options.evidence_pdf
    unittest.main(argv=[__file__, *rest])
