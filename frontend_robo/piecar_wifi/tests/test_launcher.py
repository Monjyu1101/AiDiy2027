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

DIRECT = Path(__file__).resolve().parents[1]
ROBO = DIRECT.parent
sys.path.insert(0, str(ROBO))
import _robo_launcher as launcher


class DirectLauncherTest(unittest.TestCase):
    def test_repo_cmd_forwards_to_direct(self):
        batch = (ROBO / "aidiy_piecar_wifi.cmd").read_text(encoding="utf-8")
        entry, = re.findall(r'node\.exe "%~dp0([^"]+)" %\*', batch)
        self.assertEqual(ROBO / entry.replace("\\", "/"),
                         launcher._entry(DIRECT, launcher.PIECAR_WIFI))
        self.assertTrue((ROBO / entry.replace("\\", "/")).is_file())
        self.assertIn("exit /b %errorlevel%", batch.splitlines())

    @unittest.skipUnless(shutil.which("node"), "Node.js required")
    def test_direct_entries_do_not_require_bt_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for source in (ROBO / "desktop", ROBO / "piecar/assets", ROBO / "piecar/raspi", ROBO / "protocol", DIRECT):
                shutil.copytree(source, root / source.relative_to(ROBO),
                                ignore=shutil.ignore_patterns(".piecar*", "__pycache__"))
            shutil.copy(ROBO / "piecar/sd_image.py", root / "piecar")
            runtime = root / "piecar_wifi/.piecar/node_modules/electron"
            (runtime / "dist").mkdir(parents=True)
            (runtime / "dist/mock-electron").touch()
            (runtime / "path.txt").write_text("mock-electron", encoding="utf-8")
            (runtime / "package.json").write_text('{"version":"44.13.2"}', encoding="utf-8")
            entry = launcher._entry(root / DIRECT.name, launcher.PIECAR_WIFI)
            pc = subprocess.run(["node", str(entry), "--check"], capture_output=True, text=True, check=True)
            self.assertIn("aidiy_piecar_wifi / Electron", pc.stdout)
            pi = subprocess.run([sys.executable, "-E", "-B", "-X", "utf8", str(root / DIRECT.name / "raspi/serve.py"), "--help"],
                                capture_output=True, encoding="utf-8", check=True)
            self.assertIn("--interface", pi.stdout)
            self.assertFalse((root / "piecar_bt").exists())

    def test_setup_registers_wifi_and_alias_and_bt_cleanup_preserves_both(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy テスト 10% ") as tmp:
            home = Path(tmp).resolve()
            helper = launcher._helper()
            helper.launcher_directory = lambda command: home / "_AIDIY" / command / "bin"
            helper.ensure_launcher_path = Mock(return_value=True)
            helper.remove_launcher_path = Mock(return_value=True)
            name = launcher.PIECAR_WIFI
            shared = home / ".local/bin" / (name + ".cmd")
            project = helper.launcher_directory(name) / shared.name
            root = home / "frontend_robo/piecar_wifi"
            direct_entry = launcher._entry(root, name)
            with patch.object(Path, "home", return_value=home), \
                    patch.object(launcher, "os", SimpleNamespace(name="nt", path=launcher.os.path)), \
                    patch.object(subprocess, "run") as run:
                launcher.install(root, name, helper=helper)
                run.assert_called_with(["node", direct_entry, "--check"], cwd=root, check=True)
                alias = launcher.PIECAR_ALIAS
                shared_alias = shared.with_name(alias + ".cmd")
                project_alias = helper.launcher_directory(alias) / shared_alias.name
                self.assertEqual(set(shared.parent.iterdir()), {shared, shared_alias})
                self.assertEqual({p.name for p in (home / "_AIDIY").iterdir()}, {name, alias})
                paths = (project, shared, project_alias, shared_alias)
                for path in paths:
                    body = path.read_text(encoding="utf-8")
                    encoded, = re.findall(r"Buffer.from\('([^']+)'", body)
                    self.assertEqual(json.loads(base64.b64decode(encoded)), ["node.exe", str(direct_entry)])
                    self.assertIn(" %*\nexit /b %errorlevel%", body)
                launcher.remove(root.with_name("piecar_bt"), launcher.PIECAR_BT, helper=helper)
                self.assertTrue(all(p.exists() for p in paths))
                launcher.remove(root, name, helper=helper)
                self.assertFalse(any(p.exists() for p in paths))
                self.assertEqual([c.args[0] for c in helper.remove_launcher_path.call_args_list],
                                 [project.parent, project_alias.parent])
