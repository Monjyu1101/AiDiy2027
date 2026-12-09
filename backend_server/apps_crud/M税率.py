# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date
from decimal import Decimal

from apps_models.M税率 import M税率区分, M税率設定
from apps_crud.utils import create_audit_fields

初期区分 = ((1, "標準(一般)"), (2, "軽減(食品等)"), (9, "非課税(国外取引等)"))
# 地方消費税を含む。軽減税率の導入前は区分2にも通常の税率をセットする。
初期税率 = (
    (date(1989, 4, 1), "0.03", "0.03"),
    (date(1997, 4, 1), "0.05", "0.05"),
    (date(2014, 4, 1), "0.08", "0.08"),
    (date(2019, 10, 1), "0.10", "0.08"),
)


def 監査値(利用者ID, 利用者名, *, 新規=False):
    return create_audit_fields({"利用者ID": 利用者ID, "利用者名": 利用者名}, is_update=not 新規)


def 初期税率を投入(conn, *, 区分作成, 設定作成):
    """新規テーブルだけを初期化し、既存の設定・削除内容には触れない。"""
    audit = 監査値("system", "system", 新規=True)
    if 区分作成:
        conn.execute(M税率区分.__table__.insert(), [
            dict(税率区分ID=key, 税率区分名=name, **audit) for key, name in 初期区分
        ])
    if 設定作成:
        conn.execute(M税率設定.__table__.insert(), [
            dict(税率適用日付=day, 税率区分ID=key, 税率=Decimal(rate), **audit)
            for day, standard, reduced in 初期税率
            for key, rate in ((1, standard), (2, reduced), (9, "0"))
        ])
