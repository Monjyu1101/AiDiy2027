# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""原本の物理保存名。文書の元ファイル名とは独立させる。"""
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import unicodedata

JST = timezone(timedelta(hours=9))
拡張子 = re.compile(r"\.[A-Za-z0-9]{1,12}")
保存ファイル名 = re.compile(r"(?:作成|改訂)_\d{8}_\d{6}_\d{6}_[0-9a-f]{32}(?:\.[a-z0-9]{1,12})?")
禁止 = re.compile(r'[<>:"/\\|?*\x00-\x1f\x7f]')
予約名 = re.compile(r"(?:CON|PRN|AUX|NUL|COM[0-9¹²³]|LPT[0-9¹²³])(?:\..*)?", re.I)


def 安全な部分(value: str, limit: int = 52) -> str:
    original = unicodedata.normalize("NFC", value)
    safe = 禁止.sub("_", "".join(c if c.isprintable() else "_" for c in original)).strip(" .")
    if not safe:
        safe = "未設定"
    if 予約名.fullmatch(safe):
        safe = "_" + safe
    data = safe.encode("utf-8")
    if safe == original and len(data) <= limit:
        return safe
    tail = "_" + hashlib.sha256(original.encode("utf-8")).hexdigest()[:10]
    return data[:limit - len(tail)].decode("utf-8", errors="ignore").rstrip(" .") + tail


def 文書束(category: str, document_date: str, partner: str, number: str, amount: int | None, key: str) -> str:
    # 番号がない領収書・資料などを、推測で同じ文書に束ねない。
    if not number:
        return key
    metadata = json.dumps([category, document_date, partner, number, amount], ensure_ascii=False)
    return hashlib.sha256(metadata.encode("utf-8")).hexdigest()[:32]


def 保存相対パス(category: str, document_date: str, partner: str, number: str, amount: int | None,
           filename: str, key: str, now: str, revised: bool) -> str:
    category_part = 安全な部分(category, 30)
    compact = date.fromisoformat(document_date).isoformat().replace("-", "")
    partner_part = 安全な部分(partner or "取引先なし", 34)
    number_part = 安全な部分(number or "番号なし", 22)
    amount_part = str(amount) if amount is not None else "金額なし"
    ext = Path(filename).suffix
    clock = datetime.fromisoformat(now).astimezone(JST).strftime("%Y%m%d_%H%M%S_%f")
    suffix = ext.lower() if 拡張子.fullmatch(ext) else ""
    label = "改訂" if revised else "作成"
    return f"{category_part}/{category_part}_{compact}_{partner_part}_{number_part}_{amount_part}_{label}_{clock}_{key}{suffix}"


def 妥当な登録名(parts: list[str]) -> bool:
    if len(parts) != 2:
        return False
    category, filename = parts
    if not category or not filename.startswith(category + "_"):
        return False
    tail = filename[len(category) + 1:]
    if not re.fullmatch(r"[0-9]{8}_.+_.+_(?:-?[0-9]+|金額なし)_(?:作成|改訂)_[0-9]{8}_[0-9]{6}_[0-9]{6}_[a-f0-9]{32}(?:\.[a-z0-9]{1,12})?", tail):
        return False
    return all(p == p.strip(" .") and p.isprintable() and not 禁止.search(p) and not 予約名.fullmatch(p)
               and len(p.encode("utf-8")) <= limit for p, limit in zip(parts, (30, 190)))


def 妥当な階層(parts: list[str]) -> bool:
    if len(parts) != 3 or not 保存ファイル名.fullmatch(parts[2]):
        return False
    if not re.fullmatch(r"[0-9]{8}_.+_(?:-?\d+|金額なし)", parts[1]):
        return False
    return all(p and p == p.strip(" .") and not 禁止.search(p) and p.isprintable() and not 予約名.fullmatch(p)
               and len(p.encode("utf-8")) <= limit for p, limit in zip(parts[:2], (52, 84)))
