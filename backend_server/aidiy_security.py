"""プロジェクト別の依頼文保護。JSON は OS ユーザーのホームにだけ保管する。"""

import hashlib
import json
import os
import stat
import tempfile
from pathlib import Path
from threading import Lock
from typing import Any
from uuid import uuid4

MAX_ROWS = 128
MAX_CHARS = 2048
MAX_BYTES = 2 * 1024 * 1024
更新ロック = Lock()


class 保護エラー(ValueError):
    pass


class 保護文字列あり(保護エラー):
    def __init__(self, label: str) -> None:
        super().__init__(f"{label}の保護文字列が含まれています。AIへの送信は出来ません。")


def プロジェクト識別(フォルダ: str | Path) -> tuple[str, Path]:
    try:
        path = Path(フォルダ)
        if not path.is_absolute():
            raise ValueError()
        path = path.resolve(strict=True)
        if not path.is_dir():
            raise ValueError()
        key = path.as_posix()
        if os.name == "nt":
            if key.startswith("//?/UNC/"):
                key = "//" + key[8:]
            key = key.removeprefix("//?/")
            # ランタイム間で同じ規則: Unicode 文字単位の小文字化。
            key = "".join(char.lower() for char in key)
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
        return str(path), Path.home() / ".aidiy" / "security" / f"{digest}.json"
    except (OSError, ValueError, RuntimeError):
        raise 保護エラー("サーバー上の有効な絶対フォルダパスを指定してください。") from None


def 有効な値(value: object) -> bool:
    if not isinstance(value, str) or not value.strip() or len(value) > MAX_CHARS:
        return False
    return not any(0xD800 <= ord(char) <= 0xDFFF or char == "\0" for char in value)


def 空設定() -> dict:
    return {"形式": 1, "更新版": "", "文字列": []}


def 読込(path: Path) -> dict:
    try:
        if path.parent.is_symlink() or path.is_symlink():
            raise OSError()
        if not stat.S_ISREG(path.stat().st_mode):
            return 空設定()
        with path.open("rb") as f:
            raw = f.read(MAX_BYTES + 1)
    except FileNotFoundError:
        return 空設定()
    except OSError:
        raise 保護エラー("保護設定を読み込めません。ファイルのアクセス権を確認してください。") from None

    if len(raw) > MAX_BYTES:
        return 空設定()
    try:
        data = json.loads(raw.decode("utf-8"))
        rows = data["文字列"]
        if (type(data.get("形式")) is not int or data["形式"] != 1 or not isinstance(data.get("更新版"), str)
                or not isinstance(rows, list) or len(rows) > MAX_ROWS):
            return 空設定()
        for row in rows:
            if (not isinstance(row.get("id"), str) or not 有効な値(row.get("値"))
                    or type(row.get("無効", False)) is not bool):
                return 空設定()
        if len({row["id"] for row in rows}) != len(rows):
            return 空設定()
        return data
    except (ValueError, TypeError, KeyError, AttributeError, RecursionError):
        return 空設定()


def 保存(path: Path, rows: list[dict]) -> dict:
    data = {"形式": 1, "更新版": uuid4().hex, "文字列": rows}
    temp = None
    try:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        if path.parent.is_symlink() or path.is_symlink():
            raise OSError()
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent,
                                         prefix=".writing-", delete=False) as f:
            temp = Path(f.name)
            json.dump(data, f, ensure_ascii=False)
            f.flush()
            os.fsync(f.fileno())
        temp.replace(path)
    except (OSError, ValueError):
        raise 保護エラー("保護設定を保存できません。") from None
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)
    return data


def 保護マーカー(label: str) -> str:
    return f"*****{label}は保護されています*****"


def 有効なラベル(label: object) -> bool:
    return isinstance(label, str) and len(label) <= 120 and 有効な値(label)


def マーカーに保護値あり(rows: list[dict]) -> bool:
    needles = {row["値"] for row in rows}
    return any(needle in 保護マーカー(row["ラベル"]) for row in rows for needle in needles)


def 伏せ字(text: str, values: dict[str, str]) -> str:
    """重なった一致は一つにまとめ、最初（同位置なら最長）のラベルを表示する。"""
    matches = []
    for value, label in values.items():
        start = text.find(value)
        if start < 0:
            continue
        first, end = start, start + len(value)
        while (start := text.find(value, start + 1)) >= 0:
            if start >= end:
                matches.append((first, end, len(value), label))
                first = start
            end = start + len(value)
        matches.append((first, end, len(value), label))
    if not matches:
        return text
    matches.sort(key=lambda match: (match[0], -match[2]))
    chunks = []
    cursor = 0
    start, end, _, label = matches[0]
    for next_start, next_end, _, next_label in matches[1:]:
        if next_start < end:
            end = max(end, next_end)
        else:
            chunks.extend((text[cursor:start], 保護マーカー(label)))
            cursor = end
            start, end, label = next_start, next_end, next_label
    chunks.extend((text[cursor:start], 保護マーカー(label), text[end:]))
    result = "".join(chunks)
    if any(value in result for value in values):
        raise 保護エラー("保護ラベルによる置換後に保護値が残るため、要求を送信していません。")
    return result


def 保護文字列(フォルダ: str | Path | None) -> dict[str, str]:
    if not フォルダ:
        フォルダ = Path.cwd()
    _, path = プロジェクト識別(Path(フォルダ).absolute())
    rows = 読込(path)["文字列"]
    if any(not 有効なラベル(row.get("ラベル")) for row in rows) or マーカーに保護値あり(rows):
        raise 保護エラー("保護設定のラベルが未入力または不正です。要求は送信していません。")
    return {row["値"]: row["ラベル"] for row in rows if not row.get("無効", False)}


def _一致を拒否(values: dict[str, str], *texts: str | None) -> None:
    # 複数の一致があるときは登録順の先頭を案内する。
    for value, label in values.items():
        if any(value in text for text in texts if isinstance(text, str)):
            raise 保護文字列あり(label)


def 依頼保護検査(フォルダ: str | Path | None, *本文: str | None) -> None:
    """AI 受付時に、本文を返さずまとめて拒否する。既定プロジェクトは呼び出し側で解決する。"""
    if not フォルダ or not Path(フォルダ).is_dir():
        return
    _一致を拒否(保護文字列(フォルダ), *本文)


def 保護(text: str, フォルダ: str | Path | None, *, 拒否: bool = False) -> str:
    if not isinstance(text, str):
        raise 保護エラー("依頼文は文字列で指定してください。")
    values = 保護文字列(フォルダ)
    if 拒否:
        _一致を拒否(values, text)
    return 伏せ字(text, values)


def _JSON値保護(data: Any, values: dict[str, str]) -> Any:
    # ツール引数はプロバイダーの封筒ではないので、name 等も普通の値として扱う。
    if isinstance(data, str):
        return 伏せ字(data, values)
    if isinstance(data, list):
        return [_JSON値保護(item, values) for item in data]
    if isinstance(data, dict):
        result = {}
        for key, value in data.items():
            masked = 伏せ字(key, values)
            if masked in result:
                raise 保護エラー("置換後の JSON に同じ項目名ができるため、要求を送信していません。")
            result[masked] = _JSON値保護(value, values)
        return result
    return data


def JSONテキスト保護(text: str, values: dict[str, str]) -> str:
    if not values:
        return text
    try:
        data = json.loads(text)
    except RecursionError:
        raise 保護エラー("保護対象の JSON が深すぎるため、送信できません。") from None
    except ValueError:
        return 伏せ字(text, values)
    if not isinstance(data, (dict, list, str)):
        return 伏せ字(text, values)
    try:
        masked = _JSON値保護(data, values)
    except RecursionError:
        raise 保護エラー("保護対象の JSON が深すぎるため、送信できません。") from None
    return json.dumps(masked, ensure_ascii=True) if masked != data else text


def テキスト値保護(data: Any, values: dict[str, str], *, key: str = "", tool_result: bool = False) -> Any:
    """送信コピーの文字列を置換。プロトコル識別子・添付バイトは対象外。"""
    if not values:
        return data
    if isinstance(data, str):
        if key in {"role", "type", "id", "name", "tool_call_id", "tool_use_id", "call_id", "mime_type",
                   "mimeType", "media_type", "image_url", "audio_url", "encrypted_content",
                   "thought_signature", "thinkingSignature", "signature"}:
            return data
        if key in {"arguments", "args"} or (tool_result and key in {"content", "text", "output"}):
            return JSONテキスト保護(data, values)
        return 伏せ字(data, values)
    if isinstance(data, list):
        return [テキスト値保護(item, values, key=key, tool_result=tool_result) for item in data]
    if isinstance(data, dict):
        result = {}
        tool_result = tool_result or data.get("role") == "tool" or data.get("type") in (
            "tool_result", "function_call_output", "custom_tool_call_output",
        )
        for k, v in data.items():
            if k in {"image_url", "audio_url", "inline_data", "input_audio", "encrypted_content",
                     "encrypted_function_args", "inlineData", "fileData"} or (
                         k == "data" and (data.get("type") == "base64"
                                          or "mimeType" in data or "mime_type" in data)
                     ):
                result[k] = v
            elif (k in {"arguments", "args"} or (k == "input" and data.get("type") == "tool_use")) and isinstance(v, (dict, list)):
                result[k] = _JSON値保護(v, values)
            else:
                result[k] = テキスト値保護(
                    v, values, key=k, tool_result=tool_result and k in ("content", "text", "output"),
                )
        return result
    return data


def ツール説明保護(data: Any, values: dict[str, str]) -> Any:
    """ツール名や引数の契約は維持し、AI が読む説明文だけを伏せる。"""
    if not values:
        return data
    if isinstance(data, list):
        return [ツール説明保護(item, values) for item in data]
    if isinstance(data, dict):
        return {
            key: 伏せ字(item, values) if key in ("description", "title") and isinstance(item, str)
            else ツール説明保護(item, values)
            for key, item in data.items()
        }
    return data
