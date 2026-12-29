"""AiDiy Robo の固定アセット。署名を検証した更新データから、名前でバイト列を取得する。"""
import base64
from hashlib import sha256
import json
import re
import unicodedata

FORMAT = "aidiy-robo-assets-v1"
MAX_BYTES = 96 * 1024
TYPES = ("audio/wav", "image/jpeg", "image/png")


def _id(value):
    return (isinstance(value, str) and 0 < len(value) <= 64 and value == unicodedata.normalize("NFC", value)
            and re.fullmatch(r"[\w-]+", value) is not None)


def _asset(name, mime, body):
    if not _id(name) or mime not in TYPES or not isinstance(body, bytes) or not 0 < len(body) <= MAX_BYTES:
        raise ValueError("invalid asset")
    return {"id": name, "mediaType": mime, "size": len(body), "sha256": sha256(body).hexdigest(),
            "data": base64.b64encode(body).decode("ascii")}


def pack_assets(items):
    """入力は {名前: (MIME, バイト列)}。ファイル名や実行権限を渡さない。"""
    if not 1 <= len(items) <= 32:
        raise ValueError("invalid asset count")
    entries = [_asset(name, *items[name]) for name in sorted(items)]
    data = json.dumps({"format": FORMAT, "items": entries}, ensure_ascii=False, separators=(",", ":")).encode()
    if len(data) > MAX_BYTES:
        raise ValueError("asset catalog too large")
    return data


def read_assets(data):
    """再符号化したバイト列が一致するカタログだけを採用。重複、余分な項目、長さやハッシュの不一致も拒否。"""
    if not isinstance(data, bytes) or not 0 < len(data) <= MAX_BYTES:
        raise ValueError("invalid asset catalog length")
    doc = json.loads(data.decode("utf-8"))
    entries = doc.get("items") if isinstance(doc, dict) else None
    if not isinstance(entries, list) or not 1 <= len(entries) <= 32:
        raise ValueError("invalid asset catalog")
    result = {}
    for item in entries:
        if (not isinstance(item, dict) or not _id(item.get("id")) or item["id"] in result
                or not isinstance(item.get("data"), str) or item.get("mediaType") not in TYPES):
            raise ValueError("invalid asset entry")
        result[item["id"]] = (item["mediaType"], base64.b64decode(item["data"], validate=True))
    if pack_assets(result) != data:
        raise ValueError("asset catalog mismatch")
    return result
