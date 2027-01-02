"""Discord / Slack の続行指定を副作用なしで確認する。"""
import contextlib
import importlib.util
import io
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[3]


def load(relative, name):
    spec = importlib.util.spec_from_file_location(name, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


MODULES = [load('frontend_channels/discord/_setup.py', 'discord_setup_continue'),
           load('frontend_channels/slack/_setup.py', 'slack_setup_continue')]


class ContinueSetupTest(unittest.TestCase):
    @contextlib.contextmanager
    def fixture(self, module, running=False):
        name = '_slack_in_use' if hasattr(module, '_slack_in_use') else '_discord_in_use'
        with contextlib.ExitStack() as stack:
            output = stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            cache = stack.enter_context(patch.object(module, 'SetupReuse')).return_value
            cache.ready.return_value = False
            scan = stack.enter_context(patch.object(module, name, return_value=running))
            stack.enter_context(patch.object(module, 'check_project_node_runtime', return_value=(True, 'Node')))
            stack.enter_context(patch.object(module.shutil, 'which', return_value='npm'))
            run = stack.enter_context(patch.object(module.subprocess, 'run'))
            prepare = stack.enter_context(patch.object(module, 'prepare_electron_binary', return_value=True))
            launcher = stack.enter_context(patch.object(module, 'install_launcher'))
            config = stack.enter_context(patch.object(module, '_supplement_config'))
            yield output, scan, run, prepare, launcher, config

    def test_reuse_still_registers_launcher_and_supplements_config(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module) as (_, _, run, prepare, launcher, config):
                cache = module.SetupReuse.return_value
                cache.ready.return_value = True
                self.assertTrue(module.setup())
                config.assert_called_once_with()
                launcher.assert_called_once_with(module.THIS_DIR)
                for action in (run, prepare, cache.begin, cache.save):
                    action.assert_not_called()

    def test_reuse_reports_preparation_errors_and_respects_continue(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module) as (out, _, run, prepare, launcher, config):
                module.SetupReuse.return_value.ready.return_value = True
                launcher.side_effect = OSError("private")
                config.side_effect = ValueError("private")
                self.assertFalse(module.setup({"continue_on_error": True}))
                config.assert_called_once_with()
                self.assertIn("共通設定の補完", out.getvalue())
                self.assertNotIn("private", out.getvalue())
                run.assert_not_called()
                prepare.assert_not_called()

    def test_running_default_still_holds(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module, True) as (_, _, run, prepare, launcher, config):
                self.assertFalse(module.setup())
                for action in (run, prepare, launcher, config):
                    action.assert_not_called()

    def test_running_explicit_continue_attempts_all(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module, True) as (output, _, run, prepare, launcher, config):
                self.assertTrue(module.setup({'continue_on_error': True}))
                self.assertEqual(run.call_count, 4)
                self.assertTrue(prepare.call_args.kwargs['continue_on_error'])
                launcher.assert_called_once()
                config.assert_called_once()
                self.assertIn('[WARN]', output.getvalue())
                label = 'Slack' if hasattr(module, '_slack_in_use') else 'Discord'
                self.assertIn(f'{label}: 実行中でも更新を試行します。セットアップ後は再起動推奨です。', output.getvalue())

    def test_each_failure_continues_and_is_not_success(self):
        for module in MODULES:
            for failing in ('npm', 'electron', 'launcher', 'config', 'scan'):
                with self.subTest(module=module.__name__, failing=failing), self.fixture(module) as (output, scan, run, prepare, launcher, config):
                    if failing == 'npm':
                        run.side_effect = subprocess.CalledProcessError(1, ['npm'])
                    elif failing == 'electron':
                        prepare.return_value = False
                    elif failing == 'launcher':
                        launcher.side_effect = OSError('locked')
                    elif failing == 'config':
                        config.side_effect = ValueError('invalid')
                    else:
                        scan.side_effect = OSError('unavailable')
                    self.assertFalse(module.setup({'continue_on_error': True}))
                    self.assertEqual(run.call_count, 4)
                    prepare.assert_called_once()
                    launcher.assert_called_once()
                    config.assert_called_once()
                    self.assertNotIn('で起動できます', output.getvalue())
                    self.assertIn('未完了の項目', output.getvalue())

    def test_copy_only_warning_is_not_ng(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module) as (output, _, run, prepare, launcher, config):
                def locked(*args, **kwargs):
                    kwargs['copy_warnings'].append('Electron コピー失敗')
                    return False
                prepare.side_effect = locked
                choices = {'continue_on_error': True}
                self.assertTrue(module.setup(choices))
                self.assertEqual(choices['_setup_warnings'], ['Electron コピー失敗'])
                self.assertEqual(run.call_count, 4)
                launcher.assert_called_once()
                config.assert_called_once()
                self.assertIn('警告あり／Electron配置未確認', output.getvalue())
                self.assertNotIn('で起動できます', output.getvalue())
                self.assertNotIn('[NG]', output.getvalue())

    def test_build_ng_is_not_hidden_by_copy_warning(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module) as (output, _, run, prepare, launcher, config):
                def command(args, **kwargs):
                    if 'build:panel' in args:
                        raise subprocess.CalledProcessError(1, args)
                def locked(*args, **kwargs):
                    kwargs['copy_warnings'].append('Electron コピー失敗')
                    return False
                run.side_effect = command
                prepare.side_effect = locked
                choices = {'continue_on_error': True}
                self.assertFalse(module.setup(choices))
                self.assertEqual(choices['_setup_warnings'], ['Electron コピー失敗'])
                self.assertIn('build:panel', output.getvalue())
                self.assertIn('[NG]', output.getvalue())
                self.assertEqual(run.call_count, 4)
                launcher.assert_called_once()
                config.assert_called_once()

    def test_default_dependency_failure_stops(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module) as (_, _, run, prepare, launcher, config):
                run.side_effect = subprocess.CalledProcessError(1, ['npm'])
                self.assertFalse(module.setup({'continue_on_error': False}))
                run.assert_called_once()
                for action in (prepare, launcher, config):
                    action.assert_not_called()

    def test_default_copy_failure_stops(self):
        for module in MODULES:
            with self.subTest(module=module.__name__), self.fixture(module) as (_, _, run, prepare, launcher, config):
                prepare.return_value = False
                self.assertFalse(module.setup())
                self.assertEqual(run.call_count, 4)
                launcher.assert_not_called()
                config.assert_not_called()


if __name__ == '__main__':
    unittest.main()
