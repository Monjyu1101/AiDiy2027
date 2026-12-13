# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""設定・候補照合・API送信で共用する モデル名,エフォート の解釈。"""
from functools import lru_cache
import json
from pathlib import Path

エフォート候補 = frozenset({"none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra", "persistent"})
モデル一覧パス = Path(__file__).resolve().parents[2] / "_AIDIY/aidiy_diag/aidiy_pi_models_info.json"


def _モデル一覧読込(provider):
    name = {"aidiy_gemini": "aidiy_gemini_models_info.json", "aidiy_hermes": "aidiy_hermes_models_info.json", "aidiy_codex": "aidiy_codex_models_info.json"}.get(provider, "aidiy_pi_models_info.json")
    try:
        return json.loads(モデル一覧パス.with_name(name).read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        return {}


def モデル指定分離(value):
    """auto/same と /・: を含むモデルIDを維持し、サフィックスだけ分離する。"""
    if not isinstance(value, str) or "," not in value:
        return value, None
    model, effort = value.rsplit(",", 1)
    model, effort = model.strip(), effort.strip().lower()
    effort = "none" if effort == "off" else effort
    if not model or "," in model or effort not in エフォート候補:
        raise ValueError("モデル指定は モデル名,high の形式で指定してください。")
    return model, effort


@lru_cache(maxsize=1)
def _CLIエフォート表():
    path = Path(__file__).resolve().parents[2] / "scripts/cli-effort-catalog.json"
    return json.loads(path.read_text(encoding="utf-8"))


def _モデル経路(provider, model):
    if provider in {"aidiy_hermes", "aidiy_pi", "aidiy_codex"} and "/" in model:
        return tuple(model.split("/", 1))
    return provider, model


def モデルエフォート候補(provider, value, catalog=None):
    model, _ = モデル指定分離(value)
    if not model or model.lower() in {"auto", "same"}:
        return []
    if provider == "aidiy_gemini":
        catalog = _モデル一覧読込(provider) if catalog is None else catalog
        if not isinstance(catalog, dict) or catalog.get("専用") != "aidiy_gemini":
            return []
        models, infos = catalog.get("models"), catalog.get("model_info")
        if not isinstance(models, dict) or model not in models or not isinstance(infos, dict):
            return []
        info = infos.get(model)
        levels = info.get("effort_list") if isinstance(info, dict) else None
        return [level for level in levels if isinstance(level, str) and level in {"none", "off", "minimal", "low", "medium", "high", "xhigh", "max"}] if isinstance(levels, list) else []
    route, model_id = _モデル経路(provider, model)
    if route.endswith("_cli"):
        return list(_CLIエフォート表().get(route, {}).get(model_id, ()))
    route = {"google_agy": "google_chat", "gemini": "google_chat",
             "freeai": "freeai_chat"}.get(route, route)
    try:
        if provider == "aidiy_codex" and not route.endswith("_cli") and route not in {"openai_chat", "openai_oauth", "openrt_chat", "openrt_free"}:
            return []
        if catalog is None:
            catalog = _モデル一覧読込(provider)
        entry = catalog.get(route, {})
        if model_id not in entry.get("models", {}):
            return []
        info = entry.get("model_info", {}).get(model_id, entry["models"][model_id])
        if isinstance(info, dict):
            return [level for level in info.get("effort_list", []) if level in エフォート候補]
    except (OSError, ValueError, TypeError, AttributeError):
        pass
    return []


def モデルエフォート解決(provider, value):
    """明示値優先。未指定はDiagで対応が確認できるモデルだけmediumを補う。"""
    model, effort = モデル指定分離(value)
    if effort is None:
        choices = モデルエフォート候補(provider, model)
        effort = "medium" if "medium" in choices else "high" if "high" in choices else None
    return model, effort


def モデルエフォート一覧(models):
    """既存候補だけに付加するUI用能力情報。既定値・保存値を変更しない。"""
    catalogs = {}
    result = {}
    for provider, choices in models.items():
        engine = provider if provider in {"aidiy_hermes", "aidiy_codex", "aidiy_gemini"} else "aidiy_pi"
        if engine not in catalogs:
            catalogs[engine] = _モデル一覧読込(engine)
        result[provider] = {model: モデルエフォート候補(provider, model, catalogs[engine]) for model in choices}
    return result


def CLIモデル指定正規化(provider, value):
    """外部CLIの未対応エフォートだけを除き、モデルIDはそのまま返す。"""
    model, effort = モデル指定分離(value)
    if not model or model.lower() in {"auto", "same"}:
        return model, None
    route, _ = _モデル経路(provider, model)
    if route.endswith("_cli") and effort not in モデルエフォート候補(provider, model):
        return model, None
    return model, effort


def CLIモデル引数(provider, value, *, 既定補完=True):
    """外部CLIへはモデル名と各CLI固有のエフォート引数を別々に渡す。"""
    model, requested = モデル指定分離(value)
    model, effort = CLIモデル指定正規化(provider, value)
    if requested is None and 既定補完:
        model, effort = モデルエフォート解決(provider, model)
    args = ["--model", model] if model and model.lower() not in {"auto", "same"} else []
    if effort is None:
        return args
    if provider == "aidiy_gemini" and args:
        return ["--model", f"{model},{effort}"]
    if provider == "opencode_cli":
        if not args:
            raise ValueError("OpenCode のエフォート指定にはモデル名が必要です。")
        return ["--model", f"{model}#{effort}"]
    if provider in {"codex_cli", "aidiy_codex"}:
        return args + ["-c", f'model_reasoning_effort="{effort}"']
    flag = {"copilot_cli": "--reasoning-effort", "grok_cli": "--reasoning-effort",
            "muse_cli": "--reasoning-effort", "aidiy_hermes": "--reasoning",
            "aidiy_pi": "--thinking", "claude_cli": "--effort", "agy_cli": "--effort",
            "antigravity_cli": "--effort"}.get(provider)
    if flag is None:
        raise ValueError(f"{provider} はモデル名のエフォート指定に未対応です。")
    return args + [flag, "off" if provider == "aidiy_pi" and effort == "none" else effort]
