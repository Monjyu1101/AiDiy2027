"""Filesystem and entry-point regressions for unchanged Node setup."""
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from contextlib import ExitStack, redirect_stdout
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from _setup_node_reuse import MESSAGE, SetupReuse, electron_files, print_reused


def load(folder):
    spec = importlib.util.spec_from_file_location("setup_fixture", ROOT / folder / "_setup.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class SetupReuseTest(unittest.TestCase):
    def put(self, name, text="fixture"):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.put("package.json", "{}")
        self.put("package-lock.json", "{}")
        self.source = self.put("src/main.js")
        self.output = self.put("dist/index.js")
        self.put("node_modules/.package-lock.json", json.dumps({"packages": {"node_modules/dep": {"version": "1"}}}))
        self.dep = self.put("node_modules/dep/package.json", '{"version":"1"}')
        node = self.put("temp/fake-node")
        self.enterContext(patch("shutil.which", return_value=str(node)))
        self.enterContext(patch.object(os, "environ", {**os.environ, "AIDIY_SETUP_FORCE_NODE": ""}))
        self.cache = SetupReuse(self.root, outputs=(self.output,), excludes=(self.root / "dist",))

    def complete(self):
        self.cache.begin()
        self.cache.save()
        self.assertTrue(self.cache.ready())

    def put_electron(self, root):
        for part in electron_files(root):
            if not part.is_dir():
                self.put(part.relative_to(self.root))

    def test_new_electron_major_refreshes_an_unchanged_desktop_install(self):
        self.put("package.json", json.dumps({"devDependencies": {"electron": ">=45.8.3"}}))
        self.put_electron(self.root)
        self.put("node_modules/electron/package.json", '{"version":"45.8.3"}')
        self.cache = SetupReuse(self.root, outputs=electron_files(self.root))
        with patch("_setup_electron.latest_stable", return_value="45.8.3") as latest:
            self.complete()
            latest.return_value = None
            self.assertTrue(self.cache.ready())
            latest.return_value = "46.0.0"
            self.assertFalse(self.cache.ready())
            self.assertIn("Electron", self.cache.reason)

    def test_windows_receipt_tracks_files_created_during_setup(self):
        with patch.object(sys, "platform", "win32"):
            def receipt():
                return SetupReuse(self.root, outputs=electron_files(self.root))

            cache = receipt()
            cache.begin()
            self.put_electron(self.root)
            folder = "node_modules/electron/dist/"
            language = self.put(folder + "locales/ja.pak")
            snapshot = self.put(folder + "v8_context_snapshot.bin")
            cache.save()
            self.assertTrue(receipt().ready())
            language.unlink()
            self.assertFalse(receipt().ready())
            cache = receipt()
            cache.begin()
            self.put(folder + "locales/ja.pak")
            cache.save()
            self.assertTrue(receipt().ready())
            snapshot.unlink()
            self.assertFalse(receipt().ready())

    def test_reuse_message_uses_warning_color_and_label(self):
        plain = "[WARN] ソース変更無し、リンクだけ再接続します。\n"
        with patch.object(os, "environ", dict(os.environ)):
            os.environ.pop("NO_COLOR", None)
            for tty, expected in ((True, f"\033[93m{plain.rstrip()}\033[0m\n"),
                                  (False, plain)):
                with redirect_stdout(io.StringIO()) as output, patch.object(output, "isatty", return_value=tty):
                    print_reused()
                self.assertEqual(output.getvalue(), expected)
            os.environ["NO_COLOR"] = "1"
            with redirect_stdout(io.StringIO()) as output, patch.object(output, "isatty", return_value=True):
                print_reused()
            self.assertEqual(output.getvalue(), plain)

    def test_temp_is_ignored_and_incomplete_run_cannot_be_reused(self):
        self.assertFalse(self.cache.ready())
        self.complete()
        self.put("temp/input.js", "not a project source")
        self.put("node_modules/test-tmp.js", "ignored")
        self.assertTrue(self.cache.ready())
        self.cache.begin()
        self.assertFalse(self.cache.ready())

    def test_scratch_names_do_not_invalidate_the_setup_receipt(self):
        self.complete()
        for name in ("_tmp", "_TMP", "TeMp", "_TeMp", "Tmp", ".temp", ".tmp"):
            with self.subTest(scratch=name):
                self.put(f"src/{name}/probe.js", "not a project source")
                self.assertTrue(self.cache.ready())
        self.put("src/temp_helpers/actual.js", "real project source")
        self.assertFalse(self.cache.ready())

    def test_newer_source_invalidates(self):
        self.complete()
        st = self.source.stat()
        os.utime(self.source, ns=(st.st_atime_ns, st.st_mtime_ns + 100))
        self.assertFalse(self.cache.ready())
        self.assertTrue(self.output.is_file())
        self.assertTrue(self.cache.stamp.is_file())

    def test_deletion_only_detected_with_old_valid_artifacts(self):
        public_asset = self.put("public/asset.svg")
        self.complete()
        public_asset.unlink()
        self.assertTrue(self.dep.is_file())
        self.assertTrue(self.output.is_file())
        self.assertTrue(self.cache.stamp.is_file())
        self.assertFalse(self.cache.ready())

    def test_addition_lock_edit_and_source_changed_during_install(self):
        self.complete()
        self.put("src/new.js")
        self.assertFalse(self.cache.ready())
        self.cache.begin()
        self.put("package-lock.json", '{"changed":true}')
        self.cache.save()
        self.assertTrue(self.cache.ready())
        self.put("package-lock.json", "ignored even when malformed")
        self.assertTrue(self.cache.ready())
        (self.root / "package-lock.json").unlink()
        self.assertTrue(self.cache.ready())
        self.cache.begin()
        self.put("src/new.js", "changed during setup")
        self.cache.save()
        self.assertFalse(self.cache.ready())

    def test_missing_output_missing_dependency_and_force(self):
        self.complete()
        with patch.object(os, "environ", {**os.environ, "AIDIY_SETUP_FORCE_NODE": "1"}):
            self.assertFalse(self.cache.ready())
        self.output.unlink()
        self.assertFalse(self.cache.ready())
        self.put("dist/index.js")
        self.complete()
        self.dep.unlink()
        self.assertFalse(self.cache.ready())

    def test_only_required_native_pty_must_have_a_compiled_binary(self):
        graph = {"node_modules/node-pty": {"optional": True}}
        lock = self.put("node_modules/.package-lock.json", json.dumps({"packages": graph}))
        self.put("node_modules/node-pty/package.json", "{}")
        self.complete()
        graph["node_modules/node-pty"]["optional"] = False
        lock.write_text(json.dumps({"packages": graph}), encoding="utf-8")
        self.cache.begin()
        self.cache.save()
        self.assertFalse(self.cache.stamp.is_file())

    def test_npm_virtual_nested_workspace_path_does_not_block_pi_reuse(self):
        self.put("node_modules/.package-lock.json", json.dumps({"packages": {
            "node_modules/dep": {"version": "1"},
            "packages/agent/node_modules/@earendil-works/pi-ai/node_modules/typebox": {"version": "1"},
        }}))
        self.complete()

    def test_avatar_windows_metadata_does_not_trigger_npm(self):
        module = load("frontend_avatar")
        with ExitStack() as stack:
            stack.enter_context(patch.object(module, "FRONTEND_AVATAR_DIR", self.root))
            stack.enter_context(patch.object(module, "check_project_node_runtime", return_value=(True, "ok")))
            setup = stack.enter_context(patch.object(module, "setup_dependencies", return_value=True))
            launcher = stack.enter_context(patch.object(module, "install_standalone_launcher", return_value=True))
            output = stack.enter_context(redirect_stdout(io.StringIO()))
            self.put_electron(self.root)
            self.assertTrue(module.setup())
            self.put("public/Thumbs.db")
            self.put("public/DESKTOP.INI")
            self.put("dist-electron/main.js")
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 1)
            self.assertEqual(launcher.call_count, 2)
            self.assertIn(MESSAGE, output.getvalue())
            self.put("public/source.png")
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 2)
            self.assertIn("前回成功時より新しいソース・設定", output.getvalue())

    def test_viewer_postinstall_licenses_are_validated_outputs_not_source_edits(self):
        module = load("frontend_aide/viewer")
        shared = self.root
        viewer = shared / "viewer"
        self.put("LICENSE", "canonical license source")
        generated = ("LICENSE", "web/LICENSE.txt", "web/THIRD_PARTY_NOTICES.txt", "web/licenses.html")
        self.put("viewer/node_modules/.package-lock.json", json.dumps({"packages": {"": {}}}))
        self.put("viewer/package-lock.json", "{}")
        for part in electron_files(viewer, binary=False):
            self.put(part.relative_to(shared))

        def npm(args, *, cwd, **_kwargs):
            if cwd == viewer and (args[1] == "ci" or args[1:] == ["run", "licenses"]):
                for part in generated:
                    self.put(f"viewer/{part}")
            if args[1:] == ["run", "build"]:
                for path in module.aide_generated(shared)[0]:
                    self.put(path.relative_to(shared) / "sample" if path.suffix == "" else path.relative_to(shared))

        with ExitStack() as stack:
            stack.enter_context(patch.object(module, "THIS_DIR", viewer))
            stack.enter_context(patch.object(module, "check_project_node_runtime", return_value=(True, "ok")))
            guard = stack.enter_context(patch.object(module, "frontend_dependency_guard", return_value=None))
            stack.enter_context(patch.object(module, "prepare_shared_ui", return_value=True))
            setup = stack.enter_context(patch.object(module.subprocess, "run", side_effect=npm))
            launcher = stack.enter_context(patch.object(module, "install_launcher", return_value=True))
            output = stack.enter_context(redirect_stdout(io.StringIO()))
            stack.enter_context(patch.object(os, "environ", {**os.environ, "ELECTRON_SKIP_BINARY_DOWNLOAD": "1"}))

            self.assertTrue(module.setup())
            self.assertTrue((viewer / "node_modules/.aidiy-setup-node.json").is_file())
            self.assertEqual(setup.call_count, 3)
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 3)
            self.assertEqual(launcher.call_count, 2)
            self.assertIn("配布用ライセンスと起動コマンドを確認", output.getvalue())
            self.put("host/package-lock.json", "host setup lock output")
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 3)

            # 再利用時は欠けたライセンスだけを同期。依存・共通 UI の作り直しは行わない。
            (viewer / "web/licenses.html").unlink()
            guard.return_value = True
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 4)
            self.assertEqual(setup.call_args_list[-1].args[0][1:], ["run", "licenses"])
            self.assertEqual(guard.call_count, 1)
            self.assertTrue((viewer / "web/licenses.html").is_file())
            self.assertTrue((viewer / "node_modules/.aidiy-setup-node.json").is_file())
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 4)

            # 元のライセンスは、引き続きソースの変更として検知する。
            self.put("LICENSE", "new canonical license source")
            self.assertTrue(module.setup())
            self.assertEqual(setup.call_count, 6)
            self.assertIn("前回成功時より新しいソース・設定", output.getvalue())

    def test_diag_ui_change_does_not_reinstall_electron(self):
        module = load("frontend_diag")
        with ExitStack() as stack:
            stack.enter_context(patch.object(module, "THIS_DIR", self.root))
            stack.enter_context(patch.object(os, "environ", {**os.environ, "DISPLAY": ":9", "CODESPACES": ""}))
            stack.enter_context(patch("_runtime_requirements.check_project_node_runtime", return_value=(True, "ok")))
            spec = stack.enter_context(patch.object(module.importlib.util, "spec_from_file_location"))
            stack.enter_context(patch.object(module.importlib.util, "module_from_spec", return_value=SimpleNamespace()))
            output = stack.enter_context(redirect_stdout(io.StringIO()))
            prepare = spec.return_value.loader.exec_module
            calls = []
            def provide_helper(helper):
                helper.setup_dependencies = lambda *args, **kwargs: (calls.append("electron") or True)
            prepare.side_effect = provide_helper
            spec.return_value.name = "fake_electron_helper"
            self.put("ui/package.json", "{}")
            self.put("ui/package-lock.json", "{}")
            self.put("ui/node_modules/.package-lock.json",
                     json.dumps({"packages": {"node_modules/ui-dep": {"version": "1"}}}))
            self.put("ui/node_modules/ui-dep/package.json", "{}")
            self.put_electron(self.root)
            run = stack.enter_context(patch.object(module.subprocess, "run"))
            self.assertTrue(module.setup_desktop(continue_on_error=True))
            self.put("ui/package-lock.json", '{"step":2}')
            self.assertTrue(module.setup_desktop(continue_on_error=True))
            self.assertEqual(calls, ["electron"])
            self.assertEqual(run.call_count, 1)
            self.assertIn(f"Diag Electron: {MESSAGE}", output.getvalue())
            self.assertTrue(module.setup_desktop(continue_on_error=True))
            self.assertEqual(run.call_count, 1)
            self.assertIn(f"Diag UI: {MESSAGE}", output.getvalue())

    def test_discord_and_slack_relink_and_supplement_config_without_rebuild(self):
        for name in ("discord", "slack"):
            with self.subTest(name=name), ExitStack() as stack:
                module = load(f"frontend_channels/{name}")
                folder = self.root / "frontend_channels" / name
                self.put("frontend_aide/host/src/arrival-effect.ts")
                self.put(f"frontend_channels/{name}/package.json", "{}")
                self.put(f"frontend_channels/{name}/node_modules/.package-lock.json",
                         '{"packages":{"node_modules/dep":{"version":"1"}}}')
                self.put(f"frontend_channels/{name}/node_modules/dep/package.json", '{"version":"1"}')
                stack.enter_context(patch.object(module, "THIS_DIR", folder))
                stack.enter_context(patch.object(module, "check_project_node_runtime", return_value=(True, "ok")))
                running = stack.enter_context(patch.object(module, f"_{name}_in_use", return_value=False))
                run = stack.enter_context(patch.object(module.subprocess, "run"))
                prepare = stack.enter_context(patch.object(module, "prepare_electron_binary", return_value=True))
                launcher = stack.enter_context(patch.object(module, "install_launcher", return_value=True))
                supplement = stack.enter_context(patch.object(module, "_supplement_config", return_value=True))
                output = stack.enter_context(redirect_stdout(io.StringIO()))
                self.put_electron(folder)
                self.put(f"frontend_channels/{name}/panel/view.js")
                self.put(f"frontend_channels/{name}/panel/build-manifest.json")
                self.cache.stamp.unlink(missing_ok=True)
                self.assertTrue(module.setup(report=False))
                self.assertEqual(run.call_count, 4)
                running.return_value = True
                self.assertTrue(module.setup(report=False))
                self.assertEqual(run.call_count, 4)
                self.assertEqual(prepare.call_count, 1)
                self.assertEqual(supplement.call_count, 2)
                self.assertEqual(launcher.call_count, 2)
                self.assertIn("起動コマンドと共通設定を確認", output.getvalue())
                (folder / "panel/view.js").unlink()
                running.return_value = False
                self.assertTrue(module.setup(report=False))
                self.assertEqual(run.call_count, 8)
                self.assertFalse((folder / "node_modules/.aidiy-setup-node.json").is_file())

    def test_gemini_uses_bundle_and_explicit_rebuild_bypasses_receipt(self):
        module = load("command_gemini")
        self.put("node_modules/.package-lock.json", json.dumps({"packages": {
            "node_modules/node-pty": {"optional": True},
        }}))
        self.put("node_modules/node-pty/package.json", "{}")
        with ExitStack() as stack:
            stack.enter_context(patch.object(module, "GEMINI_DIR", self.root))
            stack.enter_context(patch.object(module, "check_project_node_runtime", return_value=(True, "ok")))
            launcher = stack.enter_context(patch.object(module, "install_standalone_launcher", return_value=True))
            verify = stack.enter_context(patch.object(module, "verify_cli", return_value=True))
            stack.enter_context(redirect_stdout(io.StringIO()))

            def run(args, **kwargs):
                if args[-1] == "bundle":
                    self.put("bundle/gemini.js")
                    self.put("packages/cli/src/generated/git-commit.ts")
                return True

            mock = stack.enter_context(patch.object(module, "run_command", side_effect=run))
            self.assertTrue(module.setup())
            self.assertTrue(module.setup())
            self.assertEqual(mock.call_count, 2)
            self.assertEqual(launcher.call_count, 2)
            self.assertEqual(verify.call_count, 2)
            verify.return_value = False
            self.assertFalse(module.setup())
            self.assertEqual(mock.call_count, 2)
            verify.return_value = True
            self.assertTrue(module.setup({"_force_node_setup": True}))
            self.assertEqual(mock.call_count, 4)
            self.put("bundle/asset.js")
            (self.root / "bundle/gemini.js").unlink()
            self.assertTrue(module.setup())
            self.assertEqual(mock.call_count, 6)

    def test_vscode_checks_receipt_owner_even_when_version_matches(self):
        module = load("frontend_aide/host")
        p = self.put("extension/aidiy-installation.json", json.dumps({"version": 1, "root": str(self.root)}))
        self.put("extension/package.json", '{"version":"0.1.0"}')
        extensions = [("fixture.code", "0.1.0", self.output)]
        with patch.object(module.subprocess, "run") as run:
            run.return_value.stdout = str(p.parent) + "\n"
            self.assertFalse(module.installed_extensions_match_checkout("code", extensions))
            p.write_text(json.dumps({"version": 1, "root": str(ROOT)}), encoding="utf-8")
            self.assertTrue(module.installed_extensions_match_checkout("code", extensions))


if __name__ == "__main__":
    unittest.main()
