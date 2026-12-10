# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from sqlalchemy import ForeignKey, Numeric, Boolean, Column, BigInteger, Integer, Text
from database import AppsBase as Base

class T商品仕入(Base):
    """T商品仕入テーブル（商品仕入伝票トランザクション、明細付き）
    明細SEQ=0: ヘッダ行（伝票日付・伝票備考）
    明細SEQ>0: 明細行（商品・数量・単価・金額）
    """
    __tablename__ = "T商品仕入"
    __table_args__ = {'extend_existing': True}

    仕入伝票ID = Column(Text, primary_key=True)
    明細SEQ = Column(Integer, primary_key=True)
    仕入日 = Column(Text, nullable=False)
    取引先ID = Column(Text, ForeignKey("M取引先.取引先ID"))  # ヘッダのみ
    非課税取引先 = Column(Boolean)  # ヘッダのみ
    商品ID = Column(Text)
    仕入数量 = Column(Integer)
    単位 = Column(Text)
    換算分子 = Column(BigInteger)
    換算分母 = Column(BigInteger)
    換算数量 = Column(Integer)
    換算単位 = Column(Text)
    単価 = Column(Numeric(14, 2))  # 小数2桁。ヘッダは NULL。
    金額 = Column(BigInteger)  # 円単位の整数。ヘッダは NULL。
    税率区分ID = Column(Integer, ForeignKey("M税率区分.税率区分ID"))  # 明細への転写。ヘッダは NULL。
    合計金額 = Column(BigInteger)  # 円単位の整数。ヘッダ行だけに保存する。明細は NULL。
    伝票税額合計 = Column(BigInteger)  # ヘッダのみ
    伝票税込金額 = Column(BigInteger)  # ヘッダのみ
    仕入備考 = Column(Text)
    有効 = Column(Boolean, nullable=False, default=True)
    登録日時 = Column(Text, nullable=False)
    登録利用者ID = Column(Text, nullable=False)
    登録利用者名 = Column(Text)
    登録端末ID = Column(Text, nullable=False)
    更新日時 = Column(Text, nullable=False)
    更新利用者ID = Column(Text, nullable=False)
    更新利用者名 = Column(Text)
    更新端末ID = Column(Text, nullable=False)
