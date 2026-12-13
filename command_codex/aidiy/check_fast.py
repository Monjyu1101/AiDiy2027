# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""aidiy_codex exec の速度を一時設定とループバックの模擬 Responses で検査する。"""
import argparse
import base64
import json
import os
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import shutil
import subprocess
import tempfile
import threading


def fixture_auth():
    # テスト専用の無署名データ。通常の認証ストアは開かない。
    def part(obj):
        return base64.urlsafe_b64encode(json.dumps(obj).encode()).decode().rstrip("=")

    claims = {"https://api.openai.com/auth": {"chatgpt_plan_type": "plus", "chatgpt_account_id": "fixture"}}
    token = ".".join([part({"alg": "none", "typ": "JWT"}), part(claims), "Zml4dHVyZQ"])
    return {"auth_mode": "chatgpt", "tokens": {"id_token": token, "access_token": "local-only",
            "refresh_token": "unused", "account_id": "fixture"}, "last_refresh": "2099-01-01T00:00:00Z"}


class Responses(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, data=b"{}", content_type="application/json"):
        try:
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except ConnectionError:
            # CLI の終了時にバックグラウンドの照会が取り消されることがある。
            if self.command == "POST" and self.path.startswith("/v1/responses"):
                raise

    def do_GET(self):
        if self.headers.get("Upgrade"):
            self.reply(426)
        elif self.path.startswith("/backend-api/wham/config/bundle"):
            self.reply(200, b'{"config_toml":{"enterprise_managed":[]}}')
        elif self.path.startswith("/backend-api/wham/accounts/check"):
            self.reply(200, json.dumps({"accounts": [{
                "id": "fixture", "workspace_backend_origin": "https://chatgpt.com",
                "account_routing_override": "NO_CONSTRAINT",
            }]}).encode())
        else:
            self.reply(404)

    def do_POST(self):
        if self.path.split("?")[0] != "/v1/responses":
            self.reply(404)
            return
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if self.headers.get("Content-Encoding") == "zstd":
            from compression import zstd
            body = zstd.decompress(body)
        data = json.loads(body)
        self.server.calls.append((data["model"], data.get("service_tier")))
        message = {"id": "msg_fixture", "type": "message", "role": "assistant",
                   "content": [{"type": "output_text", "text": "OK"}]}
        events = [
            {"type": "response.created", "response": {"id": "r_fixture"}},
            {"type": "response.output_item.done", "item": message},
            {"type": "response.completed", "response": {"id": "r_fixture", "status": "completed"}},
        ]
        stream = "".join("data: " + json.dumps(item) + "\n\n" for item in events)
        self.reply(200, stream.encode(), "text/event-stream")


def check(binary, root, server):
    exe = root / binary.name
    for file in (binary, *binary.parent.glob("libunwind.dll")):
        try:
            os.link(file, root / file.name)
        except OSError:
            shutil.copyfile(file, root / file.name)
    home = root / "home"
    cwd = root / "work"
    home.mkdir()
    cwd.mkdir()
    temp = root / "temp"
    temp.mkdir()
    base = f"http://127.0.0.1:{server.server_port}"
    env = {key: os.environ[key] for key in ("SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "PATH")
           if key in os.environ}
    env.update(HOME=str(home), USERPROFILE=str(home), APPDATA=str(home), LOCALAPPDATA=str(home),
               CODEX_HOME=str(home), CODEX_SQLITE_HOME=str(home), TEMP=str(temp), TMP=str(temp),
               HTTPS_PROXY=base, HTTP_PROXY=base, NO_PROXY="127.0.0.1,localhost", TOKIO_WORKER_THREADS="2")
    (home / "auth.json").write_text(json.dumps(fixture_auth()), encoding="utf-8")
    config = f"""openai_base_url = '{base}/v1'
chatgpt_base_url = '{base}/backend-api'
cli_auth_credentials_store = 'file'
check_for_update_on_startup = false
analytics.enabled = false
feedback.enabled = false
"""
    (home / "config.toml").write_text(config, encoding="utf-8")
    model = "openai_oauth/gpt-6.3-astra"
    (home / "fixture.config.toml").write_text(config + f"model = '{model}'\n", encoding="utf-8")
    settings = root / "aidiy_codex_settings.json"
    for label, fast, args, expected in [
        ("初回未設定", None, ["-m", model], None),
        ("標準", False, ["-m", model], None),
        ("Fast", True, ["-m", model], "priority"),
        ("プロファイル", True, ["-p", "fixture"], "priority"),
        ("区分なし", True, ["-m", "gpt-6.3-astra"], None),
        ("機能制限", True, ["-m", model, "-c", "features.fast_mode=false"], None),
        ("標準に戻す", False, ["-p", "fixture"], None),
    ]:
        server.calls = []
        values = {"aidiy_root": str(root)}
        if fast is not None:
            values["openai_oauth_fast"] = fast
        before = json.dumps(values)
        settings.write_text(before, encoding="utf-8")
        cmd = [str(exe), "exec", "--skip-git-repo-check", "--ephemeral", *args, "Answer OK"]
        result = subprocess.run(cmd, env=env, cwd=cwd, capture_output=True, timeout=45)
        if result.returncode or b"OK" not in result.stdout:
            raise RuntimeError(f"{label} exit={result.returncode}, requests={len(server.calls)}")
        if server.calls != [("gpt-6.3-astra", expected)]:
            raise AssertionError(f"{label} 送信内容不一致 {server.calls!r}")
        if settings.read_text(encoding="utf-8") != before:
            raise AssertionError("直接実行で設定が変更されました")
        print(f"{label} OK", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), Responses) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with tempfile.TemporaryDirectory(prefix="aidiy-speed-") as folder:
                check(args.binary.resolve(strict=True), Path(folder), server)
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
