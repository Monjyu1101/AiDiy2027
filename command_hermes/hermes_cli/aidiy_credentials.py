# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""モデルの API キーは共通 JSON のみ。環境変数へ読み書きしない。"""
import json
from pathlib import Path
from urllib.parse import urlsplit

KEY_FILE = Path(__file__).resolve().parents[2] / "_config" / "AiDiy_key.json"
ALIASES = {"openai": "openai_chat", "anthropic": "claude_chat", "openrouter": "openrt_chat",
           "gemini": "google_chat", "freeai": "freeai_chat", "openai_oauth": "openai-codex",
           "openai-oauth": "openai-codex"}
KEYS = {"openai_chat": "openai_key_id", "claude_chat": "claude_key_id", "google_chat": "google_key_id",
        "freeai_chat": "freeai_key_id", "openrt_chat": "openrt_key_id", "openrt_free": "openrt_key_id",
        "ollama_chat": "ollama_key_id"}
ENV_KEYS = {"OPENAI_API_KEY": "openai_key_id", "ANTHROPIC_API_KEY": "claude_key_id",
            "GEMINI_API_KEY": "google_key_id", "GOOGLE_API_KEY": "google_key_id",
            "OPENROUTER_API_KEY": "openrt_key_id", "OLLAMA_API_KEY": "ollama_key_id"}

def read_config():
    try:
        data = json.loads(KEY_FILE.read_text(encoding="utf-8-sig"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}

def valid_key(value):
    value = value.strip() if isinstance(value, str) else ""
    return value if value and not value.startswith("<") else None

def credential_name(name):
    return name in ENV_KEYS or name.endswith(("_API_KEY", "_AUTH_TOKEN", "_ACCESS_TOKEN", "_BEARER_TOKEN"))

def configured_secret(name):
    return valid_key(read_config().get(ENV_KEYS.get(name, "")))

def wire_api_key(base_url, supplied_key):
    """SDK自身の環境変数フォールバックも防ぐ（補助モデルを含む）。"""
    host = urlsplit(base_url or "").hostname
    if host == "generativelanguage.googleapis.com":
        cfg = read_config()
        # 同一endpointのGoogle/FreeAIをSDK直前で取り違えない。
        keys = [valid_key(cfg.get(name)) for name in ("google_key_id", "freeai_key_id")]
        if not supplied_key or supplied_key not in keys:
            raise ValueError("AiDiy_key.json の選択済みGoogle/FreeAIキーを確認してください。")
        return supplied_key
    if host in {"chatgpt.com", "api.x.ai"}:
        if not supplied_key:
            raise ValueError("共有OAuthログインが必要です。")
        return supplied_key
    return api_runtime("custom", base_url, supplied_key)["api_key"]

def api_runtime(provider, base_url=None, supplied_key=None):
    """既存の内部 custom 接続も共通設定の区分へ戻して解決する。"""
    cfg = read_config()
    section = ALIASES.get(provider, provider)
    if section in {"auto", "", None}:
        section = next((name for name in ("freeai_chat", "google_chat", "openai_chat", "claude_chat", "openrt_chat")
                        if valid_key(cfg.get(KEYS[name]))), None)
        if section is None:
            raise ValueError("_config/AiDiy_key.json に API キーを設定するか、OAuth モデルを指定してください。")
    if section == "custom":
        host = urlsplit(base_url or "").hostname
        section = {"api.openai.com": "openai_chat", "api.anthropic.com": "claude_chat",
                   "openrouter.ai": "openrt_chat", "generativelanguage.googleapis.com": "google_chat",
                   "ollama.com": "ollama_chat"}.get(host)
        if section == "google_chat" and supplied_key:
            if supplied_key == valid_key(cfg.get("freeai_key_id")):
                section = "freeai_chat"
            elif supplied_key != valid_key(cfg.get("google_key_id")):
                raise ValueError("AiDiy_key.json のGoogle/FreeAIキーを確認してください。")
        if not section:
            ollama = urlsplit(str(cfg.get("ollama_host") or "http://localhost:11434"))
            target = urlsplit(base_url or "")
            if target.hostname == ollama.hostname and target.port == ollama.port:
                section = "ollama_chat"
            elif target.hostname in {"localhost", "127.0.0.1"} and target.port == int(cfg.get("PORT_LOCAL") or 8096):
                section = "local_chat"
            elif supplied_key:
                # 明示した互換endpointでも共通JSONのキーだけを使用する。
                section = next((name for name, key_name in KEYS.items()
                                if supplied_key == valid_key(cfg.get(key_name))), None)
    if section not in KEYS and section != "local_chat":
        raise ValueError("API キーは _config/AiDiy_key.json の対応区分からのみ使用できます。")
    key = valid_key(cfg.get(KEYS.get(section, "")))
    if not key and section not in {"ollama_chat", "local_chat"}:
        raise ValueError(f"AiDiy_key.json の {KEYS[section]} を設定してください。")
    urls = {"openai_chat": "https://api.openai.com/v1", "claude_chat": "https://api.anthropic.com",
            "google_chat": "https://generativelanguage.googleapis.com/v1beta/openai",
            "freeai_chat": "https://generativelanguage.googleapis.com/v1beta/openai",
            "openrt_chat": "https://openrouter.ai/api/v1", "openrt_free": "https://openrouter.ai/api/v1",
            "local_chat": f"http://localhost:{cfg.get('PORT_LOCAL') or 8096}/v1",
            "ollama_chat": "https://ollama.com/v1" if key else str(cfg.get("ollama_host") or "http://localhost:11434").rstrip("/") + "/v1"}
    runtime = "anthropic" if section == "claude_chat" else "openrouter" if section.startswith("openrt_") else "custom"
    return {"provider": runtime, "api_mode": "anthropic_messages" if section == "claude_chat" else "chat_completions",
            "base_url": str(base_url).rstrip("/") if base_url else urls[section],
            "api_key": key or "no-key-required", "source": "AiDiy_key.json",
            "requested_provider": provider}
