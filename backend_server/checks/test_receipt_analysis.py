# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import asyncio
import base64
import io
import json
from types import SimpleNamespace
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from sqlalchemy.orm import Session
from database import _engine
from core_models.F文書内容 import initialize_filing, get_filing_db
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient
from PIL import Image

import deps
from core_filing import receipt
from core_router import F文書内容


class ReceiptAnalysisTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(F文書内容.router)
        tmp = self.enterContext(TemporaryDirectory())
        engine = _engine(str(Path(tmp) / "files_v20261214.db"))
        self.addCleanup(engine.dispose)
        initialize_filing(engine)
        def db():
            with Session(engine) as session:
                yield session
        app.dependency_overrides[get_filing_db] = db
        def user(request: Request):
            if request.headers.get("Authorization") != "Bearer synthetic":
                raise HTTPException(401)
            return SimpleNamespace(利用者ID="owner", 有効=True)
        app.dependency_overrides[deps.get_現在利用者] = user
        self.client = self.enterContext(TestClient(app))
        self.config = {"CHAT_AI_NAME": "freeai_chat", "CHAT_FREEAI_MODEL": "mock", "PORT_TOOLS": 8095}
        self.catalog = {
            "freeai_chat": {"auto": "自動", "mock": "既定"},
            "openrt_chat": {"vendor/vision": "画像モデル"},
            "google_agy": {"text-model": "テキスト専用"},
        }
        app.conf = SimpleNamespace(json=self.config, models=SimpleNamespace(get_chat_models=lambda: self.catalog))
        self.model = self.enterContext(patch.object(receipt, "ask_chat", new_callable=AsyncMock))
        self.model.return_value = '{"文書分類ID":"納品書","文書日付":"2026-12-10","取引先名":"サンプル商店","金額":null}'
        self.headers = {"Authorization": "Bearer synthetic"}

    def post(self, raw, fmt="text", name="freeai_chat/mock", authenticated=True):
        return self.client.post("/core/F文書内容/AI解析",
                                json={"形式": fmt, "ファイル内容": base64.b64encode(raw).decode(), "モデル": name},
                                headers=self.headers if authenticated else {})

    def test_text_candidates_no_missing_amount_guess(self):
        r = self.post("納品書\nサンプル商店\n2026/12/10".encode("cp932"))
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["data"], {"文書分類ID":"納品書","文書日付":"2026-12-10","取引先名":"サンプル商店","伝票番号":None,"金額":None,"タイトル":None,"備考":None})
        self.assertEqual(self.model.call_args.args[:3], ("freeai_chat/mock", 8095, {"text": "納品書\nサンプル商店\n2026/12/10"}))

    def test_no_send_when_invalid_or_provider_changed(self):
        self.assertEqual(self.post(b"text", authenticated=False).status_code, 401)
        self.assertEqual(self.post(b"text", name="other").status_code, 409)
        self.assertEqual(self.post(b"bad", fmt="pdf").status_code, 422)
        self.assertEqual(self.post(b"bad", fmt="jpeg").status_code, 422)
        self.model.assert_not_called()

    def test_model_choices_and_exact_provider_route(self):
        settings = self.client.post("/core/F文書内容/解析設定", headers=self.headers).json()["data"]
        self.assertEqual(settings, {"既定プロバイダ":"freeai_chat", "モデル":"freeai_chat/mock", "プロバイダ":{
            "freeai_chat":{"mock":"既定"}, "openrt_chat":{"vendor/vision":"画像モデル"}}})
        result = self.post(b"test", name="openrt_chat/vendor/vision")
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(self.model.call_args.args[:2], ("openrt_chat/vendor/vision", 8095))
        self.model.reset_mock()
        self.catalog["openrt_chat"].clear()
        self.assertEqual(self.post(b"test", name="openrt_chat/vendor/vision").status_code, 409)
        self.assertEqual(self.post(b"test", name="freeai_chat/auto").status_code, 409)
        self.assertEqual(self.post(b"test", name="google_agy/text-model").status_code, 409)
        self.model.assert_not_called()

    def test_chat_configuration_sets_initial_selection_without_fallback(self):
        self.config.update(CHAT_AI_NAME="openrt_chat", CHAT_OPENRT_MODEL="vendor/vision,high")
        endpoint = "/core/F文書内容/解析設定"
        data = self.client.post(endpoint, headers=self.headers).json()["data"]
        self.assertEqual((data["既定プロバイダ"], data["モデル"]), ("openrt_chat", "openrt_chat/vendor/vision"))
        self.config["CHAT_OPENRT_MODEL"] = "auto"
        data = self.client.post(endpoint, headers=self.headers).json()["data"]
        self.assertEqual((data["既定プロバイダ"], data["モデル"]), ("openrt_chat", None))
        self.config["CHAT_AI_NAME"] = "google_agy"
        data = self.client.post(endpoint, headers=self.headers).json()["data"]
        self.assertEqual((data["既定プロバイダ"], data["モデル"]), (None, None))

    def test_formatted_yen_amount_maps_to_integer(self):
        for sent, expected in [(34500, 34500), ("￥３７，９５０円", 37950), ("0円", 0), (None, None)]:
            with self.subTest(sent=sent):
                self.model.return_value = json.dumps({"金額": sent})
                response = self.post(b"test")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["data"]["金額"], expected)
        for sent in ["34,50円", "-10円", "10.50円", "$123", "単価115円", "1000000000000円", True]:
            with self.subTest(invalid=sent):
                self.model.return_value = json.dumps({"金額": sent})
                self.assertEqual(self.post(b"test").status_code, 502)

    def test_scanned_pdf_becomes_jpeg(self):
        f = io.BytesIO()
        Image.new("RGB", (40, 60), "white").save(f, "PDF")
        result = self.post(f.getvalue(), fmt="pdf")
        self.assertEqual(result.status_code, 200, result.text)
        encoded = self.model.call_args.args[2]["jpeg"]
        receipt.check_image(encoded)

    def test_vendor_pdf_extracts_real_text_without_sending_the_original(self):
        stream = b"BT /F1 14 Tf 30 100 Td (DELIVERY NOTE / TOTAL 1250) Tj ET"
        objects = [b"<< /Type /Catalog /Pages 2 0 R >>",
                   b"<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
                   b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
                   b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
                   b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
        pdf = bytearray(b"%PDF-1.4\n")
        offsets = []
        for i, obj in enumerate(objects, 1):
            offsets.append(len(pdf))
            pdf.extend(f"{i} 0 obj\n".encode() + obj + b"\nendobj\n")
        xref = len(pdf)
        pdf.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode())
        for offset in offsets:
            pdf.extend(f"{offset:010d} 00000 n \n".encode())
        pdf.extend(f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
        result = self.post(pdf, fmt="pdf")
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(self.model.call_args.args[2], {"text": "DELIVERY NOTE / TOTAL 1250"})

    def test_title_and_notes_are_returned_without_registering(self):
        self.model.return_value = '{"タイトル":"試験納品書","備考":"試験の摘要","金額":0}'
        result = self.post(b"test")
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["data"]["タイトル"], "試験納品書")
        self.assertEqual(result.json()["data"]["備考"], "試験の摘要")
        self.assertEqual(result.json()["data"]["金額"], 0)

    def test_invalid_response_and_zero_amount(self):
        self.model.return_value = '{"文書日付":"2026-02-31","金額":"123"}'
        self.assertEqual(self.post(b"test").status_code, 502)
        self.model.return_value = '```json\n{"金額":0}\n```'
        self.assertEqual(self.post(b"test").json()["data"]["金額"], 0)


class ReceiptPromptTests(unittest.TestCase):
    def test_request_asks_for_grand_total_and_line_amounts(self):
        def mock(request):
            self.assertEqual(str(request.url), "http://127.0.0.1:8095/aidiy_chat_completions/v1/chat/completions")
            instructions, invoice = json.loads(request.content)["messages"]
            self.assertEqual(instructions["role"], "system")
            for term in ["合計金額", "伝票税込金額", "全明細", "金額」列", "税込総額を優先", "読めない"]:
                self.assertIn(term, instructions["content"])
            self.assertIn("金額 34,500", invoice["content"])
            return httpx.Response(200, json={"choices": [{"message": {"content": '{"金額":34500}'}}]})

        client_class = httpx.AsyncClient
        with patch.object(receipt.httpx, "AsyncClient",
                          new=lambda **kwargs: client_class(transport=httpx.MockTransport(mock), **kwargs)):
            actual = asyncio.run(receipt.ask_chat(
                "freeai_chat/mock", 8095, {"text": "商品売上伝票：金額 34,500"}, [],
            ))
        self.assertEqual(json.loads(actual)["金額"], 34500)
