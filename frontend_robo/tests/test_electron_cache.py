"""全3機種のキャッシュ選択と npm パッケージの版一致を回帰確認する。"""
import json
import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

ROBO = Path(__file__).resolve().parents[1]
ROOT = ROBO.parent
sys.path.insert(0, str(ROBO))
sys.path.insert(0, str(ROOT / "scripts"))
import _robo_electron as robo
import _setup_electron as shared


class SharedCacheTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.cache = self.root / "cache"
        self.cache.mkdir()
        self.enterContext(patch.object(shared, "CACHE_DIR", self.cache))
        self.enterContext(patch.object(shared, "_runtime_in_use", return_value=False))
        self.enterContext(patch.object(shared.sys, "platform", "win32"))
        self.enterContext(patch.object(shared.platform, "machine", return_value="AMD64"))
        self.down = self.enterContext(patch.object(shared, "_download_archive"))
        self.enterContext(patch.object(robo, "ELECTRON_BASELINE", "44.13.2"))

    def archive(self, name_version, contents_version=None, platform="win32", arch="x64"):
        archive = self.cache / f"electron-v{name_version}-{platform}-{arch}.zip"
        with zipfile.ZipFile(archive, "w") as z:
            z.writestr("version", contents_version or name_version)
            for name in shared.electron_runtime_names():
                z.writestr(name, b"fixture")
        return archive

    @staticmethod
    def package(work, version):
        package = work / "node_modules/electron"
        package.mkdir(parents=True, exist_ok=True)
        (package / "package.json").write_text(json.dumps({"version": version}), encoding="utf-8")
        (package / "install.js").touch()

    def test_all_three_use_newer_cache_and_matching_package(self):
        old = self.archive("44.13.2")
        new = self.archive("45.8.3")
        for name in ("tinybit/.tinybit", "piecar/.piecar", "esp32dsp/.esp32dsp"):
            work = self.root / name
            self.package(work, "44.13.2")
            with self.subTest(name=name), patch.object(robo.subprocess, "run") as run:
                def npm(command, **kwargs):
                    if command[1] == "update":
                        self.assertEqual(command[2], "electron")
                        self.assertIn("--prefer-online", command)
                        return  # 模擬の古いレジストリ情報
                    self.package(kwargs["cwd"], command[-1].split("@")[1])
                run.side_effect = npm
                robo.prepare(work, name, "npm")
                self.assertEqual(run.call_args_list[0].args[0][1:3], ["update", "electron"])
                self.assertEqual(run.call_args.args[0][-1], "electron@45.8.3")
                self.assertIn("--ignore-scripts", run.call_args.args[0])
                self.assertTrue(shared.electron_binary_ready(work))
                self.assertEqual(shared.get_electron_version(work), "45.8.3")
                run.reset_mock()
                robo.prepare(work, name, "npm")
                self.assertEqual(run.call_count, 1)
                self.assertEqual(run.call_args.args[0][1:3], ["update", "electron"])
        self.down.assert_not_called()
        self.assertTrue(old.exists() and new.exists())

    def test_registry_newer_than_cache_updates_binary(self):
        self.archive("44.13.3")
        work = self.root / "tinybit"
        self.package(work, "44.13.2")
        def download(archive, version, *_):
            self.assertEqual(version, "44.14.2")
            self.assertEqual(self.archive(version), archive)
        self.down.side_effect = download
        with patch.object(robo.subprocess, "run", side_effect=lambda *a, **k: self.package(work, "44.14.2")):
            robo.prepare(work, "Tiny:bit", "npm")
        self.down.assert_called_once()
        self.assertEqual(shared.get_electron_version(work), "44.14.2")
        self.assertTrue(shared.electron_binary_ready(work))

    def test_piecar_manifest_only_needs_its_own_directory(self):
        work = self.root / "piecar"
        work.mkdir()
        with patch.object(robo, "ROBO", self.root), patch.object(robo, "node_tools", return_value=("node","npm")), \
                patch.object(robo, "prepare") as prepare:
            robo.install_piecar(work)
        self.assertEqual(json.loads((work / "package.json").read_text())["devDependencies"], {"electron": ">=44.13.2"})
        prepare.assert_called_once_with(work,"PieCar","npm")

    def test_numeric_order_and_wrong_platform_or_invalid_archives(self):
        self.archive("44.13.9")
        self.archive("44.13.10")
        self.archive("44.13.11", contents_version="44.13.1")
        (self.cache / "electron-v44.13.12-win32-x64.zip").write_bytes(b"not a zip")
        self.archive("44.13.13", arch="arm64")
        self.archive("44.13.14", platform="linux")
        self.assertEqual(shared.latest_cached_compatible_version("44.13.2"), "44.13.10")
        self.assertEqual(shared.latest_cached_compatible_version("44.13.15"), "44.13.15")
        self.archive("44.14.0")
        self.assertEqual(shared.latest_cached_compatible_version("44.13.2"), "44.14.0")
        self.archive("45.1.0")
        self.archive("46.0.0-beta.1")
        self.archive("47.0.0", arch="arm64")
        self.assertEqual(shared.latest_cached_compatible_version("44.13.2"), "45.1.0")
        self.assertEqual(shared.latest_cached_compatible_version("45.2.0"), "45.2.0")

    def test_does_not_use_new_binary_when_package_install_fails(self):
        self.archive("44.13.3")
        work = self.root / "tinybit"
        self.package(work, "44.13.2")
        with patch.object(robo.subprocess, "run"):  # package version did not change
            with self.assertRaisesRegex(ValueError, "版が一致"):
                robo.prepare(work, "Tiny:bit", "npm")
        self.down.assert_not_called()

    def test_peer_dist_is_reused_across_normal_and_robo_paths(self):
        work = self.root / "frontend_robo/piecar/.piecar"
        self.package(work, "44.13.3")
        peer = self.root / "frontend_diag"
        self.package(peer, "44.13.3")
        dist = peer / "node_modules/electron/dist"
        dist.mkdir()
        (dist / "version").write_text("44.13.3")
        for name in shared.electron_runtime_names():
            (dist / name).write_bytes(b"fixture")
        self.assertTrue(shared.prepare_electron_binary(work, "PieCar", allow_download=False))
        self.assertTrue(shared.electron_binary_ready(work))
        self.down.assert_not_called()


class MakeCodeDependenciesTests(unittest.TestCase):
    def test_cached_setup_repairs_makecode_config_without_installing_modules(self):
        spec = importlib.util.spec_from_file_location("robo_setup_fixture", ROBO / "_setup.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        product = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        work = product / ".tinybit"
        modules = work / "node_modules"
        modules.mkdir(parents=True)
        config = modules / "pxtcli.json"
        python = work / "venv/python"
        python.parent.mkdir()
        python.touch()
        (work / "venv/pyvenv.cfg").touch()
        (work / ".owner").write_text(module.識別子, encoding="utf-8")
        with (patch.multiple(module, 製品=product, 環境=work, 所有印=work / ".owner",
                             専用Python=python, モジュール=modules),
              patch.object(module, "node_tools", return_value=("node", "npm")),
              patch.object(module, "setup_reuse") as reuse,
              patch.object(module, "prepare_tinybit_runtime") as install,
              patch.object(module.launcher, "install") as register,
              patch.object(module.subprocess, "run") as probe,
              patch.object(module, "実行") as run):
            probe.return_value.returncode = 0
            cache = reuse.return_value
            cache.ready.return_value = True
            reuse.return_value = cache, "cache"
            module.setup()
            self.assertNotIn(config, reuse.call_args.kwargs["outputs"])
            self.assertEqual(json.loads(config.read_text(encoding="utf-8")), {"targetdir": "pxt-microbit"})
            config.write_text('{"targetdir":"other","keep":true}', encoding="utf-8")
            module.setup()
            self.assertEqual(json.loads(config.read_text(encoding="utf-8")), {"targetdir": "pxt-microbit", "keep": True})
            stamp = config.stat().st_mtime_ns
            module.setup()
            self.assertEqual(stamp, config.stat().st_mtime_ns)
            self.assertEqual(register.call_count, 3)
            self.assertEqual(probe.call_count, 3)
            self.assertTrue(all("edge_tts" in c.args[0][-1] for c in probe.call_args_list))
            install.assert_not_called()
            run.assert_not_called()
            cache.begin.assert_not_called()

    def test_tinybit_writes_makecode_config_after_npm_prunes_unmanaged_files(self):
        spec = importlib.util.spec_from_file_location("robo_setup_fixture", ROBO / "_setup.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            config = work / "node_modules/pxtcli.json"
            config.parent.mkdir()

            def npm_update(*_args):
                config.unlink(missing_ok=True)

            with patch.object(module, "prepare_makecode_dependencies") as makecode, \
                    patch.object(module, "prepare", side_effect=npm_update) as electron:
                config.write_text('{"targetdir":"old"}', encoding="utf-8")
                module.prepare_tinybit_runtime(work, work, "npm", None)
                self.assertEqual(json.loads(config.read_text(encoding="utf-8")), {"targetdir": "pxt-microbit"})
                makecode.assert_called_once_with(work, work, "npm", None)
                electron.assert_called_once_with(work, "Tiny:bit", "npm")

    def test_electron_update_does_not_reinstall_makecode_on_next_setup(self):
        spec = importlib.util.spec_from_file_location("robo_setup_fixture", ROBO / "_setup.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            product, work = root / "source", root / "work"
            product.mkdir()
            work.mkdir()
            deps = {"electron":"^44.7.0", "pxt":"0.5.1", "pxt-microbit":"9.1.3"}
            (product / "package.json").write_text(json.dumps({"devDependencies":deps}))
            source_lock = {"packages":{"":{"devDependencies":deps},"node_modules/electron":{"version":"44.13.3"}}}
            (product / "package-lock.json").write_text(json.dumps(source_lock))
            calls = []
            def run(*args):
                calls.append(args)
                for f in (".package-lock.json", "electron/install.js", "pxt/cli.js", "pxt-microbit/package.json"):
                    p = work / "node_modules" / f
                    p.parent.mkdir(parents=True, exist_ok=True)
                    p.touch()
            module.prepare_makecode_dependencies(product,work,"npm",run)
            self.assertEqual(len(calls),1)
            # 実際の npm update は --no-save でも作業 lock を更新する。
            generated = json.loads((work / "package-lock.json").read_text())
            generated["packages"]["node_modules/electron"]["version"] = "44.14.0"
            (work / "package-lock.json").write_text(json.dumps(generated))
            module.prepare_makecode_dependencies(product,work,"npm",run)
            self.assertEqual(len(calls),1)
            self.assertEqual(json.loads((product / "package-lock.json").read_text()),source_lock)
            # 配布 lock の更新だけは無視し、package.json の変更で新規導入する。
            source_lock["packages"]["node_modules/electron"]["version"]="44.14.1"
            (product / "package-lock.json").write_text(json.dumps(source_lock))
            module.prepare_makecode_dependencies(product,work,"npm",run)
            self.assertEqual(len(calls),1)
            (product / "package.json").write_text(json.dumps({"devDependencies": {**deps, "pxt":"0.5.2"}}))
            module.prepare_makecode_dependencies(product,work,"npm",run)
            self.assertEqual(len(calls),2)


class DeclaredVersionTests(unittest.TestCase):
    def test_robo_baseline_matches_normal_distribution_locks(self):
        version = robo.ELECTRON_BASELINE
        for folder in ("frontend_diag", "frontend_avatar", "frontend_aide/host", "frontend_aide/viewer", "frontend_channels/discord", "frontend_channels/slack", "frontend_robo/tinybit"):
            with self.subTest(folder=folder):
                lock = json.loads((ROOT / folder / "package-lock.json").read_text(encoding="utf-8"))
                self.assertEqual(lock["packages"]["node_modules/electron"]["version"], version)
                manifest = json.loads((ROOT / folder / "package.json").read_text(encoding="utf-8"))
                self.assertEqual(manifest["devDependencies"]["electron"], f">={version}")


if __name__ == "__main__":
    unittest.main()
