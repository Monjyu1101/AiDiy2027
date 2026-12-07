# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
"""エージェントハブのローカル直接接続のHTTPと、番に限定したMCP。"""
import importlib.util
import json
import re
import asyncio
import threading
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError, validate_call
from tools_proc.project_hub import エージェントハブ, 占有

NAME = "aidiy_agents_hub_control"
DESCRIPTION = (
    "AiDiyのAIオーケストレーションは aidiy_agents_hub_control で制御する。"
    "同じプロジェクトのHUBに参加中のCode／Naviの間で、仕事の分担・非同期委任・"
    "作業範囲の調整・結果の集約を行う。"
    "TASK（aidiy_task_agents）はバックエンドのAIタスク要求、"
    "TEAM（aidiy_team_agents）はバックエンドのチーム要員への依頼を登録する別機能。"
    "HUB参加者への分担をTASK／TEAMで代用しない。"
    "ツールが見えるだけでは操作できない。札は連携オンのCode入力など、HUBから起動した実行の番にだけ付く。"
    "札がある場合も、依頼のたびに hub_members で現在の接続・空き状況を確認し、以前の回答や窓IDを使い回さない。"
    "子に委任したら待ち続けず番を終え、再開時は hub_status で最新の結果を確認する。"
)
_service = None
_service_lock = threading.Lock()


def _create_service():
    path = Path(__file__).resolve().parents[2] / "backend_server" / "aidiy_security.py"
    spec = importlib.util.spec_from_file_location("hub_security", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    paths_spec = importlib.util.spec_from_file_location("hub_database_paths", path.parent / "database_paths.py")
    paths = importlib.util.module_from_spec(paths_spec)
    paths_spec.loader.exec_module(paths)
    return エージェントハブ(paths.database_path("core"), module.依頼保護検査)


def service():
    global _service
    # MCPの複数スレッドによる初回同時呼出しでも、復旧処理を一度だけ実行する。
    with _service_lock:
        if _service is None:
            _service = _create_service()
        return _service


_LOCAL_HOST = re.compile(r"(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?", re.IGNORECASE)
_PROXY_HEADERS = {"origin", "forwarded", "x-real-ip", "via", "x-original-host",
                  "x-original-url", "x-rewrite-url", "x-client-ip", "x-proxy-id"}


def _direct_loopback(request: Request) -> bool:
    headers = request.headers
    hosts = headers.getlist("host")
    # Node/ElectronのfetchもSec-Fetch-Modeだけは自動で付ける。
    return (
        request.client is not None and request.client.host in {"127.0.0.1", "::1"}
        and len(hosts) == 1 and _LOCAL_HOST.fullmatch(hosts[0]) is not None
        and not any(key in _PROXY_HEADERS or key.startswith("x-forwarded-")
                    or (key.startswith("sec-fetch-") and key != "sec-fetch-mode")
                    for key in headers)
    )


async def _local_json(request: Request):
    if not _direct_loopback(request):
        raise HTTPException(403, "エージェントハブの制御はローカル直接接続専用です。")
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
        raise HTTPException(415, "エージェントハブの制御には application/json が必要です。")
    raw = bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw) > 1024 * 1024:
            raise HTTPException(413, "要求が長すぎます。")
    try:
        data = json.loads(raw)
        if isinstance(data, dict):
            return data
    except ValueError:
        pass
    raise HTTPException(400, "JSONオブジェクトを指定してください。")


def create_router():
    router = APIRouter()
    calls = {}

    def http_tool():
        def add(fn):
            calls[fn.__name__] = validate_call(fn, config={"strict": True})
            return fn
        return add

    _define_tools(http_tool)

    @router.post(f"/{NAME}/control")
    async def control(request: Request):
        data = await _local_json(request)
        try:
            return await asyncio.to_thread(service().操作, data["project"], data["owner"], data["operation"], data.get("data"))
        except (ValueError, KeyError, TypeError) as error:
            raise HTTPException(409, str(error)) from None

    @router.post(f"/{NAME}/turn")
    async def turn(request: Request):
        """MCP非対応CLI向け。AIDE専用操作は公開せず、MCPと同じ番の権限で実行する。"""
        data = await _local_json(request)
        name, project, args = data.get("tool"), data.get("project"), data.get("arguments", {})
        tickets = request.headers.getlist("x-aidiy-hub-ticket")
        if len(tickets) != 1 or re.fullmatch(r"[A-Za-z0-9_-]{16,160}", tickets[0]) is None:
            raise HTTPException(401, "現在の番の札が必要です。")
        if (not isinstance(name, str) or name not in calls or not isinstance(project, str) or not project
                or not isinstance(args, dict) or args.keys() & {"project", "ticket"}):
            raise HTTPException(400, "HUBツール・プロジェクト・引数の指定が不正です。")
        try:
            result = await asyncio.to_thread(calls[name], project=project, ticket=tickets[0], **args)
            return JSONResponse(result, headers={"Cache-Control": "no-store"})
        except ValidationError:
            raise HTTPException(422, "HUBツールの引数が不正です。") from None
        except (ValueError, KeyError, TypeError) as error:
            raise HTTPException(409, str(error).replace(tickets[0], "[札は非表示]")) from None

    return router


def register_tools(mcp):
    _define_tools(mcp.tool)


def _define_tools(tool):
    def call(project, ticket, op, data=None):
        if not ticket:
            raise ValueError("この番の札がありません。HUBを開始し、同じプロジェクトのCodeで連携をオンにして送信してください。")
        return service().操作(project, None, op, data, ticket=ticket)

    def members(result):
        busy = {task["宛先"] for task in result["依頼"] if task["状態"] in 占有}
        windows = [{**m, "実行中": bool(m.get("実行中") or m["id"] in busy),
                    "準備済": bool(m.get("準備済") and m["id"] not in busy)} for m in result["窓"]]
        return {"窓": windows, "状態": result["状態"]}

    @tool()
    def hub_members(project: str, ticket: str) -> dict:
        """依頼のたびに、同じプロジェクトのHUB参加窓の接続・空き状況、CLI、作業範囲を確認する。TASKの要求やTEAMの要員の一覧ではない。"""
        result = call(project, ticket, "一覧")
        return members(result)

    @tool()
    def hub_capabilities(project: str, ticket: str) -> dict:
        """現在の窓のCLI・モデル・接続状態・空き状況。未確認の能力は推測しない。"""
        result = call(project, ticket, "一覧")
        return members(result)

    @tool()
    def hub_plan(project: str, ticket: str, request_id: str, tasks: list[dict]) -> dict:
        """AiDiyのAIオーケストレーションとして、HUB参加窓へ仕事を一括委任する。TASK／TEAMには登録しない。
        各仕事はkey,text,target(省略時自動),scopes,providers,after(先行key一覧)。循環・不正な計画は全件拒否。受付後は番を終える。
        """
        return call(project, ticket, "計画", {"要求ID": request_id, "仕事": tasks})

    @tool()
    def hub_request(project: str, ticket: str, request_id: str, text: str, target: str = "自動",
                    scopes: list[dict] | None = None, dependencies: list[str] | None = None,
                    providers: list[str] | None = None) -> dict:
        """同じプロジェクトのHUB参加窓へ非同期委任する。TASK／TEAMには登録しない。
        request_idは再送時も同じ値。scopesはpathとmode(read/write)。投稿後は番を終える。
        """
        return call(project, ticket, "依頼", {"要求ID": request_id, "本文": text, "宛先": target,
                                            "範囲": scopes, "先行": dependencies or [], "CLI": providers or []})

    @tool()
    def hub_status(project: str, ticket: str) -> dict:
        """依頼の状態と結果を確認する。"""
        return call(project, ticket, "一覧")

    @tool()
    def hub_cancel(project: str, ticket: str, task_id: str) -> dict:
        """自分が出した依頼と子孫を取消する。"""
        return call(project, ticket, "取消", {"id": task_id})

    @tool()
    def hub_claim(project: str, ticket: str, scopes: list[dict]) -> dict:
        """範囲追加を即時判定。確保できない場合は待たずに番を終える。"""
        return call(project, ticket, "範囲追加", {"範囲": scopes})

    @tool()
    def hub_post(project: str, ticket: str, text: str, kind: str = "連絡", task_id: str = "") -> dict:
        """連絡・質問・返答を掲示する。質問したら番を終える。"""
        return call(project, ticket, "掲示", {"本文": text, "種別": kind, "id": task_id})

    @tool()
    def hub_read(project: str, ticket: str) -> dict:
        """掲示と依頼履歴を読む。"""
        return call(project, ticket, "一覧")
