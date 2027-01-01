# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""自動選択と CLI 入口のみ検証する。実削除・サービス停止は行わない。"""
import contextlib
import importlib.util
import io
from pathlib import Path
import tempfile
import subprocess
import sys
import unittest
from unittest.mock import patch


class CleanupAutoTests(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location(
            "cleanup_auto", Path(__file__).resolve().parents[2] / "_cleanup.py")
        self.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.enterContext(contextlib.redirect_stderr(io.StringIO()))

    def test_auto_matches_interactive_a_and_preserves_database(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        home = root / "local-home"
        database = home / ".aidiy" / "datas" / "core_v20261101.db"
        database.parent.mkdir(parents=True)
        database.write_bytes(b"preserved")
        (root / self.module.BACKEND_PATH / ".venv").mkdir(parents=True)
        with patch.object(self.module, "_read_single_key", side_effect=AssertionError("入力待ち")), \
                patch.object(self.module, "ask_start_mode", return_value=(True, True)) as start, \
                patch.object(Path, "home", return_value=home):
            auto = self.module.collect_cleanup_choices(root, auto=True)
            start.assert_not_called()
            interactive = self.module.collect_cleanup_choices(root)
        self.assertEqual(auto, interactive)
        self.assertNotIn("backend_sqlite", auto)
        self.assertFalse(auto["npm_uninstall"])
        self.assertTrue(auto["backend_envs"][".venv"])
        self.assertEqual(database.read_bytes(), b"preserved")

    def test_gemini_with_only_a_test_report(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        folder = root / self.module.COMMAND_GEMINI_PATH
        report = folder / "packages/core/junit.xml"
        report.parent.mkdir(parents=True)
        gemini = self.module._load_folder_module(self.module.COMMAND_GEMINI_PATH)
        with patch.object(gemini, "GEMINI_DIR", folder), \
                patch.object(self.module, "_load_folder_module", return_value=gemini), \
                patch.object(self.module, "_read_single_key", side_effect=AssertionError("入力待ち")):
            empty = self.module.collect_cleanup_choices(root, auto=True)
            self.assertIsNone(empty["gemini_dependencies"])
            report.write_text("<testsuites/>", encoding="utf-8")
            auto = self.module.collect_cleanup_choices(root, auto=True)
            self.assertIs(auto["gemini_dependencies"], True)
            with patch.object(self.module, "ask_start_mode", return_value=(True, False)), \
                    patch.object(self.module, "ask_yes_no", side_effect=lambda question, default: "テスト結果" not in question):
                interactive = self.module.collect_cleanup_choices(root)
            self.assertIs(interactive["gemini_dependencies"], False)
            self.assertTrue(report.is_file())

    def test_robo_selected_for_work_or_leftover_launcher_directory(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.assertFalse(self.module.collect_cleanup_choices(root, auto=True)["robo"])
        for product in ("tinybit", "piecar", "esp32dsp"):
            directory = root / "_AIDIY" / f"aidiy_{product}" / "bin"
            directory.mkdir(parents=True)
            self.assertTrue(self.module.collect_cleanup_choices(root, auto=True)["robo"])
            directory.rmdir()
        (root / "_AIDIY/aidiy_piecar/piecar_wifi.json").write_text("{}", encoding="utf-8")
        self.assertFalse(self.module.collect_cleanup_choices(root, auto=True)["robo"])
        work = root / self.module.ROBO_WORK_DIRS[0]
        work.mkdir(parents=True)
        self.assertTrue(self.module.collect_cleanup_choices(root, auto=True)["robo"])
        with patch.object(self.module, "ask_start_mode", return_value=(True, False)), \
                patch.object(self.module, "ask_yes_no", side_effect=lambda prompt, default: "Robo" not in prompt):
            self.assertFalse(self.module.collect_cleanup_choices(root)["robo"])

    def test_robo_delegates_to_existing_cleanup_and_reports_failure(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        script = root / "frontend_robo/_cleanup.py"
        script.parent.mkdir()
        script.touch()
        command = [sys.executable, "-B", str(script), "--auto"]
        with patch.object(self.module.subprocess, "run") as run:
            self.assertTrue(self.module.cleanup_robo(root))
            run.assert_called_once_with(command, cwd=script.parent, check=True)
            run.side_effect = subprocess.CalledProcessError(1, command)
            self.assertFalse(self.module.cleanup_robo(root))

    def test_main_routes_auto_and_interactive(self):
        for argv, auto in ((["--auto"], True), ([], False)):
            with self.subTest(argv=argv), \
                    patch.object(self.module, "collect_cleanup_choices", return_value={}) as collect, \
                    patch.object(self.module, "cleanup_stop_request", return_value=contextlib.nullcontext()), \
                    patch.object(self.module, "execute_cleanup", return_value=True) as execute:
                self.module.main(argv)
                collect.assert_called_once_with(self.module.BASE_DIR, auto=auto)
                execute.assert_called_once_with(self.module.BASE_DIR, {})

    def test_invalid_option_stops_before_cleanup(self):
        with patch.object(self.module, "collect_cleanup_choices") as collect, self.assertRaises(SystemExit) as result:
            self.module.main(["--aut"] + ["--unknown"])
        self.assertEqual(result.exception.code, 2)
        collect.assert_not_called()


if __name__ == "__main__":
    unittest.main()
