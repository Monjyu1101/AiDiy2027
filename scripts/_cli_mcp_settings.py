# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""セットアップと解除で同じ CLI 設定ファイル・MCP セクションを扱う。"""
import os
from pathlib import Path


def get_grok_config_path() -> Path:
    home = os.environ.get("GROK_HOME") or Path.home() / ".grok"
    return Path(home) / "config.toml"


def get_muse_config_path() -> Path:
    base = os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config"
    return Path(base) / "muse" / "settings.json"


MUSE_MCP_KEYS = ("mcpServers", "mcp_servers")


def mcp_section_key(data: dict, key: str | tuple[str, str], *, merge: bool = False) -> str:
    if isinstance(key, str):
        return key
    primary, legacy = key
    present = [name for name in key if name in data]
    if any(not isinstance(data[name], dict) for name in present):
        raise ValueError("Muse の MCP セクションは JSON オブジェクトで指定してください。")
    if len(present) < 2:
        return present[0] if present else primary
    # Muse は両方のキーがあると一件も読み込まない。競合する利用者設定は上書きしない。
    if not merge:
        raise ValueError(f"Muse の設定に {primary} と {legacy} が併存しています。")
    current, old = data[primary], data[legacy]
    if any(current[name] != old[name] for name in current.keys() & old.keys()):
        raise ValueError(f"Muse の {primary} と {legacy} に同名で異なる設定があります。")
    data[primary] = {**old, **current}
    del data[legacy]
    return primary
