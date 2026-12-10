# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""売上伝票の保存内容をHTMLへ固定する。外部アセットは使わない。"""
from html import escape


def 伝票HTML(data, partner):
    def t(v):
        return escape(str(v)) if v is not None else ""

    details = "".join(
        "<tr>" + "".join(f"<td>{t(v)}</td>" for v in (
            item["明細SEQ"], item["商品名"] or item["商品ID"], item["売上数量"], item["単位"],
            item["単価"], item["金額"], item["明細備考"])) + "</tr>"
        for item in data["明細一覧"]
    )
    tax = data["税額"]
    tax_details = "".join(
        f'<tr><td>{t(row["税率区分名"])}</td><td>{t(row["税率"])}</td>'
        f'<td>{t(row["税抜金額"])}</td><td>{t(row["税額"])}</td></tr>'
        for row in tax["明細"]
    )
    return f"""<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>商品売上伝票</title><style>
@page {{ size:A4; margin:15mm; }} body {{font:11pt "Yu Gothic","Meiryo","Noto Sans CJK JP",sans-serif;color:#1e293b;}}
h1 {{text-align:center;letter-spacing:.16em;}} table {{border-collapse:collapse;width:100%;}}
thead {{display:table-header-group;}} tr {{break-inside:avoid;}}
th,td {{border:1px solid #a0aec0;padding:5px;overflow-wrap:anywhere;}} th {{background:#e4eef7;}}
table.tax {{width:65%;margin-left:auto;}} .sum {{text-align:right;}} .text {{white-space:pre-wrap;}}
</style></head><body>
<h1>商品売上伝票</h1><p>伝票番号：{t(data["売上伝票ID"])}　売上日：{t(data["売上日"])}</p>
<p>取引先：{t(partner)}</p><p class="text">{t(data["売上備考"])}</p>
<table><thead><tr><th>行</th><th>商品</th><th>数量</th><th>単位</th><th>単価</th><th>金額</th><th>備考</th></tr></thead>
<tbody>{details}</tbody></table>
<p class="sum">伝票税抜金額：{t(tax["伝票税抜金額"])} 円</p>
<table class="tax"><thead><tr><th>税率区分</th><th>税率（比率）</th><th>税抜金額</th><th>税額</th></tr></thead>
<tbody>{tax_details}</tbody></table>
<p class="sum">税額合計：{t(tax["伝票税額合計"])} 円</p>
<h2 class="sum">伝票税込金額：{t(tax["伝票税込金額"])} 円</h2>
</body></html>"""
