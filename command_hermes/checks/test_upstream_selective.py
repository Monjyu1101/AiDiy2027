"""Offline regressions for the CLI changes carried forward from v0.23.6."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import cli_main  # Configure the AiDiy package layout.
from agent.agent_runtime_helpers import extract_api_error_context
from agent.credential_pool import _normalize_error_context
from agent.retry_utils import reset_delay_from_message
from hermes_cli.banner import format_banner_version_label
from hermes_cli.cli_commands_mixin import CLICommandsMixin
from terminal_backends import local


class SelectivePortTests(unittest.TestCase):
    def test_reset_hints_and_precedence(self):
        cases = {
            'quotaResetDelay: "250ms" (retry after 8 seconds)': .25,
            "resets in 4hr 5min; retry after 3 seconds": 3,
            "'resets_in_seconds': 30995": 30995,
            "resets after 2m": 120,
            "resets in the future; resets in 20s": 20,
            "resets_in_seconds: -5": None,
        }
        for message, expected in cases.items():
            with self.subTest(message=message):
                self.assertEqual(reset_delay_from_message(message), expected)
                with patch("time.time", return_value=1_000.0):
                    result = None if expected is None else 1_000.0 + expected
                    self.assertEqual(extract_api_error_context(
                        SimpleNamespace(body={"message": message})).get("reset_at"), result)
                    self.assertEqual(_normalize_error_context({"message": message}).get("reset_at"), result)

    def test_staged_script_preserves_stdin_arguments_status_and_cleans_up(self):
        # WindowsのPATH上のbashはWSLの場合があるため、実行本体と同じGit Bash探索を使う。
        bash = local._find_bash() if os.name == "nt" else shutil.which("bash")
        if not bash:
            self.skipTest("requires Bash")
        with tempfile.TemporaryDirectory(prefix="hermes tests ' 雪 ") as directory:
            args = [bash, "-c"]
            source = "# " + ("雪" * 12_000) + "\n" + (
                "IFS= read -r line; printf '%s|%s|%s\\n' \"$0\" \"$1\" \"$line\"; exit 23")
            path, wrapper = local._stage_bash_command(source, directory)
            result = subprocess.run(
                [*args, wrapper, "zero", "one"], input="入力\n",
                text=True, encoding="utf-8", capture_output=True, timeout=20)
            self.assertEqual((result.returncode, result.stdout), (23, "zero|one|入力\n"))
            self.assertFalse(Path(path).exists())
            result = subprocess.run([*args, wrapper], text=True, encoding="utf-8", capture_output=True, timeout=20)
            self.assertEqual(result.returncode, 126)
            self.assertEqual(result.stdout, "")

    @unittest.skipUnless(os.name == "nt", "Windows directory junctions")
    def test_junction_aliases_are_not_parallelized(self):
        # ディレクトリのジャンクションはシンボリックリンク作成権限を必要としない。
        import _winapi
        from agent.tool_dispatch_helpers import _canonical_path, _paths_overlap

        with tempfile.TemporaryDirectory(prefix="hermes 日本語 ") as directory:
            real = Path(directory) / "本体"
            real.mkdir()
            target = real / "設定.json"
            target.touch()
            alias = Path(directory) / "別名"
            _winapi.CreateJunction(str(real), str(alias))
            try:
                other = alias / target.name
                self.assertTrue(other.samefile(target))
                self.assertTrue(_paths_overlap(_canonical_path(str(target)), _canonical_path(str(other))))
            finally:
                alias.rmdir()

    def test_windows_staging_removes_file_if_spawn_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            env = SimpleNamespace(cwd=directory, env={}, get_temp_dir=lambda: directory,
                                  _spawn_cwd=lambda: directory, _launch_prefix=lambda _: ())
            def refuse(args, **kwargs):
                self.assertEqual(len(list(Path(directory).glob("hermes-command-*.sh"))), 1)
                self.assertLess(len(args[-1]), 8000)
                raise OSError("mocked spawn failure")
            with (patch.object(local, "_IS_WINDOWS", True),
                  patch.object(local, "_find_bash", return_value="bash.exe"),
                  patch.object(local, "_make_run_env", return_value={}),
                  patch.object(local, "_resolve_safe_cwd", return_value=directory),
                  patch.object(local.subprocess, "Popen", side_effect=refuse)):
                with self.assertRaisesRegex(OSError, "mocked spawn"):
                    local.LocalEnvironment._run_bash(env, "😀" * 5000)
            self.assertEqual(list(Path(directory).iterdir()), [])

    def test_failed_resume_keeps_current_id_and_transcript(self):
        cli = CLICommandsMixin()
        old_history = [{"role": "user", "content": "keep this"}]
        cli.session_id = "current"
        cli.conversation_history = old_history
        cli.agent = MagicMock()
        cli._session_db = MagicMock()
        cli._list_recent_sessions = lambda **_: [{"id": "target"}]
        cli._session_db.get_session.return_value = {"id": "target"}
        cli._session_db.resolve_resume_session_id.return_value = "target"
        cli._session_db.get_resume_conversations.side_effect = OSError("unreadable")
        with patch("hermes_cli.cli_commands_mixin._cp") as printer:
            cli._handle_resume_command("/resume 1")
        self.assertEqual(cli.session_id, "current")
        self.assertIs(cli.conversation_history, old_history)
        cli._session_db.end_session.assert_not_called()
        cli.agent.reset_session_state.assert_not_called()
        self.assertIn("Could not restore session history", printer.call_args.args[0])

    def test_interrupted_stream_reports_original_session_and_exit_code(self):
        from contextlib import redirect_stderr, redirect_stdout
        from io import StringIO
        import json
        from hermes_cli.cli_single_query import _run_quiet_single_query
        from hermes_cli.stream_json import StreamJsonEmitter

        agent = MagicMock()
        agent.run_conversation.side_effect = KeyboardInterrupt()
        cli = SimpleNamespace(agent=agent, conversation_history=[], session_id="session-123")
        out = StringIO()
        with (redirect_stdout(out), redirect_stderr(StringIO()),
              patch("cli._emit_interrupted_session_end"), self.assertRaises(SystemExit) as result):
            emitter = StreamJsonEmitter(model="fixture", session_id=cli.session_id)
            _run_quiet_single_query(cli, "中断", emitter=emitter)
        events = [json.loads(line) for line in out.getvalue().splitlines()]
        self.assertEqual([event["type"] for event in events], ["system", "result"])
        self.assertEqual(result.exception.code, 130)
        self.assertEqual(events[-1]["exit_code"], 130)
        self.assertEqual(events[-1]["session_id"], cli.session_id)

    def test_wire_version_for_api_and_acp(self):
        from core.codex_headers import codex_cloudflare_headers
        from hermes_cli import __version__
        from hermes_cli.version_info import get_version_info

        self.assertEqual(__version__, "1.1.2")
        self.assertEqual(get_version_info().base_version, __version__)
        headers = codex_cloudflare_headers("")
        self.assertEqual(headers["User-Agent"], f"HermesAgent/{__version__}")

    def test_compact_banner_keeps_the_release_date_on_narrow_terminals(self):
        from hermes_cli import AIDIY_DISPLAY_VERSION
        from hermes_cli.cli_render import _build_compact_banner
        from rich.cells import cell_len
        from rich.text import Text

        for width in range(16, 96):
            with self.subTest(width=width), patch.object(
                shutil, "get_terminal_size", return_value=os.terminal_size((width, 24))
            ):
                lines = Text.from_markup(_build_compact_banner()).plain.strip().splitlines()
                self.assertTrue(all(cell_len(line) <= width for line in lines))
                self.assertIn(AIDIY_DISPLAY_VERSION, " ".join(" ".join(lines).split()))
                self.assertFalse(any(line.rstrip().endswith("+") for line in lines))

    def test_exact_ai_diy_version_banner_and_entry(self):
        from hermes_cli.cli_render import _build_compact_banner
        self.assertTrue(format_banner_version_label().startswith("AiDiy Hermes 1.1.2 (2026.12.31) + AiDiy"))
        with tempfile.TemporaryDirectory() as home:
            env = {k: os.environ[k] for k in ("SYSTEMROOT", "WINDIR", "COMSPEC", "PATH", "TEMP", "TMP")
                   if k in os.environ}
            env.update(HOME=home, USERPROFILE=home, HERMES_HOME=home)
            for fast in ("0", "1"):
                with (patch.object(os, "environ", {**env, "HERMES_FAST_STARTUP_BANNER": fast}),
                      patch.object(shutil, "get_terminal_size", return_value=os.terminal_size((100, 24)))):
                    self.assertIn("AiDiy Hermes 1.1.2 (2026.12.31) + AiDiy", _build_compact_banner())
            for entry, args in (
                ("cli_main.py", ["--version"]),
                ("hermes_main.py", ["--version"]),
                ("hermes_main.py", ["-V"]),
                ("hermes_main.py", ["acp", "--version"]),
            ):
                with self.subTest(entry=entry, args=args):
                    result = subprocess.run([sys.executable, str(ROOT / entry), *args],
                                            env=env, capture_output=True,
                                            encoding="utf-8", timeout=30, check=True)
                    self.assertEqual(result.stdout.splitlines(), ["1.1.2 (2026.12.31) + AiDiy"])
