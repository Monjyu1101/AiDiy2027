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
import httpx
from audit_columns import 保守列
from audit_request import 操作者情報
from core_crud.utils import create_audit_fields, update_audit_fields
from core_filing import listing, naming, receipt, staging
from core_models.F文書内容 import F文書内容, F文書分類, F文書印刷確認, 初期文書分類, get_filing_db
from core_models.F文書内容 import 文書採番エラー, 文書伝票IDを採番
from core_schema.common import ResponseBase

router = APIRouter(prefix="/core/F文書内容", tags=["F文書内容"])
最大ファイル = 10 * 1024 * 1024
最大本文 = 4 * ((最大ファイル + 2) // 3) + 64 * 1024
追加分類ID = re.compile(r"F-[0-9a-f]{24}")
分類ID型 = Annotated[str, Field(min_length=1, max_length=40)]
保存名 = re.compile(r"[0-9a-f]{32}(?:[.][A-Za-z0-9]{1,12})?")
DB = Annotated[Session, Depends(get_filing_db)]
AppsDB = Annotated[Session, Depends(deps.get_apps_db)]


def 所有者(user=Depends(deps.get_現在利用者)) -> str:
    if not user.有効 or getattr(user, "認証種別", None) == "internal":
        raise HTTPException(403, "有効な利用者でログインしてください。")
    return user.利用者ID


所有ID = Annotated[str, Depends(所有者)]


def 監査主体(request: Request, user=Depends(deps.get_現在利用者)):
    return 操作者情報(request, user)


監査情報 = Annotated[dict, Depends(監査主体)]


def 暦日(value: str) -> str:
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError("日付は YYYY-MM-DD 形式で入力してください。")
    return value


日付文字列 = Annotated[str, AfterValidator(暦日)]
文書ID型 = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]


class 入力(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class 解析入力(入力):
    モデル: str = Field(min_length=1, max_length=320)
    形式: Literal["jpeg", "pdf", "text"]
    ファイル内容: str = Field(min_length=4, max_length=receipt.B64_LIMIT)


class 文書キー(入力):
    文書ID: 文書ID型


class 発行キー(入力):
    採番ID: str = Field(min_length=1, max_length=40)
    伝票番号: str = Field(min_length=1, max_length=100)


class 文書項目(入力):
    文書分類ID: 分類ID型
    文書日付: 日付文字列 | Literal[""] = ""
    タイトル: str = Field(default="", max_length=160)
    伝票番号: str = Field(default="", max_length=100)
    取引先ID: str | None = Field(default=None, min_length=1, max_length=100)
    取引先名: str = Field(default="", max_length=160)
    金額: int | None = Field(default=None, strict=True, ge=0, le=999_999_999_999)
    備考: str = Field(default="", max_length=4000)


class 解析候補(入力):
    タイトル: str | None = Field(default=None, max_length=160)
    備考: str | None = Field(default=None, max_length=4000)
    文書分類ID: 分類ID型 | None = None
    文書日付: 日付文字列 | None = None
    取引先名: str | None = Field(default=None, max_length=160)
    伝票番号: str | None = Field(default=None, max_length=100)
    金額: int | None = Field(default=None, strict=True, ge=0, le=999_999_999_999)


class 取込入力(入力):
    ファイル名: str = Field(min_length=1, max_length=240)
    ファイル内容: str = Field(min_length=4, max_length=4 * ((最大ファイル + 2) // 3))


class 登録入力(文書項目, 取込入力):
    pass


class 取込キー(入力):
    取込ID: 文書ID型


class 取込登録入力(文書項目, 取込キー):
    pass


class 変更入力(文書項目, 文書キー):
    有効: bool = Field(strict=True)


class 一覧入力(入力):
    列フィルタ: listing.ColumnFilters = Field(default_factory=dict)
    文書分類ID: 分類ID型 | None = None
    開始日付: 日付文字列 | None = None
    終了日付: 日付文字列 | None = None
    キーワード: str = Field(default="", max_length=160)
    取引先ID: str | None = Field(default=None, min_length=1, max_length=100)
    取引先名: str = Field(default="", max_length=160)
    開始金額: int | None = Field(default=None, strict=True, ge=-9_007_199_254_740_991, le=9_007_199_254_740_991)
    終了金額: int | None = Field(default=None, strict=True, ge=-9_007_199_254_740_991, le=9_007_199_254_740_991)
    無効も表示: bool = False
    件数制限: bool = True
    ページ: int = Field(default=1, ge=1, le=100_000)

    @model_validator(mode="after")
    def 範囲確認(self):
        if self.開始日付 and self.終了日付 and self.開始日付 > self.終了日付:
            raise ValueError("開始日は終了日以前を指定してください。")
        if self.開始金額 is not None and self.終了金額 is not None and self.開始金額 > self.終了金額:
            raise ValueError("金額範囲の上限は下限以上を指定してください。")
        return self


def 原本ルート():
    return Path.home() / ".aidiy" / "files"


def 原本パス(relative: str, *, create: bool = False) -> Path:
    parts = relative.split("/")
    legacy = len(parts) == 2 and (parts[0] in 初期文書分類 or 追加分類ID.fullmatch(parts[0])) and 保存名.fullmatch(parts[1])
    if not legacy and not naming.妥当な登録名(parts) and not naming.妥当な階層(parts):
        raise OSError("Invalid filing path")
    root = 原本ルート()
    absolute_root = root.parent.resolve() / root.name
    if root.is_symlink() or root.resolve() != absolute_root:
        raise OSError("Linked filing root")
    if create:
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = root
    for index, part in enumerate(parts):
        target = target / part
        if target.is_symlink() or target.resolve() != absolute_root.joinpath(*parts[:index + 1]):
            raise OSError("Redirected filing path")
        if create and index < len(parts) - 1:
            target.mkdir(mode=0o700, exist_ok=True)
    return target


def 保存先を割り当て(db, user, category_id, category, date, partner, number, amount, filename, key):
    # 同じ利用者・同じ文書束の旧版を判定。保存名は文書ID付きで衝突させない。
    bundle = naming.文書束(category_id, date, partner, number, amount, key)
    revised = db.scalar(select(F文書内容.文書ID).where(
        F文書内容.利用者ID == user, F文書内容.文書束ID == bundle).limit(1)) is not None
    if not revised and number and category_id == "売上伝票":
        from core_filing.jobs import F文書発行
        revised = db.scalar(select(F文書発行.ID).where(
            F文書発行.利用者ID == user, F文書発行.文書日付 == date, F文書発行.取引先名 == partner,
            F文書発行.伝票番号 == number, F文書発行.金額 == amount, F文書発行.文書ID != key,
            F文書発行.準備相対パス != "").limit(1)) is not None
    return naming.保存相対パス(category, date, partner, number, amount, filename, key, revised)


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
        # 同名のファイルが先に作られた場合も、既存の原本を上書きしない。
        os.link(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def 時計():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def 印刷確認一覧(db, ids):
    if not ids:
        return {}
    return dict(db.execute(select(F文書印刷確認.文書ID, F文書印刷確認.印刷確認日時)
                           .where(F文書印刷確認.文書ID.in_(ids))).all())


def 分類候補(db, 有効のみ=False, *, limit=None):
    query = select(F文書分類).order_by(F文書分類.文書分類名, F文書分類.文書分類ID)
    if 有効のみ:
        query = query.where(F文書分類.有効.is_(True))
    if limit is not None:
        query = query.limit(limit)
    return [分類表示(item) for item in db.scalars(query)]


def 分類表示(row):
    return {
        "文書分類ID": row.文書分類ID, "文書分類名": row.文書分類名, "有効": row.有効,
        "プリンター": row.プリンター, "必須項目": row.必須項目(),
    }


def 必須入力を確認(category, values, *, 編集不可=()):
    missing = []
    for key, required in category.必須項目().items():
        if not required or key in 編集不可:
            continue
        value = values.get(key)
        # 0 円は入力済み。空白だけの文字列は未入力。
        if value is None or (isinstance(value, str) and not value.strip()):
            missing.append(key)
    if missing:
        raise HTTPException(422, "必須項目を入力してください：" + "、".join(missing))


def 分類確認(db, key, existing=None):
    entry = db.get(F文書分類, key)
    if entry is None or (not entry.有効 and key != existing):
        raise HTTPException(422, "有効な文書分類を指定してください。")
    return entry


def 選択した取引先を反映(req, apps):
    if req.取引先ID is None:
        return
    from apps_models.M取引先 import M取引先
    selected = apps.get(M取引先, req.取引先ID)
    if selected is None or not selected.有効:
        raise HTTPException(422, "有効な取引先を選んでください。")
    req.取引先名 = selected.取引先名


def 伝票キー列():
    return F文書内容.採番ID + "：" + F文書内容.伝票番号


def 版キー列():
    return func.coalesce(伝票キー列(), F文書内容.文書束ID)


def 同一文書条件(row):
    doc = F文書内容
    if row.採番ID:
        return doc.利用者ID == row.利用者ID, doc.採番ID == row.採番ID, doc.伝票番号 == row.伝票番号
    return doc.利用者ID == row.利用者ID, doc.採番ID.is_(None), doc.文書束ID == row.文書束ID


def 表示(row, printed=None, classification=None):
    data = {key: getattr(row, key) for key in (
        "文書ID", "文書伝票ID", "文書束ID", "文書日付", "文書分類ID", "タイトル", "取引先ID", "取引先名", "採番ID", "伝票番号", "金額", "備考",
        "ファイル名", "用紙サイズ", "バイト数", "有効", *保守列,
    )}
    voucher = naming.伝票キー(row.採番ID, row.伝票番号) if row.採番ID and row.伝票番号 else None
    return {**data, "伝票キー": voucher, "印刷確認日時": printed, "文書分類名": classification or row.文書分類ID}


def 表示文書(db, row):
    from core_filing.jobs import 旧版か
    group = db.get(F文書分類, row.文書分類ID)
    return {**表示(row, 印刷確認一覧(db, [row.文書ID]).get(row.文書ID), group.文書分類名 if group else None),
            "旧版": not row.有効 and 旧版か(db, row),
            "原本ファイル名": Path(row.相対パス).name,
            "分類プリンター": group.プリンター if group else None}


def 所有文書(db, user, key):
    row = db.scalar(select(F文書内容).where(F文書内容.利用者ID == user, F文書内容.文書ID == key))
    if row is None:
        raise HTTPException(404, "文書が見つかりません。")
    return row


def 更新情報(db, user):
    count, changed = db.execute(select(func.count(), func.max(F文書内容.更新日時))
                                .where(F文書内容.利用者ID == user)).one()
    classes_changed = db.scalar(select(func.max(F文書分類.更新日時)))
    return {"件数": count, "最終更新日時": max(changed or "", classes_changed or "") or None}


@router.post("/更新確認", response_model=ResponseBase)
def 更新確認(db: DB, user: 所有ID):
    return ResponseBase(status="OK", message="", data=更新情報(db, user))


@router.post("/一覧", response_model=ResponseBase)
def 一覧(req: 一覧入力, db: DB, user: 所有ID):
    db.execute(text("BEGIN"))
    cond = [F文書内容.利用者ID == user]
    if not req.無効も表示:
        cond.append(F文書内容.有効.is_(True))
    if req.文書分類ID:
        cond.append(F文書内容.文書分類ID == req.文書分類ID)
    if req.開始日付:
        cond.append(F文書内容.文書日付 >= req.開始日付)
    if req.終了日付:
        cond.append(F文書内容.文書日付 <= req.終了日付)
    if req.取引先ID:
        cond.append(F文書内容.取引先ID == req.取引先ID)
    elif req.取引先名:
        cond.append(F文書内容.取引先名.icontains(req.取引先名, autoescape=True))
    if req.開始金額 is not None:
        cond.append(F文書内容.金額 >= req.開始金額)
    金額上限 = req.終了金額 if req.終了金額 is not None else req.開始金額
    if 金額上限 is not None:
        cond.append(F文書内容.金額 <= 金額上限)
    if req.キーワード:
        cond.append(or_(*(column.icontains(req.キーワード, autoescape=True) for column in
                          (F文書内容.文書伝票ID, F文書内容.タイトル, F文書内容.ファイル名, F文書内容.取引先名, F文書内容.取引先ID, F文書内容.伝票番号, 伝票キー列(), F文書内容.備考))))
    count_query = select(func.count()).select_from(F文書内容)
    base_total = db.scalar(count_query.where(*cond)) or 0
    filters = req.列フィルタ
    fields = {"文書伝票ID": F文書内容.文書伝票ID, "文書日付": F文書内容.文書日付, "タイトル": F文書内容.タイトル,
              "取引先ID": F文書内容.取引先ID, "取引先名": F文書内容.取引先名,
              "伝票番号": F文書内容.伝票番号, "伝票キー": 伝票キー列(),
              "金額": F文書内容.金額, "ファイル名": F文書内容.ファイル名,
              "用紙サイズ": F文書内容.用紙サイズ,
              "登録日時": func.strftime("%Y-%m-%d %H:%M:%S", F文書内容.登録日時, "+9 hours")}
    for key, column in fields.items():
        if value := filters.get(key):
            if key == "金額":
                value = value.replace(",", "").removesuffix("円").strip()
            elif key in ("文書日付", "登録日時"):
                value = value.replace("/", "-")
            elif key == "用紙サイズ":
                value = value.partition("縦")[0]
            elif key == "伝票番号":
                cond.append(F文書内容.採番ID.is_(None))
            if value:
                cond.append(listing.部分一致(column, value))
    if value := filters.get("文書分類名"):
        cond.append(select(F文書分類.文書分類ID).where(
            F文書分類.文書分類ID == F文書内容.文書分類ID,
            listing.部分一致(F文書分類.文書分類名, value)).exists())
    if filters.get("印刷状況") in {"印刷済み", "印刷未確認"}:
        printed_match = select(F文書印刷確認.文書ID).where(F文書印刷確認.文書ID == F文書内容.文書ID).exists()
        cond.append(printed_match if filters["印刷状況"] == "印刷済み" else ~printed_match)
    total = db.scalar(count_query.where(*cond)) if any(filters.values()) else base_total
    shown, page, offset, size = listing.ページ範囲(total, req.ページ, req.件数制限)
    model = F文書内容
    rows = db.scalars(select(model).where(*cond)
                      .order_by(model.文書日付.desc(), model.登録日時.desc(), model.文書ID.desc())
                      .offset(offset).limit(size)).all()
    printed = 印刷確認一覧(db, [row.文書ID for row in rows])
    categories = 分類候補(db)
    names = {entry["文書分類ID"]: entry["文書分類名"] for entry in categories}
    return ResponseBase(status="OK", message="", data={
        "items": [表示(row, printed.get(row.文書ID), names.get(row.文書分類ID)) for row in rows],
        "total": shown, "total_all": base_total, "limit": listing.ページ件数, "ページ": page,
        "更新情報": 更新情報(db, user), "文書分類候補": categories})


class 改訂一覧入力(文書キー):
    無効も表示: bool = False
    ページ: int = Field(default=1, ge=1, le=100_000)


@router.post("/改訂一覧", response_model=ResponseBase)
def 改訂一覧(req: 改訂一覧入力, db: DB, user: 所有ID):
    from core_filing.jobs import 版順位
    root = 所有文書(db, user, req.文書ID)
    model = F文書内容
    cond = [*同一文書条件(root), model.文書ID != root.文書ID]
    if not req.無効も表示:
        cond.append(model.有効.is_(True))
    total = db.scalar(select(func.count()).select_from(model).where(*cond)) or 0
    _, page, offset, size = listing.ページ範囲(total, req.ページ, False)
    ranked = 版順位(*cond)
    rows = db.scalars(select(model).join(ranked, model.文書ID == ranked.c.文書ID).order_by(ranked.c.順)
                      .offset(offset).limit(size)).all()
    printed = 印刷確認一覧(db, [row.文書ID for row in rows])
    return ResponseBase(status="OK", message="", data={
        "items": [表示(row, printed.get(row.文書ID)) for row in rows], "total": total, "ページ": page,
        "limit": listing.ページ件数})


@router.post("/発行済み確認", response_model=ResponseBase)
def 発行済み確認(req: 発行キー, db: DB, user: 所有ID):
    # キューにあるだけの依頼は未発行。原本の索引が確定して初めて発行済みとみなす。
    row = db.scalar(select(F文書内容.文書ID).where(
        F文書内容.利用者ID == user, F文書内容.採番ID == req.採番ID,
        F文書内容.伝票番号 == req.伝票番号).limit(1))
    return ResponseBase(status="OK", message="", data={"発行済み": row is not None})


@router.post("/取得", response_model=ResponseBase)
def 取得(req: 文書キー, db: DB, user: 所有ID):
    return ResponseBase(status="OK", message="", data=表示文書(db, 所有文書(db, user, req.文書ID)))


def 文書解析設定(request: Request):
    config = getattr(request.app, "conf", None)
    models = getattr(config, "models", None)
    return receipt.chat_settings(models.get_chat_models() if models is not None else {}, getattr(config, "json", None))


@router.post("/解析設定", response_model=ResponseBase)
def 解析設定(request: Request, user: 所有ID):
    settings, _ = 文書解析設定(request)
    return ResponseBase(status="OK", message="", data=settings)


@router.post("/AI解析", response_model=ResponseBase)
async def AI解析(request: Request, user: 所有ID, db: DB):
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > receipt.B64_LIMIT + 4096:
            raise HTTPException(413, "解析対象は10 MiBまでです。")
        body.extend(chunk)
    try:
        req = 解析入力.model_validate_json(body)
    except ValueError:
        raise HTTPException(422, "有効な解析対象ファイルを指定してください。") from None
    settings, port = await run_in_threadpool(文書解析設定, request)
    provider, _, model = req.モデル.partition("/")
    if port is None or model not in settings["プロバイダ"].get(provider, {}):
        raise HTTPException(409, "選択した解析モデルは利用できません。画面を開き直してモデルを選んでください。")
    try:
        document = await run_in_threadpool(receipt.prepare, req.形式, req.ファイル内容)
    except (ValueError, UnicodeError):
        raise HTTPException(422, "ファイルを解析用に読み取れません。画像・PDF・テキストを確認してください。") from None
    try:
        categories = await run_in_threadpool(分類候補, db, True)
        await run_in_threadpool(db.rollback)
        raw = await receipt.ask_chat(req.モデル, port, document, categories)
    except (httpx.HTTPError, KeyError, ValueError, TypeError, IndexError, OSError):
        raise HTTPException(502, "AI解析に失敗しました。Toolsの起動状態とチャットモデルの画像対応を確認してください。") from None
    try:
        data = receipt.read_candidates(raw, 解析候補)
    except ValueError:
        raise HTTPException(502, "AIの回答から候補を取り出せませんでした。画像またはモデルを確認してください。") from None
    if data.文書分類ID not in {entry["文書分類ID"] for entry in categories}:
        data.文書分類ID = None
    return ResponseBase(status="OK", message="", data=data.model_dump())


async def 取込本文(request: Request) -> bytearray:
    # 認証後に本文を受け、Content-Length が無い場合も総バイト数で止める。
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 最大本文:
            raise HTTPException(413, "ファイルは10 MiBまでです。")
        body.extend(chunk)
    return body


def 原本デコード(req: 取込入力) -> bytes:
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
    return content


def _一時保存(body, owner):
    try:
        req = 取込入力.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "ファイル名とファイル内容を確認してください。") from None
    content = 原本デコード(req)
    try:
        return staging.store(owner, req.ファイル名, content)
    except OverflowError:
        raise HTTPException(429, "未登録の取り込みが多すぎます。別の登録画面を閉じるか、時間をおいてお試しください。") from None
    except OSError:
        raise HTTPException(503, "原本を一時保存できませんでした。") from None


@router.post("/取込", response_model=ResponseBase)
async def 取込(request: Request, user: 所有ID):
    token = await run_in_threadpool(_一時保存, await 取込本文(request), user)
    return ResponseBase(status="OK", message="", data={"取込ID": token})


@router.post("/取込取消", response_model=ResponseBase)
def 取込取消(req: 取込キー, user: 所有ID):
    try:
        staging.discard(user, req.取込ID)
    except OSError:
        raise HTTPException(503, "一時ファイルを削除できませんでした。") from None
    return ResponseBase(status="OK", message="")


@router.post("/登録", response_model=ResponseBase, openapi_extra={"requestBody": {"required": True, "content": {
    "application/json": {"schema": {"oneOf": [登録入力.model_json_schema(), 取込登録入力.model_json_schema()]}},
}}})
async def 登録(request: Request, db: DB, apps: AppsDB, user: 所有ID, audit: 監査情報):
    return await run_in_threadpool(_登録保存, db, apps, user, await 取込本文(request), audit)


def _登録保存(db, apps, user, body, audit):
    try:
        # 従来の直接登録はAPI利用者向けに維持。Webは取込IDのみで確定する。
        try:
            req = 取込登録入力.model_validate_json(body)
        except ValidationError:
            req = 登録入力.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "日付・分類・タイトル・金額・ファイルを確認してください。") from None
    if isinstance(req, 取込登録入力):
        try:
            with staging.claim(user, req.取込ID, 最大ファイル) as (filename, content):
                row = _登録確定(db, apps, user, req, audit, filename, content)
        except FileNotFoundError:
            raise HTTPException(404, "一時ファイルが見つかりません。原本を取り込み直してください。") from None
        except (ValueError, OSError):
            raise HTTPException(503, "一時ファイルを読み込めませんでした。") from None
    else:
        row = _登録確定(db, apps, user, req, audit, req.ファイル名, 原本デコード(req))
    return ResponseBase(status="OK", message="文書を登録しました。", data=表示文書(db, row))


def _登録確定(db, apps, user, req, audit, filename, content):
    from core_filing.jobs import 旧版を無効化
    選択した取引先を反映(req, apps)
    db.execute(text("BEGIN IMMEDIATE"))
    category = 分類確認(db, req.文書分類ID)
    必須入力を確認(category, req.model_dump())
    now = 時計()
    key = uuid4().hex
    try:
        relative = 保存先を割り当て(db, user, req.文書分類ID, category.文書分類名, req.文書日付,
                              req.取引先名, req.伝票番号, req.金額, filename, key)
    except OSError:
        db.rollback()
        raise HTTPException(503, "原本の保存先を確認できません。") from None
    row = F文書内容(**req.model_dump(exclude={"ファイル名", "ファイル内容", "取込ID"}), ファイル名=filename, 文書ID=key, 利用者ID=user,
              相対パス=relative, 文書束ID=naming.文書束(req.文書分類ID, req.文書日付, req.取引先名, req.伝票番号, req.金額, key),
              SHA256=hashlib.sha256(content).hexdigest(), バイト数=len(content),
              有効=True, **create_audit_fields(audit, timestamp=now))
    try:
        row.文書伝票ID, = 文書伝票IDを採番(db.connection(), audit)
    except 文書採番エラー as exc:
        db.rollback()
        raise HTTPException(409, str(exc)) from None
    db.add(row)
    db.flush()
    旧版を無効化(db, row, update_audit_fields(audit, timestamp=now))
    try:
        原本を保存(relative, content)
    except OSError:
        db.rollback()
        raise HTTPException(503, "原本を保存できませんでした。") from None
    # 公開済み原本が行の確定より先。確定できない場合は未登録の原本を保全する。
    db.commit()
    return row


@router.post("/変更", response_model=ResponseBase)
def 変更(req: 変更入力, db: DB, apps: AppsDB, user: 所有ID, audit: 監査情報):
    from core_filing.jobs import 旧版か, 旧版を無効化
    db.execute(text("BEGIN IMMEDIATE"))
    row = 所有文書(db, user, req.文書ID)
    if req.有効 and not row.有効 and 旧版か(db, row):
        raise HTTPException(409, "新しい版があるため、旧版は有効にできません。")
    元の束 = row.文書束ID
    category = 分類確認(db, req.文書分類ID, row.文書分類ID)
    編集不可 = {"文書日付", "取引先ID", "取引先名", "金額"} if row.採番ID and row.伝票番号 else set()
    # 自社発行の元キーは索引の手動編集では変更できない。
    除外 = {"文書ID"}
    if row.採番ID:
        除外.add("伝票番号")
    if row.採番ID and row.伝票番号:
        # 自社発行分は伝票に記録した日付・取引先名・金額を維持する。
        除外.update(編集不可)
    elif "取引先ID" not in req.model_fields_set:
        # 従来の名前だけの更新で、保存済みマスター選択を黙って消去しない。
        除外.add("取引先ID")
        if row.取引先ID:
            除外.add("取引先名")
    elif req.取引先ID and req.取引先ID != row.取引先ID:
        選択した取引先を反映(req, apps)
    elif req.取引先ID:
        除外.add("取引先名")  # 同じIDなら当時の名称を保持。
    # 省略は既存値を保持。明示の空文字・null は入力条件に従い消去できる。
    除外.update({"文書日付", "タイトル", "金額"} - req.model_fields_set)
    更新値 = req.model_dump(exclude=除外)
    最終値 = {key: 更新値.get(key, getattr(row, key)) for key in category.必須項目()}
    必須入力を確認(category, 最終値, 編集不可=編集不可)
    for key, value in 更新値.items():
        setattr(row, key, value)
    row.文書束ID = naming.文書束(row.文書分類ID, row.文書日付, row.取引先名, row.伝票番号, row.金額, row.文書ID)
    更新情報 = update_audit_fields(audit, timestamp=時計())
    for key, value in 更新情報.items():
        setattr(row, key, value)
    if row.文書束ID != 元の束:
        db.flush()
        if row.有効 and 旧版か(db, row):
            raise HTTPException(409, "変更先に新しい版があります。旧版は有効にできません。")
        旧版を無効化(db, row, 更新情報)
    db.commit()
    return ResponseBase(status="OK", message="文書情報を更新しました。", data=表示文書(db, row))


@router.post("/削除", response_model=ResponseBase)
def 削除(req: 文書キー, db: DB, user: 所有ID, audit: 監査情報):
    db.execute(text("BEGIN IMMEDIATE"))
    row = 所有文書(db, user, req.文書ID)
    if row.有効:
        row.有効 = False
        for key, value in update_audit_fields(audit, timestamp=時計()).items():
            setattr(row, key, value)
    db.commit()
    return ResponseBase(status="OK", message="文書を無効にしました。", data=表示文書(db, row))


@router.post("/印刷確認", response_model=ResponseBase)
def 印刷確認(req: 文書キー, db: DB, user: 所有ID, audit: 監査情報):
    db.execute(text("BEGIN IMMEDIATE"))
    row = 所有文書(db, user, req.文書ID)
    if not row.有効:
        raise HTTPException(409, "無効な文書の印刷確認は登録できません。")
    confirmed = db.get(F文書印刷確認, row.文書ID)
    if confirmed is None:
        # 確認と新しい送信は同じSQLiteの書き込み順序で直列化する。
        from core_filing.jobs import F文書印刷, 処理中
        sending = db.scalar(select(F文書印刷.ID).where(F文書印刷.文書ID == row.文書ID,
                                                  F文書印刷.状態 == 処理中).limit(1))
        if sending is not None:
            raise HTTPException(409, "印刷送信中です。受付結果が確定してから記録してください。")
        stamp = 時計()
        db.add(F文書印刷確認(文書ID=row.文書ID, 印刷確認日時=stamp, **create_audit_fields(audit, timestamp=stamp)))
        for key, value in update_audit_fields(audit, timestamp=stamp).items():
            setattr(row, key, value)
    else:
        stamp = confirmed.印刷確認日時
    db.commit()
    return ResponseBase(status="OK", message="印刷済みを記録しました。", data=表示文書(db, row))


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
    filename = naming.ダウンロード名(row.タイトル, row.ファイル名)
    return Response(content, media_type="application/octet-stream", headers={
        "Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename, safe='')}",
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
    })
