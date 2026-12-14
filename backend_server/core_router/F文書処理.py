# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""CoreのFファイリング：発行依頼、印刷依頼、および処理スレッドの制御。"""
from datetime import date
import hashlib
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import case, func, literal, or_, select, text, update

import deps
from core_filing import devices, jobs, listing, naming
from core_crud.utils import create_audit_fields, update_audit_fields
from core_filing.paper import 既定用紙サイズ, 用紙サイズ型
from core_filing.sales import 宛名, 伝票HTML
from core_models.F文書内容 import F文書内容, F文書分類, F文書印刷確認
from core_router.F文書内容 import DB, 入力, 所有ID, 文書キー, 文書ID型, 所有文書, 原本パス, 印刷確認一覧, 監査情報, 同一文書条件
from core_schema.common import ResponseBase

router = APIRouter(prefix="/core", tags=["Fファイリング"])


def admin(user=Depends(deps.get_現在利用者)):
    if not user.有効 or getattr(user, "認証種別", None) == "internal" or user.権限ID != "1":
        raise HTTPException(403, "スレッド制御には管理者権限が必要です。")


管理者 = Annotated[None, Depends(admin)]
種類 = Literal["F文書発行", "F文書印刷"]
workers = {"F文書発行": jobs.issue_worker, "F文書印刷": jobs.print_worker}


class 伝票条件(入力):
    採番ID: str = Field(default="", max_length=40)
    伝票番号: str = Field(default="", max_length=100)

    def 原本条件(self):
        cond = []
        if self.採番ID:
            cond.append(F文書内容.採番ID == self.採番ID)
        if self.伝票番号:
            cond.append(F文書内容.伝票番号 == self.伝票番号)
        return cond


class 一覧条件(伝票条件):
    列フィルタ: listing.ColumnFilters = Field(default_factory=dict)
    文書ID: 文書ID型 | None = None
    件数制限: bool = True
    無効も表示: bool = False
    状態: Literal["", "待機", "処理中", "発行済み", "印刷未依頼", "印刷済み", "スプーラー受付済み", "要確認", "失敗"] = ""
    キーワード: str = Field(default="", max_length=160)
    ページ: int = Field(default=1, ge=1, le=100_000)


class 制御(入力):
    操作: Literal["開始", "停止"]
    プリンター: str | None = Field(default=None, max_length=240)


class 売上キー(入力):
    売上伝票ID: str = Field(min_length=1, max_length=100)


class 売上入力(売上キー):
    印刷依頼: bool = Field(default=False, strict=True)
    依頼ID: 文書ID型 | None = None
    用紙サイズ: Literal["A4"] = 既定用紙サイズ


class 印刷入力(文書キー):
    依頼ID: 文書ID型
    再印刷元ID: 文書ID型 | None = None
    プリンター: str | None = Field(default=None, min_length=1, max_length=240)
    確認先: str | None = Field(default=None, min_length=1, max_length=240)
    部数: int = Field(default=1, strict=True, ge=1, le=20)
    用紙サイズ: 用紙サイズ型 = 既定用紙サイズ


class 依頼キー(入力):
    依頼ID: 文書ID型


def ok(data):
    return ResponseBase(status="OK", message="", data=data)


def visible(row):
    keys = ["ID", "文書ID", "タイトル", "状態", "エラー", "受付日時", "更新日時", "用紙サイズ"]
    keys += ["採番ID", "伝票番号", "取引先名", "印刷依頼"] if isinstance(row, jobs.F文書発行) else ["プリンター", "部数", "OSジョブID"]
    return {key: getattr(row, key) for key in keys}


@router.post("/F文書発行/売上登録", response_model=ResponseBase)
def 売上登録(req: 売上入力, db: DB, user: 所有ID, audit: 監査情報, apps=Depends(deps.get_apps_db)):
    from apps_crud.T商品売上 import build_T商品売上_data, get_T商品売上
    from apps_models.M取引先 import M取引先, 自社取引先ID

    # 単一の読取トランザクションに固定。Appsには一切書き込まない。
    apps.execute(text("BEGIN"))
    data = build_T商品売上_data(apps, get_T商品売上(apps, req.売上伝票ID))
    if not data or not data["有効"]:
        raise HTTPException(404, "有効な保存済み売上伝票が見つかりません。")
    if not data["明細一覧"]:
        raise HTTPException(422, "明細のある売上伝票を選んでください。")
    partner = apps.get(M取引先, data["取引先ID"]) if data["取引先ID"] else None
    issuer = apps.get(M取引先, 自社取引先ID)
    if not issuer or not issuer.有効:
        raise HTTPException(422, "M取引先で自社情報（T001）を登録し、有効にしてください。")
    name = partner.取引先名 if partner else (data["取引先ID"] or "")

    def 帳票宛名(record, 名前):
        if record is None:
            return 宛名(名前=名前)
        return 宛名(名前=名前, 郵便番号=record.取引先郵便番号 or "", 住所=record.取引先住所 or "",
                  電話番号=record.取引先電話番号 or "", FAX番号=record.取引先FAX番号 or "",
                  インボイス登録番号=record.インボイス登録番号 or "")
    tax = data["税額"]
    if hasattr(tax, "model_dump"):
        data["税額"] = tax.model_dump()
    html = 伝票HTML(data, 帳票宛名(partner, name), 帳票宛名(issuer, issuer.取引先名))
    apps.rollback()
    frozen = html.encode("utf-8")
    if len(frozen) > 2 * 1024 * 1024:
        raise HTTPException(422, "発行対象の明細が大きすぎます。")
    model = jobs.F文書発行
    db.execute(text("BEGIN IMMEDIATE"))
    if req.依頼ID:
        row = db.get(model, req.依頼ID)
        if row is not None and (row.利用者ID, row.採番ID, row.伝票番号, row.印刷依頼) != (user, naming.売上発行元, req.売上伝票ID, req.印刷依頼):
            raise HTTPException(409, "別の発行依頼が同じIDを使用しています。")
    else:
        # 依頼IDを送らない呼び出しでも直前と同じ内容の再送は統合する。
        row = db.scalar(select(model).where(model.利用者ID == user, model.伝票番号 == req.売上伝票ID)
                        .order_by(model.受付日時.desc(), model.ID.desc()).limit(1))
        if row is not None and (row.印刷依頼 != req.印刷依頼 or row.HTML != html or row.取引先ID != (data["取引先ID"] or None)):
            row = None
    if row is None:
        request_id = req.依頼ID or uuid.uuid4().hex
        digest = hashlib.sha256(request_id.encode("ascii") + frozen).hexdigest()
        document_id = uuid.uuid4().hex
        document_date = date.fromisoformat(data["売上日"]).isoformat()
        amount = int(tax["伝票税込金額"])
        group = db.get(F文書分類, "売上伝票")
        # PDFと同じ取引先情報を依頼時点で固定する。原本はワーカーが保存する。
        target = jobs.T商品売上の保存先(db, user, group.文書分類名 if group else "売上伝票",
                                  document_date, data["取引先ID"] or "", name, req.売上伝票ID, amount, document_id)
        row = model(ID=request_id, 利用者ID=user, 文書ID=document_id,
                    タイトル=naming.伝票キー(naming.売上発行元, req.売上伝票ID), 文書日付=document_date,
                    採番ID=naming.売上発行元, 伝票番号=req.売上伝票ID, 印刷依頼=req.印刷依頼, 取引先ID=data["取引先ID"] or None, 取引先名=name, 用紙サイズ=req.用紙サイズ, 金額=amount,
                    HTML=html, 依頼署名=digest, 準備相対パス=target, **create_audit_fields(audit, timestamp=jobs.now()))
        db.add(row)
    db.commit()
    return ok(visible(row))


@router.post("/F文書発行/再試行", response_model=ResponseBase)
def 再試行(req: 依頼キー, db: DB, user: 所有ID, audit: 監査情報):
    model = jobs.F文書発行
    result = db.execute(update(model).where(model.ID == req.依頼ID, model.利用者ID == user,
                                            model.状態 == jobs.失敗)
                        .values(状態=jobs.待機, エラー="", **update_audit_fields(audit, timestamp=jobs.now())))
    if not result.rowcount:
        raise HTTPException(409, "再試行できる発行依頼がありません。")
    db.commit()
    return ok(None)


@router.post("/F文書印刷/プリンター", response_model=ResponseBase)
def プリンター(user: 所有ID):
    try:
        return ok(devices.printers())
    except devices.DeviceError as exc:
        raise HTTPException(503, str(exc)) from None


@router.post("/F文書印刷/PDF候補", response_model=ResponseBase)
def PDF候補(db: DB, user: 所有ID, req: 伝票条件 | None = None):
    rows = db.scalars(select(F文書内容).where(F文書内容.利用者ID == user, F文書内容.有効.is_(True),
                                         *(req.原本条件() if req else []),
                                         F文書内容.相対パス.endswith(".pdf"))
                      .order_by(F文書内容.登録日時.desc(), F文書内容.文書ID.desc()).limit(100))
    rows = list(rows)
    printed = 印刷確認一覧(db, [row.文書ID for row in rows])
    destinations = dict(db.execute(select(F文書分類.文書分類ID, F文書分類.プリンター)
                                   .where(F文書分類.文書分類ID.in_({row.文書分類ID for row in rows}))).all())
    return ok([{"文書ID": row.文書ID, "タイトル": row.タイトル, "採番ID": row.採番ID, "伝票番号": row.伝票番号,
                "印刷確認日時": printed.get(row.文書ID),
                "分類プリンター": destinations.get(row.文書分類ID), "用紙サイズ": row.用紙サイズ} for row in rows])


@router.post("/F文書印刷/売上原本", response_model=ResponseBase)
def 売上原本(req: 売上キー, db: DB, user: 所有ID):
    # 原本から復元した自社伝票も対象。手入力の同番号や他人の原本を含めない。
    doc = F文書内容
    key = db.scalar(select(doc.文書ID).where(
        doc.利用者ID == user, doc.採番ID == naming.売上発行元, doc.伝票番号 == req.売上伝票ID,
        doc.有効.is_(True), doc.相対パス.endswith(".pdf"))
        .order_by(doc.登録日時.desc(), doc.文書伝票ID.desc()).limit(1))
    return ok({"文書ID": key})


def 印刷先(db, doc, preferred):
    group = db.get(F文書分類, doc.文書分類ID)
    assigned = group.プリンター if group else None
    return assigned or preferred, bool(assigned)


@router.post("/F文書印刷/初回登録", response_model=ResponseBase)
def 初回登録(req: 文書キー, db: DB, user: 所有ID, audit: 監査情報):
    db.execute(text("BEGIN IMMEDIATE"))
    doc = 所有文書(db, user, req.文書ID)
    if not doc.有効 or not doc.相対パス.lower().endswith(".pdf"):
        raise HTTPException(422, "有効なPDFを指定してください。")
    if db.get(F文書印刷確認, doc.文書ID):
        raise HTTPException(409, "既に印刷済みです。文書を開き直して再発行してください。")
    # 売上からの一括依頼や、別タブ・通信再試行による重複を避ける。
    model = jobs.F文書印刷
    row = db.scalar(select(model).where(model.利用者ID == user, model.文書ID == doc.文書ID,
                    model.状態.in_((jobs.待機, jobs.処理中, jobs.要確認, "スプーラー受付済み")))
                    .order_by(model.受付日時.desc(), model.ID.desc()).limit(1))
    if row is None:
        row = jobs.初回印刷を登録(db, doc, audit, uuid.uuid4().hex)
    db.commit()
    return ok(visible(row))


@router.post("/F文書印刷/登録", response_model=ResponseBase)
def 印刷登録(req: 印刷入力, db: DB, user: 所有ID, audit: 監査情報):
    doc = 所有文書(db, user, req.文書ID)
    if not doc.有効 or not doc.相対パス.endswith(".pdf"):
        raise HTTPException(422, "有効なPDFを指定してください。")
    default = req.プリンター or workers["F文書印刷"].snapshot()["処理プリンター"]
    printer, category_route = 印刷先(db, doc, default)
    if req.確認先 and req.確認先 != printer:
        raise HTTPException(409, "印刷先が変わりました。候補を再取得し、印刷先を確認してください。")
    if not printer:
        raise HTTPException(422, "F文書印刷で既定プリンターを指定してください。")
    try:
        if printer not in devices.printers():
            raise HTTPException(422, "文書分類に設定したプリンターが見つかりません。" if category_route
                                else "一覧にある既定プリンターを指定してください。")
        devices.print_command(printer, req.部数, 原本パス(doc.相対パス), req.用紙サイズ)
    except devices.DeviceError as exc:
        raise HTTPException(503, str(exc)) from None
    except OSError:
        raise HTTPException(503, "保存済み原本を読み込めません。") from None
    db.rollback()
    db.execute(text("BEGIN IMMEDIATE"))
    doc = 所有文書(db, user, req.文書ID)
    if not doc.有効:
        raise HTTPException(422, "有効なPDFを指定してください。")
    if 印刷先(db, doc, default) != (printer, category_route):
        raise HTTPException(409, "印刷先が変わりました。候補を再取得し、印刷先を確認してください。")
    row = db.get(jobs.F文書印刷, req.依頼ID)
    if row is not None:
        reprint = db.get(jobs.F文書再印刷, row.ID)
        if (row.利用者ID, row.文書ID, row.プリンター, row.部数, row.用紙サイズ, reprint and reprint.再印刷元ID) != (
                user, req.文書ID, printer, req.部数, req.用紙サイズ, req.再印刷元ID):
            raise HTTPException(409, "別の印刷依頼が同じIDを使用しています。")
    else:
        confirmed = bool(印刷確認一覧(db, [doc.文書ID]))
        if req.再印刷元ID:
            # 画面に出ていた直前の依頼と照合し、別タブからの二重送信も防ぐ。
            queue = jobs.F文書印刷
            prior = select(queue).where(queue.文書ID == doc.文書ID, queue.利用者ID == user)
            latest = db.scalar(prior.order_by(queue.受付日時.desc(), queue.ID.desc()).limit(1))
            if db.scalar(prior.where(queue.状態.in_(("待機", "処理中", "要確認"))).limit(1)):
                raise HTTPException(409, "未完了の印刷依頼があります。処理結果を確認してください。")
            expected = latest.ID if latest else doc.文書ID
            if req.再印刷元ID != expected or not (confirmed or (latest and latest.状態 == "スプーラー受付済み")):
                raise HTTPException(409, "印刷状況が変わりました。再検索してください。")
        elif confirmed:
            raise HTTPException(409, "印刷済みの文書です。再印刷する場合は印刷状況を確認してください。")
        row = jobs.F文書印刷(ID=req.依頼ID, 利用者ID=user, 文書ID=doc.文書ID, タイトル=doc.タイトル,
                       プリンター=printer, 分類指定=category_route, 部数=req.部数, 用紙サイズ=req.用紙サイズ, SHA256=doc.SHA256, **create_audit_fields(audit, timestamp=jobs.now()))
        db.add(row)
        if req.再印刷元ID:
            db.flush()
            db.add(jobs.F文書再印刷(依頼ID=row.ID, 再印刷元ID=req.再印刷元ID,
                               **create_audit_fields(audit, timestamp=jobs.now())))
    db.commit()
    return ok(visible(row))


def 未依頼PDF(owner, *, 原本指定=False):
    doc, issued, queued = F文書内容, jobs.F文書発行, jobs.F文書印刷
    # 原本・伝票を指定した検索では、発行キューを経由しない手動登録や復元済みPDFも対象。
    query = (select(doc.文書ID, doc.タイトル, doc.登録日時, doc.更新日時, doc.有効, doc.文書分類ID, doc.用紙サイズ)
             .where(doc.利用者ID == owner, doc.相対パス.endswith(".pdf"),
                    doc.文書ID.not_in(select(queued.文書ID).where(queued.利用者ID == owner))))
    if not 原本指定:
        query = query.join(issued, issued.文書ID == doc.文書ID).where(
            issued.利用者ID == owner, issued.状態 == "発行済み")
    return query


def 印刷一覧(db, req, user):
    doc, queued, stamp = F文書内容, jobs.F文書印刷, F文書印刷確認
    queue_conditions = [queued.利用者ID == user]
    if req.文書ID:
        # 再印刷の明細は1版1行。通常一覧では引き続き全印刷依頼を表示する。
        candidate = queued.__table__.alias("candidate")
        latest = (select(candidate.c.ID)
                  .where(candidate.c.利用者ID == user, candidate.c.文書ID == queued.文書ID)
                  .order_by(candidate.c.受付日時.desc(), candidate.c.ID.desc()).limit(1).correlate(queued))
        queue_conditions.append(queued.ID == latest.scalar_subquery())
    requests = (
        select(queued.ID, queued.文書ID, queued.タイトル, queued.状態, queued.エラー, queued.受付日時,
               queued.更新日時, queued.プリンター, queued.部数, queued.OSジョブID,
               func.coalesce(doc.有効, True).label("有効"), literal(False).label("原本行"), queued.用紙サイズ.label("用紙サイズ"))
        .outerjoin(doc, (doc.文書ID == queued.文書ID) & (doc.利用者ID == user))
        .where(*queue_conditions))
    pdf = 未依頼PDF(user, 原本指定=bool(req.文書ID or req.採番ID or req.伝票番号)).subquery()
    originals = (
        select(literal("pdf:") + pdf.c.文書ID, pdf.c.文書ID, pdf.c.タイトル,
               case((stamp.印刷確認日時.is_not(None), "印刷済み"), else_="印刷未依頼"), literal(""),
               pdf.c.登録日時, pdf.c.更新日時, F文書分類.プリンター, literal(None), literal(None),
               pdf.c.有効, literal(True), pdf.c.用紙サイズ)
        .outerjoin(stamp, stamp.文書ID == pdf.c.文書ID)
        .outerjoin(F文書分類, F文書分類.文書分類ID == pdf.c.文書分類ID))
    rows = requests.union_all(originals).subquery()
    fields = rows.c
    # 文書の印刷確認と、依頼のスプーラー状態は別。絞り込みは件数集計・ページ分けより先。
    印刷確認あり = select(stamp.文書ID).where(stamp.文書ID == fields.文書ID).exists()
    cond = [] if req.無効も表示 else [fields.有効.is_(True)]
    if req.採番ID or req.伝票番号:
        cond.append(fields.文書ID.in_(select(doc.文書ID).where(doc.利用者ID == user, *req.原本条件())))
    if req.文書ID:
        exact = fields.文書ID == req.文書ID
        selected = db.scalar(select(doc).where(doc.利用者ID == user, doc.文書ID == req.文書ID))
        if req.無効も表示 and selected:
            evidence = select(doc.文書ID).where(*同一文書条件(selected))
            cond.append(or_(exact, fields.有効.is_(False) & fields.文書ID.in_(evidence)))
        else:
            cond.append(exact)
    if req.状態:
        cond.append(印刷確認あり if req.状態 == "印刷済み" else fields.状態 == req.状態)
    if keyword := req.キーワード.strip():
        match = select(doc.文書ID).where(doc.利用者ID == user, doc.文書伝票ID.icontains(keyword, autoescape=True))
        cond.append(or_(fields.文書ID.in_(match), fields.タイトル.icontains(keyword, autoescape=True),
                        fields.プリンター.icontains(keyword, autoescape=True)))
    count_query = select(func.count()).select_from(rows)
    base_total = db.scalar(count_query.where(*cond)) or 0
    columns = {"受付日時": (func.strftime("%Y-%m-%d %H:%M:%S", fields.受付日時, "+9 hours"),), "タイトル": (fields.タイトル,), "状態": (fields.状態,),
               "プリンター・部数": (fields.プリンター, fields.部数), "用紙サイズ": (fields.用紙サイズ,), "処理結果": (fields.エラー, fields.OSジョブID)}
    for key, options in columns.items():
        if value := req.列フィルタ.get(key):
            if key == "状態" and value == "印刷済み":
                cond.append(印刷確認あり)
                continue
            if key == "受付日時":
                value = value.replace("/", "-")
            elif key == "用紙サイズ":
                value = value.partition("縦")[0]
            cond.append(or_(*(listing.部分一致(column, value) for column in options)))
    total = db.scalar(count_query.where(*cond)) if any(req.列フィルタ.values()) else base_total
    shown, page, offset, size = listing.ページ範囲(total, req.ページ, req.件数制限)
    ordering = [fields.受付日時.desc(), fields.ID.desc()]
    if req.文書ID:
        ordering.insert(0, fields.有効.desc())
    items = [dict(item) for item in db.execute(select(rows).where(*cond)
             .order_by(*ordering).offset(offset).limit(size)).mappings()]
    stamps = 印刷確認一覧(db, [item["文書ID"] for item in items])
    for item in items:
        item["印刷確認日時"] = stamps.get(item["文書ID"])
    return {"items": items, "total": shown, "total_all": base_total, "ページ": page, "limit": listing.ページ件数}


def キュー更新情報(db, model, owner):
    count, changed = db.execute(select(func.count(), func.max(model.更新日時))
                                .where(model.利用者ID == owner)).one()
    doc_changed = db.scalar(select(func.max(F文書内容.更新日時)).where(F文書内容.利用者ID == owner))
    changed = max(changed or "", doc_changed or "") or None
    if model is jobs.F文書印刷:
        count += db.scalar(select(func.count()).select_from(未依頼PDF(owner).subquery())) or 0
        category_changed = db.scalar(select(func.max(F文書分類.更新日時))
                                     .join(F文書内容, F文書内容.文書分類ID == F文書分類.文書分類ID)
                                     .where(F文書内容.利用者ID == owner))
        changed = max(changed or "", category_changed or "") or None
    return {"件数": count, "最終更新日時": changed}


@router.post("/{queue_kind}/更新確認", response_model=ResponseBase)
def 更新確認(queue_kind: 種類, db: DB, user: 所有ID):
    worker = workers[queue_kind]
    info = キュー更新情報(db, worker.model, user)
    db.rollback()
    return ok({**info, **worker.snapshot()})


@router.post("/{queue_kind}/処理一覧", response_model=ResponseBase)
def 一覧(queue_kind: 種類, req: 一覧条件, db: DB, user: 所有ID):
    worker = workers[queue_kind]
    model = worker.model
    db.execute(text("BEGIN"))
    if model is jobs.F文書印刷:
        result = 印刷一覧(db, req, user)
        info = キュー更新情報(db, model, user)
        db.rollback()
        return ok({**result, "更新情報": info, **worker.snapshot()})
    # 依頼の状態と原本の有効・無効は別。未発行（原本未作成）も表示対象。
    linked = (F文書内容.文書ID == model.文書ID) & (F文書内容.利用者ID == user)
    cond = [model.利用者ID == user]
    if req.文書ID:
        cond.append(model.文書ID == req.文書ID)
    if not req.無効も表示:
        cond.append(or_(F文書内容.文書ID.is_(None), F文書内容.有効.is_(True)))
    if req.状態:
        cond.append(model.状態 == req.状態)
    keyword = req.キーワード.strip()
    if keyword:
        fields = (model.タイトル, model.伝票番号, model.取引先名)
        cond.append(or_(*(field.icontains(keyword, autoescape=True) for field in fields)))
    info = キュー更新情報(db, model, user)
    count_query = select(func.count()).select_from(model).outerjoin(F文書内容, linked)
    base_total = db.scalar(count_query.where(*cond)) or 0
    fields = {"受付日時": (func.strftime("%Y-%m-%d %H:%M:%S", model.受付日時, "+9 hours"),), "タイトル": (model.タイトル,), "状態": (model.状態,),
              "取引先名": (model.取引先名,), "用紙サイズ": (model.用紙サイズ,), "処理結果": (model.エラー,)}
    for key, columns in fields.items():
        if value := req.列フィルタ.get(key):
            if key == "受付日時":
                value = value.replace("/", "-")
            elif key == "用紙サイズ":
                value = value.partition("縦")[0]
            cond.append(or_(*(listing.部分一致(column, value) for column in columns)))
    total = db.scalar(count_query.where(*cond)) if any(req.列フィルタ.values()) else base_total
    shown, page, offset, size = listing.ページ範囲(total, req.ページ, req.件数制限)
    rows = db.execute(select(model, F文書内容.有効).outerjoin(F文書内容, linked).where(*cond)
                      .order_by(model.受付日時.desc(), model.ID.desc()).offset(offset).limit(size))
    items = [{**visible(row), "有効": active is not False} for row, active in rows]
    db.rollback()
    return ok({"items": items, "total": shown, "total_all": base_total, "ページ": page, "limit": listing.ページ件数, "更新情報": info, **worker.snapshot()})


@router.post("/{queue_kind}/スレッド", response_model=ResponseBase)
def スレッド(queue_kind: 種類, req: 制御, admin_user: 管理者):
    worker = workers[queue_kind]
    if req.操作 == "停止":
        return ok(worker.stop())
    printer = req.プリンター if queue_kind == "F文書印刷" else None
    if queue_kind == "F文書印刷":
        if not printer:
            raise HTTPException(422, "印刷先プリンターを指定してください。")
        try:
            if printer not in devices.printers():
                raise HTTPException(422, "一覧にあるプリンターを指定してください。")
            devices.print_command(printer, 1, "")  # 起動せず、印刷ツールの有無だけを確認する。
        except devices.DeviceError as exc:
            raise HTTPException(503, str(exc)) from None
    try:
        return ok(worker.start(printer))
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None
