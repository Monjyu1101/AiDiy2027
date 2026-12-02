# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from sqlalchemy.orm import Session
from decimal import Decimal
from apps_schema.伝票金額 import 最小単位, 金額文字列
from typing import Optional, Dict
import apps_models as models, apps_schema as schemas
from apps_crud.utils import create_audit_fields, update_audit_fields
from log_config import get_logger
import datetime
from datetime import timedelta
import random

logger = get_logger(__name__)


def get_T商品売上(db: Session, 売上伝票ID: str):
    """売上伝票IDで全行（ヘッダ+明細）を取得"""
    return (
        db.query(models.T商品売上)
        .filter(models.T商品売上.売上伝票ID == 売上伝票ID)
        .order_by(models.T商品売上.明細SEQ)
        .all()
    )


def get_T商品売上ヘッダ(db: Session, 売上伝票ID: str):
    """ヘッダ行（明細SEQ=0）のみ取得"""
    return (
        db.query(models.T商品売上)
        .filter(models.T商品売上.売上伝票ID == 売上伝票ID, models.T商品売上.明細SEQ == 0)
        .first()
    )


def get_T商品売上一覧(db: Session):
    """全売上伝票のヘッダ行を取得"""
    return (
        db.query(models.T商品売上)
        .filter(models.T商品売上.明細SEQ == 0)
        .order_by(models.T商品売上.売上日.desc())
        .all()
    )


def get_T商品売上明細一覧(db: Session, 売上伝票ID: str):
    """明細行（明細SEQ>0）を取得"""
    return (
        db.query(models.T商品売上)
        .filter(models.T商品売上.売上伝票ID == 売上伝票ID, models.T商品売上.明細SEQ > 0)
        .order_by(models.T商品売上.明細SEQ)
        .all()
    )


def _build_明細一覧(db: Session, 明細行一覧):
    if not 明細行一覧:
        return []

    商品ID一覧 = list({item.商品ID for item in 明細行一覧 if item.商品ID})
    商品マップ = {}
    if 商品ID一覧:
        商品マップ = {
            item.商品ID: item
            for item in db.query(models.M商品).filter(models.M商品.商品ID.in_(商品ID一覧)).all()
        }

    result = []
    for item in 明細行一覧:
        商品 = 商品マップ.get(item.商品ID)
        result.append({
            "明細SEQ": item.明細SEQ,
            "商品ID": item.商品ID,
            "商品名": 商品.商品名 if 商品 else None,
            "単位": 商品.単位 if 商品 else None,
            "売上数量": int(item.売上数量 or 0),
            "単価": 金額文字列(item.単価),
            "金額": 金額文字列(item.金額),
            "明細備考": item.売上備考,
        })

    return result


def build_T商品売上_data(db: Session, 行一覧):
    """レスポンス用の商品売上データを組み立てる"""
    if not 行一覧:
        return None

    見出し = next((item for item in 行一覧 if item.明細SEQ == 0), 行一覧[0])
    明細行一覧 = [item for item in 行一覧 if item.明細SEQ > 0]
    明細一覧 = _build_明細一覧(db, 明細行一覧)

    return {
        "売上伝票ID": 見出し.売上伝票ID,
        "売上日": 見出し.売上日,
        "売上備考": 見出し.売上備考,
        "有効": bool(見出し.有効),
        "売上商品件数": len(明細一覧),
        "合計売上数量": sum(item["売上数量"] for item in 明細一覧),
        "合計金額": 金額文字列(見出し.合計金額),
        "明細一覧": 明細一覧,
        "登録日時": 見出し.登録日時,
        "登録利用者ID": 見出し.登録利用者ID,
        "登録利用者名": 見出し.登録利用者名,
        "登録端末ID": 見出し.登録端末ID,
        "更新日時": 見出し.更新日時,
        "更新利用者ID": 見出し.更新利用者ID,
        "更新利用者名": 見出し.更新利用者名,
        "更新端末ID": 見出し.更新端末ID,
    }


def _create_行一覧(
    db: Session,
    売上伝票ID: str,
    売上日: str,
    売上備考,
    有効: bool,
    明細一覧: list,
    監査項目: Dict,
):
    db.add(models.T商品売上(
        売上伝票ID=売上伝票ID,
        明細SEQ=0,
        合計金額=sum(明細.金額最小単位() for 明細 in 明細一覧),
        売上日=売上日,
        商品ID=None,
        売上数量=None,
        売上備考=売上備考,
        有効=有効,
        **監査項目,
    ))

    for 明細 in 明細一覧:
        単価 = 最小単位(明細.単価)
        db.add(models.T商品売上(
            売上伝票ID=売上伝票ID,
            明細SEQ=明細.明細SEQ,
            売上日=売上日,
            商品ID=明細.商品ID,
            売上数量=明細.売上数量,
            単価=単価,
            金額=明細.金額最小単位(),
            売上備考=明細.明細備考,
            有効=有効,
            **監査項目,
        ))


def create_T商品売上(db: Session, 商品売上: schemas.T商品売上Create, 認証情報: Optional[Dict] = None):
    """商品売上データを作成（売上伝票IDは必須、ルーター側で採番済み）"""
    if not 商品売上.売上伝票ID:
        raise ValueError("売上伝票IDが指定されていません")

    audit = create_audit_fields(認証情報)
    _create_行一覧(
        db,
        商品売上.売上伝票ID,
        商品売上.売上日,
        商品売上.売上備考,
        商品売上.有効,
        商品売上.明細一覧,
        audit,
    )
    db.commit()
    return get_T商品売上(db, 商品売上.売上伝票ID)


def update_T商品売上(db: Session, 売上伝票ID: str, 商品売上: schemas.T商品売上Update, 認証情報: Optional[Dict] = None):
    """商品売上データを更新（全行削除・再作成）"""
    既存一覧 = get_T商品売上(db, 売上伝票ID)
    if not 既存一覧:
        return None

    見出し = next((item for item in 既存一覧 if item.明細SEQ == 0), 既存一覧[0])
    売上日 = 商品売上.売上日 if 商品売上.売上日 is not None else 見出し.売上日
    売上備考 = 商品売上.売上備考 if 商品売上.売上備考 is not None else 見出し.売上備考
    有効 = 商品売上.有効 if 商品売上.有効 is not None else 見出し.有効
    明細一覧 = 商品売上.明細一覧 if 商品売上.明細一覧 is not None else [
        schemas.T商品売上明細Base(
            明細SEQ=item.明細SEQ,
            商品ID=item.商品ID,
            売上数量=item.売上数量,
            単価=Decimal(item.単価).scaleb(-2),
            金額=Decimal(item.金額).scaleb(-2),
            明細備考=item.売上備考,
        )
        for item in 既存一覧
        if item.明細SEQ > 0 and item.商品ID and item.売上数量 is not None
    ]

    監査項目 = {
        "登録日時": 見出し.登録日時,
        "登録利用者ID": 見出し.登録利用者ID,
        "登録利用者名": 見出し.登録利用者名,
        "登録端末ID": 見出し.登録端末ID,
        **update_audit_fields(認証情報),
    }

    db.query(models.T商品売上).filter(models.T商品売上.売上伝票ID == 売上伝票ID).delete(synchronize_session=False)
    db.flush()
    db.expunge_all()
    _create_行一覧(db, 売上伝票ID, 売上日, 売上備考, 有効, 明細一覧, 監査項目)
    db.commit()
    return get_T商品売上(db, 売上伝票ID)


def delete_T商品売上(db: Session, 売上伝票ID: str, 認証情報: Optional[Dict] = None):
    """商品売上データを論理削除（全行）"""
    全行 = get_T商品売上(db, 売上伝票ID)
    if not 全行:
        return False

    audit = update_audit_fields(認証情報)
    for item in 全行:
        item.有効 = False
        for key, value in audit.items():
            setattr(item, key, value)
    db.commit()
    return True


def init_T商品売上_data(db: Session, 認証情報: Optional[Dict] = None):
    """T商品売上の初期データを明細付きで作成"""
    if db.query(models.T商品売上).filter(models.T商品売上.明細SEQ == 0).first():
        return

    audit = create_audit_fields(認証情報)
    today = datetime.datetime.now().date()
    rng = random.Random(20260404)

    対象商品ID一覧 = ["A001", "B001", "C001", "D001"]
    単価表 = dict(db.query(models.M商品.商品ID, models.M商品.売上単価)
                .filter(models.M商品.商品ID.in_(対象商品ID一覧)).all())
    伝票商品一覧 = [商品ID for 商品ID in 対象商品ID一覧 if 商品ID in 単価表 for _ in range(2)]
    rng.shuffle(伝票商品一覧)

    for i, 商品ID in enumerate(伝票商品一覧, start=1):
        売上日 = today + timedelta(days=rng.randint(6, 8))
        伝票番号 = f"HO{str(i).zfill(8)}"

        明細一覧 = [schemas.T商品売上明細Base(
            明細SEQ=1, 商品ID=商品ID,
            売上数量=rng.choice([100, 200, 300, 400, 500]),
            単価=単価表[商品ID],
        )]
        _create_行一覧(db, 伝票番号, 売上日.isoformat(), "", True, 明細一覧, audit)

    db.commit()
    logger.info("Initialized T商品売上 with detail rows")
