# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from decimal import Decimal
from pydantic import AfterValidator, BaseModel, Field, model_validator
from apps_schema.T商品税額 import 伝票税額
from apps_schema.伝票金額 import 伝票単価, 手入力金額, 円金額, 最小単位, 最大明細金額, 伝票合計の検証
from typing import Annotated, Optional, List

# --- 商品売上 (T商品売上) ---

class T商品売上明細Base(BaseModel):
    明細SEQ: int = Field(gt=0)
    元明細SEQ: Optional[int] = Field(default=None, gt=0)
    商品ID: str
    売上数量: int = Field(gt=0, le=9_007_199_254_740_991)
    単価: 伝票単価 = Decimal("0.00")
    金額: Optional[手入力金額] = None
    明細備考: Optional[str] = None

    def 円金額(self) -> int:
        return 円金額(self.売上数量, 最小単位(self.単価), self.金額)

    @model_validator(mode="after")
    def 明細金額を検証(self):
        if self.円金額() > 最大明細金額:
            raise ValueError("明細金額が上限（99,999,999,999,999円）を超えています。")
        return self


class T商品売上明細(BaseModel):
    明細SEQ: int
    商品ID: str
    売上数量: int
    単価: 伝票単価
    金額: str
    税率区分ID: int
    明細備考: Optional[str] = None
    商品名: Optional[str] = None
    単位: Optional[str] = None


T商品売上保存明細一覧 = Annotated[List[T商品売上明細Base], AfterValidator(伝票合計の検証)]


class T商品売上Base(BaseModel):
    売上日: str
    取引先ID: Optional[str] = None
    売上備考: Optional[str] = None
    有効: bool = True
    明細一覧: T商品売上保存明細一覧 = Field(default_factory=list)


class T商品売上Create(T商品売上Base):
    売上伝票ID: Optional[str] = None  # 自動採番の場合は省略可能


class T商品売上Update(BaseModel):
    売上日: Optional[str] = None
    取引先ID: Optional[str] = None
    売上備考: Optional[str] = None
    有効: Optional[bool] = None
    明細一覧: Optional[T商品売上保存明細一覧] = None


class T商品売上Delete(BaseModel):
    売上伝票ID: str


class T商品売上Get(BaseModel):
    売上伝票ID: str


class T商品売上(T商品売上Base):
    非課税取引先: bool
    税額: 伝票税額
    売上伝票ID: str
    売上商品件数: int = 0
    合計売上数量: int = 0
    合計金額: str = "0"
    明細一覧: List[T商品売上明細] = Field(default_factory=list)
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
