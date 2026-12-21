"""Exercise the installed entry point without a rover or radio."""
import base64
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from threading import Thread
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError
from urllib.request import urlopen

ROBO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROBO))
sys.path.insert(0, str(ROBO / "piecar/aidiy_piecar"))
import _piecar_launcher as launcher
import _robo_targets as common
import launch


class Launcher(unittest.TestCase):
    @unittest.skipIf(os.name == "nt", "This is the POSIX launcher integration test")
    def test_setup_installs_commands_and_cleanup_only_removes_owned(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy テスト ") as directory:
            home = Path(directory).resolve()
            root = home / "piecar"
            shutil.copytree(ROBO / "piecar", root, ignore=shutil.ignore_patterns(".piecar", ".piecar.lock"))
            work = root / ".piecar"
            exe = common._python(work, root)
            exe.parent.mkdir(parents=True)
            exe.touch()
            (work / ".owner").write_text(common.OWNER, encoding="utf-8")
            helper = launcher._helper()
            helper.launcher_directory = lambda _: home / "_AIDIY/aidiy_piecar/bin"
            helper.ensure_launcher_path = Mock(return_value=True)
            real_run = subprocess.run

            def mocked_pip(cmd, **kwargs):
                if cmd[0] == exe:
                    return subprocess.CompletedProcess(cmd, 0)
                return real_run(cmd, **kwargs)

            with patch.object(Path, "home", return_value=home), patch.object(launcher, "_helper", return_value=helper):
                with patch.object(subprocess, "run", side_effect=mocked_pip):
                    common.setup_piecar(root)
                shared = home / ".local/bin/aidiy_piecar"
                project = helper.launcher_directory("aidiy_piecar") / "aidiy_piecar"
                for path in (project, shared):
                    checked = real_run([path, "--check"], cwd=home, check=True, capture_output=True, text=True)
                    self.assertIn("[OK] aidiy_piecar", checked.stdout)
                    result = real_run([path, "--diagnostics"], cwd=home, check=True, capture_output=True, text=True)
                    self.assertFalse(json.loads(result.stdout)["vehicle_control"])
                # A command replaced by a different checkout must not be removed.
                shared.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
                common.cleanup_piecar(root)
                self.assertFalse(project.exists())
                self.assertTrue(shared.exists())
                self.assertFalse(work.exists())

    def test_windows_command_is_ascii_and_restores_unicode_path(self):
        entry = Path("C:/作業 フォルダ/piecar/launch.py")
        with patch.object(launcher.shutil, "which", side_effect=lambda exe: exe if exe == "python.exe" else None):
            content = launcher._content(entry, "rem aidiy-launcher-owner: 作業", windows=True)
        self.assertTrue(next(line for line in content.splitlines() if line.startswith("python.exe")).isascii())
        encoded, = re.findall(r"b64decode\('([^']+)'\)", content)
        self.assertEqual(base64.b64decode(encoded).decode(), str(entry))
        self.assertIn(" %*\nexit /b %errorlevel%", content)

    def test_remote_only_serves_explicit_files_on_loopback(self):
        with launch.make_server({"/": (b"test page", "text/html")}) as server:
            self.assertEqual(server.server_address[0], "127.0.0.1")
            thread = Thread(target=server.serve_forever)
            thread.start()
            try:
                url = f"http://127.0.0.1:{server.server_port}"
                with urlopen(url, timeout=5) as response:
                    self.assertEqual(response.read(), b"test page")
                with self.assertRaises(HTTPError) as error:
                    urlopen(url + "/piecar_check.py", timeout=5)
                self.assertEqual(error.exception.code, 404)
            finally:
                server.shutdown()
                thread.join()
