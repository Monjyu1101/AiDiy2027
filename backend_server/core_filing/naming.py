# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""原本の物理保存名とダウンロード名。文書の元ファイル名とは独立させる。"""
from datetime import date, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import unicodedata

JST = timezone(timedelta(hours=9))
拡張子 = re.compile(r"\.[A-Za-z0-9]{1,12}")
# 日時付きの既存原本も、移動や改名をせずに同じ経路で読み取る。
保存ファイル名 = re.compile(
    r"(?:作成|改訂)_(?:(?P<保存日時>[0-9]{8}_[0-9]{6}_[0-9]{6})_)?"
    r"(?P<文書ID>[0-9a-f]{32})(?:\.[a-z0-9]{1,12})?\Z"
)
日付なし = "日付なし"
売上発行元 = "T商品売上"
売上登録名 = re.compile(
    r"日付：(?P<日付>[0-9]{8}),(?P<取引先ID>[^：,]+)：(?P<取引先名>[^：,]+),"
    rf"金額：(?P<金額>-?[0-9]{{1,20}})円,{売上発行元}：(?P<元キー>[^：,]+),"
    r"(?:作成|改訂),(?P<文書ID>[0-9a-f]{32})\.pdf\Z"
)
禁止 = re.compile(r'[<>:"/\\|?*\x00-\x1f\x7f]')
予約名 = re.compile(r"(?:CON|PRN|AUX|NUL|COM[0-9¹²³]|LPT[0-9¹²³])(?:\..*)?", re.I)


def 伝票キー(発行元: str, 元キー: str) -> str:
    return f"{発行元}：{元キー}"


def ダウンロード名(title: str, filename: str) -> str:
    if not filename.lower().endswith(".pdf"):
        return filename
    stem = re.sub(r"\.pdf$", "", title.strip(), flags=re.I)
    stem = 禁止.sub("_", stem).strip(" .") or "文書"
    if 予約名.fullmatch(stem):
        stem = "_" + stem
    # 拡張子を含めて255バイト以内に収める。
    return stem.encode("utf-8")[:251].decode("utf-8", errors="ignore").rstrip(" .") + ".pdf"


def 安全な部分(value: str, limit: int = 52, *, ラベル値: bool = False) -> str:
    original = unicodedata.normalize("NFC", value)
    safe = 禁止.sub("_", "".join(c if c.isprintable() else "_" for c in original)).strip(" .")
    if ラベル値:
        safe = safe.replace("：", "_").replace(",", "_")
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
           filename: str, key: str, revised: bool) -> str:
    category_part = 安全な部分(category, 30)
    compact = date.fromisoformat(document_date).isoformat().replace("-", "") if document_date else 日付なし
    partner_part = 安全な部分(partner or "取引先なし", 34)
    number_part = 安全な部分(number or "番号なし", 22)
    amount_part = str(amount) if amount is not None else "金額なし"
    ext = Path(filename).suffix
    suffix = ext.lower() if 拡張子.fullmatch(ext) else ""
    label = "改訂" if revised else "作成"
    return f"{category_part}/{category_part}_{compact}_{partner_part}_{number_part}_{amount_part}_{label}_{key}{suffix}"


def 売上保存相対パス(category: str, document_date: str, partner_id: str, partner: str,
               source_key: str, amount: int, key: str, revised: bool) -> str:
    category_part = 安全な部分(category, 30)
    compact = date.fromisoformat(document_date).isoformat().replace("-", "")
    partner_label = 安全な部分(partner_id or "取引先", 20, ラベル値=True)
    source_part = 安全な部分(source_key, 25, ラベル値=True)
    label = "改訂" if revised else "作成"
    prefix = f"日付：{compact},{partner_label}："
    suffix = f",金額：{amount}円,{売上発行元}：{source_part},{label},{key}.pdf"
    limit = 190 - len((prefix + suffix).encode("utf-8"))
    partner_part = 安全な部分(partner or "取引先なし", limit, ラベル値=True)
    return f"{category_part}/{prefix}{partner_part}{suffix}"


def 妥当な登録名(parts: list[str]) -> bool:
    if len(parts) != 2:
        return False
    category, filename = parts
    if not category:
        return False
    if not 売上登録名.fullmatch(filename):
        if not filename.startswith(category + "_"):
            return False
        tail = filename[len(category) + 1:]
        if not re.fullmatch(rf"(?:[0-9]{{8}}|{日付なし})_.+_.+_(?:-?[0-9]+|金額なし)_{保存ファイル名.pattern}", tail):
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
