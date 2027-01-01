# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""aidiy_codex の版表示・送信版と exec の速度・推論強度・再開先・APIキー未設定時の送信停止を一時設定と模擬サーバーで検査する。"""
import argparse
import base64
import json
import os
import re
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import shutil
import subprocess
import sys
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
            if self.command == "POST" and self.path.startswith(("/v1/responses", "/v1/chat/completions")):
                raise

    def do_CONNECT(self):
        # 外部へのトンネルは開かない。接続要求のうちホスト名だけを検査する。
        self.server.attempts.add(self.path.partition(":")[0].lower())
        self.reply(403)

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
        path = self.path.split("?")[0]
        if path not in ("/v1/responses", "/v1/chat/completions"):
            self.reply(404)
            return
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if self.headers.get("Content-Encoding") == "zstd":
            from compression import zstd
            body = zstd.decompress(body)
        data = json.loads(body)
        effort = (data.get("reasoning") or {}).get("effort")
        self.server.calls.append((path, data["model"], data.get("service_tier"), effort))
        if path == "/v1/responses":
            agent = self.headers.get("User-Agent", "")
            self.server.client_versions.append(agent.partition(" (")[0].partition("/")[2])
        if path == "/v1/chat/completions":
            # ローカル区分に OAuth の認証やアカウント情報を送ってはならない。
            if (self.headers.get("Authorization") not in (None, "Bearer no-key-required")
                    or self.headers.get("ChatGPT-Account-Id")):
                self.reply(403)
                return

            def chunk(delta, reason=None):
                return {"id": "chatcmpl-fixture", "object": "chat.completion.chunk", "model": data["model"],
                        "choices": [{"index": 0, "delta": delta, "finish_reason": reason}]}

            events = [chunk({"role": "assistant"}), chunk({"content": "OK"}), chunk({}, "stop")]
            stream = "".join("data: " + json.dumps(item) + "\n\n" for item in events)
            self.reply(200, (stream + "data: [DONE]\n\n").encode(), "text/event-stream")
            return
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
    for file in (binary, *binary.parent.glob("libunwind.dll"),
                 *binary.parent.glob("codex-code-mode-host" + binary.suffix)):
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
               HTTPS_PROXY=base, HTTP_PROXY=base, NO_PROXY="127.0.0.1,localhost", TOKIO_WORKER_THREADS="2",
               GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_NOSYSTEM="1", GIT_TERMINAL_PROMPT="0")
    server.attempts = set()
    (home / "auth.json").write_text(json.dumps(fixture_auth()), encoding="utf-8")
    config = f"""openai_base_url = '{base}/v1'
chatgpt_base_url = '{base}/backend-api'
cli_auth_credentials_store = 'file'
check_for_update_on_startup = false
# 試験時だけプラグイン市場の起動時同期を止め、モデルの接続と区別する。
features.plugins = false
analytics.enabled = false
feedback.enabled = false
"""
    # Python 3.13 以前には標準の compression.zstd がない。試験用の通信だけ圧縮を外す。
    if sys.version_info < (3, 14):
        config += "features.enable_request_compression = false\n"
    (home / "config.toml").write_text(config, encoding="utf-8")
    model = "openai_oauth/gpt-6.3-astra"
    (home / "fixture.config.toml").write_text(config + f"model = '{model}'\n", encoding="utf-8")
    settings = root / "aidiy_codex_settings.json"

    # 実際の起動経路で、人向けの版表示と API に渡す数値を分けて検査する。
    version = subprocess.run([str(exe), "--version"], env=env, cwd=cwd, stdin=subprocess.DEVNULL,
                             capture_output=True, encoding="utf-8", timeout=45, check=True)
    match = re.fullmatch(r"([0-9]+\.[0-9]+\.[0-9]+) \([0-9]{4}\.[0-9]{2}\.[0-9]{2}\) \+ AiDiy\n", version.stdout)
    if not match:
        raise AssertionError("--version の表示形式が一致しません")
    default_version = match[1]
    print("版表示 OK", flush=True)

    def run(label, fast, args, expected, effort=None, *, ephemeral=True, local=False, client_version=None):
        server.calls = []
        server.client_versions = []
        values = {"aidiy_root": str(root)}
        if client_version is not None:
            values["client_version"] = client_version
        if fast is not None:
            values["openai_oauth_fast"] = fast
        before = json.dumps(values)
        settings.write_text(before, encoding="utf-8")
        mode = "--ephemeral" if ephemeral else "--json"
        cmd = [str(exe), "exec", "--skip-git-repo-check", mode, *args, "Answer OK"]
        result = subprocess.run(cmd, env=env, cwd=cwd, stdin=subprocess.DEVNULL, capture_output=True, timeout=45)
        if result.returncode or b"OK" not in result.stdout:
            raise RuntimeError(f"{label} exit={result.returncode}, requests={len(server.calls)}")
        if server.attempts:
            raise AssertionError(f"{label} 模擬接続先以外への接続を検出しました")
        route = ("/v1/chat/completions", "fixture") if local else ("/v1/responses", "gpt-6.3-astra")
        if (len(server.calls) != 1 or server.calls[0][:3] != (*route, expected)
                or (effort is not None and server.calls[0][3] != effort)):
            raise AssertionError(f"{label} 送信内容不一致 {server.calls!r}")
        expected_version = client_version.partition("+")[0] if client_version else default_version
        if not local and server.client_versions != [expected_version]:
            raise AssertionError(f"{label} User-Agent の送信版が一致しません")
        if settings.read_text(encoding="utf-8") != before:
            raise AssertionError("直接実行で設定が変更されました")
        print(f"{label} OK", flush=True)
        return result.stdout

    for label, fast, args, expected in [
        ("初回未設定", None, ["-m", model], None),
        ("標準", False, ["-m", model], None),
        ("Fast", True, ["-m", model], "priority"),
        ("プロファイル", True, ["-p", "fixture"], "priority"),
        ("区分なし", True, ["-m", "gpt-6.3-astra"], None),
        ("機能制限", True, ["-m", model, "-c", "features.fast_mode=false"], None),
        ("標準に戻す", False, ["-p", "fixture"], None),
        ("標準設定で Fast を明示", False, ["-m", model, "--service-tier", "fast"], "priority"),
        ("Fast 設定で Flex を明示", True, ["-m", model, "--service-tier", "flex"], "flex"),
    ]:
        run(label, fast, args, expected)
    run("既存の送信版から付記を除外", False, ["-m", model], None, client_version="0.169.0+aidiy")
    run("推論強度の省略指定", True, ["-m", model + ",medium"], "priority", "medium")
    run("明示した推論強度を優先", True, ["-m", model + ",low", "--effort", "high"], "priority", "high")

    def thread_id(output):
        events = (json.loads(line) for line in output.splitlines())
        return next(event["thread_id"] for event in events if event.get("type") == "thread.started")

    # 一時ホームに作った会話だけを ID で再開・分岐する。
    output = run("会話開始", True, ["-m", model, "--effort", "low"], "priority", "low", ephemeral=False)
    session = thread_id(output)
    run("会話再開", False, ["resume", session, "-m", model, "--effort", "high"],
        None, "high", ephemeral=False)
    run("分岐時の明示指定", True, ["fork", session, "-m", model, "--service-tier", "flex",
                                   "--effort", "medium"], "flex", "medium", ephemeral=False)

    # 保存した Fast や既定の OpenAI に引きずられず、モデル省略時もローカルに送信する。
    (root / "_config").mkdir()
    (root / "_config/AiDiy_key.json").write_text(
        json.dumps({"PORT_LOCAL": server.server_port}), encoding="utf-8"
    )

    def local_thread(label, args):
        return thread_id(run(label, True, args, None, ephemeral=False, local=True))

    first = local_thread("ローカルで会話開始", ["-s", "read-only", "-m", "local_chat/fixture"])
    if local_thread("推論強度だけを指定して再開", ["resume", first, "--effort", "low"]) != first:
        raise AssertionError("再開先が一致しません")
    fork = local_thread("モデルを省略して分岐", ["fork", first])
    if fork == first or local_thread("分岐先を再開", ["resume", fork]) != fork:
        raise AssertionError("分岐した会話の ID が正しくありません")

    # API キーが空なら、模擬 OAuth があっても回答生成と一覧取得のどちらも接続しない。
    for section, field in [
        ("openai_chat", "openai_key_id"),
        ("claude_chat", "claude_key_id"),
        ("google_chat", "google_key_id"),
        ("freeai_chat", "freeai_key_id"),
        ("openrt_chat", "openrt_key_id"),
        ("openrt_free", "openrt_key_id"),
    ]:
        server.calls = []
        cmd = [str(exe), "exec", "--skip-git-repo-check", "--ephemeral", "-s", "read-only",
               "-m", section + "/fixture", "Answer OK"]
        result = subprocess.run(cmd, env=env, cwd=cwd, stdin=subprocess.DEVNULL, capture_output=True, timeout=45)
        error = result.stderr.decode("utf-8", errors="replace")
        if (result.returncode == 0 or field not in error or "_config/AiDiy_key.json" not in error
                or server.calls or server.attempts):
            raise AssertionError(f"{section} API キー未設定時に接続したか、設定案内がありません")
        print(f"{section} キー未設定 OK", flush=True)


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
