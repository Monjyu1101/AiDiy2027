# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""aidiy_sqlite_control の MCP ツールと HTTP ルート。"""

import asyncio
import json
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from log_config import get_logger
from .query import DatabaseTarget, SqliteQueryError

logger = get_logger(__name__)


class SqliteRequest(BaseModel):
    database: DatabaseTarget = "apps"
    table_name: Optional[str] = None
    where: Optional[str] = None
    sql: Optional[str] = None
    params: Optional[list] = None
    max_rows: int = 200
    allow_write: bool = False
    limit: int = 5


def register_sqlite_tools(mcp_sq, sqlite_q):
    """aidiy_sqlite_control MCP ツールを mcp_sq インスタンスに登録する"""

    @mcp_sq.tool()
    async def sqlite_list_tables(database: DatabaseTarget = "apps") -> str:
        """選択した DB のテーブル・VIEW 一覧を返す。database は apps（既定）または core。"""
        try:
            items = await asyncio.to_thread(sqlite_q.for_database(database).list_tables)
        except SqliteQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps({"tables": items}, ensure_ascii=False)

    @mcp_sq.tool()
    async def sqlite_describe_table(table_name: str, database: DatabaseTarget = "apps") -> str:
        """指定テーブルのスキーマ（列・FK・索引・件数）を返す"""
        try:
            info = await asyncio.to_thread(sqlite_q.for_database(database).describe_table, table_name)
        except SqliteQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(info, ensure_ascii=False, default=str)

    @mcp_sq.tool()
    async def sqlite_count(table_name: str, where: Optional[str] = None, database: DatabaseTarget = "apps") -> str:
        """件数を返す。where は必要なら SQL の WHERE 節を文字列で渡す（`;` 禁止）"""
        try:
            info = await asyncio.to_thread(sqlite_q.for_database(database).count, table_name, where)
        except SqliteQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(info, ensure_ascii=False)

    @mcp_sq.tool()
    async def sqlite_query(
        sql: str,
        params: Optional[list] = None,
        max_rows: int = 200,
        allow_write: bool = False,
        database: DatabaseTarget = "apps",
    ) -> str:
        """
        SELECT を実行して行を返す。既定は読み取り専用。
        書き込み系は allow_write=True を明示したときのみ許可。
        複数ステートメント不可。
        """
        try:
            result = await asyncio.to_thread(
                sqlite_q.for_database(database).query, sql, params, max_rows, allow_write
            )
        except SqliteQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(result, ensure_ascii=False, default=str)

    @mcp_sq.tool()
    async def sqlite_audit_summary(table_name: str, limit: int = 5, database: DatabaseTarget = "apps") -> str:
        """監査フィールドのあるテーブルの直近 N 件を返す（更新日時 降順）"""
        try:
            info = await asyncio.to_thread(sqlite_q.for_database(database).audit_summary, table_name, limit)
        except SqliteQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(info, ensure_ascii=False, default=str)


def create_sqlite_router(sqlite_q) -> APIRouter:
    """aidiy_sqlite_control HTTP APIRouter を作成して返す"""
    router = APIRouter(tags=["aidiy_sqlite_control"])

    @router.get("/aidiy_sqlite_control/docs", summary="aidiy_sqlite_control ドキュメント")
    async def http_sqlite_docs() -> dict:
        return {
            "service": "aidiy_sqlite_control",
            "description": "AiDiy SQLite DB を操作する。テーブル探索・スキーマ確認・件数取得・任意 SQL 実行を提供する。日本語テーブル名・カラム名に対応。",
            "endpoint": "POST /aidiy_sqlite_control/{method_name}",
            "content_type": "application/json",
            "database": {"type": "string", "values": ["apps", "core"], "default": "apps", "description": "全メソッド共通のDB選択"},
            "methods": {
                "list_tables": {
                    "summary": "テーブル・VIEW 一覧取得",
                    "description": "AiDiy DB に存在する全テーブルと VIEW の一覧を返す。どんなテーブルがあるか把握するための第一歩。",
                    "parameters": {},
                    "example_request": {},
                    "response_fields": {"tables": "配列 [{name, type}, ...]"},
                },
                "describe_table": {
                    "summary": "テーブルスキーマ詳細取得",
                    "description": "指定テーブルの列定義・PRIMARY KEY・FOREIGN KEY・インデックス・現在の件数を返す。INSERT/SELECT の前にスキーマを確認するために使う。",
                    "parameters": {
                        "table_name": {"type": "string", "required": True, "description": "テーブル名（日本語可。例: 'C利用者' / 'T配車'）"},
                    },
                    "example_request": {"database": "core", "table_name": "C利用者"},
                    "response_fields": {"columns": "列定義配列", "primary_keys": "PK 列名リスト", "foreign_keys": "FK 定義", "indexes": "インデックス", "count": "現在の件数"},
                },
                "count": {
                    "summary": "件数取得",
                    "description": "指定テーブルの行数を返す。WHERE 句を指定すれば条件付き件数も取得できる。`;` を含む WHERE 句は拒否される。",
                    "parameters": {
                        "table_name": {"type": "string", "required": True, "description": "テーブル名"},
                        "where": {"type": "string", "required": False, "description": "SQL WHERE 節（例: '利用者ID = 1'）。`;` 禁止"},
                    },
                    "example_request": {"table_name": "T配車", "where": "配車日付 >= '2026-01-01'"},
                    "response_fields": {"count": "件数", "table_name": "テーブル名"},
                },
                "query": {
                    "summary": "任意 SQL 実行",
                    "description": "SELECT を実行して行を返す。デフォルトは読み取り専用。INSERT/UPDATE/DELETE は allow_write=true を明示する必要がある。複数ステートメント不可。",
                    "parameters": {
                        "sql": {"type": "string", "required": True, "description": "SQL 文（単一ステートメント）。例: 'SELECT * FROM C利用者 WHERE 利用者ID = ?'"},
                        "params": {"type": "array", "required": False, "description": "バインドパラメータ配列。例: [1]"},
                        "max_rows": {"type": "integer", "required": False, "default": 200, "description": "最大取得行数（上限 200）"},
                        "allow_write": {"type": "boolean", "required": False, "default": False, "description": "True で INSERT/UPDATE/DELETE を許可"},
                    },
                    "example_request": {"database": "core", "sql": "SELECT 利用者ID, 利用者名 FROM C利用者 ORDER BY 利用者ID LIMIT 10"},
                    "response_fields": {"rows": "行データ配列", "columns": "列名リスト", "row_count": "取得行数"},
                },
                "audit_summary": {
                    "summary": "監査フィールド直近 N 件取得",
                    "description": "登録日時・更新日時などの監査フィールドを持つテーブルの直近 N 件を更新日時降順で返す。誰がいつ操作したか確認するために使う。",
                    "parameters": {
                        "table_name": {"type": "string", "required": True, "description": "テーブル名"},
                        "limit": {"type": "integer", "required": False, "default": 5, "description": "取得件数（デフォルト 5）"},
                    },
                    "example_request": {"table_name": "T配車", "limit": 10},
                    "response_fields": {"rows": "直近 N 件の行データ", "table_name": "テーブル名"},
                },
            },
        }

    @router.post("/aidiy_sqlite_control/{method_name}", summary="SQLite 操作")
    async def http_sqlite(method_name: str, req: SqliteRequest = SqliteRequest()) -> dict:
        """
        | method_name | 説明 |
        |---|---|
        | list_tables | テーブル一覧 |
        | describe_table | テーブルスキーマ |
        | count | 件数取得 |
        | query | SQL 実行 |
        | audit_summary | 監査フィールド直近 N 件 |
        """
        try:
            if method_name == "list_tables":
                result = await asyncio.to_thread(sqlite_q.for_database(req.database).list_tables)
                return {"tables": result}
            elif method_name == "describe_table":
                if not req.table_name:
                    return {"error": "table_name は必須です"}
                result = await asyncio.to_thread(sqlite_q.for_database(req.database).describe_table, req.table_name)
                return result if isinstance(result, dict) else {"result": result}
            elif method_name == "count":
                if not req.table_name:
                    return {"error": "table_name は必須です"}
                result = await asyncio.to_thread(sqlite_q.for_database(req.database).count, req.table_name, req.where)
                return result if isinstance(result, dict) else {"result": result}
            elif method_name == "query":
                if not req.sql:
                    return {"error": "sql は必須です"}
                result = await asyncio.to_thread(sqlite_q.for_database(req.database).query, req.sql, req.params, req.max_rows, req.allow_write)
                return result if isinstance(result, dict) else {"result": result}
            elif method_name == "audit_summary":
                if not req.table_name:
                    return {"error": "table_name は必須です"}
                result = await asyncio.to_thread(sqlite_q.for_database(req.database).audit_summary, req.table_name, req.limit)
                return result if isinstance(result, dict) else {"result": result}
            else:
                return {"error": f"未知のメソッド: {method_name}"}
        except SqliteQueryError as e:
            logger.warning(f"http_sqlite [{method_name}] error: {e}")
            return {"error": str(e)}

    return router
