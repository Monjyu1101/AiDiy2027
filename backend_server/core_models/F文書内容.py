# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import inspect, Boolean, Column, ForeignKey, Index, Integer, JSON, String, Text, func, select, update
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

from audit_columns import 保守項目
from core_crud.utils import create_audit_fields, update_audit_fields
from core_models.C採番 import C採番
import database
from database import _engine
from database_paths import database_path


FilingBase = declarative_base()
filing_engine = _engine(str(database_path("files")))
FilingSessionLocal = sessionmaker(autoflush=False, bind=filing_engine)


def initialize_filing(engine=filing_engine, *, restore_originals=True):
    # 直接初期化する場合も F文書発行・F文書印刷 のテーブル定義を読み込む。
    from core_filing import jobs

    with engine.begin() as conn:
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        schema = inspect(conn)
        tables = set(schema.get_table_names())
        if "F文書" in tables:
            raise RuntimeError("現行ファイリングDBに旧F文書テーブルがあります。自動移行は行いません。")
        初期監査 = create_audit_fields({"端末ID": "backend_core"}, timestamp=jobs.now())
        for table in FilingBase.metadata.tables.values():
            if table.name in tables:
                missing = {column.name for column in table.columns} - {
                    info["name"] for info in schema.get_columns(table.name)}
                if missing:
                    raise RuntimeError(f"現行ファイリングDBの {table.name} に必要な列がありません: {', '.join(sorted(missing))}")
        FilingBase.metadata.create_all(conn)
        for key in 初期文書分類:
            conn.execute(insert(F文書分類).values(
                文書分類ID=key, 文書分類名=key, 有効=True, **初期監査
            ).on_conflict_do_nothing())
        if restore_originals and not tables:
            from core_filing.recovery import 原本索引を復元

            原本索引を復元(conn)
        jobs.旧版を無効化(conn)


def get_filing_db():
    with FilingSessionLocal() as db:
        yield db


初期文書分類 = ("開発資料", "領収書", "納品書", "その他", "売上伝票")
初期伝票分類 = frozenset(("領収書", "納品書", "売上伝票"))


def 分類既定必須(分類ID):
    伝票 = 分類ID in 初期伝票分類
    return {
        "文書日付": True, "タイトル": True, "取引先ID": False, "取引先名": 伝票,
        "金額": 伝票, "伝票番号": False, "備考": False,
    }


class F文書分類(保守項目, FilingBase):
    __tablename__ = "F文書分類"
    文書分類ID = Column(String(40), primary_key=True)
    文書分類名 = Column(String(80), nullable=False, unique=True)
    プリンター = Column(Text)
    有効 = Column(Boolean, nullable=False, default=True)
    入力条件 = relationship("F文書分類入力条件", uselist=False, lazy="selectin")

    def 必須項目(self):
        return {**分類既定必須(self.文書分類ID), **(self.入力条件.設定 if self.入力条件 else {})}


class F文書分類入力条件(保守項目, FilingBase):
    # 既存の索引・発行履歴を保全する。新しいテーブルだけを起動時に作成する。
    __tablename__ = "F文書分類入力条件"
    文書分類ID = Column(String(40), ForeignKey("F文書分類.文書分類ID"), primary_key=True)
    設定 = Column(JSON, nullable=False)


class 文書採番エラー(RuntimeError):
    pass


def 文書伝票IDを採番(conn, 操作者, 件数=1) -> list[str]:
    """ファイリングの書込中にCore側で連番を確保する。原本保存失敗時は欠番とする。"""
    if not 件数:
        return []
    最大番号 = conn.scalar(select(func.max(F文書内容.文書伝票ID)))
    下限 = max(10000, int(最大番号[2:]) if 最大番号 else 0)
    with database.SessionLocal.begin() as core:
        core.execute(insert(C採番).values(
            採番ID="F文書内容", 最終採番値=下限, 採番備考="文書伝票IDの採番（FD）", 有効=True,
            **create_audit_fields(操作者),
        ).on_conflict_do_nothing(index_elements=[C採番.採番ID]))
        最終値 = func.max(C採番.最終採番値, 下限) + 件数
        終値 = core.scalar(update(C採番).where(
            C採番.採番ID == "F文書内容", C採番.有効.is_(True), 最終値 <= 99999999,
        ).values(最終採番値=最終値, **update_audit_fields(操作者)).returning(C採番.最終採番値))
        if 終値 is None:
            raise 文書採番エラー("C採番の「F文書内容」が無効か上限に達しています。")
    return [f"FD{番号:08d}" for 番号 in range(終値 - 件数 + 1, 終値 + 1)]


class F文書内容(保守項目, FilingBase):
    __tablename__ = "F文書内容"
    __table_args__ = (
        Index("ix_F文書内容_所有日付", "利用者ID", "有効", "文書日付", "文書ID"),
        Index("ix_F文書内容_所有伝票キー", "利用者ID", "採番ID", "伝票番号"),
        Index("ix_F文書内容_所有文書束", "利用者ID", "文書束ID", "登録日時", "文書ID"),
    )

    文書ID = Column(String(32), primary_key=True)
    文書伝票ID = Column(String(10), nullable=False, unique=True)
    利用者ID = Column(Text, nullable=False)
    文書分類ID = Column(String(40), ForeignKey("F文書分類.文書分類ID"), nullable=False)
    文書日付 = Column(String(10), nullable=False)
    採番ID = Column(String(40), nullable=True)
    伝票番号 = Column(String(100), nullable=False, default="")
    文書束ID = Column(String(32), nullable=False)
    タイトル = Column(Text, nullable=False)
    取引先ID = Column(Text, nullable=True)
    取引先名 = Column(Text, nullable=False)
    金額 = Column(Integer)
    備考 = Column(Text, nullable=False)
    ファイル名 = Column(Text, nullable=False)
    用紙サイズ = Column(String(2), nullable=True)
    バイト数 = Column(Integer, nullable=False)
    SHA256 = Column(String(64), nullable=False)
    相対パス = Column(Text, nullable=False, unique=True)
    有効 = Column(Boolean, nullable=False, default=True)



class F文書印刷確認(保守項目, FilingBase):
    """印刷結果を確認した記録。F文書内容の原本・発行記録とは別に文書IDで共有する。"""
    __tablename__ = "F文書印刷確認"

    文書ID = Column(String(32), ForeignKey("F文書内容.文書ID"), primary_key=True)
    印刷確認日時 = Column(Text, nullable=False)
