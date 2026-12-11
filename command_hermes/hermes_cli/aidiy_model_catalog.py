# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
"""Diag が生成した Hermes /model 候補。通信・認証・設定への書込は行わない。"""
from __future__ import annotations

import json
from pathlib import Path
import re
from urllib.parse import urlsplit


CHAT_PROVIDERS = frozenset({"gemini", "freeai", "openrt_chat", "openrt_free", "openai_chat", "claude_chat"})
_ALIASES = {
    "openai": "openai_chat",
    "anthropic": "claude_chat",
    "anthropic_chat": "claude_chat",
    "openrouter": "openrt_chat",
    "gemini_chat": "gemini",
    "freeai_chat": "freeai",
}
# aidiy_hermes_models_info.json のキーは Chat / Code 一覧と同じ区分名。実行時のスラッグ（/model --provider）から対応づける。
_CATALOG_KEYS = {
    "gemini": "gemini_chat",
    "freeai": "freeai_chat",
    "claude-code": "claude_cli",
    "antigravity-cli": "antigravity_cli",
    "codex-cli": "codex_cli",
    "copilot-cli": "copilot_cli",
    "opencode": "opencode_cli",
    "grok-cli": "grok_cli",
    "muse-cli": "muse_cli",
}
_MODEL_ID = re.compile(r"~?[A-Za-z0-9][A-Za-z0-9._:/@+\-]{0,199}\Z")
_MAX_CATALOG_BYTES = 4 * 1024 * 1024


def normalize_chat_provider(provider: str | None) -> str:
    slug = str(provider or "").strip().lower()
    return _ALIASES.get(slug, slug)


def catalog_key(provider: str | None) -> str:
    """スラッグに対応する aidiy_hermes_models_info.json のキー。"""
    slug = normalize_chat_provider(provider)
    return _CATALOG_KEYS.get(slug, slug)


def _read_catalog(filename: Path) -> dict:
    with Path(filename).open("rb") as source:
        raw = source.read(_MAX_CATALOG_BYTES + 1)
    if len(raw) > _MAX_CATALOG_BYTES:
        raise ValueError("catalog size")
    payload = json.loads(raw.decode("utf-8-sig"))
    if not isinstance(payload, dict):
        raise ValueError("catalog root")
    return payload


_EFFORTS = frozenset({"none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"})

def split_model_effort(model: str | None) -> tuple[str | None, str | None]:
    """CLI の model,effort を分離する。モデル内の / や : はそのまま保つ。"""
    if model is None or "," not in model:
        return model, None
    name, effort = model.rsplit(",", 1)
    name, effort = name.strip(), effort.strip().lower()
    if effort == "off":
        effort = "none"
    if not name or "," in name or effort not in _EFFORTS | {"ultra"}:
        raise ValueError("--model は モデル名,high の形式で指定してください（none/minimal/low/medium/high/xhigh/max/ultra）。")
    return name, effort

def compact_picker_label(provider: str, model: str, label: str) -> str:
    """Keep the concrete model first and omit an identical description."""
    names = {model, f"{provider}/{model}", f"{catalog_key(provider)}/{model}"}
    text = " ".join(label.split())
    date = re.fullmatch(r"([0-9]{4}/[0-9]{2}/[0-9]{2}|yyyy/mm/dd)(?: - (.*))?", text)
    if date:
        release, description = date.groups()
        description = None if description in names else description
        return " — ".join(part for part in (model, release, description) if part)
    return model if not text or text in names else f"{model} — {text}"


_NATIVE_EFFORT_PROVIDERS = frozenset({
    "openai_chat", "openai_oauth", "claude_chat", "gemini_chat", "freeai_chat", "openrt_chat", "openrt_free",
})


def native_effort_picker_supported(provider: str | None) -> bool:
    """Only first-party or gateway routes with an AiDiy effort transport."""
    return catalog_key(provider) in _NATIVE_EFFORT_PROVIDERS


def picker_model_efforts(filename: Path, provider: str, model: str) -> tuple[str, ...]:
    if model.lower() in {"auto", "same"}:
        return ()
    return read_model_capabilities(filename, provider, model)[1] or ()


def cli_model_efforts(filename: Path, provider: str, model: str) -> tuple[str, ...]:
    return picker_model_efforts(filename, provider, model)


def catalog_path() -> Path:
    return Path(__file__).resolve().parents[2] / "_AIDIY" / "aidiy_diag" / "aidiy_hermes_models_info.json"

def read_model_capabilities(filename: Path, provider: str, model: str) -> tuple[int | None, tuple[str, ...] | None]:
    """Exact route lookup. None = no model metadata; () = context only."""
    try:
        section = _read_catalog(filename).get(catalog_key(provider), {})
        value = section.get("models", {}).get(model)
        label = value.get("label") if isinstance(value, dict) else value
        if not isinstance(label, str) or not label.strip():
            return None, None
        details = section.get("model_info", {})
        extra = details.get(model) if isinstance(details, dict) else None
        if isinstance(extra, dict):
            value = {**(value if isinstance(value, dict) else {}), **extra}
        elif not isinstance(value, dict):
            return None, None
        limit = value.get("max_tokens")
        route = catalog_key(provider)
        # A context-only row from a dynamically routed service does not prove
        # that the runtime has lost capabilities negotiated independently.
        efforts = value.get("effort_list", None if route in {"openrt_chat", "openrt_free", "grok_oauth"} else [])
        return (limit if type(limit) is int and 0 < limit <= 2**53 - 1 else None,
                tuple(dict.fromkeys(x for x in efforts if isinstance(x, str) and x in _EFFORTS))
                if isinstance(efforts, list) else None)
    except (OSError, AttributeError, UnicodeError, ValueError, TypeError):
        return None, None

def reasoning_for_model(filename: Path, provider: str, model: str, config: dict | None) -> dict | None:
    _, allowed = read_model_capabilities(filename, provider, model)
    if allowed is None or not isinstance(config, dict):
        return config
    selected = "none" if config.get("enabled") is False else config.get("effort")
    return None if selected is not None and selected not in allowed else config

def runtime_catalog_key(provider: str, base_url: str) -> str:
    try:
        url = urlsplit(base_url or "")
        host = url.hostname if url.scheme == "https" else None
    except ValueError:
        return ""
    if host == "api.openai.com" and provider in {"custom", "openai_chat"}:
        return "openai_chat"
    if host == "openrouter.ai" and provider in {"openrouter", "openrt_chat", "openrt_free"}:
        return "openrt_free" if provider == "openrt_free" else "openrt_chat"
    if host == "api.anthropic.com" and provider in {"anthropic", "claude_chat"}:
        return "claude_chat"
    if host == "generativelanguage.googleapis.com" and provider in {"custom", "gemini", "gemini_chat", "freeai", "freeai_chat"}:
        return "freeai_chat" if provider in {"freeai", "freeai_chat"} else "gemini_chat"
    return ""

def catalog_cli_order(filename: Path, supported) -> list[str]:
    try:
        payload = _read_catalog(filename)
    except (OSError, UnicodeError, ValueError, TypeError):
        return []
    slugs = {catalog_key(slug): slug for slug in supported}
    return [slugs[key] for key, entry in payload.items()
            if key in slugs and isinstance(entry, dict)
            and isinstance(entry.get("models"), dict) and entry["models"]]


def read_model_labels(
    filename: Path,
    provider: str,
    *,
    include_special: bool = False,
) -> tuple[list[tuple[str, str]], str]:
    """Diag の ID・表示名・順番を保持する。件数・日付・世代では絞らない。

    Chat パネルと異なり Hermes が返せない画像・音声等は Diag の生成時に除外する。
    空/破損時に未検証の既定モデルを追加して、取得成功に見せない。
    """
    key = catalog_key(provider)
    guidance = "aidiy_diag でモデル一覧を取得・保存してください。"
    try:
        section = _read_catalog(filename).get(key)
        if section is None:
            return [], f"hermes_models_info に {key} の候補がありません。{guidance}"
        if not isinstance(section, dict) or not isinstance(section.get("models"), dict):
            raise ValueError("catalog models")
        models = section["models"]
        rows = []
        excluded = 0
        for model, value in models.items():
            label = value.get("label") if isinstance(value, dict) else value
            if (not isinstance(model, str) or not _MODEL_ID.fullmatch(model)
                    or not isinstance(label, str) or not label.strip()
                    or any(ord(c) < 32 or ord(c) == 127 for c in label)):
                raise ValueError("catalog row")
            if model.lower().endswith("-900k") or (not include_special and model.lower() in {"auto", "same"}):
                excluded += 1
                continue
            rows.append((label, model))
        if not rows:
            if excluded:
                return [], "Hermes の対話で使える候補がありません。"
            return [], f"{key} のモデル一覧が空です。{guidance}"
        notice = ""  # CLI の auto/same は呼出側で従来どおり処理する。
        return rows, notice
    except FileNotFoundError:
        return [], f"hermes_models_info が未作成です。{guidance}"
    except (OSError, UnicodeError, ValueError, TypeError):
        return [], f"hermes_models_info を読み取れません。{guidance}"
