# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""aidiy_postgres_control の MCP ツールと HTTP ルート。"""

import asyncio
import json
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from log_config import get_logger
from .query import PgQueryError

logger = get_logger(__name__)


class PostgresRequest(BaseModel):
    table: Optional[str] = None
    schema_name: str = "public"
    where: Optional[str] = None
    sql: Optional[str] = None
    params: Optional[list] = None
    max_rows: int = 200
    allow_write: bool = False
    dsn: Optional[str] = None


def register_postgres_tools(mcp_pg, get_pg):
    """aidiy_postgres_control MCP ツールを mcp_pg インスタンスに登録する"""

    @mcp_pg.tool()
    async def postgres_server_info(dsn: Optional[str] = None) -> str:
        """接続先 PostgreSQL のバージョン・現在 DB・ユーザー等を返す"""
        try:
            info = await asyncio.to_thread(get_pg().server_info, dsn)
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(info, ensure_ascii=False, default=str)

    @mcp_pg.tool()
    async def postgres_list_databases(dsn: Optional[str] = None) -> str:
        """テンプレート以外の DB 一覧"""
        try:
            items = await asyncio.to_thread(get_pg().list_databases, dsn)
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps({"databases": items}, ensure_ascii=False)

    @mcp_pg.tool()
    async def postgres_list_schemas(dsn: Optional[str] = None) -> str:
        """ユーザースキーマ一覧（pg_catalog / information_schema は除外）"""
        try:
            items = await asyncio.to_thread(get_pg().list_schemas, dsn)
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps({"schemas": items}, ensure_ascii=False)

    @mcp_pg.tool()
    async def postgres_list_tables(
        schema: str = "public",
        dsn: Optional[str] = None,
    ) -> str:
        """指定スキーマのテーブル・VIEW 一覧"""
        try:
            items = await asyncio.to_thread(get_pg().list_tables, schema, dsn)
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps({"tables": items}, ensure_ascii=False)

    @mcp_pg.tool()
    async def postgres_describe_table(
        table: str,
        schema: str = "public",
        dsn: Optional[str] = None,
    ) -> str:
        """列情報・PK・FK・件数を返す"""
        try:
            info = await asyncio.to_thread(get_pg().describe_table, table, schema, dsn)
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(info, ensure_ascii=False, default=str)

    @mcp_pg.tool()
    async def postgres_count(
        table: str,
        schema: str = "public",
        where: Optional[str] = None,
        dsn: Optional[str] = None,
    ) -> str:
        """件数取得（`where` 内の `;` は禁止）"""
        try:
            info = await asyncio.to_thread(get_pg().count, table, schema, where, dsn)
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(info, ensure_ascii=False, default=str)

    @mcp_pg.tool()
    async def postgres_query(
        sql: str,
        params: Optional[list] = None,
        max_rows: int = 200,
        allow_write: bool = False,
        dsn: Optional[str] = None,
    ) -> str:
        """
        任意 SQL を実行。既定は読み取り専用トランザクション。
        複数ステートメント不可。書き込みは allow_write=True が必要。
        """
        try:
            result = await asyncio.to_thread(
                get_pg().query, sql, params, max_rows, allow_write, dsn
            )
        except PgQueryError as e:
            raise ValueError(str(e)) from e
        return json.dumps(result, ensure_ascii=False, default=str)


def create_postgres_router(get_pg) -> APIRouter:
    """aidiy_postgres_control HTTP APIRouter を作成して返す"""
    router = APIRouter(tags=["aidiy_postgres_control"])

    @router.get("/aidiy_postgres_control/docs", summary="aidiy_postgres_control ドキュメント")
    async def http_postgres_docs() -> dict:
        return {
            "service": "aidiy_postgres_control",
            "description": "PostgreSQL DB を操作する。デフォルト接続先は AiDiy_key.json の postgres 設定。dsn を指定すれば別の DB にも接続できる。",
            "endpoint": "POST /aidiy_postgres_control/{method_name}",
            "content_type": "application/json",
            "dsn_format": "postgresql://user:password@host:port/dbname",
            "methods": {
                "server_info": {
                    "summary": "PostgreSQL サーバー情報取得",
                    "description": "接続先 PostgreSQL のバージョン・現在 DB・ユーザー・接続パラメータを返す。接続確認の第一歩として使う。",
                    "parameters": {
                        "dsn": {"type": "string", "required": False, "description": "接続文字列（省略時は AiDiy_key.json の設定を使用）"},
                    },
                    "example_request": {},
                    "response_fields": {"version": "PostgreSQL バージョン", "database": "現在の DB 名", "user": "接続ユーザー"},
                },
                "list_databases": {
                    "summary": "DB 一覧取得",
                    "description": "テンプレート DB を除くデータベース一覧を返す。",
                    "parameters": {
                        "dsn": {"type": "string", "required": False, "description": "接続文字列（省略時はデフォルト接続）"},
                    },
                    "example_request": {},
                    "response_fields": {"databases": "配列 [{name, owner, encoding}, ...]"},
                },
                "list_schemas": {
                    "summary": "スキーマ一覧取得",
                    "description": "ユーザー定義スキーマ一覧を返す（pg_catalog / information_schema は除外）。",
                    "parameters": {
                        "dsn": {"type": "string", "required": False},
                    },
                    "example_request": {},
                    "response_fields": {"schemas": "配列 [{name, owner}, ...]"},
                },
                "list_tables": {
                    "summary": "テーブル・VIEW 一覧取得",
                    "description": "指定スキーマのテーブルと VIEW の一覧を返す。",
                    "parameters": {
                        "schema_name": {"type": "string", "required": False, "default": "public", "description": "スキーマ名"},
                        "dsn": {"type": "string", "required": False},
                    },
                    "example_request": {"schema_name": "public"},
                    "response_fields": {"tables": "配列 [{name, type, schema}, ...]"},
                },
                "describe_table": {
                    "summary": "テーブルスキーマ詳細取得",
                    "description": "列情報・PK・FK・件数を返す。INSERT/SELECT の前のスキーマ確認に使う。",
                    "parameters": {
                        "table": {"type": "string", "required": True, "description": "テーブル名"},
                        "schema_name": {"type": "string", "required": False, "default": "public"},
                        "dsn": {"type": "string", "required": False},
                    },
                    "example_request": {"table": "users", "schema_name": "public"},
                    "response_fields": {"columns": "列定義配列", "primary_keys": "PK 列名", "foreign_keys": "FK 定義", "count": "件数"},
                },
                "count": {
                    "summary": "件数取得",
                    "description": "指定テーブルの行数を返す。WHERE 句で絞り込みも可能。`;` を含む WHERE 句は拒否される。",
                    "parameters": {
                        "table": {"type": "string", "required": True, "description": "テーブル名"},
                        "schema_name": {"type": "string", "required": False, "default": "public"},
                        "where": {"type": "string", "required": False, "description": "SQL WHERE 節（例: 'status = 1'）。`;` 禁止"},
                        "dsn": {"type": "string", "required": False},
                    },
                    "example_request": {"table": "orders", "where": "created_at >= '2026-01-01'"},
                    "response_fields": {"count": "件数", "table": "テーブル名"},
                },
                "query": {
                    "summary": "任意 SQL 実行",
                    "description": "SELECT を実行して行を返す。デフォルトは読み取り専用トランザクション。INSERT/UPDATE/DELETE は allow_write=true が必要。複数ステートメント不可。",
                    "parameters": {
                        "sql": {"type": "string", "required": True, "description": "SQL 文（単一ステートメント）"},
                        "params": {"type": "array", "required": False, "description": "バインドパラメータ配列。例: [1, 'active']"},
                        "max_rows": {"type": "integer", "required": False, "default": 200, "description": "最大取得行数"},
                        "allow_write": {"type": "boolean", "required": False, "default": False, "description": "True で INSERT/UPDATE/DELETE を許可"},
                        "dsn": {"type": "string", "required": False},
                    },
                    "example_request": {"sql": "SELECT id, name FROM users WHERE active = $1 LIMIT 10", "params": [True]},
                    "response_fields": {"rows": "行データ配列", "columns": "列名リスト", "row_count": "取得行数"},
                },
            },
        }

    @router.post("/aidiy_postgres_control/{method_name}", summary="PostgreSQL 操作")
    async def http_postgres(method_name: str, req: PostgresRequest = PostgresRequest()) -> dict:
        """
        | method_name | 説明 |
        |---|---|
        | server_info | サーバー情報 |
        | list_databases | DB 一覧 |
        | list_schemas | スキーマ一覧 |
        | list_tables | テーブル一覧 |
        | describe_table | テーブルスキーマ |
        | count | 件数取得 |
        | query | SQL 実行 |
        """
        try:
            pg = get_pg()
            if method_name == "server_info":
                result = await asyncio.to_thread(pg.server_info, req.dsn)
                return result if isinstance(result, dict) else {"result": result}
            elif method_name == "list_databases":
                result = await asyncio.to_thread(pg.list_databases, req.dsn)
                return {"databases": result}
            elif method_name == "list_schemas":
                result = await asyncio.to_thread(pg.list_schemas, req.dsn)
                return {"schemas": result}
            elif method_name == "list_tables":
                result = await asyncio.to_thread(pg.list_tables, req.schema_name, req.dsn)
                return {"tables": result}
            elif method_name == "describe_table":
                if not req.table:
                    return {"error": "table は必須です"}
                result = await asyncio.to_thread(pg.describe_table, req.table, req.schema_name, req.dsn)
                return result if isinstance(result, dict) else {"result": result}
            elif method_name == "count":
                if not req.table:
                    return {"error": "table は必須です"}
                result = await asyncio.to_thread(pg.count, req.table, req.schema_name, req.where, req.dsn)
                return result if isinstance(result, dict) else {"result": result}
            elif method_name == "query":
                if not req.sql:
                    return {"error": "sql は必須です"}
                result = await asyncio.to_thread(pg.query, req.sql, req.params, req.max_rows, req.allow_write, req.dsn)
                return result if isinstance(result, dict) else {"result": result}
            else:
                return {"error": f"未知のメソッド: {method_name}"}
        except Exception as e:
            logger.warning(f"http_postgres [{method_name}] error: {e}")
            return {"error": str(e)}

    return router
