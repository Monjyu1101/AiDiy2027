# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

import deps
from audit_request import 操作者情報
from apps_crud.utils import create_audit_fields, update_audit_fields
from apps_models import C利用者, M税率区分, M税率設定
from apps_schema.M税率 import 税率区分キー, 税率区分入力, 税率設定キー, 税率設定入力
from apps_schema.common import ListRequest, ResponseBase
from list_controls import get_list_limit, should_show_inactive

区分ルーター = APIRouter(prefix="/apps/M税率区分", tags=["M税率区分"])
設定ルーター = APIRouter(prefix="/apps/M税率設定", tags=["M税率設定"])
DB = Annotated[Session, Depends(deps.get_apps_db)]
利用者 = Annotated[C利用者, Depends(deps.get_現在利用者)]


def 管理者(現在利用者: 利用者):
    if 現在利用者.権限ID != "1":
        raise HTTPException(403, "システム管理者のみ変更できます。")
    return 現在利用者


管理利用者 = Annotated[C利用者, Depends(管理者)]


def 結果(message, data=None):
    return ResponseBase(message=message, data=data)


def 拒否(code, message):
    return ResponseBase(status="NG", message=message, error={"code": code})


基本区分 = {1, 2, 9}


def 管理項目(row):
    return {key: getattr(row, key) for key in (
        "有効", "登録日時", "登録利用者ID", "登録利用者名", "登録端末ID",
        "更新日時", "更新利用者ID", "更新利用者名", "更新端末ID",
    )}


def 区分データ(row):
    return {
        "税率区分ID": row.税率区分ID, "税率区分名": row.税率区分名,
        "税率区分備考": row.税率区分備考, **管理項目(row),
    }


def 税率表示(rate):
    if rate == 0:
        return "0"
    return (format(rate.quantize(Decimal("0.01")), "f") if rate == rate.quantize(Decimal("0.01"))
            else format(rate.normalize(), "f"))


def 設定データ(day, rows):
    return {"税率適用日付": day.isoformat(), **管理項目(rows[0]), "明細": [
        {"税率区分ID": row.税率区分ID, "税率": 税率表示(row.税率)} for row in rows
    ]}


def 更新開始(db):
    # 区分削除と税率登録の参照チェックを同じ書き込みロック内で行う。
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")


def 該当設定(db, day):
    return list(db.scalars(select(M税率設定).where(M税率設定.税率適用日付 == day)
                           .order_by(M税率設定.税率区分ID)))


@区分ルーター.post("/一覧", response_model=ResponseBase)
def 区分一覧(db: DB, _利用者: 利用者, request: ListRequest | None = None):
    query = select(M税率区分)
    if not should_show_inactive(request):
        query = query.where(M税率区分.有効.is_(True))
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    limit = get_list_limit(request)
    items = [区分データ(row) for row in db.scalars(query.order_by(M税率区分.税率区分ID).limit(limit))]
    return 結果("税率区分一覧を取得しました。", {"items": items, "total": total, "limit": limit})


@区分ルーター.post("/取得", response_model=ResponseBase)
def 区分取得(req: 税率区分キー, db: DB, _利用者: 利用者):
    row = db.get(M税率区分, req.税率区分ID)
    return 結果("税率区分を取得しました。", 区分データ(row)) if row else 拒否("NOT_FOUND", "税率区分が見つかりません。")


@区分ルーター.post("/登録", response_model=ResponseBase)
def 区分登録(http_request: Request, req: 税率区分入力, db: DB, 利用者情報: 管理利用者):
    更新開始(db)
    if db.get(M税率区分, req.税率区分ID):
        return 拒否("ALREADY_EXISTS", "同じ税率区分IDが登録されています。")
    db.add(M税率区分(**req.model_dump(), **create_audit_fields(操作者情報(http_request, 利用者情報))))
    db.commit()
    return 結果("税率区分を登録しました。")


@区分ルーター.post("/変更", response_model=ResponseBase)
def 区分変更(http_request: Request, req: 税率区分入力, db: DB, 利用者情報: 管理利用者):
    更新開始(db)
    row = db.get(M税率区分, req.税率区分ID)
    if not row:
        return 拒否("NOT_FOUND", "税率区分が見つかりません。")
    if req.税率区分ID in 基本区分 and not req.有効:
        return 拒否("BUILTIN_CATEGORY", "初期の税率区分（1・2・9）は無効にできません。")
    row.税率区分名 = req.税率区分名
    row.税率区分備考 = req.税率区分備考
    row.有効 = req.有効
    for key, value in update_audit_fields(操作者情報(http_request, 利用者情報)).items():
        setattr(row, key, value)
    db.commit()
    return 結果("税率区分を変更しました。")


@区分ルーター.post("/削除", response_model=ResponseBase)
def 区分削除(http_request: Request, req: 税率区分キー, db: DB, 利用者情報: 管理利用者):
    更新開始(db)
    row = db.get(M税率区分, req.税率区分ID)
    if not row:
        return 拒否("NOT_FOUND", "税率区分が見つかりません。")
    if req.税率区分ID in 基本区分:
        return 拒否("BUILTIN_CATEGORY", "初期の税率区分（1・2・9）は無効にできません。")
    row.有効 = False
    for key, value in update_audit_fields(操作者情報(http_request, 利用者情報)).items():
        setattr(row, key, value)
    db.commit()
    return 結果("税率区分の有効をオフにしました。")


@設定ルーター.post("/一覧", response_model=ResponseBase)
def 設定一覧(db: DB, _利用者: 利用者, request: ListRequest | None = None):
    dates = select(M税率設定.税率適用日付).distinct()
    if not should_show_inactive(request):
        dates = dates.where(M税率設定.有効.is_(True))
    total = db.scalar(select(func.count()).select_from(dates.subquery()))
    limit = get_list_limit(request)
    dates = dates.order_by(M税率設定.税率適用日付.desc()).limit(limit)
    by_date: dict[date, list[M税率設定]] = {}
    rows = select(M税率設定).where(M税率設定.税率適用日付.in_(dates)).order_by(
        M税率設定.税率適用日付.desc(), M税率設定.税率区分ID
    )
    for row in db.scalars(rows):
        by_date.setdefault(row.税率適用日付, []).append(row)
    items = [設定データ(day, rows) for day, rows in by_date.items()]
    return 結果("税率設定一覧を取得しました。", {"items": items, "total": total, "limit": limit})


@設定ルーター.post("/取得", response_model=ResponseBase)
def 設定取得(req: 税率設定キー, db: DB, _利用者: 利用者):
    rows = 該当設定(db, req.税率適用日付)
    return 結果("税率設定を取得しました。", 設定データ(req.税率適用日付, rows)) if rows else 拒否("NOT_FOUND", "税率設定が見つかりません。")


def 設定保存(req, db, audit_actor, *, 新規):
    更新開始(db)
    existing = {row.税率区分ID: row for row in 該当設定(db, req.税率適用日付)}
    if 新規 and existing:
        return 拒否("ALREADY_EXISTS", "同じ税率適用日付が登録されています。")
    if not 新規 and not existing:
        return 拒否("NOT_FOUND", "税率設定が見つかりません。")
    new = {row.税率区分ID: row.税率 for row in req.明細}
    categories = {row.税率区分ID: row.有効 for row in db.scalars(
        select(M税率区分).where(M税率区分.税率区分ID.in_(new))
    )}
    if set(new) != set(categories):
        return 拒否("INVALID_CATEGORY", "未登録の税率区分が指定されています。")
    if any(not categories[key] for key in new.keys() - existing.keys()):
        return 拒否("INACTIVE_CATEGORY", "無効の税率区分は新たに設定できません。")
    if not 基本区分.issubset(new):
        return 拒否("REQUIRED_CATEGORY", "区分1・2・9の税率を指定してください。")
    audit = create_audit_fields(audit_actor, is_update=not 新規)
    # 有効状態と監査項目は適用日単位で全明細に揃える。
    if not 新規:
        first = next(iter(existing.values()))
        audit.update({key: value for key, value in 管理項目(first).items() if key.startswith("登録")})
    for key, row in existing.items():
        if key not in new:
            db.delete(row)
        else:
            row.税率 = new[key]
            row.有効 = req.有効
            for name, value in audit.items():
                setattr(row, name, value)
    for key in new.keys() - existing.keys():
        db.add(M税率設定(税率適用日付=req.税率適用日付, 税率区分ID=key, 税率=new[key],
                      有効=req.有効, **audit))
    db.commit()
    return 結果("税率設定を登録しました。" if 新規 else "税率設定を変更しました。")


@設定ルーター.post("/登録", response_model=ResponseBase)
def 設定登録(http_request: Request, req: 税率設定入力, db: DB, 利用者情報: 管理利用者):
    return 設定保存(req, db, 操作者情報(http_request, 利用者情報), 新規=True)


@設定ルーター.post("/変更", response_model=ResponseBase)
def 設定変更(http_request: Request, req: 税率設定入力, db: DB, 利用者情報: 管理利用者):
    return 設定保存(req, db, 操作者情報(http_request, 利用者情報), 新規=False)


@設定ルーター.post("/削除", response_model=ResponseBase)
def 設定削除(http_request: Request, req: 税率設定キー, db: DB, 利用者情報: 管理利用者):
    更新開始(db)
    result = db.execute(update(M税率設定).where(M税率設定.税率適用日付 == req.税率適用日付)
                        .values(有効=False, **update_audit_fields(操作者情報(http_request, 利用者情報))))
    if not result.rowcount:
        return 拒否("NOT_FOUND", "税率設定が見つかりません。")
    db.commit()
    return 結果("税率設定の有効をオフにしました。")
