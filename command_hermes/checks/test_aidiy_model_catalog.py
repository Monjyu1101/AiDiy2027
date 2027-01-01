# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
"""Diag → /model のオフライン回帰。SDK・実キー・外部通信を使わない。"""
from __future__ import annotations
import ast
import importlib.util
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("aidiy_model_catalog", ROOT / "hermes_cli/aidiy_model_catalog.py")
catalog = importlib.util.module_from_spec(spec)
spec.loader.exec_module(catalog)
TREE = ast.parse((ROOT / "cli_main.py").read_text(encoding="utf-8"))


def load_picker(directory):
    names = {"_AIDIY_CODE_CATALOG_PROVIDERS", "_AIDIY_CLI_PROVIDERS",
             "_DEFAULT_OLLAMA_HOST", "_OLLAMA_CLOUD_BASE_URL", "_OLLAMA_CLOUD_SUFFIXES", "_OPENAI_BASE_URL",
             "_OPENROUTER_BASE_URL", "_GEMINI_OPENAI_BASE_URL", "_CLAUDE_BASE_URL",
             "_FREEAI_DEFAULT_MODEL", "_OPENAI_OAUTH_SLUG", "_OPENAI_OAUTH_RUNTIME_PROVIDER",
             "_OPENAI_OAUTH_FALLBACK_MODEL", "_GROK_OAUTH_SLUG", "_GROK_OAUTH_DEFAULT_MODEL"}
    functions = {"_aidiy_hermes_catalog_path", "_aidiy_code_model_labels", "_normalize_aidiy_freeai_model",
                 "_is_valid_key", "provider_entry_is_cli", "_load_aidiy_config", "_load_freeai_defaults",
                 "_load_aidiy_hermes_provider_defaults", "_model_from_display_label", "_strip_cloud_suffix", "cli_entry", "_resolve_aidiy_selection", "_parse_cli_args",
                 "_load_aidiy_hermes_defaults", "_load_openai_chat_defaults", "_openai_oauth_model_from_value", "_grok_oauth_model_from_value",
                 "_local_chat_model_from_value", "_freeai_model_from_value"}
    methods = {"_aidiy_provider_slugs", "_aidiy_runtime_provider", "_current_aidiy_provider_slug",
               "_aidiy_provider_default_model", "_get_aidiy_provider_entry", "_list_aidiy_provider_entries",
               "_apply_aidiy_provider_model", "_handle_aidiy_model_command", "_parse_aidiy_model_args",
               "_handle_model_picker_selection"}
    nodes = [n for n in TREE.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id in names for t in n.targets)
             or isinstance(n, ast.FunctionDef) and n.name in functions]
    source_class = next(n for n in TREE.body if isinstance(n, ast.ClassDef) and n.name == "HermesCLI")
    nodes.append(ast.ClassDef(name="HermesCLI", bases=[], keywords=[], decorator_list=[],
                             body=[n for n in source_class.body if isinstance(n, ast.FunctionDef) and n.name in methods]))
    ns = {"Path": Path, "json": json, "re": re,
          "_AIDIY_CONFIG_DIR": directory / "_config", "_AIDIY_KEY_JSON": directory / "_config/AiDiy_key.json",
          "_AIDIY_CHAT_PROVIDERS": catalog.CHAT_PROVIDERS,
          "_normalize_aidiy_chat_provider": catalog.normalize_chat_provider,
          "_read_aidiy_model_labels": catalog.read_model_labels,
          "_aidiy_catalog_cli_order": catalog.catalog_cli_order,
          "_cprint": lambda *a: None, "save_model_choice": lambda *a: None}
    module = ast.Module(body=[ast.ImportFrom(module="__future__", names=[ast.alias(name="annotations")], level=0), *nodes], type_ignores=[])
    exec(compile(ast.fix_missing_locations(module), str(ROOT / "cli_main.py"), "exec"), ns)
    cls = ns["HermesCLI"]
    picker = cls()
    picker._aidiy_config = {name: "fake-" + name for name in ["google_key_id", "freeai_key_id", "openrt_key_id", "openai_key_id", "claude_key_id"]}
    picker._aidiy_provider_slug = "freeai"
    picker.provider = picker.requested_provider = "custom"
    picker.api_key = picker._aidiy_config["freeai_key_id"]
    picker.base_url = ns["_GEMINI_OPENAI_BASE_URL"]
    picker.model = "gemini-3.8-flash"
    picker._app = None
    return ns, picker


class HermesModelCatalogTests(unittest.TestCase):
    def test_comma_effort_preserves_model_id_and_rejects_typo(self):
        for name in ["openai_oauth/gpt-test", "vendor/model:free", "ollama_chat/model:20b"]:
            self.assertEqual(catalog.split_model_effort(f" {name}, HIGH "), (name, "high"))
        self.assertEqual(catalog.split_model_effort("model,off"), ("model", "none"))
        for name in [None, "vendor/model:free"]:
            self.assertEqual(catalog.split_model_effort(name), (name, None))
        for name in [",high", "model,", "model,hgih", "model,low,high"]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                catalog.split_model_effort(name)

    def test_compact_picker_label(self):
        compact = catalog.compact_picker_label
        self.assertEqual(compact("copilot-cli", "a", "2026/12/09 - copilot_cli/a"), "a — 2026/12/09")
        self.assertEqual(compact("copilot-cli", "a", "2026/12/09 - a"), "a — 2026/12/09")
        self.assertEqual(compact("copilot-cli", "a", "a"), "a")
        self.assertEqual(compact("copilot-cli", "a", "2026/12/09 - 最新\nモデル"), "a — 2026/12/09 — 最新 モデル")

    def test_cli_picker_only_offers_efforts_for_exact_catalog_model(self):
        self.path.write_text(json.dumps({
            "copilot_cli": {"models": {"a": {"label": "a", "effort_list": ["low", "high"]},
                                        "same": {"label": "same", "effort_list": ["high"]}}}
        }), encoding="utf-8")
        self.assertEqual(catalog.cli_model_efforts(self.path, "copilot-cli", "a"), ("low", "high"))
        self.assertEqual(catalog.cli_model_efforts(self.path, "copilot-cli", "a-extra"), ())
        self.assertEqual(catalog.cli_model_efforts(self.path, "copilot-cli", "same"), ())
        entry = {"is_cli": True, "slug": "copilot-cli"}
        state = {"source": "aidiy", "stage": "model", "provider_data": entry,
                 "model_list": [("a", "a")], "selected": 0}
        picker = self.picker
        picker._model_picker_state = state
        picker._invalidate = lambda **kwargs: None
        picker._close_model_picker = lambda: setattr(picker, "_model_picker_state", None)
        chosen = []
        picker._apply_aidiy_provider_model = lambda *args, **kwargs: chosen.append((args, kwargs))
        picker._handle_model_picker_selection()
        self.assertEqual(state["stage"], "effort")
        self.assertEqual(state["effort_levels"], ("low", "high"))
        state["selected"] = 3
        picker._handle_model_picker_selection()
        self.assertEqual(state["stage"], "model")
        picker._handle_model_picker_selection()
        state["selected"] = 2
        picker._handle_model_picker_selection()
        self.assertEqual(chosen, [((entry, "a"), {"effort": "high"})])
        self.assertIsNone(picker._model_picker_state)

    def test_oauth_picker_applies_native_effort_and_can_reset_to_default(self):
        model = "gpt-6.2-sol"
        self.write({"openai_oauth": {
            model: {"label": "Sol", "effort_list": ["low", "high"]},
            "unknown": {"label": "Unknown", "effort_list": []},
        }})
        picker = self.picker
        entry = {"slug": "openai_oauth", "runtime_provider": "openai-codex", "auth_runtime": True}
        picker._invalidate = lambda **kwargs: None
        picker._close_model_picker = lambda: setattr(picker, "_model_picker_state", None)
        picker._ensure_openai_oauth_auth = lambda: True
        self.ns["_parse_reasoning_config"] = lambda effort: {"enabled": True, "effort": effort}

        def pick_model(model_id):
            state = {"source": "aidiy", "stage": "model", "provider_data": entry,
                     "model_list": [(model_id, model_id)], "selected": 0}
            picker._model_picker_state = state
            picker._handle_model_picker_selection()
            return state

        state = pick_model(model)
        self.assertEqual(state["stage"], "effort")
        self.assertEqual(state["effort_levels"], ("low", "high"))
        state["selected"] = 2
        picker._handle_model_picker_selection()
        self.assertEqual(picker.model, model)
        self.assertEqual(picker.provider, "openai-codex")
        self.assertIsNone(picker._aidiy_cli_effort)
        self.assertEqual(picker.reasoning_config, {"enabled": True, "effort": "high"})
        pick_model(model)
        picker._handle_model_picker_selection()
        self.assertIsNone(picker.reasoning_config)
        pick_model("unknown")
        self.assertIsNone(picker._model_picker_state)
        self.assertEqual(picker.model, "unknown")

    def test_api_picker_only_prompts_for_supported_routes_and_exact_effort_lists(self):
        choices = {
            "openai_chat": "high", "openai_oauth": "max", "claude_chat": "high",
            "gemini": "xhigh", "freeai": "minimal", "openrt_chat": "low", "openrt_free": "medium",
            "local_chat": "high", "ollama_chat": "high", "grok_oauth": "high",
        }
        self.write({route: {
            "fixture": {"label": "Model", "effort_list": [level]},
            "other": {"label": "Non-reasoning", "effort_list": []},
        } for route, level in choices.items()})
        picker = self.picker
        picker._invalidate = lambda **kwargs: None
        picker._close_model_picker = lambda: setattr(picker, "_model_picker_state", None)
        chosen = []
        picker._apply_aidiy_provider_model = lambda *args, **kwargs: chosen.append((args, kwargs))
        for route, level in choices.items():
            with self.subTest(route=route):
                entry = {"slug": route}
                supports = route not in {"local_chat", "ollama_chat", "grok_oauth"}
                for model_id in ("fixture", "other"):
                    state = {"source": "aidiy", "stage": "model", "provider_data": entry,
                             "model_list": [(model_id, model_id)], "selected": 0}
                    picker._model_picker_state = state
                    picker._handle_model_picker_selection()
                    if supports and model_id == "fixture":
                        self.assertEqual(state["effort_levels"], (level,))
                        state["selected"] = 1
                        picker._handle_model_picker_selection()
                        self.assertEqual(chosen[-1], ((entry, model_id), {"effort": level}))
                    else:
                        self.assertEqual(chosen[-1], ((entry, model_id), {}))
                    self.assertIsNone(picker._model_picker_state)

    def test_current_diag_metadata_format_is_route_scoped(self):
        self.path.write_text(json.dumps({
            "openai_chat": {"models": {"gpt": "API"}, "model_info": {
                "gpt": {"max_tokens": 1050000, "effort_list": ["low", "high"]},
                "orphan": {"max_tokens": 900000}}},
            "openai_oauth": {"models": {"gpt": "OAuth"}, "model_info": {
                "gpt": {"max_tokens": 272000, "effort_list": ["medium"]}}},
        }), encoding="utf-8")
        self.assertEqual(catalog.read_model_capabilities(self.path, "openai_chat", "gpt"), (1050000, ("low", "high")))
        self.assertEqual(catalog.read_model_capabilities(self.path, "openai_oauth", "gpt"), (272000, ("medium",)))
        self.assertEqual(catalog.read_model_capabilities(self.path, "openai_chat", "orphan"), (None, None))

    def test_model_metadata_exact_route_and_supported_config(self):
        with tempfile.TemporaryDirectory() as folder:
            filename = Path(folder) / "models.json"
            filename.write_text(json.dumps({
                "openai_oauth": {"models": {"gpt-6.2-sol": {"label": "Sol", "max_tokens": 500000, "effort_list": ["low", "max"]}}},
                "openai_chat": {"models": {"gpt-6.2-sol": {"label": "Sol", "max_tokens": 1050000}}},
            }))
            self.assertEqual(catalog.read_model_labels(filename, "openai_oauth")[0], [("Sol", "gpt-6.2-sol")])
            self.assertEqual(catalog.read_model_capabilities(filename, "openai_oauth", "gpt-6.2-sol"), (500000, ("low", "max")))
            self.assertEqual(catalog.read_model_capabilities(filename, "openai_chat", "gpt-6.2-sol"), (1050000, ()))
            self.assertEqual(catalog.read_model_capabilities(filename, "openai_oauth", "gpt-6.2-sol-other"), (None, None))
            self.assertIsNone(catalog.reasoning_for_model(filename, "openai_oauth", "gpt-6.2-sol", {"enabled": False}))
            settings = {"enabled": True, "effort": "max"}
            self.assertEqual(catalog.reasoning_for_model(filename, "openai_oauth", "gpt-6.2-sol", settings), settings)
            self.assertEqual(catalog.runtime_catalog_key("custom", "https://api.openai.com/v1"), "openai_chat")
            self.assertEqual(catalog.runtime_catalog_key("custom", "https://api.openai.com.test/v1"), "")

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.ns, self.picker = load_picker(self.directory)
        self.path = self.ns["_aidiy_hermes_catalog_path"]()
        self.path.parent.mkdir(parents=True)
        self.ns["_AIDIY_KEY_JSON"].parent.mkdir()
        self.ns["_AIDIY_KEY_JSON"].write_text(json.dumps(self.picker._aidiy_config), encoding="utf-8-sig")

    def write(self, sections):
        self.path.write_text(json.dumps({catalog.catalog_key(key): {"models": value} for key, value in sections.items()}), encoding="utf-8-sig")

    def test_all_api_providers_read_exact_ids_and_labels_without_network(self):
        sections = {key: {f"model-{i}": f"2020/01/01 - model-{i}" for i in range(75)} for key in catalog.CHAT_PROVIDERS}
        self.write(sections)
        for key in sections:
            entry = self.picker._get_aidiy_provider_entry(key, include_models=True)
            self.assertEqual(entry["models"], [(label, model) for model, label in sections[key].items()])
            self.assertEqual(entry["total_models"], 75)

    def test_slugs_read_the_chat_and_code_section_names_used_by_the_catalog_file(self):
        pairs = {"gemini": "google_chat", "freeai": "freeai_chat", "claude-code": "claude_cli", "antigravity-cli": "antigravity_cli",
                 "agy_cli": "agy_cli", "codex-cli": "codex_cli", "copilot-cli": "copilot_cli", "opencode": "opencode_cli", "grok-cli": "grok_cli", "muse-cli": "muse_cli",
                 "openrt_chat": "openrt_chat", "openrt_free": "openrt_free", "openai_chat": "openai_chat", "openai_oauth": "openai_oauth", "claude_chat": "claude_chat",
                 "grok_oauth": "grok_oauth"}
        for slug, key in pairs.items():
            self.assertEqual(catalog.catalog_key(slug), key)
        # 別名は同じ区分へ。旧スラッグ名のキー（gemini / claude-code など）はファイルにあっても読まない。
        self.assertEqual(catalog.catalog_key("openrouter"), "openrt_chat")
        self.assertEqual(catalog.catalog_key("google_chat"), "google_chat")
        self.path.write_text(json.dumps({"claude-code": {"models": {"old": "Old"}}, "claude_cli": {"models": {"same": "same", "haiku": "Haiku"}}}), encoding="utf-8-sig")
        rows = self.ns["_aidiy_code_model_labels"]("claude-code")
        self.assertEqual(rows, [("Haiku", "haiku")])
        entry = self.picker._get_aidiy_provider_entry("claude-code", True)
        self.assertEqual([model for _, model in entry["models"]], ["same", "haiku"], "same は先頭に1つだけ")

    def test_grok_oauth_lists_the_diag_grok_candidates_not_the_upstream_fixed_list(self):
        self.path.write_text(json.dumps({"grok_oauth": {"models": {"grok-4.7": "yyyy/mm/dd - grok-4.7", "grok-4.6": "yyyy/mm/dd - grok-4.6"}}}), encoding="utf-8-sig")
        rows = self.ns["_aidiy_code_model_labels"]("grok_oauth")
        self.assertEqual([model for _, model in rows], ["grok-4.7", "grok-4.6"])

    def test_generations_and_generator_approved_vision_model_preserved(self):
        ids = ["gemini-3.8-flash", "gemini-4-pro", "gemma-3", "gemma-4", "gemini-flash-latest", "image-understanding"]
        self.write({"gemini": {m: m for m in ids}})
        entry = self.picker._get_aidiy_provider_entry("gemini", True)
        self.assertEqual([m for _, m in entry["models"]], ids)

    def test_aliases_use_one_canonical_provider_and_right_protocol(self):
        for alias, canonical in [("openai", "openai_chat"), ("anthropic", "claude_chat"), ("anthropic_chat", "claude_chat"), ("openrouter", "openrt_chat"), ("openrt_chat", "openrt_chat")]:
            entry = self.picker._get_aidiy_provider_entry(alias)
            self.assertEqual(entry["slug"], canonical)
        claude = self.picker._get_aidiy_provider_entry("claude_chat")
        self.assertEqual((claude["runtime_provider"], claude["api_mode"], claude["api_key"]), ("anthropic", "anthropic_messages", "fake-claude_key_id"))
        slugs = [e["slug"] for e in self.picker._list_aidiy_provider_entries()]
        self.assertEqual(len(slugs), len(set(slugs)))
        self.assertIn("openai_chat", slugs)
        self.assertIn("claude_chat", slugs)
        self.assertNotIn("openai", slugs)
        self.assertNotIn("anthropic", slugs)

    def test_cli_picker_uses_catalog_provider_order_and_excludes_absent_providers(self):
        self.write({"grok-cli": {"same": "Keep"}, "antigravity-cli": {"same": "Legacy"},
                    "agy_cli": {"same": "Keep", "gemini-test": "Google OAuth"}})
        entries = [e for e in self.picker._list_aidiy_provider_entries() if e.get("is_cli")]
        self.assertEqual([e["slug"] for e in entries], ["grok-cli", "antigravity-cli", "agy_cli"])
        self.assertEqual(entries[-1]["models"][-1], ("Google OAuth", "gemini-test"))
        self.assertEqual(entries[-1]["api_key"], "")
        self.path.unlink()
        self.assertFalse(any(e.get("is_cli") for e in self.picker._list_aidiy_provider_entries()))

    def test_missing_empty_malformed_do_not_invent_default(self):
        for payload in [None, "{}", '{"freeai_chat":{"models":{}}}', '{"freeai_chat":{"models":[]}}', "not json", '{"freeai_chat":{"models":{"bad\\nmodel":"label"}}}']:
            if payload is None:
                self.path.unlink(missing_ok=True)
            else:
                self.path.write_text(payload, encoding="utf-8")
            entry = self.picker._get_aidiy_provider_entry("freeai", True)
            self.assertEqual(entry["models"], [])
            self.assertTrue(entry["model_list_notice"])

    def test_independent_keys_and_reloaded_catalog(self):
        self.write({"freeai": {"free-only": "Free label"}, "gemini": {"paid-only": "Paid label"}})
        free = self.picker._get_aidiy_provider_entry("freeai", True)
        gemini = self.picker._get_aidiy_provider_entry("gemini", True)
        self.assertNotEqual(free["api_key"], gemini["api_key"])
        self.assertEqual(free["models"], [("Free label", "free-only")])
        self.write({"freeai": {"new-model": "New label"}})
        self.assertEqual(self.picker._get_aidiy_provider_entry("freeai", True)["models"], [("New label", "new-model")])
        self.picker._aidiy_config.pop("freeai_key_id")
        self.assertIsNone(self.picker._get_aidiy_provider_entry("freeai", True))

    def test_freeai_default_is_carbon_but_explicit_lower_tiers_are_preserved(self):
        load = self.ns["_load_freeai_defaults"]
        self.assertEqual(load({})["model"], "gemini-4-carbon")
        self.assertEqual(load({"CHAT_FREEAI_MODEL": "gemini-3.5-flash"})["model"], "gemini-4-carbon")
        for model in ["gemini-3.8-flash", "gemini-4-neon", "gemini-4-carbon", "custom-model"]:
            with self.subTest(model=model):
                self.assertEqual(load({"CHAT_FREEAI_MODEL": model})["model"], model)
                self.assertEqual(load({"CHAT_FREEAI_MODEL": "gemini-4-carbon"}, model)["model"], model)
        ids = ["gemini-4-carbon", "gemini-4-neon", "gemini-helium", "gemini-3.8-flash", "gemini-3.8-flash-lite"]
        self.write({provider: {model: model for model in ids} for provider in ["gemini", "freeai"]})
        for provider in ["gemini", "freeai"]:
            self.assertEqual([model for _, model in self.picker._get_aidiy_provider_entry(provider, True)["models"]], ids)

    def test_startup_identity_survives_custom_and_bare_model_change(self):
        defaults = self.ns["_load_aidiy_hermes_provider_defaults"]("freeai")
        self.assertEqual(defaults["provider"], "custom")
        self.assertEqual(defaults["aidiy_provider_slug"], "freeai")
        self.picker._aidiy_provider_slug = defaults["aidiy_provider_slug"]
        self.assertTrue(self.picker._handle_aidiy_model_command("/model gemini-4-pro"))
        self.assertEqual(self.picker._aidiy_provider_slug, "freeai")
        self.assertEqual(self.picker._explicit_api_key, "fake-freeai_key_id")
        self.assertEqual(self.picker.model, "gemini-4-pro")
        self.picker._aidiy_provider_slug = None
        self.assertEqual(self.picker._current_aidiy_provider_slug(), "freeai")

    def test_startup_explicit_keys_and_api_aliases(self):
        for provider, canonical in [("openai", "openai_chat"), ("anthropic", "claude_chat"), ("freeai", "freeai")]:
            defaults = self.ns["_load_aidiy_hermes_provider_defaults"](provider, "fake-override")
            self.assertEqual(defaults["api_key"], self.picker._aidiy_config[{"openai": "openai_key_id", "anthropic": "claude_key_id", "freeai": "freeai_key_id"}[provider]])
            self.assertEqual(defaults["aidiy_provider_slug"], canonical)
        defaults = self.ns["_load_freeai_defaults"]({"freeai_key_id": "fake-free"})
        self.assertEqual(defaults["aidiy_provider_slug"], "freeai")
        main = next(n for n in TREE.body if isinstance(n, ast.FunctionDef) and n.name == "main")
        self.assertIn("aidiy_provider_slug", [a.arg for a in main.args.args])
        self.assertTrue(any(isinstance(n, ast.Assign) and any(isinstance(t, ast.Attribute) and t.attr == "_aidiy_provider_slug" for t in n.targets) for n in ast.walk(main)))
        entry = next(n for n in TREE.body if isinstance(n, ast.FunctionDef) and n.name == "cli_entry")
        main_call = next(n for n in ast.walk(entry) if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == "main")
        self.assertIn("aidiy_provider_slug", [k.arg for k in main_call.keywords])

    def test_cli_and_oauth_keep_code_ids_labels_and_same_semantics(self):
        self.write({"claude-code": {"sonnet": "Claude label", "same": "same", "auto": "auto"},
                    "opencode": {"openai/gpt-6.2-sol": "OpenCode label"},
                    "openai_oauth": {"gpt-6.2-sol": "yyyy/mm/dd - openai_oauth/gpt-6.2-sol"}})
        entry = self.picker._get_aidiy_provider_entry("claude-code", True)
        self.assertEqual(entry["models"], [("same (変更なし)", "same"), ("Claude label", "sonnet")])
        self.assertEqual(self.ns["_aidiy_code_model_labels"]("opencode"), [("OpenCode label", "openai/gpt-6.2-sol")])
        self.assertEqual(self.ns["_aidiy_code_model_labels"]("openai_oauth")[0][1], "gpt-6.2-sol")
        self.picker._apply_aidiy_provider_model(entry, "auto")
        self.assertEqual(self.picker.model, "same")
        self.assertEqual(self.picker._explicit_api_key, None)

    def test_no_legacy_fallback_to_code_models_info(self):
        # 一覧は aidiy_hermes_models_info.json だけから出す。ファイルが無いとき Code 一覧へは退避しない。
        (self.path.parent / "code_models_info.json").write_text(json.dumps({"claude_cli": {"models": {"sonnet": "Existing"}}}), encoding="utf-8")
        self.assertEqual(self.ns["_aidiy_code_model_labels"]("claude-code"), [])
        self.write({})
        self.assertEqual(self.ns["_aidiy_code_model_labels"]("claude-code"), [])

    def test_every_listed_provider_reads_only_the_file_including_ollama_local_and_oauth(self):
        self.write({"ollama_chat": {"mistral-large-3:675b": "L", "gpt-oss:20b": "S"}, "local_chat": {"google/gemma-4-E2B-it": "Local"},
                    "openai_oauth": {"gpt-6.2-sol": "O"}, "grok_oauth": {"grok-4.7": "X"}})
        self.picker._aidiy_config["ollama_host"] = "http://localhost:11434"
        for slug, expected in [("ollama_chat", ["mistral-large-3:675b", "gpt-oss:20b"]), ("local_chat", ["google/gemma-4-E2B-it"]),
                               ("openai_oauth", ["gpt-6.2-sol"]), ("grok_oauth", ["grok-4.7"])]:
            entry = self.picker._get_aidiy_provider_entry(slug, include_models=True)
            self.assertEqual([model for _, model in entry["models"]], expected, slug)
        # 候補が無いプロバイダは API を呼ばず、取得・保存の案内を出す。
        self.write({})
        entry = self.picker._get_aidiy_provider_entry("ollama_chat", include_models=True)
        self.assertEqual(entry["models"], [])
        self.assertIn("ollama_chat", entry["model_list_notice"])
        # 旧スラッグ ollama は受け付けない。
        self.assertNotIn("ollama", self.ns["_aidiy_provider_slugs"]() if callable(self.ns.get("_aidiy_provider_slugs")) else self.picker._aidiy_provider_slugs())

    def run_entry(self, provider, model="chosen-model", previous=None, *, ignore_user_config=False, reasoning=None):
        args = SimpleNamespace(**dict.fromkeys("image toolsets skills reasoning max_turns run_budget verbose gateway worktree checkpoints pass_session_id resume base_url api_key".split()))
        args.version = args.read_only = args.yolo = args.oneshot_stdin = args.compact = args.list_tools = args.list_toolsets = args.ignore_user_config = args.ignore_rules = False
        args.ignore_user_config = ignore_user_config
        args.max_tokens = args.query_file = args.source = args.continue_last = None
        args.safe_mode = False
        args.output_format = "text"
        args.cli = "chat"
        args.quiet = True
        args.oneshot = "test"
        args.query = args.prompt = None
        args.provider, args.model = provider, model
        args.reasoning = reasoning
        calls = []
        self.ns.update({"_build_arg_parser": lambda: SimpleNamespace(parse_args=lambda _: args),
                        "_PROJECT_ROOT": ROOT, "_AIDIY_PARENT_PID": 123,
                        "sys": SimpleNamespace(argv=[], path=[], stdin=io.StringIO(), stderr=io.StringIO()),
                        "_flatten_skills": lambda _: None, "main": lambda **kw: calls.append(kw),
                        "load_model_choice": lambda: previous})
        with patch.dict(sys.modules, {"tools_proc.process_lifetime": SimpleNamespace(guard_parent=lambda _: None)}):
            result = self.ns["cli_entry"]([])
        return result, calls

    def test_cli_entry_separates_effort_before_provider_resolution(self):
        code, calls = self.run_entry(None, "openai_chat/gpt-test,high")
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["model"], "gpt-test")
        self.assertEqual(calls[0]["reasoning"], "high")
        self.assertEqual(calls[0]["aidiy_provider_slug"], "openai_chat")
        code, calls = self.run_entry("openai_chat", "gpt-test,high", reasoning="low")
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["reasoning"], "low")

    def test_config_default_model_keeps_comma_effort(self):
        path = self.ns["_AIDIY_KEY_JSON"]
        settings = json.loads(path.read_text(encoding="utf-8-sig"))
        settings["CHAT_FREEAI_MODEL"] = "gemini-3.8-flash,high"
        path.write_text(json.dumps(settings), encoding="utf-8")
        code, calls = self.run_entry("freeai", None)
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["model"], "gemini-3.8-flash")
        self.assertEqual(calls[0]["reasoning"], "high")

    def test_cli_entry_forwards_original_freeai_identity_and_independent_key(self):
        code, calls = self.run_entry("freeai")
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["provider"], "custom")
        self.assertEqual(calls[0]["aidiy_provider_slug"], "freeai")
        self.assertEqual(calls[0]["api_key"], "fake-freeai_key_id")
        cfg = {"google_key_id": "fake-paid-key"}
        self.ns["_AIDIY_KEY_JSON"].write_text(json.dumps(cfg), encoding="utf-8")
        code, calls = self.run_entry("freeai")
        self.assertEqual((code, calls), (2, []))
        original_key = self.picker.api_key
        self.assertTrue(self.picker._handle_aidiy_model_command("/model new-model"))
        self.assertEqual(self.picker.api_key, original_key)
        self.assertNotEqual(self.picker.model, "new-model")

    def test_openai_chat_uses_config_key_for_startup_picker_and_prefixed_model(self):
        for provider, model in [("openai_chat", "gpt-test"), ("openai", "gpt-test"),
                                (None, "openai_chat/gpt-test"), (None, "openai_chat:gpt-test"),
                                ("openai_chat", "openai_chat/gpt-test")]:
            with self.subTest(provider=provider, model=model):
                code, calls = self.run_entry(provider, model)
                self.assertEqual(code, 0)
                self.assertEqual(calls[0]["provider"], "custom")
                self.assertEqual(calls[0]["aidiy_provider_slug"], "openai_chat")
                self.assertEqual(calls[0]["base_url"], "https://api.openai.com/v1")
                self.assertEqual(calls[0]["api_key"], "fake-openai_key_id")
                self.assertEqual(calls[0]["model"], "gpt-test")
        self.picker._apply_aidiy_provider_model(self.picker._get_aidiy_provider_entry("openai_chat"), "gpt-test")
        self.assertEqual(self.picker._explicit_api_key, "fake-openai_key_id")
        self.assertEqual(self.picker._explicit_base_url, "https://api.openai.com/v1")
        self.assertEqual(self.picker.api_mode, "chat_completions")
        cfg = {**self.picker._aidiy_config, "CODE_AIDIY_HERMES_MODEL": "openai_chat/gpt-configured"}
        self.ns["_AIDIY_KEY_JSON"].write_text(json.dumps(cfg), encoding="utf-8")
        defaults = self.ns["_load_aidiy_hermes_defaults"]()
        self.assertEqual(defaults["model"], "gpt-configured")
        self.assertEqual(defaults["api_key"], "fake-openai_key_id")

    def test_openai_chat_missing_config_key_stops_without_oauth_or_other_key(self):
        for key in [None, "", "<your-openai-key>"]:
            cfg = {"openrt_key_id": "fake-router", "ollama_key_id": "fake-ollama", "openai_key_id": key}
            self.ns["_AIDIY_KEY_JSON"].write_text(json.dumps(cfg), encoding="utf-8")
            for provider, model in [("openai_chat", "gpt-test"), (None, "openai_chat/gpt-test")]:
                code, calls = self.run_entry(provider, model)
                self.assertEqual((code, calls), (2, []))
                self.assertIn("openai_chat", self.ns["sys"].stderr.getvalue())
        oauth = self.picker._get_aidiy_provider_entry("openai_oauth")
        self.assertTrue(oauth["auth_runtime"])
        self.assertFalse(oauth.get("api_key"))

    def test_prefixed_freeai_and_saved_alias_startup(self):
        code, calls = self.run_entry(None, "freeai/gemini-4-pro")
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["model"], "gemini-4-pro")
        self.assertEqual(calls[0]["aidiy_provider_slug"], "freeai")
        self.assertEqual(calls[0]["api_key"], "fake-freeai_key_id")
        for old, canonical in [("anthropic", "claude_chat"), ("openai", "openai_chat"), ("freeai", "freeai")]:
            code, calls = self.run_entry("same", "same", {"provider": old, "model": "saved-model"})
            self.assertEqual(code, 0)
            self.assertEqual(calls[0]["aidiy_provider_slug"], canonical)
            self.assertEqual(calls[0]["model"], "saved-model")

    def test_saved_legacy_openrt_and_ollama_use_current_provider_routes(self):
        for old, current, runtime, key in [
            ("openrt", "openrt_chat", "openrouter", "fake-openrt_key_id"),
            ("ollama", "ollama_chat", "custom", "no-key-required"),
        ]:
            with self.subTest(provider=old):
                previous = {"provider": old, "model": "saved-model"}
                code, calls = self.run_entry("same", "same", previous)
                self.assertEqual(code, 0)
                self.assertEqual(calls[0]["provider"], runtime)
                self.assertEqual(calls[0]["model"], "saved-model")
                self.assertEqual(calls[0]["api_key"], key)
                expected = self.ns["_load_aidiy_hermes_provider_defaults"](current)
                self.assertEqual(calls[0]["base_url"], expected["base_url"])
                self.assertEqual(previous["provider"], old, "保存データを書き換えない")
        self.assertNotIn("ollama", self.picker._aidiy_provider_slugs())
        self.assertNotIn("openrt", self.picker._aidiy_provider_slugs())

    def test_legacy_restore_does_not_override_auto_or_ignored_settings(self):
        previous = {"provider": "openrt", "model": "saved-model"}
        for provider, model, ignore in [("auto", "auto", False),
                                         (None, None, False), ("same", "same", True)]:
            with self.subTest(provider=provider, ignore=ignore):
                code, calls = self.run_entry(provider, model, previous, ignore_user_config=ignore)
                self.assertEqual(code, 0)
                for field in ["provider", "model", "api_key", "base_url"]:
                    self.assertIsNone(calls[0][field])

    def test_ollama_default_and_prefix_are_provider_specific(self):
        cfg = {**self.picker._aidiy_config, "ollama_key_id": "fixture",
               "CHAT_OLLAMA_MODEL": "chosen:cloud", "CODE_AIDIY_HERMES_MODEL": "openai_chat/another"}
        self.ns["_AIDIY_KEY_JSON"].write_text(json.dumps(cfg), encoding="utf-8")
        for provider, model in [("ollama_chat", None), (None, "ollama_chat/chosen:cloud"),
                                ("ollama_chat", "ollama_chat/chosen:cloud")]:
            code, calls = self.run_entry(provider, model)
            self.assertEqual(code, 0)
            self.assertEqual(calls[0]["model"], "chosen")
            self.assertEqual(calls[0]["base_url"], self.ns["_OLLAMA_CLOUD_BASE_URL"])

    def test_saved_legacy_ollama_reloads_current_cloud_credentials(self):
        self.picker._aidiy_config["ollama_key_id"] = "fake-current-cloud-key"
        self.ns["_AIDIY_KEY_JSON"].write_text(json.dumps(self.picker._aidiy_config), encoding="utf-8")
        code, calls = self.run_entry("same", "same", {"provider": "ollama", "model": "saved-model"})
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["base_url"], self.ns["_OLLAMA_CLOUD_BASE_URL"])
        self.assertEqual(calls[0]["api_key"], "fake-current-cloud-key")
        self.assertEqual(calls[0]["model"], "saved-model")

    def test_anthropic_requires_common_json_key(self):
        self.ns["_AIDIY_KEY_JSON"].write_text("{}", encoding="utf-8")
        for provider in ["anthropic", "claude_chat"]:
            code, calls = self.run_entry(provider)
            self.assertEqual(code, 2)
            self.assertEqual(calls, [])

    @unittest.skipUnless(shutil.which("node"), "Node.js required for Diag integration")
    def test_generated_javascript_catalog_round_trip(self):
        module = (ROOT.parent / "frontend_diag/diag/モデル情報/hermes_info.mjs").as_uri()
        script = f'''import {{hermesModelsInfo}} from {json.dumps(module)};
const models = {{'image-understanding':'Vision', 'image-output':'Not chat', 'gemini-3.8-flash':'Older', 'gemini-4-pro':'Newer'}};
const metadata = [{{model_id:'image-understanding', モダリティ:'text+image->text'}}, {{model_id:'image-output', モダリティ:'text->image'}}];
console.log(JSON.stringify(hermesModelsInfo({{chatModels:{{google_chat:{{models}}}}, providerInfos:[{{プロバイダ:'gemini', chat:{{モデル:metadata}}}}]}})));'''
        result = subprocess.run(["node", "--input-type=module", "-e", script], capture_output=True, encoding="utf-8", check=True)
        self.path.write_text(result.stdout, encoding="utf-8")
        rows = self.picker._get_aidiy_provider_entry("gemini", True)["models"]
        self.assertEqual(rows, [("Older", "gemini-3.8-flash"), ("Newer", "gemini-4-pro")])

    def test_custom_runtime_does_not_replace_explicit_google_keys_from_pool(self):
        import hermes_main  # noqa: F401
        import importlib
        aidiy_credentials = importlib.import_module("hermes_cli.aidiy_credentials")
        from hermes_cli.runtime_provider import resolve_runtime_provider

        with patch.object(aidiy_credentials, "read_config", return_value=self.picker._aidiy_config), \
             patch("agent.credential_pool.load_pool", side_effect=AssertionError("unexpected pool lookup")):
            for provider in ["freeai", "gemini", "openai_chat"]:
                entry = self.picker._get_aidiy_provider_entry(provider)
                runtime = resolve_runtime_provider(requested=entry["runtime_provider"],
                                                   explicit_base_url=entry["base_url"],
                                                   explicit_api_key=entry["api_key"])
                self.assertEqual(runtime["api_key"], entry["api_key"])
                self.assertEqual(runtime["api_mode"], "chat_completions")
                self.assertNotIn("credential_pool", runtime)
            url = self.ns["_GEMINI_OPENAI_BASE_URL"]
            self.assertEqual(resolve_runtime_provider(requested="custom", explicit_base_url=url)["api_key"],
                             self.picker._aidiy_config["google_key_id"])
            with self.assertRaises(ValueError):
                resolve_runtime_provider(requested="custom", explicit_base_url=url, explicit_api_key="untrusted")

    def test_openrt_free_is_normal_openrouter_with_a_separate_model_list(self):
        self.write({"openrt_free": {"vendor/model:free": "Free model"}})
        entry = self.picker._get_aidiy_provider_entry("openrt_free", True)
        normal = self.picker._get_aidiy_provider_entry("openrt_chat")
        for key in ["api_key", "base_url", "runtime_provider", "api_mode"]:
            self.assertEqual(entry[key], normal[key])
        self.assertEqual(entry["models"], [("Free model", "vendor/model:free")])
        # 選択後は通常モデル。同じIDを渡し、料金証拠や無料専用の送信制限を要求しない。
        self.picker._apply_aidiy_provider_model(entry, "vendor/model:free")
        self.assertEqual(self.picker.model, "vendor/model:free")
        self.assertEqual(self.picker.provider, "openrouter")
        self.assertEqual(self.picker.api_key, "fake-openrt_key_id")
        self.picker._apply_aidiy_provider_model(entry, "vendor/manual-model")
        self.assertEqual(self.picker.model, "vendor/manual-model")
        code, calls = self.run_entry("openrt_free", "vendor/model:free")
        self.assertEqual(code, 0)
        self.assertEqual(calls[0]["provider"], "openrouter")
        self.assertEqual(calls[0]["model"], "vendor/model:free")
        self.assertEqual(calls[0]["api_key"], "fake-openrt_key_id")
        self.ns["_AIDIY_KEY_JSON"].write_text("{}", encoding="utf-8")
        code, calls = self.run_entry("openrt_free", "vendor/model:free")
        self.assertEqual(code, 2)
        self.assertEqual(calls, [], "共通JSONにキーがなければ環境変数へフォールバックしない")
        for filename in ["core/chat_completion_helpers.py", "hermes_cli/cli_agent_setup_mixin.py"]:
            self.assertNotIn("openrt_free", (ROOT / filename).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
