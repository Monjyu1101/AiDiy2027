# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import base64
import binascii
from datetime import date, datetime, timezone
import hashlib
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from typing import Annotated, Literal
from urllib.parse import quote
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, ValidationError, model_validator
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

import deps
from core_models.F文書 import F文書, F文書印刷確認, get_filing_db
from core_schema.common import ResponseBase

router = APIRouter(prefix="/core/F文書", tags=["F文書"])
最大ファイル = 10 * 1024 * 1024
最大本文 = 4 * ((最大ファイル + 2) // 3) + 64 * 1024
分類種別 = Literal["開発資料", "領収書", "その他", "売上伝票"]
保存用分類 = {"開発資料", "領収書", "その他", "売上伝票"}
安全な拡張子 = re.compile(r"[.][A-Za-z0-9]{1,12}")
保存名 = re.compile(r"[0-9a-f]{32}(?:[.][A-Za-z0-9]{1,12})?")
DB = Annotated[Session, Depends(get_filing_db)]


def 所有者(user=Depends(deps.get_現在利用者)) -> str:
    if not user.有効 or getattr(user, "認証種別", None) == "internal":
        raise HTTPException(403, "有効な利用者でログインしてください。")
    return user.利用者ID


所有ID = Annotated[str, Depends(所有者)]


def 暦日(value: str) -> str:
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError("日付は YYYY-MM-DD 形式で入力してください。")
    return value


日付文字列 = Annotated[str, AfterValidator(暦日)]
文書ID型 = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]


class 入力(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class 文書キー(入力):
    文書ID: 文書ID型


class 文書項目(入力):
    分類: 分類種別
    文書日付: 日付文字列
    タイトル: str = Field(min_length=1, max_length=160)
    取引先: str = Field(default="", max_length=160)
    金額: int | None = Field(default=None, strict=True, ge=0, le=999_999_999_999)
    備考: str = Field(default="", max_length=4000)


class 登録入力(文書項目):
    ファイル名: str = Field(min_length=1, max_length=240)
    ファイル内容: str = Field(min_length=4, max_length=4 * ((最大ファイル + 2) // 3))


class 変更入力(文書項目, 文書キー):
    有効: bool = Field(strict=True)


class 一覧入力(入力):
    分類: 分類種別 | None = None
    開始日付: 日付文字列 | None = None
    終了日付: 日付文字列 | None = None
    キーワード: str = Field(default="", max_length=160)
    無効も表示: bool = False
    ページ: int = Field(default=1, ge=1, le=100_000)

    @model_validator(mode="after")
    def 範囲確認(self):
        if self.開始日付 and self.終了日付 and self.開始日付 > self.終了日付:
            raise ValueError("開始日は終了日以前を指定してください。")
        return self


def 原本ルート():
    return Path.home() / ".aidiy" / "files"


def 原本パス(relative: str, *, create: bool = False) -> Path:
    parts = relative.split("/")
    if len(parts) != 2 or parts[0] not in 保存用分類 or not 保存名.fullmatch(parts[1]):
        raise OSError("Invalid filing path")
    root = 原本ルート()
    directory = root / parts[0]
    target = directory / parts[1]
    if root.is_symlink() or directory.is_symlink() or target.is_symlink():
        raise OSError("Linked filing path")
    absolute_root = root.parent.resolve() / root.name
    if target.resolve() != absolute_root / parts[0] / parts[1]:
        raise OSError("Redirected filing path")
    if create:
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        directory.mkdir(mode=0o700, exist_ok=True)
    return target


def 原本を保存(relative: str, content: bytes) -> None:
    path = 原本パス(relative, create=True)
    if path.exists():
        raise FileExistsError("Filing path already exists")
    temp = None
    try:
        with NamedTemporaryFile(prefix=".upload-", dir=path.parent, delete=False) as file:
            temp = Path(file.name)
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def 時計():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def 印刷確認一覧(db, ids):
    if not ids:
        return {}
    return dict(db.execute(select(F文書印刷確認.文書ID, F文書印刷確認.確認日時)
                           .where(F文書印刷確認.文書ID.in_(ids))).all())


def 表示(row, printed=None):
    data = {key: getattr(row, key) for key in (
        "文書ID", "文書日付", "分類", "タイトル", "取引先", "金額", "備考",
        "ファイル名", "バイト数", "有効", "登録日時", "更新日時",
    )}
    return {**data, "印刷確認日時": printed}


def 表示文書(db, row):
    return 表示(row, 印刷確認一覧(db, [row.文書ID]).get(row.文書ID))


def 所有文書(db, user, key):
    row = db.scalar(select(F文書).where(F文書.利用者ID == user, F文書.文書ID == key))
    if row is None:
        raise HTTPException(404, "文書が見つかりません。")
    return row


def 更新情報(db, user):
    count, changed = db.execute(select(func.count(), func.max(F文書.更新日時))
                                .where(F文書.利用者ID == user)).one()
    return {"件数": count, "最終更新日時": changed}


@router.post("/更新確認", response_model=ResponseBase)
def 更新確認(db: DB, user: 所有ID):
    return ResponseBase(status="OK", message="", data=更新情報(db, user))


@router.post("/一覧", response_model=ResponseBase)
def 一覧(req: 一覧入力, db: DB, user: 所有ID):
    db.execute(text("BEGIN"))
    cond = [F文書.利用者ID == user]
    if not req.無効も表示:
        cond.append(F文書.有効.is_(True))
    if req.分類:
        cond.append(F文書.分類 == req.分類)
    if req.開始日付:
        cond.append(F文書.文書日付 >= req.開始日付)
    if req.終了日付:
        cond.append(F文書.文書日付 <= req.終了日付)
    if req.キーワード:
        cond.append(or_(*(column.icontains(req.キーワード, autoescape=True) for column in
                          (F文書.タイトル, F文書.ファイル名, F文書.取引先, F文書.備考))))
    total = db.scalar(select(func.count()).select_from(F文書).where(*cond)) or 0
    page = min(req.ページ, max(1, (total + 29) // 30))
    rows = db.scalars(select(F文書).where(*cond)
                      .order_by(F文書.文書日付.desc(), F文書.登録日時.desc(), F文書.文書ID.desc())
                      .offset((page - 1) * 30).limit(30))
    rows = list(rows)
    printed = 印刷確認一覧(db, [row.文書ID for row in rows])
    return ResponseBase(status="OK", message="", data={"items": [表示(row, printed.get(row.文書ID)) for row in rows],
                        "total": total, "limit": 30, "ページ": page, "更新情報": 更新情報(db, user)})


@router.post("/取得", response_model=ResponseBase)
def 取得(req: 文書キー, db: DB, user: 所有ID):
    return ResponseBase(status="OK", message="", data=表示文書(db, 所有文書(db, user, req.文書ID)))


@router.post("/登録", response_model=ResponseBase, openapi_extra={"requestBody": {"required": True, "content": {
    "application/json": {"schema": 登録入力.model_json_schema()},
}}})
async def 登録(request: Request, db: DB, user: 所有ID):
    # 認証後に本文を受け、Content-Length が無い場合も総バイト数で止める。
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 最大本文:
            raise HTTPException(413, "ファイルは10 MiBまでです。")
        body.extend(chunk)
    return await run_in_threadpool(_登録保存, db, user, body)


def _登録保存(db, user, body):
    try:
        req = 登録入力.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "日付・分類・タイトル・金額・ファイルを確認してください。") from None
    filename = req.ファイル名
    if filename in {".", ".."} or any(c in filename for c in '/\\:') or any(ord(c) < 32 or ord(c) == 127 for c in filename):
        raise HTTPException(422, "ファイル名にパスや制御文字は使えません。")
    try:
        content = base64.b64decode(req.ファイル内容, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(422, "ファイル内容を読み取れません。") from None
    if not content:
        raise HTTPException(422, "空のファイルは登録できません。")
    if len(content) > 最大ファイル:
        raise HTTPException(413, "ファイルは10 MiBまでです。")
    now = 時計()
    key = uuid4().hex
    suffix = Path(filename).suffix
    relative = f"{req.分類}/{key}{suffix.lower() if 安全な拡張子.fullmatch(suffix) else ''}"
    row = F文書(**req.model_dump(exclude={"ファイル内容"}), 文書ID=key, 利用者ID=user,
              相対パス=relative, SHA256=hashlib.sha256(content).hexdigest(), バイト数=len(content),
              有効=True, 登録日時=now, 更新日時=now)
    db.add(row)
    db.flush()
    try:
        原本を保存(relative, content)
    except OSError:
        db.rollback()
        raise HTTPException(503, "原本を保存できませんでした。") from None
    # 公開済み原本が行の確定より先。確定できない場合は未登録の原本を保全する。
    db.commit()
    return ResponseBase(status="OK", message="文書を登録しました。", data=表示(row))


@router.post("/変更", response_model=ResponseBase)
def 変更(req: 変更入力, db: DB, user: 所有ID):
    row = 所有文書(db, user, req.文書ID)
    for key, value in req.model_dump(exclude={"文書ID"}).items():
        setattr(row, key, value)
    row.更新日時 = 時計()
    db.commit()
    return ResponseBase(status="OK", message="文書情報を更新しました。", data=表示文書(db, row))


@router.post("/印刷確認", response_model=ResponseBase)
def 印刷確認(req: 文書キー, db: DB, user: 所有ID):
    db.execute(text("BEGIN IMMEDIATE"))
    row = 所有文書(db, user, req.文書ID)
    if not row.有効:
        raise HTTPException(409, "無効な文書の印刷確認は登録できません。")
    confirmed = db.get(F文書印刷確認, row.文書ID)
    if confirmed is None:
        # 確認と新しい送信は同じSQLiteの書き込み順序で直列化する。
        from core_filing.jobs import F印刷, 処理中
        sending = db.scalar(select(F印刷.ID).where(F印刷.文書ID == row.文書ID,
                                                  F印刷.状態 == 処理中).limit(1))
        if sending is not None:
            raise HTTPException(409, "印刷送信中です。受付結果が確定してから記録してください。")
        stamp = 時計()
        db.add(F文書印刷確認(文書ID=row.文書ID, 確認日時=stamp))
        row.更新日時 = stamp
    else:
        stamp = confirmed.確認日時
    db.commit()
    return ResponseBase(status="OK", message="印刷済みを記録しました。", data=表示(row, stamp))


@router.post("/ファイル")
def ファイル(req: 文書キー, db: DB, user: 所有ID):
    row = 所有文書(db, user, req.文書ID)
    try:
        with 原本パス(row.相対パス).open("rb") as source:
            content = source.read(最大ファイル + 1)
    except OSError:
        raise HTTPException(503, "保存済み原本を読み込めません。") from None
    if len(content) != row.バイト数 or hashlib.sha256(content).hexdigest() != row.SHA256:
        raise HTTPException(503, "保存済み原本が登録時の内容と一致しません。")
    return Response(content, media_type="application/octet-stream", headers={
        "Content-Disposition": f"attachment; filename*=UTF-8''{quote(row.ファイル名, safe='')}",
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
    })
