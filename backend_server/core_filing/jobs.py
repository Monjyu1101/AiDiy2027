# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""F発行・F印刷の永続キュー。SQLiteロックを保持して外部コマンドは呼ばない。"""
from datetime import datetime, timezone
import hashlib
import logging
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from threading import Event, Lock, Thread
import time
from uuid import uuid4

from sqlalchemy import Boolean, Integer, String, Text, Index, UniqueConstraint, select, text, update
from sqlalchemy.orm import Mapped, mapped_column

from core_models.F文書 import F文書, FilingBase, FilingSessionLocal
from core_router.F文書 import 原本パス, 原本を保存
from . import devices

log = logging.getLogger(__name__)
LEASE = 180  # 外部コマンドの上限より長くする。異常終了時のみ期限切れ回収。
待機, 処理中, 要確認, 失敗 = "待機", "処理中", "要確認", "失敗"


def now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


class QueueFields:
    ID: Mapped[str] = mapped_column(String(32), primary_key=True)
    利用者ID: Mapped[str] = mapped_column(Text)
    文書ID: Mapped[str] = mapped_column(String(32))
    タイトル: Mapped[str] = mapped_column(Text)
    状態: Mapped[str] = mapped_column(Text, default=待機)
    エラー: Mapped[str] = mapped_column(Text, default="")
    受付日時: Mapped[str] = mapped_column(Text, default=now)
    更新日時: Mapped[str] = mapped_column(Text, default=now)
    担当: Mapped[str] = mapped_column(Text, default="")
    期限: Mapped[int] = mapped_column(Integer, default=0)


class F発行(QueueFields, FilingBase):
    __tablename__ = "F発行"
    __table_args__ = (UniqueConstraint("利用者ID", "伝票ID", "依頼署名"),
                      Index("ix_F発行_状態受付", "状態", "受付日時"))
    伝票ID: Mapped[str] = mapped_column(Text)
    文書日付: Mapped[str] = mapped_column(String(10))
    取引先: Mapped[str] = mapped_column(Text)
    金額: Mapped[int] = mapped_column(Integer)
    HTML: Mapped[str] = mapped_column(Text)
    依頼署名: Mapped[str] = mapped_column(String(64))
    準備SHA: Mapped[str] = mapped_column(String(64), default="")


class F印刷(QueueFields, FilingBase):
    __tablename__ = "F印刷"
    __table_args__ = (Index("ix_F印刷_状態受付", "状態", "受付日時"),)
    プリンター: Mapped[str] = mapped_column(Text)
    部数: Mapped[int] = mapped_column(Integer)
    OSジョブID: Mapped[str | None] = mapped_column(Text)
    SHA256: Mapped[str] = mapped_column(String(64))


class F処理設定(FilingBase):
    __tablename__ = "F処理設定"
    種別: Mapped[str] = mapped_column(String(16), primary_key=True)
    停止指定: Mapped[bool] = mapped_column(Boolean)


class Worker:
    def __init__(self, model, session=FilingSessionLocal):
        self.model = model
        self.session = session
        self.lock = Lock()
        self.stop_event = Event()
        self.thread = None
        self.current = None

    def _status(self):
        if self.thread is None or not self.thread.is_alive():
            return "停止中"
        return "停止処理中" if self.stop_event.is_set() else "稼働中"

    def state(self):
        with self.lock:
            return self._status()

    def start(self):
        with self.lock:
            if self._status() == "停止中":
                self.stop_event.clear()
                self.thread = Thread(target=self._loop, name=self.model.__tablename__, daemon=True)
                self.thread.start()
            return self._status()

    def stop(self):
        with self.lock:
            self.stop_event.set()
            return self._status()

    def shutdown(self):
        self.stop()
        if self.thread is not None:
            self.thread.join(timeout=1)

    def claim(self):
        model = self.model
        with self.session() as db:
            db.execute(text("BEGIN IMMEDIATE"))
            expired = 要確認 if model is F印刷 else 待機
            msg = "印刷の受付が不明です。再印刷の前にプリンターを確認してください。" if model is F印刷 else ""
            db.execute(update(model).where(model.状態 == 処理中, model.期限 <= int(time.time()))
                       .values(状態=expired, エラー=msg, 更新日時=now(), 担当="", 期限=0))
            row = db.scalar(select(model).where(model.状態 == 待機)
                            .order_by(model.受付日時, model.ID).limit(1))
            if row is None:
                db.commit()
                return None
            row.状態, row.担当, row.期限, row.更新日時 = 処理中, uuid4().hex, int(time.time()) + LEASE, now()
            result = (row.ID, row.担当)
            db.commit()
            return result

    def _loop(self):
        while not self.stop_event.is_set():
            try:
                with self.lock:
                    claimed = None if self.stop_event.is_set() else self.claim()
                    self.current = claimed
                if claimed:
                    try:
                        self.process(*claimed)
                    finally:
                        with self.lock:
                            self.current = None
                    continue
            except Exception:
                log.exception("%s のキューを処理できませんでした", self.model.__tablename__)
            self.stop_event.wait(0.8)

    def _owned(self, db, key, token):
        return db.scalar(select(self.model).where(self.model.ID == key, self.model.状態 == 処理中,
                                                  self.model.担当 == token))

    def _mark(self, key, token, status, message="", job_id=None):
        with self.session() as db:
            values = dict(状態=status, エラー=message, 更新日時=now(), 担当="", 期限=0)
            if self.model is F印刷:
                values["OSジョブID"] = job_id
            db.execute(update(self.model).where(self.model.ID == key, self.model.担当 == token,
                                                self.model.状態 == 処理中).values(**values))
            db.commit()

    def process(self, key, token):
        if self.model is F印刷:
            self._print(key, token)
        else:
            try:
                self._issue(key, token)
            except devices.DeviceError as exc:
                self._mark(key, token, 失敗, str(exc))
            except OSError:
                self._mark(key, token, 失敗, "PDF原本を保存または読込できませんでした。")

    def _issue(self, key, token):
        with self.session() as db:
            row = self._owned(db, key, token)
            if row is None:
                return
            target = f"売上伝票/{row.文書ID}.pdf"
            html, prepared = row.HTML, row.準備SHA
        path = 原本パス(target)
        exists = path.exists()
        if exists:
            with path.open("rb") as file:
                pdf = file.read(devices.PDF_LIMIT + 1)
        else:
            pdf = devices.render(html)
        sha = hashlib.sha256(pdf).hexdigest()
        if not devices.valid_pdf(pdf) or (exists and prepared != sha):
            raise devices.DeviceError("保存先のPDFを確認できません。原本は上書きしていません。")

        # 先にハッシュを確定。ここから索引確定までに再起動しても同じIDで回復する。
        with self.session() as db:
            changed = db.execute(update(F発行).where(F発行.ID == key, F発行.担当 == token,
                                                      F発行.状態 == 処理中).values(準備SHA=sha))
            db.commit()
            if not changed.rowcount:
                return

        with self.session() as db:
            db.execute(text("BEGIN IMMEDIATE"))
            row = self._owned(db, key, token)
            if row is None:
                return
            if not exists:
                原本を保存(target, pdf)
            db.add(F文書(文書ID=row.文書ID, 利用者ID=row.利用者ID, 分類="売上伝票", 文書日付=row.文書日付,
                       タイトル=row.タイトル, 取引先=row.取引先, 金額=row.金額, 備考="",
                       ファイル名="売上伝票_" + re.sub(r"[^\w.-]", "_", row.伝票ID) + ".pdf", 相対パス=target, バイト数=len(pdf),
                       SHA256=sha, 有効=True, 登録日時=now(), 更新日時=now()))
            row.状態, row.更新日時, row.担当, row.期限 = "発行済み", now(), "", 0
            db.commit()

    def _print(self, key, token):
        try:
            with self.session() as db:
                row = self._owned(db, key, token)
                if row is None:
                    return
                doc = db.get(F文書, row.文書ID)
                if doc is None or doc.利用者ID != row.利用者ID or not doc.有効:
                    raise devices.DeviceError("印刷対象の有効な文書がありません。")
                target, printer, copies, sha = doc.相対パス, row.プリンター, row.部数, row.SHA256
            if printer not in devices.printers():
                raise devices.DeviceError("指定プリンターがCoreホストにありません。")
            path = 原本パス(target)
            with path.open("rb") as file:
                content = file.read(devices.PDF_LIMIT + 1)
            if not devices.valid_pdf(content) or hashlib.sha256(content).hexdigest() != sha:
                raise devices.DeviceError("原本PDFが登録時の内容と一致しません。")
            devices.print_command(printer, copies, path)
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
                job = devices.spool(devices.print_command(printer, copies, staged))
        except Exception:
            self._mark(key, token, 要確認, "受付が不明です。再印刷前にプリンターを確認してください。")
            return
        self._mark(key, token, "スプーラー受付済み", job_id=job)


issue_worker = Worker(F発行)
print_worker = Worker(F印刷)


print_policy_lock = Lock()


def print_auto_start(restart=False):
    with print_policy_lock:
        with print_worker.session() as db:
            setting = db.get(F処理設定, "print")
            if setting and setting.停止指定:
                return
            if restart and not db.scalar(select(F印刷.ID).where(
                    F印刷.状態.in_((待機, 処理中))).limit(1)):
                return
        print_worker.start()


def print_control(start):
    with print_policy_lock:
        with print_worker.session() as db:
            db.execute(text("BEGIN IMMEDIATE"))
            db.merge(F処理設定(種別="print", 停止指定=not start))
            db.commit()
        return print_worker.start() if start else print_worker.stop()


def shutdown():
    for worker in (issue_worker, print_worker):
        worker.stop()
    for worker in (issue_worker, print_worker):
        worker.shutdown()
