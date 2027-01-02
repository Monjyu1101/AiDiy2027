"""Run from frontend_robo: python -m unittest discover -s tests."""
import contextlib
import io
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

ROBO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROBO))
from desktop import cli, electron, launcher, workspace
from piecar import tools as car
from tinybit import tools as tinybit


class Targets(unittest.TestCase):
    def test_single_product_checkout(self):
        # 他機種を配置しない。起動元の Python に読み込み済みのモジュールも使わない。
        script = """
import importlib, runpy, sys
from pathlib import Path
from unittest.mock import patch

root = Path.cwd()
sys.path.insert(0, str(root))
name = sys.argv[1]
tools = importlib.import_module(f"{name}.tools")
assert Path(tools.__file__).resolve() == root / name / "tools.py"
for action in ("setup", "build", "cleanup"):
    entry = root / f"_{action}.py"
    with patch.object(tools, action) as run, patch.object(sys, "argv", [str(entry), "--target", name]):
        runpy.run_path(str(entry), run_name="__main__")
        run.assert_called_once()
    if action == "build" and name == "piecar":
        continue  # PieCar の _build.py は SD 専用の入口。test_piecar_build.py で別途確認。
    entry = root / name / f"_{action}.py"
    apply = name == "tinybit" and action == "build"
    args = [str(entry), "--apply"] if apply else [str(entry)]
    with patch.object(tools, action) as run, patch.object(sys, "argv", args), patch("builtins.input", return_value="n"):
        runpy.run_path(str(entry), run_name="__main__")
        run.assert_called_once_with(**({"反映": True} if apply else {}))
for sibling in {"tinybit", "piecar", "esp32dsp"} - {name}:
    assert sibling not in sys.modules
"""
        for name in cli.機種名:
            with self.subTest(product=name), tempfile.TemporaryDirectory(prefix="Robo 単独 ") as folder:
                root = Path(folder).resolve()
                for source in (ROBO, ROBO / "desktop", ROBO / name):
                    target = root / source.relative_to(ROBO)
                    target.mkdir(exist_ok=True)
                    for path in source.glob("*.py"):
                        shutil.copyfile(path, target / path.name)
                result = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", "-c", script, name],
                                        cwd=root, capture_output=True, encoding="utf-8")
                self.assertEqual(result.returncode, 0, result.stderr)

    def test_missing_or_linked_product_is_not_loaded_from_elsewhere(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        with (patch.object(cli, "ROBO", root), patch.object(cli, "import_module") as load):
            with self.assertRaisesRegex(ValueError, "見つかりません"):
                cli.選択処理("tinybit", "cleanup")
            with patch.object(Path, "resolve", return_value=root / "other/tools.py"):
                with self.assertRaisesRegex(ValueError, "リンク"):
                    cli.選択処理("piecar", "cleanup")
            load.assert_not_called()

    def test_dispatch_and_report_both(self):
        order = []
        def fail():
            order.append("tinybit")
            raise ValueError("Tiny:bit fixture")
        with (patch.object(tinybit, "cleanup", side_effect=fail),
              patch.object(car, "cleanup", side_effect=lambda: order.append("piecar")),
              patch("esp32dsp.tools.cleanup", side_effect=lambda: order.append("esp32dsp"))):
            with self.assertRaisesRegex(ValueError, "Tiny:bit fixture"):
                cli.選択処理("all", "cleanup")
            self.assertEqual(order, ["tinybit", "piecar", "esp32dsp"])
            order.clear()
            cli.選択処理("piecar", "cleanup")
            self.assertEqual(order, ["piecar"])

    def test_entrypoint_targets(self):
        for filename in ("_setup.py", "_build.py", "_cleanup.py"):
            with self.subTest(filename=filename):
                for args, expected in ((["--auto"], "all"), (["--target", "all"], "all"),
                                       (["--target", "piecar"], "piecar"),
                                       (["--target", "tinybit"], "tinybit"), (["--target", "esp32dsp"], "esp32dsp")):
                    with (patch.object(sys, "argv", [filename, *args]), patch.object(cli, "選択処理") as run,
                          patch("builtins.input") as ask):
                        runpy.run_path(str(ROBO / filename), run_name="__main__")
                        ask.assert_not_called()
                        self.assertEqual(run.call_count, 1)
                        self.assertEqual(run.call_args.args[0], expected)

    def test_interactive_choices_from_all_three_entrypoints(self):
        scripts = {"_setup.py": "セットアップ", "_build.py": "ビルド", "_cleanup.py": "クリーンアップ"}
        options = [
            (["a"], "all", 1),
            (["y", "", "", ""], "all", 4),
            (["Y", "n", "y", "n"], "piecar", 4),
            (["y", "y", "n", "n"], "tinybit", 4),
            (["y", "n", "n", "y"], "esp32dsp", 4),
            (["y", "n", "y", "y"], ("piecar", "esp32dsp"), 4),
            (["n"], None, 1),
            ([""], None, 1),
            (["y", "n", "n", "n"], None, 4),
            (["?", "A"], "all", 2),
            ([EOFError()], None, 1),
            (["y", "y", EOFError()], None, 3),
        ]
        for filename, label in scripts.items():
            for answers, expected, count in options:
                default_auto = filename != "_cleanup.py"
                if answers == [""] and default_auto:
                    expected = "all"
                confirm_build = filename == "_setup.py" and expected is not None
                if confirm_build:
                    answers = [*answers, "n"]
                with self.subTest(filename=filename, answers=answers), contextlib.redirect_stdout(io.StringIO()):
                    with patch.object(sys, "argv", [filename]), patch("builtins.input", side_effect=answers) as ask, patch.object(cli, "選択処理") as run:
                        if expected is None:
                            with self.assertRaises(SystemExit) as stopped:
                                runpy.run_path(str(ROBO / filename), run_name="__main__")
                            self.assertEqual(stopped.exception.code, 0)
                            run.assert_not_called()
                        else:
                            runpy.run_path(str(ROBO / filename), run_name="__main__")
                            self.assertEqual(run.call_args.args[0], expected)
                        self.assertEqual(ask.call_count, count + int(confirm_build))
                        if confirm_build:
                            self.assertEqual(ask.call_args.args[0], "ビルドしますか？ y/n/[a]auto ? ")
                            self.assertEqual(run.call_count, 1)
                        self.assertEqual(ask.call_args_list[0].args[0], f"{label}しますか？ " + ("y/n/[a]auto ? " if default_auto else "y/[n]/a(auto) ? "))
                        if count == 4:
                            self.assertEqual([c.args[0] for c in ask.call_args_list[1:count]],
                                             ["Tiny:bit [Y]/n ? ", "PieCar [Y]/n ? ", "esp32dsp [Y]/n ? "])

    def test_confirm_build_before_setup_only_for_selected_products(self):
        selected = ["y", "n", "y", "y"]
        pair = ("piecar", "esp32dsp")
        cases = [
            (["", ""], "all", "all"),
            (["a", "?", "A"], "all", "all"),
            (["a", "y", "n", "", "n"], "all", "piecar"),
            (["a", "y", "n", "n", "n"], "all", None),
            (["a", EOFError()], "all", None),
            ([*selected, ""], pair, pair),
            ([*selected, "y", "n", ""], pair, "esp32dsp"),
            ([*selected, "y", "", EOFError()], pair, None),
            (["y", "n", "y", "n", "y"], "piecar", "piecar"),
        ]
        for answers, setup_target, build_target in cases:
            calls = []
            def record(target, action, **options):
                self.assertEqual(ask.call_count, len(answers))
                calls.append((cli.操作名[action], target))
            with (self.subTest(answers=answers), contextlib.redirect_stdout(io.StringIO()),
                  patch.object(sys, "argv", ["_setup.py"]),
                  patch("builtins.input", side_effect=answers) as ask,
                  patch.object(cli, "選択処理", side_effect=record)):
                runpy.run_path(str(ROBO / "_setup.py"), run_name="__main__")
                expected = [("セットアップ", setup_target)]
                if build_target:
                    expected.append(("ビルド", build_target))
                self.assertEqual(calls, expected)
                if answers[:5] == [*selected, "y"]:
                    self.assertEqual([c.args[0] for c in ask.call_args_list[5:]],
                                     ["PieCar [Y]/n ? ", "esp32dsp [Y]/n ? "])

    def test_setup_runs_normal_build_and_reports_errors(self):
        for failure in (None, "setup", "build"):
            with (self.subTest(failure=failure), contextlib.redirect_stdout(io.StringIO()),
                  contextlib.redirect_stderr(io.StringIO()) as errors,
                  patch.object(sys, "argv", ["_setup.py"]),
                  patch("builtins.input", side_effect=["y", "n", "", "n", ""]),
                  patch.object(car, "setup") as setup,
                  patch.object(car, "build") as build):
                if failure:
                    (setup if failure == "setup" else build).side_effect = ValueError("fixture")
                    with self.assertRaises(SystemExit) as stopped:
                        runpy.run_path(str(ROBO / "_setup.py"), run_name="__main__")
                    self.assertEqual(stopped.exception.code, 1)
                    self.assertIn("PieCar: fixture", errors.getvalue())
                    if failure == "build":
                        self.assertIn("Robo ビルド結果: 失敗した製品", errors.getvalue())
                else:
                    runpy.run_path(str(ROBO / "_setup.py"), run_name="__main__")
                setup.assert_called_once_with()
                if failure == "setup":
                    build.assert_not_called()
                else:
                    build.assert_called_once_with(replace=False)

    def test_setup_and_build_display_each_heading_before_running_module(self):
        for filename, operation in (("_setup.py", "セットアップ"), ("_build.py", "ビルド")):
            for flags, labels in (([], ["Tiny:bit", "PieCar", "esp32dsp"]),
                                  (["--target", "piecar"], ["PieCar"])):
                with self.subTest(filename=filename, flags=flags), contextlib.redirect_stdout(io.StringIO()) as output:
                    with (
                        patch.object(sys, "argv", [filename, *flags]),
                        patch("builtins.input", return_value=""),
                        patch.object(car, "setup", side_effect=lambda: print("処理: PieCar")),
                        patch.object(car, "build", side_effect=lambda **_: print("処理: PieCar")),
                        patch.object(tinybit, "setup", side_effect=lambda: print("処理: Tiny:bit")),
                        patch.object(tinybit, "build", side_effect=lambda **_: print("処理: Tiny:bit")),
                        patch("esp32dsp.tools.setup", side_effect=lambda: print("処理: esp32dsp")),
                        patch("esp32dsp.tools.build", side_effect=lambda **_: print("処理: esp32dsp")),
                    ):
                        runpy.run_path(str(ROBO / filename), run_name="__main__")
                    log = output.getvalue()
                    for label in labels:
                        band = f'{"=" * 60}\n{label} {operation}\n{"=" * 60}'
                        self.assertEqual(log.count(band), 1)
                        self.assertLess(log.index(band), log.index(f"処理: {label}"))
                    for omitted in {"Tiny:bit", "PieCar", "esp32dsp"} - set(labels):
                        self.assertNotIn(f"{omitted} {operation}\n", log)

    def test_parent_heading_lists_one_piecar(self):
        for filename, operation in (("_setup.py", "セットアップ"), ("_build.py", "ビルド"),
                                    ("_cleanup.py", "クリーンアップ")):
            with (
                self.subTest(filename=filename),
                patch.object(sys, "argv", [filename, "--auto"]),
                patch.object(cli, "選択処理"),
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                runpy.run_path(str(ROBO / filename), run_name="__main__")
            self.assertIn(f"Robo (Tiny:bit / PieCar / esp32dsp) {operation}\n",
                          output.getvalue())

    def test_apply_and_replace_routing(self):
        for flag, expected in (("--apply", "tinybit"), ("--replace-piecar", "piecar")):
            with (patch.object(sys, "argv", ["_build.py", flag]),
                  patch.object(tinybit, "build") as tiny_build,
                  patch.object(car, "build") as car_build,
                  patch("esp32dsp.tools.build") as esp_build):
                runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
                if expected == "tinybit":
                    tiny_build.assert_called_once_with(反映=True)
                    car_build.assert_not_called()
                else:
                    car_build.assert_called_once_with(replace=True)
                    tiny_build.assert_not_called()
                esp_build.assert_not_called()

    def test_build_summary_separates_failed_products_from_optional_skip(self):
        from esp32dsp import tools as esp32

        def _optional_skip(*, optional):
            self.assertTrue(optional)
            cli.info("esp32dsp ファームウェアのビルドをスキップ: Arduino CLI が見つかりません。")

        with (
            patch.object(sys, "argv", ["_build.py", "--auto"]),
            patch.object(car, "build", side_effect=ValueError(
                "Linux / WSL のビルドに失敗しました。\nディストリビューションがインストールされていません。\n追加詳細")),
            patch.object(esp32, "build", side_effect=_optional_skip),
            patch.object(tinybit, "build"),
            contextlib.redirect_stdout(io.StringIO()) as progress,
            contextlib.redirect_stderr(io.StringIO()) as output,
        ):
            with self.assertRaises(SystemExit) as caught:
                runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
        self.assertEqual(caught.exception.code, 1)
        self.assertIn("esp32dsp ファームウェアのビルドをスキップ", progress.getvalue())
        summary = output.getvalue().split("[NG] Robo ビルド結果: 失敗した製品\n", 1)[1]
        self.assertEqual(summary.splitlines(), [
            "[NG] PieCar: Linux / WSL のビルドに失敗しました。 ディストリビューションがインストールされていません。",
        ])
        self.assertIn("追加詳細", output.getvalue())

    def test_reject_incompatible_target(self):
        for args in (("--target", "tinybit", "--replace-piecar"), ("--target", "piecar", "--apply")):
            with patch.object(sys, "argv", ["_build.py", *args]), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as error:
                    runpy.run_path(str(ROBO / "_build.py"), run_name="__main__")
                self.assertEqual(error.exception.code, 2)


class TinyBitBuild(unittest.TestCase):
    def test_reused_hex_still_prepares_makecode_config(self):
        product = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        work = product / ".tinybit"
        modules = work / "node_modules"
        (modules / "pxt").mkdir(parents=True)
        (modules / "pxt/cli.js").touch()
        tinybit._shared_setup()
        with (patch.multiple(tinybit, 製品=product, 環境=work, モジュール=modules),
              patch.object(tinybit, "専用か確認"),
              patch("_build_reuse.BuildReuse") as reuse,
              patch.object(tinybit, "実行") as run):
            reuse.return_value.ready.return_value = True
            tinybit.build()
            self.assertIn("pxt-microbit", (modules / "pxtcli.json").read_text(encoding="utf-8"))
            reuse.return_value.begin.assert_not_called()
            run.assert_not_called()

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
                for filename in ("main.ts", "voice.ts", "appearance.cpp", "pxt.json"):
                    (source / filename).touch()
                hex_file = source / "tinybit-plus-ble.hex"
                hex_file.write_bytes(b"original")
                def run(*args, cwd, **kwargs):
                    if "--test" in args and fail:
                        raise subprocess.CalledProcessError(1, args, output=b"FAILED fixture")
                    if args[-1] == "build":
                        self.assertTrue((cwd / "appearance.cpp").is_file())
                        (cwd / "built").mkdir()
                        (cwd / "built/binary.hex").write_bytes(b":" + b"0" * 100000 + b"\n:00000001FF\n")
                with (
                    patch.multiple(tinybit, 製品=product, 環境=work, モジュール=modules),
                    patch.object(tinybit, "専用か確認"),
                    patch.object(Path, "home", return_value=path),
                    patch.dict(os.environ, {"HTTPS_PROXY": "http://proxy.invalid:8080", "NO_PROXY": "localhost"}, clear=True),
                    patch.object(tinybit, "実行", side_effect=run) as execute,
                    contextlib.redirect_stderr(io.StringIO()) as errors,
                    contextlib.redirect_stdout(io.StringIO()),
                ):
                    if fail:
                        with self.assertRaisesRegex(ValueError, "配布用 HEX は更新しません"):
                            tinybit.build(apply)
                    else:
                        tinybit.build(apply)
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
        self.home = Path(self.temp.name).resolve()
        self.enterContext(patch.object(Path, "home", return_value=self.home))
        self.root = self.home / "frontend_robo/piecar"
        self.root.mkdir(parents=True)
        self.work = self.root / ".piecar"

    def make_owned(self):
        self.work.mkdir()
        (self.work / ".owner").write_text(car.OWNER, encoding="utf-8")

    def test_unowned_is_not_deleted_and_lock_is_released(self):
        self.work.mkdir()
        important = self.work / "data.txt"
        important.touch()
        with patch.object(workspace, "stop_for_cleanup") as stop:
            with self.assertRaisesRegex(ValueError, "所有印"):
                car.cleanup(self.root)
            stop.assert_not_called()
        self.assertTrue(important.exists())
        self.assertFalse((self.root / ".piecar.lock").exists())

    def test_cleanup_only_managed_work_and_is_idempotent(self):
        self.make_owned()
        (self.work / "temp.bin").touch()
        (self.root / "README.md").touch()
        (self.root / "piecar-fat32.img").touch()
        with patch.object(launcher, "remove"):
            car.cleanup(self.root)
            car.cleanup(self.root)
        self.assertFalse(self.work.exists())
        self.assertTrue((self.root / "README.md").exists())
        self.assertTrue((self.root / "piecar-fat32.img").exists())

    def test_busy_refuses_cleanup(self):
        self.make_owned()
        with car._排他(self.root), patch.object(workspace, "stop_for_cleanup") as stop:
            with self.assertRaisesRegex(ValueError, "別の処理"):
                car.cleanup(self.root)
            stop.assert_not_called()
        self.assertTrue(self.work.exists())

    def test_interrupted_lock_is_reusable_for_both_products(self):
        from esp32dsp import tools
        for name, clean, owner in (("piecar", car.cleanup, car.OWNER),
                                   ("esp32dsp", tools.cleanup, tools.OWNER)):
            with self.subTest(name=name):
                root = self.root.parent / name
                work = root / f".{name}"
                work.mkdir(parents=True)
                (work / ".owner").write_text(owner, encoding="utf-8")
                lock = root / f".{name}.lock"
                # 模擬的な異常終了。finally を通らず、OS だけがロックを解放する。
                script = ("from desktop.workspace import workspace_lock; import os,sys; from pathlib import Path\n"
                          "with workspace_lock(Path(sys.argv[1]), 'test'): os._exit(0)")
                subprocess.run([sys.executable, "-B", "-c", script, str(lock)], cwd=ROBO, check=True)
                self.assertTrue(lock.is_dir())
                with patch.object(electron._process_helper(), "list_processes", return_value=[]), \
                        patch.object(launcher, "remove"):
                    clean(root)
                self.assertFalse(lock.exists())
                self.assertFalse(work.exists())

    def test_cleanup_ignores_stale_damaged_or_reused_pid(self):
        helper = electron._process_helper()
        other = dict(ProcessId=20780, ParentProcessId=1, Name="electron.exe",
                     ExecutablePath=str(self.root / "unrelated/electron.exe"))
        with patch.object(helper, "list_processes", return_value=[other]), \
                patch.object(helper.subprocess, "run") as kill, patch.object(launcher, "remove"):
            for value in ("", "invalid", "1234", "20780"):
                with self.subTest(value=value):
                    self.make_owned()
                    (self.work / "running").write_text(value, encoding="utf-8")
                    car.cleanup(self.root)
                    self.assertFalse(self.work.exists())
            kill.assert_not_called()

    def test_stop_failure_keeps_owned_work_and_launcher(self):
        self.make_owned()
        with patch.object(electron._process_helper(), "list_processes", side_effect=PermissionError()), \
                patch.object(launcher, "remove") as remove:
            with self.assertRaisesRegex(ValueError, "終了を確認できない"):
                car.cleanup(self.root)
            remove.assert_not_called()
        self.assertTrue((self.work / ".owner").is_file())
        self.assertFalse((self.root / ".piecar.lock").exists())

    def test_build_prepares_pc_even_if_dedicated_runtime_is_missing(self):
        from piecar import pc_auth
        with self.assertRaisesRegex(ValueError, "_setup.py"):
            car.build(root=self.root)
        self.assertTrue((self.home / ".aidiy/frontend_robo" / pc_auth.PENDING).is_file())
        self.assertTrue((self.home / "_AIDIY/aidiy_piecar/piecar_wifi.json").is_file())
        self.assertFalse(self.work.exists())

    def test_build_delegates_verification_without_second_full_read(self):
        from piecar import pc_auth
        self.make_owned()
        exe = car._python(self.work, self.root)
        exe.parent.mkdir(parents=True)
        exe.touch()
        builder = self.root / "_build.py"
        builder.touch()
        profile = self.home / "_AIDIY/aidiy_piecar/piecar_wifi.json"
        pending = self.home / ".aidiy/frontend_robo" / pc_auth.PENDING
        for replace in (False, True):
            cmd = [exe, "-B", "-X", "utf8", builder, "--image-only"] + (["--replace"] if replace else [])
            result = subprocess.CompletedProcess(cmd, 0, stderr="")
            with patch.object(subprocess, "run", return_value=result) as run:
                car.build(replace, self.root)
            run.assert_called_once_with(cmd, cwd=self.root, stderr=subprocess.PIPE, encoding="utf-8", errors="replace")
            self.assertTrue(profile.is_file())
            self.assertTrue(pending.is_file())
            if not replace:
                original = pending.read_bytes()
                profile.unlink()
            else:
                self.assertTrue(pending.read_bytes() == original)

    def test_build_passes_child_stderr_to_caller(self):
        self.make_owned()
        exe = car._python(self.work, self.root)
        exe.parent.mkdir(parents=True)
        exe.touch()
        (self.root / "_build.py").touch()
        result = subprocess.CompletedProcess([], 1, stderr="piecar: Linux / WSL のビルドに失敗しました。\nディストリビューションがインストールされていません。\n")
        with patch.object(subprocess, "run", return_value=result):
            with self.assertRaisesRegex(ValueError, "^Linux / WSL"):
                car.build(root=self.root)


class IndependentPieCar(unittest.TestCase):
    def test_hand_tracking_imports_follow_requirements_platform_marker(self):
        # 専用 Python に渡すコードを、実機やインストール済みパッケージに依存せず調べる。
        for platform_id, machine, required in (("win32", "AMD64", True), ("win32", "ARM64", False),
                                               ("linux", "x86_64", False), ("darwin", "arm64", False)):
            with self.subTest(platform=platform_id, machine=machine):
                loaded = []

                def load(name, *args, **kwargs):
                    loaded.append(name)
                    if name.startswith("mediapipe"):
                        raise ModuleNotFoundError(name)
                    return Mock(platform=platform_id, machine=lambda: machine)

                namespace = {"__builtins__": {"__import__": load}}
                if required:
                    with self.assertRaisesRegex(ModuleNotFoundError, "mediapipe"):
                        exec(car.PIECAR_IMPORTS, namespace)
                else:
                    exec(car.PIECAR_IMPORTS, namespace)
                self.assertEqual("numpy" in loaded, required)
                self.assertIn("PIL", loaded)
                self.assertIn("dbus_next", loaded)
                self.assertTrue(any(name.startswith("cryptography") for name in loaded))

    def test_python_repair_reuses_electron_and_checks_remote_before_changes(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder).resolve() / "piecar"
            work = root / ".piecar"
            python = car._python(work, root)
            python.parent.mkdir(parents=True)
            python.touch()
            requirements = root / "requirements-build.txt"
            requirements.touch()
            config = work / "venv/pyvenv.cfg"
            config.touch()
            def prepare():
                workspace.prepare_python(work, python, requirements, "import edge_tts", label="PieCar", reused=True)

            with (patch.object(workspace, "check_closed") as closed,
                  patch.object(workspace.venv, "create") as create,
                  patch.object(subprocess, "run") as run):
                run.return_value.returncode = 1
                closed.side_effect = ValueError("リモコンが起動中")
                with self.assertRaisesRegex(ValueError, "起動中"):
                    prepare()
                create.assert_not_called()
                self.assertEqual(run.call_count, 1)
                self.assertIn("-c", run.call_args.args[0])

                closed.side_effect = None
                run.reset_mock()
                prepare()
                commands = [c.args[0] for c in run.call_args_list]
                self.assertEqual(len(commands), 3)
                self.assertEqual(commands[0], commands[-1])
                self.assertIn("--require-virtualenv", commands[1])
                self.assertIn(requirements, commands[1])
                create.assert_not_called()

                config.unlink()
                run.reset_mock()
                prepare()
                create.assert_called_once_with(work / "venv", with_pip=True, symlinks=False)
                self.assertEqual(run.call_count, 2)

    def test_cached_setup_prepares_pc_before_launch_and_cleanup_keeps_credentials(self):
        from piecar import pc_auth
        home = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        project = home / "project"
        root = project / "frontend_robo/piecar"
        work = root / ".piecar"
        python = car._python(work, root)
        python.parent.mkdir(parents=True)
        python.touch()
        (work / "venv/pyvenv.cfg").touch()
        (root / "requirements-build.txt").touch()
        (work / ".owner").write_text(car.OWNER, encoding="utf-8")
        profile = project / "_AIDIY/aidiy_piecar/piecar_wifi.json"
        pending = home / ".aidiy/frontend_robo" / pc_auth.PENDING
        with (patch.object(Path, "home", return_value=home),
              patch.object(electron, "setup_reuse") as reuse,
              patch.object(car, "prepare_piecar_hands") as hands,
              patch.object(car, "prepare_piecar_photo") as photo,
              patch.object(electron, "install_runtime") as electron_install,
              patch.object(launcher, "install") as install,
              patch.object(launcher, "remove"),
              patch.object(workspace, "stop_for_cleanup"),
              patch.object(subprocess, "run") as run):
            run.return_value.returncode = 0
            cache = reuse.return_value
            cache.ready.return_value = True
            reuse.return_value = cache, "cache"
            car.setup(root)
            self.assertTrue(profile.is_file())
            original = pending.read_bytes()
            profile.unlink()
            car.setup(root)
            self.assertTrue(pending.read_bytes() == original)
            pending.unlink()
            car.setup(root)
            self.assertTrue(pending.read_bytes() != original)
            original = pending.read_bytes()
            self.assertEqual(install.call_count, 3)
            self.assertEqual(photo.call_count, 3)
            self.assertEqual(hands.call_count, 3 if sys.platform == "win32" else 0)
            electron_install.assert_not_called()
            cache.begin.assert_not_called()
            cache.save.assert_not_called()
            self.assertEqual(run.call_count, 3)
            self.assertTrue(all("-c" in c.args[0] and "pip" not in c.args[0] for c in run.call_args_list))
            self.assertEqual(run.call_args.args[0][-1], car.PIECAR_IMPORTS)
            car.cleanup(root)
        self.assertFalse(work.exists())
        self.assertTrue(profile.is_file())
        self.assertTrue(pending.read_bytes() == original)

    def test_cleanup_only_checks_and_removes_the_selected_environment(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            piecar, other = root / "piecar", root / "other"
            for product in (piecar, other):
                work = product / ".piecar"
                work.mkdir(parents=True)
                (work / ".owner").write_text(car.OWNER, encoding="utf-8")
                (work / "fixture").write_text("preserve", encoding="utf-8")
            with patch.object(launcher, "remove") as remove, \
                    patch.object(workspace, "stop_for_cleanup") as check:
                car.cleanup(piecar)
                check.assert_called_once_with(piecar / ".piecar", "PieCar")
                remove.assert_called_once_with(piecar, "aidiy_piecar")
                self.assertFalse((piecar / ".piecar").exists())
                self.assertTrue((other / ".piecar/fixture").exists())

    def test_standalone_scripts_route_to_piecar(self):
        for action in ("setup","cleanup"):
            with self.subTest(action=action), patch.object(sys,"argv",[f"_{action}.py"]), \
                 patch.object(car, action) as run, patch("builtins.input", return_value="n"):
                runpy.run_path(str(ROBO / "piecar" / f"_{action}.py"),run_name="__main__")
                run.assert_called_once_with()

    def test_standalone_setup_asks_before_setup_then_runs_its_own_build(self):
        from esp32dsp import tools
        for product, module in (("tinybit", tinybit), ("piecar", car), ("esp32dsp", tools)):
            for answer in ("", "y", "n"):
                events = []
                def ask(prompt):
                    events.append(prompt)
                    return answer
                with (self.subTest(product=product, answer=answer),
                      patch.object(sys, "argv", ["_setup.py"]), patch("builtins.input", side_effect=ask),
                      patch.object(module, "setup", side_effect=lambda: events.append("setup")),
                      patch.object(module, "build", side_effect=lambda: events.append("build"))):
                    runpy.run_path(str(ROBO / product / "_setup.py"), run_name="__main__")
                    self.assertEqual(events, ["ビルドしますか？ y/n/[a]auto ? ", "setup"] +
                                     (["build"] if answer != "n" else []))


class RemoteCleanup(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory(prefix="Robo 片付け "))).resolve()
        self.helper = electron._process_helper()

    def test_windows_targets_only_the_selected_runtime_and_launch_entry(self):
        for product in ("tinybit", "piecar", "esp32dsp"):
            with self.subTest(product=product):
                root = self.root / product
                work = root / f".{product}"
                matches = electron._remote_matcher(work, windows=True)
                exe = work / "node_modules/electron/dist/electron.exe"
                entry = root / f"aidiy_{product}/remote/launch.cjs"
                self.assertTrue(matches(dict(ExecutablePath=str(exe).upper())))
                self.assertTrue(matches(dict(CommandLine=f'"{exe}" --type=renderer')))
                self.assertTrue(matches(dict(ExecutablePath=str(work / "venv/Scripts/python.exe"))))
                self.assertTrue(matches(dict(CommandLine=f'node.exe "{entry}" --wait')))
                self.assertFalse(matches(dict(CommandLine=f'node.exe -e "{entry}"')))
                self.assertFalse(matches(dict(CommandLine=f'editor.exe "{entry}"')))
                self.assertFalse(matches(dict(ExecutablePath=str(self.root / "other" / exe.relative_to(root)))))
                self.assertFalse(matches(dict(CommandLine=f'node.exe "{entry}.bak"')))

    def test_cleanup_rechecks_pid_then_stops_only_selected_tree_even_without_marker(self):
        work = self.root / "piecar/.piecar"
        main = dict(ProcessId=10101, ParentProcessId=1, Name="electron.exe",
                    ExecutablePath=str(work / "node_modules/electron/dist/electron.exe"))
        child = dict(main, ProcessId=10102, ParentProcessId=10101)
        other = dict(main, ProcessId=10103, ExecutablePath=str(self.root / "other/electron.exe"))
        before = [main, child, other]
        for changed in (False, True):
            after = [dict(other, ProcessId=10101), other] if changed else [other]
            with self.subTest(changed=changed), \
                    patch.object(sys, "platform", "win32"), \
                    patch.object(subprocess, "CREATE_NO_WINDOW", 0, create=True), \
                    patch.object(self.helper, "list_processes", side_effect=[before, after if changed else before, after]), \
                    patch.object(subprocess, "run") as kill:
                electron.stop_for_cleanup(work, "PieCar")
                if changed:
                    kill.assert_not_called()
                else:
                    self.assertEqual(kill.call_count, 1)
                    self.assertEqual(kill.call_args.args[0], ["taskkill", "/F", "/T", "/PID", "10101"])

    def test_retry_rechecks_remaining_tree_and_does_not_use_previous_pid(self):
        work = self.root / "esp32dsp/.esp32dsp"
        main = dict(ProcessId=12340, ParentProcessId=1, Name="electron.exe",
                    ExecutablePath=str(work / "node_modules/electron/dist/electron.exe"))
        child = dict(main, ProcessId=12341, ParentProcessId=12340)
        remaining = [child, dict(main, ExecutablePath=str(self.root / "other/electron.exe"))]
        for stopped in (True, False):
            with self.subTest(stopped=stopped), patch.object(sys, "platform", "win32"), \
                    patch.object(subprocess, "CREATE_NO_WINDOW", 0, create=True), \
                    patch.object(self.helper.time, "monotonic", side_effect=[0, 6, 7, 13]), \
                    patch.object(self.helper, "list_processes", side_effect=[
                        [main, child], [main, child], remaining, remaining, remaining, [] if stopped else remaining
                    ]), patch.object(subprocess, "run") as kill:
                if stopped:
                    electron.stop_for_cleanup(work, "esp32dsp")
                else:
                    with self.assertRaisesRegex(ValueError, "保持"):
                        electron.stop_for_cleanup(work, "esp32dsp")
                self.assertEqual([c.args[0][-1] for c in kill.call_args_list], ["12340", "12341"])

    def test_active_device_writes_never_get_interrupted(self):
        for product, script, action in (
            ("piecar", self.root / "desktop/sd_card.py", "write-setup-drive"),
            ("piecar", self.root / "desktop/sd_card.py", "worker"),
            ("tinybit", self.root / "tinybit/aidiy_tinybit/tinybit_plus.py", "--remote"),
            ("esp32dsp", self.root / "esp32dsp/usb_transfer.py", "install"),
        ):
            with self.subTest(product=product, action=action):
                matches = electron._remote_matcher(self.root / product / f".{product}", windows=True)
                with self.assertRaisesRegex(ValueError, "USB 転送画面" if product == "tinybit" else "書き込み中"):
                    matches(dict(CommandLine=f'python.exe -I -B -X utf8 "{script}" {action}'))

    def test_setup_and_build_only_check_the_process(self):
        work = self.root / ".piecar"
        work.mkdir()
        (work / "running").write_text("10101", encoding="utf-8")
        path = "electron.exe" if sys.platform == "win32" else "electron"
        active = dict(ExecutablePath=str(work / "node_modules/electron/dist" / path))
        with patch.object(self.helper, "list_processes", side_effect=[[active], []]), \
                patch.object(self.helper, "stop_matching") as stop:
            with self.assertRaisesRegex(ValueError, "リモコンを閉じて"):
                electron.check_closed(work, "PieCar")
            electron.check_closed(work, "PieCar")
            stop.assert_not_called()

    def test_tinybit_cleanup_stops_before_deleting(self):
        root = self.root / "tinybit"
        work = root / ".tinybit"
        work.mkdir(parents=True)
        marker = work / ".owner"
        marker.write_text(tinybit.識別子, encoding="utf-8")
        with patch.multiple(tinybit, 製品=root, 環境=work, 所有印=marker), \
                patch.object(workspace, "stop_for_cleanup", side_effect=lambda *_: self.assertTrue(marker.exists())) as stop, \
                patch.object(launcher, "remove") as remove:
            tinybit.cleanup()
            stop.assert_called_once_with(work, "Tiny:bit")
            remove.assert_called_once_with(root, "aidiy_tinybit")
        self.assertFalse(work.exists())


class esp32dsp(unittest.TestCase):
    def test_cleanup_can_retry_after_locked_file(self):
        from esp32dsp import tools
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve() / "esp32dsp"
            work = root / ".esp32dsp"
            (work / "node_modules").mkdir(parents=True)
            marker = work / ".owner"
            marker.write_text(tools.OWNER, encoding="utf-8")
            with patch.object(workspace, "stop_for_cleanup"), patch.object(tools.launcher, "remove") as remove:
                with patch.object(workspace.shutil, "rmtree", side_effect=PermissionError("locked")):
                    with self.assertRaises(PermissionError):
                        tools.cleanup(root)
                self.assertEqual(marker.read_text(encoding="utf-8"), tools.OWNER)
                remove.assert_not_called()
                tools.cleanup(root)
                remove.assert_called_once_with(root, tools.PROGRAM)
                self.assertFalse(work.exists())

    def test_product_setup_build_cleanup_share_the_renamed_paths(self):
        from esp32dsp import tools
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve() / "esp32dsp"
            root.mkdir()
            work = root / ".esp32dsp"
            # 実際に共有する字形表・顔検出データを使い、ビルドの出力先だけを隔離する。
            manifest, bundled = tools.firmware_font(ROBO / "esp32dsp")
            firmware = root / tools.PROGRAM / "firmware"
            assets = firmware / "assets"
            assets.mkdir(parents=True)
            for name in ("AiDiy_6464.rgb565", "ui-font-v1.bin", "facefinder.bin"):
                (assets / name).write_bytes((manifest.parent / "assets" / name).read_bytes())
            (firmware / "esp32dsp").mkdir()
            cli = root / "arduino-cli"
            cli.touch()
            published = root.parent / ".aidiy/bin/esp32dsp"
            usb = tools.usb_transfer
            parts = usb.load_package()
            def compile_firmware(command, *, cwd, check):
                self.assertEqual(command[-1], str(root / "aidiy_esp32dsp/firmware/esp32dsp"))
                self.assertIn(f'compiler.S.extra_flags="-Wa,-I{work.as_posix()},-I{assets.as_posix()}"', command)
                self.assertTrue((work / "esp32dsp-jp-z1.bin").is_file())
                self.assertNotIn("--output-dir", command)
                self.assertIn("--export-binaries=false", command)
                output = Path(command[command.index("--build-path") + 1])
                self.assertEqual(output, work / "arduino/build")
                output.mkdir(parents=True, exist_ok=True)
                merged = bytearray(b"\xff" * 0x400000)
                for (_, name, _), (address, chunk) in zip(usb.PARTS, parts):
                    merged[address:address + len(chunk)] = chunk
                    if name != "boot_app0.bin":
                        (output / name).write_bytes(chunk)
                (output / "esp32dsp.ino.merged.bin").write_bytes(merged)
                (output / "esp32dsp.ino.map").write_bytes(b"map")
            with patch.object(tools.electron, "check_closed"), \
                 patch.object(usb, "BUILD", published), \
                 patch.object(workspace, "stop_for_cleanup") as stop, \
                 patch.object(tools, "firmware_font", return_value=(manifest, bundled)) as font, \
                 patch.object(tools, "setup_usb") as prepare_usb, \
                 patch.object(tools.electron, "setup_reuse") as reuse, \
                 patch.object(tools.electron, "install_runtime") as runtime, \
                 patch.object(tools.launcher, "install") as install, \
                 patch.object(tools.launcher, "remove") as remove, \
                 patch.object(tools.shutil, "which", return_value=str(cli)), \
                 patch.object(tools.subprocess, "run", side_effect=compile_firmware) as compile_run:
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
                self.assertFalse((firmware / "esp32dsp/build").exists())
                self.assertTrue((published / "esp32dsp.ino.map").is_file())
                self.assertEqual((published / "boot_app0.bin").read_bytes(), dict(parts)[0xe000])
                tools.build(root)
                self.assertEqual(compile_run.call_count, 1)
                (published / "esp32dsp.ino.merged.bin").unlink()
                tools.build(root)
                self.assertEqual(compile_run.call_count, 2)
                tools.cleanup(root)
                stop.assert_called_once_with(work, "esp32dsp")
                remove.assert_called_once_with(root, "aidiy_esp32dsp")
                self.assertFalse(work.exists())
                archive = root / "test.zip"
                usb.package_build(package=archive)
                self.assertEqual(usb.load_package(archive), parts)
                with patch.object(usb, "source_id", return_value="other-source"):
                    with self.assertRaisesRegex(usb.Problem, "再ビルド"):
                        usb.package_build(package=archive)
                (published / "boot_app0.bin").write_bytes(b"invalid")
                with self.assertRaisesRegex(usb.Problem, "結合版"):
                    usb.package_build(package=archive)
                self.assertEqual(usb.load_package(archive), parts)
