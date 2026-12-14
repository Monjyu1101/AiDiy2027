# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""売上伝票の保存内容をHTMLへ固定する。外部アセットは使わない。"""
from dataclasses import dataclass
from decimal import Decimal
from html import escape

from .paper import 既定用紙サイズ, 用紙


@dataclass(frozen=True)
class 宛名:
    名前: str = ""
    郵便番号: str = ""
    住所: str = ""
    電話番号: str = ""
    FAX番号: str = ""
    インボイス登録番号: str = ""


def t(value):
    return escape(str(value)) if value is not None else ""


def _css文字列(value):
    # CSS文字列の中からstyle要素を閉じられない形にする。
    return '"' + "".join(f"\\{ord(c):x} " for c in value) + '"'


def _金額(value, places=0):
    return format(Decimal(str(value)), f",.{places}f")


def _連絡先(label, value):
    return f"<span>{label}:{t(value)}</span>" if value else ""


def _登録番号行(value):
    return f'<div class="line">登録番号：{t(value)}</div>' if value else ""


def 伝票HTML(data, 宛先: 宛名, 発行元: 宛名):
    幅, 高さ, _, _ = 用紙[既定用紙サイズ]
    details = "".join(
        "<tr>" + "".join(f"<td>{t(v)}</td>" for v in (
            row["明細SEQ"], row["商品名"] or row["商品ID"], row["売上数量"], row["単位"],
            _金額(row["単価"], 2), _金額(row["金額"]), row["明細備考"])) + "</tr>"
        for row in data["明細一覧"]
    )
    tax = data["税額"]
    tax_rows = []
    for row in tax["明細"]:
        rate = format(Decimal(str(row["税率"])) * 100, "f")
        if "." in rate:
            rate = rate.rstrip("0").rstrip(".")
        name = row["税率区分名"]
        label = f"{rate}% 消費税額" + (f"（{name}）" if name else "")
        tax_rows.append(f'<div class="total-row"><span>{t(label)}</span><span>{_金額(row["税額"])} 円</span></div>')
    number = _css文字列("伝票番号 " + data["売上伝票ID"] + "　")
    fax = f"@top-left {{content:{_css文字列('FAX:' + 宛先.FAX番号)};}}" if 宛先.FAX番号 else ""
    return f"""<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>商品売上伝票</title><style>
@page {{size:{幅}mm {高さ}mm;margin:19mm 12mm 13mm;
  {fax}
  @top-right {{content:{number} counter(page) "/" counter(pages);}}
}}
* {{box-sizing:border-box;}}
body {{margin:0;min-height:{高さ - 34}mm;display:flex;flex-direction:column;
  font:10pt/1.45 "Yu Gothic","Meiryo","Noto Sans CJK JP",sans-serif;color:#17202a;}}
.heading {{break-after:avoid;}}
h1 {{margin:0 0 1mm;text-align:center;letter-spacing:.15em;font-size:18pt;}}
.date {{margin:0;text-align:right;}}
.contacts {{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 7mm;
  margin-top:3mm;break-inside:avoid;}}
.party {{display:grid;grid-row:1 / 4;grid-template-rows:subgrid;min-width:0;overflow-wrap:anywhere;}}
.recipient {{grid-column:1;}}
.issuer {{grid-column:2;border-left:1px solid #a1a8ae;padding-left:6mm;}}
.address {{white-space:pre-wrap;}}
.before-name {{padding-bottom:3mm;}}
.name {{display:flex;align-items:flex-end;font-size:13pt;font-weight:bold;
  padding-bottom:1mm;border-bottom:3px double #34404a;}}
.line {{margin-top:1mm;}}
.line span {{display:inline-block;max-width:100%;}}
.line span + span {{margin-left:3mm;}}
.items-heading {{margin:4mm 0 1mm;font-size:12pt;break-after:avoid;}}
.notes {{white-space:pre-wrap;overflow-wrap:anywhere;margin:1mm 0 2mm;}}
.details {{border-collapse:collapse;width:100%;table-layout:fixed;}}
thead {{display:table-header-group;}} tr {{break-inside:avoid;}}
th,td {{border:1px solid #87919a;padding:1.2mm;overflow-wrap:anywhere;}}
th {{background:#e9eef3;print-color-adjust:exact;}}
td:nth-child(1),td:nth-child(4) {{text-align:center;}}
td:nth-child(3),td:nth-child(5),td:nth-child(6) {{text-align:right;}}
td:nth-child(7) {{white-space:pre-wrap;}}
.totals {{width:min(100%,86mm);align-self:flex-end;margin-top:auto;padding-top:4mm;break-inside:avoid;}}
.total-row {{display:flex;justify-content:space-between;gap:2mm;padding:1mm 0;}}
.tax {{border-block:1px solid #34404a;}}
.grand {{font-weight:bold;font-size:12pt;border-bottom:3px double #34404a;}}
</style></head><body>
<header class="heading"><h1>商品売上伝票</h1><p class="date">売上日：{t(data["売上日"])}</p></header>
<div class="contacts">
<section class="party recipient" aria-label="宛先">
<div class="before-name"><div>{t(宛先.郵便番号)}</div><div class="address">{t(宛先.住所)}</div></div>
<div class="name"><span>{t(宛先.名前)}{" 御中" if 宛先.名前 else ""}</span></div>
<div><div class="line">{_連絡先("TEL", 宛先.電話番号)}</div>
{_登録番号行(宛先.インボイス登録番号)}</div>
</section>
<section class="party issuer" aria-label="発行元">
<div aria-hidden="true"></div>
<div class="name"><span>{t(発行元.名前)}</span></div>
<div><div class="address line">{t("　".join(filter(None, (発行元.郵便番号, 発行元.住所))))}</div>
<div class="line">{_連絡先("TEL", 発行元.電話番号)}{_連絡先("FAX", 発行元.FAX番号)}</div>
{_登録番号行(発行元.インボイス登録番号)}</div>
</section>
</div>
<p class="notes">{t(data["売上備考"])}</p>
<h2 class="items-heading">商品明細</h2>
<table class="details"><colgroup><col style="width:6%"><col style="width:25%"><col style="width:10%">
<col style="width:8%"><col style="width:15%"><col style="width:17%"><col style="width:19%"></colgroup>
<thead><tr><th>行</th><th>商品</th><th>数量</th><th>単位</th><th>単価</th><th>金額</th><th>備考</th></tr></thead>
<tbody>{details}</tbody></table>
<section class="totals">
<div class="total-row"><span>明細合計金額：</span><span>{_金額(tax["伝票税抜金額"])} 円</span></div>
<div class="tax">{"".join(tax_rows)}</div>
<div class="total-row grand"><span>伝票税込金額：</span><span>{_金額(tax["伝票税込金額"])} 円</span></div>
</section>
</body></html>"""
