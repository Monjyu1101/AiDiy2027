# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from sqlalchemy.orm import Session
from apps_schema.伝票金額 import 最小単位, 単価文字列, 円金額, 最大明細金額, 最大合計金額
from apps_schema.M商品 import 最大整数
from typing import Optional, Dict
import apps_models as models, apps_schema as schemas
from apps_crud.伝票税額 import 税額を確定, 税額を返す, 税額明細を保存, 保存済み税額を返す
from apps_crud.utils import create_audit_fields, update_audit_fields
from apps_crud.seed_data import INITIAL_PRODUCT_IDS
from log_config import get_logger
import datetime
from datetime import timedelta
import random

logger = get_logger(__name__)


def get_T商品仕入(db: Session, 仕入伝票ID: str):
    """仕入伝票IDで全行（ヘッダ+明細）を取得"""
    return (
        db.query(models.T商品仕入)
        .filter(models.T商品仕入.仕入伝票ID == 仕入伝票ID)
        .order_by(models.T商品仕入.明細SEQ)
        .all()
    )


def get_T商品仕入ヘッダ(db: Session, 仕入伝票ID: str):
    """ヘッダ行（明細SEQ=0）のみ取得"""
    return (
        db.query(models.T商品仕入)
        .filter(models.T商品仕入.仕入伝票ID == 仕入伝票ID, models.T商品仕入.明細SEQ == 0)
        .first()
    )


def get_T商品仕入一覧(db: Session):
    """全仕入伝票のヘッダ行を取得"""
    return (
        db.query(models.T商品仕入)
        .filter(models.T商品仕入.明細SEQ == 0)
        .order_by(models.T商品仕入.仕入日.desc())
        .all()
    )


def get_T商品仕入明細一覧(db: Session, 仕入伝票ID: str):
    """明細行（明細SEQ>0）を取得"""
    return (
        db.query(models.T商品仕入)
        .filter(models.T商品仕入.仕入伝票ID == 仕入伝票ID, models.T商品仕入.明細SEQ > 0)
        .order_by(models.T商品仕入.明細SEQ)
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
            "単位": item.単位,
            "換算分子": item.換算分子,
            "換算分母": item.換算分母,
            "換算数量": item.換算数量,
            "換算単位": item.換算単位,
            "仕入数量": int(item.仕入数量 or 0),
            "単価": 単価文字列(item.単価),
            "金額": str(item.金額),
            "税率区分ID": item.税率区分ID,
            "明細備考": item.仕入備考,
        })

    return result


def build_T商品仕入_data(db: Session, 行一覧):
    """レスポンス用の商品仕入データを組み立てる"""
    if not 行一覧:
        return None

    見出し = next((item for item in 行一覧 if item.明細SEQ == 0), 行一覧[0])
    明細行一覧 = [item for item in 行一覧 if item.明細SEQ > 0]
    明細一覧 = _build_明細一覧(db, 明細行一覧)

    return {
        "仕入伝票ID": 見出し.仕入伝票ID,
        "仕入日": 見出し.仕入日,
        "取引先ID": 見出し.取引先ID,
        "非課税取引先": 見出し.非課税取引先,
        "仕入備考": 見出し.仕入備考,
        "有効": bool(見出し.有効),
        "仕入商品件数": len(明細一覧),
        "合計仕入数量": sum(item["仕入数量"] for item in 明細一覧),
        "合計金額": str(見出し.合計金額),
        "税額": 保存済み税額を返す(db, models.T商品仕入_税額, "仕入伝票ID", 見出し.仕入伝票ID, 見出し.仕入日, 見出し),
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


def _確定明細(db: Session, 明細一覧, 既存一覧=()):
    商品ID一覧 = {明細.商品ID for 明細 in 明細一覧}
    商品表 = {商品.商品ID: 商品 for 商品 in db.query(models.M商品).filter(models.M商品.商品ID.in_(商品ID一覧))}
    既存表 = {明細.明細SEQ: 明細 for 明細 in 既存一覧 if 明細.明細SEQ > 0}
    結果 = []
    使用SEQ = set()
    for 明細 in 明細一覧:
        SEQ = 明細.明細SEQ
        if SEQ in 使用SEQ:
            raise ValueError(f"明細SEQ {SEQ} が重複しています。")
        使用SEQ.add(SEQ)
        既存 = 既存表.get(明細.元明細SEQ if "元明細SEQ" in 明細.model_fields_set else SEQ)
        商品 = 既存 if 既存 and 既存.商品ID == 明細.商品ID else 商品表.get(明細.商品ID)
        if 商品 is None:
            raise ValueError(f"明細{SEQ}: 商品が見つかりません。")
        口数, 余り = divmod(明細.仕入数量, 商品.換算分母)
        if 余り:
            raise ValueError(f"明細{SEQ}: 数量は換算分母（{商品.換算分母}）の倍数を入力してください。")
        換算数量 = 口数 * 商品.換算分子
        if 換算数量 > 最大整数:
            raise ValueError(f"明細{SEQ}: 換算数量が上限を超えています。")
        if 明細.換算数量 is not None:
            if 明細.換算数量 % 商品.換算分子:
                raise ValueError(f"明細{SEQ}: 換算数量は換算分子（{商品.換算分子}）の倍数を入力してください。")
            if 明細.換算数量 != 換算数量:
                raise ValueError(f"明細{SEQ}: 数量と換算数量が換算係数に一致しません。")
        金額 = 円金額(換算数量, 最小単位(明細.単価), 明細.金額)
        if 金額 > 最大明細金額:
            raise ValueError(f"明細{SEQ}: 仕入金額が上限を超えています。")
        結果.append(dict(
            明細SEQ=SEQ, 商品ID=明細.商品ID, 仕入数量=明細.仕入数量,
            単位=商品.単位, 換算分子=商品.換算分子, 換算分母=商品.換算分母,
            換算数量=換算数量, 換算単位=商品.換算単位,
            単価=明細.単価, 金額=金額, 税率区分ID=商品.税率区分ID, 仕入備考=明細.明細備考,
        ))
    if sum(明細["金額"] for 明細 in 結果) > 最大合計金額:
        raise ValueError("伝票の合計金額が上限を超えています。")
    return 結果


def _create_行一覧(
    db: Session,
    仕入伝票ID: str,
    仕入日: str,
    仕入備考,
    有効: bool,
    明細一覧: list,
    監査項目: Dict,
    税額項目: Dict,
):
    db.add(models.T商品仕入(
        仕入伝票ID=仕入伝票ID,
        明細SEQ=0,
        合計金額=税額項目["伝票税抜金額"],
        伝票税額合計=税額項目["伝票税額合計"],
        伝票税込金額=税額項目["伝票税込金額"],
        仕入日=仕入日,
        取引先ID=税額項目["取引先ID"],
        非課税取引先=税額項目["非課税取引先"],
        商品ID=None,
        仕入数量=None,
        仕入備考=仕入備考,
        有効=有効,
        **監査項目,
    ))

    for 明細 in 明細一覧:
        db.add(models.T商品仕入(
            仕入伝票ID=仕入伝票ID,
            仕入日=仕入日,
            有効=有効,
            **明細,
            **監査項目,
        ))


def 計算_T商品仕入税額(db: Session, request: schemas.T商品仕入Create):
    """登録・変更と同じ明細確定処理で試算する。書き込み・採番は行わない。"""
    伝票ID = request.仕入伝票ID
    既存一覧 = get_T商品仕入(db, 伝票ID) if 伝票ID else ()
    if 伝票ID and not 既存一覧:
        raise ValueError("指定された仕入伝票が見つかりません。")
    既存見出し = next((row for row in 既存一覧 if row.明細SEQ == 0), None)
    取引先ID = request.取引先ID
    if 既存見出し is not None and "取引先ID" not in request.model_fields_set:
        取引先ID = 既存見出し.取引先ID
    確定明細 = _確定明細(db, request.明細一覧, 既存一覧)
    区分金額一覧 = ((明細["税率区分ID"], 明細["金額"]) for 明細 in 確定明細)
    return 税額を返す(db, 税額を確定(db, request.仕入日, 取引先ID, 区分金額一覧, 既存見出し, 種別="仕入"))


def create_T商品仕入(db: Session, 商品仕入: schemas.T商品仕入Create, 認証情報: Optional[Dict] = None):
    """商品仕入データを作成（仕入伝票IDは必須、ルーター側で採番済み）"""
    if not 商品仕入.仕入伝票ID:
        raise ValueError("仕入伝票IDが指定されていません")

    audit = create_audit_fields(認証情報)
    確定明細 = _確定明細(db, 商品仕入.明細一覧)
    税額 = 税額を確定(db, 商品仕入.仕入日, 商品仕入.取引先ID,
                  ((明細["税率区分ID"], 明細["金額"]) for 明細 in 確定明細), 種別="仕入")
    _create_行一覧(
        db,
        商品仕入.仕入伝票ID,
        商品仕入.仕入日,
        商品仕入.仕入備考,
        商品仕入.有効,
        確定明細,
        audit,
        税額,
    )
    税額明細を保存(db, models.T商品仕入_税額, "仕入伝票ID", 商品仕入.仕入伝票ID, 税額, audit)
    db.commit()
    return get_T商品仕入(db, 商品仕入.仕入伝票ID)


def update_T商品仕入(db: Session, 仕入伝票ID: str, 商品仕入: schemas.T商品仕入Update, 認証情報: Optional[Dict] = None):
    """商品仕入データを更新（全行削除・再作成）"""
    既存一覧 = get_T商品仕入(db, 仕入伝票ID)
    if not 既存一覧:
        return None

    見出し = next((item for item in 既存一覧 if item.明細SEQ == 0), 既存一覧[0])

    仕入日 = 商品仕入.仕入日 if 商品仕入.仕入日 is not None else 見出し.仕入日
    仕入備考 = 商品仕入.仕入備考 if 商品仕入.仕入備考 is not None else 見出し.仕入備考
    有効 = 商品仕入.有効 if 商品仕入.有効 is not None else 見出し.有効
    明細一覧 = 商品仕入.明細一覧 if 商品仕入.明細一覧 is not None else [
        schemas.T商品仕入明細Base(
            明細SEQ=item.明細SEQ,
            商品ID=item.商品ID,
            仕入数量=item.仕入数量,
            換算数量=item.換算数量,
            単価=item.単価,
            金額=item.金額,
            明細備考=item.仕入備考,
        )
        for item in 既存一覧
        if item.明細SEQ > 0 and item.商品ID and item.仕入数量 is not None
    ]

    監査項目 = {
        "登録日時": 見出し.登録日時,
        "登録利用者ID": 見出し.登録利用者ID,
        "登録利用者名": 見出し.登録利用者名,
        "登録端末ID": 見出し.登録端末ID,
        **update_audit_fields(認証情報),
    }

    確定明細 = _確定明細(db, 明細一覧, 既存一覧)
    既存見出し = 見出し
    取引先ID = 商品仕入.取引先ID if "取引先ID" in 商品仕入.model_fields_set else 既存見出し.取引先ID
    税額 = 税額を確定(db, 仕入日, 取引先ID,
                  ((明細["税率区分ID"], 明細["金額"]) for 明細 in 確定明細), 既存見出し, 種別="仕入")
    db.query(models.T商品仕入).filter(models.T商品仕入.仕入伝票ID == 仕入伝票ID).delete(synchronize_session=False)
    db.flush()
    db.expunge_all()
    _create_行一覧(db, 仕入伝票ID, 仕入日, 仕入備考, 有効, 確定明細, 監査項目, 税額)
    税額明細を保存(db, models.T商品仕入_税額, "仕入伝票ID", 仕入伝票ID, 税額, create_audit_fields(認証情報), 更新=True)
    db.commit()
    return get_T商品仕入(db, 仕入伝票ID)


def delete_T商品仕入(db: Session, 仕入伝票ID: str, 認証情報: Optional[Dict] = None):
    """T商品仕入を論理削除（全行）"""
    全行 = get_T商品仕入(db, 仕入伝票ID)
    if not 全行:
        return False

    audit = update_audit_fields(認証情報)
    for item in 全行:
        item.有効 = False
        for key, value in audit.items():
            setattr(item, key, value)
    db.commit()
    return True


def init_T商品仕入_data(db: Session, 認証情報: Optional[Dict] = None):
    """T商品仕入の初期データを明細付きで作成"""
    if db.query(models.T商品仕入).filter(models.T商品仕入.明細SEQ == 0).first():
        return

    audit = create_audit_fields(認証情報)
    now = datetime.datetime.now()
    today = now.date()

    rng = random.Random(20260403)
    商品ID一覧 = [商品ID for 商品ID in INITIAL_PRODUCT_IDS if str(商品ID).startswith("Z") or 商品ID == "A001"]
    単価表 = dict(db.query(models.M商品.商品ID, models.M商品.仕入単価)
                .filter(models.M商品.商品ID.in_(商品ID一覧)).all())
    商品ID一覧 = [商品ID for 商品ID in 商品ID一覧 if 商品ID in 単価表]
    rng.shuffle(商品ID一覧)

    ticket_groups = [商品ID一覧[i:i + 3] for i in range(0, len(商品ID一覧), 3)]
    ticket_groups = [group for group in ticket_groups if group][:6]
    仕入日一覧 = sorted(today + timedelta(days=rng.randint(2, 5)) for _ in ticket_groups)

    for i, (商品グループ, 仕入日) in enumerate(zip(ticket_groups, 仕入日一覧), start=1):
        伝票番号 = f"HI{str(i).zfill(8)}"
        備考 = f"サンプル仕入{i}" if len(商品グループ) > 1 else ""

        明細一覧 = [
            schemas.T商品仕入明細Base(
                明細SEQ=SEQ, 商品ID=商品ID,
                仕入数量=rng.choice([100, 200, 300, 400, 500]),
                単価=単価表[商品ID],
            )
            for SEQ, 商品ID in enumerate(商品グループ, start=1)
        ]
        確定明細 = _確定明細(db, 明細一覧)
        税額 = 税額を確定(db, 仕入日.isoformat(), None,
                      ((明細["税率区分ID"], 明細["金額"]) for 明細 in 確定明細), 種別="仕入")
        _create_行一覧(db, 伝票番号, 仕入日.isoformat(), 備考, True, 確定明細, audit, 税額)
        税額明細を保存(db, models.T商品仕入_税額, "仕入伝票ID", 伝票番号, 税額, audit)

    db.commit()
    logger.info("Initialized T商品仕入 with detail rows")
