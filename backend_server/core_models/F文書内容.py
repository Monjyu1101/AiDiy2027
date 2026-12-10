# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import inspect, Boolean, Column, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import declarative_base, sessionmaker

from database import _engine
from database_paths import database_dir


FilingBase = declarative_base()
filing_engine = _engine(str(database_dir() / "files.db"))
FilingSessionLocal = sessionmaker(autoflush=False, bind=filing_engine)


def initialize_filing(engine=filing_engine):
    with engine.begin() as conn:
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        old = inspect(conn).has_table("F文書")
        new = inspect(conn).has_table("F文書内容")
        if old and new:
            raise RuntimeError("files.db に F文書 と F文書内容 の両方が存在します。")
        if old:
            conn.exec_driver_sql('ALTER TABLE "F文書" RENAME TO "F文書内容"')
            conn.exec_driver_sql('ALTER TABLE "F文書内容" RENAME COLUMN "分類" TO "文書分類ID"')
        FilingBase.metadata.create_all(conn)
        # 印刷設定は既存の文書・キューを保存したまま、未設定として追加する。
        schema = inspect(conn)
        for table, column, ddl in (
            ("F文書分類", "プリンター", 'ALTER TABLE "F文書分類" ADD COLUMN "プリンター" TEXT'),
            ("F印刷", "分類指定", 'ALTER TABLE "F印刷" ADD COLUMN "分類指定" BOOLEAN NOT NULL DEFAULT 0'),
        ):
            if schema.has_table(table) and column not in {info["name"] for info in schema.get_columns(table)}:
                conn.exec_driver_sql(ddl)
        for key in 初期文書分類:
            conn.exec_driver_sql(
                'INSERT OR IGNORE INTO "F文書分類" ("文書分類ID","文書分類名","有効","更新日時") VALUES (?,?,1,?)',
                (key,key,"1970-01-01T00:00:00+00:00"),
            )


def get_filing_db():
    with FilingSessionLocal() as db:
        yield db


初期文書分類 = ("開発資料", "領収書", "納品書", "その他", "売上伝票")


class F文書分類(FilingBase):
    __tablename__ = "F文書分類"
    文書分類ID = Column(String(40), primary_key=True)
    文書分類名 = Column(String(80), nullable=False, unique=True)
    プリンター = Column(Text)
    有効 = Column(Boolean, nullable=False, default=True)
    更新日時 = Column(Text, nullable=False)


class F文書内容(FilingBase):
    __tablename__ = "F文書内容"
    __table_args__ = (Index("ix_F文書内容_所有日付", "利用者ID", "有効", "文書日付", "文書ID"),)

    文書ID = Column(String(32), primary_key=True)
    利用者ID = Column(Text, nullable=False)
    文書分類ID = Column(String(40), ForeignKey("F文書分類.文書分類ID"), nullable=False)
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
    """印刷結果を確認した記録。F文書内容の原本・発行記録とは別に文書IDで共有する。"""
    __tablename__ = "F文書印刷確認"

    文書ID = Column(String(32), ForeignKey("F文書内容.文書ID"), primary_key=True)
    確認日時 = Column(Text, nullable=False)
