# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""コマンド(hermes) 移植検証スクリプト

upstream `hermes-agent` の新版を `command_hermes` へ取り込んだあと、
取り込み漏れと AiDiy レイヤの再適用漏れを機械的に検出します。

手順は同じディレクトリの「再移植の進め方.md」を参照。
本家の Git 原本との全文照合は「再移植パッチ例/verify.py」で行う。

使い方::

    .venv/Scripts/python.exe _verify.py
    .venv/Scripts/python.exe _verify.py --upstream ../hermes-agent-1.1.2
    .venv/Scripts/python.exe _verify.py --full      # LLM 疎通まで行う

終了コード: 0 = 全項目 OK / 1 = NG あり
"""

import argparse
import json
import os
import tempfile
import tomllib
import subprocess
import sys
from pathlib import Path

THIS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = THIS_DIR.parent

# upstream ツリーの探索順（--upstream 未指定時）
UPSTREAM_GLOBS = ("hermes-agent-*", "hermes_agent-*")

# CLI から使う本家モジュールと配布データ。agent とルート直下の Python は AiDiy の配置を使う。
MIRRORED_DIRS = [(name, "core" if name == "agent" else name) for name in (
    "agent tools hermes_cli gateway plugins cron acp_adapter tui_gateway providers skills optional-skills "
    "locales assets scripts persistence pm terminal_backends approval speech session_rules hermes_sdk "
    "bots hermes_platform browser utils hermes_agent hermes_secret_port plugin-catalog"
).split()]
EXCLUDED_DIRS = {"ui-tui", "web", "website", "apps", "evals", "tests", "tests-js", "docker",
                 "nix", "contributors", "docs", "datagen-config-examples", "mcp-research-data"}
# Web UI と専用 API、Webapp 移行、本家の自己更新、別配布の pm のロックファイルは使わない。
EXCLUDED_UPSTREAM_PATHS = {
    "hermes_cli/dashboard_register.py",
    "hermes_cli/gateway_migrate_backends_apply.py",
    "hermes_cli/gateway_migrate_backends_browser.py",
    "hermes_cli/memory_oauth.py",
    "hermes_cli/pty_bridge.py",
    "hermes_cli/pty_session.py",
    "hermes_cli/skill_catalog/http.py",
    "hermes_cli/staged_uploads.py",
    "hermes_cli/subcommands/dashboard.py",
    "hermes_cli/subcommands/gui.py",
    "hermes_cli/subcommands/uninstall.py",
    "hermes_cli/subcommands/update.py",
    "hermes_cli/subcommands/webapp.py",
    "hermes_cli/web_routers",
    "hermes_cli/win_pty_bridge.py",
    "plugins/hermes-achievements/dashboard",
    "plugins/kanban/dashboard",
    "pm/uv.lock",
}
EXCLUDED_ROOT_PY = {"cli.py", "setup.py"}
SCRIPT_PATHS = (
    "scripts/whatsapp-bridge/",
    "scripts/discord-voice-doctor.py",
    "scripts/hermes-gateway",
    "scripts/hermes-python",
    "scripts/keystroke_diagnostic.py",
    "scripts/kill_modal.sh",
    "scripts/termux/",
    "scripts/tool_store_pins.py",
    "scripts/_activation.py",
    "scripts/activation.sh",
    "scripts/build_skills_index.py",
    "scripts/build_model_catalog.py",
)
ROOT_FILES = {"cli.py": "cli_main.py", "cli-config.yaml.example": "cli-config.yaml.example",
              "package.json": "package.json", "LICENSE": "LICENSE", "SOUL.md": "SOUL.md"}


def _in_scope(path: str) -> bool:
    if path.endswith("/AGENTS.md") or path.startswith(("hermes_cli/web_", "hermes_cli/webapp")):
        return False
    if path.startswith("scripts/"):
        return path.startswith(SCRIPT_PATHS)
    if path.startswith("assets/"):
        return path == "assets/banner.png"
    return not any(path == excluded or path.startswith(excluded + "/") for excluded in EXCLUDED_UPSTREAM_PATHS)


SKIP_PARTS = {".venv", "__pycache__", "temp", ".git", "node_modules", ".pytest_cache"}

# AiDiy レイヤの再適用チェック。ファイル → そこに必ず残っているべき目印。
AIDIY_LAYER = {
    "core/prompt_builder.py": ["AIDIY_RUNTIME_IDENTITY", "AiDiy_hermes"],
    "core/system_prompt.py": ["stable_parts.append(AIDIY_RUNTIME_IDENTITY)"],
    "hermes_cli/default_soul.py": ["AiDiy_hermes", "_UPSTREAM_DEFAULT_SOUL_MD"],
    "SOUL.md": ["AiDiy Hermes", "AiDiy development team", "aidiy_hermes"],
    "cli_main.py": [
        'sys.modules["agent"] = _agent_package',      # layout shim
        '_sys.modules.setdefault("cli"',              # cli エイリアス
        "_AIDIY_KEY_JSON",                            # AiDiy_key.json 参照
        "_AIDIY_CLI_PROVIDERS",                       # 外部 CLI provider 定義
        "_AIDIY_RESPONSE_LABEL",                      # 応答ボックスのラベル
        "_AIDIY_WELCOME_TEXT",                        # Welcome 文言
        "_OPENAI_OAUTH_SLUG",                         # OpenAI サブスク provider
        "def _dispatch_aidiy_cli_subprocess",         # 外部 CLI ディスパッチ
        "def _handle_aidiy_model_command",            # /model フック
        "def _ensure_openai_oauth_auth",              # OAuth 自動ログイン
        "def _model_picker_entry_label",              # ピッカーのタプル対応
        '_os.environ["HERMES_HOME"]',                 # HERMES_HOME 固定
        "def cli_entry",                              # argparse エントリ
        "def _resolve_aidiy_selection",               # 通常・管理 CLI 共通の選択
        "readonly._install_readonly_policy",          # --read-only の実行境界
        "class _OneShotStderrProgress",              # one-shot の stderr 進捗
        "from tools.skills_sync import sync_skills",  # バンドルスキル同期
        "from tools.mcp.manager import discover_mcp_tools",  # MCP discovery
    ],
    "hermes_main.py": [
        'sys.modules["agent"] = _agent_package',
        '_os.environ["HERMES_HOME"]',
    ],
    "base/hermes_constants.py": ["_INSTALL_ROOT = Path(__file__).resolve().parent.parent"],
    "base/hermes_bootstrap.py": ["_root = Path(__file__).resolve().parent.parent"],
    "hermes_cli/aidiy_mcp.py": ["def _load_aidiy_mcp_servers", "AiDiy_mcp.json", '"transport": "sse"',
                                "async def refused_local_servers"],
    "tools/mcp/transport.py": ["merged_servers(", "_aidiy_shared"],
    "tools/mcp/manager.py": ["await refused_local_servers("],
    "tools/toolsets.py": ["merged_servers("],
    "core/daemon_pool.py": ['getattr(self, "_create_worker_context", None)'],
    "hermes_cli/main.py": ["Node/TypeScript TUI", "_resolve_aidiy_selection"],
    "hermes_cli/auth.py": ["_shared_read_codex_tokens", "_read_grok_oauth_tokens"],
    "hermes_cli/auth_codex.py": ["device_url_with_code", "HERMES_NO_BROWSER"],
    "hermes_cli/runtime_provider.py": ["hermes_cli.aidiy_credentials"],
    "hermes_cli/aidiy_session_store.py": ["class AiDiySessionStore(SurfaceLabelReader)", "def previous_route"],
    "hermes_cli/cli_init_mixin.py": ["AiDiySessionStore()"],
    "hermes_cli/cli_agent_setup_mixin.py": ["from cli import AIAgent", "reasoning_for_model(", "AiDiySessionStore()"],
    "hermes_cli/aidiy_cli_bridge.py": ["protect(prompt, project)", "non_secret_env(", "harness_cli.py"],
    "core/chat_completion_helpers.py": ["redact_values", "redact_tool_descriptions"],
    "core/auxiliary_client.py": ["redact_values", "wire_api_key"],
    "core/agent_runtime_helpers.py": ["wire_api_key"],
    "core/codex_runtime.py": ["approval_bypass_callback=is_approval_bypass_active"],
    "prediction_main.py": ["_readonly_dispatch", "tools.builtin.files.extract"],
    "hermes_cli/banner.py": ["AiDiy branding", 'return f"AiDiy Hermes {AIDIY_DISPLAY_VERSION}"', "merged_servers("],
    "hermes_cli/_startup_fast.py": ["print(AIDIY_DISPLAY_VERSION)", 'print(f"AiDiy Hermes {AIDIY_DISPLAY_VERSION}")'],
    "hermes_cli/_parser.py": ["AiDiy Python TUI build"],
    "acp_adapter/entry.py": ["print(AIDIY_DISPLAY_VERSION)"],
    "acp_adapter/gateway_server.py": ['name="aidiy_hermes", version=__version__'],
}

# 上流の同梱対象とは別に AiDiy 側で維持する実装・資産と回帰試験。
AIDIY_OWNED = [
    "_setup.py", "_start.py", "_cleanup.py", "_verify.py",
    "hermes_main.py", "prediction_main.py", "aidiy_hermes_exec.bat", "aidiy_hermes_logo.txt",
    "assets/AiDiy_hermes.png", "assets/AiDiy_hermes.svg",
    "AGENTS.md", "NOTICE.md", "pyproject.toml", "install-stamp.json", "base/__init__.py",
    "hermes_cli/profile_model.py", "hermes_cli/aidiy_model_catalog.py", "hermes_cli/aidiy_model_preferences.py",
    "hermes_cli/aidiy_credentials.py", "hermes_cli/aidiy_security.py", "hermes_cli/aidiy_cli_bridge.py",
    "hermes_cli/aidiy_mcp.py", "hermes_cli/aidiy_mcp_catalog_picker.py", "hermes_cli/mcp_catalog.py",
    "hermes_cli/aidiy_session_store.py", "base/mcp_serve.py",
    "checks/test_mcp_roundtrip.py", "checks/test_shared_oauth.py",
    "checks/test_cli_offline.py", "checks/test_aidiy_credentials.py", "checks/test_aidiy_model_catalog.py",
    "checks/test_cli_passthrough.py", "checks/test_cli_distribution.py", "checks/test_current_model_defaults.py",
    "checks/test_gemini_tts_38.py", "checks/test_grok_oauth_rename.py", "checks/test_meta_harness_mode.py",
    "checks/test_model_effort_wire.py", "checks/test_prompt_enter.py", "checks/test_status_model_label.py",
    "checks/test_transport_body_limits.py", "checks/test_upstream_selective.py",
    "checks/test_usage_pricing_current_models.py", "checks/test_yolo_deletion.py", "checks/node-body-limits.test.mjs",
]


class C:
    OK = "\033[92m"
    NG = "\033[91m"
    WARN = "\033[93m"
    HEAD = "\033[97m"
    DIM = "\033[90m"
    END = "\033[0m"


_failures: list[str] = []
_warnings: list[str] = []


def head(msg: str) -> None:
    print(f"\n{C.HEAD}{'=' * 62}{C.END}")
    print(f"{C.HEAD}{msg}{C.END}")
    print(f"{C.HEAD}{'=' * 62}{C.END}")


def ok(msg: str) -> None:
    print(f"{C.OK}[OK]{C.END} {msg}")


def ng(msg: str) -> None:
    print(f"{C.NG}[NG]{C.END} {msg}")
    _failures.append(msg)


def warn(msg: str) -> None:
    print(f"{C.WARN}[--]{C.END} {msg}")
    _warnings.append(msg)


def info(msg: str) -> None:
    print(f"{C.DIM}     {msg}{C.END}")


# ============================================================
# 1. upstream との網羅性
# ============================================================

def _rel_files(root: Path) -> set:
    if not root.exists():
        return set()
    return {
        str(p.relative_to(root)).replace("\\", "/")
        for p in root.rglob("*")
        if p.is_file() and not any(x in p.parts for x in SKIP_PARTS)
    }


def find_upstream(explicit: str | None) -> Path | None:
    if explicit:
        p = Path(explicit).expanduser().resolve()
        return p if p.is_dir() else None
    found = []
    for pattern in UPSTREAM_GLOBS:
        found.extend(d for d in PROJECT_ROOT.glob(pattern) if d.is_dir())
    if not found:
        return None
    # バージョン番号の大きい方を優先（名前順で十分）
    return sorted(found)[-1]


def check_coverage(upstream: Path) -> None:
    head(f"1. upstream との網羅性  ({upstream.name})")

    if not (upstream / "cli.py").is_file() or not (upstream / "agent").is_dir():
        ng("比較元に cli.py または agent/ がありません")
        return
    if (upstream / ".git").exists():
        ref = subprocess.run(["git", "-C", str(upstream), "rev-parse", "HEAD"], text=True,
                             encoding="utf-8", capture_output=True, timeout=30)
        stamp = json.loads((THIS_DIR / "install-stamp.json").read_text(encoding="utf-8"))
        if ref.returncode or ref.stdout.strip() != stamp.get("commit"):
            ng("比較元のコミットが install-stamp.json と一致しません")
        else:
            ok(f"対象コミット {ref.stdout.strip()}")
    for src, dest in ROOT_FILES.items():
        if not (upstream / src).is_file() or not (THIS_DIR / dest).is_file():
            ng(f"対応ファイルが不足しています {src} → {dest}")
    for up_name, ch_name in MIRRORED_DIRS:
        u = {name for name in _rel_files(upstream / up_name) if _in_scope(f"{up_name}/{name}")}
        c = _rel_files(THIS_DIR / ch_name)
        if not u:
            ng(f"{up_name} は比較元に必要です")
            continue
        missing = u - c
        if missing:
            ng(f"{up_name} -> {ch_name}: {len(missing)}/{len(u)} 件が未移植")
            for m in sorted(missing)[:5]:
                info(f"欠: {m}")
            if len(missing) > 5:
                info(f"... 他 {len(missing) - 5} 件")
        else:
            ok(f"{up_name} -> {ch_name}: {len(u)} 件すべて移植済み")

    # ルート直下の .py -> base/
    u = {p.name for p in upstream.glob("*.py")} - EXCLUDED_ROOT_PY
    c = {p.name for p in (THIS_DIR / "base").glob("*.py")}
    missing = u - c
    if missing:
        ng(f"ルート *.py -> base/: 未移植 {sorted(missing)}")
    else:
        ok(f"ルート *.py -> base/: {len(u)} 件すべて移植済み")

    # upstream に増えた新規トップレベルディレクトリの検知
    known = {n for n, _ in MIRRORED_DIRS} | EXCLUDED_DIRS
    new_dirs = [
        d.name for d in upstream.iterdir()
        if d.is_dir() and not d.name.startswith(".") and d.name not in known and d.name not in SKIP_PARTS
    ]
    if new_dirs:
        warn(f"upstream に未分類のディレクトリ: {new_dirs}")
        info("移植要否を判断し、MIRRORED_DIRS か EXCLUDED_DIRS へ追記してください")
    else:
        ok("upstream のトップレベル構成に未分類の追加なし")


# ============================================================
# 2. AiDiy レイヤの再適用
# ============================================================

def check_aidiy_layer() -> None:
    head("2. AiDiy レイヤの再適用")

    try:
        data = json.loads((THIS_DIR / "install-stamp.json").read_text(encoding="utf-8"))
        version = tomllib.loads((THIS_DIR / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]
        if (data["baseVersion"] != version or data["displayVersion"] != version + " (2026.12.31) + AiDiy"
                or data["updateMechanism"] != "external" or len(data["commit"]) != 40):
            ng("移植元・表示版・更新方法の情報が一致しません")
        else:
            ok(f"配布版 {data['displayVersion']}")
    except (KeyError, ValueError, OSError) as exc:
        ng(f"配布元情報を読み取れません {exc}")
    for rel, markers in AIDIY_LAYER.items():
        path = THIS_DIR / rel
        if not path.is_file():
            ng(f"{rel}: ファイルが存在しない")
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        lost = [m for m in markers if m not in text]
        if lost:
            ng(f"{rel}: パッチ {len(lost)}/{len(markers)} 件が失われている")
            for m in lost:
                info(f"欠: {m}")
        else:
            ok(f"{rel}: パッチ {len(markers)} 件すべて健在")

    missing_owned = [f for f in AIDIY_OWNED if not (THIS_DIR / f).exists()]
    if missing_owned:
        ng(f"AiDiy 専用ファイルが不足: {missing_owned}")
    else:
        ok(f"AiDiy 専用ファイル {len(AIDIY_OWNED)} 件すべて存在")


# ============================================================
# 3. import 全数
# ============================================================

# POSIX 専用など、Windows で import できなくて正常なもの
IMPORT_ALLOWED_FAILURES = set()


def check_imports() -> None:
    head("3. モジュール import（全数）")

    code = r'''
import sys, importlib, warnings, json
from pathlib import Path
warnings.filterwarnings("ignore")
root = Path(__file__).resolve().parent if "__file__" in dir() else Path.cwd()
root = Path(r"%ROOT%")
sys.path.insert(0, str(root / "base")); sys.path.insert(0, str(root))
import core as _c; sys.modules["agent"] = _c
mods = []
for d, pkg in (
    ("core", "agent"), ("tools", "tools"), ("hermes_cli", "hermes_cli"),
    ("persistence", "persistence"), ("approval", "approval"), ("terminal_backends", "terminal_backends"),
    ("speech", "speech"), ("speech/synthesis", "speech.synthesis"), ("tools/mcp", "tools.mcp"),
    ("core/credential_pool", "agent.credential_pool"), ("session_rules", "session_rules"),
    ("utils", "utils"), ("hermes_agent", "hermes_agent"), ("hermes_platform", "hermes_platform"),
):
    for f in sorted((root / d).glob("*.py")):
        if f.stem not in {"__init__", "__main__"}:
            mods.append(f"{pkg}.{f.stem}")
for f in sorted((root / "base").glob("*.py")):
    if f.stem not in {"__init__", "__main__"}:
        mods.append(f.stem)
fails = {}
for m in mods:
    try:
        importlib.import_module(m)
    except BaseException as e:
        fails[m] = f"{type(e).__name__}: {e}"
print(json.dumps({"tried": len(mods), "fails": fails}))
'''.replace("%ROOT%", str(THIS_DIR))

    res = _run_python(code, timeout=900)
    if res is None:
        ng("import テストを実行できませんでした")
        return
    tried = res.get("tried", 0)
    fails = res.get("fails", {})
    unexpected = {k: v for k, v in fails.items() if k not in IMPORT_ALLOWED_FAILURES}
    if unexpected:
        ng(f"import 失敗 {len(unexpected)} 件 / {tried} モジュール")
        for m, e in list(unexpected.items())[:10]:
            info(f"{m}: {e}")
    else:
        ok(f"{tried} モジュールすべて import 可（想定内の失敗 {len(fails)} 件を除く）")


# ============================================================
# 4. ランタイム資産（スキル / MCP / ツール）
# ============================================================

def check_runtime_assets() -> None:
    head("4. ランタイム資産（スキル / MCP カタログ / ツール）")

    code = r'''
import sys, json
from pathlib import Path
root = Path(r"%ROOT%")
sys.path.insert(0, str(root / "base")); sys.path.insert(0, str(root))
import core as _c; sys.modules["agent"] = _c
out = {}
try:
    from tools.skills_sync import sync_skills
    sync_skills(quiet=True)
    from tools.skills_tool import skills_list
    out["skills"] = len(json.loads(skills_list()).get("skills") or [])
except Exception as e:
    out["skills_error"] = f"{type(e).__name__}: {e}"
try:
    from hermes_cli.mcp_catalog import list_catalog
    out["mcp_catalog"] = len(list_catalog())
except Exception as e:
    out["mcp_catalog_error"] = f"{type(e).__name__}: {e}"
try:
    from hermes_cli.aidiy_mcp import _load_aidiy_mcp_servers
    out["aidiy_mcp_servers"] = len(_load_aidiy_mcp_servers())
except Exception as e:
    out["aidiy_mcp_error"] = f"{type(e).__name__}: {e}"
try:
    from terminal_backends.local import _find_shell
    out["shell"] = _find_shell()
except Exception as e:
    out["shell_error"] = f"{type(e).__name__}: {e}"
try:
    from tools.terminal_tool import terminal_tool
    r = json.loads(terminal_tool(command="echo hermes-verify"))
    out["terminal_ok"] = r.get("exit_code") == 0 and "hermes-verify" in (r.get("output") or "")
except Exception as e:
    out["terminal_error"] = f"{type(e).__name__}: {e}"
try:
    from tools.builtin.files.tool import read_file_tool
    r = json.loads(read_file_tool("pyproject.toml", limit=3))
    out["read_file_ok"] = bool(r.get("content"))
except Exception as e:
    out["read_file_error"] = f"{type(e).__name__}: {e}"
print(json.dumps(out))
'''.replace("%ROOT%", str(THIS_DIR))

    res = _run_python(code, timeout=600)
    if res is None:
        ng("ランタイム資産チェックを実行できませんでした")
        return

    n = res.get("skills")
    (ok if n else ng)(f"スキル: {n} 件（0 なら sync_skills() の呼び出し漏れ）")
    n = res.get("mcp_catalog")
    (ok if n else ng)(f"MCP カタログ (optional-mcps): {n} 件")
    n = res.get("aidiy_mcp_servers")
    if n is None:
        ng(f"AiDiy MCP の設定取得に失敗しました {res.get('aidiy_mcp_error')}")
    else:
        (ok if n else info)(f"AiDiy MCP サーバー (AiDiy_mcp.json): {n} 件")
    shell = res.get("shell")
    (ok if shell else ng)(f"シェル: {shell or res.get('shell_error')}")
    (ok if res.get("terminal_ok") else ng)(
        f"terminal ツール: {'動作' if res.get('terminal_ok') else res.get('terminal_error', '失敗')}")
    (ok if res.get("read_file_ok") else ng)(
        f"read_file ツール: {'動作' if res.get('read_file_ok') else res.get('read_file_error', '失敗')}")


# ============================================================
# 5. CLI スモーク
# ============================================================

def check_cli(full: bool) -> None:
    head("5. CLI スモーク")
    py = _venv_python()
    if py is None:
        ng(".venv が見つかりません（_setup.py を実行してください）")
        return

    out = _run_cli(py, ["--version"], timeout=180)
    stamp = json.loads((THIS_DIR / "install-stamp.json").read_text(encoding="utf-8"))
    if out.strip() == stamp["displayVersion"]:
        ok(f"--version: {out.strip().splitlines()[-1]}")
    else:
        ng(f"--version が想定外: {out!r}")

    out = _run_cli(py, ["--ignore-user-config", "--list-tools"], timeout=300)
    if out and "Total:" in out:
        ok("--list-tools: " + [l for l in out.splitlines() if "Total:" in l][-1].strip())
    else:
        ng("--list-tools が失敗")

    if not full:
        info("LLM 疎通は --full 指定時のみ実行します")
        return

    out = _run_cli(py, ["-Q", "-z", "1+1は? 数字だけ答えて"], timeout=500)
    if out and out.strip():
        ok(f"-Q -z 単発クエリ: {out.strip().splitlines()[-1]!r}")
    else:
        ng("-Q -z 単発クエリが失敗（provider 設定 / 認証を確認）")


# ============================================================
# ヘルパー
# ============================================================

def _venv_python() -> Path | None:
    for rel in ("Scripts/python.exe", "bin/python"):
        p = THIS_DIR / ".venv" / rel
        if p.is_file():
            return p
    return None


def _isolated_env(home: str) -> dict[str, str]:
    # 検証時の DB・履歴・スキル同期は一時ホームへ。親の認証情報を引き継がない。
    env = {key: os.environ[key] for key in (
        "SYSTEMROOT", "WINDIR", "COMSPEC", "PATH", "PATHEXT", "TEMP", "TMP", "TMPDIR",
        "OS", "SYSTEMDRIVE", "USERNAME", "USER", "LANG", "LC_ALL", "TERM", "SHELL", "PROGRAMFILES",
        "PROGRAMFILES(X86)", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS",
    ) if key in os.environ}
    env.update(HOME=home, USERPROFILE=home, HERMES_HOME=str(Path(home) / ".hermes"),
               APPDATA=home, LOCALAPPDATA=home, XDG_CONFIG_HOME=home, XDG_CACHE_HOME=home,
               HERMES_NO_BROWSER="1", HERMES_NO_UPDATE_CHECK="1", HERMES_NO_TELEMETRY="1",
               PYTHONUTF8="1", PYTHONIOENCODING="utf-8", NO_COLOR="1")
    return env


def _run_python(code: str, timeout: int):
    py = _venv_python()
    if py is None:
        return None
    try:
        with tempfile.TemporaryDirectory(prefix="hermes-verify-", ignore_cleanup_errors=True) as home:
            proc = subprocess.run(
                [str(py), "-c", code], cwd=str(THIS_DIR), env=_isolated_env(home),
                capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
            )
    except Exception as exc:
        info(f"実行失敗: {exc}")
        return None
    for line in reversed((proc.stdout or "").splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                return json.loads(line)
            except Exception:
                continue
    info(f"出力を解釈できません: {(proc.stdout or proc.stderr or '')[-300:]}")
    return None


def _run_cli(py: Path, args: list, timeout: int) -> str:
    try:
        with tempfile.TemporaryDirectory(prefix="hermes-verify-", ignore_cleanup_errors=True) as home:
            proc = subprocess.run(
                [str(py), str(THIS_DIR / "cli_main.py"), *args], cwd=str(THIS_DIR),
                env=None if "-z" in args else _isolated_env(home),
                capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
            )
        return (proc.stdout or "") if proc.returncode == 0 else ""
    except Exception as exc:
        info(f"実行失敗: {exc}")
        return ""


# ============================================================
# main
# ============================================================

def main() -> int:
    parser = argparse.ArgumentParser(
        prog="_verify.py",
        description="command_hermes の upstream 移植を検証する",
    )
    parser.add_argument("--upstream", default=None,
                        help="upstream hermes-agent のパス（省略時は ../hermes-agent-* を自動検出）")
    parser.add_argument("--full", action="store_true",
                        help="LLM 疎通テストまで実行する")
    parser.add_argument("--skip-coverage", action="store_true",
                        help="upstream との網羅性比較を省く")
    args = parser.parse_args()

    print(f"{C.HEAD}command_hermes 移植検証{C.END}")
    print(f"  対象: {THIS_DIR}")

    if not (THIS_DIR / "install-stamp.json").is_file():
        ng("install-stamp.json がありません")
        return 1
    if not args.skip_coverage:
        upstream = find_upstream(args.upstream)
        if upstream is None and args.upstream:
            ng("--upstream に指定されたディレクトリがありません")
            return 1
        if upstream is None:
            warn("upstream ツリーが見つからないため網羅性比較をスキップします")
            info("--upstream <path> で明示するか、プロジェクト直下に hermes-agent-* を置いてください")
        else:
            check_coverage(upstream)

    check_aidiy_layer()
    check_imports()
    check_runtime_assets()
    check_cli(args.full)

    head("結果")
    if _failures:
        print(f"{C.NG}NG {len(_failures)} 件{C.END}")
        for f in _failures:
            print(f"  - {f}")
    if _warnings:
        print(f"{C.WARN}要確認 {len(_warnings)} 件{C.END}")
        for w in _warnings:
            print(f"  - {w}")
    if not _failures:
        print(f"{C.OK}すべての検証項目を通過しました{C.END}")
    return 1 if _failures else 0


if __name__ == "__main__":
    sys.exit(main())
