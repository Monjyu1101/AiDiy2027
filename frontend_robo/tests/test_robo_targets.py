"""Run from frontend_robo: python -m unittest discover -s tests."""
import contextlib
import io
import os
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
import _build as tinybit_build


class Targets(unittest.TestCase):
    def test_dispatch_and_report_both(self):
        order = []
        def fail():
            order.append("tinybit")
            raise ValueError("Tiny:bit fixture")
        with self.assertRaisesRegex(ValueError, "Tiny:bit fixture"):
            common.選択処理("all", fail, lambda: order.append("piecar-bt"), lambda: order.append("piecar-direct"), lambda: order.append("esp32dsp"))
        self.assertEqual(order, ["tinybit", "piecar-bt", "piecar-direct", "esp32dsp"])
        order.clear()
        common.選択処理("piecar", fail, lambda: order.append("piecar-bt"), lambda: order.append("piecar-direct"), lambda: order.append("esp32dsp"))
        self.assertEqual(order, ["piecar-bt", "piecar-direct"])

    def test_entrypoint_targets(self):
        for filename in ("_setup.py", "_build.py", "_cleanup.py"):
            with self.subTest(filename=filename):
                for args, expected in ((["--auto"], "all"), (["--target", "all"], "all"),
                                       (["--target", "piecar"], "piecar"),
                                       (["--target", "piecar-bt"], "piecar-bt"),
                                       (["--target", "piecar-direct"], "piecar-direct"),
                                       (["--target", "tinybit"], "tinybit"), (["--target", "esp32dsp"], "esp32dsp")):
                    with patch.object(sys, "argv", [filename, *args]), patch.object(common, "選択処理") as run:
                        runpy.run_path(str(ROBO / filename), run_name="__main__")
                        self.assertEqual(run.call_args.args[0], expected)

    def test_interactive_choices_from_all_three_entrypoints(self):
        scripts = {"_setup.py": "セットアップ", "_build.py": "ビルド", "_cleanup.py": "クリーンアップ"}
        options = [
            (["a"], "all", 1),
            (["y", "", "", "", ""], "all", 5),
            (["Y", "n", "y", "y", "n"], "piecar", 5),
            (["Y", "n", "y", "n", "n"], "piecar-bt", 5),
            (["Y", "n", "n", "y", "n"], "piecar-direct", 5),
            (["y", "y", "n", "n", "n"], "tinybit", 5),
            (["y", "n", "n", "n", "y"], "esp32dsp", 5),
            (["n"], None, 1),
            ([""], None, 1),
            (["y", "n", "n", "n", "n"], None, 5),
            (["?", "A"], "all", 2),
            ([EOFError()], None, 1),
            (["y", "y", EOFError()], None, 3),
        ]
        for filename, label in scripts.items():
            for answers, expected, count in options:
                default_auto = filename != "_cleanup.py"
                if answers == [""] and default_auto:
                    expected = "all"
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
                        self.assertEqual(ask.call_args_list[0].args[0], f"{label}しますか？ " + ("y/n/[a]auto ? " if default_auto else "y/[n]/a(auto) ? "))
                        if count == 5:
                            self.assertEqual([c.args[0] for c in ask.call_args_list[1:]],
                                             ["Tiny:bit [Y]/n ? ", "PieCar-BT [Y]/n ? ", "PieCar-Direct [Y]/n ? ", "esp32dsp [Y]/n ? "])

    def test_setup_and_build_display_each_heading_before_running_module(self):
        for filename, operation in (("_setup.py", "セットアップ"), ("_build.py", "ビルド")):
            for flags, labels in (([], ["Tiny:bit", "PieCar-BT", "PieCar-Direct", "esp32dsp"]),
                                  (["--target", "piecar"], ["PieCar-BT", "PieCar-Direct"])):
                actual_dispatch = common.選択処理
                with self.subTest(filename=filename, flags=flags), contextlib.redirect_stdout(io.StringIO()) as output:
                    with (
                        patch.object(sys, "argv", [filename, *flags]),
                        patch("builtins.input", return_value=""),
                        patch.object(common, "setup_piecar", side_effect=lambda: print("処理: PieCar-BT")),
                        patch.object(common, "setup_piecar_direct", side_effect=lambda: print("処理: PieCar-Direct")),
                        patch.object(common, "build_piecar", side_effect=lambda *_: print("処理: PieCar-BT")),
                        patch.object(common, "build_piecar_direct", side_effect=lambda *_: print("処理: PieCar-Direct")),
                        patch("esp32dsp.tools.setup"),
                        patch("esp32dsp.tools.build"),
                        patch.object(common, "選択処理") as dispatch,
                    ):
                        # 親自身が定義している Tiny:bit の処理は起動せず、表示と振り分けだけを確認する。
                        def simulate(target, tinybit, piecar_bt, piecar_direct, esp32dsp, *, operation):
                            actual_dispatch(target, lambda: print("処理: Tiny:bit"), piecar_bt,
                                                 piecar_direct, lambda: print("処理: esp32dsp"), operation=operation)
                        dispatch.side_effect = simulate
                        runpy.run_path(str(ROBO / filename), run_name="__main__")
                    log = output.getvalue()
                    for label in labels:
                        band = f'{"=" * 60}\n{label} {operation}\n{"=" * 60}'
                        self.assertEqual(log.count(band), 1)
                        self.assertLess(log.index(band), log.index(f"処理: {label}"))
                    for omitted in {"Tiny:bit", "PieCar-BT", "PieCar-Direct", "esp32dsp"} - set(labels):
                        self.assertNotIn(f"{omitted} {operation}\n", log)

    def test_parent_heading_lists_bt_and_direct_separately(self):
        for filename, operation in (("_setup.py", "セットアップ"), ("_build.py", "ビルド"),
                                    ("_cleanup.py", "クリーンアップ")):
            with (
                self.subTest(filename=filename),
                patch.object(sys, "argv", [filename, "--auto"]),
                patch.object(common, "選択処理"),
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                runpy.run_path(str(ROBO / filename), run_name="__main__")
            self.assertIn(f"Robo (Tiny:bit / PieCar-BT / PieCar-Direct / esp32dsp) {operation}\n",
                          output.getvalue())

    def test_apply_and_replace_routing(self):
        for flag, expected, callback in (("--apply", "tinybit", 1), ("--replace-piecar", "piecar-bt", 2), ("--replace-piecar-direct", "piecar-direct", 3)):
            with patch.object(sys, "argv", ["_build.py", flag]), patch.object(common, "選択処理") as run:
                runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
                self.assertEqual(run.call_args.args[0], expected)
                self.assertTrue(callable(run.call_args.args[callback]))

    def test_build_summary_separates_failed_products_from_optional_skip(self):
        from esp32dsp import tools as esp32

        dispatch = common.選択処理

        def _optional_skip(*, optional):
            self.assertTrue(optional)
            common.info("esp32dsp ファームウェアのビルドをスキップ: Arduino CLI が見つかりません。")

        with (
            patch.object(sys, "argv", ["_build.py", "--auto"]),
            patch.object(common, "build_piecar", side_effect=ValueError(
                "Linux / WSL のビルドに失敗しました。\nディストリビューションがインストールされていません。\n追加詳細")),
            patch.object(common, "build_piecar_direct", side_effect=ValueError("起動用イメージを検証できません。")),
            patch.object(esp32, "build", side_effect=_optional_skip),
            # The script defines Tiny:bit's build locally; bypass only that callback.
            patch.object(common, "選択処理", wraps=lambda target, tiny, bt, direct, esp, **kw:
                         dispatch(target, lambda: None, bt, direct, esp, **kw)),
            contextlib.redirect_stdout(io.StringIO()) as progress,
            contextlib.redirect_stderr(io.StringIO()) as output,
        ):
            with self.assertRaises(SystemExit) as caught:
                runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
        self.assertEqual(caught.exception.code, 1)
        self.assertIn("esp32dsp ファームウェアのビルドをスキップ", progress.getvalue())
        summary = output.getvalue().split("[NG] Robo ビルド結果: 失敗した製品\n", 1)[1]
        self.assertEqual(summary.splitlines(), [
            "[NG] PieCar-BT: Linux / WSL のビルドに失敗しました。 ディストリビューションがインストールされていません。",
            "[NG] PieCar-Direct: 起動用イメージを検証できません。",
        ])
        self.assertIn("追加詳細", output.getvalue())

    def test_reject_incompatible_target(self):
        for args in (("--target", "tinybit", "--replace-piecar"), ("--target", "piecar", "--apply")):
            with patch.object(sys, "argv", ["_build.py", *args]), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as error:
                    runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
                self.assertEqual(error.exception.code, 2)


class TinyBitBuild(unittest.TestCase):
    def test_test_output_and_distribution_gate(self):
        for apply, fail in ((False, False), (True, False), (True, True)):
            with self.subTest(apply=apply, fail=fail), tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp)
                product = path / "tinybit"
                work = product / ".tinybit"
                modules = work / "node_modules"
                cli = modules / "pxt/cli.js"
                cli.parent.mkdir(parents=True)
                cli.touch()
                source = product / "aidiy_tinybit/firmware"
                source.mkdir(parents=True)
                for filename in ("main.ts", "voice.ts", "pxt.json"):
                    (source / filename).touch()
                hex_file = source / "tinybit-plus-ble.hex"
                hex_file.write_bytes(b"original")
                def run(*args, cwd, **kwargs):
                    if "--test" in args and fail:
                        raise subprocess.CalledProcessError(1, args, output=b"FAILED fixture")
                    if args[-1] == "build":
                        (cwd / "built").mkdir()
                        (cwd / "built/binary.hex").write_bytes(b":" + b"0" * 100000 + b"\n:00000001FF\n")
                with (
                    patch.multiple(tinybit_build, 製品=product, 環境=work, モジュール=modules),
                    patch.object(tinybit_build, "専用か確認"),
                    patch.dict(os.environ, {"HTTPS_PROXY": "http://proxy.invalid:8080", "NO_PROXY": "localhost"}, clear=True),
                    patch.object(tinybit_build, "実行", side_effect=run) as execute,
                    contextlib.redirect_stderr(io.StringIO()) as errors,
                    contextlib.redirect_stdout(io.StringIO()),
                ):
                    if fail:
                        with self.assertRaisesRegex(ValueError, "配布用 HEX は更新しません"):
                            tinybit_build.build(apply)
                    else:
                        tinybit_build.build(apply)
                self.assertEqual(any("--test" in c.args for c in execute.call_args_list), apply)
                self.assertEqual(any("build" in c.args for c in execute.call_args_list), not fail)
                self.assertEqual("FAILED fixture" in errors.getvalue(), fail)
                self.assertEqual(hex_file.read_bytes() != b"original", apply and not fail)
                for call in execute.call_args_list:
                    if call.args[-1] in ("install", "build"):
                        env = call.kwargs["env"]
                        self.assertEqual(env["NODE_USE_ENV_PROXY"], "1")
                        self.assertEqual(env["HTTPS_PROXY"], "http://proxy.invalid:8080")
                        self.assertEqual(env["NO_PROXY"], "localhost")


class PieCarWork(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve() / "piecar_bt"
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

    def test_build_delegates_verification_without_second_full_read(self):
        self.make_owned()
        exe = common._python(self.work, self.root)
        exe.parent.mkdir(parents=True)
        exe.touch()
        builder = self.root / "_build.py"
        builder.touch()
        for replace in (False, True):
            cmd = [exe, "-B", "-X", "utf8", builder] + (["--replace"] if replace else [])
            result = subprocess.CompletedProcess(cmd, 0, stderr="")
            with patch.object(subprocess, "run", return_value=result) as run:
                common.build_piecar(replace, self.root)
            run.assert_called_once_with(cmd, cwd=self.root, stderr=subprocess.PIPE, encoding="utf-8", errors="replace")

    def test_build_passes_child_stderr_to_caller(self):
        self.make_owned()
        exe = common._python(self.work, self.root)
        exe.parent.mkdir(parents=True)
        exe.touch()
        (self.root / "_build.py").touch()
        result = subprocess.CompletedProcess([], 1, stderr="piecar_bt: Linux / WSL のビルドに失敗しました。\nディストリビューションがインストールされていません。\n")
        with patch.object(subprocess, "run", return_value=result):
            with self.assertRaisesRegex(ValueError, "^Linux / WSL"):
                common.build_piecar(root=self.root)


class IndependentPieCar(unittest.TestCase):
    def test_cleanup_only_checks_and_removes_the_selected_environment(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            bt, direct, shared = [root / name for name in ("piecar_bt", "piecar_direct", "piecar")]
            for product, owner in ((bt, common.OWNER), (direct, "aidiy_piecar_direct_v1"), (shared, common.OWNER)):
                work = product / ".piecar"
                work.mkdir(parents=True)
                (work / ".owner").write_text(owner, encoding="utf-8")
                (work / "fixture").write_text("preserve", encoding="utf-8")
            with patch.object(common.launcher, "remove") as remove, \
                    patch.object(common, "check_closed", wraps=common.check_closed) as check:
                common.cleanup_piecar_direct(direct)
                check.assert_called_once_with(direct / ".piecar", "PieCar-Direct")
                remove.assert_called_once_with(direct, "aidiy_piecar_direct")
                self.assertFalse((direct / ".piecar").exists())
                self.assertTrue((bt / ".piecar/fixture").exists())
                check.reset_mock()
                common.cleanup_piecar(bt)
                check.assert_called_once_with(bt / ".piecar", "PieCar-BT")
                self.assertFalse((bt / ".piecar").exists())
                self.assertTrue((shared / ".piecar/fixture").exists())

    def test_standalone_scripts_route_to_only_their_version(self):
        for product, suffix in (("piecar_bt",""),("piecar_direct","_direct")):
            for action in ("setup","cleanup"):
                with self.subTest(product=product, action=action), patch.object(sys,"argv",[f"_{action}.py"]), \
                     patch.object(common, action + "_piecar" + suffix) as run:
                    runpy.run_path(str(ROBO / product / f"_{action}.py"),run_name="__main__")
                    run.assert_called_once_with()


class esp32dsp(unittest.TestCase):
    def test_product_setup_build_cleanup_share_the_renamed_paths(self):
        from esp32dsp import tools
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve() / "esp32dsp"
            root.mkdir()
            work = root / ".esp32dsp"
            bundled = root.parent / "fonts" / "esp32dsp-jp-v1.bin"
            def compile_firmware(command, *, cwd, check):
                self.assertEqual(command[-1], str(root / "aidiy_esp32dsp/firmware/esp32dsp"))
                self.assertIn(f'compiler.S.extra_flags="-Wa,-I{bundled.parent.as_posix()}"', command)
                output = Path(command[command.index("--output-dir") + 1])
                output.mkdir()
                (output / "esp32dsp.ino.bin").touch()
            with patch.object(tools.electron, "check_closed"), \
                 patch.object(tools, "firmware_font", return_value=(root / "fonts.json", bundled)) as font, \
                 patch.object(tools, "setup_usb") as prepare_usb, \
                 patch.object(tools.electron, "setup_reuse") as reuse, \
                 patch.object(tools.electron, "install_runtime") as runtime, \
                 patch.object(tools.launcher, "install") as install, \
                 patch.object(tools.launcher, "remove") as remove, \
                 patch.object(tools.shutil, "which", return_value="arduino-cli"), \
                 patch.object(tools.subprocess, "run", side_effect=compile_firmware):
                cache = reuse.return_value[0]
                reuse.return_value = (cache, "fixture")
                cache.ready.return_value = False
                tools.setup(root)
                font.assert_not_called()
                if sys.platform == "win32":
                    prepare_usb.assert_called_once_with(work)
                runtime.assert_called_once_with(work, "esp32dsp", "aidiy-esp32dsp-runtime")
                install.assert_called_once_with(root, "aidiy_esp32dsp")
                tools.build(root)
                font.assert_called_once_with(root)
                self.assertTrue((work / "firmware/esp32dsp.ino.bin").is_file())
                tools.cleanup(root)
                remove.assert_called_once_with(root, "aidiy_esp32dsp")
                self.assertFalse(work.exists())
