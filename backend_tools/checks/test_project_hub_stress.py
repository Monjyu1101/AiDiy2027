# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""一時coredbで16並列ワーカーと128依頼の競合・再送・確保解放を実測する。"""
import concurrent.futures
from contextlib import closing
import json
from pathlib import Path
import secrets
import sqlite3
import tempfile
import threading
import time
import unittest
from tools_proc.project_hub import エージェントハブ


class ParallelStressTest(unittest.TestCase):
    def test_16_workers_128_jobs_exclude_conflicts_and_finish_once(self):
        started = time.monotonic()
        with tempfile.TemporaryDirectory(prefix='hub-stress-') as folder:
            file = Path(folder) / 'core.db'
            board = エージェントハブ(file)
            call = lambda op, data=None: board.操作(folder, 'stress-owner', op, data)
            members = [{'id':str(n), '番号':n, '有効':True, '準備済':True, 'provider':'codex_cli' if n%2 else 'claude_cli'} for n in range(17)]
            call('同期', {'窓':members})
            for n in range(128):
                call('依頼', {'元':'0', '要求ID':str(n), '宛先':'自動', '本文':'job-'+str(n),
                    '範囲':[{'path':'bucket/'+str(n%8), 'mode':'write'}]})
            lock = threading.Lock()
            active, completed, runs = set(), set(), set()
            parallel = threading.Event()
            stop = threading.Event()
            peak = [0]
            def heartbeat():
                while not stop.wait(1):
                    call('同期', {'窓':members})
            heartbeat_thread = threading.Thread(target=heartbeat)
            heartbeat_thread.start()
            def worker(index):
                count = 0
                while not stop.is_set():
                    with lock:
                        if len(completed)==128:
                            return
                    self.assertLess(time.monotonic()-started, 120, '処理が停滞しました')
                    data = {'窓':str(index), '要求ID':str(index)+'-'+str(count), '札':secrets.token_urlsafe(32)}
                    count += 1
                    task = call('取得', data)
                    if not task:
                        time.sleep(.005)
                        continue
                    replay = call('取得', data)
                    self.assertEqual(replay['実行ID'], task['実行ID'])
                    scope = task['範囲'][0]['path']
                    with lock:
                        self.assertNotIn(scope, active)
                        self.assertNotIn(task['実行ID'], runs)
                        active.add(scope); runs.add(task['実行ID'])
                        peak[0] = max(peak[0], len(active))
                        if len(active)>=4:
                            parallel.set()
                    self.assertTrue(parallel.wait(15), '非競合の4依頼が並列に開始できません')
                    time.sleep(.005)
                    with lock:
                        active.remove(scope)
                    report = {'id':task['id'], '実行ID':task['実行ID'], '成功':True, '終了確認':True, '結果':'checked'}
                    call('終了報告', report)
                    call('終了報告', report)
                    with lock:
                        self.assertNotIn(task['id'], completed)
                        completed.add(task['id'])
            try:
                with concurrent.futures.ThreadPoolExecutor(16) as pool:
                    futures = [pool.submit(worker, n) for n in range(1,17)]
                    for future in concurrent.futures.as_completed(futures):
                        try:
                            future.result()
                        except BaseException:
                            stop.set();parallel.set()
                            raise
            finally:
                stop.set();heartbeat_thread.join()
            result = call('一覧')
            self.assertEqual(len(completed), 128)
            self.assertEqual(len(runs), 128)
            self.assertTrue(all(t['状態']=='完了' and t['実行回数']==1 for t in result['依頼']))
            with closing(sqlite3.connect(file)) as db:
                self.assertEqual(db.execute('SELECT count(*) FROM Aハブ_確保').fetchone()[0], 0)
            print(json.dumps({'workers':16,'completed':128,'uniqueRuns':128,'peakParallel':peak[0],
                'remainingClaims':0,'elapsedSeconds':round(time.monotonic()-started,2)}))


if __name__ == '__main__':
    unittest.main()
