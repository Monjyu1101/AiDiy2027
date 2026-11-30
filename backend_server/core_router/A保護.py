"""管理者専用・A保護。読み出しは登録 ID・ラベル・文字数・無効状態だけを返す。"""

import json
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response

import deps
from aidiy_security import (
    MAX_BYTES, MAX_ROWS, マーカーに保護値あり, 保護エラー, プロジェクト識別, 保存, 更新ロック, 有効なラベル, 有効な値, 読込,
)

router = APIRouter(prefix="/core/A保護", tags=["A保護"])


def _管理者(利用者=Depends(deps.get_現在利用者)):
    if 利用者.権限ID != "1":
        raise HTTPException(403, "システム管理者のみ操作できます。")


def _編集設定読込(path: Path) -> dict:
    data = 読込(path)
    if any(not 有効なラベル(row.get("ラベル")) for row in data["文字列"]):
        # ラベルのない旧設定を補完・上書きしない。空の設定として扱わない。
        raise 保護エラー("ラベルのない保護設定は編集できません。既存の JSON に各行のラベルを追加してください。")
    return data


def _応答(response: Response, project: str, data: dict):
    if マーカーに保護値あり(data["文字列"]):
        raise 保護エラー("保護する値を含むラベルがあります。既存の JSON のラベルを修正してください。")
    response.headers["Cache-Control"] = "no-store"
    return {"status": "OK", "message": "", "data": {
        "プロジェクトパス": project, "更新版": data["更新版"],
        "文字列": [{"id": row["id"], "ラベル": row["ラベル"], "文字数": len(row["値"]), "無効": row.get("無効", False)} for row in data["文字列"]],
    }}


async def _入力(request: Request):
    # 422 の validation detail に入力値（鍵）を載せない。
    raw = bytearray()
    try:
        async for chunk in request.stream():
            if len(raw) + len(chunk) > MAX_BYTES:
                raise HTTPException(413, "保護設定が大きすぎます。")
            raw.extend(chunk)
        body = json.loads(raw)
        project = body["プロジェクトパス"]
        if not isinstance(project, str) or not project or len(project) > 4096:
            raise ValueError()
        return body, プロジェクト識別(project)
    except 保護エラー as error:
        raise HTTPException(400, str(error)) from None
    except (ValueError, TypeError, KeyError, RecursionError):
        raise HTTPException(400, "保護設定の入力形式が不正です。") from None


@router.post("/取得", dependencies=[Depends(_管理者)])
async def 取得(request: Request, response: Response):
    _, (project, path) = await _入力(request)
    try:
        return _応答(response, project, _編集設定読込(path))
    except 保護エラー as error:
        raise HTTPException(409, str(error)) from None


@router.post("/保存", dependencies=[Depends(_管理者)])
async def 更新(request: Request, response: Response):
    body, (project, path) = await _入力(request)
    try:
        items = body.get("文字列")
        if not isinstance(items, list) or len(items) > MAX_ROWS:
            raise HTTPException(400, "登録できる文字列は128件までです。")
        with 更新ロック:
            existing = _編集設定読込(path)
            if body.get("更新版") != existing["更新版"]:
                raise HTTPException(409, "保護設定が更新されています。再読込してください。")
            by_id = {row["id"]: row for row in existing["文字列"]}
            seen = set()
            rows = []
            for item in items:
                if not isinstance(item, dict):
                    raise HTTPException(400, "文字列の入力形式が不正です。")
                label = item.get("ラベル")
                if not 有効なラベル(label):
                    raise HTTPException(400, "ラベルは必須です。120文字以内で入力してください。")
                label = label.strip()
                fields = item.keys() - {"無効", "ラベル"}
                if type(item.get("無効", False)) is not bool:
                    raise HTTPException(400, "無効の指定は真偽値で入力してください。")
                key = item.get("id")
                if fields == {"id"} and isinstance(key, str) and key in by_id:
                    value = by_id[key]["値"]
                    disabled = item.get("無効", by_id[key].get("無効", False))
                elif fields == {"値"} and 有効な値(item["値"]):
                    key, value = uuid4().hex, item["値"]
                    disabled = item.get("無効", False)
                else:
                    raise HTTPException(400, "空欄や2048文字を超える値は登録できません。")
                if value not in seen:
                    rows.append({"id": key, "ラベル": label, "値": value, "無効": disabled})
                    seen.add(value)
            if マーカーに保護値あり(rows):
                raise HTTPException(400, "置換後の表示に保護する値が含まれるため、登録できません。")
            return _応答(response, project, 保存(path, rows))
    except 保護エラー as error:
        raise HTTPException(409, str(error)) from None
