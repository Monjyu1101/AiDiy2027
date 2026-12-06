# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
"""実HTTPのHUB試験専用。指定した試験DBと試験用Bearerだけを使用。"""
import json
import socket
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import uvicorn
from fastapi import FastAPI
from tools_proc import tools_agents_hub_control
from tools_proc.project_hub import エージェントハブ

tools_agents_hub_control._service = エージェントハブ(Path(sys.argv[1]) / 'fixture.db')
tools_agents_hub_control.auth_token = lambda: 'fixture-hub-token-no-user-credentials'
app = FastAPI()
app.include_router(tools_agents_hub_control.create_router())
sock = socket.socket()
sock.bind(('127.0.0.1', 0))
print(json.dumps({'url': 'http://127.0.0.1:' + str(sock.getsockname()[1])}), flush=True)
uvicorn.Server(uvicorn.Config(app, log_level='error')).run(sockets=[sock])
