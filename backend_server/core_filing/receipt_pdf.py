# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""受領したPDFを別プロセスで解析する。JavaScriptや添付ファイルは実行しない。"""
import base64
import io
import json
import sys

import pypdfium2 as pdfium


def convert(raw):
    doc = pdfium.PdfDocument(raw)
    try:
        if not len(doc):
            raise ValueError("empty document")
        # 先頭から最大10ページ。大きい抽出結果は末尾側の合計欄も残す。
        texts = []
        for n in range(min(len(doc), 10)):
            page = doc[n]
            textpage = page.get_textpage()
            try:
                text = textpage.get_text_range(0, min(6000, textpage.count_chars())).strip() if textpage.count_chars() else ""
                if text:
                    texts.append(text)
            finally:
                textpage.close()
                page.close()
        if texts:
            text = "\n".join(texts)
            return {"text": text if len(text) <= 16000 else text[:8000] + "\n【中略】\n" + text[-7900:]}
        page = doc[0]
        width, height = page.get_size()
        if min(width, height) <= 0:
            raise ValueError("invalid page")
        bitmap = page.render(scale=min(4, 2000 / max(width, height)), draw_annots=False)
        try:
            result = io.BytesIO()
            bitmap.to_pil().convert("RGB").save(result, format="JPEG", quality=86)
            return {"jpeg": base64.b64encode(result.getvalue()).decode("ascii")}
        finally:
            bitmap.close()
            page.close()
    finally:
        doc.close()


if __name__ == "__main__":
    output = convert(sys.stdin.buffer.read(10 * 1024 * 1024 + 1))
    sys.stdout.buffer.write(json.dumps(output, ensure_ascii=False).encode("utf-8"))
