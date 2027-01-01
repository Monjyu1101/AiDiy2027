"""Run after bundle, on a POSIX terminal with pexpect. No live provider requests."""
import json
import os
import re
from pathlib import Path
import shutil
import tempfile
import time
import unittest

try:
    import pexpect
except ImportError:
    pexpect = None

BASE = Path(__file__).resolve().parents[2]


@unittest.skipIf(pexpect is None or os.name != "posix", "pexpect + POSIX PTY required")
class ModelSwitchTest(unittest.TestCase):
    def test_pi_catalog_restart_and_plain_input(self):
        # Exercise normal Gemini startup as well as its explicit direct-child mode.
        for no_relaunch in (False, True):
            with self.subTest(no_relaunch=no_relaunch):
                self.check_switch(no_relaunch)

    def check_switch(self, no_relaunch):
        with tempfile.TemporaryDirectory(prefix="gemini-model-switch-") as temp:
            root = Path(temp)
            home = root / "home"
            project = root / "project"
            project.mkdir()
            for relative in ["command_gemini/aidiy/aidiy_gemini.mjs",
                             "scripts/aidiy-cli-environment.mjs",
                             "scripts/aidiy-protected-strings.mjs"]:
                target = root / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(BASE / relative, target)
            (root / "command_gemini/bundle").symlink_to(BASE / "command_gemini/bundle")
            marker = root / "requests.jsonl"
            (root / "command_gemini/aidiy/pi-runtime.mjs").write_text(f"""
import {{appendFileSync}} from 'node:fs';
export async function createPiRuntime() {{
  return {{async generate(request, route) {{
    appendFileSync({json.dumps(str(marker))}, JSON.stringify({{route, text:request.contents}})+'\\n');
    return {{candidates:[{{index:0,content:{{role:'model',parts:[{{text:'OFFLINE_FIXTURE_RESPONSE'}}]}},finishReason:'STOP'}}]}};
  }}}};
}}
""", encoding="utf-8")

            def write(relative, payload):
                target = root / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

            write("home/.gemini/settings.json", {
                "security": {"folderTrust": {"enabled": False}},
                "ui": {"useBackgroundColor": True},
                "telemetry": {"enabled": False},
                "general": {"enableAutoUpdate": False, "enableAutoUpdateNotification": False},
                "advanced": {"autoConfigureMemory": False},
            })
            write("_config/AiDiy_mcp.json", {"mcpServers": {}})
            write("_AIDIY/aidiy_diag/aidiy_gemini_models_info.json", {
                "形式": 1, "専用": "aidiy_gemini",
                "models": {"openai_oauth/source-fixture": "OpenAI", "claude_chat/target-fixture": "API", "copilot_cli/claude-sonnet-5.6": "CLI"},
                "model_info": {"copilot_cli/claude-sonnet-5.6": {"effort_list": ["high"]}},
            })
            env = {"PATH": os.environ["PATH"], "HOME": str(home), "TERM": "xterm-256color",
                   "LANG": "C.UTF-8", "NO_BROWSER": "true"}
            if no_relaunch:
                env["GEMINI_CLI_NO_RELAUNCH"] = "true"
            child = pexpect.spawn(
                shutil.which("node"), [str(root / "command_gemini/aidiy/aidiy_gemini.mjs"),
                                       "--model", "openai_oauth/source-fixture"],
                cwd=project, env=env, encoding="utf-8", dimensions=(36, 150), timeout=25,
            )
            def submit(text):
                child.send(text)
                time.sleep(0.25)
                child.send("\r")

            def expect_terminal(text):
                sgr = r"(?:\x1b\[[0-?]*[ -/]*[@-~])*"
                child.expect(sgr.join(map(re.escape, text)))

            try:
                child.expect("Type your message")
                opening = child.before
                # In particular don't emit the half-line block fill on the input prompt.
                self.assertNotRegex(opening, r"[▀▄]{16,}")
                package = BASE / "command_gemini/package.json"
                version = json.loads(package.read_text(encoding="utf-8"))["version"]
                submit("/about")
                expect_terminal("CLI Version")
                expect_terminal(version.split("-", 1)[0] + " (2026.12.31) + AiDiy")
                submit("/model")
                child.expect("Select Model")
                child.expect("claude_chat/target-fixture")
                child.expect("copilot_cli/claude-sonnet-5.6")
                child.send("\x1b")
                time.sleep(0.15)
                submit("only-on-old-route")
                child.expect("OFFLINE_FIXTURE_RESPONSE")
                # The real picker and its provider-switch confirmation, not a direct launch flag.
                submit("/model")
                child.expect("Select Model")
                child.expect("copilot_cli/claude-sonnet-5.6")
                child.send("\t")
                child.send("3")
                expect_terminal("エフォート:")
                child.expect("high")
                child.send("2")
                expect_terminal("接続先を変更:")
                expect_terminal("元の会話は引き継ぎません。")
                child.send("2")
                child.expect("新しい会話を開始します")
                child.expect("Type your message")
                submit("only-on-new-route")
                child.expect("OFFLINE_FIXTURE_RESPONSE")
                records = [json.loads(line) for line in marker.read_text().splitlines()]
                self.assertEqual(records[-1]["route"]["provider"], "copilot_cli")
                self.assertTrue(records[-1]["route"]["allowCli"])
                self.assertNotIn("only-on-old-route", json.dumps(records[-1]["text"]))
                saved = json.loads((home / ".aidiy/gemini/model.json").read_text())
                self.assertEqual(saved["model"], "copilot_cli/claude-sonnet-5.6")
                self.assertEqual(saved["effort"], "high")
                submit("/quit")
                child.expect(pexpect.EOF)
            finally:
                child.close(force=True)
            self.assertEqual(child.exitstatus, 0)


if __name__ == "__main__":
    unittest.main()
