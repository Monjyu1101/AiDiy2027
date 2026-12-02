# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from decimal import Decimal
from typing import Annotated

from pydantic import Field, PlainSerializer

# 単価は小数2桁、金額は整数円。計算は単価を 1/100 円の整数に変換して行う。
伝票単価 = Annotated[
    Decimal, Field(ge=0, max_digits=14, decimal_places=2),
    PlainSerializer(lambda 値: format(値, ".2f"), return_type=str, when_used="json"),
]
最大明細金額 = 99_999_999_999_999
最大合計金額 = 9_223_372_036_854_775_807
手入力金額 = Annotated[Decimal, Field(ge=0, lt=最大明細金額 + 1)]


def 最小単位(値: Decimal) -> int:
    return int(値 * 100)


def 単価文字列(値: Decimal | int | float) -> str:
    return format(Decimal(str(値)), ".2f")


def 円金額(数量: int, 単価: int, 手入力: Decimal | None) -> int:
    return int(手入力) if 手入力 is not None else 数量 * 単価 // 100


def 伝票合計の検証(明細一覧):
    if sum(明細.円金額() for 明細 in 明細一覧) > 最大合計金額:
        raise ValueError("伝票の合計金額が上限を超えています。")
    return 明細一覧
