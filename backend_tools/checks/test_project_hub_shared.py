# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import tempfile
import unittest
from pathlib import Path
from tools_proc.project_hub import エージェントハブ


class プロジェクト共有検証(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.now = 1000
        self.hub = エージェントハブ(Path(self.tmp.name) / 'core.db', clock=lambda: self.now)
        self.generation = None

    def call(self, owner, op, data=None, project=None):
        return self.hub.操作(project or self.tmp.name, owner, op, data)

    def start(self, owner='hub'):
        result = self.call(owner, 'ハブ起動')
        self.generation = result['id']
        return result

    def sync(self, owner, *ids):
        return self.call(owner, '参加同期', {'ハブID': self.generation, '窓': [
            {'id': id, '種別': 'code', '番号': 0, '有効': True, '準備済': True, 'provider': 'fixture'} for id in ids]})

    def action(self, owner, op, data=None):
        return self.call(owner, '参加操作', {'ハブID': self.generation, '操作': op, '内容': data})

    def request(self):
        return self.action('aide', '依頼', {'元': 'a', '宛先': 'b', '要求ID': 'one', '本文': '依頼', '範囲': [{'path': '.', 'mode': 'read'}]})

    def ready(self):
        self.start()
        self.sync('aide', 'a')
        return self.sync('diag', 'b')

    def test_hub_starts_empty_and_auto_merges_processes(self):
        self.assertEqual(self.sync('diag', 'b')['状態'], '未開始')
        self.assertEqual(self.start()['状態'], '待機')
        self.assertEqual(self.sync('aide', 'a')['状態'], '待機')
        result = self.sync('diag', 'b')
        self.assertEqual(result['状態'], '稼働')
        self.assertEqual({m['id'] for m in result['窓']}, {'a', 'b'})
        self.assertTrue(all(m['有効'] for m in result['窓']))
        self.assertEqual(len({m['番号'] for m in result['窓']}), 2)
        self.assertNotIn('参加接続', result)
        self.assertNotIn('管理接続', result)

    def test_cross_process_request_claim_result_delivery(self):
        self.ready()
        task = self.request()
        claim = {'窓': 'b', '要求ID': 'claim', '札': 'x' * 40}
        run = self.action('diag', '取得', claim)
        self.assertEqual(run['id'], task['id'])
        self.assertEqual(self.action('diag', '取得', claim)['実行ID'], run['実行ID'])
        self.assertEqual(self.hub.操作(self.tmp.name, None, '一覧', ticket=run['札'])['状態'], '稼働')
        result = self.action('diag', '終了報告', {'id': run['id'], '実行ID': run['実行ID'], '終了確認': True, '成功': True, '結果': '完了'})
        self.assertEqual(result['依頼'][0]['状態'], '完了')
        self.assertTrue(self.action('aide', '配達確認', {'id': task['id']})['依頼'][0]['配達済'])

    def test_history_survives_reopening_and_is_project_scoped(self):
        self.ready()
        first_generation = self.generation
        task = self.request()
        run = self.action('diag', '取得', {'窓': 'b'})
        self.assertEqual(self.call('reader', '履歴')['依頼'], [])
        with self.assertRaises(ValueError):
            self.hub.操作(self.tmp.name, None, '履歴', ticket=run['札'])
        self.action('diag', '終了報告', {'id': run['id'], '実行ID': run['実行ID'],
                    '終了確認': True, '成功': True, '結果': '過去の結果'})
        self.call('hub', 'ハブ離脱')
        self.start('other-hub')
        self.assertNotEqual(self.generation, first_generation)
        self.assertEqual(self.call('reader', '履歴', project=str(Path(self.tmp.name) / 'other'))['依頼'], [])
        item, = self.call('reader', '履歴')['依頼']
        self.assertEqual((item['id'], item['ハブID'], item['結果']), (task['id'], first_generation, '過去の結果'))
        self.assertNotIn('実行ID', item)
        self.assertEqual(self.call('reader', '履歴', {'offset': 30})['依頼'], [])
        with self.assertRaises(ValueError):
            self.call('reader', '履歴', {'offset': -1})

    def test_ordinary_input_starts_orchestration_in_the_origin_conversation(self):
        self.start()
        self.sync('diag', 'b')
        self.call('aide', '参加同期', {'ハブID': self.generation, '窓': [{
            'id': 'a', '種別': 'code', '番号': 1, '有効': True, '準備済': True, '会話ID': 'original',
        }]})
        data = {'元': 'a', '宛先': 'a', '要求ID': 'input1', '本文': '挨拶を送り、返事を整理して',
                '会話': 'original', '範囲': [{'path': '.', 'mode': 'write'}]}
        for owner, bad in [('diag', data), ('aide', {**data, '会話': 'other'}), ('aide', {**data, '宛先': 'b'})]:
            with self.subTest(owner=owner, payload=bad), self.assertRaises(ValueError):
                self.action(owner, '起点依頼', bad)
        with self.assertRaises(ValueError):
            self.action('aide', '依頼', data)
        root = self.action('aide', '起点依頼', data)
        self.assertTrue(root['起点入力'])
        self.assertEqual((root['宛先'], root['元会話']), ('a', 'original'))
        self.assertNotIn('札', root)
        self.assertEqual(self.action('aide', '起点依頼', data)['id'], root['id'])
        with self.assertRaisesRegex(ValueError, '進行中'):
            self.action('aide', '起点依頼', {**data, '要求ID': 'input2'})
        self.assertFalse(self.action('diag', '取得', {'窓': 'b'}))
        parent = self.action('aide', '取得', {'窓': 'a'})
        child_data = {'要求ID': 'greeting', '本文': 'おはよう', '宛先': 'b', '範囲': [{'path': '.', 'mode': 'read'}]}
        with self.assertRaises(ValueError):
            self.hub.操作(self.tmp.name, None, '起点依頼', data, ticket=parent['札'])
        child = self.hub.操作(self.tmp.name, None, '依頼', child_data, ticket=parent['札'])
        self.assertEqual(child['親'], root['id'])
        def end(owner, t, result):
            return self.action(owner, '終了報告', {'id': t['id'], '実行ID': t['実行ID'], '成功': True, '終了確認': True, '結果': result})
        self.assertEqual(end('aide', parent, '受付')['依頼'][0]['状態'], '子待ち')
        target = self.action('diag', '取得', {'窓': 'b'})
        self.assertEqual(target['本文'], 'おはよう')
        end('diag', target, 'おはようございます')
        resumed = self.action('aide', '取得', {'窓': 'a'})
        self.assertEqual(resumed['元会話'], 'original')
        self.assertIn('おはようございます', resumed['再開本文'])
        self.assertEqual(end('aide', resumed, '返事：おはようございます')['依頼'][0]['状態'], '完了')

    def test_mcp_roster_rechecks_peer_expiry_without_http_poll(self):
        self.ready()
        self.sync('third', 'c')
        self.request()
        run = self.action('diag', '取得', {'窓': 'b'})
        def mcp(op, data=None):
            return self.hub.操作(self.tmp.name, None, op, data, ticket=run['札'])
        self.assertEqual({m['id'] for m in mcp('一覧')['窓']}, {'a', 'b', 'c'})
        self.now += 29
        self.call('hub', 'ハブ生存')
        self.sync('aide', 'a')
        self.sync('diag', 'b')
        self.now += 2
        # 期限経過後はHTTP同期を挟まなくてもMCPの一覧・依頼判定に反映される。
        with self.assertRaisesRegex(ValueError, '連携オンの窓'):
            mcp('依頼', {'要求ID': 'child', '本文': 'おはよう', '宛先': 'c'})
        self.assertEqual({m['id'] for m in mcp('一覧')['窓']}, {'a', 'b'})
        self.sync('third', 'd')
        self.assertEqual({m['id'] for m in mcp('一覧')['窓']}, {'a', 'b', 'd'})
        child = mcp('依頼', {'要求ID': 'child', '本文': 'おはよう', '宛先': 'd', '範囲': [{'path': '.', 'mode': 'read'}]})
        self.assertEqual((child['宛先'], child['親']), ('d', run['id']))
        def report(owner, turn, text):
            return self.action(owner, '終了報告', {
                'id': turn['id'], '実行ID': turn['実行ID'], '終了確認': True, '成功': True, '結果': text,
            })
        self.assertEqual(report('diag', run, '挨拶を委任しました')['依頼'][0]['状態'], '子待ち')
        child_run = self.action('third', '取得', {'窓': 'd'})
        self.assertEqual(child_run['本文'], 'おはよう')
        report('third', child_run, 'おはようございます。')
        resumed = self.action('diag', '取得', {'窓': 'b'})
        self.assertIn('おはようございます。', resumed['再開本文'])
        self.assertNotEqual(resumed['札'], run['札'])
        with self.assertRaisesRegex(ValueError, '札が失効'):
            mcp('一覧')
        result = report('diag', resumed, 'Code d: おはようございます。')
        self.assertEqual(result['依頼'][0]['結果'], 'Code d: おはようございます。')

    def test_mcp_does_not_extend_hub_lease_or_allow_disabled_sender(self):
        self.ready()
        self.request()
        run = self.action('diag', '取得', {'窓': 'b'})
        def mcp():
            return self.hub.操作(self.tmp.name, None, '一覧', ticket=run['札'])
        b = next(m for m in mcp()['窓'] if m['id'] == 'b')
        self.call('diag', '参加同期', {'ハブID': self.generation, '窓': [{**b, '有効': False}]})
        with self.assertRaisesRegex(ValueError, '参加していません'):
            mcp()
        self.sync('diag', 'b')
        self.now += 29
        self.assertEqual(mcp()['状態'], '稼働')
        self.now += 2
        with self.assertRaisesRegex(ValueError, 'この番は終了'):
            mcp()

    def test_member_owner_cannot_impersonate_another_process(self):
        self.ready()
        task = self.request()
        for action, data in [('取得', {'窓': 'b'}), ('終了報告', {'id': task['id'], '実行ID': None})]:
            with self.assertRaises(ValueError):
                self.action('aide', action, data)
        with self.assertRaises(ValueError):
            self.sync('third', 'a')

    def test_invalid_shared_payloads_are_rejected_without_changing_members(self):
        self.ready()
        invalid = (
            ('参加同期', ['not-an-object']),
            ('参加同期', {'窓': [None]}),
            ('参加同期', {'窓': [{'id': 'b', '種別': [], '有効': True}]}),
            ('参加操作', {'ハブID': self.generation, '操作': '依頼', '内容': ['not-an-object']}),
        )
        for op, data in invalid:
            with self.subTest(op=op, data=data), self.assertRaises(ValueError):
                self.call('diag', op, data)
        self.assertEqual({m['id'] for m in self.action('diag', '一覧')['窓']}, {'a', 'b'})

    def test_project_isolation_and_canonical_paths(self):
        self.ready()
        self.assertEqual(self.call('other', '参加同期', {'窓': []}, project=str(Path(self.tmp.name) / 'other'))['状態'], '未開始')
        same = self.call('aide', '参加操作', {'ハブID': self.generation, '操作': '一覧'}, project=str(Path(self.tmp.name) / '.'))
        self.assertEqual(same['id'], self.generation)

    def test_hub_lease_not_extended_by_participants(self):
        self.ready()
        self.now += 31
        result = self.sync('diag', 'b')
        self.assertFalse(result['起動中'])
        self.assertFalse(any(m['有効'] for m in result['窓']))
        self.assertEqual(self.call('hub', 'ハブ生存')['状態'], '未開始')

    def test_stop_does_not_resume_on_member_heartbeat(self):
        self.ready()
        self.action('hub', '全停止')
        self.assertFalse(any(m['有効'] for m in self.sync('diag', 'b')['窓']))
        self.start()
        self.assertEqual(self.sync('diag', 'b')['状態'], '稼働')

    def test_participant_exit_preserves_other_members_and_hub(self):
        self.ready()
        result = self.call('aide', '参加離脱', {'ハブID': self.generation})
        self.assertTrue(result['起動中'])
        self.assertEqual([m['id'] for m in result['窓']], ['b'])

    def test_last_hub_exit_stops_active_work_until_confirmed(self):
        self.ready()
        self.request()
        run = self.action('diag', '取得', {'窓': 'b'})
        result = self.call('hub', 'ハブ離脱')
        self.assertFalse(result['起動中'])
        self.assertEqual(result['依頼'][0]['状態'], '停止中')
        result = self.action('diag', '終了報告', {'id': run['id'], '実行ID': run['実行ID'], '終了確認': True, '成功': False})
        self.assertEqual(result['依頼'][0]['状態'], '取消')
        self.assertEqual(result['状態'], '終了')

    def test_multiple_panels_and_stale_generation(self):
        self.ready()
        self.start('aide-panel')
        self.assertTrue(self.call('hub', 'ハブ離脱')['起動中'])
        self.call('aide-panel', 'ハブ離脱')
        old = self.generation
        self.start('new-hub')
        self.assertNotEqual(self.generation, old)
        self.assertTrue(self.call('diag', '参加同期', {'ハブID': old, '窓': []})['世代変更'])
        with self.assertRaises(ValueError):
            self.call('diag', '参加操作', {'ハブID': old, '操作': '全停止'})

    def test_tools_restart_requires_recovery(self):
        self.ready()
        self.hub = エージェントハブ(self.hub.file, clock=lambda: self.now)
        result = self.start('new-hub')
        self.assertEqual(result['状態'], '復旧確認')
        self.assertTrue(result['復旧可能'])


if __name__ == '__main__':
    unittest.main()
