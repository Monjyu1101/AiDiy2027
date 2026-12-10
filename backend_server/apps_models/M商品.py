# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from sqlalchemy import Column, BigInteger, Boolean, ForeignKey, Integer, Numeric, Text
from database import AppsBase as Base


class M商品(Base):
    __tablename__ = "M商品"

    商品ID = Column(Text, primary_key=True)
    商品名 = Column(Text, nullable=False)
    単位 = Column(Text, nullable=False)
    税率区分ID = Column(Integer, ForeignKey("M税率区分.税率区分ID"), nullable=False, default=1, server_default="1")
    売上単価 = Column(Numeric(14, 2), nullable=False, default=0)
    入数 = Column(BigInteger, nullable=False, default=1)
    入数単位 = Column(Text, nullable=False)
    入数単価 = Column(Numeric(14, 2), nullable=False, default=0)
    換算単位 = Column(Text, nullable=False)
    換算分子 = Column(BigInteger, nullable=False, default=1)
    換算分母 = Column(BigInteger, nullable=False, default=1)
    仕入単価 = Column(Numeric(14, 2), nullable=False, default=0)
    商品分類ID = Column(Text, nullable=False)
    商品備考 = Column(Text)
    有効 = Column(Boolean, nullable=False, default=True)
    登録日時 = Column(Text, nullable=False)
    登録利用者ID = Column(Text, nullable=False)
    登録利用者名 = Column(Text)
    登録端末ID = Column(Text, nullable=False)
    更新日時 = Column(Text, nullable=False)
    更新利用者ID = Column(Text, nullable=False)
    更新利用者名 = Column(Text)
    更新端末ID = Column(Text, nullable=False)
