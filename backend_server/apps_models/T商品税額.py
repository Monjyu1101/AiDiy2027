# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import BigInteger, Column, ForeignKey, Integer, Numeric, Text

from audit_columns import 保守項目
from database import AppsBase


class 伝票税額明細項目(保守項目):
    税率区分ID = Column(Integer, ForeignKey("M税率区分.税率区分ID"), primary_key=True)
    税率 = Column(Numeric(5, 4), nullable=False)
    税抜金額 = Column(BigInteger, nullable=False)
    税額 = Column(BigInteger, nullable=False)


class T商品売上_税額(伝票税額明細項目, AppsBase):
    __tablename__ = "T商品売上_税額"

    売上伝票ID = Column(Text, primary_key=True)


class T商品仕入_税額(伝票税額明細項目, AppsBase):
    __tablename__ = "T商品仕入_税額"

    仕入伝票ID = Column(Text, primary_key=True)
