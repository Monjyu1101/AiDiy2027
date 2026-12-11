# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from fastapi import APIRouter, Depends, Request
from audit_request import 操作者情報
from sqlalchemy.orm import Session
import apps_schema as schemas, apps_crud as crud, deps, apps_models as models
MAX_ITEMS = 10000

router = APIRouter(prefix="/apps/M生産工程", tags=["M生産工程"])


@router.post("/一覧", response_model=schemas.ResponseBase)
def list_M生産工程(
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    query = db.query(models.M生産工程)
    total = query.count()
    items = query.order_by(models.M生産工程.生産工程ID).limit(MAX_ITEMS).all()

    return schemas.ResponseBase(
        status="OK",
        message="生産工程一覧を取得しました",
        data={
            "items": [schemas.M生産工程.from_orm(item) for item in items],
            "total": total,
            "limit": MAX_ITEMS
        }
    )


@router.post("/取得", response_model=schemas.ResponseBase)
def get_M生産工程(
    request: schemas.M生産工程Get,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    item = crud.get_M生産工程(db, request.生産工程ID)
    if not item:
        return schemas.ResponseBase(status="NG", message="指定された生産工程が見つかりません", error={"code": "NOT_FOUND"})

    return schemas.ResponseBase(
        status="OK",
        message="生産工程情報を取得しました",
        data=schemas.M生産工程.from_orm(item)
    )


@router.post("/登録", response_model=schemas.ResponseBase)
def create_M生産工程(
    http_request: Request,
    request: schemas.M生産工程Create,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    existing = crud.get_M生産工程(db, request.生産工程ID)
    if existing:
        return schemas.ResponseBase(status="NG", message="この生産工程IDは既に登録されています", error={"code": "DUPLICATE"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    item = crud.create_M生産工程(db, request, 認証情報=認証情報)
    return schemas.ResponseBase(
        status="OK",
        message="生産工程を作成しました",
        data=schemas.M生産工程.from_orm(item)
    )


@router.post("/変更", response_model=schemas.ResponseBase)
def update_M生産工程(
    http_request: Request,
    request: schemas.M生産工程Update,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    item = crud.get_M生産工程(db, request.生産工程ID)
    if not item:
        return schemas.ResponseBase(status="NG", message="指定された生産工程が見つかりません", error={"code": "NOT_FOUND"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    更新項目 = crud.create_audit_fields(認証情報, is_update=True)

    if request.生産工程名 is not None:
        item.生産工程名 = request.生産工程名
    if request.生産工程備考 is not None:
        item.生産工程備考 = request.生産工程備考
    if request.有効 is not None:
        item.有効 = request.有効

    for key, value in 更新項目.items():
        setattr(item, key, value)

    db.commit()
    db.refresh(item)

    return schemas.ResponseBase(
        status="OK",
        message="生産工程を更新しました",
        data=schemas.M生産工程.from_orm(item)
    )


@router.post("/削除", response_model=schemas.ResponseBase)
def delete_M生産工程(
    http_request: Request,
    request: schemas.M生産工程Delete,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    item = crud.get_M生産工程(db, request.生産工程ID)
    if not item:
        return schemas.ResponseBase(status="NG", message="指定された生産工程が見つかりません", error={"code": "NOT_FOUND"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    更新項目 = crud.create_audit_fields(認証情報, is_update=True)
    item.有効 = False
    for key, value in 更新項目.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)

    return schemas.ResponseBase(
        status="OK",
        message="生産工程の有効をオフにしました",
        data=schemas.M生産工程.from_orm(item)
    )
