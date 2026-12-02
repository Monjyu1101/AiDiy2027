# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
from sqlalchemy import and_, distinct, func, select
from sqlalchemy.orm import Session, aliased

from apps_schema.月間範囲 import 月間範囲要求


def カレンダ集計(db: Session, 要求: 月間範囲要求, model, 日付項目: str, 伝票項目: str):
    """V一覧と同じ伝票日付・有効明細を、一覧の件数制限なしで集計する。"""
    見出し, 明細 = aliased(model), aliased(model)
    日付 = func.date(getattr(見出し, 日付項目))
    伝票ID = getattr(明細, 伝票項目)
    query = select(
        日付.label("日付"),
        func.count(distinct(伝票ID)).label("伝票件数"),
        func.count().label("明細件数"),
    ).select_from(明細).join(
        見出し, and_(getattr(見出し, 伝票項目) == 伝票ID, 見出し.明細SEQ == 0),
    ).where(
        明細.明細SEQ > 0, 明細.有効.is_(True),
        日付.between(要求.開始日付, 要求.終了日付),
    ).group_by(日付).order_by(日付)
    return [dict(row) for row in db.execute(query).mappings()]
