#!/usr/bin/env python3
"""
AiDiy Hermes CLI - Interactive Terminal Interface

A beautiful command-line interface for the AiDiy Hermes, inspired by Claude Code.
Features ASCII art branding, interactive REPL, toolset selection, and rich formatting.

Usage:
    python cli_main.py                          # Start interactive mode with all tools
    python cli_main.py --toolsets web,terminal  # Start with specific toolsets
    python cli_main.py --skills hermes-agent-dev,github-auth
    python cli_main.py --list-tools             # List available tools and exit
"""

# --- AiDiy layout shim -------------------------------------------------
# Upstream keeps its shared modules at the repository root and the agent
# package under ``agent/``.  This tree keeps them under ``base/`` and
# ``core/`` respectively, so register both before any upstream import runs.
import sys as _sys
import os as _os
from pathlib import Path as _Path

_AIDIY_PARENT_PID = _os.getppid()

_PROJECT_ROOT = _Path(__file__).resolve().parent
_BASE_DIR = _PROJECT_ROOT / "base"

for _module_dir in (_BASE_DIR, _PROJECT_ROOT):
    _module_dir_str = str(_module_dir)
    if _module_dir_str not in _sys.path:
        _sys.path.insert(0, _module_dir_str)

# HERMES_HOME は upstream 0.21 で Windows 既定が ~/.hermes から
# %LOCALAPPDATA%\hermes へ変わった。AiDiy はセッション / メモリ / skills を
# ~/.hermes に持っているので、そちらへ固定する。環境変数が明示されていれば
# それを尊重する（プロファイル切り替えを壊さない）。
if not _os.environ.get("HERMES_HOME", "").strip():
    _os.environ["HERMES_HOME"] = str(_Path.home() / ".hermes")


def _build_arg_parser():
    import argparse

    parser = argparse.ArgumentParser(
        prog="aidiy_hermes",
        description="AiDiy Hermes CLI",
        allow_abbrev=False,
    )
    parser.add_argument("--version", "-V", action="store_true")
    parser.add_argument("-z", "--oneshot", metavar="PROMPT", nargs="?", const="", default=None)
    parser.add_argument("--oneshot-stdin", action="store_true", default=False)
    parser.add_argument("-q", "--query", metavar="PROMPT", default=None)
    parser.add_argument("--query-file", metavar="PATH", help="UTF-8 の質問ファイル。- は標準入力")
    parser.add_argument("--format", dest="output_format", choices=("text", "stream-json"), default="text",
                        help="単発の応答形式。stream-json ではイベントごとに JSON を 1 行ずつ出力")
    parser.add_argument("--source", help="履歴に保存するセッションの呼び出し元")
    parser.add_argument("--safe-mode", action="store_true",
                        help="個人設定・ルール・プラグイン・MCP の読み込みを抑止")
    parser.add_argument("--image", default=None)
    parser.add_argument("-m", "--model", default=None, help="モデル名、または 区分/モデル名,high（エフォート）")
    parser.add_argument("--provider", default=None)
    parser.add_argument("--api-key", default=None, help=argparse.SUPPRESS)
    parser.add_argument("--base-url", default=None)
    parser.add_argument("-t", "--toolsets", default=None)
    parser.add_argument("-s", "--skills", action="append", default=None)
    parser.add_argument("--max-turns", type=int, default=None)
    parser.add_argument("--max-tokens", type=int, help="モデルの 1 回の出力トークン上限")
    parser.add_argument("--reasoning", default=None)
    parser.add_argument("--run-budget", type=float, default=None)
    resume = parser.add_mutually_exclusive_group()
    resume.add_argument("--resume", "-r", metavar="ID", help="セッション ID を指定して再開。latest は直近の対話")
    resume.add_argument("--continue", "-c", dest="continue_last", nargs="?", const=True, metavar="TITLE",
                        help="セッション名を指定して再開。省略時は直近の対話")
    parser.add_argument("--worktree", "-w", action="store_true", default=False)
    parser.add_argument("--checkpoints", action="store_true", default=False)
    parser.add_argument("--pass-session-id", action="store_true", default=False)
    parser.add_argument("--ignore-user-config", action="store_true", default=False)
    parser.add_argument("--ignore-rules", action="store_true", default=False)
    parser.add_argument("--gateway", action="store_true", default=False)
    parser.add_argument("--list-tools", action="store_true", default=False)
    parser.add_argument("--list-toolsets", action="store_true", default=False)
    parser.add_argument("-Q", "--quiet", action="store_true", default=False)
    parser.add_argument("--compact", action="store_true", default=False)
    parser.add_argument("-v", "--verbose", action="store_true", default=False)
    parser.add_argument(
        "--yolo",
        action="store_true",
        default=False,
        help="Bypass dangerous command approval prompts.",
    )
    parser.add_argument("--read-only", action="store_true", default=False,
                        help="調査・説明のみ。外部 CLI へも読み取り専用モードを引き継ぐ。")
    parser.add_argument("prompt", nargs="*")
    return parser

def _parse_cli_args(parser, argv):
    """設定ローダーやプラグインを import する前に適用する。質問本文はフラグ扱いしない。"""
    import os

    args = parser.parse_args(argv)
    if args.api_key is not None:
        parser.error("API キーは _config/AiDiy_key.json に設定してください（--api-key は使用できません）。")
    if args.max_tokens is not None and args.max_tokens < 1:
        parser.error("--max-tokens には正の整数を指定してください。")
    if args.query_file is not None:
        if args.oneshot_stdin or args.oneshot or args.query is not None or args.prompt:
            parser.error("--query-file と他の質問入力は同時に指定できません。")
        if not args.query_file:
            parser.error("--query-file にファイル名を指定してください。")
        from hermes_cli.main_query_file import _read_query_file
        _read_query_file(args)
    if args.read_only:
        if args.worktree:
            parser.error("--read-only と --worktree は併用できません。")
        from prediction_main import _prepare_environment
        _prepare_environment(os.getcwd())
        os.environ["AIDIY_HERMES_READ_ONLY"] = "1"
        args.yolo = args.checkpoints = False
        args.safe_mode = True
    if args.safe_mode:
        os.environ["HERMES_DISABLE_LAZY_INSTALLS"] = "1"
        args.ignore_user_config = args.ignore_rules = True
        os.environ["HERMES_SAFE_MODE"] = "1"
    if args.ignore_user_config:
        os.environ["HERMES_IGNORE_USER_CONFIG"] = "1"
    if args.ignore_rules:
        os.environ["HERMES_IGNORE_RULES"] = "1"
    if args.source:
        os.environ["HERMES_SESSION_SOURCE"] = args.source
        os.environ["HERMES_SESSION_SOURCE_EXPLICIT"] = "1"
    return args


if __name__ == "__main__":
    _launch_args = _parse_cli_args(_build_arg_parser(), _sys.argv[1:])


if "agent" not in _sys.modules:
    import core as _agent_package
    _sys.modules["agent"] = _agent_package

# Upstream splits parts of this module into ``hermes_cli`` mixins that import
# it back as ``cli`` (lazily, inside functions).  This file is ``cli_main`` in
# the AiDiy tree, so publish the alias for whichever name we are running under.
_sys.modules.setdefault("cli", _sys.modules[__name__])
# --- end AiDiy layout shim ---------------------------------------------

# Must be the very first import (UTF-8 stdio on Windows). Missing only mid-``hermes update``.
try:
    import hermes_bootstrap
except ModuleNotFoundError as exc:
    if exc.name != "hermes_bootstrap" and not "hermes_bootstrap".startswith(f"{exc.name}."):
        raise  # the bootstrap exists but cannot load: skipping it would skip PM activation

import logging
import os
import functools
# Tests patch shutil/time/datetime through the cli facade; siblings also resolve datetime
# lazily through it — these imports are load-bearing despite being unused in this file.
import shutil
import sys
import re
import atexit
import errno
import time
from collections import deque
from dataclasses import dataclass
from contextlib import contextmanager, suppress
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Any, Optional, Tuple
from contextlib import nullcontext, redirect_stdout
import json

logger = logging.getLogger(__name__)

os.environ["HERMES_QUIET"] = "1"  # suppress our modules' startup chatter


from agent.turn_lineage import launched_by_hermes_turn
from hermes_cli.cli_agent_setup_mixin import CLIAgentSetupMixin
from hermes_cli.cli_commands_mixin import CLICommandsMixin
from hermes_cli.cli_billing_mixin import CLIBillingMixin
from hermes_cli.cli_loops_mixin import CLILoopsMixin, preserve_slash_origin
from hermes_cli.cli_info_mixin import CLIInfoMixin
from hermes_cli.cli_terminal_mixin import CLITerminalMixin
from hermes_cli.cli_modal_mixin import CLIModalMixin
from hermes_cli.cli_stream_mixin import CLIStreamMixin
from hermes_cli.cli_stream_output import worker_output
from hermes_cli.cli_session_mixin import CLISessionMixin
from hermes_cli.cli_model_switch_mixin import CLIModelSwitchMixin
from hermes_cli.cli_voice_mixin import CLIVoiceMixin
from hermes_cli.cli_voice_realtime_mixin import CLIVoiceRealtimeMixin
from hermes_cli.cli_status_bar_mixin import CLIStatusBarMixin
from hermes_cli.cli_tui_mixin import CLITuiMixin
from hermes_cli.cli_process_notifications import CLIProcessNotificationsMixin
from hermes_cli.cli_init_mixin import CLIInitMixin
from hermes_cli.cli_tui_runtime_mixin import CLITuiRuntimeMixin
from hermes_cli.cli_backtrack import CLIBacktrackMixin
from hermes_cli.gateway_side import connection_for
from hermes_cli.mcp_picker import load_server_tools, run_mcp_picker
# Extracted clusters (mechanical split, #116911); re-exported here so `cli.<name>` stays the seam.
from hermes_cli.cli_shutdown import (
    _CLEANUP_STEPS,
    _arm_exit_watchdog,
    _emit_interrupted_session_end,
    _exit_watchdog_timeout,
    _finalize_single_query,
    _float_env,
    _flush_logging_and_stdio,
    _flush_one_shot_session_store,
    _interrupt_async_delegations,
    _invoke_interrupted_session_end,
    _notify_session_finalize,
    _notify_single_query_session_finalize,
    _oneshot_agent_and_session,
    _should_emit_cleanup_session_finalize,
    _shutdown_agent_memory_provider,
    _shutdown_cached_aux_clients,
    _shutdown_mcp_servers,
    _stop_cli_wake_word,
    _sync_process_session_id,
    _wait_for_oneshot_background_completions,
)
from hermes_cli.cli_auto_maintenance import (
    _run_state_db_auto_maintenance,
)
from hermes_cli.cli_render import (
    ChatConsole,
    _ACCENT,
    _ACCENT_ANSI_DEFAULT,
    _BOLD,
    _DA1_REPLY_RE,
    _DIM,
    _FALSE_RE,
    _LIGHT_DEFAULT_TERM_PROGRAMS,
    _LIGHT_MODE_REMAP,
    _LIGHT_MODE_REMAP_UPPER,
    _REASONING_TAGS,
    _RST,
    _STREAM_PAD,
    _STREAM_PARTIAL_PREVIEW_LEN,
    _SkinAwareAnsi,
    _TOOL_CALL_TAGS,
    _TRUE_RE,
    _WINDOWS_PATH_WITH_DOT_SEGMENT_RE,
    _accent_hex,
    _add_suspect_rows,
    _append_blank_panel_line,
    _append_panel_line,
    _assistant_content_as_text,
    _assistant_copy_text,
    _b,
    _build_compact_banner,
    _clear_output_history,
    _cli_visible_print,
    _coerce_output_history_limit,
    _cprint,
    _d,
    _detect_light_mode_uncached,
    _heal_cooked_mode_drift,
    _hex_to_ansi,
    _install_skin_light_mode_hook,
    _line_rows,
    _luminance_from_hex,
    _maybe_remap_for_light_mode,
    _output_history_lines,
    _output_history_recording,
    _output_history_rows,
    _output_tail_fitting,
    _painted_columns,
    _PaintedLine,
    _panel_box_width,
    _post_stream_transform_output,
    _prepend_note_to_message,
    _preserve_windows_dot_segments_for_markdown,
    _pt_app_is_running,
    _pt_print_ansi,
    _query_osc11_background,
    _record_output_history,
    _record_output_history_entry,
    _release_paints,
    _render_final_assistant_content,
    _rich_text_from_ansi,
    _set_chrome_floor,
    _strip_markdown_syntax,
    _strip_reasoning_tags,
    _terminal_columns,
    _terminal_reflows,
    _terminal_width_for_streaming,
    _tty_wrap,
    _wrap_panel_text,
    _wrap_panel_text_keep_ws,
)
from hermes_cli.cli_config_load import (
    _init_logging_and_display_from_config,
    _load_prefill_messages,
    _mirror_config_to_env,
    _parse_reasoning_config,
    _parse_service_tier_config,
    _resolve_prefill_messages_file,
    load_cli_config,
)
from hermes_cli.cli_terminal_input import (
    _BACKSLASH_LINE_CONTINUATION_RE,
    _DSR_CPR_ESC_RE,
    _DSR_CPR_VISIBLE_RE,
    _EXTENDED_ENTER_KEYS_SEQ,
    _IMAGE_EXTENSIONS,
    _KITTY_KEYBOARD_PUSH_SEQ,
    _MODIFY_OTHER_KEYS_SEQ,
    _SGR_MOUSE_BARE_RE,
    _SGR_MOUSE_ESC_RE,
    _SGR_MOUSE_VISIBLE_RE,
    _TERMINAL_INPUT_MODE_RESET_SEQ,
    _apply_backslash_line_continuation,
    _apply_bracketed_paste_timeout_patch,
    _bind_prompt_submit_keys,
    _build_cpr_disabled_output,
    _cli_multiline_shortcuts_enabled,
    _collect_query_images,
    _detect_file_drop,
    _disable_prompt_toolkit_cpr_warning,
    _enable_extended_enter_keys,
    _estimate_tui_input_height,
    _file_drop_result,
    _format_image_attachment_badges,
    _hermes_call_output_screen_diff,
    _is_backslash_line_continuation,
    _is_ghostty_terminal,
    _preserve_ctrl_enter_newline,
    _resolve_attachment_path,
    _select_classic_cli_pt_output,
    _should_auto_attach_clipboard_image_on_paste,
    _split_path_input,
    _status_bar_visible_from_display_config,
    _strip_leaked_terminal_responses_with_meta,
    _terminal_may_leak_cpr,
    _terminal_supports_extended_enter_keys,
    _termux_example_image_path,
)
from hermes_cli.cli_single_query import (
    _TERMINAL_PROVIDER_REASONS,
    _TRANSIENT_PROVIDER_REASONS,
    _collect_kanban_task_images,
    _configure_quiet_agent,
    _install_single_query_signal_handlers,
    _int_or,
    _interrupt_agent_for_signal,
    _route_single_query_images,
    _run_kanban_goal_loop_chat,
    _run_kanban_goal_loop_q,
    _run_quiet_single_query,
    _run_single_query_mode,
    _single_query_exit_code,
    _sync_cli_session_id_from_agent,
)

try:
    from prompt_toolkit.patch_stdout import patch_stdout
except ImportError:  # partial/broken prompt_toolkit (#96075); sole use is a `with patch_stdout():`
    from contextlib import nullcontext as patch_stdout
try:
    from prompt_toolkit.enums import EditingMode
except ImportError:  # partial prompt_toolkit stubs in tests
    EditingMode = None
from prompt_toolkit import print_formatted_text as _pt_print
from prompt_toolkit.formatted_text import ANSI as _PT_ANSI
try:
    from prompt_toolkit.cursor_shapes import CursorShape
    _STEADY_CURSOR = CursorShape.BLOCK
except (ImportError, AttributeError):
    _STEADY_CURSOR = None

try:
    from hermes_cli import pt_input_extras as _pt_extras

    _pt_extras.install_shift_enter_alias()
    _pt_extras.install_ctrl_enter_alias()
    _pt_extras.install_cmd_backspace_alias()
    _pt_extras.install_modify_other_keys_aliases()
    _pt_extras.install_keypress_data_normalization()
    _pt_extras.install_ignored_terminal_sequences()
    del _pt_extras
except Exception:
    pass
import threading
import queue
from hermes_cli._startup_fast import project_root_str


def _lazy_shim(module: str, name: str, alias: str | None = None):
    """Import ``module.name`` on first call; keeps heavy imports off startup while ``cli.<name>`` stays patchable."""
    import importlib

    def shim(*args, **kwargs):
        return getattr(importlib.import_module(module), name)(*args, **kwargs)

    shim.__name__ = shim.__qualname__ = alias or name
    return shim


def format_duration_compact(*args, **kwargs):
    seconds = float(args[0] if args else kwargs.get("seconds", 0.0))
    if seconds < 60:
        return f"{seconds:.0f}s"
    minutes = seconds / 60
    if minutes < 60:
        return f"{minutes:.0f}m"
    hours = minutes / 60
    if hours < 24:
        remaining_min = int(minutes % 60)
        return f"{int(hours)}h {remaining_min}m" if remaining_min else f"{int(hours)}h"
    days = hours / 24
    return f"{days:.1f}d"


# model id -> shortest configured alias (process-lifetime cache; config is read once).
_REVERSE_ALIAS_CACHE: dict[str, str] | None = None


def _reverse_alias_for_display(model_name: str) -> str:
    """Shortest alias for ``model_name`` from ``model_aliases:`` or ``model.aliases:``, else ``model_name``."""
    global _REVERSE_ALIAS_CACHE
    if not model_name:
        return model_name
    if _REVERSE_ALIAS_CACHE is None:
        rmap: dict[str, str] = {}

        def _put(m: str, alias: str) -> None:
            if m and (m not in rmap or len(alias) < len(rmap[m])):
                rmap[m] = alias

        try:
            from hermes_cli.config import load_config
            cfg = load_config() or {}
            ma = cfg.get("model_aliases")
            if isinstance(ma, dict):
                for alias, entry in ma.items():
                    if isinstance(entry, dict):
                        _put(str(entry.get("model", "") or "").strip(), alias)
            mdl = cfg.get("model", {}) or {}
            if isinstance(mdl, dict):
                simple = mdl.get("aliases")
                if isinstance(simple, dict):
                    for alias, val in simple.items():
                        if isinstance(val, str) and val.strip():
                            v = val.strip()
                            _put(v.split("/", 1)[1] if "/" in v else v, alias)
        except Exception:
            pass
        _REVERSE_ALIAS_CACHE = rmap
    return _REVERSE_ALIAS_CACHE.get(model_name, model_name)


def format_token_count_compact(*args, **kwargs):
    value = int(args[0] if args else kwargs.get("value", 0))
    abs_value = abs(value)
    if abs_value < 1_000:
        return str(value)

    sign = "-" if value < 0 else ""
    units = ((1_000_000_000, "B"), (1_000_000, "M"), (1_000, "K"))
    for threshold, suffix in units:
        if abs_value >= threshold:
            scaled = abs_value / threshold
            text = f"{scaled:.{2 if scaled < 10 else 1 if scaled < 100 else 0}f}"
            if "." in text:
                text = text.rstrip("0").rstrip(".")
            return f"{sign}{text}{suffix}"

    return f"{value:,}"


realign_markdown_tables = _lazy_shim("agent.markdown_tables", "realign_markdown_tables")

_COMMAND_SPINNER_FRAMES = ("⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏")


# ~/.hermes/.env first, project .env as dev fallback; user env files override stale shell exports.
from hermes_constants import get_hermes_home
from hermes_cli.env_loader import load_hermes_dotenv
from agent.i18n import t as _t

_hermes_home = get_hermes_home()
_project_env = Path(project_root_str()) / '.env'
load_hermes_dotenv(hermes_home=_hermes_home, project_env=_project_env)


CLI_CONFIG = load_cli_config()


_init_logging_and_display_from_config()

# Neuter AsyncHttpxClientWrapper.__del__ before any AsyncOpenAI client exists: it
# schedules aclose() on the running loop (prompt_toolkit's, during idle), closing
# transports bound to dead worker loops ("Event loop is closed" / "Press ENTER to
# continue..."). A meta_path finder patches ``openai._base_client`` at first import —
# eager import costs ~166ms/30MB cold, and the patch is guaranteed to land before
# instantiation. See ``agent.auxiliary_client.neuter_async_httpx_del``.
try:
    import sys as _httpx_neuter_sys
    import importlib.util as _httpx_neuter_imp_util

    class _AsyncHttpxDelNeuter:
        """Patch ``AsyncHttpxClientWrapper.__del__`` to a no-op when ``openai._base_client`` loads."""

        _armed = True

        def find_spec(self, fullname, path=None, target=None):
            if not self._armed or fullname != "openai._base_client":
                return None
            # Disarm before delegating so the recursive find_spec doesn't loop through us.
            self._armed = False
            try:
                _httpx_neuter_sys.meta_path.remove(self)
            except ValueError:
                pass
            spec = _httpx_neuter_imp_util.find_spec(fullname)
            if spec is None or spec.loader is None:
                return None
            _orig_exec = spec.loader.exec_module

            def _patched_exec(module):
                _orig_exec(module)
                try:
                    cls = getattr(module, "AsyncHttpxClientWrapper", None)
                    if cls is not None:
                        cls.__del__ = lambda self: None  # type: ignore[assignment]
                except Exception:
                    pass

            spec.loader.exec_module = _patched_exec  # type: ignore[method-assign]
            return spec

    _httpx_neuter_sys.meta_path.insert(0, _AsyncHttpxDelNeuter())
except Exception:
    pass


# Agent/tool systems load lazily: bare startup only needs the prompt.
def AIAgent(*args, **kwargs):
    from run_agent import AIAgent as _AIAgent

    return _AIAgent(*args, **kwargs)


def get_tool_definitions(*args, **kwargs):
    from hermes_cli.mcp_startup import wait_for_mcp_discovery
    from tools.schemas import get_tool_definitions as _get_tool_definitions

    wait_for_mcp_discovery()
    return _get_tool_definitions(*args, **kwargs)


validate_toolset = _lazy_shim("tools.toolsets", "validate_toolset")


_cleanup_all_terminals = _lazy_shim("tools.terminal_tool", "cleanup_all_environments", "_cleanup_all_terminals")
set_sudo_password_callback = _lazy_shim("tools.terminal_tool", "set_sudo_password_callback")
set_approval_callback = _lazy_shim("tools.terminal_tool", "set_approval_callback")
set_secret_capture_callback = _lazy_shim("tools.skills_tool", "set_secret_capture_callback")
_cleanup_all_browsers = _lazy_shim("browser.session_lifecycle", "emergency_cleanup_all_sessions", "_cleanup_all_browsers")

_cleanup_done = False  # _run_cleanup runs exactly once
_cleanup_in_progress = False
_session_end_messages: list[str] = []  # plugin on_session_finalize text awaiting the exit summary
_cli_wake_owner = None
# One-shot finalization runs before process cleanup (plugins see the boundary while the
# agent is attached); atexit cleanup must not finalize those sessions again.
_single_query_finalize_attempted_session_ids: set[str | None] = set()
# /handoff sessions belong to the gateway: finalizing them here would stamp end_reason on
# a row the gateway just reopened, making the handoff leg vanish from history.
# Session IDs that were handed off to the gateway via /handoff. The CLI process exits after a successful
# handoff, but the gateway now owns the session lifecycle — _run_cleanup must NOT call finalize_session on
# these, because doing so sets end_reason on a row the gateway just reopened and is actively writing to
# (#88234). The race made the handoff leg vanish from session history and broke session_search recall for
# the handed-off session.
_handed_off_session_ids: set[str | None] = set()
_active_agent_ref = None  # active AIAgent, for memory-provider shutdown at exit
# Set once the TUI app starts (focus reporting + mouse tracking on); gates the on-exit
# terminal reset so non-TUI one-shot runs never emit codes for modes they never enabled.
_tui_input_modes_active = False


# Set True once the TUI's prompt_toolkit app starts (which enables focus reporting + mouse tracking). Gates
# the on-exit terminal reset so non-TUI one-shot CLI runs — which also register _run_cleanup via atexit —
# don't emit escape codes for modes they never enabled (#36823).
def _mark_tui_input_modes_active() -> None:
    """Record that the TUI app started, so _run_cleanup resets input modes."""
    global _tui_input_modes_active
    _tui_input_modes_active = True


_signal_watchdog_armed = False


def _arm_exit_watchdog_on_shutdown_signal() -> None:
    """Arm the exit backstop the moment a termination signal arrives (idempotent; never raises).

    The graceful unwind has wedge points BEFORE ``_run_cleanup`` arms its own watchdog
    (main thread in a syscall, prompt_toolkit teardown never returning). Leash is 2x
    the cleanup timeout so a progressing cleanup is never cut short. Never arm at
    startup: the timer exits unconditionally.

    SIGTERM/SIGHUP establish unambiguous shutdown intent, but the graceful path from signal →
    ``agent.interrupt()`` → ``app.exit()`` / ``KeyboardInterrupt`` → ``finally`` → ``_run_cleanup`` has
    several wedge points BEFORE ``_run_cleanup`` arms the normal watchdog: a main thread parked in a syscall
    that never observes the unwind, a prompt_toolkit teardown that never returns, or an agent worker
    blocking the ``finally``. When that happens the process has NO backstop and a "dead" CLI lingers
    (observed: ``hermes --tui`` alive ~47 min at 4% CPU after terminal close — the #65998 class).
    """
    global _signal_watchdog_armed
    if _signal_watchdog_armed:
        return
    _signal_watchdog_armed = True
    base = _exit_watchdog_timeout()
    if base <= 0:
        return  # explicitly disabled
    with suppress(Exception):  # never let the backstop break signal handling
        _arm_exit_watchdog(timeout_s=base * 2, from_signal=True)


def _run_cleanup(*, notify_session_finalize: bool = True):
    """Run resource cleanup exactly once."""
    global _cleanup_done, _cleanup_in_progress
    if _cleanup_done:
        return
    _cleanup_done = True
    _cleanup_in_progress = True

    try:
        _arm_exit_watchdog()
        # Reset terminal input modes FIRST: teardown below can take seconds and a later
        # step raising must not skip the reset. No-op unless the TUI ran.
        # See #36823.
        _reset_terminal_input_modes_on_exit()

        for step, swallow in _CLEANUP_STEPS:
            with suppress(swallow):
                globals()[step]()
        if notify_session_finalize:
            cleanup_session_id = _active_agent_ref.session_id if _active_agent_ref else None
            if _should_emit_cleanup_session_finalize(cleanup_session_id):
                # Printed by _print_exit_summary, which clears the screen first.
                _session_end_messages.extend(
                    _notify_session_finalize(session_id=cleanup_session_id, platform="cli", reason="shutdown"))
        try:
            _shutdown_agent_memory_provider(_active_agent_ref)
        except Exception as e:
            logger.warning("CLI cleanup memory shutdown failed: %s", e, exc_info=True)
    finally:
        _cleanup_in_progress = False


def _reset_terminal_input_modes_on_exit() -> None:
    """Disable focus reporting + mouse tracking on TUI exit (best-effort).

    Ctrl+C / SIGTERM / crashes bypass prompt_toolkit's unwind, leaving focus events and
    mouse reports as visible text in the next shell. Writes to stdout when it is the
    terminal, else /dev/tty (the TUI may have run with stdout redirected).

    Called from ``_run_cleanup`` (atexit-registered + invoked on the normal / EOF / interrupt exit paths)
    this covers normal quit, Ctrl+C and SIGTERM/SIGHUP. ``kill -9`` is uncatchable, and the kanban worker's
    ``os._exit(0)`` path bypasses ``atexit``; neither runs this — but both are non-TTY / non-TUI, so there
    is nothing to reset there. See #36823.
    """
    global _tui_input_modes_active
    if not _tui_input_modes_active:
        return
    # Clear first so a re-armed _run_cleanup doesn't re-emit.
    _tui_input_modes_active = False
    try:
        stream = sys.stdout
        if stream is not None and stream.isatty():
            stream.write(_TERMINAL_INPUT_MODE_RESET_SEQ)
            stream.flush()
            return
    except Exception:
        pass
    with suppress(Exception), open("/dev/tty", "w", encoding="ascii") as tty:
        tty.write(_TERMINAL_INPUT_MODE_RESET_SEQ)
        tty.flush()


from hermes_cli.worktree_ops import (
    _git_quiet,
    _git_repo_root,
    _maintain_pack_health,
    _prune_stale_worktrees,
    _repo_is_shallow,
    _setup_worktree,
    _worktree_has_unpushed_commits,
    _worktree_is_dirty,
    release_lsp_clients,
)

# ============================================================================= Git Worktree Isolation
# (#652) =============================================================================
_active_worktree: Optional[dict[str, str]] = None


def _cleanup_worktree(info: dict[str, str] | None = None) -> None:
    """Remove a clean worktree and its branch on exit; preserve recoverable work."""
    global _active_worktree
    info = info or _active_worktree
    if not info:
        return

    wt_path, branch, repo_root = info["path"], info["branch"], info["repo_root"]
    if not Path(wt_path).exists():
        return
    _active_worktree = None
    from hermes_cli.worktree_exit import apply_exit_choice
    if apply_exit_choice(info, _cprint):  # an exit-question answer not applied yet (normally none)
        return

    if _worktree_is_dirty(wt_path, repo_root, timeout=10):
        # Uncommitted work: say so, and don't hint at `remove --force`, which would destroy it.
        _cprint(f"\n\033[33m{_t('cli.worktree.uncommitted_keeping', path=wt_path)}\033[0m")
        return

    if _worktree_has_unpushed_commits(wt_path, timeout=10):
        if _repo_is_shallow(repo_root):
            # Shallow boundary makes the unpushed verdict unreliable; the startup pruner reaps later.
            _cprint(f"\n\033[33m{_t('cli.worktree.shallow_clone_keeping', path=wt_path)}\033[0m")
            print(f"  {_t('cli.worktree.next_session_deepens')}")
        else:
            _cprint(f"\n\033[33m{_t('cli.worktree.unpushed_keeping', path=wt_path)}\033[0m")
            print(f"  {_t('cli.worktree.clean_up_manually', path=wt_path)}")
        return

    from hermes_cli.worktree_ops import removal_blocked
    blocked = removal_blocked(wt_path)  # an embedded repo or private ref dies with it
    if blocked:
        _cprint(f"\n\033[33m{_t('cli.worktree.kept_reason', path=wt_path, reason=blocked[1])}\033[0m")
        return

    # Release the tree's language servers while the path still exists, then unlock so `remove`
    # isn't blocked by the lock placed at creation. Fail-soft.
    release_lsp_clients(wt_path)
    _git_quiet(["worktree", "unlock", wt_path], repo_root, log="git worktree unlock failed (non-fatal)")
    _git_quiet(["worktree", "remove", wt_path, "--force"], repo_root, timeout=15, log="Failed to remove worktree")
    # `branch -D` runs the repository's reference-transaction hook under a plain environment.
    from hermes_cli._subprocess_compat import workspace_git
    if (guarded := workspace_git(repo_root)) is not None:
        _git_quiet(["branch", "-D", branch], repo_root, log=f"Failed to delete branch {branch}", env=guarded[1],
                   executable=guarded[0])
    _cprint(f"\033[32m{_t('cli.worktree.cleaned_up', path=wt_path)}\033[0m")


# Light/dark terminal detection (mirrors ui-tui/src/theme.ts detectLightMode()). Priority:
# HERMES_LIGHT/HERMES_TUI_LIGHT env, HERMES_TUI_THEME, HERMES_TUI_BACKGROUND, COLORFGBG
# (bg slot 7/15 = light), OSC 11 query, default dark. Cached so the terminal is queried once.
_LIGHT_MODE_CACHE: bool | None = None


def _detect_light_mode() -> bool:
    global _LIGHT_MODE_CACHE
    if _LIGHT_MODE_CACHE is not None:
        return _LIGHT_MODE_CACHE
    try:
        result = _detect_light_mode_uncached()
    except Exception:
        result = False
    _LIGHT_MODE_CACHE = result
    return result


_install_skin_light_mode_hook()


# Prime the light-mode cache when interactive so OSC 11 happens before prompt_toolkit owns the tty.
with suppress(Exception):
    if sys.stdin.isatty() and sys.stdout.isatty():
        _detect_light_mode()


_OUTPUT_HISTORY_ENABLED = True
_OUTPUT_HISTORY_REPLAYING = False
_OUTPUT_HISTORY_SUPPRESSED = False
_OUTPUT_HISTORY_MAX_LINES = 200
_OUTPUT_HISTORY = deque(maxlen=_OUTPUT_HISTORY_MAX_LINES)


def _configure_output_history(enabled: bool, max_lines=200) -> None:
    """Configure recent CLI output replayed after terminal redraws."""
    global _OUTPUT_HISTORY_ENABLED, _OUTPUT_HISTORY_MAX_LINES, _OUTPUT_HISTORY
    _OUTPUT_HISTORY_ENABLED = bool(enabled)
    _OUTPUT_HISTORY_MAX_LINES = _coerce_output_history_limit(max_lines)
    _OUTPUT_HISTORY = deque(maxlen=_OUTPUT_HISTORY_MAX_LINES)


@contextmanager
def _suspend_output_history():
    global _OUTPUT_HISTORY_SUPPRESSED
    old_value = _OUTPUT_HISTORY_SUPPRESSED
    _OUTPUT_HISTORY_SUPPRESSED = True
    try:
        yield
    finally:
        _OUTPUT_HISTORY_SUPPRESSED = old_value


def _replay_output_history(fit=None, output=None) -> None:
    """Repaint recent output above the prompt after a full screen clear.

    ``fit=(rows, columns, painted, top)`` replays only the newest lines whose wrapped height
    fits ``rows`` (see ``_output_tail_fitting``) — the older ones are still in scrollback
    (#95375) — from screen row ``top`` when known (``_set_chrome_floor``). ``output``: paint
    now, straight to this prompt_toolkit output, where the caller just erased the viewport and
    reset the renderer — ``run_in_terminal`` would first erase below the top row, which
    scroll-on-clear terminals (tmux) take as a clear and copy the blank screen into scrollback.
    """
    global _OUTPUT_HISTORY_REPLAYING
    if not _OUTPUT_HISTORY_ENABLED or not _OUTPUT_HISTORY:
        return
    _OUTPUT_HISTORY_REPLAYING = True
    try:
        rendered_lines = _output_history_lines()
        top = None
        if fit is not None:
            rows, columns, painted, top = fit
            rendered_lines = _output_tail_fitting(rendered_lines, rows, columns, painted)
        if rendered_lines:
            # One payload: per-line pt prints each force a sync redraw (a waterfall of old output).
            if output is None:
                _pt_print(_PT_ANSI("\n".join(rendered_lines)))
            else:
                from prompt_toolkit.renderer import print_formatted_text as _paint_formatted_text
                from prompt_toolkit.styles import Style
                _paint_formatted_text(output, _PT_ANSI("\n".join(rendered_lines) + "\n"), Style([]))
                size = output.get_size()
                if top is not None:  # the chrome's top is now this many rows down
                    top += sum(_line_rows(line, columns) for line in rendered_lines)
                    _set_chrome_floor(max(0, size.rows - top))
                    if size.columns != columns:
                        _add_suspect_rows(top + 1 - size.rows)
            width = _painted_columns() if fit is None else columns
            for line in rendered_lines:  # repainted: they wrap at today's width from now on
                if isinstance(line, _PaintedLine):
                    line.width = width
    except Exception:
        pass
    finally:
        _OUTPUT_HISTORY_REPLAYING = False


_strip_leaked_bracketed_paste_wrappers = _lazy_shim(
    "hermes_cli.input_sanitize", "strip_leaked_bracketed_paste_wrappers", "_strip_leaked_bracketed_paste_wrappers"
)


# OSC sequences (e.g. OSC-8 links): pt's ANSI parser strips the ESC but leaks the payload as text.
_OSC_ESCAPE_RE = re.compile(r"\x1b\][\s\S]*?(?:\x07|\x1b\\)")


def _looks_like_slash_command(text: str) -> bool:
    """``/help`` yes, ``/Users/x/file.md`` no: a command's first word has no further ``/``."""
    if not text or not text.startswith("/"):
        return False
    return "/" not in text.split()[0][1:]


# AiDiy model/provider configuration
# ============================================================================

# Response box / welcome branding — AiDiy always shows its own text, never the skin's.
_AIDIY_RESPONSE_LABEL = "AiDiy Hermes"
_AIDIY_WELCOME_TEXT = "Welcome to AiDiy Hermes! Type your message or /help for commands."

_AIDIY_CONFIG_DIR = _PROJECT_ROOT.parent / "_config"
from hermes_cli.aidiy_credentials import KEY_FILE as _AIDIY_KEY_JSON
from hermes_cli.aidiy_model_catalog import (
    CHAT_PROVIDERS as _AIDIY_CHAT_PROVIDERS,
    catalog_cli_order as _aidiy_catalog_cli_order,
    normalize_chat_provider as _normalize_aidiy_chat_provider,
    read_model_labels as _read_aidiy_model_labels,
)


def _aidiy_hermes_catalog_path() -> Path:
    return _AIDIY_CONFIG_DIR.parent / "_AIDIY" / "aidiy_diag" / "aidiy_hermes_models_info.json"


# aidiy_hermes_models_info.json から一覧を引く CLI / OAuth のスラッグ。キーへの変換は aidiy_model_catalog.catalog_key が行う。
_AIDIY_CODE_CATALOG_PROVIDERS = frozenset({
    "claude-code", "antigravity-cli", "agy_cli", "codex-cli", "copilot-cli", "opencode", "grok-cli", "muse-cli",
    "openai_oauth", "grok_oauth",
})


def _aidiy_code_model_labels(provider: str) -> List[Tuple[str, str]]:
    """Hermes 専用一覧（aidiy_hermes_models_info.json）を読む。未生成・破損のときは空。"""
    if provider not in _AIDIY_CODE_CATALOG_PROVIDERS:
        return []
    rows, _notice = _read_aidiy_model_labels(_aidiy_hermes_catalog_path(), provider)
    return rows


_DEFAULT_OLLAMA_HOST = "http://localhost:11434"
_OLLAMA_CLOUD_BASE_URL = "https://ollama.com/v1"
_OLLAMA_CLOUD_SUFFIXES = (":cloud", ":cloude", ":clude")


_OPENAI_BASE_URL = "https://api.openai.com/v1"
_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
_GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai"
_CLAUDE_BASE_URL = "https://api.anthropic.com"
# OpenAI サブスク（ChatGPT Plus/Pro）を OAuth で使う upstream provider。
# 資格情報は AiDiy_key.json ではなく hermes 自身の auth store が解決する。
_OPENAI_OAUTH_SLUG = "openai_oauth"
_OPENAI_OAUTH_RUNTIME_PROVIDER = "openai-codex"
_GROK_OAUTH_SLUG = "grok_oauth"
_GROK_OAUTH_DEFAULT_MODEL = "grok-4.6"
_AIDIY_INITIAL_MODEL = "openai_oauth/gpt-6.2-sol"
from hermes_cli.aidiy_model_preferences import load_model_choice, save_model_choice, model_display_name, status_model_display_name
# Codex backend が返す一覧を取れなかったときだけ使う保険。ChatGPT アカウントで
# 使えるモデルは契約プランで変わるので、基本はライブ一覧の先頭を既定にする。
_OPENAI_OAUTH_FALLBACK_MODEL = "gpt-6.2-sol"
_openai_oauth_models_cache: Optional[List[str]] = None
_FREEAI_DEFAULT_MODEL = "gemini-4-carbon"


def _normalize_aidiy_freeai_model(value: Any) -> str:
    """FreeAI の旧既定値だけ現行の既定値へ読み替える。"""
    model = str(value or _FREEAI_DEFAULT_MODEL).strip() or _FREEAI_DEFAULT_MODEL
    if model == "gemini-3.5-flash":
        return _FREEAI_DEFAULT_MODEL
    return model


def _openai_oauth_is_authenticated() -> bool:
    """OpenAI OAuth の有効な認証情報が保存されているか確認する。"""
    try:
        from hermes_cli.auth import get_codex_auth_status

        return bool((get_codex_auth_status() or {}).get("logged_in"))
    except Exception:
        return False


def _should_start_aidiy_openai_oauth(
    aidiy_slug: Any,
    requested_provider: Any,
) -> bool:
    """AiDiy OpenAI OAuth 経路の未認証起動かを判定する。"""
    slug = str(aidiy_slug or "").strip().lower()
    runtime_provider = str(requested_provider or "").strip().lower()
    return slug == _OPENAI_OAUTH_SLUG or (
        not slug and runtime_provider == _OPENAI_OAUTH_RUNTIME_PROVIDER
    )


def _should_start_aidiy_grok_oauth(
    aidiy_slug: Any,
    requested_provider: Any,
) -> bool:
    """AiDiy Grok OAuth 経路の未認証起動かを判定する。"""
    slug = str(aidiy_slug or "").strip().lower()
    runtime_provider = str(requested_provider or "").strip().lower()
    return slug == _GROK_OAUTH_SLUG or (
        not slug and runtime_provider == _GROK_OAUTH_SLUG
    )


def _grok_oauth_is_authenticated() -> bool:
    """Grok OAuth の有効な認証情報が保存されているか確認する。"""
    try:
        from hermes_cli.auth import get_grok_oauth_auth_status

        return bool((get_grok_oauth_auth_status() or {}).get("logged_in"))
    except Exception:
        return False


def _openai_oauth_access_token() -> Optional[str]:
    """hermes の auth store から Codex のアクセストークンを取り出す。

    ``resolve_codex_runtime_credentials()`` はトークンを ``api_key`` に入れて
    返す（``tokens`` を返す内部 API とは別物）。両方の形に備える。
    """
    try:
        from hermes_cli.auth import resolve_codex_runtime_credentials

        creds = resolve_codex_runtime_credentials(refresh_if_expiring=False) or {}
    except Exception:
        return None
    token = creds.get("api_key")
    if not token:
        token = (creds.get("tokens") or {}).get("access_token")
    return str(token) if token else None


def _openai_oauth_model_ids(refresh: bool = False) -> List[str]:
    """ChatGPT アカウントで実際に使えるモデル ID 一覧。

    ``gpt-5.3-codex`` のように公開 API にはあっても ChatGPT アカウントでは
    HTTP 400 になるモデルがあるため、curated fallback ではなく Codex backend の
    ライブ一覧を優先する。結果はプロセス内でキャッシュする。
    """
    global _openai_oauth_models_cache
    if _openai_oauth_models_cache is not None and not refresh:
        return _openai_oauth_models_cache
    try:
        from hermes_cli.codex_models import get_codex_model_ids

        model_ids = [m for m in get_codex_model_ids(_openai_oauth_access_token()) if m]
    except Exception:
        model_ids = []
    _openai_oauth_models_cache = model_ids
    return model_ids


def _resolve_openai_oauth_model(cfg: dict, requested: str | None = None) -> str:
    """OpenAI サブスクで使うモデルを解決する。

    優先順位: 明示指定 > ``CHAT_OPENAI_OAUTH_MODEL`` > ライブ一覧の先頭 > 保険。
    """
    explicit = str(requested or cfg.get("CHAT_OPENAI_OAUTH_MODEL") or "").strip()
    if explicit:
        if explicit.lower().endswith("-900k"):
            from agent.model_metadata import strip_codex_context_variant_suffix
            explicit = strip_codex_context_variant_suffix(explicit)
        return explicit
    model_ids = _openai_oauth_model_ids()
    return model_ids[0] if model_ids else _OPENAI_OAUTH_FALLBACK_MODEL

# External CLI providers — no API key from AiDiy_key.json; auth is handled by each CLI's own credentials.
_AIDIY_CLI_PROVIDERS = [
    {
        "slug": "claude-code",
        "name": "Claude Code (CLI)",
        "runtime_provider": "anthropic",
        "api_mode": "anthropic_messages",
        "is_cli": True,
    },
    {
        "slug": "antigravity-cli",
        "name": "Antigravity CLI",
        "runtime_provider": "anthropic",
        "api_mode": "anthropic_messages",
        "is_cli": True,
    },
    {
        "slug": "agy_cli",
        "name": "agy_cli (Google OAuth)",
        "runtime_provider": "anthropic",
        "api_mode": "anthropic_messages",
        "is_cli": True,
    },
    {
        "slug": "codex-cli",
        "name": "Codex CLI",
        "runtime_provider": "openai-codex",
        "api_mode": "codex_responses",
        "is_cli": True,
    },
    {
        "slug": "copilot-cli",
        "name": "Copilot CLI",
        "runtime_provider": "copilot-acp",
        "api_mode": "chat_completions",
        "is_cli": True,
    },
    {
        "slug": "opencode",
        "name": "OpenCode",
        "runtime_provider": "opencode-zen",
        "api_mode": "chat_completions",
        "is_cli": True,
    },
    {
        "slug": "muse-cli",
        "name": "Muse Code",
        "runtime_provider": "muse-cli",
        "api_mode": "chat_completions",
        "is_cli": True,
    },
    {
        "slug": "grok-cli",
        "name": "Grok CLI",
        "runtime_provider": "grok",
        "api_mode": "codex_responses",
        "is_cli": True,
    },
]


def _is_valid_key(api_key: str) -> bool:
    """Return True when AiDiy_key.json contains a real key, not a placeholder."""
    return isinstance(api_key, str) and bool(api_key.strip()) and not api_key.strip().startswith("<")


def provider_entry_is_cli(slug: str) -> bool:
    """Return True when the given slug refers to an external CLI provider."""
    return any(p["slug"] == (slug or "").lower() for p in _AIDIY_CLI_PROVIDERS)


def _strip_cloud_suffix(model: str) -> str:
    if not isinstance(model, str):
        return model
    name = model.strip()
    lower = name.lower()
    for suffix in _OLLAMA_CLOUD_SUFFIXES:
        if lower.endswith(suffix):
            return name[: -len(suffix)]
    return name


def _uses_ollama_cloud_model(model: str) -> bool:
    if not isinstance(model, str):
        return False
    lower = model.strip().lower()
    return any(lower.endswith(suffix) for suffix in _OLLAMA_CLOUD_SUFFIXES)


def _model_from_display_label(label: str) -> str:
    text = (label or "").strip()
    if len(text) >= 13 and text[4:5] == "/" and text[7:8] == "/" and text[10:13] == " - ":
        return text[13:].strip()
    return text


def _load_aidiy_config() -> dict:
    try:
        if _AIDIY_KEY_JSON.exists():
            with _AIDIY_KEY_JSON.open("r", encoding="utf-8-sig") as f:
                return json.load(f)
    except Exception:
        pass
    return {}


def _aidiy_term_prompt_mode(output, active: bool) -> None:
    """Tell an enclosing AiDiy Term when the interactive prompt owns input."""
    if os.environ.get("AIDIY_TERM_INPUT") == "1":
        try:
            output.write_raw(f"\x1b]133;P;AiDiyNewline={int(active)}\x07")
            output.flush()
        except (AttributeError, OSError):
            pass


def _bind_prompt_newline_keys(kb, *, multiline_shortcuts_enabled: bool) -> None:
    def insert_newline(event):
        event.current_buffer.insert_text('\n')

    # Extended Shift/Alt+Enter aliases are decoded as ESC + Enter by prompt_toolkit.
    kb.add('escape', 'enter')(insert_newline)
    if multiline_shortcuts_enabled or _preserve_ctrl_enter_newline():
        kb.add('c-j')(insert_newline)


_skill_commands = None
_skill_bundles = None


def _slash_args(cmd: str) -> str:
    """Text after the slash-command word, stripped ("" when absent)."""
    parts = cmd.split(None, 1)
    return parts[1].strip() if len(parts) > 1 else ""


def _ensure_skill_commands() -> dict:
    if _skill_commands is not None:
        return _skill_commands
    from agent.skill_commands import get_interactive_skill_commands
    return get_interactive_skill_commands()


def get_skill_commands() -> dict:
    return _ensure_skill_commands()


def _session_skill_commands(cli) -> dict:
    """Skill commands for ``cli``: on its gateway session the gateway's (its plugin skills included), so
    this process scans no plugin to list them; otherwise this process's own."""
    from hermes_cli import gateway_plugin_commands
    found = gateway_plugin_commands.skills(cli)
    return _ensure_skill_commands() if found is None else found


build_skill_invocation_message = _lazy_shim("agent.skill_commands", "build_skill_invocation_message")
revoked_command_notice = _lazy_shim("agent.skill_commands", "revoked_command_notice")
build_preloaded_skills_prompt = _lazy_shim("agent.skill_commands", "build_preloaded_skills_prompt")


def get_skill_bundles() -> dict:
    global _skill_bundles
    if _skill_bundles is None:
        from agent.skill_bundles import get_skill_bundles as _impl

        _skill_bundles = _impl()
    return _skill_bundles


build_bundle_invocation_message = _lazy_shim("agent.skill_bundles", "build_bundle_invocation_message")


def _get_plugin_cmd_handler_names() -> set:
    """Return plugin command names (without slash prefix) for dispatch matching."""
    try:
        from hermes_cli.plugins import get_plugin_commands
        return set(get_plugin_commands().keys())
    except Exception:
        return set()


def _parse_skills_argument(skills: str | list[str] | tuple[str, ...] | None) -> list[str]:
    """Normalize a CLI skills flag into a deduplicated list of skill identifiers."""
    if not skills:
        return []
    raw_values = [str(item) for item in skills if item is not None] if isinstance(skills, (list, tuple)) else [str(skills)]
    parts = (p.strip() for raw in raw_values for p in raw.split(","))
    return list(dict.fromkeys(p for p in parts if p))


def save_config_value(key_path: str, value: any) -> bool:
    """Persist dot-separated ``key_path`` = value into HERMES_HOME/config.yaml; True on success.

    Never the repo's cli-config.yaml: no config reader loads it, so the value would vanish.
    """
    from hermes_cli.config_backend import ConfigIgnoredError
    from hermes_cli.config_store import ConfigStore

    store = ConfigStore.active()
    try:
        if value is None:
            store.unset_key(key_path)
        else:
            store.set_key(key_path, value)
        return True
    except ConfigIgnoredError as e:
        print(f"  {e}")
        return False
    except Exception as e:
        logger.error("Failed to save config: %s", e)
        return False


def _normalize_moa_model(model: Optional[str]) -> tuple[Optional[str], Optional[str]]:
    """``moa:<preset>`` -> ``("moa", preset)`` (same routing as ``/moa``); anything else -> ``(None, model)``.

    Returns ``("moa", "<preset>")`` when *model* selects the MoA virtual provider, otherwise ``(None,
    model)`` unchanged. This gives non-interactive ``hermes chat -Q -m moa:<preset>`` the same routing the
    interactive ``/moa`` command and the model picker already use: ``resolve_runtime_provider`` handles
    ``requested_provider == "moa"`` and ``agent_init`` builds the MoAClient off ``provider == "moa"``.
    Without this the raw ``moa:<preset>`` string is sent to the real provider and rejected with a 401/400
    "model not supported" (#56828).
    """
    if isinstance(model, str) and model.strip().lower().startswith("moa:"):
        preset = model.strip().split(":", 1)[1].strip()
        if preset:
            return "moa", preset
    return None, model

_split_model_config_default = _lazy_shim("hermes_cli.config", "split_model_config_default", "_split_model_config_default")


class _VoiceInputMessage:
    """Sentinel for voice-transcribed input so the concise voice prefix never applies to typed text.

    Distinguishes STT output from manually typed text while voice mode is active, so the
    concise-voice-response prefix is applied only to messages that actually came from the microphone
    (#65827).
    """

    __slots__ = ("text",)

    def __init__(self, text: str):
        self.text = text

    def __str__(self) -> str:
        return self.text


class _SeededQueryMessage:
    """Sentinel for a ``-q`` prompt seeded into an interactive session; treated LITERALLY (no slash/!/file-drop)."""

    __slots__ = ("admission_id", "images", "text")

    def __init__(self, text: str, images=None, admission_id=None):
        self.text = text or ""
        self.images = list(images or [])
        # A ``/queue`` admission the gateway is running (#134889 N5): ``run_conversation`` pumps that
        # admission by this id, never by comparing the (sanitized) text.
        self.admission_id = admission_id

    def __str__(self) -> str:
        return self.text


class _LeftoverSteerMessage(_SeededQueryMessage):
    """A /steer the turn finished before absorbing, sent as the next turn as LITERAL text: a leading
    ``/`` or ``!`` is still the user's words, never a command, and a bare number never picks a /resume entry."""

    __slots__ = ()


def _should_seed_interactive(query, image, quiet: bool, oneshot: bool) -> bool:
    """``-q`` seeds an interactive session only on a real TTY without ``--oneshot``/``-Q`` (automation answers and exits).
    A ``-q`` a Hermes turn ran stays single-query even under a pty: its turn is that turn's request."""
    if not (query or image) or oneshot or quiet or launched_by_hermes_turn():
        return False
    try:
        return bool(sys.stdin.isatty() and sys.stdout.isatty())
    except Exception:
        return False


@dataclass
class _ChatTurn:
    """Per-turn state shared by the ``chat()`` phases and the agent worker thread.

    ``result`` is written by the worker and read after the join; ``tts_normal_exit`` is
    set only when the TTS worker drained on its own so the last sentence is never cut.
    """

    result: Optional[dict] = None
    mute_notification_reply: bool = False
    use_streaming_tts: bool = False
    box_opened: bool = False
    thinking_started: bool = False
    text_queue: Optional[queue.Queue] = None
    tts_thread: Optional[threading.Thread] = None
    stream_callback: Optional[Any] = None
    stop_event: Optional[threading.Event] = None
    tts_normal_exit: bool = False
    voice_input: bool = False
    # The submitted user message — a realtime supervisor consult is matched by it.
    message: Any = None
from hermes_cli.cli_chat_turn_mixin import CLIChatTurnMixin


_PASTE_REF_RE = re.compile(r'\[Pasted text #\d+: \d+ lines \u2192 (.+?)\]')


class HermesCLI(CLIBacktrackMixin, CLIInitMixin, CLITuiRuntimeMixin, CLIProcessNotificationsMixin, CLIAgentSetupMixin, CLICommandsMixin, CLIBillingMixin, CLITuiMixin, CLIStatusBarMixin, CLIVoiceMixin, CLIVoiceRealtimeMixin, CLIModelSwitchMixin, CLISessionMixin, CLIStreamMixin, CLIModalMixin, CLITerminalMixin, CLIInfoMixin, CLILoopsMixin, CLIChatTurnMixin):
    """Interactive REPL for the Hermes Agent."""

    # Seeded -q first message (see _should_seed_interactive); run() re-creates
    # _pending_input, so it is enqueued only after the fresh queue exists.
    _seeded_first_message: Optional[_SeededQueryMessage] = None
    # Inspection surfaces (banner, /tools, status line) read this on partially built instances too.
    disabled_toolsets: Optional[list[str]] = None

    def __init__(
        self,
        model: str | None = None,
        toolsets: list[str] | None = None,
        provider: str | None = None,
        reasoning: str | None = None,
        api_key: str | None = None,
        base_url: str | None = None,
        max_turns: int | None = None,
        run_budget: float | None = None,
        verbose: Optional[bool] = None,
        compact: bool = False,
        resume: str | None = None,
        checkpoints: bool = False,
        pass_session_id: bool = False,
        ignore_rules: bool = False,
    ):
        """CLI args win over config; ``reasoning`` is per-run only; ``resume`` restores history from SQLite."""
        self._aidiy_config = _load_aidiy_config()
        self._aidiy_remember_model_selection = True
        self._aidiy_provider_slug: Optional[str] = None
        self._aidiy_cli_session_started = {}
        self._init_display_options(verbose, compact)
        self._init_model_routing(model, toolsets, provider, reasoning, api_key, base_url, max_turns, run_budget,
                                 checkpoints, pass_session_id, ignore_rules)
        self._init_runtime_state(resume)


    def _get_status_model_label(self, agent, configured_model):
        # Runtime is "custom" for both API and CLI, so prefer the AiDiy slug.
        provider = self._current_aidiy_provider_slug()
        if getattr(agent, "_fallback_activated", False):
            provider = getattr(agent, "provider", None) or provider
        return status_model_display_name(configured_model, provider)


    @staticmethod
    def _model_picker_entry_label(entry) -> str:
        """Return the display label for one model-picker entry.

        Upstream stores plain model-id strings.  The AiDiy provider list stores
        ``(label, model_id)`` pairs (the label carries a release date), so both
        shapes have to render and filter correctly.
        """
        if isinstance(entry, (list, tuple)) and entry:
            return str(entry[0])
        return str(entry)


    @staticmethod
    def _filter_model_picker_entries(entries: list, query: str) -> list:
        """Return (original_index, label) pairs for entries matching ``query``.

        Subsequence ("fuzzy") match, case-insensitive: the query characters
        must appear in order in the label. An empty query matches everything.
        Crucially the returned pairs carry the ORIGINAL index into ``entries``,
        so a selection in the filtered view still resolves to exactly one
        concrete model — filtering only narrows the list, it never introduces
        an ambiguous or fuzzy *resolution* (the anti-"claude→old-model" rule).
        """
        pairs = list(enumerate(entries))
        q = (query or "").strip().lower()
        if not q:
            return pairs

        def _subseq(needle: str, hay: str) -> bool:
            it = iter(hay)
            return all(ch in it for ch in needle)

        out = [
            (i, e) for (i, e) in pairs
            if _subseq(q, HermesCLI._model_picker_entry_label(e).lower())
        ]
        return out


    @staticmethod
    def _parse_aidiy_model_args(raw_args: str) -> Tuple[str, Optional[str]]:
        tokens = raw_args.split()
        provider = None
        model_parts: List[str] = []
        i = 0
        while i < len(tokens):
            token = tokens[i]
            if token == "--provider" and i + 1 < len(tokens):
                provider = tokens[i + 1].strip().lower()
                i += 2
                continue
            if token.startswith("--provider="):
                provider = token.split("=", 1)[1].strip().lower()
                i += 1
                continue
            if token == "--global":
                i += 1
                continue
            model_parts.append(token)
            i += 1
        return " ".join(model_parts).strip(), provider

    @staticmethod
    def _aidiy_provider_slugs() -> set:
        return {
            "ollama_chat", "openai", "openrouter", "gemini", "freeai", "anthropic",
            "openrt_chat", "openrt_free",
            "openai_chat", "claude_chat", "anthropic_chat", "google_chat", "freeai_chat",
            "local_chat", _OPENAI_OAUTH_SLUG, _GROK_OAUTH_SLUG,
            "claude-code", "antigravity-cli", "agy_cli", "codex-cli", "copilot-cli", "opencode",
        }

    @staticmethod
    def _aidiy_runtime_provider(slug: str) -> str:
        slug = _normalize_aidiy_chat_provider(slug)
        if slug == _OPENAI_OAUTH_SLUG:
            return _OPENAI_OAUTH_RUNTIME_PROVIDER
        if slug == _GROK_OAUTH_SLUG:
            return _GROK_OAUTH_SLUG
        if slug in {"openrt_chat", "openrt_free"}:
            return "openrouter"
        if slug in {"claude_chat", "claude-code", "antigravity-cli", "agy_cli"}:
            return "anthropic"
        if slug == "codex-cli":
            return "openai-codex"
        if slug == "copilot-cli":
            return "copilot-acp"
        if slug == "opencode":
            return "opencode-zen"
        return "custom"

    def _current_aidiy_provider_slug(self) -> str:
        current = _normalize_aidiy_chat_provider(getattr(self, "_aidiy_provider_slug", None))
        if current:
            return current
        provider = (self.provider or self.requested_provider or "").strip().lower()
        if provider == "openai-codex":
            return _OPENAI_OAUTH_SLUG
        if provider in {"xai-oauth", "xai_oauth"}:
            return _GROK_OAUTH_SLUG
        if provider == "openrouter":
            return "openrt_chat"
        if provider == "anthropic":
            return "claude_chat"
        if provider in {"ollama_chat", "openai", "openai_chat", "claude_chat", "openrt_chat", "gemini", "freeai"}:
            return _normalize_aidiy_chat_provider(provider)
        base_url = (self.base_url or "").strip().lower()
        if "openrouter.ai" in base_url:
            return "openrt_chat"
        if "api.openai.com" in base_url:
            return "openai_chat"
        if "generativelanguage.googleapis.com" in base_url:
            cfg = self._aidiy_config or {}
            current_key = str(self.api_key or "").strip()
            freeai_key = str(cfg.get("freeai_key_id") or "").strip()
            gemini_key = str(cfg.get("google_key_id") or "").strip()
            if current_key and current_key == freeai_key and current_key != gemini_key:
                return "freeai"
            return "gemini"
        if "api.anthropic.com" in base_url:
            return "claude_chat"
        if "ollama.com" in base_url or "localhost:11434" in base_url or "127.0.0.1:11434" in base_url:
            return "ollama_chat"
        port_local = str((self._aidiy_config or {}).get("PORT_LOCAL") or "8096").strip() or "8096"
        if f"localhost:{port_local}" in base_url or f"127.0.0.1:{port_local}" in base_url:
            return "local_chat"
        return provider

    def _aidiy_provider_default_model(self, provider: str) -> str:
        cfg = self._aidiy_config or {}
        provider = _normalize_aidiy_chat_provider(provider)
        if provider == "openai_chat":
            return cfg.get("CHAT_OPENAI_MODEL") or "gpt-5.2"
        if provider == "openrt_chat":
            return cfg.get("CHAT_OPENRT_MODEL") or "google/gemini-3.1-flash-image-preview"
        if provider == "openrt_free":
            return cfg.get("CHAT_OPENRT_FREE_MODEL") or "auto"
        if provider == "gemini":
            return cfg.get("CHAT_GOOGLE_MODEL") or "gemini-nano-banana-3"
        if provider == "freeai":
            return _normalize_aidiy_freeai_model(
                cfg.get("CHAT_FREEAI_MODEL") or cfg.get("CHAT_GOOGLE_MODEL")
            )
        if provider == "claude_chat":
            return cfg.get("CHAT_CLAUDE_MODEL") or "claude-sonnet-5-6"
        if provider == "local_chat":
            return cfg.get("CHAT_LOCAL_MODEL") or "google/gemma-4-E2B-it"
        if provider == _OPENAI_OAUTH_SLUG:
            models = _aidiy_code_model_labels(provider)
            return models[0][1] if models else _OPENAI_OAUTH_FALLBACK_MODEL
        if provider == _GROK_OAUTH_SLUG:
            return _GROK_OAUTH_DEFAULT_MODEL
        return cfg.get("CHAT_OLLAMA_MODEL") or "deepseek-v4-flash:cloud"

    def _get_aidiy_provider_entry(self, provider: str, include_models: bool = False) -> Optional[Dict[str, Any]]:
        provider = _normalize_aidiy_chat_provider(provider or "ollama_chat")
        cfg = self._aidiy_config or {}

        if provider == "ollama_chat":
            api_key = str(cfg.get("ollama_key_id", "") or "")
            host = str(cfg.get("ollama_host", _DEFAULT_OLLAMA_HOST) or _DEFAULT_OLLAMA_HOST).rstrip("/")
            cloud = _is_valid_key(api_key)
            entry = {
                "slug": "ollama_chat",
                "name": "Ollama Cloud" if cloud else "Ollama Local",
                "runtime_provider": "custom",
                "base_url": _OLLAMA_CLOUD_BASE_URL if cloud else f"{host}/v1",
                "api_key": api_key.strip() if cloud else "no-key-required",
                "api_mode": "chat_completions",
                "default_model": _strip_cloud_suffix(self._aidiy_provider_default_model("ollama_chat")) if cloud else self._aidiy_provider_default_model("ollama_chat"),
            }
        elif provider == "openai_chat":
            api_key = str(cfg.get("openai_key_id", "") or "")
            if not _is_valid_key(api_key):
                return None
            entry = {
                "slug": "openai_chat",
                "name": "OpenAI Chat",
                # Upstream Hermes aliases bare "openai" to OpenRouter.  Use a
                # direct custom runtime so AiDiy's OpenAI key/base URL are used.
                "runtime_provider": "custom",
                "base_url": _OPENAI_BASE_URL,
                "api_key": api_key.strip(),
                "api_mode": "chat_completions",
                "default_model": self._aidiy_provider_default_model("openai"),
            }
        elif provider in ("openrt_chat", "openrt_free"):
            api_key = str(cfg.get("openrt_key_id", "") or "")
            if not _is_valid_key(api_key):
                return None
            entry = {
                "slug": provider,
                "name": "OpenRouter Free" if provider == "openrt_free" else "OpenRouter",
                "runtime_provider": "openrouter",
                "base_url": _OPENROUTER_BASE_URL,
                "api_key": api_key.strip(),
                "api_mode": "chat_completions",
                "default_model": self._aidiy_provider_default_model(provider),
            }
        elif provider in ("gemini", "freeai"):
            key_name = "freeai_key_id" if provider == "freeai" else "google_key_id"
            api_key = str(cfg.get(key_name, "") or "")
            if not _is_valid_key(api_key):
                return None
            entry = {
                "slug": provider,
                "name": "FreeAI Gemini" if provider == "freeai" else "Google Gemini",
                "runtime_provider": "custom",
                "base_url": _GEMINI_OPENAI_BASE_URL,
                "api_key": api_key.strip(),
                "api_mode": "chat_completions",
                "default_model": self._aidiy_provider_default_model(provider),
            }
        elif provider == "claude_chat":
            api_key = str(cfg.get("claude_key_id", "") or "")
            if not _is_valid_key(api_key):
                return None
            entry = {
                "slug": "claude_chat",
                "name": "Claude Chat (Anthropic)",
                "runtime_provider": "anthropic",
                "base_url": _CLAUDE_BASE_URL,
                "api_key": api_key.strip(),
                "api_mode": "anthropic_messages",
                "default_model": self._aidiy_provider_default_model("anthropic"),
            }
        elif provider == "local_chat":
            # backend_local（既定 localhost:8096）の OpenAI 互換 API。認証不要。
            port_local = str(cfg.get("PORT_LOCAL") or "8096").strip() or "8096"
            entry = {
                "slug": "local_chat",
                "name": "Local Chat (backend_local)",
                "runtime_provider": "custom",
                "base_url": f"http://localhost:{port_local}/v1",
                "api_key": "no-key-required",
                "api_mode": "chat_completions",
                "default_model": self._aidiy_provider_default_model("local_chat"),
            }
        elif provider == _OPENAI_OAUTH_SLUG:
            # OpenAI サブスク（ChatGPT Plus/Pro）を OAuth で使う。API キーは持たず、
            # hermes の auth store（`hermes auth` で保存）から実行時に解決させる。
            entry = {
                "slug": _OPENAI_OAUTH_SLUG,
                "name": "OpenAI (OAuth)",
                "runtime_provider": _OPENAI_OAUTH_RUNTIME_PROVIDER,
                "base_url": "",
                "api_key": "",
                "api_mode": "codex_responses",
                "default_model": self._aidiy_provider_default_model(_OPENAI_OAUTH_SLUG),
                # 資格情報を AiDiy_key.json ではなく hermes ランタイムから取る印。
                "auth_runtime": True,
            }
        elif provider == _GROK_OAUTH_SLUG:
            # SuperGrok / X Premium+ の OAuth を使う。資格情報は
            # AiDiy_key.json ではなく Hermes の auth store から解決する。
            entry = {
                "slug": _GROK_OAUTH_SLUG,
                "name": "Grok (OAuth)",
                "runtime_provider": _GROK_OAUTH_SLUG,
                "base_url": "",
                "api_key": "",
                "api_mode": "codex_responses",
                "default_model": _GROK_OAUTH_DEFAULT_MODEL,
                "auth_runtime": True,
            }
        else:
            # Check CLI providers
            cli_def = next((p for p in _AIDIY_CLI_PROVIDERS if p["slug"] == provider), None)
            if cli_def:
                entry = {
                    "slug": cli_def["slug"],
                    "name": cli_def["name"],
                    "runtime_provider": cli_def["runtime_provider"],
                    "base_url": "",
                    "api_key": "",
                    "api_mode": cli_def["api_mode"],
                    "default_model": "same",
                    "is_cli": True,
                    "models": [("same (変更なし)", "same"), *_aidiy_code_model_labels(provider)],
                }
                entry["total_models"] = len(entry["models"])
                return entry
            return None

        if include_models:
            # 候補はすべて aidiy_diag が保存した aidiy_hermes_models_info.json から出す（API は呼ばない）。
            entry["models"], entry["model_list_notice"] = _read_aidiy_model_labels(
                _aidiy_hermes_catalog_path(), provider,
            )
            entry["total_models"] = len(entry["models"])
        return entry

    def _list_aidiy_provider_entries(self, include_models: bool = False) -> List[Dict[str, Any]]:
        current = self._current_aidiy_provider_slug()
        providers: List[Dict[str, Any]] = []
        for slug in (
            _OPENAI_OAUTH_SLUG, _GROK_OAUTH_SLUG, "ollama_chat", "openai_chat", "openrt_chat", "openrt_free",
            "gemini", "freeai", "claude_chat", "local_chat",
        ):
            entry = self._get_aidiy_provider_entry(slug, include_models=include_models)
            if entry:
                entry["is_current"] = entry["slug"] == current
                if "total_models" not in entry:
                    entry["total_models"] = len(entry.get("models", [])) or 1
                providers.append(entry)
        # Diag が保存した外部CLIの候補と区分順を使う。
        slugs = _aidiy_catalog_cli_order(_aidiy_hermes_catalog_path(), (p["slug"] for p in _AIDIY_CLI_PROVIDERS))
        for slug in slugs:
            entry = self._get_aidiy_provider_entry(slug, include_models=False)
            if entry:
                entry["is_current"] = entry["slug"] == current
                entry.setdefault("total_models", 1)
                providers.append(entry)
        return providers

    def _dispatch_aidiy_cli_subprocess(
        self,
        message,
        images: list = None,
        quiet_output: bool = False,
    ) -> Optional[str]:
        # AiDiy: Pi / Codex と同じアダプターへ親の現在のモードを渡す。
        from hermes_cli.aidiy_cli_bridge import run_cli
        cli_slug = (getattr(self, "_aidiy_provider_slug", "") or "").lower()
        if not cli_slug:
            return None
        if images:
            self._aidiy_cli_last_exit_code = 2
            return "! 外部 CLI 委譲はテキスト入力だけに対応しています。"
        if isinstance(message, list):
            message = "\n".join(p.get("text", "") for p in message if isinstance(p, dict) and p.get("type") == "text")
        message = str(message or "")
        if not message.strip():
            return None
        read_only = os.environ.get("AIDIY_HERMES_READ_ONLY") == "1"
        mode = "read-only" if read_only else ("yolo" if self._is_session_yolo_active() else "normal")
        self.conversation_history.append({"role": "user", "content": message})
        history = "\n\n".join(f"[{item.get('role', 'user')}]\n{item.get('content', '')}"
                                for item in self.conversation_history)
        prompt = "以下は AiDiy Hermes の会話です。最後のユーザー依頼を処理し、最終回答を返してください。\n\n" + history
        self._aidiy_cli_last_stderr = ""
        _cprint(f"  {_DIM}→ {cli_slug} / {mode}{_RST}")
        try:
            final = run_cli(_PROJECT_ROOT.parent, cli_slug, getattr(self, "model", None),
                            prompt, os.getcwd(), mode,
                            lambda text: _cprint(text),
                            effort=getattr(self, "_aidiy_cli_effort", None))
            self._aidiy_cli_last_exit_code = 0
        except (ValueError, OSError) as exc:
            final = f"! {exc}"
            self._aidiy_cli_last_exit_code = 1
        except KeyboardInterrupt:
            final = "! 外部 CLI を中断しました。"
            self._aidiy_cli_last_exit_code = 130
        if not quiet_output:
            self._reset_stream_state()
            self._emit_stream_text(final + "\n")
            self._flush_stream()
        self.conversation_history.append({"role": "assistant", "content": final})
        return final

    def _ensure_openai_oauth_auth(self) -> bool:
        """OpenAI サブスク provider の OAuth ログイン状態を確認し、未認証なら開始する。

        未認証のまま chat させると turn の途中で "No Codex credentials stored"
        になるだけなので、provider を選んだ時点でデバイスコードログインを
        起動する。ログインは最大 15 分待つブロッキング処理なので、TUI を
        固めないようバックグラウンドスレッドで走らせる（ブラウザは
        ``hermes_cli.auth`` 側が自動で開く）。

        Returns:
            すでにログイン済みなら True、ログインを開始したら False。
        """
        try:
            from hermes_cli.auth import get_codex_auth_status

            if (get_codex_auth_status() or {}).get("logged_in"):
                return True
        except Exception:
            logger.debug("Codex auth status check failed", exc_info=True)
            return True  # 判定できないときは既存の実行時エラーに委ねる

        if getattr(self, "_openai_oauth_login_thread", None) is not None:
            if self._openai_oauth_login_thread.is_alive():
                _cprint("  OpenAI ChatGPT サインインを待機中です。ブラウザで承認してください。")
                return False

        _cprint("  OpenAI ChatGPT にサインインしていません。ブラウザでサインインを開始します...")

        def _run_login() -> None:
            try:
                import argparse as _argparse
                from hermes_cli.auth import (
                    _login_openai_codex,
                    PROVIDER_REGISTRY,
                    get_codex_auth_status as _status,
                )

                _login_openai_codex(
                    _argparse.Namespace(),
                    PROVIDER_REGISTRY["openai-codex"],
                    force_new_login=True,
                )
                if (_status() or {}).get("logged_in"):
                    _cprint("  OpenAI ChatGPT サインイン完了。そのまま送信できます。")
                else:
                    _cprint("  OpenAI ChatGPT サインインを完了できませんでした。")
            except SystemExit:
                _cprint("  OpenAI ChatGPT サインインを中止しました。")
            except Exception as exc:
                _cprint(f"  OpenAI ChatGPT サインインに失敗しました: {exc}")

        thread = threading.Thread(
            target=_run_login, name="aidiy-openai-oauth-login", daemon=True,
        )
        self._openai_oauth_login_thread = thread
        thread.start()
        return False

    def _ensure_grok_oauth_auth(self) -> bool:
        """Grok OAuth ログイン状態を確認し、未認証なら開始する。"""
        try:
            from hermes_cli.auth import get_grok_oauth_auth_status

            if (get_grok_oauth_auth_status() or {}).get("logged_in"):
                return True
        except Exception:
            logger.debug("Grok OAuth status check failed", exc_info=True)
            return True

        if getattr(self, "_grok_oauth_login_thread", None) is not None:
            if self._grok_oauth_login_thread.is_alive():
                _cprint("  Grok サインインを待機中です。ブラウザで承認してください。")
                return False

        _cprint("  Grok にサインインしていません。OAuth サインインを開始します...")

        def _run_login() -> None:
            try:
                import argparse as _argparse
                from hermes_cli.auth import (
                    _login_grok_oauth,
                    PROVIDER_REGISTRY,
                    get_grok_oauth_auth_status as _status,
                )

                _login_grok_oauth(
                    _argparse.Namespace(timeout=None, no_browser=False),
                    PROVIDER_REGISTRY["xai-oauth"],
                    force_new_login=True,
                )
                if (_status() or {}).get("logged_in"):
                    _cprint("  Grok サインイン完了。そのまま送信できます。")
                else:
                    _cprint("  Grok サインインを完了できませんでした。")
            except SystemExit:
                _cprint("  Grok サインインを中止しました。")
            except Exception as exc:
                _cprint(f"  Grok サインインに失敗しました: {exc}")

        thread = threading.Thread(
            target=_run_login, name="aidiy-grok_oauth-login", daemon=True,
        )
        self._grok_oauth_login_thread = thread
        thread.start()
        return False

    def _apply_aidiy_provider_model(self, provider_entry: Dict[str, Any], model_name: str, *, effort: str | None = None) -> None:
        is_cli = provider_entry.get("is_cli", False)
        # auth_runtime の provider は API キーを AiDiy_key.json から取らず、
        # hermes の auth store / credential pool に解決させる。
        auth_runtime = provider_entry.get("auth_runtime", False)
        if is_cli:
            model_name = str(model_name or "").strip() or "same"
            if model_name.lower() in {"auto", "same"}:
                model_name = "same"
        else:
            model_name = _model_from_display_label(model_name) or provider_entry.get("default_model") or self.model
            if provider_entry.get("slug") == _OPENAI_OAUTH_SLUG and model_name.lower().endswith("-900k"):
                from agent.model_metadata import strip_codex_context_variant_suffix
                model_name = strip_codex_context_variant_suffix(model_name)
            if provider_entry.get("slug") == "ollama_chat" and provider_entry.get("base_url", "").rstrip("/") == _OLLAMA_CLOUD_BASE_URL:
                model_name = _strip_cloud_suffix(model_name)

        old_provider = (
            getattr(self, "_aidiy_provider_slug", None)
            or self._current_aidiy_provider_slug()
            or self.provider
        )
        old_model = self.model
        runtime_provider = provider_entry.get("runtime_provider") or self._aidiy_runtime_provider(provider_entry.get("slug", ""))
        self._aidiy_provider_slug = provider_entry.get("slug")
        self.requested_provider = runtime_provider
        self.provider = runtime_provider
        self.api_mode = provider_entry.get("api_mode") or "chat_completions"
        if is_cli or auth_runtime:
            # CLI / OAuth providers resolve their own base_url and api_key via runtime auth
            self.base_url = ""
            self.api_key = ""
            self._explicit_base_url = None
            self._explicit_api_key = None
        else:
            self.base_url = provider_entry.get("base_url") or self.base_url
            self.api_key = provider_entry.get("api_key") or self.api_key
            self._explicit_base_url = self.base_url
            self._explicit_api_key = self.api_key
        self.model = model_name
        self._aidiy_cli_effort = effort if is_cli else None
        if not is_cli and effort is not None:
            from hermes_cli.aidiy_model_catalog import native_effort_picker_supported
            if native_effort_picker_supported(provider_entry.get("slug")):
                # Native request configuration, not an external CLI flag.
                self.reasoning_config = None if effort == "auto" else _parse_reasoning_config(effort)
        if getattr(self, "_aidiy_remember_model_selection", False):
            remembered_model = f"{model_name},{effort}" if is_cli and effort else model_name
            save_model_choice(provider_entry.get("slug"), remembered_model)
        self.agent = None
        self._active_agent_route_signature = None
        # CLI provider switch resets the per-CLI session-started tracker so the
        # next message uses the initial-prompt form (e.g. ``claude -p`` rather
        # than ``claude --continue -p``).
        if is_cli:
            self._aidiy_cli_session_started = {}
        self._pending_model_switch_note = (
            f"[Note: model was just switched from {old_provider}/{old_model} "
            f"to {provider_entry.get('slug')}/{self.model}. Adjust your self-identification accordingly.]"
        )
        _cprint(f"  Model switched: {old_provider}/{old_model} -> {provider_entry.get('slug')}/{self.model}")
        _cprint(f"    Provider: {provider_entry.get('name', provider_entry.get('slug', runtime_provider))}")
        # OAuth provider は未認証だとこの後の送信が必ず失敗するので、
        # 切り替え直後にサインインを促す（ブラウザは自動で開く）。
        if provider_entry.get("slug") == _OPENAI_OAUTH_SLUG:
            self._ensure_openai_oauth_auth()
        elif provider_entry.get("slug") == _GROK_OAUTH_SLUG:
            self._ensure_grok_oauth_auth()

    def _show_aidiy_model_picker_fallback(self) -> None:
        current = self._current_aidiy_provider_slug() or self.provider
        _cprint(f"  Current: {current} / {self.model}")
        all_entries = self._list_aidiy_provider_entries(include_models=False)
        api_entries = [e for e in all_entries if not e.get("is_cli")]
        cli_entries = [e for e in all_entries if e.get("is_cli")]
        if api_entries:
            _cprint("  API Providers (AiDiy_key.json):")
            for entry in api_entries:
                marker = "*" if entry.get("is_current") else " "
                _cprint(f"   {marker} {entry['slug']:<12} {entry['name']}")
        if cli_entries:
            _cprint("  CLI Providers (external, same = default model):")
            for entry in cli_entries:
                marker = "*" if entry.get("is_current") else " "
                _cprint(f"   {marker} {entry['slug']:<12} {entry['name']}")
        _cprint("  Usage:")
        _cprint("    /model --provider openai_chat")
        _cprint("    /model gpt-5.2 --provider openai_chat")
        _cprint("    /model --provider claude_chat")
        _cprint("    /model --provider openrt_free")
        _cprint("    /model grok-4.6 --provider grok_oauth")
        _cprint("    /model --provider claude-code")
        _cprint("    /model openrt_chat:anthropic/claude-sonnet-5.6")

    def _open_aidiy_model_picker(self) -> None:
        providers = self._list_aidiy_provider_entries(include_models=True)
        if not providers:
            _cprint("  No available providers in AiDiy_key.json.")
            return
        selected = next((i for i, p in enumerate(providers) if p.get("is_current")), 0)
        self._capture_modal_input_snapshot()
        self._model_picker_state = {
            "source": "aidiy",
            "stage": "provider",
            "providers": providers,
            "selected": selected,
            "current_provider": self._current_aidiy_provider_slug() or self.provider,
            "current_model": self.model,
        }
        self._invalidate(min_interval=0.0)

    def _handle_aidiy_model_command(self, cmd_original: str) -> bool:
        # Diag で更新したキー・候補は次の /model から反映する。
        self._aidiy_config = _load_aidiy_config()
        parts = cmd_original.split(None, 1)
        raw_args = parts[1].strip() if len(parts) > 1 else ""
        model_input, explicit_provider = self._parse_aidiy_model_args(raw_args)

        if not model_input and not explicit_provider:
            if self._app:
                self._open_aidiy_model_picker()
            else:
                self._show_aidiy_model_picker_fallback()
            return True

        if explicit_provider and explicit_provider not in self._aidiy_provider_slugs():
            return False

        if explicit_provider and not model_input:
            provider_entry = self._get_aidiy_provider_entry(explicit_provider, include_models=not provider_entry_is_cli(explicit_provider))
            if not provider_entry:
                _cprint(f"  Provider is not available: {explicit_provider}")
                return True
            if provider_entry.get("is_cli"):
                self._apply_aidiy_provider_model(provider_entry, "same")
                return True
            models = provider_entry.get("models") or []
            if not models:
                _cprint(f"  {provider_entry.get('model_list_notice') or 'No models listed for provider: ' + explicit_provider}")
                return True
            self._apply_aidiy_provider_model(provider_entry, models[0][1])
            return True

        model_name = _model_from_display_label(model_input)
        provider_name = explicit_provider
        if ":" in model_name and not provider_name:
            prefix, rest = model_name.split(":", 1)
            if prefix.lower() in self._aidiy_provider_slugs():
                provider_name = prefix.lower()
                model_name = rest.strip()

        provider_name = provider_name or self._current_aidiy_provider_slug() or self.provider or self.requested_provider
        provider_entry = self._get_aidiy_provider_entry(provider_name, include_models=False)
        if not provider_entry:
            if _normalize_aidiy_chat_provider(provider_name) in _AIDIY_CHAT_PROVIDERS:
                _cprint(f"  Provider is not available in AiDiy_key.json: {provider_name}")
                return True
            return False
        if provider_entry.get("is_cli"):
            from hermes_cli.aidiy_model_catalog import cli_model_efforts, split_model_effort
            try:
                model_name, effort = split_model_effort(model_name)
            except ValueError as exc:
                _cprint(f"  {exc}")
                return True
            if effort and effort not in cli_model_efforts(_aidiy_hermes_catalog_path(), provider_name, model_name):
                _cprint("  この CLI モデルでは指定したエフォートを選択できません。")
                return True
            self._apply_aidiy_provider_model(provider_entry, model_name, effort=effort)
        else:
            self._apply_aidiy_provider_model(provider_entry, model_name)
        return True


    def _handle_model_picker_selection(self, persist_global: bool = False) -> None:
        state = self._model_picker_state
        if not state:
            return
        selected = state.get("selected", 0)
        stage = state.get("stage")
        if state.get("source") == "aidiy":
            if stage == "provider":
                providers = state.get("providers") or []
                if selected >= len(providers):
                    self._close_model_picker()
                    return
                provider_data = providers[selected]
                if provider_data.get("model_list_notice"):
                    _cprint(f"  {provider_data['model_list_notice']}")
                state["stage"] = "model"
                state["provider_data"] = provider_data
                state["model_list"] = provider_data.get("models") or []
                state["selected"] = 0
                state["filter"] = ""
                state["_filtered_pairs"] = None
                self._invalidate(min_interval=0.0)
                return
            if stage == "model":
                provider_data = state.get("provider_data") or {}
                model_list = state.get("model_list") or []
                # Rows are the fuzzy-filtered view, so map the selected index
                # back through _filtered_pairs to the concrete entry.
                filtered_pairs = state.get("_filtered_pairs")
                if filtered_pairs is None:
                    filtered_pairs = list(enumerate(model_list))
                visible = [e for (_i, e) in filtered_pairs]
                back_idx = len(visible)
                cancel_idx = len(visible) + 1
                if selected == back_idx:
                    state["stage"] = "provider"
                    state["filter"] = ""
                    state["_filtered_pairs"] = None
                    state["selected"] = next(
                        (i for i, p in enumerate(state.get("providers") or [])
                         if p.get("slug") == provider_data.get("slug")),
                        0,
                    )
                    self._invalidate(min_interval=0.0)
                    return
                if selected >= cancel_idx:
                    self._close_model_picker()
                    return
                if 0 <= selected < len(visible):
                    entry = visible[selected]
                    if isinstance(entry, (list, tuple)) and len(entry) >= 2:
                        model_id = str(entry[1])
                    else:
                        model_id = str(entry)
                    from hermes_cli.aidiy_model_catalog import native_effort_picker_supported, picker_model_efforts
                    slug = provider_data.get("slug", "")
                    if provider_data.get("is_cli") or native_effort_picker_supported(slug):
                        levels = picker_model_efforts(_aidiy_hermes_catalog_path(), slug, model_id)
                        if levels:
                            state.update(stage="effort", effort_model=model_id, effort_levels=levels,
                                         model_selected=selected, selected=0, _scroll_offset=0)
                            self._invalidate(min_interval=0.0)
                            return
                    self._close_model_picker()
                    self._apply_aidiy_provider_model(provider_data, model_id)
                    return
                self._close_model_picker()
                return
            if stage == "effort":
                levels = (None, *state["effort_levels"])
                if selected == len(levels):
                    state.update(stage="model", selected=state["model_selected"], _scroll_offset=0)
                    self._invalidate(min_interval=0.0)
                else:
                    self._close_model_picker()
                    if 0 <= selected < len(levels):
                        provider_data = state["provider_data"]
                        effort = levels[selected]
                        if effort is None and not provider_data.get("is_cli"):
                            effort = "auto"
                        self._apply_aidiy_provider_model(provider_data, state["effort_model"], effort=effort)
                return

        return super()._handle_model_picker_selection(persist_global=persist_global)

    def _handle_model_switch(self, cmd_original: str):
        if not self._handle_aidiy_model_command(cmd_original):
            return super()._handle_model_switch(cmd_original)

    def chat(self, message, images: list | None = None, voice_input: bool = False) -> Optional[str]:
        """CLI delegation must precede both credential resolution and agent creation."""
        if provider_entry_is_cli(getattr(self, "_aidiy_provider_slug", "") or ""):
            return self._dispatch_aidiy_cli_subprocess(message, images=images)
        return super().chat(message, images=images, voice_input=voice_input)

    def _claim_active_session(self, surface: str = "cli", *, stderr: bool = False) -> bool:
        """Claim a global active-session slot for this CLI process."""
        if self._active_session_lease is not None:
            return True
        try:
            from hermes_cli.active_sessions import format_refusal_stderr, try_acquire_active_session

            lease, message = try_acquire_active_session(
                session_id=self.session_id,
                surface=surface,
                config=self.config,
                # Writer identity: a re-claim by this process replaces its own entry.
                # See #94595.
                metadata={"live_session_id": str(self.session_id)},
            )
        except Exception as exc:
            logger.warning("Failed to claim active session slot: %s", exc)
            return True
        if message:
            print(format_refusal_stderr(message), file=sys.stderr) if stderr else self._console_print(f"[bold red]{message}[/]")
            return False
        self._active_session_lease = lease
        with suppress(Exception):
            atexit.register(self._release_active_session)
        return True

    def _release_active_session(self) -> None:
        lease = getattr(self, "_active_session_lease", None)
        if lease is None:
            return
        try:
            lease.release()
        except Exception:
            logger.debug("Failed to release active session slot", exc_info=True)
        finally:
            self._active_session_lease = None

    _PET_FRAME_INTERVAL = 0.16
    _PET_CFG_INTERVAL = 2.5

    def _install_tool_callbacks(self) -> None:
        """Install tool callbacks that need the live prompt UI."""
        if self._tool_callbacks_installed:
            return
        set_sudo_password_callback(self._sudo_password_callback)
        set_approval_callback(self._approval_callback)
        set_secret_capture_callback(self._secret_capture_callback)
        from agent.vault_backends.unlock import set_code_prompt_callback, set_save_login_prompt_callback, set_unlock_prompt_callback
        set_unlock_prompt_callback(self._vault_unlock_callback)
        set_save_login_prompt_callback(self._vault_save_login_callback)
        set_code_prompt_callback(self._vault_code_callback)
        self._tool_callbacks_installed = True

    def _show_security_advisories(self):
        """Startup banner for unacked security advisories, on stderr (piped stdout stays clean); 24h rate-limited."""
        try:
            from hermes_cli.security_advisories import detect_compromised, startup_banner

            banner = startup_banner(detect_compromised())
            if banner:
                print(banner, file=sys.stderr, flush=True)
        except Exception:
            pass  # never block startup

    def finalize_preloaded_skills(self) -> None:
        """Join the background --skills preload and fold it into the prompt (idempotent).

        Raises ``ValueError`` only when EVERY requested skill was unknown.
        """
        if getattr(self, "_preload_skills_finalized", False):
            return
        thread = getattr(self, "_preload_skills_thread", None)
        if thread is None:
            self._preload_skills_finalized = True
            return
        thread.join(timeout=120)
        self._preload_skills_finalized = True
        err = getattr(self, "_preload_skills_error", None)
        if err is not None:
            raise err
        auto_result = getattr(self, "_auto_load_skills_result", None)
        if auto_result and auto_result[2]:
            logger.warning("skills.auto_load: skill(s) not found or disabled, skipped: %s", ", ".join(auto_result[2]))
        # auto_load names first, then explicit -s names that were not already pinned.
        self.preloaded_skills = list(auto_result[1]) if auto_result else []
        result = getattr(self, "_preload_skills_result", None)
        if not result:
            return
        skills_prompt, loaded_skills, missing_skills = result
        if missing_skills:
            from agent.skill_commands import format_missing_skills
            # A typo'd name must not crash a kanban worker; only a fully-missing set fails loudly.
            if not loaded_skills:
                raise ValueError(format_missing_skills(missing_skills))
            logger.warning("Skipping %s. Continuing with: %s. List available skills with `hermes skills list`.",
                           format_missing_skills(missing_skills), ", ".join(loaded_skills))
        if skills_prompt:
            self.system_prompt = "\n\n".join(p for p in (self.system_prompt, skills_prompt) if p).strip()
        self.preloaded_skills += [name for name in loaded_skills if name not in self.preloaded_skills]

    def _show_tool_availability_warnings(self):
        """Warn about toolsets switched off at startup (missing API keys, unusable terminal backend)."""
        try:
            # Runs on a daemon thread on the snapshot fast path: keep the imports to modules the
            # registry walk already loaded plus the pure notices module (a heavy import here races
            # importlib's module locks against the main thread).
            from tools.schemas import check_tool_availability
            from hermes_cli.tool_availability_notices import (
                current_terminal_backend, filter_to_enabled_toolsets, tool_availability_warning_lines,
            )
            from tools.terminal_tool import terminal_backend_unavailable_reason
            from tools.toolsets import resolve_toolset

            _, unavailable = check_tool_availability()
            # Only toolsets this CLI session actually has. The selection is usually a composite bundle
            # (``hermes-cli``), so expand it to tool names before matching — a raw name comparison
            # matched nothing on a default install and silently dropped the terminal notice.
            unavailable = filter_to_enabled_toolsets(unavailable, self.enabled_toolsets or [], resolve_toolset)
            lines = tool_availability_warning_lines(
                unavailable, terminal_reason=terminal_backend_unavailable_reason(),
                terminal_backend=current_terminal_backend())
            if lines:
                self._console_print()
                for line in lines:
                    self._console_print(line)
        except Exception:
            pass

    def show_config(self):
        """Display current configuration with kawaii ASCII art."""
        from hermes_cli.config_backend import config_exists
        from hermes_cli.config import DEFAULT_CONFIG, cfg_get
        from hermes_cli.config_turn_limit import turn_limit_label
        terminal_env = os.getenv("TERMINAL_ENV", "local")
        terminal_cwd = os.getenv("TERMINAL_CWD", os.getcwd())
        terminal_timeout = os.getenv("TERMINAL_TIMEOUT") or cfg_get(DEFAULT_CONFIG, "terminal", "timeout")

        config_path = _hermes_home / 'config.yaml'
        config_status = _t("cli.config.loaded") if config_exists(config_path) else _t("cli.config.not_found")
        from hermes_cli.config_backend import get_config_backend
        if not get_config_backend().supports_file_tooling():  # no local file: name where config comes from
            config_path, config_status = get_config_backend().describe(_hermes_home), ""

        # ``api_key`` may be a callable bearer provider (Entra ID, Vertex OAuth, key_cmd, ...):
        # label it by its tagged source and never invoke it (that would mint a token just to mask
        # it). Prefer the LIVE agent's key: the constructor seeds self.api_key from env before
        # provider resolution, so on non-OpenAI providers it can be another vendor's key.
        from agent.credential_source import credential_label

        display_key = self.api_key
        if self.agent is not None and getattr(self.agent, "api_key", None):
            display_key = self.agent.api_key
        if label := credential_label(display_key):
            api_key_display = label
        elif isinstance(display_key, str) and len(display_key) > 12:
            api_key_display = f"{display_key[:8]}...{display_key[-4:]}"
        elif not display_key and self.base_url and self._provider_source is None:
            api_key_display = "—"
        else:
            api_key_display = _t("cli.config.api_key_not_set")

        title = _t("cli.config.title")
        width = 50
        pad = width - len(title)
        _unset = _t("cli.config.value_not_set")
        ssh_target = (
            f"{os.getenv('TERMINAL_SSH_USER', _unset)}@{os.getenv('TERMINAL_SSH_HOST', _unset)}"
            f":{os.getenv('TERMINAL_SSH_PORT', '22')}"
        ) if terminal_env == "ssh" else None
        # (section key, ((label key, value), ...)); labels are re-padded at print time so
        # translated widths still line up instead of carrying alignment spaces in the catalog.
        sections = (
            ("cli.config.section_model", (
                ("cli.config.label_model", self.model),
                ("cli.config.label_base_url", self.base_url),
                ("cli.config.label_api_key", api_key_display))),
            ("cli.config.section_terminal", (
                ("cli.config.label_environment", terminal_env),
                *((("cli.config.label_ssh_target", ssh_target),) if ssh_target else ()),
                ("cli.config.label_working_dir", terminal_cwd),
                ("cli.config.label_timeout", f"{terminal_timeout}s"),
            )),
            ("cli.config.section_agent", (
                ("cli.config.label_max_turns", turn_limit_label(self.max_turns)),
                ("cli.config.label_toolsets", ", ".join(self.enabled_toolsets) if self.enabled_toolsets else "all"),
                ("cli.config.label_verbose", self.verbose),
            )),
            ("cli.config.section_session", (
                ("cli.config.label_started", self.session_start.strftime("%Y-%m-%d %H:%M:%S")),
                ("cli.config.label_config_file", f"{config_path} {config_status}"),
            )),
        )
        print()
        print("+" + "-" * width + "+")
        print("|" + " " * (pad // 2) + title + " " * (pad - pad // 2) + "|")
        print("+" + "-" * width + "+")
        for section_key, rows in sections:
            print()
            print(f"  -- {_t(section_key)} --")
            label_width = max(len(_t(label_key)) for label_key, _ in rows)
            for label_key, value in rows:
                print(f"  {_t(label_key):<{label_width}} {value}")
        print()

    # canonical command -> (method name, pass cmd_original?). Absent commands resolve to
    # ``_handle_<name>_command(cmd)``. Looked up via getattr at dispatch time so
    # monkeypatching works. A handler returning False exits the REPL.
    _SLASH_DISPATCH: dict[str, tuple[str, bool]] = {
        "exit": ("_cmd_exit", True), "quit": ("_cmd_exit", True), "help": ("_cmd_help", True),
        "palette": ("_open_command_palette", False), "whoami": ("_handle_whoami_command", False),
        "profile": ("_handle_profile_command", False), "toolsets": ("show_toolsets", False),
        "config": ("show_config", False), "redraw": ("_cmd_redraw", True), "clear": ("_cmd_clear", True),
        "history": ("show_history", False), "title": ("_cmd_title", True), "new": ("_cmd_new", True),
        "model": ("_handle_model_switch", True),
        "retry": ("_cmd_retry", True), "prompt": ("_handle_prompt_compose_command", True),
        "undo": ("_cmd_undo", True), "save": ("save_conversation", True), "skills": ("_cmd_skills", True),
        "platforms": ("_cmd_platforms", True), "status": ("_show_session_status", False),
        "context": ("_show_context_breakdown", True),
        "statusbar": ("_cmd_statusbar", True), "verbose": ("_handle_verbose_command", True), "yolo": ("_toggle_yolo", False),
        "compress": ("_manual_compress", True), "insights": ("_show_insights", True), "update": ("_cmd_update", True),
        "version": ("_cmd_version", True), "paste": ("_handle_paste_command", False), "reload": ("_cmd_reload", True),
        "plugins": ("_cmd_plugins", True), "mcp": ("_cmd_mcp", False), "backup": ("_cmd_backup", True), "stop": ("_handle_stop_command", False),
        "agents": ("_handle_agents_command", False), "bg": ("_handle_background_command", True),
        "queue": ("_cmd_queue", True), "steer": ("_cmd_steer", True), "moa": ("_cmd_moa", True),
    }

    def _cmd_backup(self, cmd: str) -> None:
        from hermes_cli.cli_backup_command import run_backup_command
        run_backup_command(self, cmd)

    def _cmd_mcp(self) -> None:
        load_tools = load_server_tools
        if (connection := connection_for(self)) is not None:
            # Only the gateway can see this chat's live MCP connections.
            def read_tools(name: str, probe_timeout: float) -> dict:
                # Allow the gateway to return the result even after a full cold probe.
                return connection.call("mcp.servers.test", name=name, refresh=False, timeout=probe_timeout + 5)

            load_tools = functools.partial(load_server_tools, read_tools=read_tools)
        run_mcp_picker(on_reload=self._reload_mcp, load_tools_fn=load_tools)

    @classmethod
    def _slash_handler(cls, canonical: str) -> tuple[str, bool] | None:
        """(method name, pass cmd_original?) for a registered command, else None."""
        entry = cls._SLASH_DISPATCH.get(canonical)
        if entry is None:
            name = f"_handle_{canonical.replace('-', '_')}_command"
            if callable(getattr(cls, name, None)):
                entry = (name, True)
        return entry

    # Shared-metrics surface for user-typed commands; None where another process owns the count
    # (the TUI slash worker: tui_gateway records the command it forwards).
    _slash_metrics_surface: str | None = "cli"
    @preserve_slash_origin
    def process_command(self, command: str, *, redispatch: bool = False) -> bool:
        """Dispatch a slash command; returns False to exit the REPL. ``redispatch`` marks an internal
        re-entry (quick-command alias, prefix expansion) so the user's command is counted once."""
        cmd_lower = command.lower().strip()  # lowercase only for matching; args keep their case
        cmd_original = command.strip()

        # Aliases resolve via the central registry (hermes_cli/commands.py).
        from hermes_cli.commands import resolve_command as _resolve_cmd, retired_command_notice
        _base_word = cmd_lower.split()[0].lstrip("/")
        _cmd_def = _resolve_cmd(_base_word)
        canonical = _cmd_def.name if _cmd_def else _base_word
        if not redispatch and self._slash_metrics_surface:
            from hermes_cli.observability.shared_metrics_events import record_slash_command
            record_slash_command(command=canonical, surface=self._slash_metrics_surface)
        if _cmd_def is None and (retired := retired_command_notice(_base_word)):
            _cprint(retired)  # a renamed command runs nothing: no quick command, skill or prefix expansion
            return True

        # A bare `/resume` prompt is one-shot: any other command disarms it so a later
        # number isn't swallowed as a stale selection.
        # See #34584.
        if canonical != "resume":
            # Armed when a bare `/resume` prints the recent-sessions list so the very next bare numeric
            # input (e.g. `3`) resolves to that session. Holds the exact list used for index resolution;
            # one-shot (cleared on the next submitted input, whether it's the selection or anything else).
            # See #34584.
            self._pending_resume_sessions = None

        entry = self._slash_handler(canonical)
        from hermes_cli.gateway_setting_commands import run as run_gateway_setting
        if entry is not None and run_gateway_setting(self, canonical, cmd_original):
            return True  # a per-session setting the gateway's handler applied (pre_command fired there)
        # Observer-only pre_command plugin hook (return values ignored; never raises), fired by the gateway
        # for a command this process runs (not a named refusal, not a command with no handler here).
        from hermes_cli.gateway_cli_commands import REFUSED
        from hermes_cli.gateway_plugin_commands import observe
        runs = entry is not None and canonical not in REFUSED
        if _cmd_def is not None and not observe(self, _base_word, _slash_args(cmd_original), runs=runs):
            from hermes_cli.plugins import fire_pre_command_hook
            fire_pre_command_hook(
                surface="cli", command=canonical, alias_used=_base_word, args_raw=_slash_args(cmd_original),
                session_key=getattr(self, "session_id", None), platform="cli",
            )
        if entry is None:
            return self._process_unregistered_slash(cmd_original, cmd_lower)
        from hermes_cli.gateway_cli_commands import EXIT_SESSION, run as run_gateway_command
        if answered := run_gateway_command(self, canonical, cmd_original):
            return answered is not EXIT_SESSION  # state the gateway session owns (checkpoints, .env, handoff)
        method_name, pass_arg = entry
        handler = getattr(self, method_name)
        result = handler(cmd_original) if pass_arg else handler()
        return result is not False

    def _process_unregistered_slash(self, cmd_original: str, cmd_lower: str) -> bool:
        """Slash input with no built-in handler; precedence: quick_commands -> plugins -> bundles -> skills -> prefix expansion."""
        base_cmd = cmd_lower.split()[0]
        bare = base_cmd.lstrip("/")
        skill_bundles = get_skill_bundles()
        user_args = cmd_original[len(base_cmd):].strip()
        from hermes_cli.commands import registered_command_key
        if (quick := self._quick_command(bare)) is not None:
            return self._run_quick_command(f"/{quick[0]}", quick[1], user_args)
        from hermes_cli import gateway_plugin_commands
        try:
            plugin = gateway_plugin_commands.resolve(self, bare)  # the gateway's registered name; None off it
        except gateway_plugin_commands.CatalogUnavailable:
            return True  # printed; an unreadable catalog never selects a skill, bundle or expansion
        gone = False
        skill_commands = _session_skill_commands(self)  # after lookup: the catalog its miss re-read
        if plugin is None:  # off the gateway: this process's plugins, under the same exact-first rule
            plugin = registered_command_key(_get_plugin_cmd_handler_names(), bare)
        if plugin:
            gone = self._run_plugin_slash_command(f"/{plugin}", user_args) is gateway_plugin_commands.GONE
            if not gone:
                return True
            skill_commands = _session_skill_commands(self)  # the reload may have changed the skills
        if base_cmd in skill_bundles:  # also a name a gateway plugin reload just dropped (GONE)
            self._run_skill_bundle_command(base_cmd, skill_bundles[base_cmd], user_args)
        elif base_cmd in skill_commands:
            self._run_skill_slash_command(base_cmd, skill_commands[base_cmd], user_args)
        elif not (gone and gateway_plugin_commands.report_gone(bare, skill_commands, skill_bundles)):
            return self._expand_slash_prefix(cmd_original, cmd_lower, skill_commands, skill_bundles)
        return True

    def _run_quick_command(self, base_cmd: str, qcmd: dict, user_args: str) -> bool:
        """User-defined quick command (config.yaml): ``exec`` runs a shell snippet, ``alias`` re-dispatches."""
        qtype = qcmd.get("type")
        if qtype == "alias":
            target = qcmd.get("target", "").strip()
            if target:
                target = target if target.startswith("/") else f"/{target}"
                return self.process_command(f"{target} {user_args}".strip(), redispatch=True)
            self._console_print(f"[bold red]{_t('cli.quick.no_target', command=base_cmd)}[/]")
            return True
        if qtype != "exec":
            self._console_print(f"[bold red]{_t('cli.quick.unsupported_type', command=base_cmd)}[/]")
            return True
        import subprocess
        exec_cmd = qcmd.get("command", "")
        if not exec_cmd:
            self._console_print(f"[bold red]{_t('cli.quick.no_command', command=base_cmd)}[/]")
            return True
        from hermes_cli.profiles_run_elsewhere import run_elsewhere_refusal
        if refused := run_elsewhere_refusal():  # asked per command: this chat may predate the marker
            self._console_print(f"[bold red]{refused}[/]")
            return True
        try:
            # shell=True is intentional (user-authored config snippets, never LLM controlled);
            # the env is sanitized because this process holds every API key.
            from terminal_backends.local import build_subprocess_env
            from hermes_cli._subprocess_compat import windows_hide_flags
            result = subprocess.run(  # noqa: S602 -- quick_commands are user-authored shell snippets from config, never model input
                exec_cmd, shell=True, capture_output=True, text=True, encoding="utf-8", errors="replace",
                timeout=30, env=build_subprocess_env(),
                creationflags=windows_hide_flags(),  # no console flash on Windows (#56747),
                check=False,
            )
            # See #56747.
            output = result.stdout.strip() or result.stderr.strip()
            if output:
                from agent.redact import redact_sensitive_text
                self._console_print(_rich_text_from_ansi(redact_sensitive_text(output)))
            else:
                self._console_print(f"[dim]{_t('cli.quick.no_output')}[/]")
        except subprocess.TimeoutExpired:
            self._console_print(f"[bold red]{_t('cli.quick.timed_out')}[/]")
        except Exception as e:
            self._console_print(f"[bold red]{_t('cli.quick.error', error=str(e))}[/]")
        return True

    def _run_plugin_slash_command(self, base_cmd: str, user_args: str):
        from hermes_cli import gateway_plugin_commands
        answered = gateway_plugin_commands.run(self, base_cmd.lstrip("/"), user_args)
        if answered:
            return answered  # ran beside the plugin's hooks, tools and MCP servers in the gateway, or GONE
        from hermes_cli.plugin_command_dispatch import invoke_plugin_command
        from hermes_cli.plugins import get_plugin_command_handler, resolve_plugin_command_result
        plugin_handler = get_plugin_command_handler(base_cmd.lstrip("/"))
        if not plugin_handler:
            return
        session_id = getattr(self, "session_id", None) or ""
        from hermes_cli.plugin_choices import bind_asker, clarify_asker
        try:
            with bind_asker(clarify_asker(self._clarify_callback)):  # ctx.ask_choice: the clarify panel
                result = resolve_plugin_command_result(invoke_plugin_command(
                    plugin_handler, user_args, source=None, session_id=session_id, session_key=session_id,
                    platform="cli", session_agent=getattr(self, "agent", None)))
            if result:
                _cprint(str(result))
        except Exception as e:
            _cprint(f"\033[1;31m{_t('cli.plugin.command_error', error=str(e))}{_RST}")

    def _queue_skill_message(self, msg) -> None:
        if hasattr(self, '_pending_input'):
            self._pending_input.put(msg)

    def _run_skill_bundle_command(self, base_cmd: str, bundle_info: dict, user_instruction: str) -> None:
        """``/<bundle>`` loads several skills at once (bundles win over same-named skills)."""
        bundle_result = build_bundle_invocation_message(base_cmd, user_instruction, task_id=self.session_id)
        if not bundle_result:
            ChatConsole().print(f"[bold red]{_t('cli.skills.bundle_load_failed', command=base_cmd)}[/]")
            return
        msg, loaded_names, missing = bundle_result
        self._queue_loaded_skills(
            msg, _t("cli.skills.loading_bundle", name=bundle_info['name'], count=str(len(loaded_names))), missing)

    def _queue_loaded_skills(self, msg, label: str, missing) -> None:
        print(f"\n⚡ {label}")
        if missing:
            ChatConsole().print(f"[yellow]{_t('cli.skills.skipped_missing', names=', '.join(missing))}[/]")
        self._queue_skill_message(msg)

    def _run_skill_slash_command(self, base_cmd: str, skill_info: dict, rest: str) -> None:
        """``/<skill> ...``; stacked ``/skill-a /skill-b do XYZ`` loads every leading skill (up to 5)."""
        from hermes_cli import gateway_plugin_commands
        if gateway_plugin_commands.run_skill(self, base_cmd, rest):
            return  # the gateway session's skill, loaded there
        from agent.skill_commands import build_stacked_skill_invocation_message, split_stacked_skill_commands

        # Interactive surface: stacked tokens resolve against the interactive
        # map so plugin skills stack in the CLI like native skills.
        extra_keys, user_instruction = split_stacked_skill_commands(rest, interactive=True)
        if extra_keys:
            stacked_result = build_stacked_skill_invocation_message(
                [base_cmd, *extra_keys], user_instruction, task_id=self.session_id,
            )
            if not stacked_result:
                ChatConsole().print(f"[bold red]{_t('cli.skills.stacked_load_failed', command=base_cmd)}[/]")
                return
            msg, loaded_names, missing = stacked_result
            self._queue_loaded_skills(
                msg, _t("cli.skills.loading_stacked", count=str(len(loaded_names)), names=', '.join(loaded_names)),
                missing,
            )
            return
        msg = build_skill_invocation_message(base_cmd, rest, task_id=self.session_id)
        if msg:
            self._queue_loaded_skills(msg, _t("cli.skills.loading_skill", name=skill_info['name']), None)
        else:
            from rich.markup import escape
            reason = revoked_command_notice(base_cmd) or _t('cli.skills.skill_load_failed', command=base_cmd)
            ChatConsole().print(f"[bold red]{escape(reason)}[/]")

    def _expand_slash_prefix(self, cmd_original: str, cmd_lower: str, skill_commands, skill_bundles) -> bool:
        """Unique-prefix expansion against built-in COMMANDS + skill commands/bundles (agrees with tab-completion)."""
        from hermes_cli.commands import COMMANDS, resolve_command
        typed_base = cmd_lower.split()[0]
        registered = resolve_command(typed_base)
        if registered is not None and registered.gateway_only:  # a real command, just not one this CLI runs
            from hermes_cli.cli_unknown_command import messaging_only_line
            _cprint(f"{_ACCENT}{messaging_only_line(typed_base.lstrip('/'))}{_RST}")
            return True
        all_known = set(COMMANDS) | set(skill_commands) | set(skill_bundles)
        matches = [c for c in all_known if c.startswith(typed_base)]
        if typed_base not in all_known and revoked_command_notice(typed_base):
            matches = []  # the notice below, not a longer command that starts the same way
        if len(matches) > 1:
            if typed_base in matches:
                matches = [typed_base]
            else:
                # Unique shortest match wins: /qui -> /quit (5) over /quint-pipeline (15)
                min_len = min(len(c) for c in matches)
                shortest = [c for c in matches if len(c) == min_len]
                if len(shortest) == 1:
                    matches = shortest
        if len(matches) == 1 and matches[0] != typed_base:
            # Expand to the full name, preserving arguments.
            return self.process_command(matches[0] + cmd_original.strip()[len(typed_base):], redispatch=True)
        if len(matches) > 1:
            _cprint(f"{_ACCENT}{_t('cli.command.ambiguous', command=cmd_lower)}{_RST}")
            _cprint(f"{_DIM}{_t('cli.command.did_you_mean_many', candidates=', '.join(sorted(matches)))}{_RST}")
        else:
            # Exact token with no handler (never re-dispatch the same token: recursion), or no match.
            from hermes_cli.cli_unknown_command import unknown_command_lines
            lead, pointer = unknown_command_lines(cmd_lower, all_known)
            _cprint(f"\033[1;31m{lead}{_RST}")
            _cprint(f"{_DIM}{_ACCENT}{pointer}{_RST}")
        return True

    def _drain_interrupt_queue_to_pending_input(self) -> None:
        """Move stray ``_interrupt_queue`` messages into ``_pending_input`` after every turn.

        Busy-time input lands in ``_interrupt_queue`` and is only drained by the explicit
        interrupt path; a turn that finishes naturally would otherwise strand it and the
        CLI appears to hang. Never raises.

        Called once at the end of every turn from ``process_loop``'s ``finally`` block. Catches and swallows
        ``Exception`` because the drain must never break the main loop. (#20271)
        """
        try:
            while not self._interrupt_queue.empty():
                stray = self._interrupt_queue.get_nowait()
                if stray:
                    self._pending_input.put(stray)
        except Exception:
            pass

    @worker_output
    def _on_reasoning(self, reasoning_text: str):
        """Callback for intermediate reasoning display during tool-call loops."""
        if not reasoning_text:
            return
        self._reasoning_preview_buf = getattr(self, "_reasoning_preview_buf", "") + reasoning_text
        self._flush_reasoning_preview(force=False)

    # Inline tokens that bypass the destructive-slash confirmation modal (scripting, or
    # when the modal can't be marshaled onto the app loop).
    # A general escape hatch for non-interactive use (scripting/automation) and for the degraded path where
    # the modal can't be marshaled onto the app loop — lets users self-serve without flipping
    # approvals.destructive_slash_confirm in config. (Native Windows now drives the modal normally — see
    # #33961.)
    _DESTRUCTIVE_SKIP_TOKENS = frozenset({"now", "--yes", "-y"})


    def run(self):
        """Run the interactive CLI loop with persistent input at bottom."""
        if not self._claim_active_session("cli"):
            return

        self._tui_print_startup()
        self._tui_init_run_state()
        kb = self._tui_build_key_bindings()
        layout, style = self._tui_build_layout(kb)

        app = self._tui_build_application(layout, kb, style)
        _disable_prompt_toolkit_cpr_warning(app)
        app.after_render += self._pet_flush_kitty_frame
        from hermes_cli.observability.shared_metrics_startup import cli_prompt_ready_handler
        app.after_render += cli_prompt_ready_handler()
        self._app = app

        # Ghost status-bar lines on resize: pt's renderer scrolls the terminal after each
        # paint, pushing chrome into scrollback where a column-shrink reflows it into
        # duplicates. Wrapping _output_screen_diff keeps its reserve-space branch from firing.
        try:
            # Background: prompt_toolkit's renderer (renderer.py L232-242) explicitly moves the cursor to
            # the bottom of the canvas after painting "to make sure the terminal scrolls up, even when the
            # lower lines of the canvas just contain whitespace". In non-fullscreen mode this scrolls chrome
            # content (status bar, input rules) into terminal scrollback on every render. When the terminal
            # column-shrinks, the emulator reflows the previously rendered full-width rows into multiple
            # narrower rows that get pushed up — leaving ghost duplicates AND polluting scrollback. Same
            # issue as pt #29 (open since 2014), #1675, #1933. Surgical fix: wrap _output_screen_diff so
            # that when its internal `if current_height > previous_screen.height` branch fires (the one that
            # does the bottom-cursor-move), we make it fall through by inflating previous_screen.height
            # first.
            import prompt_toolkit.renderer as _pt_renderer
            from prompt_toolkit.renderer import _output_screen_diff as _orig_osd

            if not getattr(_pt_renderer, "_hermes_osd_patched", False):
                _pt_renderer._output_screen_diff = functools.partial(
                    _hermes_call_output_screen_diff, _orig_osd
                )
                _pt_renderer._hermes_osd_patched = True
        except Exception:
            pass

        _apply_bracketed_paste_timeout_patch()

        self._install_resize_recovery(app)

        threading.Thread(target=self._tui_spinner_loop, daemon=True).start()
        threading.Thread(target=self._tui_process_loop, daemon=True).start()
        # Wake word listener off-thread so a first-run engine install never blocks the prompt.
        threading.Thread(target=self._tui_wake_startup, daemon=True, name="wake-startup").start()

        # The gateway finalizes a session it owns, with its real id; this process must not do it as well.
        from hermes_cli.cli_shutdown import _is_gateway_viewer
        finalize_here = not _is_gateway_viewer(self)
        atexit.register(_run_cleanup, notify_session_finalize=finalize_here)
        self._tui_install_signal_handlers()

        if not self._tui_stdin_usable():
            _run_cleanup(notify_session_finalize=finalize_here)
            self._print_exit_summary()
            return

        try:
            with patch_stdout():
                try:
                    # run_in_terminal() may return either: • a coroutine / Future (prompt_toolkit ≥ 3.0) —
                    # must be scheduled via ensure_future so the coroutine is actually awaited; calling it
                    # bare would leave it unawaited and silently drop the output (fixes #23185 Bug A). •
                    # None (some mocks / older PT builds) — just call the inner function directly since PT
                    # already executed it synchronously. Do NOT fall back to a bare _pt_print when
                    # ensure_future raises, because run_in_terminal already invoked the lambda in that case
                    # (the mock path), which would double-print the line.
                    import asyncio as _aio
                    _aio.get_running_loop().set_exception_handler(self._tui_suppress_closed_loop_errors)
                except Exception:
                    pass  # no running loop -- nothing to patch
                # Record that the app enables focus reporting + mouse tracking so _run_cleanup
                # resets them; extended key modes are popped by the same reset.
                # When multiline shortcuts are on, also ask supported terminals (e.g. iTerm2) to report
                # modified keys distinctly (kitty protocol + modifyOtherKeys); the cleanup reset pops both
                # modes. See #36823.
                _mark_tui_input_modes_active()
                if self._tui_multiline_shortcuts:
                    _enable_extended_enter_keys(app.output)
                self._pet_start_anim()
                from hermes_cli.cli_typeahead import replay_on_start
                _aidiy_term_prompt_mode(app.output, True)
                try:
                    app.run(pre_run=lambda: replay_on_start(app))
                finally:
                    _aidiy_term_prompt_mode(app.output, False)
        except (EOFError, KeyboardInterrupt, BrokenPipeError):
            pass
        except (KeyError, OSError) as _stdin_err:
            # Selector registration failures from broken stdin and I/O errors from a
            # broken stdout during interrupt (EIO is suppressed).
            _errno = getattr(_stdin_err, "errno", None) if isinstance(_stdin_err, OSError) else None
            _msg = str(_stdin_err)
            if _errno == errno.EIO:
                pass
            elif _errno in {errno.EINVAL, errno.EBADF} or any(
                s in _msg for s in ("is not registered", "Bad file descriptor", "Invalid argument")
            ):
                print(_t("cli.startup.stdin_unusable", error=str(_stdin_err)))
            else:
                raise
        finally:
            # A resize right before exit leaves its recovery (and the paints it held) unrun.
            _release_paints()
            self._tui_shutdown()

        # /update relaunch happens here, after prompt_toolkit restored terminal modes, on the
        # main thread (the process_loop thread would skip cleanup / only exit itself on Windows).
        if self._pending_relaunch:
            from hermes_cli.relaunch import relaunch
            relaunch(self._pending_relaunch, preserve_inherited=False)


def _build_cli_from_args(model, toolsets, provider, reasoning, api_key, base_url, max_turns, run_budget, verbose, compact, resume, checkpoints, pass_session_id, ignore_rules, skills):
    """Resolve the toolset list (explicit / coding posture / platform default), construct HermesCLI, and start the background skills preload."""
    toolsets_list = None
    if isinstance(toolsets, str) and toolsets:
        toolsets_list = [t.strip() for t in toolsets.split(",")]
    elif isinstance(toolsets, (list, tuple)) and toolsets:
        # Fire may pass multiple --toolsets as a tuple
        toolsets_list = []
        for t in toolsets:
            toolsets_list.extend([x.strip() for x in t.split(",")] if isinstance(t, str) else [str(t)])
    elif not toolsets:
        # Coding posture inside a code workspace, else the profile default the gateway resolves (its
        # platform resolver reads plugin toolsets, which only the gateway loads: adopted when the session
        # opens). Neither is a pick: this list only feeds the display.
        try:
            from agent.coding_context import coding_selection
            toolsets_list = coding_selection(platform="cli", config=CLI_CONFIG)
        except Exception:
            toolsets_list = None

    parsed_skills = _parse_skills_argument(skills)

    try:
        cli = HermesCLI(
            model=model,
            toolsets=toolsets_list,
            provider=provider,
            reasoning=reasoning,
            api_key=api_key,
            base_url=base_url,
            max_turns=max_turns,
            run_budget=run_budget,
            verbose=verbose,
            compact=compact,
            resume=resume,
            checkpoints=checkpoints,
            pass_session_id=pass_session_id,
            ignore_rules=ignore_rules,
        )
    except ImportError as e:
        # Direct `python cli.py` bypasses cmd_chat's partial-update ImportError handler.
        from hermes_constants import emit_partial_update_hint

        if emit_partial_update_hint(e):
            sys.exit(1)
        raise
    if not toolsets:
        cli._explicit_toolsets = False  # the gateway resolves the default and coding posture itself
    # Only a typed -t is checked against a resumed session's frozen toolsets.
    cli._typed_toolsets = toolsets_list if toolsets else None

    # skills.auto_load rides the same background preload as -s; --ignore-rules skips it with
    # the rest of the auto-injected context. Resolved here (not lazily in the agent) so the
    # session id is real for ${HERMES_SESSION_ID} and -s can dedupe against it.
    from agent.skill_commands import build_auto_load_prompt, resolve_auto_load_skills
    auto_load_names = [] if getattr(cli, "ignore_rules", ignore_rules) else resolve_auto_load_skills(CLI_CONFIG)
    if not auto_load_names:
        cli._auto_load_skills_result = ("", [], [])
    if parsed_skills or auto_load_names:
        cli._preload_skills_requested = [*auto_load_names, *(s for s in parsed_skills if s not in auto_load_names)]
        from hermes_cli.gateway_session_store import GatewaySessionStore
        if isinstance(getattr(cli, "_session_db", None), GatewaySessionStore):
            # The gateway session renders -s at creation and its agent loads skills.auto_load (plugin
            # skills included); this process's prompt never reaches it, so nothing is loaded here.
            return cli
        # Load the skill payloads in the background: skill_view walks the full skills
        # tree per skill (~0.5s for a large library) and the result is only consumed
        # at agent init, not by the banner. finalize_preloaded_skills() joins the
        # thread before any consumer reads cli.system_prompt.
        def _load_preloaded_skills() -> None:
            try:
                if auto_load_names:
                    cli._auto_load_skills_result = build_auto_load_prompt(task_id=cli.session_id, user_config=CLI_CONFIG)
                if parsed_skills:
                    cli._preload_skills_result = build_preloaded_skills_prompt(
                        parsed_skills, task_id=cli.session_id, excluded_loaded_names=set(cli._auto_load_skills_result[1]) if cli._auto_load_skills_result else set())
            except Exception as exc:  # surfaced by finalize
                cli._preload_skills_error = exc

        cli._preload_skills_thread = threading.Thread(target=_load_preloaded_skills, name="skills-preload", daemon=True)
        cli._preload_skills_thread.start()
    return cli


class _OneShotStderrProgress:
    """ワンショット実行の途中経過だけを stderr へ出す。

    stdout は最終回答を機械的に取得するための専用チャネルとして残す。
    spinner のような更新表示は行わず、状態が変わったときだけ静的な
    1 行を出すため、WebSocket やログへ転送しても同じ行が増殖しない。
    """

    _ANSI_RE = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")

    def __init__(self, stream=None):
        self.stream = stream
        self._last_line = ""
        self._active_tools = 0
        self._lock = threading.Lock()

    @classmethod
    def _compact(cls, value: Any, max_length: int = 240) -> str:
        text = cls._ANSI_RE.sub("", str(value or ""))
        text = " ".join(text.split())
        if len(text) > max_length:
            return text[: max_length - 3] + "..."
        return text

    def _emit(self, kind: str, message: Any) -> None:
        text = self._compact(message)
        if not text:
            return
        line = f"[{kind}] {text}"
        with self._lock:
            if line == self._last_line:
                return
            self._last_line = line
            output = self.stream or sys.stderr
            try:
                output.write(line + "\n")
                output.flush()
            except (AttributeError, OSError, ValueError):
                pass

    def waiting_for_agent(self) -> None:
        self._emit("wait", "エージェント初期化待機")

    def waiting_for_ai(self) -> None:
        self._emit("wait", "AI応答待機")

    def thinking(self, text: str) -> None:
        if text:
            # ランダムな face / verb や spinner frame は転送せず、安定した
            # 1 行だけを残す。
            self.waiting_for_ai()

    def tool_generating(self, tool_name: str) -> None:
        name = self._compact(tool_name, max_length=100) or "ツール"
        self._emit("wait", f"{name}待機")

    def tool_progress(
        self,
        event_type: str,
        function_name: str = None,
        preview: str = None,
        function_args: dict = None,
        **kwargs,
    ) -> None:
        del function_args
        name = self._compact(function_name, max_length=100) or "ツール"

        if event_type == "tool.started":
            with self._lock:
                self._active_tools += 1
            detail = self._compact(preview) or name
            self._emit("step", f"{name}: {detail}" if detail != name else name)
            return

        if event_type == "tool.completed":
            with self._lock:
                self._active_tools = max(0, self._active_tools - 1)
                active_tools = self._active_tools
            duration = kwargs.get("duration")
            suffix = ""
            if isinstance(duration, (int, float)):
                suffix = f" ({duration:.1f}s)"
            self._emit("error" if kwargs.get("is_error") else "done", f"{name}{suffix}")
            if active_tools == 0:
                self.waiting_for_ai()
            return

        if event_type in {"_thinking", "reasoning.available"}:
            detail = self._compact(preview)
            if detail:
                self._emit("thinking", detail)
            return

        if event_type == "moa.reference":
            index = kwargs.get("moa_index")
            count = kwargs.get("moa_count")
            position = f" {index}/{count}" if index and count else ""
            self._emit("step", f"MoA参照{position}: {name}")
            return

        if event_type == "moa.aggregating":
            self._emit("wait", f"MoA集約待機: {name}")
            return

        if event_type == "tool.output_risk":
            self._emit("warn", f"{name}: ツール出力に注意が必要です")

    def status(self, event_type: str, message: str = None) -> None:
        text = message if message is not None else event_type
        kind = "warn" if event_type in {"warn", "warning", "error"} else "step"
        self._emit(kind, text)

    def finished(self, *, failed: bool = False) -> None:
        self._emit("error" if failed else "done", "AI応答失敗" if failed else "AI応答完了")


def _configure_aidiy_cli_provider(
    cli: "HermesCLI",
    provider: str | None,
    *,
    resumed: bool = False,
    requested_model: str | None = None,
    requested_effort: str | None = None,
) -> bool:
    """外部 CLI provider を Hermes の API provider 解決から切り離す。"""
    slug = (provider or "").strip().lower()
    if not provider_entry_is_cli(slug):
        return False
    entry = cli._get_aidiy_provider_entry(slug, include_models=False)
    if not entry or not entry.get("is_cli"):
        return False
    from hermes_cli.aidiy_model_catalog import cli_model_efforts
    model = requested_model or "same"
    effort = requested_effort.strip().lower() if requested_effort else None
    if effort == "off":
        effort = "none"
    if effort and effort not in cli_model_efforts(_aidiy_hermes_catalog_path(), slug, model):
        _cprint("  この CLI モデルでは指定したエフォートを選択できません。CLI の既定値を使用します。")
        effort = None
    cli._apply_aidiy_provider_model(entry, model, effort=effort)
    if resumed:
        cli._aidiy_cli_session_started[slug] = True
    return True


def _run_aidiy_cli_quiet(
    cli: "HermesCLI",
    query: str,
    images: list | None = None,
    *, emitter=None,
) -> int:
    """外部 CLI の進捗を stderr、完成回答だけを stdout へ出す。"""
    progress = None if emitter else _OneShotStderrProgress()
    if progress:
        progress.waiting_for_ai()
    with redirect_stdout(sys.stderr):
        response = cli._dispatch_aidiy_cli_subprocess(
            query,
            images=images,
            quiet_output=True,
        )

    raw_exit_code = getattr(cli, "_aidiy_cli_last_exit_code", None)
    exit_code = raw_exit_code if isinstance(raw_exit_code, int) and raw_exit_code >= 0 else 1
    has_response = bool(response and response != "(no output)")
    failed = exit_code != 0 or not has_response
    if emitter:
        result = ({"failed": True, "error": response if has_response else "External CLI returned no response"}
                  if failed else {"final_response": response})
        return emitter.emit_result(result, session_id=cli.session_id, exit_code=exit_code)
    if failed:
        if has_response:
            print(response, file=sys.stderr)
        elif exit_code == 0:
            print("External CLI completed without a response.", file=sys.stderr)
        exit_code = exit_code or 1
    else:
        print(response)
    progress.finished(failed=failed)
    print(f"\nsession_id: {cli.session_id}", file=sys.stderr)
    return exit_code


def _run_legacy_gateway():
    """Legacy `cli.py --gateway` entry: arm the startup watchdog (before importing the gateway graph), then run it."""
    import asyncio
    from hermes_cli.resource_limits import apply_malloc_arena_max
    apply_malloc_arena_max()  # before the watchdog thread: glibc latches its arena limit
    with suppress(Exception):
        from hermes_startup_watchdog import arm_startup_watchdog
        arm_startup_watchdog()
    from gateway.run import _exit_after_graceful_shutdown, start_gateway
    from gateway.run_exit_backstop import exit_after_teardown
    print(_t("cli.gateway.starting"))
    try:
        success = asyncio.run(exit_after_teardown(start_gateway))
        exit_code = 0 if success else 1
    except SystemExit as exc:
        exit_code = 0 if exc.code is None else exc.code if isinstance(exc.code, int) else 1
    except KeyboardInterrupt:
        exit_code = 0
    _exit_after_graceful_shutdown(exit_code)


def _start_worktree_setup(list_tools, list_toolsets, worktree, w):
    """Start isolated-worktree creation (+ tool prewarm) in the background.

    Returns a join callable that publishes ``_active_worktree``/TERMINAL_CWD and
    schedules stale-worktree GC, or None when no worktree is wanted.
    """
    if list_tools or list_toolsets or not (worktree or w or CLI_CONFIG.get("worktree", False)):
        return None
    # The disk-space gate may ask the user, so it runs here on the main thread, before any UI.
    _repo_for_gate = _git_repo_root()
    if _repo_for_gate:
        from hermes_cli.worktree_space import resolve_shortfall
        if not resolve_shortfall(_repo_for_gate):
            return lambda: None
    # Overlap tool discovery with the I/O-bound worktree setup so show_banner() hits a warm
    # cache (~0.4s). Only on the -w path: plain `hermes` has no I/O wait to hide.
    def _prewarm_tools() -> None:
        try:
            from tools import schemas as tool_schemas
            tool_schemas.get_tool_definitions(quiet_mode=True)
        except Exception:
            logger.debug("tool prewarm failed", exc_info=True)

    threading.Thread(target=_prewarm_tools, name="tool-prewarm", daemon=True).start()
    _sync_base = CLI_CONFIG.get("worktree_sync", True)
    _wt_result: dict = {}

    def _create_worktree() -> None:
        try:
            # The session freezes this cwd: recorded so a resume recreates the tree quit removed (N8).
            from hermes_cli.worktree_ops import _retention_store
            _wt_result["info"] = _setup_worktree(sync_base=_sync_base, retain_db=_retention_store())
        except Exception:
            logger.debug("worktree setup failed", exc_info=True)
            _wt_result["info"] = None

    _wt_thread = threading.Thread(target=_create_worktree, name="worktree-setup", daemon=True)
    _wt_thread.start()

    def _worktree_maintenance(repo: str) -> None:
        _prune_stale_worktrees(repo)
        _maintain_pack_health(repo)

    def _join_worktree() -> Optional[dict[str, str]]:
        _wt_thread.join(timeout=120)
        info = _wt_result.get("info")
        if not info:
            return info
        global _active_worktree
        _active_worktree = info
        os.environ["TERMINAL_CWD"] = info["path"]
        atexit.register(_cleanup_worktree, info)
        # GC stale worktrees AFTER _setup_worktree so they never race on git's worktree
        # metadata (the new tree is immune: <24h age gate + live pid lock); then repack
        # once refs are final so lookups stay fast on multi-agent boxes.
        _repo = _git_repo_root()
        if _repo:
            threading.Thread(target=_worktree_maintenance, args=(_repo,), name="worktree-prune", daemon=True).start()
        return info

    return _join_worktree


def main(
    query: str | None = None,
    q: str | None = None,
    oneshot: bool = False,
    image: str | None = None,
    toolsets: str | None = None,
    skills: str | list[str] | tuple[str, ...] | None = None,
    model: str | None = None,
    provider: str | None = None,
    reasoning: str | None = None,
    api_key: str | None = None,
    base_url: str | None = None,
    max_turns: int | None = None,
    run_budget: float | None = None,
    verbose: Optional[bool] = None,
    quiet: bool = False,
    compact: bool = False,
    list_tools: bool = False,
    list_toolsets: bool = False,
    gateway: bool = False,
    resume: str | None = None,
    worktree: bool = False,
    w: bool = False,
    checkpoints: bool = False,
    pass_session_id: bool = False,
    output_format: str = "text",
    ignore_user_config: bool = False,
    ignore_rules: bool = False,
    aidiy_provider_slug: str | None = None,
    max_tokens: int | None = None,
):
    """
    Hermes Agent CLI - Interactive AI Assistant
    
    Args:
        query: Query to run. On a real TTY this seeds an interactive session
            (submitted literally as the first turn); with --oneshot/-Q or a
            non-TTY it answers and exits. Alias: -q
        q: Shorthand for --query
        oneshot: With -q: force the legacy answer-and-exit single-query mode
            even on a TTY.
        image: Optional local image path to attach to a single query
        toolsets: Comma-separated list of toolsets to enable (e.g., "web,terminal")
        skills: Comma-separated or repeated list of skills to preload for the session
        model: Model to use (default: anthropic/claude-opus-4-20250514)
        provider: Inference provider ("auto", "openrouter", "nous", "openai-codex", "zai", "kimi-coding", "minimax", "minimax-cn")
        reasoning: Reasoning effort for this run (none|minimal|low|medium|high|xhigh|max|ultra). Overrides agent.reasoning_effort.
        api_key: API key for authentication
        base_url: Base URL for the API
        max_turns: Maximum tool-calling iterations (default: 60)
        verbose: Enable verbose logging
        compact: Use compact display mode
        list_tools: List available tools and exit
        list_toolsets: List available toolsets and exit
        resume: Resume a previous session by its ID (e.g., 20260225_143052_a1b2c3)
        worktree: Run in an isolated git worktree (for parallel agents). Alias: -w
        w: Shorthand for --worktree
    
    Examples:
        python cli.py                            # Start interactive mode
        python cli.py --toolsets web,terminal    # Use specific toolsets
        python cli.py --skills hermes-agent-dev,github-auth
        python cli.py -q "What is Python?"       # Single query mode
        python cli.py -q "Describe this" --image ~/storage/shared/Pictures/cat.png
        python cli.py --list-tools               # List tools and exit
        python cli.py --resume 20260225_143052_a1b2c3  # Resume session
        python cli.py -w                         # Start in isolated git worktree
        python cli.py -w -q "Fix issue #123"     # Single query in worktree
    """
    # UTF-8 stdio on Windows before any print (Rich box-drawing would UnicodeEncodeError on cp1252).
    with suppress(Exception):
        from hermes_cli.stdio import configure_windows_stdio
        configure_windows_stdio()

    os.environ["HERMES_INTERACTIVE"] = "1"  # terminal_tool: interactive sudo prompts with timeout

    if gateway:
        _run_legacy_gateway()
        return

    if not (list_tools or list_toolsets):
        from hermes_cli.process_identity import register_self

        register_self("cli")

    _join_worktree = _start_worktree_setup(list_tools, list_toolsets, worktree, w)
    query = query or q
    # ``hermes chat`` already validated this; the direct Fire entry point gets the same contract.
    if output_format == "stream-json":
        if not query:
            raise ValueError("--format stream-json requires -q/--query")
        quiet = True
    # The standalone entry bypasses hermes_cli.main and never starts a gateway.
    # Preserve stdout as the answer channel for Code/Navi and the Channels bridge.
    with redirect_stdout(sys.stderr) if quiet else nullcontext():
        if not (os.environ.get("AIDIY_HERMES_READ_ONLY") or os.environ.get("HERMES_SAFE_MODE") == "1"):
            from tools.skills_sync import sync_skills
            try:
                sync_skills(quiet=True)
            except Exception:
                logger.debug("Bundled skill sync failed before CLI startup", exc_info=True)
            if not (ignore_user_config or provider_entry_is_cli(provider or "")):
                from tools.mcp.manager import discover_mcp_tools
                try:
                    discover_mcp_tools()
                except Exception:
                    logger.debug("MCP tool discovery failed before CLI startup", exc_info=True)
        cli = _build_cli_from_args(model, toolsets, provider, reasoning, api_key, base_url, max_turns, run_budget,
                                   verbose, compact, resume, checkpoints, pass_session_id, ignore_rules, skills)
        cli.max_tokens = max_tokens
        cli._aidiy_remember_model_selection = not quiet and not ignore_user_config
        if aidiy_provider_slug:
            cli._aidiy_provider_slug = _normalize_aidiy_chat_provider(aidiy_provider_slug)
        if provider_entry_is_cli(provider or "") and not _configure_aidiy_cli_provider(
            cli, provider, resumed=bool(resume), requested_model=model, requested_effort=reasoning,
        ):
            print(f"External CLI provider is not available: {provider}", file=sys.stderr)
            raise SystemExit(2)

    # Join the background worktree creation before anything consumes TERMINAL_CWD.
    # A requested worktree whose setup failed aborts: never silently run without isolation.
    wt_info = _join_worktree() if _join_worktree is not None else None
    if _join_worktree is not None and not wt_info:
        raise SystemExit(1)

    # The worktree note is rendered by the gateway from the session's folder (agent/coding_context.py).

    if list_tools or list_toolsets:
        cli.show_banner()
        (cli.show_tools if list_tools else cli.show_toolsets)()
        sys.exit(0)

    atexit.register(_run_cleanup)  # interactive mode registers again in run() (idempotent)
    _install_single_query_signal_handlers(cli)

    if query or image:
        _run_single_query_mode(cli, query, image, quiet, oneshot, stream_json=output_format == "stream-json")
        return
    cli.run()


def _flatten_skills(skills: list[str] | None) -> str | None:
    if not skills:
        return None
    return ",".join(skills)


def _local_chat_model_from_value(value: str) -> str | None:
    model = (value or "").strip()
    lower_model = model.lower()
    for prefix in ("local_chat/", "local_chat:"):
        if lower_model.startswith(prefix):
            return model[len(prefix):].strip() or ""
    if lower_model == "local_chat":
        return ""
    return None


def _freeai_model_from_value(value: str) -> str | None:
    model = (value or "").strip()
    lower_model = model.lower()
    for prefix in ("freeai/", "freeai:"):
        if lower_model.startswith(prefix):
            return model[len(prefix):].strip() or ""
    if lower_model == "freeai":
        return ""
    return None


def _load_local_chat_defaults(cfg: dict[str, Any], model_override: str | None = None) -> dict[str, str]:
    # backend_local（既定 localhost:8096）の OpenAI 互換 API。認証不要。
    port_local = str(cfg.get("PORT_LOCAL") or "8096").strip() or "8096"
    model = str(model_override or cfg.get("CHAT_LOCAL_MODEL") or "google/gemma-4-E2B-it").strip()
    return {
        "provider": "custom",
        "base_url": f"http://localhost:{port_local}/v1",
        "api_key": "no-key-required",
        "model": model,
    }


def _load_freeai_defaults(cfg: dict[str, Any], model_override: str | None = None) -> dict[str, str]:
    model = _normalize_aidiy_freeai_model(
        model_override
        or cfg.get("CHAT_FREEAI_MODEL")
        or cfg.get("CHAT_GOOGLE_MODEL")
    )
    api_key = str(cfg.get("freeai_key_id") or "").strip()
    defaults = {
        "provider": "custom",
        "aidiy_provider_slug": "freeai",
        "base_url": _GEMINI_OPENAI_BASE_URL,
        "model": model,
    }
    if api_key:
        defaults["api_key"] = api_key
    return defaults


def _openai_oauth_model_from_value(value: str) -> str | None:
    """``openai_oauth`` / ``openai_oauth/<model>`` を検出しモデル名を返す。

    OpenAI サブスク（ChatGPT Plus/Pro）を OAuth で使う指定。該当しなければ None。
    """
    model = (value or "").strip()
    lower_model = model.lower()
    for prefix in (f"{_OPENAI_OAUTH_SLUG}/", f"{_OPENAI_OAUTH_SLUG}:", "openai-oauth/", "openai-oauth:",
                   "openai-codex/", "openai-codex:"):
        if lower_model.startswith(prefix):
            return model[len(prefix):].strip() or ""
    if lower_model in {_OPENAI_OAUTH_SLUG, "openai-oauth", "openai-codex"}:
        return ""
    return None


def _load_openai_oauth_defaults(cfg: dict[str, Any], model_override: str | None = None) -> dict[str, str]:
    """OpenAI サブスク（ChatGPT OAuth）用の既定値。

    API キーと base_url は返さない。hermes の auth store（``hermes auth`` で保存した
    OAuth トークン）と provider overlay がランタイムで解決する。
    """
    return {
        "provider": _OPENAI_OAUTH_RUNTIME_PROVIDER,
        "model": _resolve_openai_oauth_model(cfg, model_override),
    }


def _grok_oauth_model_from_value(value: str) -> str | None:
    """``grok_oauth`` / ``grok_oauth/<model>`` を検出しモデル名を返す。"""
    model = (value or "").strip()
    lower_model = model.lower()
    for prefix in (f"{_GROK_OAUTH_SLUG}/", f"{_GROK_OAUTH_SLUG}:"):
        if lower_model.startswith(prefix):
            return model[len(prefix):].strip() or ""
    if lower_model == _GROK_OAUTH_SLUG:
        return ""
    return None


def _load_grok_oauth_defaults(model_override: str | None = None) -> dict[str, str]:
    """SuperGrok / X Premium+ OAuth 用のGrok provider 既定値。"""
    return {
        "provider": _GROK_OAUTH_SLUG,
        "model": str(model_override or _GROK_OAUTH_DEFAULT_MODEL).strip(),
    }


def _load_openai_chat_defaults(cfg: dict[str, Any], model_override: str | None = None) -> dict[str, str]:
    """OpenAI API key route; never borrow ChatGPT OAuth or another provider's key."""
    defaults = {
        "provider": "custom",
        "aidiy_provider_slug": "openai_chat",
        "base_url": _OPENAI_BASE_URL,
        "model": str(model_override or cfg.get("CHAT_OPENAI_MODEL") or "gpt-5.2").strip(),
    }
    key = str(cfg.get("openai_key_id") or "").strip()
    if _is_valid_key(key):
        defaults["api_key"] = key
    return defaults


def _load_aidiy_hermes_defaults(requested_model: str | None = None) -> dict[str, str]:
    config_path = _AIDIY_KEY_JSON
    try:
        with config_path.open("r", encoding="utf-8-sig") as f:
            cfg = json.load(f)
    except Exception:
        # AiDiy の共通設定が未作成でも、初回起動は OpenAI OAuth を使う。
        cfg = {}

    host = str(cfg.get("ollama_host") or "http://localhost:11434").strip().rstrip("/")
    model = str(
        requested_model
        or cfg.get("CODE_AIDIY_HERMES_MODEL")
        or _AIDIY_INITIAL_MODEL
    ).strip()
    if not model or model.lower() == "auto":
        model = str(cfg.get("CHAT_OLLAMA_MODEL") or "deepseek-v4-flash:cloud").strip()
    # AiDiy callers pass a catalog ID, e.g. openai_chat/gpt-6.2-sol.
    # Resolve this before the generic Ollama path and keep it distinct from OAuth.
    for prefix in ("openai_chat/", "openai_chat:", "openai/", "openai:"):
        if model.lower().startswith(prefix):
            return _load_openai_chat_defaults(cfg, model[len(prefix):].strip() or None)
    if model.lower() in {"openai_chat", "openai"}:
        return _load_openai_chat_defaults(cfg)
    openai_oauth_model = _openai_oauth_model_from_value(model)
    if openai_oauth_model is not None:
        if _openai_oauth_is_authenticated():
            return _load_openai_oauth_defaults(cfg, openai_oauth_model or None)
        # 別 PC の初回起動や OAuth 切れでは、FreeAI の現行既定へ退避する。
        return _load_freeai_defaults(cfg)
    grok_oauth_model = _grok_oauth_model_from_value(model)
    if grok_oauth_model is not None:
        if _grok_oauth_is_authenticated():
            return _load_grok_oauth_defaults(grok_oauth_model or None)
        # Code AI の非対話起動では OAuth 承認を開始できないため FreeAI へ退避する。
        return _load_freeai_defaults(cfg)
    local_chat_model = _local_chat_model_from_value(model)
    if local_chat_model is not None:
        return _load_local_chat_defaults(cfg, local_chat_model or None)
    freeai_model = _freeai_model_from_value(model)
    if freeai_model is not None:
        return _load_freeai_defaults(cfg, freeai_model or None)
    if _uses_ollama_cloud_model(model):
        return {
            "provider": "custom",
            "base_url": _OLLAMA_CLOUD_BASE_URL,
            "api_key": str(cfg.get("ollama_key_id") or "no-key-required").strip() or "no-key-required",
            "model": _strip_cloud_suffix(model),
        }
    return {
        "provider": "custom",
        "base_url": host if host.endswith("/v1") else f"{host}/v1",
        "api_key": str(cfg.get("ollama_key_id") or "no-key-required").strip() or "no-key-required",
        "model": _resolve_aidiy_ollama_model(host, model),
    }


def _load_aidiy_hermes_provider_defaults(provider: str | None, api_key_override: str | None = None) -> dict[str, str]:
    provider_slug = _normalize_aidiy_chat_provider(provider)
    if not provider_slug:
        return {}

    config_path = _AIDIY_KEY_JSON
    try:
        with config_path.open("r", encoding="utf-8-sig") as f:
            cfg = json.load(f)
    except Exception:
        cfg = {}

    if provider_slug in _AIDIY_CHAT_PROVIDERS | {"ollama_chat"}:
        picker = HermesCLI.__new__(HermesCLI)
        picker._aidiy_config = cfg
        entry = picker._get_aidiy_provider_entry(provider_slug, include_models=False)
        if entry:
            return {"provider": entry["runtime_provider"], "model": entry["default_model"],
                    "base_url": entry["base_url"], "api_key": entry["api_key"],
                    "aidiy_provider_slug": entry["slug"]}
        return {}

    if provider_slug == "local_chat":
        return _load_local_chat_defaults(cfg)

    if provider_slug in {_OPENAI_OAUTH_SLUG, "openai-oauth", "openai-codex"}:
        return _load_openai_oauth_defaults(cfg)

    if provider_slug == _GROK_OAUTH_SLUG:
        return _load_grok_oauth_defaults()

    return {}


def _resolve_aidiy_ollama_model(host: str, configured_model: str) -> str:
    model = (configured_model or "").strip()
    if not host or not model:
        return model
    try:
        import requests

        resp = requests.get(host.rstrip("/") + "/api/tags", timeout=3)
        if not resp.ok:
            return model
        names = [
            str(item.get("name") or item.get("model") or "").strip()
            for item in (resp.json().get("models") or [])
            if isinstance(item, dict)
        ]
        names = [name for name in names if name]
        if model in names:
            return model
        cloud_dash = re.sub(r":cloud$", "-cloud", model)
        if cloud_dash in names:
            return cloud_dash
        cloud_colon = re.sub(r"-cloud$", ":cloud", model)
        if cloud_colon in names:
            return cloud_colon
        return names[0] if names else model
    except Exception:
        return model


def _resolve_aidiy_selection(args, quiet: bool):
    """通常の入口と管理 CLI の chat で同じモデル名・推論強度を使う。"""
    from hermes_cli.aidiy_model_catalog import split_model_effort
    args.model, model_effort = split_model_effort(args.model)
    # AiDiy: 個別指定 --reasoning がカンマ省略指定より優先。
    if args.reasoning is None:
        args.reasoning = model_effort

    # モデル未指定の再開では、初回の認証より前に元の AiDiy 区分へ戻す。
    if args.resume and not any((args.provider, args.model, args.base_url, args.api_key)):
        from hermes_cli.aidiy_session_store import previous_route
        route = previous_route(args.resume)
        if route:
            args.provider, args.model = route

    # 対話起動で引数を省略した場合は、前回の手動選択を使う。
    # 非対話のモデル未指定は従来どおり。明示した auto/auto は自動解決を保つ。
    if (not quiet and args.provider is None and args.model is None
            and not args.resume and not args.base_url and not args.api_key):
        args.provider = args.model = "same"
    # same/same は保存した手動選択を復元。auto/auto は従来の自動解決を保つ。
    if (args.model or "").lower() in {"same/same", "auto/auto"} and not args.provider:
        args.provider, args.model = args.model.lower().split("/")
    restore_previous = (args.provider or "").lower() == "same" and (args.model or "").lower() == "same"
    if restore_previous:
        previous = None if args.ignore_user_config else load_model_choice()
        args.provider = previous["provider"] if previous else None
        args.model = previous["model"] if previous else None
        # 旧版が保存した provider 名だけを現行ルートへ引き継ぐ。
        # picker / 明示指定の候補に旧名を復活させず、保存ファイルも変更しない。
        args.provider = {"openrt": "openrt_chat", "ollama": "ollama_chat"}.get(
            args.provider, args.provider
        )
    elif (args.provider or "").lower() in {"", "auto"} and (args.model or "").lower() in {"", "auto"}:
        args.provider = args.model = None

    # モデル・provider の両方が未指定なら、Hermes 本来の auto 解決へ任せる。
    # AIコードパネルで CODE_AI<N>_MODEL="auto" を選んだ場合もこの経路を通る。
    # ここで AiDiy_key.json の CODE_AIDIY_HERMES_MODEL を補完すると、画面上は
    # auto なのに特定モデル（OAuth 未認証時は FreeAI）を指定した起動になってしまう。
    # AiDiy: Pi / Codex と同じ区分付き CLI モデルをそのまま受け取る。
    cli_aliases = {"claude_cli": "claude-code", "antigravity_cli": "antigravity-cli",
                   "codex_cli": "codex-cli", "copilot_cli": "copilot-cli",
                   "opencode_cli": "opencode", "grok_cli": "grok-cli", "muse_cli": "muse-cli"}
    if args.model and not args.provider:
        prefix, separator, suffix = args.model.partition("/")
        if separator and (prefix in cli_aliases or provider_entry_is_cli(prefix)
                          or _normalize_aidiy_chat_provider(prefix) in _AIDIY_CHAT_PROVIDERS | {"local_chat", "ollama_chat"}):
            args.provider, args.model = cli_aliases.get(prefix, prefix), suffix
    # --provider と区分付き --model の重複だけを除き、ベンダー階層は残す。
    section = _normalize_aidiy_chat_provider(args.provider)
    if args.model and section in _AIDIY_CHAT_PROVIDERS | {"ollama_chat", "local_chat", "openai_oauth", "grok_oauth"}:
        parts = re.split(r"[:/]", args.model, maxsplit=1)
        if len(parts) == 2 and _normalize_aidiy_chat_provider(parts[0]) == section:
            args.model = parts[1].strip() or None
    args.provider = cli_aliases.get(args.provider, args.provider)
    cli_provider = provider_entry_is_cli(args.provider or "")
    if args.provider and not cli_provider:
        defaults = _load_aidiy_hermes_provider_defaults(args.provider, args.api_key)
    elif args.provider:
        defaults = {}
    elif args.model:
        defaults = _load_aidiy_hermes_defaults(args.model)
    else:
        defaults = {}
    # AiDiy 解決済みの runtime provider を優先（例: local_chat → "custom"）。
    # defaults に provider が無い未知プロバイダのみ args.provider をそのまま使う。
    provider = defaults.get("provider") or args.provider
    base_url = args.base_url or defaults.get("base_url")
    api_key = args.api_key or defaults.get("api_key")
    aidiy_provider_slug = defaults.get("aidiy_provider_slug") or _normalize_aidiy_chat_provider(args.provider)
    if aidiy_provider_slug in _AIDIY_CHAT_PROVIDERS and not _is_valid_key(api_key or ""):
        message = f"AiDiy_key.json に {aidiy_provider_slug} の API キーを設定してください。"
        if getattr(args, "output_format", None) == "stream-json":
            # 接続前に拒否した場合も、常駐ゲートウェイと同じく init / result で閉じる。
            from hermes_cli.stream_json import StreamJsonEmitter
            emitter = StreamJsonEmitter(model=args.model or "")
            raise SystemExit(emitter.emit_result({"failed": True, "error": message}, exit_code=1))
        raise ValueError(message)
    model = args.model if args.provider and args.model else (defaults.get("model") or args.model)
    if model and section == "ollama_chat" and base_url == _OLLAMA_CLOUD_BASE_URL:
        model = _strip_cloud_suffix(model)
    # AiDiy_key.json のプロバイダ別既定モデルもCLIと同じ形式で解釈する。
    model, default_effort = split_model_effort(model)
    if args.reasoning is None:
        args.reasoning = default_effort
    if cli_provider and (model or "").strip().lower() in {"auto", "same"}:
        model = None

    # 対話起動で明示選択した値を記憶する。非対話のAI検索・Code実行は上書きしない。
    if not quiet and not restore_previous and not args.ignore_user_config and not args.resume:
        selected_provider = args.provider
        selected_model = args.model or defaults.get("model")
        if not selected_provider and args.model:
            prefix, separator, suffix = args.model.partition("/")
            if separator and prefix in HermesCLI._aidiy_provider_slugs():
                selected_provider, selected_model = prefix, suffix
        if selected_provider and selected_model:
            if cli_provider and args.reasoning and "," not in selected_model:
                selected_model = f"{selected_model},{args.reasoning}"
            save_model_choice(selected_provider, selected_model)

    return model, provider, api_key, base_url, aidiy_provider_slug


def cli_entry(argv: list[str] | None = None) -> int:
    """Console-script entry point for aidiy_hermes."""
    parser = _build_arg_parser()
    args = (_launch_args if argv is None and __name__ == "__main__"
            else _parse_cli_args(parser, sys.argv[1:] if argv is None else argv))
    # AiDiy: read-only は --yolo より優先。API の実行境界と外部 CLI の両方に適用。
    if args.read_only:
        import prediction_main as readonly
        import toolsets as readonly_toolsets
        import agent.tool_executor as readonly_executor
        import tools.builtin.files.extract as readonly_extraction
        readonly._install_readonly_policy(sys.modules[__name__], readonly_toolsets,
                                         readonly_executor, readonly_extraction, allow_cli=True)
        args.toolsets = readonly.READONLY_TOOLSET

    if args.version:
        from hermes_cli import AIDIY_DISPLAY_VERSION
        print(AIDIY_DISPLAY_VERSION)
        return 0

    # 親 CLI / 拡張が終了したら MCP・terminal の子孫も破棄する。
    sys.path.insert(0, str(_PROJECT_ROOT.parent / "backend_tools"))
    from tools_proc.process_lifetime import guard_parent
    guard_parent(_AIDIY_PARENT_PID)

    if args.continue_last or (args.resume or "").lower() == "latest":
        from hermes_cli.main import _resolve_continue_arg
        if args.resume:
            args.resume, args.continue_last = None, True
        _resolve_continue_arg(args, use_tui=False)
    if args.yolo:
        os.environ["HERMES_YOLO_MODE"] = "1"

    query = sys.stdin.read() if args.oneshot_stdin else (
        args.oneshot or args.query or (" ".join(args.prompt) if args.prompt else None)
    )
    if args.oneshot_stdin and not query.strip():
        print("--oneshot-stdin requires non-empty UTF-8 input.", file=sys.stderr)
        return 2

    if args.output_format == "stream-json" and not (query or "").strip():
        parser.error("--format stream-json には質問を指定してください。")
    quiet = bool(args.quiet or args.oneshot is not None or args.oneshot_stdin or args.output_format == "stream-json")
    # ``-z`` is AiDiy's answer-and-exit flag; upstream keeps an interactive
    # session alive for a bare ``-q`` on a TTY, so force the one-shot path.
    # AiDiy integration uses --oneshot-stdin to keep long prompts out of argv.
    oneshot = args.oneshot is not None or args.oneshot_stdin
    try:
        model, provider, api_key, base_url, aidiy_provider_slug = _resolve_aidiy_selection(args, quiet)
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        return 2

    try:
        main(
            query=query,
            oneshot=oneshot,
            image=args.image,
            toolsets=args.toolsets,
            skills=_flatten_skills(args.skills),
            model=model,
            provider=provider,
            reasoning=args.reasoning,
            api_key=api_key,
            base_url=base_url,
            max_turns=args.max_turns,
            max_tokens=args.max_tokens,
            output_format=args.output_format,
            run_budget=args.run_budget,
            verbose=args.verbose,
            quiet=quiet,
            compact=args.compact,
            list_tools=args.list_tools,
            list_toolsets=args.list_toolsets,
            gateway=args.gateway,
            resume=args.resume,
            worktree=args.worktree,
            checkpoints=args.checkpoints,
            pass_session_id=args.pass_session_id,
            ignore_user_config=args.ignore_user_config,
            ignore_rules=args.ignore_rules,
            aidiy_provider_slug=aidiy_provider_slug if aidiy_provider_slug in _AIDIY_CHAT_PROVIDERS else None,
        )
    except SystemExit as exc:
        code = exc.code
        if code is None or isinstance(code, int):
            return code or 0
        print(str(code), file=sys.stderr)
        return 1
    return 0


def text_main(argv: list[str] | None = None) -> int:
    """Console-script entry point for `text-hermes PROMPT`."""
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in {"-h", "--help"}:
        print("usage: text-hermes PROMPT")
        return 0 if argv else 2
    return cli_entry(["-Q", "-z", " ".join(argv)])


if __name__ == "__main__":
    sys.exit(cli_entry())
