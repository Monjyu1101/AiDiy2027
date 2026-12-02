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

from pydantic import Field

# 金額は SQLite で 1/100 の整数、API では小数2桁の文字列として扱う。
伝票単価 = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
最大明細金額 = 9_999_999_999_999_999
伝票金額 = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=2)]


def 最小単位(値: Decimal) -> int:
    return int(値 * 100)


def 金額文字列(値: int) -> str:
    整数, 端数 = divmod(値, 100)
    return f"{整数}.{端数:02d}"


def 伝票合計の検証(明細一覧):
    if sum(明細.金額最小単位() for 明細 in 明細一覧) > 9_223_372_036_854_775_807:
        raise ValueError("伝票の合計金額が上限を超えています。")
    return 明細一覧
