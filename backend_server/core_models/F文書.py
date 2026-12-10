# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import Boolean, Column, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import declarative_base, sessionmaker

from database import _engine
from database_paths import database_dir


FilingBase = declarative_base()
filing_engine = _engine(str(database_dir() / "files.db"))
FilingSessionLocal = sessionmaker(autoflush=False, bind=filing_engine)


def initialize_filing(engine=filing_engine):
    with engine.begin() as conn:
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        FilingBase.metadata.create_all(conn)


def get_filing_db():
    with FilingSessionLocal() as db:
        yield db


class F文書(FilingBase):
    __tablename__ = "F文書"
    __table_args__ = (Index("ix_F文書_所有日付", "利用者ID", "有効", "文書日付", "文書ID"),)

    文書ID = Column(String(32), primary_key=True)
    利用者ID = Column(Text, nullable=False)
    分類 = Column(Text, nullable=False)
    文書日付 = Column(String(10), nullable=False)
    タイトル = Column(Text, nullable=False)
    取引先 = Column(Text, nullable=False)
    金額 = Column(Integer)
    備考 = Column(Text, nullable=False)
    ファイル名 = Column(Text, nullable=False)
    バイト数 = Column(Integer, nullable=False)
    SHA256 = Column(String(64), nullable=False)
    相対パス = Column(Text, nullable=False, unique=True)
    有効 = Column(Boolean, nullable=False, default=True)
    登録日時 = Column(Text, nullable=False)
    更新日時 = Column(Text, nullable=False)



class F文書印刷確認(FilingBase):
    """印刷結果を確認した記録。F文書の原本・発行記録とは別に文書IDで共有する。"""
    __tablename__ = "F文書印刷確認"

    文書ID = Column(String(32), ForeignKey("F文書.文書ID"), primary_key=True)
    確認日時 = Column(Text, nullable=False)
