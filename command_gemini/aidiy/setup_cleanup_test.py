"""Run: python command_gemini/aidiy/setup_cleanup_test.py"""
from contextlib import redirect_stdout
import importlib.util
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


COMMAND_DIR = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(f"aidiy_gemini{name}", COMMAND_DIR / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class SetupCleanupTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "AiDiy test's 日本語"
        self.home = Path(tmp.name) / "home"
        self.home.mkdir()
        # Windows では環境全体を clear/update すると空文字の設定が子プロセスから消える。
        # ランチャーが使う値だけを試験用の辞書に隔離する。
        self.enterContext(patch.object(os, "environ", {
            "HOME": str(self.home), "USERPROFILE": str(self.home),
            "PATH": os.environ.get("PATH", os.defpath),
        }))
        self.dir = self.root / "command_gemini"
        self.entry = self.dir / "aidiy" / "aidiy_gemini.mjs"
        self.entry.parent.mkdir(parents=True)
        self.entry.write_text("console.log(JSON.stringify([process.cwd(), ...process.argv.slice(2)]));\n")
        self.setup = load("_setup")
        self.cleanup = load("_cleanup")
        for mod in (self.setup, self.cleanup):
            mod.PROJECT_ROOT = self.root
            mod.GEMINI_DIR = self.dir
            mod.ENTRY_PATH = self.entry
            mod.launcher_path = lambda mod=mod: mod._path_helper.launcher_directory("aidiy_gemini", self.root) / (
                "aidiy_gemini.cmd" if sys.platform == "win32" else "aidiy_gemini")
        self.bin = self.setup.launcher_path().parent
        self.shared = self.home / ".local/bin" / self.setup.launcher_path().name
        fake_home = patch.object(Path, "home", return_value=self.home)
        fake_home.start()
        self.addCleanup(fake_home.stop)
        for mod in (self.setup, self.cleanup):
            # Do not change the real user PATH on Windows.
            if sys.platform == "win32":
                for method in ("ensure_launcher_path", "remove_launcher_path"):
                    stub = patch.object(mod._path_helper, method, return_value=True)
                    stub.start()
                    self.addCleanup(stub.stop)

    def artifacts(self):
        targets = [self.dir / name for name in (
            "node_modules", "packages/cli/node_modules", "bundle",
            "packages/core/dist", "packages/devtools/dist", "packages/cli/src/generated",
        )]
        for target in targets:
            target.mkdir(parents=True)
        return targets

    def test_setup_builds_before_registration_and_stops_on_failure(self):
        for name in ("package.json", "package-lock.json"):
            (self.dir / name).write_text("{}")
        with patch.object(self.setup, "check_project_node_runtime", return_value=(True, "ok")), \
            patch.object(self.setup.shutil, "which", return_value="/npm"), \
            patch.object(self.setup, "run_command", side_effect=[True, False]) as run, \
            patch.object(self.setup, "verify_cli") as verify, \
            patch.object(self.setup, "install_standalone_launcher") as install:
            self.assertFalse(self.setup.setup())
            self.assertEqual([c.args[0][1:3] for c in run.call_args_list], [
                ["ci", "--ignore-scripts"], ["run", "bundle"]
            ])
            self.assertEqual(run.call_args.kwargs["env"]["GIT_COMMIT"], self.setup.PIN)
            verify.assert_not_called()
            install.assert_not_called()

    def test_setup_prints_work_directory_and_target_before_checks(self):
        output = io.StringIO()
        with patch.object(self.setup, "check_project_node_runtime") as check, redirect_stdout(output):
            self.assertFalse(self.setup.setup())
        check.assert_not_called()
        log = output.getvalue()
        directory = f"作業ディレクトリ: {self.dir}"
        target = "対象: Node.js / npm / Gemini CLI"
        self.assertLess(log.index("Gemini セットアップ"), log.index(directory))
        self.assertLess(log.index(directory), log.index(target))
        self.assertLess(log.index(target), log.index("package.json / package-lock.json が見つかりません"))
        self.assertIn(f"が見つかりません: {self.dir}", log)

    def test_setup_diagnoses_missing_npm_or_failed_ci(self):
        for name in ("package.json", "package-lock.json"):
            (self.dir / name).write_text("{}")
        for npm, expected in ((None, "npm が見つかりません。"), ("/npm", "npm ci に失敗しました。")):
            with self.subTest(npm=npm), \
                patch.object(self.setup, "check_project_node_runtime", return_value=(True, "ok")), \
                patch.object(self.setup.shutil, "which", return_value=npm), \
                patch.object(self.setup, "run_command", return_value=False) as run, \
                patch.object(self.setup, "print_error") as error:
                self.assertFalse(self.setup.setup())
                error.assert_called_once_with(f"Gemini: {expected}")
                if npm:
                    self.assertEqual(run.call_args.args[0][1], "ci")
                    self.assertEqual(run.call_args.kwargs["cwd"], self.dir)
                else:
                    run.assert_not_called()

    def test_auto_and_cancel_report_mode_without_changing_setup_result(self):
        with patch.object(sys, "argv", ["_setup.py", "--auto"]), \
            patch.object(self.setup, "ask_start_mode") as prompt, \
            patch.object(self.setup, "setup", return_value=True) as setup, \
            patch.object(self.setup, "print_info") as info:
            self.assertEqual(self.setup.main(), 0)
            prompt.assert_not_called()
            setup.assert_called_once_with()
            info.assert_called_once_with("AUTOモードで実行します。")
        with patch.object(sys, "argv", ["_setup.py"]), \
            patch.object(self.setup, "ask_start_mode", return_value=(False, False)), \
            patch.object(self.setup, "setup") as setup, \
            patch.object(self.setup, "print_warning") as warning:
            self.assertEqual(self.setup.main(), 0)
            setup.assert_not_called()
            warning.assert_called_once_with("セットアップをキャンセルしました。")

    @unittest.skipIf(sys.platform == "win32", "POSIX launcher execution")
    def test_repair_and_cleanup_preserve_other_launcher_and_state(self):
        import json

        state = self.home / ".gemini"
        state.mkdir()
        (state / "settings.json").write_text("{}")
        (self.dir / "package.json").write_text("{}")
        targets = self.artifacts()
        self.assertTrue(self.setup.install_standalone_launcher())
        result = subprocess.check_output([self.shared, "日本語 input"], cwd=self.home,
                                         env=dict(os.environ), encoding="utf-8")
        self.assertEqual(json.loads(result), [str(self.home), "日本語 input"])
        self.assertTrue(self.cleanup.cleanup({"gemini_dependencies": False}))
        self.assertTrue(all(target.exists() for target in targets))
        self.assertFalse(self.shared.exists())
        self.assertFalse(self.setup.launcher_path().exists())
        self.assertTrue(self.setup.install_standalone_launcher())
        other = self.shared.parent / "aidiy_pi"
        other.write_text("keep")
        self.shared.write_text('#!/bin/sh\nexec node /another/aidiy_gemini.mjs "$@"\n')
        self.assertTrue(self.cleanup.cleanup({"gemini_dependencies": True}))
        self.assertTrue(all(not target.exists() for target in targets))
        self.assertTrue((state / "settings.json").exists())
        self.assertTrue((self.dir / "package.json").exists())
        self.assertTrue(self.entry.exists())
        self.assertTrue(self.shared.exists())
        self.assertTrue(other.exists())
        self.assertFalse(self.setup.launcher_path().exists())

    def test_cleanup_test_outputs_follow_dependency_choice(self):
        packages = self.dir / "packages"
        targets = [packages / name / "coverage" for name in ("cli", "core")]
        for target in targets:
            target.mkdir(parents=True)
            (target / "index.html").write_text("report", encoding="utf-8")
        for name in ("cli", "core", "test-utils"):
            report = packages / name / "junit.xml"
            report.parent.mkdir(exist_ok=True)
            report.write_text("<testsuites/>", encoding="utf-8")
            targets.append(report)
        asset = packages / "devtools/src/_client-assets.ts"
        asset.parent.mkdir(parents=True)
        asset.write_text("// Auto-generated by esbuild.client.js — do not edit\n", encoding="utf-8")
        targets.append(asset)
        keep = (asset.with_name("server.ts"), packages / "other/coverage/junit.xml",
                packages / "core/src/fixtures/junit.xml", self.home / ".gemini/settings.json")
        for path in keep:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("keep", encoding="utf-8")
        self.assertTrue(self.cleanup.cleanup({"gemini_dependencies": False}))
        self.assertTrue(all(path.exists() for path in targets))
        self.assertTrue(self.cleanup.cleanup({"gemini_dependencies": True}))
        self.assertTrue(all(not path.exists() for path in targets))
        self.assertTrue(all(path.read_text(encoding="utf-8") == "keep" for path in keep))
        self.assertEqual(self.cleanup.collect_choices(), {"gemini_dependencies": None})

    def test_cleanup_file_only_auto_and_handwritten_asset(self):
        report = self.dir / "packages/core/junit.xml"
        report.parent.mkdir(parents=True)
        report.write_text("<testsuites/>", encoding="utf-8")
        self.cleanup.AUTO_MODE = True
        choices = self.cleanup.collect_choices()
        self.assertTrue(choices["gemini_dependencies"])
        asset = self.dir / "packages/devtools/src/_client-assets.ts"
        asset.parent.mkdir(parents=True)
        asset.write_text("export const local = true;", encoding="utf-8")
        folder = self.dir / "packages/cli/junit.xml"
        folder.mkdir(parents=True)
        self.assertTrue(self.cleanup.cleanup(choices))
        self.assertFalse(report.exists())
        self.assertTrue(asset.is_file())
        self.assertTrue(folder.is_dir())
        self.assertEqual(self.cleanup.collect_choices(), {"gemini_dependencies": None})

    def test_cleanup_file_failure_propagates(self):
        report = self.dir / "packages/cli/junit.xml"
        report.parent.mkdir(parents=True)
        report.write_text("<testsuites/>", encoding="utf-8")
        with patch.object(Path, "unlink", side_effect=PermissionError("locked")):
            self.assertFalse(self.cleanup.cleanup({"gemini_dependencies": True}))
        self.assertTrue(report.exists())

    def test_cleanup_removes_owned_link_but_never_follows_links(self):
        outside = self.root / "outside"
        (outside / "core" / "dist").mkdir(parents=True)
        (outside / "core" / "coverage").mkdir()
        (outside / "core" / "junit.xml").write_text("keep", encoding="utf-8")
        (outside / "node_modules").mkdir()
        for link, target in ((self.dir / "packages", outside), (self.dir / "node_modules", outside / "node_modules")):
            if sys.platform == "win32":
                import _winapi
                _winapi.CreateJunction(str(target), str(link))
            else:
                link.symlink_to(target, target_is_directory=True)
        self.assertTrue(self.cleanup.cleanup({"gemini_dependencies": True}))
        # 列挙後に親がリンクに入れ替わった場合も、削除直前の確認で止める。
        core = self.dir / "packages/core"
        with patch.object(self.cleanup, "find_dependency_dirs", return_value=[core / "coverage"]), \
             patch.object(self.cleanup, "find_dependency_files", return_value=[core / "junit.xml"]):
            self.assertFalse(self.cleanup.cleanup({"gemini_dependencies": True}))
        self.assertTrue((outside / "core" / "dist").exists())
        self.assertTrue((outside / "core" / "coverage").exists())
        self.assertTrue((outside / "core" / "junit.xml").exists())
        self.assertTrue((outside / "node_modules").exists())
        self.assertTrue(self.cleanup._is_directory_link(self.dir / "packages"))
        self.assertFalse((self.dir / "node_modules").exists())


if __name__ == "__main__":
    unittest.main()
