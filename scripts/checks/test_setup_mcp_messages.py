# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""MCP設定の表示統一を、一時設定とプロセス実行禁止で検証する。"""
import contextlib
import builtins
import importlib.util
import io
import json
from pathlib import Path
import re
import tempfile
import tomllib
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]


def load_setup():
    spec = importlib.util.spec_from_file_location("mcp_message_test", ROOT / "backend_tools/_setup.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class McpMessageTests(unittest.TestCase):
    @contextlib.contextmanager
    def execution(self):
        module = load_setup()
        with tempfile.TemporaryDirectory() as directory, contextlib.ExitStack() as stack:
            home = Path(directory)
            stack.enter_context(patch.object(Path, "home", return_value=home))
            stack.enter_context(patch.object(module, "CONFIG_DIR", home / "project"))
            stack.enter_context(patch.object(module.os, "environ", {"COPILOT_HOME": str(home / "copilot")}))
            for function, relative in (
                ("get_muse_config_path", "muse/settings.json"),
                ("get_grok_config_path", "grok/config.toml"),
                ("get_antigravity_mcp_config_path", "antigravity.json"),
                ("get_opencode_config_path", "opencode.json"),
                ("get_vscode_mcp_path", "vscode.json"),
                ("get_vscode_chat_models_path", "chat.json"),
            ):
                stack.enter_context(patch.object(module, function, return_value=home / relative))
            stack.enter_context(patch.object(module, "upsert_vscode_chat_completions", return_value=True))
            for name in ("run", "Popen"):
                stack.enter_context(patch.object(module.subprocess, name, side_effect=AssertionError("process forbidden")))
            output = stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            yield module, home, output

    def summaries(self, output, path):
        clean = re.sub(r"\x1b\[[0-9;]*m", "", output.getvalue())
        prefix = f"[OK] MCP設定を書き込みました: {path} ("
        return [line for line in clean.splitlines() if line.startswith(prefix)]

    def test_success_is_one_ordered_summary_per_client_and_toml_is_unchanged(self):
        with self.execution() as (module, home, output):
            paths = (home / ".codex/config.toml", home / "grok/config.toml")
            original = '# 利用者の設定\nmodel = "fixture"\n\n[mcp_servers.other]\nurl = "https://example.invalid/mcp"\n'
            for path in paths:
                path.parent.mkdir(parents=True)
                path.write_text(original, encoding="utf-8")
            self.assertTrue(module.configure_clients())
            servers = [(module.MODULE["server_name"], module.MODULE["sse_url"])] + [
                (item["server_name"], item["sse_url"]) for item in module.MODULE["extra_servers"]
                if module.sys.platform in item.get("platforms", [module.sys.platform])
            ]
            for client, path in zip(("codex", "grok"), paths):
                selected = [(name, url) for name, url in servers if client != "codex" or name not in module.CODE_CLI_MCP_EXCLUDE]
                names = ", ".join(name for name, _ in selected)
                self.assertEqual(self.summaries(output, path), [f"[OK] MCP設定を書き込みました: {path} ({names})"])
                expected = original
                for name, url in selected:
                    body = (f'url = "{url.removesuffix("/sse")}/mcp"\nstartup_timeout_sec = 60\n' if client == "codex"
                            else f'url = "{url}"\ntype = "sse"\nenabled = true\n')
                    expected = expected.rstrip() + f"\n\n[mcp_servers.{name}]\n" + body
                self.assertEqual(path.read_text(encoding="utf-8"), expected)
            self.assertNotIn("Codex の aidiy_", output.getvalue())
            self.assertNotIn("Grok の aidiy_", output.getvalue())

    def test_muse_uses_optional_http_and_preserves_user_settings_on_repeated_setup(self):
        with self.execution() as (module, home, _):
            path = module.get_muse_config_path()
            path.parent.mkdir(parents=True)
            original = {"mcp_servers": {"my-tool": {"command": "fixture", "transport": "stdio"}}}
            path.write_text(json.dumps(original), encoding="utf-8")
            self.assertTrue(module.configure_clients())
            first = json.loads(path.read_text(encoding="utf-8"))
            self.assertTrue(module.configure_clients())
            self.assertEqual(json.loads(path.read_text(encoding="utf-8")), first)
            servers = first["mcp_servers"]
            self.assertEqual(servers["my-tool"], original["mcp_servers"]["my-tool"])
            self.assertEqual(servers[module.MODULE["server_name"]], {
                "transport": "streamable_http", "mode": "optional",
                "url": module.MODULE["sse_url"].removesuffix("/sse") + "/mcp",
            })

    def test_muse_cleanup_removes_only_aidiy_registrations(self):
        with self.execution() as (module, home, _):
            path = module.get_muse_config_path()
            original = {"model": "muse-spark-fixture", "mcp_servers": {"external": {"transport": "stdio", "command": "fixture"}}}
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps(original), encoding="utf-8")
            self.assertTrue(module.configure_clients())
            spec = importlib.util.spec_from_file_location("mcp_cleanup_test", ROOT / "backend_tools/_cleanup.py")
            cleanup = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(cleanup)
            with patch.object(module.os, "environ", {"XDG_CONFIG_HOME": str(home)}):
                self.assertEqual(cleanup.get_muse_config_path(), path)
            self.assertTrue(cleanup.remove_json_mcp_servers_by_prefix(path, "aidiy_", top_key=cleanup.MUSE_MCP_KEYS))
            self.assertEqual(json.loads(path.read_text(encoding="utf-8")), original)

    def test_native_muse_settings_and_legacy_registrations_remain_readable(self):
        with self.execution() as (module, _, output):
            path = module.get_muse_config_path()
            path.parent.mkdir(parents=True)
            external = {"type": "streamable-http", "url": "http://localhost:9090/mcp"}
            name = module.MODULE["server_name"]
            native = {"schema_version": 1, "mcpServers": {"external": external}}
            for has_legacy in (False, True):
                settings = dict(native)
                if has_legacy:
                    settings["mcp_servers"] = {name: {"transport": "stdio", "command": "old", "required": True}}
                path.write_text(json.dumps(settings), encoding="utf-8")
                self.assertTrue(module.configure_clients())
                first = path.read_bytes()
                self.assertTrue(module.configure_clients())
                self.assertEqual(path.read_bytes(), first)
                data = json.loads(first)
                self.assertNotIn("mcp_servers", data)
                self.assertEqual(data["schema_version"], 1)
                self.assertEqual(data["mcpServers"]["external"], external)
                self.assertEqual(data["mcpServers"][name], {"transport": "streamable_http",
                    "url": module.MODULE["sse_url"].removesuffix("/sse") + "/mcp", "mode": "optional"})
                status = next(line for line in self.status_lines(module, output) if "(Muse Code)" in line)
                self.assertIn("未設定0件", status)

    def test_conflicting_muse_user_entries_preserve_original_file(self):
        with self.execution() as (module, _, _):
            path = module.get_muse_config_path()
            path.parent.mkdir(parents=True)
            original = json.dumps({"mcpServers": {"external": {"command": "a"}},
                                   "mcp_servers": {"external": {"command": "b"}}})
            path.write_text(original, encoding="utf-8")
            self.assertFalse(module.configure_clients())
            self.assertEqual(path.read_text(encoding="utf-8"), original)

    def test_grok_home_and_muse_xdg_paths_are_shared_by_setup_and_cleanup(self):
        module = load_setup()
        spec = importlib.util.spec_from_file_location("cli_cleanup_paths", ROOT / "backend_tools/_cleanup.py")
        cleanup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cleanup)
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            grok, xdg = home / "grok custom", home / "config custom"
            for env, expected_grok, expected_muse in (
                ({}, home / ".grok", home / ".config"),
                ({"GROK_HOME": str(grok), "XDG_CONFIG_HOME": str(xdg)}, grok, xdg),
            ):
                with patch.object(Path, "home", return_value=home), patch.object(module.os, "environ", env):
                    for tool in (module, cleanup):
                        self.assertEqual(tool.get_grok_config_path(), expected_grok / "config.toml")
                        self.assertEqual(tool.get_muse_config_path(), expected_muse / "muse/settings.json")

    def test_diary_uses_standard_transport_and_preserves_optional_codex_auth_only_at_same_url(self):
        with self.execution() as (module, home, _):
            path = home / ".codex/config.toml"
            path.parent.mkdir(parents=True)
            name = "aidiy_dialy_control"
            sse_url = f"http://127.0.0.1:8095/{name}/sse"
            mcp_url = f"http://127.0.0.1:8095/{name}/mcp"
            original = f'[mcp_servers.{name}]\nurl = "{mcp_url}"\nenv_http_headers = {{ Authorization = "AIDIY_DIARY_AUTHORIZATION" }}\n'
            path.write_text(original, encoding="utf-8")
            self.assertTrue(module.configure_clients())
            current = tomllib.loads(path.read_text(encoding="utf-8"))["mcp_servers"][name]
            self.assertEqual(current, {"url": mcp_url, "startup_timeout_sec": 60,
                                       "env_http_headers": {"Authorization": "AIDIY_DIARY_AUTHORIZATION"}})
            for relative, key, expected in (
                ("project/AiDiy_mcp.json", "mcpServers", {"type": "sse", "url": sse_url}),
                ("antigravity.json", "mcpServers", {"serverUrl": mcp_url}),
                ("vscode.json", "servers", {"type": "sse", "url": sse_url}),
            ):
                entry = json.loads((home / relative).read_text(encoding="utf-8"))[key][name]
                self.assertEqual(entry, expected)
            path.write_text(original.replace(mcp_url, "https://example.invalid/mcp"), encoding="utf-8")
            self.assertTrue(module.configure_clients())
            current = tomllib.loads(path.read_text(encoding="utf-8"))["mcp_servers"][name]
            self.assertEqual(current, {"url": mcp_url, "startup_timeout_sec": 60})


        with self.execution() as (module, home, output):
            original_write = module.upsert_toml_table

            def write(path, header, body):
                if header == "[mcp_servers.aidiy_desktop_capture]":
                    module.print_error(f"TOML設定更新エラー: {path} (fixture)")
                    return False
                return original_write(path, header, body)

            with patch.object(module, "upsert_toml_table", side_effect=write):
                self.assertFalse(module.configure_clients())
            for path in (home / ".codex/config.toml", home / "grok/config.toml"):
                summaries = self.summaries(output, path)
                self.assertEqual(len(summaries), 1)
                self.assertNotIn("aidiy_desktop_capture", summaries[0])
                self.assertIn("aidiy_team_agents", summaries[0])
            self.assertEqual(output.getvalue().count("TOML設定更新エラー:"), 2)
            self.assertIn("一部設定ファイルの書き込みに失敗しました。", output.getvalue())
            self.assertTrue((home / "vscode.json").exists())

    def test_all_toml_writes_fail_without_success_summary(self):
        with self.execution() as (module, home, output):
            with patch.object(module, "upsert_toml_table", return_value=False) as write:
                self.assertFalse(module.configure_clients())
            self.assertGreater(write.call_count, 2)
            for path in (home / ".codex/config.toml", home / "grok/config.toml"):
                self.assertEqual(self.summaries(output, path), [])
            self.assertIn("一部設定ファイルの書き込みに失敗しました。", output.getvalue())

    def status_lines(self, module, output):
        output.seek(0)
        output.truncate(0)
        # 状態表示は読み取り専用。今後の変更でも実書込を許さない。
        with patch.object(Path, "write_text", side_effect=AssertionError("write forbidden")):
            module.show_current_config()
        clean = re.sub(r"\x1b\[[0-9;]*m", "", output.getvalue())
        return [line for line in clean.splitlines() if "[グローバル " in line]

    def test_status_missing_files_has_one_line_per_client(self):
        with self.execution() as (module, _, output):
            lines = self.status_lines(module, output)
            self.assertEqual(len(lines), 8)
            self.assertTrue(all("未設定 (ファイルなし)" in line for line in lines))

    def test_status_missing_sections_and_malformed_files_are_not_repeated(self):
        for invalid in (False, True):
            with self.subTest(invalid=invalid), self.execution() as (module, home, output):
                json_path = home / ".claude.json"
                toml_path = home / ".codex/config.toml"
                toml_path.parent.mkdir(parents=True)
                json_path.write_text("{broken" if invalid else "{}", encoding="utf-8")
                toml_path.write_text("[broken" if invalid else 'model = "fixture"', encoding="utf-8")
                lines = self.status_lines(module, output)
                self.assertEqual(len(lines), 8)
                affected = [line for line in lines if "(Claude Code)" in line or "(Codex CLI)" in line]
                self.assertEqual(len(affected), 2)
                self.assertTrue(all("読み取りエラー" in line if invalid else "なし／形式不正" in line for line in affected))

    def test_status_full_and_partial_respect_client_exclusions(self):
        with self.execution() as (module, home, output):
            self.assertTrue(module.configure_clients())
            lines = self.status_lines(module, output)
            self.assertEqual(len(lines), 8)
            total = 1 + sum(module.sys.platform in item.get("platforms", [module.sys.platform]) for item in module.MODULE["extra_servers"])
            for line in lines:
                excluded = 1 if "(Codex CLI)" in line or "(Antigravity)" in line else 2 if "(VS Code)" in line else 0
                self.assertIn(f"設定済み{total - excluded}件／未設定0件", line)
                self.assertIn("[OK]", line)
            for path, content in (
                (home / ".claude.json", '{"mcpServers": {"aidiy_chrome_devtools": {}, "other": {}}}'),
                (home / ".codex/config.toml", '[mcp_servers.aidiy_chrome_devtools]\nurl = "fixture"'),
            ):
                path.write_text(content, encoding="utf-8")
            lines = self.status_lines(module, output)
            claude = next(line for line in lines if "(Claude Code)" in line)
            codex = next(line for line in lines if "(Codex CLI)" in line)
            self.assertIn(f"設定済み1件／未設定{total - 1}件", claude)
            self.assertIn(f"設定済み1件／未設定{total - 2}件", codex)
            self.assertIn("[WARN]", claude)
            self.assertIn("[WARN]", codex)

    def test_missing_tomllib_keeps_module_import_and_json_status_available(self):
        original_import = builtins.__import__

        def import_without_tomllib(name, *args, **kwargs):
            if name == "tomllib":
                raise ModuleNotFoundError("No module named 'tomllib'", name="tomllib")
            return original_import(name, *args, **kwargs)

        with patch.object(builtins, "__import__", side_effect=import_without_tomllib):
            with self.execution() as (module, home, output):
                self.assertIsNone(module.tomllib)
                # TOML解析不能でも既存の書込処理と全体結果は変えない。
                self.assertTrue(module.configure_clients())
                lines = self.status_lines(module, output)
                self.assertEqual(len(lines), 8)
                toml_lines = [line for line in lines if "(Codex CLI)" in line or "(Grok CLI)" in line]
                self.assertEqual(len(toml_lines), 2)
                self.assertTrue(all("[WARN]" in line and "設定確認をスキップ" in line for line in toml_lines))
                json_lines = [line for line in lines if line not in toml_lines]
                self.assertTrue(all("[OK]" in line and "未設定0件" in line for line in json_lines))

    def test_toml_io_error_keeps_existing_error_and_false_result(self):
        with self.execution() as (module, _, output):
            with patch.object(Path, "write_text", side_effect=OSError("fixture denied")):
                self.assertFalse(module.upsert_codex_backend_tools_config(module.MODULE))
                self.assertFalse(module.upsert_grok_backend_tools_config(module.MODULE))
            self.assertEqual(output.getvalue().count("TOML設定更新エラー:"), 2)
            self.assertNotIn("[OK]", output.getvalue())


if __name__ == "__main__":
    unittest.main()
