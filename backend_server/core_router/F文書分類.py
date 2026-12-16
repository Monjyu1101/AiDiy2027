# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import Field, StrictBool
from sqlalchemy import func, or_, select, text

from audit_columns import 保守列
from core_crud.utils import create_audit_fields, update_audit_fields
from core_filing import devices, listing
from core_models.F文書内容 import F文書分類, F文書分類入力条件
from core_router.F文書処理 import 管理者
from core_router.F文書内容 import DB, 所有ID, 入力, 分類ID型, 分類候補, 分類表示, 時計, 監査情報
from core_schema.common import ResponseBase

router = APIRouter(prefix="/core/F文書分類", tags=["F文書分類"])


class 一覧条件(入力):
    無効も表示: bool = False
    件数制限: bool = False
    ページ: int | None = Field(default=None, ge=1, le=100_000)
    列フィルタ: listing.ColumnFilters = Field(default_factory=dict)


class 分類キー(入力):
    文書分類ID: 分類ID型


class 必須項目設定(入力):
    文書日付: StrictBool = True
    タイトル: StrictBool = True
    取引先ID: StrictBool = False
    取引先名: StrictBool = False
    金額: StrictBool = False
    伝票番号: StrictBool = False
    備考: StrictBool = False


class 新規分類(入力):
    必須項目: 必須項目設定 | None = None
    文書分類名: str = Field(min_length=1, max_length=80)
    プリンター: str | None = Field(default=None, min_length=1, max_length=240)


class 変更分類(新規分類, 分類キー):
    有効: bool = Field(strict=True)


def ok(data):
    return ResponseBase(status="OK", message="", data=data)


def 設定を反映(row, rules, audit, now):
    if rules is None:
        return
    changes = rules.model_dump(exclude_unset=True)
    current = row.必須項目()
    updated = {**current, **changes}
    if updated == current:
        return
    if row.入力条件 is None:
        row.入力条件 = F文書分類入力条件(設定=updated, **create_audit_fields(audit, timestamp=now))
    else:
        row.入力条件.設定 = updated
        for key, value in update_audit_fields(audit, timestamp=now).items():
            setattr(row.入力条件, key, value)


@router.post("/一覧", response_model=ResponseBase)
def 一覧(req: 一覧条件, db: DB, user: 所有ID):
    if req.ページ is None:
        # 編集画面の分類候補は既存の配列形式のまま返す。
        return ok(分類候補(db, not req.無効も表示, limit=listing.件数上限 if req.件数制限 else None))
    model = F文書分類
    cond = [] if req.無効も表示 else [model.有効.is_(True)]
    count = select(func.count()).select_from(model)
    base_total = db.scalar(count.where(*cond)) or 0
    for field in ("文書分類ID", "文書分類名", "プリンター"):
        if value := req.列フィルタ.get(field):
            match = listing.部分一致(getattr(model, field), value)
            if field == "プリンター" and value in "F文書印刷の既定":
                match = or_(match, model.プリンター.is_(None))
            cond.append(match)
    if req.列フィルタ.get("有効") in {"有効", "無効"}:
        cond.append(model.有効.is_(req.列フィルタ["有効"] == "有効"))
    total = db.scalar(count.where(*cond)) if any(req.列フィルタ.values()) else base_total
    shown, page, offset, size = listing.ページ範囲(total, req.ページ, req.件数制限)
    rows = db.scalars(select(model).where(*cond).order_by(model.文書分類名, model.文書分類ID)
                      .offset(offset).limit(size))
    return ok({"items": [分類表示(row) for row in rows], "total": shown, "total_all": base_total,
               "ページ": page, "limit": listing.ページ件数})


@router.post("/取得", response_model=ResponseBase)
def 取得(req: 分類キー, db: DB, user: 所有ID):
    row = db.get(F文書分類, req.文書分類ID)
    if not row:
        raise HTTPException(404, "文書分類が見つかりません。")
    return ok({**分類表示(row), **{key: getattr(row, key) for key in 保守列}})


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
def 登録(req: 新規分類, db: DB, admin: 管理者, audit: 監査情報):
    印刷先確認(req.プリンター)
    db.execute(text("BEGIN IMMEDIATE"))
    名確認(db, req.文書分類名)
    now = 時計()
    row = F文書分類(文書分類ID="F-" + uuid4().hex[:24], 文書分類名=req.文書分類名, プリンター=req.プリンター, 有効=True, **create_audit_fields(audit, timestamp=now))
    設定を反映(row, req.必須項目, audit, now)
    db.add(row)
    db.commit()
    return ok(分類表示(row))


@router.post("/変更", response_model=ResponseBase)
def 変更(req: 変更分類, db: DB, admin: 管理者, audit: 監査情報):
    db.execute(text("BEGIN IMMEDIATE"))
    row = db.get(F文書分類, req.文書分類ID)
    if not row:
        raise HTTPException(404, "文書分類が見つかりません。")
    if not req.有効 and row.文書分類ID == "売上伝票":
        raise HTTPException(409, "F文書発行で使う売上伝票の文書分類は無効にできません。")
    名確認(db, req.文書分類名, row.文書分類ID)
    if "プリンター" in req.model_fields_set and req.プリンター != row.プリンター:
        印刷先確認(req.プリンター)
        row.プリンター = req.プリンター
    row.文書分類名, row.有効 = req.文書分類名, req.有効
    now = 時計()
    設定を反映(row, req.必須項目, audit, now)
    for key, value in update_audit_fields(audit, timestamp=now).items():
        setattr(row, key, value)
    db.commit()
    return ok(分類表示(row))
