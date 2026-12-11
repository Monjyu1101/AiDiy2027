# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import inspect, Boolean, Column, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import declarative_base, sessionmaker

from database import _engine
from database_paths import database_path


FilingBase = declarative_base()
filing_engine = _engine(str(database_path("files")))
FilingSessionLocal = sessionmaker(autoflush=False, bind=filing_engine)


def initialize_filing(engine=filing_engine):
    # 直接初期化する場合も F発行・F印刷 のテーブル定義を読み込む。
    from core_filing import jobs  # noqa: F401

    with engine.begin() as conn:
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        schema = inspect(conn)
        tables = set(schema.get_table_names())
        if "F文書" in tables:
            raise RuntimeError("現行ファイリングDBに旧F文書テーブルがあります。自動移行は行いません。")
        for table in FilingBase.metadata.tables.values():
            if table.name in tables:
                missing = {column.name for column in table.columns} - {
                    info["name"] for info in schema.get_columns(table.name)}
                if missing:
                    raise RuntimeError(f"現行ファイリングDBの {table.name} に必要な列がありません: {', '.join(sorted(missing))}")
        FilingBase.metadata.create_all(conn)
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
    __table_args__ = (
        Index("ix_F文書内容_所有日付", "利用者ID", "有効", "文書日付", "文書ID"),
        Index("ix_F文書内容_所有文書束", "利用者ID", "文書束ID", "登録日時", "文書ID"),
    )

    文書ID = Column(String(32), primary_key=True)
    利用者ID = Column(Text, nullable=False)
    文書分類ID = Column(String(40), ForeignKey("F文書分類.文書分類ID"), nullable=False)
    文書日付 = Column(String(10), nullable=False)
    伝票番号 = Column(String(100), nullable=False, default="")
    文書束ID = Column(String(32), nullable=False)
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
