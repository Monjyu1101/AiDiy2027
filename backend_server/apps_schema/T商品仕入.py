# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from decimal import Decimal
from pydantic import BaseModel, Field
from apps_schema.M商品 import 換算整数, 入数値
from apps_schema.T商品税額 import 伝票税額
from apps_schema.伝票金額 import 伝票単価, 手入力金額
from typing import Optional, List

# --- 商品仕入 (T商品仕入) ---

class T商品仕入明細Base(BaseModel):
    明細SEQ: int = Field(gt=0)
    商品ID: str
    元明細SEQ: Optional[int] = Field(default=None, gt=0)
    仕入数量: 入数値
    換算数量: Optional[入数値] = None
    単価: 伝票単価 = Decimal("0.00")
    金額: Optional[手入力金額] = None
    明細備考: Optional[str] = None

class T商品仕入明細(T商品仕入明細Base):
    金額: str
    税率区分ID: int
    商品名: Optional[str] = None
    単位: str
    換算分子: 換算整数
    換算分母: 換算整数
    換算数量: 入数値
    換算単位: str


T商品仕入保存明細一覧 = List[T商品仕入明細Base]


class T商品仕入Base(BaseModel):
    仕入日: str
    取引先ID: Optional[str] = None
    仕入備考: Optional[str] = None
    有効: bool = True
    明細一覧: T商品仕入保存明細一覧 = Field(default_factory=list)


class T商品仕入Create(T商品仕入Base):
    仕入伝票ID: Optional[str] = None  # 自動採番の場合は省略可能


class T商品仕入Update(BaseModel):
    仕入日: Optional[str] = None
    取引先ID: Optional[str] = None
    仕入備考: Optional[str] = None
    有効: Optional[bool] = None
    明細一覧: Optional[T商品仕入保存明細一覧] = None


class T商品仕入Delete(BaseModel):
    仕入伝票ID: str


class T商品仕入Get(BaseModel):
    仕入伝票ID: str


class T商品仕入(T商品仕入Base):
    非課税取引先: bool
    税額: 伝票税額
    仕入伝票ID: str
    仕入商品件数: int = 0
    合計仕入数量: int = 0
    合計金額: str = "0"
    明細一覧: List[T商品仕入明細] = Field(default_factory=list)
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
