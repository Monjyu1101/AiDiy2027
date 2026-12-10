# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from decimal import Decimal
from apps_schema.伝票金額 import 伝票単価
from apps_schema.M税率 import 区分ID
from typing import Annotated, Optional

from pydantic import BaseModel, BeforeValidator, Field, model_validator

最大整数 = 9_007_199_254_740_991


def _空欄をゼロ(値):
    return Decimal("0.00") if 値 is None or isinstance(値, str) and not 値.strip() else 値


円価格 = Annotated[伝票単価, BeforeValidator(_空欄をゼロ)]
入数値 = Annotated[int, Field(gt=0, le=最大整数)]
換算整数 = Annotated[int, Field(strict=True, gt=0, le=最大整数)]

# --- 商品 (M商品) ---

class M商品Base(BaseModel):
    商品名: str
    単位: str
    税率区分ID: 区分ID = 1
    売上単価: 円価格 = Decimal("0.00")
    入数: 入数値 = 1
    入数単位: Optional[str] = ""
    入数単価: 円価格 = Decimal("0.00")
    換算単位: Optional[str] = None
    換算分子: 換算整数 = 1
    換算分母: 換算整数 = 1
    仕入単価: 円価格 = Decimal("0.00")
    商品分類ID: str
    商品備考: Optional[str] = None
    有効: bool = True


class M商品Create(M商品Base):
    商品ID: str

    @model_validator(mode="after")
    def 入数単位を補完(self):
        self.入数単位 = (self.入数単位 or "").strip() or self.単位
        self.換算単位 = (self.換算単位 or "").strip() or self.単位
        return self


class M商品Update(BaseModel):
    商品ID: str
    商品名: Optional[str] = None
    単位: Optional[str] = None
    税率区分ID: 区分ID = 1
    売上単価: 円価格 = Decimal("0.00")
    入数: 入数値 = 1
    入数単位: Optional[str] = None
    入数単価: 円価格 = Decimal("0.00")
    換算単位: Optional[str] = None
    換算分子: 換算整数 = 1
    換算分母: 換算整数 = 1
    仕入単価: 円価格 = Decimal("0.00")
    商品分類ID: Optional[str] = None
    商品備考: Optional[str] = None
    有効: Optional[bool] = None


class M商品Delete(BaseModel):
    商品ID: str


class M商品Get(BaseModel):
    商品ID: str


class M商品(M商品Base):
    税率区分ID: 区分ID
    商品ID: str
    入数単位: str
    換算単位: str
    有効: bool
    登録日時: str
    登録利用者ID: str
    登録利用者名: Optional[str]
    登録端末ID: str
    更新日時: str
    更新利用者ID: str
    更新利用者名: Optional[str]
    更新端末ID: str

    class Config:
        from_attributes = True
