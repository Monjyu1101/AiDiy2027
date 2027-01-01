# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""AiDiy 共通の MCP をサーバー一覧・ツール選択・接続で同じように解決する。"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from urllib.parse import urlsplit

MCP_FILE = Path(__file__).resolve().parents[2] / "_config" / "AiDiy_mcp.json"


def _load_aidiy_mcp_servers() -> dict[str, dict]:
    if any(os.environ.get(name) == "1" for name in (
        "AIDIY_HERMES_READ_ONLY", "HERMES_SAFE_MODE", "HERMES_IGNORE_USER_CONFIG",
    )):
        return {}
    try:
        data = json.loads(MCP_FILE.read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        return {}
    except (OSError, ValueError):
        logging.getLogger(__name__).warning("AiDiy_mcp.json を読み込めません。")
        return {}
    servers = data.get("mcpServers") if isinstance(data, dict) else None
    if not isinstance(servers, dict):
        return {}
    return {
        name: {"type": "sse", **cfg}
        for name, cfg in servers.items()
        if isinstance(cfg, dict) and isinstance(cfg.get("url"), str) and cfg["url"].strip()
    }


def merged_servers(native, *, config=None) -> dict[str, dict]:
    """同名の利用者設定を優先し、共有 URL は config.yaml に複製しない。"""
    servers = dict(native) if isinstance(native, dict) else {}
    shared = _load_aidiy_mcp_servers()
    if shared:
        from hermes_cli.mcp_config import (
            get_mcp_enabled_override,
            get_mcp_tools_override,
        )

        if config is None:
            from hermes_cli.config import load_config
            config = load_config()
        for name, entry in shared.items():
            if name in servers:
                continue
            if tools := get_mcp_tools_override(config, name):
                entry["tools"] = tools
            if (enabled := get_mcp_enabled_override(config, name)) is not None:
                entry["enabled"] = enabled
            servers[name] = entry
    # 本家 1.1 は接続と状態表示の両方で transport を見る。
    for name, cfg in servers.items():
        if isinstance(cfg, dict) and cfg.get("url") and str(cfg.get("type", "")).lower() == "sse" and not cfg.get("transport"):
            servers[name] = {**cfg, "transport": "sse"}
    return servers


async def refused_local_servers(servers: dict[str, dict]) -> set[str]:
    """停止中の backend_tools へ SSE の数だけ再試行するのを避ける。"""
    import asyncio

    groups: dict[tuple[str, int], list[str]] = {}
    for name, cfg in servers.items():
        if not isinstance(cfg, dict) or not cfg.get("_aidiy_shared"):
            continue
        if cfg.get("command") or cfg.get("transport") != "sse":
            continue
        try:
            url = urlsplit(cfg["url"])
            if url.scheme != "http" or url.hostname not in ("127.0.0.1", "::1") or url.port == 0:
                continue
            endpoint = (url.hostname, url.port or 80)
        except (KeyError, TypeError, ValueError):
            continue
        groups.setdefault(endpoint, []).append(name)

    async def check(endpoint: tuple[str, int], names: list[str]) -> list[str]:
        # 認証・HTTP 要求は送らない。明示的な接続拒否以外は通常の SDK に任せる。
        try:
            _, writer = await asyncio.wait_for(asyncio.open_connection(*endpoint), timeout=3)
        except ConnectionRefusedError:
            return names
        except OSError:
            return []
        writer.close()
        try:
            await writer.wait_closed()
        except OSError:
            pass
        return []

    results = await asyncio.gather(*(check(addr, names) for addr, names in groups.items() if len(names) > 1))
    return {name for names in results for name in names}
