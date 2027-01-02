"""Verify the Windows command without touching a real installation."""
import base64
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

CAR = Path(__file__).resolve().parents[1]
ROBO = CAR.parent
sys.path.insert(0, str(ROBO))
from desktop import launcher
from piecar.tools import PROGRAM


class PieCarLauncherTest(unittest.TestCase):
    def test_repo_cmd_forwards_to_piecar(self):
        batch = (CAR / "bin/aidiy_piecar.cmd").read_text(encoding="utf-8")
        entry, = re.findall(r'node\.exe "%~dp0([^"]+)" %\*', batch)
        self.assertEqual((CAR / "bin" / entry.replace("\\", "/")).resolve(),
                         launcher._entry(CAR, PROGRAM))
        self.assertTrue((CAR / "bin" / entry.replace("\\", "/")).is_file())
        self.assertIn("exit /b %errorlevel%", batch.splitlines())

    @unittest.skipUnless(shutil.which("node"), "Node.js required")
    def test_unified_entries_and_missing_log_reader(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for source in (ROBO / "desktop", ROBO / "protocol", CAR):
                shutil.copytree(source, root / source.relative_to(ROBO),
                                ignore=shutil.ignore_patterns(".piecar*", "__pycache__"))
            runtime = root / "piecar/.piecar/node_modules/electron"
            (runtime / "dist").mkdir(parents=True)
            (runtime / "dist/mock-electron").touch()
            (runtime / "path.txt").write_text("mock-electron", encoding="utf-8")
            (runtime / "package.json").write_text('{"version":"44.13.2"}', encoding="utf-8")
            entry = launcher._entry(root / CAR.name, PROGRAM)
            pc = subprocess.run(["node", str(entry), "--check"], capture_output=True, text=True, check=True)
            self.assertIn("aidiy_piecar / Electron", pc.stdout)
            pi = subprocess.run([sys.executable, "-E", "-B", "-X", "utf8", str(root / CAR.name / "raspi/serve.py"), "--help"],
                                capture_output=True, encoding="utf-8", check=True)
            self.assertIn("--interface", pi.stdout)
            self.assertTrue((root / "piecar/raspi/runtime.json").exists())
            # 統合版のログ表示・保存で共用する依存ファイルの欠落を起動前に検出する。
            (root / "protocol/robo_logs.js").unlink()
            missing = subprocess.run(["node", str(entry), "--check"], capture_output=True)
            self.assertNotEqual(missing.returncode, 0)

    def test_setup_registers_one_command_and_removes_only_owned_paths(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy テスト 10% ") as tmp:
            home = Path(tmp).resolve()
            helper = launcher._helper()
            helper.launcher_directory = lambda command: home / "_AIDIY" / command / "bin"
            helper.ensure_launcher_path = Mock(return_value=True)
            helper.remove_launcher_path = Mock(return_value=True)
            name = PROGRAM
            shared = home / ".local/bin" / (name + ".cmd")
            project = helper.launcher_directory(name) / shared.name
            root = home / "frontend_robo/piecar"
            entry = launcher._entry(root, name)
            with patch.object(Path, "home", return_value=home), \
                    patch.object(launcher, "os", SimpleNamespace(name="nt", path=launcher.os.path)), \
                    patch.object(subprocess, "run") as run:
                launcher.install(root, name, helper=helper)
                run.assert_called_with(["node", entry, "--check"], cwd=root, check=True)
                self.assertEqual(set(shared.parent.iterdir()), {shared})
                self.assertEqual({p.name for p in (home / "_AIDIY").iterdir()}, {name})
                paths = (project, shared)
                for path in paths:
                    body = path.read_text(encoding="utf-8")
                    encoded, = re.findall(r"Buffer.from\('([^']+)'", body)
                    self.assertEqual(json.loads(base64.b64decode(encoded)), ["node.exe", str(entry)])
                    self.assertIn(" %*\nexit /b %errorlevel%", body)
                launcher.remove(root, name, helper=helper)
                self.assertFalse(any(p.exists() for p in paths))
                self.assertEqual([c.args[0] for c in helper.remove_launcher_path.call_args_list],
                                 [project.parent])
