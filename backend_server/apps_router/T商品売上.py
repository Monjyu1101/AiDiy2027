# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from fastapi import APIRouter, Depends, Request
from audit_request import 端末ID, 操作者情報
from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, text
from apps_crud.T商品売上 import 計算_T商品売上税額 as preview_T商品売上税額
from typing import Optional
import apps_schema as schemas, apps_crud as crud, deps, apps_models as models
from core_crud.C採番 import 次の採番値

MAX_ITEMS = 10000

router = APIRouter(prefix="/apps/T商品売上", tags=["T商品売上"])
明細行 = aliased(models.T商品売上)


@router.post("/一覧", response_model=schemas.ResponseBase)
def list_T商品売上(
    request: Optional[schemas.ListRequest] = None,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    query = db.query(models.T商品売上).filter(models.T商品売上.明細SEQ == 0)
    if request and request.開始日付:
        query = query.filter(func.date(models.T商品売上.売上日) >= request.開始日付)
    if request and request.終了日付:
        query = query.filter(func.date(models.T商品売上.売上日) <= request.終了日付)
    if request and request.商品ID:
        query = query.filter(
            db.query(明細行)
            .filter(
                明細行.売上伝票ID == models.T商品売上.売上伝票ID,
                明細行.明細SEQ > 0,
                明細行.商品ID == request.商品ID,
            )
            .exists()
        )

    total = query.count()
    headers = query.order_by(models.T商品売上.売上日.desc()).limit(MAX_ITEMS).all()
    items = [crud.build_T商品売上_data(db, crud.get_T商品売上(db, item.売上伝票ID)) for item in headers]

    return schemas.ResponseBase(
        status="OK",
        message="商品売上一覧を取得しました",
        data={"items": items, "total": total, "limit": MAX_ITEMS}
    )


@router.post("/取得", response_model=schemas.ResponseBase)
def get_T商品売上(
    request: schemas.T商品売上Get,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    行一覧 = crud.get_T商品売上(db, request.売上伝票ID)
    if not 行一覧:
        return schemas.ResponseBase(status="NG", message="指定された売上伝票が見つかりません", error={"code": "NOT_FOUND"})

    return schemas.ResponseBase(
        status="OK",
        message="商品売上情報を取得しました",
        data=crud.build_T商品売上_data(db, 行一覧)
    )


@router.post("/税額計算", response_model=schemas.ResponseBase)
def 計算_T商品売上税額(
    request: schemas.T商品売上Create,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者),
):
    try:
        税額 = preview_T商品売上税額(db, request)
    except ValueError as exc:
        return schemas.ResponseBase(status="NG", message=str(exc), error={"code": "VALIDATION_ERROR"})
    return schemas.ResponseBase(status="OK", message="伝票税額を計算しました。", data=税額)


@router.post("/登録", response_model=schemas.ResponseBase)
def create_T商品売上(
    http_request: Request,
    request: schemas.T商品売上Create,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    if not request.売上伝票ID:
        番号 = 次の採番値("T商品売上", 現在利用者, 端末=端末ID(http_request))
        if 番号 is None:
            return schemas.ResponseBase(status="NG", message="有効な採番設定が見つかりません", error={"code": "NUMBERING_NOT_FOUND"})
        request.売上伝票ID = f"HO{番号:08d}"

    db.execute(text("BEGIN IMMEDIATE"))
    existing = crud.get_T商品売上ヘッダ(db, request.売上伝票ID)
    if existing:
        return schemas.ResponseBase(status="NG", message="この売上伝票IDは既に登録されています", error={"code": "DUPLICATE"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    try:
        行一覧 = crud.create_T商品売上(db, request, 認証情報=認証情報)
    except ValueError as exc:
        db.rollback()
        return schemas.ResponseBase(status="NG", message=str(exc), error={"code": "VALIDATION_ERROR"})
    return schemas.ResponseBase(
        status="OK",
        message=f"商品売上を作成しました（伝票ID: {request.売上伝票ID}）",
        data=crud.build_T商品売上_data(db, 行一覧)
    )


@router.post("/変更", response_model=schemas.ResponseBase)
def update_T商品売上(
    http_request: Request,
    request: schemas.T商品売上Update,
    売上伝票ID: str,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    db.execute(text("BEGIN IMMEDIATE"))
    header = crud.get_T商品売上ヘッダ(db, 売上伝票ID)
    if not header:
        return schemas.ResponseBase(status="NG", message="指定された売上伝票が見つかりません", error={"code": "NOT_FOUND"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    try:
        行一覧 = crud.update_T商品売上(db, 売上伝票ID, request, 認証情報=認証情報)
    except ValueError as exc:
        db.rollback()
        return schemas.ResponseBase(status="NG", message=str(exc), error={"code": "VALIDATION_ERROR"})

    return schemas.ResponseBase(
        status="OK",
        message="商品売上を更新しました",
        data=crud.build_T商品売上_data(db, 行一覧)
    )


@router.post("/削除", response_model=schemas.ResponseBase)
def delete_T商品売上(
    http_request: Request,
    request: schemas.T商品売上Delete,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    header = crud.get_T商品売上ヘッダ(db, request.売上伝票ID)
    if not header:
        return schemas.ResponseBase(status="NG", message="指定された売上伝票が見つかりません", error={"code": "NOT_FOUND"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    success = crud.delete_T商品売上(db, request.売上伝票ID, 認証情報=認証情報)
    if not success:
        return schemas.ResponseBase(status="NG", message="商品売上の削除に失敗しました", error={"code": "DELETE_FAILED"})

    行一覧 = crud.get_T商品売上(db, request.売上伝票ID)
    return schemas.ResponseBase(
        status="OK",
        message="商品売上の有効をオフにしました",
        data=crud.build_T商品売上_data(db, 行一覧)
    )
