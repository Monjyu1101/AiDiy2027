"""Verify the Windows command and alias without touching a real installation."""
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
        alias = (ROBO / "aidiy_piecar.cmd").read_text()
        self.assertIn('"%~dp0aidiy_piecar_direct.cmd" %*', alias.splitlines())
        batch = (ROBO / "aidiy_piecar_direct.cmd").read_text()
        entry, = re.findall(r'node\.exe "%~dp0([^"]+)" %\*', batch)
        self.assertEqual(ROBO / entry.replace("\\", "/"),
                         launcher._entry(DIRECT, launcher.PIECAR_DIRECT))
        self.assertTrue((ROBO / entry.replace("\\", "/")).is_file())
        self.assertIn("exit /b %errorlevel%", batch.splitlines())

    @unittest.skipUnless(shutil.which("node"), "Node.js required")
    def test_direct_entries_do_not_require_bt_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for source in (ROBO / "desktop", ROBO / "piecar/assets", ROBO / "piecar/raspi", DIRECT):
                shutil.copytree(source, root / source.relative_to(ROBO),
                                ignore=shutil.ignore_patterns(".piecar", ".piecar-direct", "__pycache__"))
            shutil.copy(ROBO / "piecar/sd_image.py", root / "piecar")
            runtime = root / "piecar_direct/.piecar/node_modules/electron"
            (runtime / "dist").mkdir(parents=True)
            (runtime / "dist/mock-electron").touch()
            (runtime / "path.txt").write_text("mock-electron", encoding="utf-8")
            (runtime / "package.json").write_text('{"version":"44.13.2"}', encoding="utf-8")
            entry = launcher._entry(root / DIRECT.name, launcher.PIECAR_DIRECT)
            pc = subprocess.run(["node", str(entry), "--check"], capture_output=True, text=True, check=True)
            self.assertIn("aidiy_piecar_direct / Electron", pc.stdout)
            pi = subprocess.run([sys.executable, "-E", "-B", "-X", "utf8", str(root / DIRECT.name / "raspi/serve.py"), "--help"],
                                capture_output=True, encoding="utf-8", check=True)
            self.assertIn("--interface", pi.stdout)
            self.assertFalse((root / "piecar_bt").exists())

    def test_setup_changes_only_owned_alias_and_preserves_it_during_bt_cleanup(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy テスト 10% ") as tmp:
            home = Path(tmp).resolve()
            helper = launcher._helper()
            helper.launcher_directory = lambda command: home / "_AIDIY" / command / "bin"
            helper.ensure_launcher_path = Mock(return_value=True)
            helper.remove_launcher_path = Mock(return_value=True)
            name = "aidiy_piecar"
            shared = home / ".local/bin" / (name + ".cmd")
            old_project = helper.launcher_directory(name) / shared.name
            root = home / "frontend_robo/piecar_direct"
            bt_root = root.parent / "piecar"
            direct_entry = launcher._entry(root, launcher.PIECAR_DIRECT)
            old_entry = bt_root / name / "remote/launch.cjs"
            other = b"@echo custom alias\r\n"
            shared.parent.mkdir(parents=True)
            shared.write_bytes(other)
            with patch.object(Path, "home", return_value=home), \
                    patch.object(launcher, "os", SimpleNamespace(name="nt", path=launcher.os.path)), \
                    patch.object(subprocess, "run") as run:
                with self.assertRaisesRegex(ValueError, "別の配置元"):
                    launcher.install(root, launcher.PIECAR_DIRECT, helper=helper)
                self.assertEqual(shared.read_bytes(), other)
                self.assertFalse(old_project.exists())

                for path in (shared, old_project):
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text(launcher._content(old_entry, helper, windows=True), encoding="utf-8")
                launcher.install(root, launcher.PIECAR_DIRECT, helper=helper)
                run.assert_called_with(["node", direct_entry, "--check"], cwd=root, check=True)
                canonical = (helper.launcher_directory(launcher.PIECAR_DIRECT) /
                             (launcher.PIECAR_DIRECT + ".cmd"))
                for path in (canonical, shared, old_project):
                    body = path.read_text(encoding="utf-8")
                    encoded, = re.findall(r"Buffer.from\('([^']+)'", body)
                    self.assertEqual(json.loads(base64.b64decode(encoded)), ["node.exe", str(direct_entry)])
                    self.assertIn(" %*\nexit /b %errorlevel%", body)
                launcher.remove(bt_root.with_name("piecar_bt"), launcher.PIECAR_BT, helper=helper)
                self.assertTrue(canonical.exists() and shared.exists() and old_project.exists())
                launcher.remove(root, launcher.PIECAR_DIRECT, helper=helper)
                self.assertFalse(canonical.exists() or shared.exists() or old_project.exists())
