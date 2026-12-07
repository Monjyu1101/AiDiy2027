# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import concurrent.futures
import sqlite3
import tempfile
import threading
import unittest
import time
from contextlib import closing
from pathlib import Path
from tools_proc.project_hub import エージェントハブ, 範囲正規化, 重複


class エージェントハブ検証(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / 'core.db'
        self.b = エージェントハブ(self.path)
        self.members = [{"id": str(i), "番号": i, "有効": True, "準備済": True, "provider": 'cli' + str(i)} for i in range(1, 5)]
        self.call('同期', {"窓": self.members})

    def call(self, op, data=None, ticket=None):
        return self.b.操作(self.tmp.name, 'owner', op, data, ticket=ticket)

    def request(self, key='r', target='2', scope='src', **extra):
        return self.call('依頼', {"要求ID": key, "元": '1', "宛先": target, "本文": '仕事',
                                 "範囲": [{"path": scope, "mode": 'write'}], **extra})

    def end(self, t, **extra):
        return self.call('終了報告', {"id": t['id'], "実行ID": t['実行ID'], "成功": True, "終了確認": True, "結果": '回答', **extra})

    def test_threshold_resume_same_board(self):
        id = self.call('一覧')['id']
        self.members[1]['有効'] = self.members[2]['有効'] = self.members[3]['有効'] = False
        self.assertEqual(self.call('同期', {"窓": self.members})['状態'], '待機')
        self.members[1]['有効'] = True
        self.assertEqual(self.call('同期', {"窓": self.members})['id'], id)

    def test_one_member_does_not_create(self):
        value = self.b.操作(str(Path(self.tmp.name) / 'other'), 'owner2', '同期', {"窓": self.members[:1]})
        self.assertEqual(value['状態'], '未開始')

    def test_duplicate_and_concurrent_claim(self):
        first = self.request()
        self.assertEqual(self.request()['id'], first['id'])
        with self.assertRaises(ValueError):
            self.request(scope='other')
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda _: self.call('取得', {"窓": '2'}), range(2)))
        self.assertEqual(sum(bool(r) for r in results), 1)

    def test_conflict_and_disjoint_parallel(self):
        self.request()
        self.request('second', '3', 'src/sub')
        self.request('third', '4', 'docs')
        self.assertTrue(self.call('取得', {"窓": '2'}))
        self.assertFalse(self.call('取得', {"窓": '3'}))
        self.assertTrue(self.call('取得', {"窓": '4'}))

    def test_nested_delegation_releases_and_resumes(self):
        root = self.request()
        run = self.call('取得', {"窓": '2'})
        child = self.call('依頼', {"要求ID": 'child', "本文": '子の仕事', "宛先": '3', "範囲": [{"path": 'src', "mode": 'write'}]}, ticket=run['札'])
        self.end(run)
        with self.assertRaises(ValueError):
            self.call('一覧', ticket=run['札'])
        child_run = self.call('取得', {"窓": '3'})
        self.assertEqual(child_run['id'], child['id'])
        self.end(child_run)
        resumed = self.call('取得', {"窓": '2'})
        self.assertEqual(resumed['id'], root['id'])
        self.assertIn('回答', resumed['再開本文'])
        self.assertNotEqual(resumed['実行ID'], run['実行ID'])
        with self.assertRaises(ValueError):
            self.end(run)
        self.end(resumed)
        self.assertEqual(self.call('一覧')['依頼'][0]['状態'], '完了')

    def test_cancel_waits_for_actual_exit(self):
        task = self.request()
        run = self.call('取得', {"窓": '2'})
        self.call('取消', {"id": task['id']})
        self.assertEqual(self.call('一覧')['依頼'][0]['状態'], '停止中')
        self.end(run)
        self.assertEqual(self.call('一覧')['依頼'][0]['状態'], '取消')

    def test_restart_keeps_claim(self):
        self.request()
        self.call('取得', {"窓": '2'})
        self.b = エージェントハブ(self.path)
        state = self.call('一覧')
        self.assertEqual(state['状態'], '復旧確認')
        self.assertEqual(state['依頼'][0]['状態'], '不明')
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM Aハブ_確保').fetchone()[0], 1)

    def test_unknown_does_not_release(self):
        self.request()
        run = self.call('取得', {"窓": '2'})
        self.end(run, 終了確認=False)
        self.request('next', '3')
        self.assertFalse(self.call('取得', {"窓": '3'}))

    def test_other_aide_rejected(self):
        self.assertTrue(self.b.操作(self.tmp.name, 'other', '同期', {"窓": self.members})['操作不可'])
        with self.assertRaises(ValueError):
            self.b.操作(self.tmp.name, 'other', '全停止')

    def test_simultaneous_aide_start_uses_one_hub_for_project_aliases(self):
        # 独立した制御インスタンスを同時に使い、SQLite側の排他も確認する。
        database = Path(self.tmp.name) / 'parallel-core.db'
        hubs = [エージェントハブ(database), エージェントハブ(database)]
        project = str(Path(self.tmp.name) / 'project')
        Path(project).mkdir()
        aliases = [project, project + '/.']
        barrier = threading.Barrier(2)

        def start(index):
            barrier.wait(timeout=5)
            return hubs[index].操作(aliases[index], 'aide-' + str(index), '同期', {'窓': self.members})

        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            results = list(pool.map(start, range(2)))
        self.assertEqual(len({r['id'] for r in results}), 1)
        self.assertEqual(sum(not r.get('操作不可', False) for r in results), 1)
        winner = next(i for i, r in enumerate(results) if not r.get('操作不可', False))
        owner = 'aide-' + str(winner)
        self.assertEqual(hubs[0].操作(aliases[1], owner, '同期', {'窓': self.members})['id'], results[0]['id'])
        with closing(sqlite3.connect(database)) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM Aハブ_管理 WHERE 状態 != '終了'").fetchone()[0], 1)
        other = hubs[0].操作(project + '-other', 'other', '同期', {'窓': self.members})
        self.assertNotEqual(other['id'], results[0]['id'])

    def test_scopes(self):
        for path in ('../secret', 'C:/secret', '/secret', 'a/../b'):
            with self.assertRaises(ValueError):
                範囲正規化([{"path": path, "mode": 'write'}])
        self.assertFalse(重複([{"path": 'src', "mode": 'read'}], [{"path": 'src/a', "mode": 'read'}]))

    def test_dependency_wait_does_not_block_prerequisite_child(self):
        self.request()
        root = self.call('取得', {'窓': '2'})
        scope = [{'path': 'src', 'mode': 'write'}]
        plan = self.call('計画', {'要求ID':'plan', '仕事':[
            {'key':'a','text':'A','target':'3','scopes':scope},
            {'key':'b','text':'B','scopes':scope,'after':['a']}]}, ticket=root['札'])
        self.end(root)
        a = self.call('取得', {'窓':'3'})
        self.call('依頼', {'要求ID':'child','本文':'C','宛先':'4','範囲':scope}, ticket=a['札'])
        self.end(a)
        child = self.call('取得', {'窓':'4'})
        self.assertEqual(child['本文'], 'C')
        self.end(child)
        resumed = self.call('取得', {'窓':'3'})
        self.assertEqual(resumed['id'], a['id'])
        self.end(resumed)
        self.assertEqual(self.call('取得', {'窓':'4'})['id'], plan['依頼'][1]['id'])

    def test_failed_parent_cancels_waiting_child(self):
        self.request()
        parent = self.call('取得', {'窓':'2'})
        self.call('依頼', {'要求ID':'child','本文':'child','宛先':'3'}, ticket=parent['札'])
        self.end(parent, 成功=False)
        self.assertFalse(self.call('取得', {'窓':'3'}))
        self.assertEqual(self.call('一覧')['依頼'][1]['状態'], '取消')

    def test_failed_parent_stops_running_descendants_without_releasing_claim(self):
        self.request(scope='parent')
        parent = self.call('取得', {'窓':'2'})
        self.call('依頼', {'要求ID':'child','本文':'child','宛先':'3','範囲':[{'path':'child','mode':'write'}]}, ticket=parent['札'])
        child = self.call('取得', {'窓':'3'})
        self.call('依頼', {'要求ID':'grandchild','本文':'grandchild','宛先':'4'}, ticket=child['札'])
        self.end(parent, 成功=False)
        tasks = self.call('一覧')['依頼']
        self.assertEqual([t['状態'] for t in tasks], ['失敗','停止中','取消'])
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM Aハブ_確保').fetchone()[0], 1)
        self.end(child)
        self.assertEqual(self.call('一覧')['依頼'][1]['状態'], '取消')

    def test_stale_ticket_cannot_add_scope(self):
        now = [time.time()]
        self.b.clock = lambda: now[0]
        self.request(scope='src')
        run = self.call('取得', {'窓':'2'})
        now[0] += 31
        with self.assertRaisesRegex(ValueError, '番は終了'):
            self.call('範囲追加', {'範囲':[{'path':'another','mode':'write'}]}, ticket=run['札'])
        task = self.call('一覧')['依頼'][0]
        self.assertEqual(task['状態'], '不明')
        self.assertEqual(task['範囲'], [{'path':'src','mode':'write'}])

    def test_proven_not_started_can_reassign_without_reusing_ticket(self):
        now = [time.time()]
        self.b.clock = lambda: now[0]
        self.request(target='自動')
        run = self.call('取得', {'窓':'2'})
        self.end(run, 成功=False, 開始前=True, 再試行=True, 結果='一時的な切断')
        task = self.call('一覧')['依頼'][0]
        self.assertEqual((task['状態'], task['宛先']), ('順番待ち','自動'))
        self.assertFalse(self.call('取得', {'窓':'3'}))
        with self.assertRaises(ValueError):
            self.call('一覧', ticket=run['札'])
        now[0] += 2
        next_run = self.call('取得', {'窓':'3'})
        self.assertEqual(next_run['id'], run['id'])
        self.assertNotEqual(next_run['実行ID'], run['実行ID'])
        self.end(next_run)
        self.assertEqual(self.call('一覧')['依頼'][0]['状態'], '完了')

    def test_resume_retry_keeps_conversation_and_children_results(self):
        now = [time.time()]
        self.b.clock = lambda: now[0]
        self.request(target='自動')
        run = self.call('取得', {'窓':'2'})
        self.call('依頼', {'要求ID':'child','本文':'child','宛先':'3'}, ticket=run['札'])
        self.end(run)
        self.end(self.call('取得', {'窓':'3'}), 結果='子の報告')
        resumed = self.call('取得', {'窓':'2'})
        self.end(resumed, 成功=False, 開始前=True, 再試行=True)
        now[0] += 2
        self.assertFalse(self.call('取得', {'窓':'4'}))
        retry = self.call('取得', {'窓':'2'})
        self.assertIn('子の報告', retry['再開本文'])
        self.end(retry)
        self.assertEqual(self.call('一覧')['依頼'][0]['状態'], '完了')

    def test_unknown_is_not_automatically_retried_and_retry_is_bounded(self):
        now = [time.time()]
        self.b.clock = lambda: now[0]
        self.request()
        run = self.call('取得', {'窓':'2'})
        self.end(run, 成功=False, 終了確認=False, 開始前=True, 再試行=True)
        self.assertEqual(self.call('一覧')['依頼'][0]['状態'], '不明')
        self.call('解放', {'id':run['id']})
        self.request(key='bounded')
        for _ in range(4):
            run = self.call('取得', {'窓':'2'})
            self.end(run, 成功=False, 開始前=True, 再試行=True)
            now[0] += 2
        self.assertEqual(self.call('一覧')['依頼'][-1]['状態'], '失敗')

    def test_plan_cycle_rolls_back_all_nodes(self):
        self.request()
        run = self.call('取得', {"窓": '2'})
        with self.assertRaises(ValueError):
            self.call('計画', {"要求ID": 'plan', "仕事": [{"key": 'a', "text": 'A'}, {"key": 'b', "text": 'B', "after": ['b']}]}, ticket=run['札'])
        self.assertEqual(len(self.call('一覧')['依頼']), 1)
        result = self.call('計画', {"要求ID": 'plan', "仕事": [{"key": 'a', "text": 'A', "providers": ['cli3']}, {"key": 'b', "text": 'B', "after": ['a']}]}, ticket=run['札'])
        self.end(run)
        self.assertFalse(self.call('取得', {"窓": '4'}))
        self.assertEqual(self.call('取得', {"窓": '3'})['id'], result['依頼'][0]['id'])

    def test_question_resumes_parent_then_child(self):
        self.request()
        parent = self.call('取得', {"窓": '2'})
        child = self.call('依頼', {"要求ID": 'child', "本文": '子', "宛先": '3'}, ticket=parent['札'])
        self.end(parent)
        running = self.call('取得', {"窓": '3'})
        self.call('掲示', {"種別": '質問', "本文": '確認'}, ticket=running['札'])
        self.end(running)
        parent2 = self.call('取得', {"窓": '2'})
        self.assertIn('確認', parent2['再開本文'])
        self.call('掲示', {"種別": '返答', "本文": '答え', "id": child['id']}, ticket=parent2['札'])
        self.end(parent2)
        self.assertIn('答え', self.call('取得', {"窓": '3'})['再開本文'])

    def test_http_auth_and_schema_in_isolated_core(self):
        from unittest.mock import patch
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from tools_proc import tools_agents_hub_control
        app = FastAPI()
        app.include_router(tools_agents_hub_control.create_router())
        data = {"project": self.tmp.name, "owner": 'owner', "operation": '一覧'}
        path = '/aidiy_agents_hub_control/control'
        with patch.object(tools_agents_hub_control, '_service', self.b):
            with TestClient(app, base_url='http://127.0.0.1:8095', client=('127.0.0.1', 12345)) as client:
                self.assertEqual(client.post(path, json=data).status_code, 200)
                self.assertEqual(client.post(path, json=data, headers={'Host': 'localhost:8095'}).status_code, 200)
                self.assertEqual(client.post(path, json=data, headers={'Sec-Fetch-Mode': 'cors'}).status_code, 200)
                self.assertEqual(client.post(path, data={'operation': '一覧'}).status_code, 415)
                for headers in (
                    {'Origin': 'http://127.0.0.1:8095'}, {'Host': 'example.org'},
                    {'Forwarded': 'for=127.0.0.1'}, {'X-Forwarded-For': '127.0.0.1'},
                    {'Via': 'proxy'}, {'Sec-Fetch-Site': 'same-origin'},
                    [('Host', '127.0.0.1:8095'), ('Host', 'localhost:8095')],
                ):
                    with self.subTest(headers=headers):
                        self.assertEqual(client.post(path, json=data, headers=headers).status_code, 403)
                for old_name in ('aidiy_bbs', 'aidiy_project_bbs', 'aidiy_hub', 'aidiy_hub_control'):
                    self.assertEqual(client.post(f'/{old_name}/control', json=data).status_code, 404)
            with TestClient(app, base_url='http://127.0.0.1:8095', client=('192.0.2.12', 12345)) as remote:
                self.assertEqual(remote.post(path, json=data).status_code, 403)
        with closing(sqlite3.connect(self.path)) as db:
            names = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            for name in names:
                columns = {r[1] for r in db.execute(f'PRAGMA table_info("{name}")')}
                self.assertIn('ハブID', columns)
                self.assertNotIn('掲示板ID', columns)
        self.assertEqual(names, {'Aハブ_管理', 'Aハブ_窓', 'Aハブ_依頼', 'Aハブ_確保', 'Aハブ_掲示'})

    def test_mcp_uses_hub_names_and_current_ticket(self):
        from types import SimpleNamespace
        from unittest.mock import patch
        from tools_proc import tools_agents_hub_control
        functions = {}
        def register(function):
            functions[function.__name__] = function
            return function
        tools_agents_hub_control.register_tools(SimpleNamespace(tool=lambda: register))
        self.assertEqual(tools_agents_hub_control.NAME, 'aidiy_agents_hub_control')
        self.assertEqual(set(functions), {f'hub_{name}' for name in
                         ('members', 'capabilities', 'plan', 'request', 'status', 'cancel', 'claim', 'post', 'read')})
        self.request()
        run = self.call('取得', {'窓': '2'})
        with patch.object(tools_agents_hub_control, '_service', self.b):
            result = functions['hub_members'](self.tmp.name, run['札'])
            self.assertEqual(len(result['窓']), 4)
            with self.assertRaises(ValueError):
                functions['hub_members'](self.tmp.name, '')

    def test_protected_result_does_not_block_completion_or_leak(self):
        self.request()
        run = self.call('取得', {"窓": '2'})
        def protect(project, text):
            if 'secret' in text:
                raise ValueError('保護')
        self.b.protect = protect
        self.end(run, 結果='secret')
        state = self.call('一覧')
        self.assertEqual(state['依頼'][0]['状態'], '失敗')
        self.assertNotIn('secret', str(state))

    def test_claim_receipt_replays_once_and_never_claims_next_job(self):
        self.request()
        data = {'窓':'2', '要求ID':'claim1', '札':'unique-fixture-ticket-' + 'x' * 32}
        first = self.call('取得', data)
        replay = self.call('取得', data)
        self.assertEqual((first['id'], first['実行ID'], first['札']), (replay['id'], replay['実行ID'], replay['札']))
        self.assertEqual(replay['実行回数'], 1)
        self.assertNotIn('取得再送', self.call('一覧'))
        self.assertNotIn(data['札'].encode(), self.path.read_bytes())
        with self.assertRaises(ValueError):
            self.call('取得', {**data, '窓':'3'})
        with self.assertRaises(ValueError):
            self.call('取得', {**data, '札':'different-' + 'y'*32})
        self.end(first)
        self.request('next')
        self.assertFalse(self.call('取得', data))
        self.assertTrue(self.call('取得', {'窓':'2'}))

    def test_lost_claim_can_be_settled_without_execution_after_stop_or_restart(self):
        for recovery in (False, True):
            with self.subTest(restart=recovery):
                self.request('restart' if recovery else 'stop')
                data = {'窓':'2', '要求ID':'claim-' + str(recovery), '札':str(recovery) + 'z' * 40}
                first = self.call('取得', data)
                if recovery:
                    self.b = エージェントハブ(self.path)
                else:
                    self.call('全停止')
                replay = self.call('取得', data)
                self.assertTrue(replay['開始不可'])
                self.assertEqual(replay['実行ID'], first['実行ID'])
                self.end(replay, 成功=False, 開始前=True)
                with closing(sqlite3.connect(self.path)) as db:
                    self.assertEqual(db.execute('SELECT count(*) FROM Aハブ_確保').fetchone()[0], 0)
                if not recovery:
                    self.call('同期', {'窓':self.members})

    def test_resume_retains_original_instructions_and_caps_large_children(self):
        original = '対象 tests/example.py、報告は300字以内。' + '原' * 60000
        self.request(本文=original)
        parent = self.call('取得', {'窓':'2'})
        for i in range(2):
            child = self.call('依頼', {'要求ID':str(i), '本文':'担当ファイル tests/child.py', '宛先':str(i+3),
                '範囲':[{'path':str(i), 'mode':'read'}]}, ticket=parent['札'])
        self.end(parent)
        for target in ('3','4'):
            self.end(self.call('取得', {'窓':target}), 結果='検証結果' * 25000)
        resumed = self.call('取得', {'窓':'2'})['再開本文']
        self.assertIn('対象 tests/example.py、報告は300字以内。', resumed)
        self.assertIn('担当ファイル tests/child.py', resumed)
        self.assertIn('hub_read', resumed)
        self.assertLess(len(resumed), 95000)

    def test_simulated_day_of_heartbeats_and_completed_jobs(self):
        now = [time.time()]
        self.b.clock = lambda: now[0]
        for step in range(145):
            now[0] += 600
            self.call('同期', {'窓':self.members})
            self.request(str(step))
            run = self.call('取得', {'窓':'2'})
            self.end(run)
        self.assertTrue(all(t['状態']=='完了' for t in self.call('一覧')['依頼']))
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM Aハブ_確保').fetchone()[0], 0)

    def test_parallel_first_calls_initialize_service_once(self):
        from unittest.mock import patch
        from tools_proc import tools_agents_hub_control
        def create():
            time.sleep(.02)
            return self.b
        with patch.object(tools_agents_hub_control, '_service', None), patch.object(tools_agents_hub_control, '_create_service', side_effect=create) as factory:
            with concurrent.futures.ThreadPoolExecutor(8) as pool:
                values = list(pool.map(lambda _: tools_agents_hub_control.service(), range(32)))
            self.assertTrue(all(value is self.b for value in values))
            factory.assert_called_once()


if __name__ == '__main__':
    unittest.main()
