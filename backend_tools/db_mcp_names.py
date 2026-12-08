"""DB MCP 名称の移行。旧名は設定の読み替えだけで使う。"""

from urllib.parse import urlsplit

DB_MCP_RENAMES = {
    "aidiy_sqlite": "aidiy_sqlite_control",
    "aidiy_postgres": "aidiy_postgres_control",
}


def migrate_enabled(enabled):
    if not isinstance(enabled, dict):
        return {}
    result = dict(enabled)
    for old, new in DB_MCP_RENAMES.items():
        if old in result:
            result.setdefault(new, result.pop(old))
    return result


def migrated_db_endpoint(value, old, new):
    """既存の AiDiy ローカル URL だけを移行し、外部 URL の設定を引き継がない。"""
    if not isinstance(value, str):
        return None
    try:
        url = urlsplit(value)
        if (url.scheme == "http" and url.netloc in {"localhost:8095", "127.0.0.1:8095"}
                and url.path in {f"/{old}/sse", f"/{old}/mcp"} and not (url.query or url.fragment)):
            return f"http://127.0.0.1:8095/{new}/{url.path.rsplit('/', 1)[1]}"
    except ValueError:
        pass
    return None
