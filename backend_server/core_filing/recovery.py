# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""新規ファイリングDBの索引を、登録形式の原本から再作成する。"""
from datetime import date, datetime, timezone
import hashlib
import logging
import os
import re
import stat

from sqlalchemy.dialects.sqlite import insert

from core_crud.utils import create_audit_fields
from . import naming

log = logging.getLogger(__name__)
日付付き = re.compile(rf"([0-9]{{8}}|{naming.日付なし})_(.+)_(-?[0-9]+|金額なし)")


def _名前の情報(parts, mtime):
    category = parts[0]
    stamp = datetime.fromtimestamp(mtime, timezone.utc)
    document_date = stamp.astimezone(naming.JST).date().isoformat()
    partner, number, amount, note = "", "", None, ""
    partner_id, source_kind = None, None
    sale = naming.売上登録名.fullmatch(parts[1]) if len(parts) == 2 else None
    if sale:
        key = sale["文書ID"]
        partner_id = None if sale["取引先ID"] == "取引先" else sale["取引先ID"]
        source_kind = naming.売上発行元
        document_date = date.fromisoformat(sale["日付"]).isoformat()
        partner, number, money = sale["取引先名"], sale["元キー"], sale["金額"]
        amount = int(money)
        note = " 保存日時が保存名にないため、ファイルの更新日時を登録日時として仮設定。"
        if not -(2**63) <= amount < 2**63:
            amount = None
            note += f" 保存名の金額: {money}"
    elif naming.妥当な登録名(parts) or naming.妥当な階層(parts):
        if len(parts) == 2:
            tail = parts[1][len(category) + 1:]
            match = naming.保存ファイル名.search(tail)
            head = tail[:match.start() - 1]
        else:
            head, suffix = parts[1:]
            match = naming.保存ファイル名.fullmatch(suffix)
        key = match["文書ID"]
        if saved := match["保存日時"]:
            stamp = datetime.strptime(saved, "%Y%m%d_%H%M%S_%f").replace(tzinfo=naming.JST)
        else:
            note = " 保存日時が保存名にないため、ファイルの更新日時を登録日時として仮設定。"
        compact, middle, money = 日付付き.fullmatch(head).groups()
        document_date = "" if compact == naming.日付なし else date.fromisoformat(compact).isoformat()
        amount = int(money) if money != "金額なし" else None
        if amount is not None and not -(2**63) <= amount < 2**63:
            amount = None
            note = f" 保存名の金額: {money}"
        if len(parts) == 3:
            partner = middle
        elif middle.endswith("_番号なし"):
            partner = middle.removesuffix("_番号なし")
        elif middle.startswith("取引先なし_"):
            number = middle.removeprefix("取引先なし_")
        elif middle.count("_") == 1:
            partner, number = middle.split("_", 1)
        else:
            # 区切り文字を含む旧名に境界は記録されていない。推測で束ねない。
            note += f" 取引先名・伝票番号の元表記: {middle}"
    else:
        # 旧形式: 分類ID/文書ID.ext。伝票日付がないので原本の更新日を使う。
        key = parts[-1].split(".", 1)[0]
        note = " 伝票日付が保存名にないため、ファイルの更新日を仮設定。"
    partner = "" if partner == "取引先なし" else partner
    number = "" if number == "番号なし" else number
    return key, document_date, partner_id, partner, source_kind, number, amount, stamp.astimezone(timezone.utc).isoformat(timespec="microseconds"), note


def _entries(directory):
    try:
        return sorted(directory.iterdir())
    except FileNotFoundError:
        return []
    except OSError:
        log.warning("F文書の原本フォルダを参照できないため、一部を復元できませんでした。")
        return []


def _real_directory(path, expected):
    try:
        return not path.is_symlink() and path.is_dir() and path.resolve() == expected
    except (OSError, RuntimeError):
        return False


def _paths(root):
    base = root.parent.resolve() / root.name
    if not _real_directory(root, base):
        return
    for directory in _entries(root):
        category = base / directory.name
        if not _real_directory(directory, category):
            continue
        for item in _entries(directory):
            if item.is_symlink():
                continue
            if item.is_dir():
                if 日付付き.fullmatch(item.name) and _real_directory(item, category / item.name):
                    yield from _entries(item)
            else:
                yield item


def _signature(info):
    # Windows では stat と fstat で ctime の意味が異なる場合がある。
    # どちらも作成時刻で比較し、差替え・サイズ・更新日時の検査は維持する。
    stamp = getattr(info, "st_birthtime_ns", info.st_ctime_ns) if os.name == "nt" else info.st_ctime_ns
    return info.st_dev, info.st_ino, info.st_mode, info.st_size, info.st_mtime_ns, stamp


def _read_original(path, info, limit):
    flags = os.O_RDONLY | getattr(os, "O_BINARY", 0) | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    with os.fdopen(os.open(path, flags), "rb") as stream:
        if _signature(os.fstat(stream.fileno())) != _signature(info):
            raise OSError("Original changed before read")
        content = stream.read(limit + 1)
        if len(content) != info.st_size or _signature(path.stat(follow_symlinks=False)) != _signature(info):
            raise OSError("Original changed during read")
    return content


def 原本索引を復元(conn):
    from core_models.F文書内容 import F文書内容, F文書分類, 初期文書分類, 文書伝票IDを採番
    from core_router.F文書内容 import 原本ルート, 原本パス, 最大ファイル, 追加分類ID

    root = 原本ルート()
    count, skipped = 0, 0
    categories = dict((naming.安全な部分(name, 30), name) for name in 初期文書分類)
    categories.update((naming.安全な部分(name), name) for name in 初期文書分類)
    table = F文書内容.__table__
    category_table = F文書分類.__table__
    復元行 = []
    for source in _paths(root):
        relative = source.relative_to(root).as_posix()
        parts = relative.split("/")
        try:
            path = 原本パス(relative)
            info = path.stat(follow_symlinks=False)
            if not stat.S_ISREG(info.st_mode) or not 0 < info.st_size <= 最大ファイル:
                skipped += 1
                continue
            key, doc_date, partner_id, partner, source_kind, number, amount, registered, note = _名前の情報(parts, info.st_mtime)
            content = _read_original(path, info, 最大ファイル)
        except (OSError, OverflowError, ValueError):
            skipped += 1
            continue
        category = parts[0]
        if category in categories:
            category_id = categories[category]
        elif 追加分類ID.fullmatch(category):
            category_id = category
        else:
            category_id = "F-" + hashlib.sha256(category.encode("utf-8")).hexdigest()[:24]
        # ファイル名には元利用者がない。復元したものは管理者の一覧だけに出す。
        actor = {"利用者ID": "system", "利用者名": "原本索引復元", "端末ID": "backend_core"}
        audit = create_audit_fields(actor, timestamp=registered)
        if category not in categories:
            conn.execute(insert(category_table).values(
                文書分類ID=category_id, 文書分類名=category, 有効=True, **audit
            ).on_conflict_do_nothing())
        復元行.append(dict(
            文書ID=key, 利用者ID="admin", 文書分類ID=category_id, 文書日付=doc_date,
            採番ID=source_kind, 伝票番号=number, 文書束ID=naming.文書束(category_id, doc_date, partner, number, amount, key),
            タイトル=naming.伝票キー(source_kind, number) if source_kind and number else source.name[:160], 取引先ID=partner_id, 取引先名=partner, 金額=amount,
            備考="保存済み原本から復元。" + note, ファイル名=source.name, バイト数=len(content),
            SHA256=hashlib.sha256(content).hexdigest(), 相対パス=relative, 有効=True, **audit,
        ))
    復元行.sort(key=lambda row: (row["登録日時"], row["文書ID"]))
    番号一覧 = 文書伝票IDを採番(conn, {"端末ID": "backend_core"}, len(復元行))
    for row, 番号 in zip(復元行, 番号一覧, strict=True):
        result = conn.execute(insert(table).values(**row, 文書伝票ID=番号).on_conflict_do_nothing())
        count += result.rowcount
        skipped += 1 - result.rowcount
    log.info("F文書の新規DB: 原本索引 %d 件を復元（対象外・重複 %d 件）。", count, skipped)
