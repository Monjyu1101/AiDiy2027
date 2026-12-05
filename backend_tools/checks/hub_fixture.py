# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
"""Node連携試験専用。一時DBだけを使うJSONL入口。"""
import json
import sys
import tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools_proc.project_hub import エージェントハブ

with tempfile.TemporaryDirectory(prefix='aidiy-hub-integration-') as folder:
    board = エージェントハブ(Path(folder) / 'core.db')
    for line in sys.stdin:
        try:
            d = json.loads(line)
            result = board.操作(folder, d['owner'], d['operation'], d.get('data'), ticket=d.get('ticket'))
            print(json.dumps({'ok': True, 'data': result}, ensure_ascii=False), flush=True)
        except Exception as error:
            print(json.dumps({'ok': False, 'data': {'detail': str(error)}}, ensure_ascii=False), flush=True)
