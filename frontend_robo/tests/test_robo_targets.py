"""Run from frontend_robo: python -m unittest discover -s tests."""
import contextlib
import io
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROBO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROBO))
import _robo_targets as common


class Targets(unittest.TestCase):
    def test_dispatch_and_report_both(self):
        order = []
        def fail():
            order.append("tinybit")
            raise ValueError("Tiny:bit fixture")
        with self.assertRaisesRegex(ValueError, "Tiny:bit fixture"):
            common.選択処理("all", fail, lambda: order.append("piecar"))
        self.assertEqual(order, ["tinybit", "piecar"])
        order.clear()
        common.選択処理("piecar", fail, lambda: order.append("piecar"))
        self.assertEqual(order, ["piecar"])

    def test_entrypoint_targets(self):
        for filename in ("_setup.py", "_build.py", "_cleanup.py"):
            with self.subTest(filename=filename):
                for args, expected in ((["--auto"], "all"), (["--target", "all"], "all"),
                                       (["--target", "piecar"], "piecar"),
                                       (["--target", "tinybit"], "tinybit")):
                    with patch.object(sys, "argv", [filename, *args]), patch.object(common, "選択処理") as run:
                        runpy.run_path(str(ROBO / filename), run_name="__main__")
                        self.assertEqual(run.call_args.args[0], expected)

    def test_interactive_choices_from_all_three_entrypoints(self):
        scripts = {"_setup.py": "セットアップ", "_build.py": "ビルド", "_cleanup.py": "クリーンアップ"}
        options = [
            (["a"], "all", 1),
            (["y", "", ""], "all", 3),
            (["Y", "n", "y"], "piecar", 3),
            (["y", "y", "n"], "tinybit", 3),
            (["n"], None, 1),
            ([""], None, 1),
            (["y", "n", "n"], None, 3),
            (["?", "A"], "all", 2),
            ([EOFError()], None, 1),
            (["y", "y", EOFError()], None, 3),
        ]
        for filename, label in scripts.items():
            for answers, expected, count in options:
                with self.subTest(filename=filename, answers=answers), contextlib.redirect_stdout(io.StringIO()):
                    with patch.object(sys, "argv", [filename]), patch("builtins.input", side_effect=answers) as ask, patch.object(common, "選択処理") as run:
                        if expected is None:
                            with self.assertRaises(SystemExit) as stopped:
                                runpy.run_path(str(ROBO / filename), run_name="__main__")
                            self.assertEqual(stopped.exception.code, 0)
                            run.assert_not_called()
                        else:
                            runpy.run_path(str(ROBO / filename), run_name="__main__")
                            self.assertEqual(run.call_args.args[0], expected)
                        self.assertEqual(ask.call_count, count)
                        self.assertEqual(ask.call_args_list[0].args[0], f"{label}しますか？ y/n/[a]auto ? ")
                        if count == 3:
                            self.assertEqual([c.args[0] for c in ask.call_args_list[1:]],
                                             ["Tinybit [Y]/n ? ", "PieCar  [Y]/n ? "])

    def test_apply_legacy_and_replace_routing(self):
        for flag, expected, callback in (("--apply", "tinybit", 1), ("--replace-piecar", "piecar", 2)):
            with patch.object(sys, "argv", ["_build.py", flag]), patch.object(common, "選択処理") as run:
                runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
                self.assertEqual(run.call_args.args[0], expected)
                self.assertTrue(callable(run.call_args.args[callback]))

    def test_reject_incompatible_target(self):
        for args in (("--target", "tinybit", "--replace-piecar"), ("--target", "piecar", "--apply")):
            with patch.object(sys, "argv", ["_build.py", *args]), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as error:
                    runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
                self.assertEqual(error.exception.code, 2)


class PieCarWork(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve() / "piecar"
        self.root.mkdir()
        self.work = self.root / ".piecar"

    def make_owned(self):
        self.work.mkdir()
        (self.work / ".owner").write_text(common.OWNER, encoding="utf-8")

    def test_unowned_is_not_deleted_and_lock_is_released(self):
        self.work.mkdir()
        important = self.work / "data.txt"
        important.touch()
        with self.assertRaisesRegex(ValueError, "所有印"):
            common.cleanup_piecar(self.root)
        self.assertTrue(important.exists())
        self.assertFalse((self.root / ".piecar.lock").exists())

    def test_cleanup_only_managed_work_and_is_idempotent(self):
        self.make_owned()
        (self.work / "temp.bin").touch()
        (self.root / "README.md").touch()
        (self.root / "piecar-fat32.img").touch()
        common.cleanup_piecar(self.root)
        common.cleanup_piecar(self.root)
        self.assertFalse(self.work.exists())
        self.assertTrue((self.root / "README.md").exists())
        self.assertTrue((self.root / "piecar-fat32.img").exists())

    def test_busy_refuses_cleanup(self):
        self.make_owned()
        (self.root / ".piecar.lock").mkdir()
        with self.assertRaisesRegex(ValueError, "別の処理"):
            common.cleanup_piecar(self.root)
        self.assertTrue(self.work.exists())

    def test_build_forwards_overwrite_and_always_reopens(self):
        self.make_owned()
        exe = common._python(self.work, self.root)
        exe.parent.mkdir(parents=True)
        exe.touch()
        builder = self.root.with_name("piecar_bt") / "_build.py"
        builder.parent.mkdir()
        builder.touch()
        with patch.object(subprocess, "run") as run:
            common.build_piecar(True, self.root)
        cmd, verify = [r.args[0] for r in run.call_args_list]
        self.assertEqual(cmd[-2:], [builder, "--replace"])
        self.assertEqual(verify[-2:], [builder, "--check"])
