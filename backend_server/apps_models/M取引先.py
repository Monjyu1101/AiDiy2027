# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from sqlalchemy import Column, Boolean, String, Text, false
from database import AppsBase as Base


自社取引先ID = "T001"


class M取引先(Base):
    """M取引先テーブル（取引先マスタ）"""
    __tablename__ = "M取引先"
    __table_args__ = {'extend_existing': True}

    取引先ID = Column(Text, primary_key=True)
    取引先名 = Column(Text, nullable=False)
    取引先分類ID = Column(Text, nullable=False)
    インボイス登録番号 = Column(String(14), nullable=True)
    非課税取引先チェック_売上時 = Column(Boolean, nullable=False, default=False, server_default=false())
    非課税取引先チェック_仕入時 = Column(Boolean, nullable=False, default=False, server_default=false())
    取引先郵便番号 = Column(Text)
    取引先住所 = Column(Text)
    取引先電話番号 = Column(Text)
    取引先FAX番号 = Column(String(40), nullable=True)
    取引先メールアドレス = Column(Text)
    取引先備考 = Column(Text)
    有効 = Column(Boolean, nullable=False, default=True)
    登録日時 = Column(Text, nullable=False)
    登録利用者ID = Column(Text, nullable=False)
    登録利用者名 = Column(Text)
    登録端末ID = Column(Text, nullable=False)
    更新日時 = Column(Text, nullable=False)
    更新利用者ID = Column(Text, nullable=False)
    更新利用者名 = Column(Text)
    更新端末ID = Column(Text, nullable=False)
