# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

import deps
from apps_crud.M税率 import 監査値
from apps_models import C利用者, M税率区分, M税率設定
from apps_schema.M税率 import 税率区分キー, 税率区分入力, 税率設定キー, 税率設定入力
from apps_schema.common import ResponseBase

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


def 区分データ(row):
    return {"税率区分ID": row.税率区分ID, "税率区分名": row.税率区分名}


def 税率表示(rate):
    if rate == 0:
        return "0"
    return (format(rate.quantize(Decimal("0.01")), "f") if rate == rate.quantize(Decimal("0.01"))
            else format(rate.normalize(), "f"))


def 設定データ(day, rows):
    return {"税率適用日付": day.isoformat(), "明細": [
        {"税率区分ID": row.税率区分ID, "税率": 税率表示(row.税率)} for row in rows
    ]}


def 更新開始(db):
    # 区分削除と税率登録の参照チェックを同じ書き込みロック内で行う。
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")


def 該当設定(db, day):
    return list(db.scalars(select(M税率設定).where(M税率設定.税率適用日付 == day)
                           .order_by(M税率設定.税率区分ID)))


@区分ルーター.post("/一覧", response_model=ResponseBase)
def 区分一覧(db: DB, _利用者: 利用者):
    items = [区分データ(row) for row in db.scalars(select(M税率区分).order_by(M税率区分.税率区分ID))]
    return 結果("税率区分一覧を取得しました。", {"items": items, "total": len(items)})


@区分ルーター.post("/取得", response_model=ResponseBase)
def 区分取得(req: 税率区分キー, db: DB, _利用者: 利用者):
    row = db.get(M税率区分, req.税率区分ID)
    return 結果("税率区分を取得しました。", 区分データ(row)) if row else 拒否("NOT_FOUND", "税率区分が見つかりません。")


@区分ルーター.post("/登録", response_model=ResponseBase)
def 区分登録(req: 税率区分入力, db: DB, 利用者情報: 管理利用者):
    更新開始(db)
    if db.get(M税率区分, req.税率区分ID):
        return 拒否("ALREADY_EXISTS", "同じ税率区分IDが登録されています。")
    db.add(M税率区分(**req.model_dump(), **監査値(利用者情報.利用者ID, 利用者情報.利用者名, 新規=True)))
    db.commit()
    return 結果("税率区分を登録しました。")


@区分ルーター.post("/変更", response_model=ResponseBase)
def 区分変更(req: 税率区分入力, db: DB, 利用者情報: 管理利用者):
    更新開始(db)
    row = db.get(M税率区分, req.税率区分ID)
    if not row:
        return 拒否("NOT_FOUND", "税率区分が見つかりません。")
    row.税率区分名 = req.税率区分名
    for key, value in 監査値(利用者情報.利用者ID, 利用者情報.利用者名).items():
        setattr(row, key, value)
    db.commit()
    return 結果("税率区分を変更しました。")


@区分ルーター.post("/削除", response_model=ResponseBase)
def 区分削除(req: 税率区分キー, db: DB, _利用者: 管理利用者):
    更新開始(db)
    row = db.get(M税率区分, req.税率区分ID)
    if not row:
        return 拒否("NOT_FOUND", "税率区分が見つかりません。")
    if req.税率区分ID in (1, 2, 9):
        return 拒否("BUILTIN_CATEGORY", "初期の税率区分（1・2・9）は削除できません。")
    if db.scalar(select(M税率設定.税率区分ID)
                 .where(M税率設定.税率区分ID == req.税率区分ID).limit(1)) is not None:
        return 拒否("IN_USE", "税率設定で使われている区分は削除できません。")
    db.delete(row)
    db.commit()
    return 結果("税率区分を削除しました。")


@設定ルーター.post("/一覧", response_model=ResponseBase)
def 設定一覧(db: DB, _利用者: 利用者):
    by_date: dict[date, list[M税率設定]] = {}
    for row in db.scalars(select(M税率設定).order_by(M税率設定.税率適用日付.desc(), M税率設定.税率区分ID)):
        by_date.setdefault(row.税率適用日付, []).append(row)
    items = [設定データ(day, rows) for day, rows in by_date.items()]
    return 結果("税率設定一覧を取得しました。", {"items": items, "total": len(items)})


@設定ルーター.post("/取得", response_model=ResponseBase)
def 設定取得(req: 税率設定キー, db: DB, _利用者: 利用者):
    rows = 該当設定(db, req.税率適用日付)
    return 結果("税率設定を取得しました。", 設定データ(req.税率適用日付, rows)) if rows else 拒否("NOT_FOUND", "税率設定が見つかりません。")


def 設定保存(req, db, 利用者情報, *, 新規):
    更新開始(db)
    existing = {row.税率区分ID: row for row in 該当設定(db, req.税率適用日付)}
    if 新規 and existing:
        return 拒否("ALREADY_EXISTS", "同じ税率適用日付が登録されています。")
    if not 新規 and not existing:
        return 拒否("NOT_FOUND", "税率設定が見つかりません。")
    new = {row.税率区分ID: row.税率 for row in req.明細}
    known = set(db.scalars(select(M税率区分.税率区分ID).where(M税率区分.税率区分ID.in_(new))))
    if set(new) != known:
        return 拒否("INVALID_CATEGORY", "未登録の税率区分が指定されています。")
    if not {1, 2, 9}.issubset(new):
        return 拒否("REQUIRED_CATEGORY", "区分1・2・9の税率を指定してください。")
    for key, row in existing.items():
        if key not in new:
            db.delete(row)
        elif row.税率 != new[key]:
            row.税率 = new[key]
            for name, value in 監査値(利用者情報.利用者ID, 利用者情報.利用者名).items():
                setattr(row, name, value)
    for key in new.keys() - existing.keys():
        db.add(M税率設定(税率適用日付=req.税率適用日付, 税率区分ID=key, 税率=new[key],
                      **監査値(利用者情報.利用者ID, 利用者情報.利用者名, 新規=True)))
    db.commit()
    return 結果("税率設定を登録しました。" if 新規 else "税率設定を変更しました。")


@設定ルーター.post("/登録", response_model=ResponseBase)
def 設定登録(req: 税率設定入力, db: DB, 利用者情報: 管理利用者):
    return 設定保存(req, db, 利用者情報, 新規=True)


@設定ルーター.post("/変更", response_model=ResponseBase)
def 設定変更(req: 税率設定入力, db: DB, 利用者情報: 管理利用者):
    return 設定保存(req, db, 利用者情報, 新規=False)


@設定ルーター.post("/削除", response_model=ResponseBase)
def 設定削除(req: 税率設定キー, db: DB, _利用者: 管理利用者):
    更新開始(db)
    rows = 該当設定(db, req.税率適用日付)
    if not rows:
        return 拒否("NOT_FOUND", "税率設定が見つかりません。")
    for row in rows:
        db.delete(row)
    db.commit()
    return 結果("税率設定を削除しました。")
