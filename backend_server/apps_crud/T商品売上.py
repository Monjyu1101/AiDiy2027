# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from sqlalchemy.orm import Session
from apps_schema.伝票金額 import 単価文字列
from typing import Optional, Dict
import apps_models as models, apps_schema as schemas
from apps_crud.伝票税額 import 税額を確定, 税額を返す, 税額明細を保存, 保存済み税額を返す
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
            "単価": 単価文字列(item.単価),
            "金額": str(item.金額),
            "税率区分ID": item.税率区分ID,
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
        "取引先ID": 見出し.取引先ID,
        "非課税取引先": 見出し.非課税取引先,
        "売上備考": 見出し.売上備考,
        "有効": bool(見出し.有効),
        "売上商品件数": len(明細一覧),
        "合計売上数量": sum(item["売上数量"] for item in 明細一覧),
        "合計金額": str(見出し.合計金額),
        "税額": 保存済み税額を返す(db, models.T商品売上_税額, "売上伝票ID", 見出し.売上伝票ID, 見出し.売上日, 見出し),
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


def _明細の税率区分を確定(db: Session, 明細一覧, 既存一覧=()):
    商品ID一覧 = {明細.商品ID for 明細 in 明細一覧}
    商品別税率区分 = dict(db.query(models.M商品.商品ID, models.M商品.税率区分ID)
                      .filter(models.M商品.商品ID.in_(商品ID一覧)).all())
    既存表 = {行.明細SEQ: 行 for 行 in 既存一覧 if 行.明細SEQ > 0}
    結果 = {}
    for 明細 in 明細一覧:
        SEQ = 明細.明細SEQ
        if SEQ in 結果:
            raise ValueError(f"明細SEQ {SEQ} が重複しています。")
        元SEQ = 明細.元明細SEQ if "元明細SEQ" in 明細.model_fields_set else SEQ
        既存 = 既存表.get(元SEQ)
        if 既存 is not None and 既存.商品ID == 明細.商品ID:
            結果[SEQ] = 既存.税率区分ID
        elif 明細.商品ID in 商品別税率区分:
            結果[SEQ] = 商品別税率区分[明細.商品ID]
        else:
            raise ValueError(f"明細{SEQ}: 商品が見つかりません。")
    return 結果


def _create_行一覧(
    db: Session,
    売上伝票ID: str,
    売上日: str,
    売上備考,
    有効: bool,
    明細一覧: list,
    監査項目: Dict,
    税額項目: Dict,
    税率区分一覧: dict[int, int],
):
    db.add(models.T商品売上(
        売上伝票ID=売上伝票ID,
        明細SEQ=0,
        合計金額=税額項目["伝票税抜金額"],
        伝票税額合計=税額項目["伝票税額合計"],
        伝票税込金額=税額項目["伝票税込金額"],
        売上日=売上日,
        取引先ID=税額項目["取引先ID"],
        非課税取引先=税額項目["非課税取引先"],
        商品ID=None,
        売上数量=None,
        売上備考=売上備考,
        有効=有効,
        **監査項目,
    ))

    for 明細 in 明細一覧:
        db.add(models.T商品売上(
            売上伝票ID=売上伝票ID,
            明細SEQ=明細.明細SEQ,
            売上日=売上日,
            商品ID=明細.商品ID,
            売上数量=明細.売上数量,
            単価=明細.単価,
            金額=明細.円金額(),
            税率区分ID=税率区分一覧[明細.明細SEQ],
            売上備考=明細.明細備考,
            有効=有効,
            **監査項目,
        ))


def 計算_T商品売上税額(db: Session, request: schemas.T商品売上Create):
    """登録・変更と同じ明細確定処理で試算する。書き込み・採番は行わない。"""
    伝票ID = request.売上伝票ID
    既存一覧 = get_T商品売上(db, 伝票ID) if 伝票ID else ()
    if 伝票ID and not 既存一覧:
        raise ValueError("指定された売上伝票が見つかりません。")
    既存見出し = next((row for row in 既存一覧 if row.明細SEQ == 0), None)
    取引先ID = request.取引先ID
    if 既存見出し is not None and "取引先ID" not in request.model_fields_set:
        取引先ID = 既存見出し.取引先ID
    税率区分一覧 = _明細の税率区分を確定(db, request.明細一覧, 既存一覧)
    区分金額一覧 = ((税率区分一覧[明細.明細SEQ], 明細.円金額()) for 明細 in request.明細一覧)
    return 税額を返す(db, 税額を確定(db, request.売上日, 取引先ID, 区分金額一覧, 既存見出し, 種別="売上"))


def create_T商品売上(db: Session, 商品売上: schemas.T商品売上Create, 認証情報: Optional[Dict] = None):
    """商品売上データを作成（売上伝票IDは必須、ルーター側で採番済み）"""
    if not 商品売上.売上伝票ID:
        raise ValueError("売上伝票IDが指定されていません")

    audit = create_audit_fields(認証情報)
    明細一覧 = 商品売上.明細一覧
    税率区分一覧 = _明細の税率区分を確定(db, 明細一覧)
    税額 = 税額を確定(db, 商品売上.売上日, 商品売上.取引先ID,
                  ((税率区分一覧[明細.明細SEQ], 明細.円金額()) for 明細 in 明細一覧), 種別="売上")
    _create_行一覧(
        db,
        商品売上.売上伝票ID,
        商品売上.売上日,
        商品売上.売上備考,
        商品売上.有効,
        明細一覧,
        audit,
        税額,
        税率区分一覧,
    )
    税額明細を保存(db, models.T商品売上_税額, "売上伝票ID", 商品売上.売上伝票ID, 税額, audit)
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
            単価=item.単価,
            金額=item.金額,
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

    税率区分一覧 = _明細の税率区分を確定(db, 明細一覧, 既存一覧)
    既存見出し = 見出し
    取引先ID = 商品売上.取引先ID if "取引先ID" in 商品売上.model_fields_set else 既存見出し.取引先ID
    税額 = 税額を確定(db, 売上日, 取引先ID,
                  ((税率区分一覧[明細.明細SEQ], 明細.円金額()) for 明細 in 明細一覧), 既存見出し, 種別="売上")
    db.query(models.T商品売上).filter(models.T商品売上.売上伝票ID == 売上伝票ID).delete(synchronize_session=False)
    db.flush()
    db.expunge_all()
    _create_行一覧(db, 売上伝票ID, 売上日, 売上備考, 有効, 明細一覧, 監査項目, 税額, 税率区分一覧)
    税額明細を保存(db, models.T商品売上_税額, "売上伝票ID", 売上伝票ID, 税額, create_audit_fields(認証情報), 更新=True)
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
        税率区分一覧 = _明細の税率区分を確定(db, 明細一覧)
        税額 = 税額を確定(db, 売上日.isoformat(), None,
                      ((税率区分一覧[明細.明細SEQ], 明細.円金額()) for 明細 in 明細一覧), 種別="売上")
        _create_行一覧(db, 伝票番号, 売上日.isoformat(), "", True, 明細一覧, audit, 税額, 税率区分一覧)
        税額明細を保存(db, models.T商品売上_税額, "売上伝票ID", 伝票番号, 税額, audit)

    db.commit()
    logger.info("Initialized T商品売上 with detail rows")
