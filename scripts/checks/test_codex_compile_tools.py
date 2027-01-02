"""Codex の不足ツール導入。実ネットワーク・インストーラーは実行しない。"""
import contextlib
import hashlib
import importlib.util
import io
import os
import re
from datetime import datetime
from pathlib import Path
import tempfile
import tomllib
import types
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]

def load(relative):
    spec = importlib.util.spec_from_file_location('test_compile_tools_' + Path(relative).stem, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

compile = load('command_codex/_build.py')
helper = load('command_codex/aidiy/setup_tools.py')


class ReleaseVersionTests(unittest.TestCase):
    def test_runtime_and_local_packages_match_workspace(self):
        # Windows ホスト・初期送信版・ローカル依存を本体と同じ版で配布する。
        workspace = compile.WORKSPACE_DIR
        manifest = tomllib.loads((workspace / "Cargo.toml").read_text(encoding="utf-8"))
        version = manifest["workspace"]["package"]["version"]
        self.assertNotEqual(version, "0.0.0")
        self.assertEqual(compile.DEFAULT_CLIENT_VERSION, version)
        packages = tomllib.loads((workspace / "Cargo.lock").read_text(encoding="utf-8"))["package"]
        local = {pkg["name"]: pkg["version"] for pkg in packages if "source" not in pkg}
        self.assertIn("codex-cli", local)
        self.assertIn("codex-code-mode-host", local)
        self.assertEqual({name: v for name, v in local.items() if v != version}, {})


class CompilePromptTests(unittest.TestCase):
    def test_direct_compile_empty_input_accepts_but_no_declines(self):
        for flags in ([], ["--debug"], ["--detach"], ["--low-memory"], ["--detach", "--low-memory"]):
            for answer in ("", "n", "y"):
                with self.subTest(flags=flags, answer=answer), \
                     patch.object(compile.sys, "argv", ["_build.py", *flags]), \
                     patch("builtins.input", return_value=answer) as prompt, \
                     patch.object(compile, "running_compile", return_value=None), \
                     patch.object(compile, "compile_with_status", return_value=True) as build, \
                     patch.object(compile, "start_detached", return_value=0) as detach, \
                     contextlib.redirect_stdout(io.StringIO()):
                    if "--detach" in flags and answer != "n":
                        with self.assertRaises(SystemExit) as exited:
                            compile.main()
                        self.assertEqual(exited.exception.code, 0)
                    else:
                        compile.main()
                    self.assertIn("([y]/n)", prompt.call_args.args[0])
                    self.assertEqual(build.called, answer != "n" and "--detach" not in flags)
                    self.assertEqual(detach.called, answer != "n" and "--detach" in flags)
                    if build.called:
                        self.assertEqual(build.call_args.kwargs['low_memory'], '--low-memory' in flags)
                    if detach.called:
                        self.assertEqual(detach.call_args.kwargs['low_memory'], '--low-memory' in flags)

    def test_eof_is_not_enter_and_yes_bypasses_question(self):
        with patch("builtins.input", side_effect=EOFError):
            self.assertFalse(compile.ask_yes_no("compile?", default="y"))
        with patch.object(compile.sys, "argv", ["_build.py", "--yes"]), \
             patch("builtins.input") as prompt, \
             patch.object(compile, "running_compile", return_value=None), \
             patch.object(compile, "compile_with_status", return_value=True) as build, \
             contextlib.redirect_stdout(io.StringIO()):
            compile.main()
            prompt.assert_not_called()
            build.assert_called_once()


class ReuseTests(unittest.TestCase):
    def test_reuse_precedes_all_build_tool_checks_and_requires_valid_artifacts(self):
        for windows in (False, True):
            with self.subTest(windows=windows), tempfile.TemporaryDirectory() as folder:
                root = Path(folder)
                workspace = root / "codex-rs"
                workspace.mkdir()
                source = workspace / "Cargo.lock"
                source.write_text("locked", encoding="utf-8")
                (root / "aidiy").mkdir()
                install = root / "bin"
                install.mkdir()
                exe = ".exe" if windows else ""
                with patch.multiple(compile, CODEX_DIR=root, WORKSPACE_DIR=workspace, INSTALL_DIR=install,
                                    BUILD_DIR=root / "build", IS_WINDOWS=windows, EXE=exe), \
                     patch.object(os, "environ", {**os.environ, "PATH": "", "CARGO_HOME": str(root / "no-cargo"),
                                             "AIDIY_FORCE_BUILD": "0"}), \
                     patch.object(compile, "ensure_prerequisites", return_value=(None, None)) as prerequisites, \
                     patch.object(compile, "prepare_install") as setup_runtime, \
                     patch.object(compile, "install_standalone_launcher", return_value=True) as launcher, \
                     patch.object(compile, "run") as run, contextlib.redirect_stdout(io.StringIO()) as log:
                    target = compile.windows_target() if windows else None
                    cache, output = compile.compile_cache(target, True, False)
                    cache.begin()
                    for artifact in cache.outputs:
                        artifact.write_bytes(b"installed")
                    cache.save()
                    self.assertTrue(cache.ready())
                    self.assertEqual(compile.compile_codex(), output)
                    self.assertIn("ソース変更無し", log.getvalue())
                    prerequisites.assert_not_called()
                    setup_runtime.assert_not_called()
                    run.assert_not_called()
                    launcher.assert_called_once()
                    self.assertEqual(output.read_bytes(), b"installed")

                    # Explicit rebuild, profile mismatch, absent support artifact, and changed
                    # sources all take the normal prerequisite path rather than returning success.
                    with patch.object(os, "environ", {**os.environ, "AIDIY_FORCE_BUILD": "1"}):
                        self.assertIsNone(compile.compile_codex())
                    self.assertIsNone(compile.compile_codex(release=False))
                    cache.outputs[-1].unlink()
                    self.assertIsNone(compile.compile_codex())
                    cache.begin()
                    for artifact in cache.outputs:
                        artifact.write_bytes(b"installed")
                    cache.save()
                    source.write_text("changed", encoding="utf-8")
                    self.assertIsNone(compile.compile_codex())
                    self.assertEqual(prerequisites.call_count, 4)


class BootstrapTests(unittest.TestCase):
    def setUp(self):
        # ここではビルドコマンドだけを検証する。実際の成功記録に触れず、
        # キャッシュの判定は一時ディレクトリを使う ReuseTests で確認する。
        cache = Mock()
        cache.ready.return_value = False
        self.enterContext(patch.object(compile, "compile_cache", return_value=(cache, None)))

    def test_unix_rustup_inherits_proxy_case_and_keeps_unrelated_secrets_out(self):
        env = {"https_proxy": "http://proxy.invalid:8080", "no_proxy": "localized.invalid",
               "HTTP_PROXY": "http://fallback.invalid:8080", "SSL_CERT_FILE": "/fixture.pem",
               "API_KEY": "not-for-rustup", "RUSTUP_DIST_SERVER": "https://untrusted.invalid"}
        # Windows の os.environ はキーを大文字にする。Unix の大文字・小文字を区別して試す。
        with patch.object(helper.os, "environ", env.copy()):
            child = helper.tool_environment()
        for name in ("https_proxy", "no_proxy", "HTTP_PROXY", "SSL_CERT_FILE"):
            self.assertEqual(child[name], env[name])
        self.assertNotIn("API_KEY", child)
        self.assertNotIn("RUSTUP_DIST_SERVER", child)

    def test_low_memory_only_changes_final_targets_and_keeps_dependency_environment(self):
        for windows in (True, False):
            env = {'PATH': '', 'RUSTFLAGS': '-C link-arg=fixture'}
            with self.subTest(windows=windows), tempfile.TemporaryDirectory() as folder, \
                 patch.object(compile, 'IS_WINDOWS', windows), \
                 patch.object(compile, 'TARGET_DIR', Path(folder)), \
                 patch.object(compile, 'ensure_prerequisites', return_value=(env, 'fixture-target')), \
                 patch.object(compile.shutil, 'which', return_value=None), \
                 patch.object(compile, 'prepare_install', return_value=True), \
                 patch.object(compile, 'free_gb', return_value=30), \
                 patch.object(compile, 'run', return_value=True) as run, \
                 contextlib.redirect_stdout(io.StringIO()):
                compile.compile_codex(jobs=8, low_memory=True)
            commands = [call.args[0] for call in run.call_args_list]
            self.assertEqual(len(commands), 1 if windows else 2)
            for cmd in commands:
                self.assertEqual(cmd[:3], ['cargo', 'rustc', '--locked'])
                self.assertEqual(cmd[cmd.index('--jobs') + 1], '1')
                self.assertEqual(cmd[-5:], ['--', '-C', 'lto=off', '-C', 'debuginfo=0'])
                self.assertEqual(cmd.count('--bin'), 1)
            if not windows:
                self.assertEqual(commands[1][commands[1].index('--bin') + 1], 'codex-code-mode-host')
            self.assertEqual(env, {'PATH': '', 'RUSTFLAGS': '-C link-arg=fixture'})

    def test_debug_low_memory_is_rejected_before_preparation(self):
        with patch.object(compile, 'ensure_prerequisites') as prepare:
            with self.assertRaises(ValueError):
                compile.compile_codex(release=False, low_memory=True)
            prepare.assert_not_called()

    def test_compile_leaves_parallelism_to_cargo_unless_explicit(self):
        for jobs in (None, 2):
            with self.subTest(jobs=jobs), \
                 patch.object(compile, 'ensure_prerequisites', return_value=({'PATH': ''}, None)), \
                 patch.object(compile.shutil, 'which', return_value=None), \
                 patch.object(compile, 'prepare_install', return_value=True), \
                 patch.object(compile, 'free_gb', return_value=15), \
                 patch.object(compile, 'run', return_value=False) as run, \
                 contextlib.redirect_stdout(io.StringIO()):
                compile.compile_codex(jobs=jobs)
                command = run.call_args.args[0]
                if jobs is None:
                    self.assertNotIn('--jobs', command)
                else:
                    self.assertEqual(command[-2:], ['--jobs', '2'])

    def test_low_disk_limits_jobs_even_when_explicit(self):
        for gb in (8.9, 0, 14.9, 15, -1):
            for jobs in (None, 4):
                with self.subTest(gb=gb, jobs=jobs), \
                     patch.object(compile, 'ensure_prerequisites', return_value=({'PATH': ''}, None)), \
                     patch.object(compile.shutil, 'which', return_value=None), \
                     patch.object(compile, 'prepare_install', return_value=True), \
                     patch.object(compile, 'free_gb', return_value=gb), \
                     patch.object(compile, 'run', return_value=False) as run, \
                     contextlib.redirect_stdout(io.StringIO()) as output:
                    compile.compile_codex(jobs=jobs)
                command = run.call_args.args[0]
                if 0 <= gb < 15:
                    self.assertEqual(command[-2:], ['--jobs', '1'])
                    self.assertIn('並列ジョブ数: 1（空き容量が 15GB 未満のため自動制限）', output.getvalue())
                elif jobs is None:
                    self.assertNotIn('--jobs', command)
                else:
                    self.assertEqual(command[-2:], ['--jobs', '4'])

    def prepare(self, **values):
        defaults = dict(IS_WINDOWS=False, find_cargo_bin=lambda: None,
                        free_gb=lambda _: 30, check_prerequisites=lambda: ({'PATH':'test'}, None))
        defaults.update(values)
        stack = contextlib.ExitStack()
        self.addCleanup(stack.close)
        stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
        for key, value in defaults.items():
            stack.enter_context(patch.object(compile, key, value))
        stack.enter_context(patch.object(compile.shutil, 'which', return_value='/usr/bin/tool'))
        fake = types.SimpleNamespace(install_unix_rust=unittest.mock.Mock(), install_windows_tool=unittest.mock.Mock())
        stack.enter_context(patch.object(compile.importlib.util, 'module_from_spec', return_value=fake))
        stack.enter_context(patch.object(compile.importlib.util, 'spec_from_file_location', return_value=types.SimpleNamespace(loader=types.SimpleNamespace(exec_module=lambda _: None))))
        return fake

    def test_missing_unix_rust_installed_once_then_rechecked(self):
        fake = self.prepare()
        self.assertIsNotNone(compile.ensure_prerequisites()[0])
        fake.install_unix_rust.assert_called_once_with()
        fake.install_windows_tool.assert_not_called()

    def test_existing_tools_never_reinstalled(self):
        fake = self.prepare(find_cargo_bin=lambda: Path('/some/bin'))
        self.assertIsNotNone(compile.ensure_prerequisites()[0])
        fake.install_unix_rust.assert_not_called()

    def test_windows_only_missing_llvm_installed(self):
        fake = self.prepare(IS_WINDOWS=True, find_cargo_bin=lambda: Path('C:/cargo'),
                            find_llvm_mingw_bin=lambda _: None)
        self.assertIsNotNone(compile.ensure_prerequisites()[0])
        fake.install_windows_tool.assert_called_once_with('llvm-mingw')

    def test_windows_both_installed(self):
        fake = self.prepare(IS_WINDOWS=True, find_llvm_mingw_bin=lambda _: None)
        compile.ensure_prerequisites()
        self.assertEqual(fake.install_windows_tool.call_args_list, [unittest.mock.call('rust'), unittest.mock.call('llvm-mingw')])

    def test_low_disk_stops_before_download(self):
        fake = self.prepare(free_gb=lambda _: 4)
        self.assertEqual(compile.ensure_prerequisites(), (None, None))
        fake.install_unix_rust.assert_not_called()

    def test_failure_does_not_continue(self):
        fake = self.prepare()
        fake.install_unix_rust.side_effect = RuntimeError('checksum failed')
        self.assertEqual(compile.ensure_prerequisites(), (None, None))

    def test_native_compiler_missing_no_install(self):
        fake = self.prepare()
        with patch.object(compile.shutil, 'which', return_value=None):
            self.assertEqual(compile.ensure_prerequisites(), (None, None))
        fake.install_unix_rust.assert_not_called()

    def test_macos_stub_is_not_developer_tools(self):
        fake = self.prepare()
        with patch.object(compile.sys, 'platform', 'darwin'), patch.object(compile.subprocess, 'run', return_value=types.SimpleNamespace(returncode=1, stdout='')):
            self.assertEqual(compile.ensure_prerequisites(), (None, None))
        fake.install_unix_rust.assert_not_called()

    def test_check_does_not_bootstrap(self):
        with patch.object(compile.sys, 'argv', ['_build.py', '--check']), patch.object(compile, 'check_prerequisites', return_value=({}, None)), patch.object(compile, 'ensure_prerequisites') as install, contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(SystemExit) as error:
                compile.main()
            self.assertEqual(error.exception.code, 0)
            install.assert_not_called()

class ObjectPlacementTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.object(compile, 'INSTALL_DIR', self.root))
        self.enterContext(patch.object(compile, 'EXE', '.exe'))
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.built = self.root / 'codex.exe'
        self.built.write_bytes(b'new executable')
        self.output = self.root / 'aidiy_codex.exe'
        self.output.write_bytes(b'old executable')
        self.staged = self.root / 'aidiy_codex_temp.exe'

    def test_success_replaces_existing_binary_after_staging(self):
        replace = compile.os.replace
        seen = []

        def observe(source, output):
            if output == self.output:
                self.assertEqual(source, self.staged)
                self.assertEqual(source.read_bytes(), b'new executable')
                self.assertEqual(output.read_bytes(), b'old executable')
                seen.append(True)
            replace(source, output)

        with patch.object(compile.os, 'replace', side_effect=observe):
            self.assertEqual(compile.install_object(self.built), self.output)
        self.assertEqual(seen, [True])
        self.assertEqual(self.output.read_bytes(), b'new executable')
        self.assertFalse(self.staged.exists())

    def test_locked_binary_keeps_completed_staging_file(self):
        replace = compile.os.replace

        def locked(source, output):
            if output == self.output:
                raise PermissionError('in use')
            replace(source, output)

        with patch.object(compile.os, 'replace', side_effect=locked):
            self.assertIsNone(compile.install_object(self.built))
        self.assertEqual(self.output.read_bytes(), b'old executable')
        self.assertEqual(self.staged.read_bytes(), b'new executable')

    def test_failed_generation_does_not_publish_partial_file(self):
        self.staged.write_bytes(b'previous complete executable')

        def partial_copy(source, output):
            output.write_bytes(b'partial')
            raise OSError('disk full')

        with patch.object(compile.shutil, 'copy2', side_effect=partial_copy):
            self.assertIsNone(compile.install_object(self.built))
        self.assertEqual(self.output.read_bytes(), b'old executable')
        self.assertEqual(self.staged.read_bytes(), b'previous complete executable')
        self.assertEqual(list(self.root.glob('*.tmp')), [])

class InstallerTests(unittest.TestCase):
    def test_custom_home_protected(self):
        with patch.object(helper.os, 'environ', {'CARGO_HOME':'custom'}), patch.object(helper, 'download_verified') as download:
            with self.assertRaisesRegex(RuntimeError, 'CARGO_HOME'):
                helper.install_unix_rust()
            download.assert_not_called()

    def test_existing_cargo_protected(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(helper.os, 'environ', {}), patch.object(helper.Path, 'home', return_value=Path(directory)), patch.object(helper, 'download_verified') as download:
            (Path(directory)/'.cargo').mkdir()
            with self.assertRaisesRegex(RuntimeError, '既に'):
                helper.install_unix_rust()
            download.assert_not_called()

    def test_checksum_before_execution(self):
        binary=b'installer'
        for digest, succeeds in [(hashlib.sha256(binary).hexdigest(), True), ('0'*64, False)]:
            with tempfile.TemporaryDirectory() as directory:
                target=Path(directory)/'installer'
                opener=types.SimpleNamespace(open=unittest.mock.Mock(side_effect=[io.BytesIO((digest+'  file').encode()),io.BytesIO(binary)]))
                with patch.object(helper.urllib.request, 'build_opener', return_value=opener):
                    if succeeds:
                        helper.download_verified(helper.STATIC_ORIGIN+'rustup/archive/file',target)
                        self.assertEqual(target.read_bytes(),binary)
                    else:
                        with self.assertRaisesRegex(RuntimeError,'一致'):
                            helper.download_verified(helper.STATIC_ORIGIN+'rustup/archive/file',target)

    def test_no_non_official_download_or_redirect(self):
        with self.assertRaises(RuntimeError):
            helper.download_verified('https://evil.invalid/file', Path('unused'))
        with self.assertRaises(RuntimeError):
            helper.OfficialRedirect().redirect_request(None,None,302,'',{},'http://static.rust-lang.org/file')

    def test_no_api_credentials_or_mirror_in_installer_environment(self):
        with patch.object(helper.os, 'environ', {'SECRET_API_KEY':'hidden','RUSTUP_DIST_SERVER':'https://evil.invalid','CARGO_HOME':'custom','HOME':'home'}):
            env=helper.tool_environment()
            self.assertEqual(env['HOME'],'home')
            self.assertNotIn('SECRET_API_KEY',env)
            self.assertNotIn('RUSTUP_DIST_SERVER',env)

    def test_windows_uses_inner_tree_aware_deadlines(self):
        with patch.object(helper.shutil, 'which', return_value='node'), patch.object(helper.subprocess, 'run') as run:
            helper.install_windows_tool('rust')
            self.assertNotIn('timeout',run.call_args.kwargs)

    def test_supported_hosts(self):
        with patch.object(helper.platform,'libc_ver',return_value=('glibc','2.35')):
            self.assertEqual(helper.rust_host('Linux','x86_64'),'x86_64-unknown-linux-gnu')
            self.assertEqual(helper.rust_host('Darwin','arm64'),'aarch64-apple-darwin')
            with self.assertRaises(RuntimeError): helper.rust_host('Linux','unknown')

if __name__ == '__main__': unittest.main()

class CompileOutputTests(unittest.TestCase):
    def test_already_single_job_oom_offers_different_recovery(self):
        for extra, expected in [(['--release', '--jobs', '1'], True),
                                (['--release', '--jobs=1'], True),
                                (['--jobs', '1'], False),
                                (['--release', '--jobs', '1', '--', '-C', 'lto=off'], False)]:
            with self.subTest(extra=extra), contextlib.redirect_stdout(io.StringIO()) as output:
                command = [compile.sys.executable, '-c', 'import sys; print("rustc-LLVM ERROR: out of memory"); sys.exit(101)', *extra]
                self.assertFalse(compile.run(command, dict(compile.os.environ), 'ビルド'))
            result = output.getvalue()
            self.assertIn('並列ジョブ数はすでに 1', result)
            self.assertEqual('python _build.py --yes --jobs 1 --low-memory' in result, expected)
            self.assertNotIn('1（明示指定）', result)
            self.assertIn('キャッシュは削除せず', result)

    def test_prerequisite_details_are_only_for_explicit_check(self):
        for details in (False, True):
            with self.subTest(details=details), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                (root / 'cli').mkdir()
                for name in ('Cargo.toml', 'Cargo.lock', 'cli/Cargo.toml'):
                    (root / name).touch()
                output = io.StringIO()
                with patch.object(compile, 'WORKSPACE_DIR', root), \
                     patch.object(compile, 'IS_WINDOWS', False), \
                     patch.object(compile, 'find_cargo_bin', return_value=root), \
                     patch.object(compile.shutil, 'which', return_value='rustup'), \
                     patch.object(compile, 'build_environment', return_value={}), \
                     patch.object(compile, 'free_gb', return_value=30), \
                     contextlib.redirect_stdout(output):
                    self.assertEqual(compile.check_prerequisites(details), ({}, None))
                self.assertEqual('cargo:' in output.getvalue(), details)
                self.assertEqual('空き容量:' in output.getvalue(), details)

    def test_normal_check_keeps_low_disk_warning(self):
        with patch.object(compile, 'IS_WINDOWS', False), \
             patch.object(compile, 'find_cargo_bin', return_value=Path('/cargo')), \
             patch.object(compile.shutil, 'which', return_value='rustup'), \
             patch.object(compile, 'build_environment', return_value={}), \
             patch.object(compile, 'free_gb', return_value=1), \
             contextlib.redirect_stdout(io.StringIO()) as output:
            compile.check_prerequisites()
        self.assertIn('[WARN]', output.getvalue())
        self.assertIn('空き容量', output.getvalue())

    def test_install_success_is_silent_and_failure_keeps_recovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            built = root / 'built'
            built.write_bytes(b'example executable')
            with patch.object(compile, 'INSTALL_DIR', root), \
                 contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertIsNotNone(compile.install_object(built))
            self.assertEqual(output.getvalue(), '')
            with patch.object(compile, 'INSTALL_DIR', root), \
                 patch.object(compile, 'replace_file'), \
                 patch.object(compile.os, 'replace', side_effect=OSError('locked')), \
                 contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertIsNone(compile.install_object(built))
            self.assertIn('手動で入れ替えてください', output.getvalue())

    def test_compile_timestamps_each_nonblank_cargo_line(self):
        script = (
            'import sys; print("   Compiling crate_a", flush=True); '
            'print("", flush=True); print("   Compiling crate_b", file=sys.stderr, flush=True); '
            'print("    Finished", end="", flush=True)'
        )
        with patch.object(compile, "datetime") as clock, contextlib.redirect_stdout(io.StringIO()) as output:
            clock.now.side_effect = [datetime(2026, 12, 16, 14, 3, n) for n in range(4)]
            self.assertTrue(compile.run(
                [compile.sys.executable, "-c", script], dict(compile.os.environ), "ビルド"))
        self.assertEqual(output.getvalue().splitlines(), [
            "14:03:00 [INFO] ビルド中...",
            "14:03:01    Compiling crate_a",
            "",
            "14:03:02    Compiling crate_b",
            "14:03:03     Finished",
        ])

    def test_subprocess_keeps_progress_and_failure_code(self):
        with contextlib.redirect_stdout(io.StringIO()) as output:
            self.assertFalse(compile.run(
                [compile.sys.executable, '-c', 'print("progress", flush=True); raise SystemExit(7)'],
                dict(compile.os.environ), 'ビルド'))
        self.assertIn('ビルド中...', output.getvalue())
        self.assertIn('progress', output.getvalue())
        self.assertIn('終了コード 7', output.getvalue())
        self.assertNotIn('cargo build', output.getvalue())
        self.assertNotIn('--jobs 1', output.getvalue())

    def test_build_memory_guidance_uses_stderr_and_preserves_profile(self):
        cases = [
            ('memory allocation of 1048576 bytes failed\nmemory allocation of 49152 bytes failed', 101, True),
            ('failed to mmap rmeta metadata: example.rmeta', 101, True),
            ('The paging file is too small (os error 1455)', 101, True),
            ('out of memory', 101, True),
            ('error: mismatched types', 101, False),
            ('STATUS_STACK_BUFFER_OVERRUN', 101, False),
            ('memory allocation of 42 bytes failed', 0, False),
        ]
        for message, code, expected in cases:
            for release in (True, False):
                with self.subTest(message=message, release=release), \
                     contextlib.redirect_stdout(io.StringIO()) as output:
                    script = f'import sys; print({message!r}, file=sys.stderr, flush=True); sys.exit({code})'
                    command = [compile.sys.executable, '-c', script]
                    if release:
                        command.append('--release')
                    self.assertEqual(compile.run(command, dict(compile.os.environ), 'ビルド'), code == 0)
                result = output.getvalue()
                self.assertIn(message, re.sub(r"(?m)^\d{2}:\d{2}:\d{2} ", "", result))
                self.assertEqual('メモリ不足の可能性' in result, expected)
                self.assertEqual(result.count('python _build.py'), int(expected))
                if expected:
                    debug = '' if release else ' --debug'
                    self.assertIn(f'python _build.py --yes{debug} --jobs 1', result)
                    self.assertIn('キャッシュは削除せず', result)
