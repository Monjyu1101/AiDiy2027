# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""AiDiy の MCP を一時ホームとループバックだけで往復検証する。"""
from __future__ import annotations

import asyncio
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

ROOT = Path(__file__).resolve().parents[1]


def _fixture_env(home):
    env = {name: os.environ[name] for name in (
        "WINDIR", "SYSTEMROOT", "COMSPEC", "PATH", "PATHEXT", "TEMP", "TMP", "SYSTEMDRIVE",
        "PROGRAMFILES", "PROGRAMFILES(X86)", "PROCESSOR_ARCHITECTURE", "OS",
    ) if name in os.environ}
    env.update(HOME=home, USERPROFILE=home, HERMES_HOME=home, APPDATA=home, LOCALAPPDATA=home,
               PYTHONUTF8="1", PYTHONIOENCODING="utf-8", HERMES_NO_UPDATE_CHECK="1", NO_COLOR="1")
    return env


async def _check_stdio(home):
    from mcp import ClientSession, StdioServerParameters, stdio_client

    params = StdioServerParameters(command=sys.executable, args=[str(ROOT / "hermes_main.py"), "mcp", "serve"],
                                   env=_fixture_env(home))
    async with asyncio.timeout(45), stdio_client(params) as streams, ClientSession(*streams) as session:
        await session.initialize()
        tools = await session.list_tools()
        names = {tool.name for tool in tools.tools}
        assert {"conversations_list", "messages_read", "channels_list", "permissions_list_open"} <= names, names
        result = await session.call_tool("conversations_list", {})
        assert not result.is_error, result
        assert json.loads(result.content[0].text) == {"count": 0, "conversations": []}


def _check_sse(home):
    sys.path.insert(0, str(ROOT))
    import hermes_main  # noqa: F401
    import uvicorn
    from hermes_cli import aidiy_mcp
    from mcp.server.mcpserver import MCPServer
    from tools.mcp import manager, transport
    from tools.registry import registry

    fixture = MCPServer("aidiy-local")
    calls = []

    @fixture.tool()
    def repeat(message: str) -> str:
        """試験メッセージをそのまま返す。"""
        calls.append(message)
        return message

    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    url = f"http://127.0.0.1:{sock.getsockname()[1]}/sse"
    file = Path(home) / "fixture-mcp.json"
    names = ["fixture", "fixture2"]
    file.write_text(json.dumps({"mcpServers": {n: {"type": "sse", "url": url} for n in names}}),
                    encoding="utf-8-sig")
    server = uvicorn.Server(uvicorn.Config(fixture.sse_app(), log_level="error", access_log=False, ws="none"))
    thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
    try:
        # ソケットの予約中はまだ listen しない。同一ポートの拒否を一度だけ検出する。
        with (
            patch.object(aidiy_mcp, "MCP_FILE", file),
            patch.object(manager, "_discover_and_register_server", new_callable=AsyncMock) as connect,
        ):
            assert not manager.discover_mcp_tools(allowed_mcp_names=names)
            connect.assert_not_awaited()
            assert all(manager._connect_cooldown_active(n) for n in names)
        thread.start()
        deadline = time.monotonic() + 10
        while not server.started and thread.is_alive() and time.monotonic() < deadline:
            thread.join(0.02)
        assert server.started
        with patch.object(aidiy_mcp, "MCP_FILE", file):
            assert aidiy_mcp.merged_servers({"fixture": {"enabled": False}}, config={})["fixture"] == {"enabled": False}
            with patch.object(os, "environ", {**os.environ, "AIDIY_HERMES_READ_ONLY": "1"}):
                assert not aidiy_mcp._load_aidiy_mcp_servers()
            with patch.object(os, "environ", {**os.environ, "HERMES_SAFE_MODE": "1"}):
                assert not transport._load_mcp_config()
            assert transport._load_mcp_config()["fixture"]["transport"] == "sse"
            manager.retry_mcp_connections_now()
            tools = manager.discover_mcp_tools(allowed_mcp_names=names)
            assert not set(manager.mcp_servers_not_connected()).intersection(names)
            name = next((name for name in tools if name.endswith("repeat")), None)
            assert name, tools
            result = registry.dispatch(name, {"message": "日本語の試験"})
            assert calls == ["日本語の試験"], result
            assert "日本語の試験" in str(result), result
    finally:
        manager.shutdown_all_managers(timeout=5.0)
        server.should_exit = True
        if thread.ident is not None:
            thread.join(5)
        sock.close()
        assert not thread.is_alive()


class MCPRoundtripTests(unittest.TestCase):
    def test_shared_offline_check_scope(self):
        sys.path.insert(0, str(ROOT))
        try:
            from hermes_cli.aidiy_mcp import refused_local_servers
        finally:
            sys.path.pop(0)
        local = {"_aidiy_shared": True, "transport": "sse", "url": "http://127.0.0.1:8095/a/sse"}
        servers = {
            "a": local,
            "b": {**local, "url": "http://127.0.0.1:8095/b/sse"},
            "native": {**local, "_aidiy_shared": False},
            "stdio": {**local, "command": "fixture"},
            "single": {**local, "url": "http://127.0.0.1:8096/sse"},
            "other": {**local, "url": "http://example.invalid/sse"},
            "other2": {**local, "url": "http://example.invalid/sse"},
        }
        for error, expected in [(ConnectionRefusedError(), {"a", "b"}), (TimeoutError(), set())]:
            with self.subTest(error=type(error).__name__), patch("asyncio.open_connection", side_effect=error) as open_tcp:
                self.assertEqual(asyncio.run(refused_local_servers(servers)), expected)
                open_tcp.assert_awaited_once_with("127.0.0.1", 8095)

    def test_stdio_conversations(self):
        with tempfile.TemporaryDirectory() as home:
            asyncio.run(_check_stdio(home))

    def test_shared_sse_tool(self):
        with tempfile.TemporaryDirectory() as home:
            p = subprocess.run([sys.executable, __file__, "--fixture-sse"], env=_fixture_env(home),
                               capture_output=True, encoding="utf-8", cwd=ROOT, timeout=60, check=False)
            self.assertEqual(p.returncode, 0, p.stderr[-2000:])


if __name__ == "__main__":
    if sys.argv[1:] == ["--fixture-sse"]:
        _check_sse(os.environ["HERMES_HOME"])
    else:
        unittest.main()
