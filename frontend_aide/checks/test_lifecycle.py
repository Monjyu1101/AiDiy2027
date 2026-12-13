# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027

"""AIDE群の一括選択と安全な解除を、外部プロセスを変更せず確認する。"""
import contextlib
import importlib.util
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

setup = load('aide_group_root_setup_test', ROOT / '_setup.py')
cleanup = load('aide_group_root_cleanup_test', ROOT / '_cleanup.py')
group = load('aide_group_cleanup_test', ROOT / 'frontend_aide/_cleanup.py')
group_setup = load('aide_group_setup_test', ROOT / 'frontend_aide/_setup.py')

class AIDEGroupTest(unittest.TestCase):
    def setUp(self):
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))

    def test_setup_and_cleanup_have_one_group_choice(self):
        for module, method in ((setup, 'collect_setup_choices'), (cleanup, 'collect_cleanup_choices')):
            group_label = 'AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU'
            with self.subTest(method=method), tempfile.TemporaryDirectory() as tmp, patch.object(
                module, 'ask_start_mode', return_value=(True, False)
            ), patch.object(module, 'ask_yes_no', side_effect=lambda prompt, default='n': group_label in prompt) as ask:
                choices = getattr(module, method)(*([Path(tmp)] if module is cleanup else []))
            self.assertTrue(choices['aide'])
            self.assertNotIn('vscode', choices)
            self.assertEqual(sum(group_label in call.args[0] for call in ask.call_args_list), 1)
            prompts = [call.args[0] for call in ask.call_args_list]
            self.assertLess(next(i for i, p in enumerate(prompts) if group_label in p), next(i for i, p in enumerate(prompts) if 'Discord' in p))

    def test_root_cleanup_delegates_group_once(self):
        choices = dict.fromkeys(('npm_uninstall', 'backup', 'local', 'tools', 'backend', 'taskteam', 'web', 'avatar', 'hermes', 'discord'), False)
        choices['aide'] = True
        with tempfile.TemporaryDirectory() as tmp, patch.object(cleanup, 'BASE_DIR', Path(tmp)), \
                patch.object(cleanup, 'stop_all_services'), patch.object(cleanup, 'cleanup_backup'), \
                patch.object(cleanup, '_run_folder_cleanup', return_value=True) as run, \
                patch.object(cleanup, 'remove_launcher_path', return_value=True), \
                patch.object(cleanup, 'cleanup_temp_directories', return_value=True), \
                patch.object(cleanup, 'cleanup_cargo_target_directories', return_value=True), \
                patch.object(cleanup, '_remove_folder_import_cache'), patch.object(cleanup, '_remove_root_python_caches'), \
                patch.object(cleanup.time, 'sleep'):
            self.assertTrue(cleanup.execute_cleanup(Path(tmp), choices))
        run.assert_called_once_with('frontend_aide', choices)

    def test_unselected_group_does_nothing(self):
        with patch.object(group, '_load_cleanup') as load_child, patch.object(group.shutil, 'rmtree') as remove:
            self.assertTrue(group.cleanup({'aide': False}))
        load_child.assert_not_called()
        remove.assert_not_called()
        with patch.object(group_setup.importlib.util, 'spec_from_file_location') as load_child:
            self.assertTrue(group_setup.setup({'aide': False}))
        load_child.assert_not_called()

    def test_group_cleanup_preserves_shared_ui_if_a_child_fails(self):
        for failed in ('hub', 'navi', 'term', 'code', 'live', 'aide', 'task', 'team', 'browser', 'git', 'cpu', 'shared'):
            children = {name: Mock() for name in ('aidiy_hub', 'aidiy_navi', 'aidiy_term', 'host', 'viewer', 'aidiy_task', 'aidiy_team', 'aidiy_browser', 'aidiy_git', 'aidiy_cpu')}
            children['aidiy_hub'].cleanup.return_value = failed != 'hub'
            children['aidiy_navi'].cleanup.return_value = failed != 'navi'
            children['aidiy_term'].cleanup.return_value = failed != 'term'
            children['host'].cleanup_app.side_effect = lambda name, **kwargs: name != failed
            children['host'].cleanup_shared.return_value = failed != 'shared'
            children['viewer'].cleanup.return_value = failed != 'aide'
            children['aidiy_task'].cleanup.return_value = failed != 'task'
            children['aidiy_team'].cleanup.return_value = failed != 'team'
            children['aidiy_browser'].cleanup.return_value = failed != 'browser'
            children['aidiy_git'].cleanup.return_value = failed != 'git'
            children['aidiy_cpu'].cleanup.return_value = failed != 'cpu'
            with self.subTest(failed=failed), patch.object(group, '_load_cleanup', side_effect=children.__getitem__) as load_child, patch.object(group.shutil, 'rmtree') as remove:
                self.assertFalse(group.cleanup({'aide': True}))
                self.assertEqual([c.args[0] for c in load_child.call_args_list], ['viewer', 'aidiy_hub', 'aidiy_term', 'aidiy_browser', 'aidiy_navi', 'host', 'aidiy_task', 'aidiy_team', 'aidiy_git', 'aidiy_cpu'])
                self.assertEqual([c.args[0] for c in children['host'].cleanup_app.call_args_list], ['code', 'live'])
                if failed != 'shared':
                    children['host'].cleanup_shared.assert_not_called()
                remove.assert_not_called()

    def test_success_cleans_only_shared_outputs_after_children(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            for name in ('node_modules', 'dist', '__pycache__', 'src'):
                (root / name).mkdir()
                (root / name / 'keep.txt').write_text('test', encoding='utf-8')
            order = []
            def child(name):
                self.assertTrue((root / 'dist').exists())
                if name == 'host':
                    return Mock(cleanup_app=Mock(side_effect=lambda app, **kwargs: order.append(app) or True),
                                cleanup_shared=Mock(side_effect=lambda **kwargs: order.append('shared') or True))
                return Mock(cleanup=Mock(side_effect=lambda choices, **kwargs: order.append(name.removeprefix('aidiy_') if name.startswith('aidiy_') else 'aide') or True))
            with patch.object(group, 'ROOT', root), patch.object(group, '_load_cleanup', side_effect=child):
                self.assertTrue(group.cleanup({'aide': True}))
            self.assertEqual(order, ['aide', 'hub', 'term', 'browser', 'navi', 'code', 'live', 'task', 'team', 'git', 'cpu', 'shared'])
            self.assertTrue((root / 'src/keep.txt').is_file())
            self.assertEqual(sorted(p.name for p in root.iterdir()), ['src'])

    def test_git_cleanup_stops_before_removing_launcher(self):
        git_cleanup = load('git_cleanup_test', ROOT / 'frontend_aide/aidiy_git/_cleanup.py')
        stop, launcher = Mock(), Mock()
        launcher.remove_launcher.return_value = True
        events = Mock()
        events.attach_mock(stop.kill_ports, 'stop')
        events.attach_mock(launcher.remove_launcher, 'remove')
        def load_child(name, _path):
            return stop if name.endswith('_start') else launcher
        with patch.object(git_cleanup, 'load', side_effect=load_child):
            self.assertTrue(git_cleanup.cleanup({'aide': False}))
            self.assertEqual(events.mock_calls, [])
            self.assertTrue(git_cleanup.cleanup({'aide': True}))
            self.assertEqual([event[0] for event in events.mock_calls], ['stop', 'remove'])
            launcher.remove_launcher.assert_called_once_with(ROOT / 'frontend_aide/aidiy_git', 'git', remove_shared=True)
            stop.kill_ports.side_effect = RuntimeError('fixture')
            launcher.reset_mock()
            self.assertFalse(git_cleanup.cleanup({'aide': True}))
            launcher.remove_launcher.assert_not_called()

    def test_group_reports_one_cleanup_without_individual_sections(self):
        host = load('aide_group_host_report_test', ROOT / 'frontend_aide/host/_cleanup.py')
        viewer = load('aide_group_viewer_report_test', ROOT / 'frontend_aide/viewer/_cleanup.py')
        output = io.StringIO()
        children = {'aidiy_' + name: Mock(cleanup=Mock(return_value=True))
                    for name in ('hub', 'term', 'browser', 'navi', 'task', 'team', 'git', 'cpu')}
        children.update(host=host, viewer=viewer)
        with contextlib.redirect_stdout(output), patch.object(group, '_load_cleanup', side_effect=children.__getitem__), patch.object(
            host, 'remove_launcher_path', return_value=True
        ), patch.object(
            host, 'uninstall_extension', return_value=(True, 0)
        ), patch.object(host, 'stop_standalone_processes', return_value=True), patch.object(host, 'remove_file', return_value=True), patch.object(
            host, 'remove_directory', return_value=True
        ), patch.object(viewer, '_load_start_module', return_value=Mock()), patch.object(viewer, 'remove_launcher', return_value=True), patch.object(
            viewer, 'remove_directory', return_value=True
        ), patch.object(group.shutil, 'rmtree'):
            self.assertTrue(group.cleanup({'aide': True}))
        lines = output.getvalue().splitlines()
        self.assertEqual([line for line in lines if line.endswith('のクリーンアップ')], ['AIDE群(AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU) のクリーンアップ'])
        self.assertEqual([line for line in lines if 'クリーンアップ完了' in line], ['[OK] AIDE群(AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU) のクリーンアップ完了'])

if __name__ == '__main__':
    unittest.main()
