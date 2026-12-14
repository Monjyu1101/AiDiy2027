# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""F文書発行・F文書印刷の永続キュー。SQLiteロックを保持して外部コマンドは呼ばない。"""
from datetime import datetime, timezone
import hashlib
import logging
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from threading import Event, Lock, Thread
import time
from uuid import uuid4

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, Index, UniqueConstraint, func, literal_column, or_, select, text, tuple_, update
from sqlalchemy.orm import Mapped, mapped_column

from audit_columns import 保守項目
from core_crud.utils import create_audit_fields, update_audit_fields
from core_models.F文書内容 import F文書内容, F文書分類, F文書印刷確認, FilingBase, FilingSessionLocal
from core_models.F文書内容 import 文書採番エラー, 文書伝票IDを採番
from core_router.F文書内容 import 原本パス, 原本を保存, 保存先を割り当て, 版キー列, 同一文書条件
from . import devices, naming
from .paper import 既定用紙サイズ

log = logging.getLogger(__name__)
LEASE = 180  # 外部コマンドの上限より長くする。異常終了時のみ期限切れ回収。
待機, 処理中, 要確認, 失敗 = "待機", "処理中", "要確認", "失敗"


def now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def _worker_update():
    return update_audit_fields({"端末ID": "backend_core"}, timestamp=now())


def _touch(row):
    for key, value in _worker_update().items():
        setattr(row, key, value)


class QueueFields(保守項目):
    ID: Mapped[str] = mapped_column(String(32), primary_key=True)
    利用者ID: Mapped[str] = mapped_column(Text)
    文書ID: Mapped[str] = mapped_column(String(32))
    タイトル: Mapped[str] = mapped_column(Text)
    状態: Mapped[str] = mapped_column(Text, default=待機)
    エラー: Mapped[str] = mapped_column(Text, default="")
    受付日時: Mapped[str] = mapped_column(Text, default=now)
    担当: Mapped[str] = mapped_column(Text, default="")
    期限: Mapped[int] = mapped_column(Integer, default=0)


class F文書発行(QueueFields, FilingBase):
    __tablename__ = "F文書発行"
    __table_args__ = (UniqueConstraint("利用者ID", "採番ID", "伝票番号", "依頼署名"),
                      Index("ix_F文書発行_状態受付", "状態", "受付日時"))
    採番ID: Mapped[str] = mapped_column(String(40), default=naming.売上発行元)
    伝票番号: Mapped[str] = mapped_column(String(100))
    印刷依頼: Mapped[bool] = mapped_column(Boolean, default=False)
    文書日付: Mapped[str] = mapped_column(String(10))
    取引先ID: Mapped[str | None] = mapped_column(Text)
    取引先名: Mapped[str] = mapped_column(Text)
    金額: Mapped[int] = mapped_column(Integer)
    用紙サイズ: Mapped[str] = mapped_column(String(2), default=既定用紙サイズ, server_default=既定用紙サイズ)
    HTML: Mapped[str] = mapped_column(Text)
    依頼署名: Mapped[str] = mapped_column(String(64))
    準備相対パス: Mapped[str] = mapped_column(Text, default="")
    準備SHA: Mapped[str] = mapped_column(String(64), default="")


class F文書印刷(QueueFields, FilingBase):
    __tablename__ = "F文書印刷"
    __table_args__ = (Index("ix_F文書印刷_状態受付", "状態", "受付日時"),)
    プリンター: Mapped[str | None] = mapped_column(Text)  # 未指定なら処理開始時の既定プリンター
    分類指定: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("0"))
    部数: Mapped[int] = mapped_column(Integer)
    用紙サイズ: Mapped[str] = mapped_column(String(2), default=既定用紙サイズ, server_default=既定用紙サイズ)
    OSジョブID: Mapped[str | None] = mapped_column(Text)
    SHA256: Mapped[str] = mapped_column(String(64))


class F文書再印刷(保守項目, FilingBase):
    """明示的に確認された再印刷だけを通常の重複依頼と区別する。"""
    __tablename__ = "F文書再印刷"
    依頼ID: Mapped[str] = mapped_column(ForeignKey("F文書印刷.ID"), primary_key=True)
    再印刷元ID: Mapped[str] = mapped_column(String(32))


def 初回印刷を登録(db, doc, audit, request_id):
    """原本の書き込みロック下で呼ぶ。送信先未指定なら印刷ワーカーの既定値を使う。"""
    group = db.get(F文書分類, doc.文書分類ID)
    printer = group.プリンター if group else None
    row = F文書印刷(ID=request_id, 利用者ID=doc.利用者ID, 文書ID=doc.文書ID, タイトル=doc.タイトル,
                 プリンター=printer, 分類指定=bool(printer), 部数=1, 用紙サイズ=doc.用紙サイズ or 既定用紙サイズ,
                 SHA256=doc.SHA256, **create_audit_fields(audit, timestamp=now()))
    db.add(row)
    return row


def _同じT商品売上(user, source_key):
    # 現行の発行キューは T商品売上 専用。伝票番号 欄は発行元のヘッダーキーを保持する。
    return (F文書発行.利用者ID == user, F文書発行.伝票番号 == source_key)


def T商品売上の保存先(db, user, category, date, partner_id, partner, source_key, amount, document_id):
    revised = db.scalar(select(F文書発行.ID).where(
        *_同じT商品売上(user, source_key), F文書発行.文書ID != document_id).limit(1)) is not None
    return naming.売上保存相対パス(category, date, partner_id, partner, source_key, amount, document_id, revised)


def 版順位(*conditions):
    """発行分は依頼順、手動登録・復元分は登録順。無効な最新版も順位に含める。"""
    doc, issued = F文書内容, F文書発行
    # 同時刻の手動登録ではランダムな文書IDでなく、SQLiteの挿入順で判定する。
    order = (func.coalesce(issued.受付日時, doc.登録日時).desc(), issued.ID.desc(),
             literal_column('"F文書内容".rowid').desc())
    group = (doc.利用者ID, 版キー列())
    return (select(doc.利用者ID, doc.文書ID,
                   func.row_number().over(partition_by=group, order_by=order).label("順"))
            .select_from(doc).outerjoin(issued, (doc.文書ID == issued.文書ID) &
                (doc.利用者ID == issued.利用者ID) & (issued.状態 == "発行済み"))
            .where(*conditions).subquery())


def 旧版か(db, row):
    versions = 版順位(*同一文書条件(row))
    return db.scalar(select(versions.c.順).where(versions.c.文書ID == row.文書ID)) > 1


def 旧版を無効化(db, row=None, audit=None):
    """登録・変更時は該当文書のみ、起動時は復元分を含む全件を確認する。"""
    versions = 版順位(*同一文書条件(row)) if row is not None else 版順位()
    older = select(versions.c.利用者ID, versions.c.文書ID).where(versions.c.順 > 1)
    doc, queued = F文書内容, F文書印刷
    audit = audit or _worker_update()
    db.execute(update(doc).where(doc.有効.is_(True), tuple_(doc.利用者ID, doc.文書ID).in_(older))
               .values(有効=False, **audit))
    db.execute(update(queued).where(queued.状態 == 待機, tuple_(queued.利用者ID, queued.文書ID).in_(older))
               .values(状態="対象外", エラー="新しい版があるため印刷対象外です。", **audit))


class Worker:
    def __init__(self, model, session=FilingSessionLocal):
        self.model = model
        self.session = session
        self.lock = Lock()
        self.stop_event = Event()
        self.thread = None
        self.current = None
        self.printer = None
        self.wait_reason = ""

    def _status(self):
        if self.thread is None or not self.thread.is_alive():
            return "停止中"
        return "停止処理中" if self.stop_event.is_set() else "稼働中"

    def state(self):
        with self.lock:
            return self._status()

    def snapshot(self):
        with self.lock:
            state = self._status()
            return {"スレッド": state, "処理プリンター": None if state == "停止中" else self.printer,
                    "待機理由": self.wait_reason if state == "稼働中" else ""}

    def start(self, printer=None):
        if self.model is F文書印刷 and not printer:
            raise ValueError("印刷先プリンターを指定してください。")
        with self.lock:
            if self._status() == "停止中":
                self.printer = printer
                self.wait_reason = ""
                self.stop_event.clear()
                self.thread = Thread(target=self._loop, name=self.model.__tablename__, daemon=True)
                self.thread.start()
            elif self.printer != printer or self.stop_event.is_set():
                raise ValueError("現在のスレッドが停止してから開始してください。")
            return self._status()

    def stop(self):
        with self.lock:
            self.stop_event.set()
            return self._status()

    def shutdown(self):
        self.stop()
        if self.thread is not None:
            self.thread.join(timeout=1)

    def _print_eligible(self):
        return or_(F文書印刷.プリンター.is_(None), F文書印刷.プリンター == self.printer, F文書印刷.分類指定.is_(True))

    def claim(self, target=None):
        model = self.model
        with self.session() as db:
            db.execute(text("BEGIN IMMEDIATE"))
            self._recover_expired(db)
            condition = [model.状態 == 待機]
            if model is F文書印刷 and self.printer is not None:
                target = target or self.printer
                if db.scalar(select(model.ID).where(model.状態 == 処理中,
                                                    model.プリンター == target).limit(1)):
                    db.commit()
                    return None
                condition.extend((self._print_eligible(), func.coalesce(model.プリンター, self.printer) == target))
            row = db.scalar(select(model).where(*condition).order_by(model.受付日時, model.ID).limit(1))
            if row is None:
                db.commit()
                return None
            if model is F文書印刷:
                if row.プリンター is None:
                    if not self.printer:
                        db.commit()
                        return None
                    row.プリンター = self.printer
                confirmed = db.get(F文書印刷確認, row.文書ID)
                reprint = db.get(F文書再印刷, row.ID)
                blocked = (処理中, 要確認) if reprint else (処理中, "スプーラー受付済み", 要確認)
                prior = db.scalar(select(F文書印刷.ID).where(F文書印刷.文書ID == row.文書ID,
                                  F文書印刷.状態.in_(blocked)).limit(1))
                if (confirmed and not reprint) or prior:
                    row.状態 = "対象外"
                    _touch(row)
                    row.エラー = "印刷済みの文書です。" if confirmed else "同じ文書は送信済み、または結果を確認中です。"
                    # 画面の停止を遅延させないよう、対象外処理は1行単位。
                    db.commit()
                    return None
            row.状態, row.担当, row.期限 = 処理中, uuid4().hex, int(time.time()) + LEASE
            _touch(row)
            result = (row.ID, row.担当)
            db.commit()
            return result

    def _recover_expired(self, db):
        model = self.model
        expired = 要確認 if model is F文書印刷 else 待機
        msg = "印刷の受付が不明です。再印刷の前にプリンターを確認してください。" if model is F文書印刷 else ""
        db.execute(update(model).where(model.状態 == 処理中, model.期限 <= int(time.time()))
                   .values(状態=expired, エラー=msg, 担当="", 期限=0, **_worker_update()))

    def _ready_printer(self):
        with self.session() as db:
            if db.scalar(select(F文書印刷.ID).where(F文書印刷.状態 == 処理中, F文書印刷.期限 <= int(time.time())).limit(1)):
                self._recover_expired(db)
                db.commit()
            active = select(F文書印刷.プリンター).where(F文書印刷.状態 == 処理中)
            destination = func.coalesce(F文書印刷.プリンター, self.printer)
            targets = list(db.scalars(select(destination).where(
                F文書印刷.状態 == 待機, self._print_eligible(), destination.not_in(active))
                .group_by(destination).order_by(func.min(F文書印刷.受付日時), destination)))
        ready = None
        reasons = []
        for target in targets:
            if self.stop_event.is_set():
                break
            try:
                if devices.queue_idle(target):
                    ready = target
                    break
                reasons.append(f"{target}: 印刷キューが空くまで待機中です。")
            except devices.DeviceError as exc:
                reasons.append(f"{target}: {exc}")
        with self.lock:
            self.wait_reason = "" if ready or not reasons else reasons[0]
        return ready

    def _loop(self):
        while not self.stop_event.is_set():
            try:
                target = self._ready_printer() if self.model is F文書印刷 else None
                if self.model is F文書印刷 and target is None:
                    self.stop_event.wait(2)
                    continue
                with self.lock:
                    claimed = None if self.stop_event.is_set() else self.claim(target)
                    self.current = claimed
                if claimed:
                    try:
                        self.process(*claimed)
                    finally:
                        with self.lock:
                            self.current = None
                    if self.model is F文書印刷:
                        self.stop_event.wait(1)  # OSに送信した直後に次の確認を重ねない。
                    continue
            except Exception:
                log.exception("%s のキューを処理できませんでした", self.model.__tablename__)
            self.stop_event.wait(0.8)

    def _owned(self, db, key, token):
        return db.scalar(select(self.model).where(self.model.ID == key, self.model.状態 == 処理中,
                                                  self.model.担当 == token))

    def _mark(self, key, token, status, message="", job_id=None):
        with self.session() as db:
            values = dict(状態=status, エラー=message, 担当="", 期限=0, **_worker_update())
            if self.model is F文書印刷:
                values["OSジョブID"] = job_id
            db.execute(update(self.model).where(self.model.ID == key, self.model.担当 == token,
                                                self.model.状態 == 処理中).values(**values))
            db.commit()

    def process(self, key, token):
        if self.model is F文書印刷:
            self._print(key, token)
        else:
            try:
                self._issue(key, token)
            except (devices.DeviceError, 文書採番エラー) as exc:
                self._mark(key, token, 失敗, str(exc))
            except OSError:
                self._mark(key, token, 失敗, "PDF原本を保存または読込できませんでした。")

    def _issue(self, key, token):
        with self.session() as db:
            row = self._owned(db, key, token)
            if row is None:
                return
            target, html, prepared = row.準備相対パス, row.HTML, row.準備SHA
        path = 原本パス(target) if target else None
        exists = path is not None and path.exists()
        if exists:
            with path.open("rb") as file:
                pdf = file.read(devices.PDF_LIMIT + 1)
        else:
            pdf = devices.render(html)
        sha = hashlib.sha256(pdf).hexdigest()
        if not devices.valid_pdf(pdf) or (exists and prepared != sha):
            raise devices.DeviceError("保存先のPDFを確認できません。原本は上書きしていません。")

        # PDFのハッシュと保存先を先に確定し、原本保存直後の中断でも同じパスから再開。
        with self.session() as db:
            db.execute(text("BEGIN IMMEDIATE"))
            row = self._owned(db, key, token)
            if row is None:
                return
            if not target:
                group = db.get(F文書分類, "売上伝票")
                target = 保存先を割り当て(db, row.利用者ID, "売上伝票", group.文書分類名 if group else "売上伝票",
                                    row.文書日付, row.取引先名, row.伝票番号, row.金額, "売上伝票.pdf", row.文書ID)
            row.準備相対パス, row.準備SHA = target, sha
            _touch(row)
            db.commit()

        with self.session() as db:
            db.execute(text("BEGIN IMMEDIATE"))
            row = self._owned(db, key, token)
            if row is None:
                return
            doc = F文書内容(文書ID=row.文書ID, 利用者ID=row.利用者ID, 文書分類ID="売上伝票", 文書日付=row.文書日付, 用紙サイズ=row.用紙サイズ,
                       タイトル=row.タイトル, 取引先ID=row.取引先ID, 取引先名=row.取引先名,
                       採番ID=row.採番ID, 伝票番号=row.伝票番号, 金額=row.金額, 備考="",
                       文書束ID=naming.文書束("売上伝票", row.文書日付, row.取引先名, row.伝票番号, row.金額, row.文書ID),
                       ファイル名="売上伝票_" + re.sub(r"[^\w.-]", "_", row.伝票番号) + ".pdf", 相対パス=target, バイト数=len(pdf),
                       SHA256=sha, 有効=True, **create_audit_fields({"端末ID": "backend_core"}, timestamp=now()))
            doc.文書伝票ID, = 文書伝票IDを採番(db.connection(), {"端末ID": "backend_core"})
            db.add(doc)
            row.状態, row.担当, row.期限 = "発行済み", "", 0
            _touch(row)
            db.flush()
            旧版を無効化(db, doc)
            # PDF原本と同じトランザクションで初回印刷を登録。再試行で旧版に戻ったときは送らない。
            if row.印刷依頼 and doc.有効:
                初回印刷を登録(db, doc, {"端末ID": "backend_core"}, row.ID)
            if not exists:
                原本を保存(target, pdf)
            db.commit()

    def _print(self, key, token):
        try:
            with self.session() as db:
                row = self._owned(db, key, token)
                if row is None:
                    return
                doc = db.get(F文書内容, row.文書ID)
                confirmed = db.get(F文書印刷確認, row.文書ID) is not None and db.get(F文書再印刷, row.ID) is None
                if doc is None or doc.利用者ID != row.利用者ID or not doc.有効:
                    raise devices.DeviceError("印刷対象の有効な文書がありません。")
                target, printer, copies, sha = doc.相対パス, row.プリンター, row.部数, row.SHA256
                用紙サイズ = row.用紙サイズ
            if confirmed:
                self._mark(key, token, "対象外", "印刷済みの文書です。")
                return
            if printer not in devices.printers():
                raise devices.DeviceError("指定プリンターがCoreホストにありません。")
            path = 原本パス(target)
            with path.open("rb") as file:
                content = file.read(devices.PDF_LIMIT + 1)
            if not devices.valid_pdf(content) or hashlib.sha256(content).hexdigest() != sha:
                raise devices.DeviceError("原本PDFが登録時の内容と一致しません。")
            devices.print_command(printer, copies, path, 用紙サイズ)
        except devices.DeviceError as exc:
            self._mark(key, token, 失敗, str(exc))
            return
        except OSError:
            self._mark(key, token, 失敗, "印刷対象のPDFを読み取れません。")
            return

        # 一度スプーラーへ渡した後は、タイムアウトでも自動再送しない。
        try:
            with TemporaryDirectory(prefix="aidiy-print-") as directory:
                staged = Path(directory) / f"文書_{key}.pdf"
                staged.write_bytes(content)
                job = devices.spool(devices.print_command(printer, copies, staged, 用紙サイズ))
        except Exception:
            self._mark(key, token, 要確認, "受付が不明です。再印刷前にプリンターを確認してください。")
            return
        self._mark(key, token, "スプーラー受付済み", job_id=job)


issue_worker = Worker(F文書発行)
print_worker = Worker(F文書印刷)


def shutdown():
    for worker in (issue_worker, print_worker):
        worker.stop()
    for worker in (issue_worker, print_worker):
        worker.shutdown()
