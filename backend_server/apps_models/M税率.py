# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import Boolean, CheckConstraint, Column, Date, ForeignKey, Integer, Numeric, Text

from database import AppsBase as Base


class 税率監査項目:
    有効 = Column(Boolean, nullable=False, default=True)
    登録日時 = Column(Text, nullable=False)
    登録利用者ID = Column(Text, nullable=False)
    登録利用者名 = Column(Text)
    登録端末ID = Column(Text, nullable=False)
    更新日時 = Column(Text, nullable=False)
    更新利用者ID = Column(Text, nullable=False)
    更新利用者名 = Column(Text)
    更新端末ID = Column(Text, nullable=False)


class M税率区分(税率監査項目, Base):
    __tablename__ = "M税率区分"

    税率区分ID = Column(Integer, primary_key=True, autoincrement=False)
    税率区分名 = Column(Text, nullable=False)
    税率区分備考 = Column(Text)


class M税率設定(税率監査項目, Base):
    __tablename__ = "M税率設定"
    __table_args__ = (
        CheckConstraint('"税率" >= 0 AND "税率" <= 1'),
        CheckConstraint('"税率区分ID" != 9 OR "税率" = 0'),
    )

    税率適用日付 = Column(Date, primary_key=True)
    税率区分ID = Column(Integer, ForeignKey("M税率区分.税率区分ID"), primary_key=True, index=True)
    税率 = Column(Numeric(5, 4), nullable=False)
