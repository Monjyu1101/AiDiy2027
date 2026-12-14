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

router = APIRouter(prefix="/apps/M取引先", tags=["M取引先"])


@router.post("/一覧", response_model=schemas.ResponseBase)
def list_M取引先(
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    query = db.query(models.M取引先)
    total = query.count()
    items = query.order_by(models.M取引先.取引先ID).limit(MAX_ITEMS).all()

    return schemas.ResponseBase(
        status="OK",
        message="取引先一覧を取得しました",
        data={
            "items": [schemas.M取引先.from_orm(item) for item in items],
            "total": total,
            "limit": MAX_ITEMS
        }
    )


@router.post("/取得", response_model=schemas.ResponseBase)
def get_M取引先(
    request: schemas.M取引先Get,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    item = crud.get_M取引先(db, request.取引先ID)
    if not item:
        return schemas.ResponseBase(status="NG", message="指定された取引先が見つかりません", error={"code": "NOT_FOUND"})

    return schemas.ResponseBase(
        status="OK",
        message="取引先情報を取得しました",
        data=schemas.M取引先.from_orm(item)
    )


@router.post("/登録", response_model=schemas.ResponseBase)
def create_M取引先(
    http_request: Request,
    request: schemas.M取引先Create,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    existing = crud.get_M取引先(db, request.取引先ID)
    if existing:
        return schemas.ResponseBase(status="NG", message="この取引先IDは既に登録されています", error={"code": "DUPLICATE"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    item = crud.create_M取引先(db, request, 認証情報=認証情報)
    return schemas.ResponseBase(
        status="OK",
        message="取引先を作成しました",
        data=schemas.M取引先.from_orm(item)
    )


@router.post("/変更", response_model=schemas.ResponseBase)
def update_M取引先(
    http_request: Request,
    request: schemas.M取引先Update,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    item = crud.get_M取引先(db, request.取引先ID)
    if not item:
        return schemas.ResponseBase(status="NG", message="指定された取引先が見つかりません", error={"code": "NOT_FOUND"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    更新項目 = crud.create_audit_fields(認証情報, is_update=True)

    if request.取引先名 is not None:
        item.取引先名 = request.取引先名
    if request.取引先分類ID is not None:
        item.取引先分類ID = request.取引先分類ID
    if "インボイス登録番号" in request.model_fields_set:
        item.インボイス登録番号 = request.インボイス登録番号
    if "非課税取引先チェック_売上時" in request.model_fields_set:
        item.非課税取引先チェック_売上時 = request.非課税取引先チェック_売上時
    if "非課税取引先チェック_仕入時" in request.model_fields_set:
        item.非課税取引先チェック_仕入時 = request.非課税取引先チェック_仕入時
    if request.取引先郵便番号 is not None:
        item.取引先郵便番号 = request.取引先郵便番号
    if request.取引先住所 is not None:
        item.取引先住所 = request.取引先住所
    if request.取引先電話番号 is not None:
        item.取引先電話番号 = request.取引先電話番号
    if "取引先FAX番号" in request.model_fields_set:
        item.取引先FAX番号 = request.取引先FAX番号
    if request.取引先メールアドレス is not None:
        item.取引先メールアドレス = request.取引先メールアドレス
    if request.取引先備考 is not None:
        item.取引先備考 = request.取引先備考
    if request.有効 is not None:
        item.有効 = request.有効

    for key, value in 更新項目.items():
        setattr(item, key, value)

    db.commit()
    db.refresh(item)

    return schemas.ResponseBase(
        status="OK",
        message="取引先を更新しました",
        data=schemas.M取引先.from_orm(item)
    )


@router.post("/削除", response_model=schemas.ResponseBase)
def delete_M取引先(
    http_request: Request,
    request: schemas.M取引先Delete,
    db: Session = Depends(deps.get_apps_db),
    現在利用者: models.C利用者 = Depends(deps.get_現在利用者)
):
    item = crud.get_M取引先(db, request.取引先ID)
    if not item:
        return schemas.ResponseBase(status="NG", message="指定された取引先が見つかりません", error={"code": "NOT_FOUND"})

    認証情報 = 操作者情報(http_request, 現在利用者)
    更新項目 = crud.create_audit_fields(認証情報, is_update=True)
    item.有効 = False
    for key, value in 更新項目.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)

    return schemas.ResponseBase(
        status="OK",
        message="取引先の有効をオフにしました",
        data=schemas.M取引先.from_orm(item)
    )
