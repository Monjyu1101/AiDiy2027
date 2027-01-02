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
import unittest
from unittest.mock import Mock, patch

ROBO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROBO))
from desktop import electron, launcher
from piecar import tools as car


class Launcher(unittest.TestCase):
    @unittest.skipIf(os.name == "nt", "This is the POSIX launcher integration test")
    @unittest.skipUnless(shutil.which("node"), "Node.js is required by the Electron launcher")
    def test_setup_installs_commands_and_cleanup_only_removes_owned(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy テスト ") as directory:
            home = Path(directory).resolve()
            robo = home / "frontend_robo"
            root = robo / "piecar"
            shutil.copytree(ROBO / "protocol", robo / "protocol")
            shutil.copytree(ROBO / "desktop", robo / "desktop")
            shutil.copytree(ROBO / "piecar", root,
                            ignore=shutil.ignore_patterns(".piecar", ".piecar.lock", "__pycache__", "node_modules"))
            work = root / ".piecar"
            exe = car._python(work, root)
            exe.parent.mkdir(parents=True)
            exe.touch()
            (work / "venv/pyvenv.cfg").touch()
            (work / ".owner").write_text(car.OWNER, encoding="utf-8")
            helper = launcher._helper()
            helper.launcher_directory = lambda name: home / "_AIDIY" / name / "bin"
            helper.ensure_launcher_path = Mock(return_value=True)
            real_run = subprocess.run

            def mocked_pip(cmd, **kwargs):
                if cmd[0] == exe:
                    return subprocess.CompletedProcess(cmd, 0)
                return real_run(cmd, **kwargs)

            def mock_electron(work, label, package_name):
                runtime = work / "node_modules/electron"
                (runtime / "dist").mkdir(parents=True)
                (runtime / "dist/mock-electron").touch()
                (runtime / "path.txt").write_text("mock-electron", encoding="utf-8")
                (runtime / "package.json").write_text('{"version":"44.13.2"}', encoding="utf-8")

            with patch.object(Path, "home", return_value=home), patch.object(launcher, "_helper", return_value=helper):
                with patch.object(subprocess, "run", side_effect=mocked_pip), \
                        patch.object(electron, "install_runtime", side_effect=mock_electron), \
                        patch.object(car, "prepare_piecar_hands", return_value=False), \
                        patch.object(car, "prepare_piecar_photo", return_value=False):
                    car.setup(root)
                shared = home / ".local/bin/aidiy_piecar"
                project = helper.launcher_directory("aidiy_piecar") / "aidiy_piecar"
                for path in (project, shared):
                    checked = real_run([path, "--check"], cwd=home, check=True, capture_output=True, text=True)
                    self.assertEqual(checked.stdout.strip(), "aidiy_piecar / Electron 44.13.2")
                    result = real_run([path, "--diagnostics"], cwd=home, check=True, capture_output=True, text=True)
                    self.assertFalse(json.loads(result.stdout)["vehicle_control"])
                # A command replaced by a different checkout must not be removed.
                shared.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
                car.cleanup(root)
                self.assertFalse(project.exists())
                self.assertTrue(shared.exists())
                self.assertFalse(work.exists())

    def test_repository_launchers_are_local_to_each_product(self):
        for program in launcher.PROGRAMS:
            root = ROBO / program.removeprefix("aidiy_")
            directory = root / "bin"
            with self.subTest(program=program):
                self.assertFalse((ROBO / program).exists())
                self.assertFalse((ROBO / f"{program}.cmd").exists())
                batch = (directory / f"{program}.cmd").read_text(encoding="utf-8")
                entry, = re.findall(r'node\.exe "%~dp0([^"]+)" %\*', batch)
                expected = root / program / "remote/launch.cjs"
                self.assertEqual((directory / entry.replace("\\", "/")).resolve(), expected)
                self.assertIn("exit /b %errorlevel%", batch.splitlines())
                shell = (directory / program).read_bytes()
                self.assertNotIn(b"\r", shell)
                self.assertIn(f'/{program}/remote/launch.cjs" "$@"', shell.decode("utf-8"))
                self.assertTrue(expected.is_file())

    def test_windows_command_is_ascii_and_restores_unicode_path(self):
        helper = launcher._helper()
        for program in launcher.PROGRAMS:
            entry = launcher._entry(Path("C:/作業 フォルダ 10%"), program)
            content = launcher._content(entry, helper, windows=True)
            self.assertTrue(next(line for line in content.splitlines() if line.startswith("node.exe")).isascii())
            encoded, = re.findall(r"Buffer.from\('([^']+)'", content)
            self.assertEqual(json.loads(base64.b64decode(encoded)), ["node.exe", str(entry)])
            self.assertIn(" %*\nexit /b %errorlevel%", content)

    @unittest.skipUnless(shutil.which("node"), "Node.js required")
    def test_bluetooth_programs_share_the_installer_and_diagnostics(self):
        with tempfile.TemporaryDirectory(prefix="AiDiy 起動 確認 ") as folder:
            home = Path(folder).resolve()
            helper = launcher._helper()
            helper.launcher_directory = Mock(side_effect=lambda name: home / "_AIDIY" / name / "bin")
            helper.ensure_launcher_path = Mock(return_value=True)
            helper.remove_launcher_path = Mock(return_value=True)
            with patch.object(Path, "home", return_value=home):
                for program, product, env in (("aidiy_tinybit","tinybit",".tinybit"),
                                              ("aidiy_piecar","piecar",".piecar"),
                                              ("aidiy_esp32dsp","esp32dsp",".esp32dsp")):
                    # 別機種のファイルや Vue の開発用依存がなくても起動できること。
                    robo = home / program / "frontend_robo"
                    root = robo / product
                    shutil.copytree(ROBO / "desktop", robo / "desktop")
                    shutil.copytree(ROBO / "protocol", robo / "protocol")
                    shutil.copytree(ROBO / product / program / "remote", root / program / "remote",
                                    ignore=shutil.ignore_patterns("node_modules", "__pycache__"))
                    if program == "aidiy_tinybit":
                        (root / "0_hardware").mkdir()
                        shutil.copy(ROBO / product / "0_hardware/Tinybit_TinybitPlus_Yahboom.jpg", root / "0_hardware")
                    if program == "aidiy_piecar":
                        shutil.copytree(ROBO / "piecar/assets", root / "assets")
                        shutil.copytree(ROBO / "piecar/raspi", root / "raspi")
                        shutil.copy(ROBO / "piecar/sd_image.py", root)
                    if program == "aidiy_esp32dsp":
                        shutil.copytree(ROBO / "fonts", robo / "fonts")
                        for rel in ("usb_transfer.py", "guide.css", "_index.html",
                                    "aidiy_esp32dsp/firmware/fonts.json",
                                    "aidiy_esp32dsp/_index.html", "3_プログラムガイド/_index.html"):
                            (root / rel).parent.mkdir(parents=True, exist_ok=True)
                            shutil.copy(ROBO / product / rel, root / rel)
                    runtime = root / env / "node_modules/electron"
                    (runtime / "dist").mkdir(parents=True)
                    (runtime / "dist/mock-electron").touch()
                    (runtime / "path.txt").write_text("mock-electron", encoding="utf-8")
                    (runtime / "package.json").write_text('{"version":"44.13.2"}', encoding="utf-8")
                    # 配布元の起動コマンドも別機種のないディレクトリから確認する。
                    shutil.copytree(ROBO / product / "bin", root / "bin")
                    command = root / "bin" / program
                    local = [str(command.with_suffix(".cmd"))] if os.name == "nt" else ["sh", str(command)]
                    checked = subprocess.run([*local, "--check"], cwd=home, check=True, capture_output=True)
                    self.assertEqual(checked.stdout.strip().decode(), program + " / Electron 44.13.2")
                    self.assertEqual(subprocess.run([*local, "--invalid"], cwd=home, capture_output=True).returncode, 2)
                    helper.launcher_directory.reset_mock()
                    launcher.install(root, program, helper=helper)
                    helper.launcher_directory.assert_called_once_with(program)
                    name = program + (".cmd" if os.name == "nt" else "")
                    project = home / "_AIDIY" / program / "bin" / name
                    shared = home / ".local/bin" / name
                    self.assertEqual(shared.read_bytes(), project.read_bytes())
                    def invoke(*args):
                        return subprocess.run([str(shared), *args], cwd=home, capture_output=True)
                    self.assertEqual(invoke("--check").stdout.strip().decode(), program+" / Electron 44.13.2")
                    result = invoke("--diagnostics")
                    self.assertEqual(result.returncode, 0, result.stderr)
                    values = json.loads(result.stdout)
                    self.assertEqual(values["component"], program)
                    self.assertEqual(values["stage"], "diagnostics-only")
                    self.assertIn("bluetooth_le", values)
                    self.assertFalse(values["vehicle_control"])
                    self.assertEqual(invoke("--check", "--diagnostics").returncode, 2)
                    self.assertEqual(invoke("--invalid").returncode, 2)
                    launcher.remove(home / "different", program, helper=helper)
                    self.assertTrue(project.exists() and shared.exists())
                    other_entry = launcher._entry(home / "other", program)
                    other = launcher._content(other_entry, helper, windows=os.name == "nt")
                    shared.write_text(other, encoding="utf-8")
                    helper.launcher_directory.reset_mock()
                    launcher.remove(root, program, helper=helper)
                    helper.launcher_directory.assert_called_once_with(program)
                    self.assertFalse(project.exists())
                    self.assertFalse(project.parent.exists())
                    self.assertEqual(shared.read_text(encoding="utf-8"), other)
            self.assertFalse(any(c.args[0] == home / ".local/bin" for c in helper.remove_launcher_path.call_args_list))

    def test_remove_only_empty_project_bins_and_preserve_settings(self):
        with tempfile.TemporaryDirectory() as folder:
            home = Path(folder).resolve()
            project = home / "_AIDIY/aidiy_piecar"
            directory = project / "bin"
            directory.mkdir(parents=True)
            profile = project / "piecar_wifi.json"
            profile.write_text("{}", encoding="utf-8")
            shared = home / ".local/bin"
            shared.mkdir(parents=True)
            helper = launcher._helper()
            helper.launcher_directory = Mock(return_value=directory)
            helper.remove_launcher_path = Mock(return_value=True)
            with patch.object(Path, "home", return_value=home):
                unrelated = directory / "local.txt"
                unrelated.touch()
                launcher.remove(home / "piecar", "aidiy_piecar", helper=helper)
                helper.remove_launcher_path.assert_not_called()
                self.assertTrue(unrelated.is_file())
                unrelated.unlink()
                for _ in range(2):
                    launcher.remove(home / "piecar", "aidiy_piecar", helper=helper)
                if os.name == "nt":
                    helper.remove_launcher_path.assert_called_once_with(directory)
                self.assertFalse(directory.exists())
                self.assertTrue(shared.is_dir())
                self.assertEqual(profile.read_text(encoding="utf-8"), "{}")

    def test_single_pc_launcher_points_to_local_electron(self):
        self.assertEqual([p for p in launcher.PROGRAMS if p.startswith("aidiy_piecar")], ["aidiy_piecar"])
        self.assertTrue(launcher._entry(ROBO / "piecar", "aidiy_piecar").is_file())
