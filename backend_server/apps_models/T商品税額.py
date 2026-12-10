# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import BigInteger, Boolean, Column, ForeignKey, Numeric, Text

from database import AppsBase


class 伝票税額項目:
    日付 = Column(Text, nullable=False, index=True)
    取引先ID = Column(Text, ForeignKey("M取引先.取引先ID"), nullable=True, index=True)
    非課税取引先 = Column(Boolean, nullable=False)
    伝票税抜金額 = Column(BigInteger, nullable=False)
    明細標準金額計 = Column(BigInteger, nullable=False)
    標準税率 = Column(Numeric(5, 4), nullable=False)
    伝票標準税額 = Column(BigInteger, nullable=False)
    明細軽減金額計 = Column(BigInteger, nullable=False)
    軽減税率 = Column(Numeric(5, 4), nullable=False)
    伝票軽減税額 = Column(BigInteger, nullable=False)
    非課税金計 = Column(BigInteger, nullable=False)
    伝票税込金額 = Column(BigInteger, nullable=False)


class T商品売上_税額(伝票税額項目, AppsBase):
    __tablename__ = "T商品売上_税額"

    売上伝票ID = Column(Text, primary_key=True)


class T商品仕入_税額(伝票税額項目, AppsBase):
    __tablename__ = "T商品仕入_税額"

    仕入伝票ID = Column(Text, primary_key=True)
