# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import Field
from sqlalchemy import select, text

from core_filing import devices
from core_models.F文書内容 import F文書分類
from core_router.F処理 import 管理者
from core_router.F文書内容 import DB, 所有ID, 入力, 分類ID型, 分類候補, 時計
from core_schema.common import ResponseBase

router = APIRouter(prefix="/core/F文書分類", tags=["F文書分類"])


class 一覧条件(入力):
    無効も表示: bool = False


class 分類キー(入力):
    文書分類ID: 分類ID型


class 新規分類(入力):
    文書分類名: str = Field(min_length=1, max_length=80)
    プリンター: str | None = Field(default=None, min_length=1, max_length=240)


class 変更分類(新規分類, 分類キー):
    有効: bool = Field(strict=True)


def ok(data):
    return ResponseBase(status="OK", message="", data=data)


def visible(row):
    return {"文書分類ID": row.文書分類ID, "文書分類名": row.文書分類名, "有効": row.有効, "プリンター": row.プリンター}


@router.post("/一覧", response_model=ResponseBase)
def 一覧(req: 一覧条件, db: DB, user: 所有ID):
    return ok(分類候補(db, not req.無効も表示))


@router.post("/取得", response_model=ResponseBase)
def 取得(req: 分類キー, db: DB, user: 所有ID):
    row = db.get(F文書分類, req.文書分類ID)
    if not row:
        raise HTTPException(404, "文書分類が見つかりません。")
    return ok(visible(row))


def 名確認(db, name, key=None):
    if not name.isprintable():
        raise HTTPException(422, "文書分類名に制御文字は使えません。")
    existing = db.scalar(select(F文書分類).where(F文書分類.文書分類名 == name))
    if existing and existing.文書分類ID != key:
        raise HTTPException(409, "同じ文書分類名が登録されています。")


def 印刷先確認(name):
    if name is None:
        return
    try:
        if not name.isprintable() or name not in devices.printers():
            raise HTTPException(422, "Coreホストの一覧にあるプリンターを指定してください。")
    except devices.DeviceError as exc:
        raise HTTPException(503, str(exc)) from None


@router.post("/登録", response_model=ResponseBase)
def 登録(req: 新規分類, db: DB, admin: 管理者):
    印刷先確認(req.プリンター)
    db.execute(text("BEGIN IMMEDIATE"))
    名確認(db, req.文書分類名)
    row = F文書分類(文書分類ID="F-" + uuid4().hex[:24], 文書分類名=req.文書分類名, プリンター=req.プリンター, 有効=True, 更新日時=時計())
    db.add(row)
    db.commit()
    return ok(visible(row))


@router.post("/変更", response_model=ResponseBase)
def 変更(req: 変更分類, db: DB, admin: 管理者):
    db.execute(text("BEGIN IMMEDIATE"))
    row = db.get(F文書分類, req.文書分類ID)
    if not row:
        raise HTTPException(404, "文書分類が見つかりません。")
    if not req.有効 and row.文書分類ID == "売上伝票":
        raise HTTPException(409, "F発行で使う売上伝票の文書分類は無効にできません。")
    名確認(db, req.文書分類名, row.文書分類ID)
    if "プリンター" in req.model_fields_set and req.プリンター != row.プリンター:
        印刷先確認(req.プリンター)
        row.プリンター = req.プリンター
    row.文書分類名, row.有効, row.更新日時 = req.文書分類名, req.有効, 時計()
    db.commit()
    return ok(visible(row))
