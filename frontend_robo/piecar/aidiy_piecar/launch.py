"""PC側の PieCar 起動入口。配布イメージ・車体には書き込まない。"""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import runpy
import webbrowser

ROOT = Path(__file__).resolve().parent
ROBO_STYLE = ROOT.parents[1] / "tinybit_plus/aidiy_tinybit/remote/style.css"
REMOTE_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/piecar.css": ("piecar.css", "text/css; charset=utf-8"),
    "/remote.js": ("remote.js", "text/javascript; charset=utf-8"),
}


def make_server(files):
    class RemoteHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            self._serve(send_body=True)

        def do_HEAD(self):
            self._serve(send_body=False)

        def _serve(self, send_body):
            if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
                self.send_error(400)
                return
            item = files.get(self.path.partition("?")[0])
            if item is None:
                self.send_error(404)
                return
            data, media_type = item
            self.send_response(200)
            self.send_header("Content-Type", media_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            if send_body:
                self.wfile.write(data)

        def log_message(self, format, *args):
            pass

    return ThreadingHTTPServer(("127.0.0.1", 0), RemoteHandler)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="起動ファイルの確認のみ")
    group.add_argument("--diagnostics", action="store_true", help="環境診断のみ")
    parser.add_argument("--no-browser", action="store_true", help="ブラウザーを自動で開かない")
    args = parser.parse_args()
    diag = ROOT / "raspi/piecar_check.py"
    if not diag.is_file():
        parser.error("PieCar の診断ファイルが見つかりません。")
    remote = ROOT / "remote"
    # Serve one explicit theme file, not the Tiny:bit directory.
    assets = {route: (remote / name, media_type)
              for route, (name, media_type) in REMOTE_FILES.items()}
    assets["/robo-style.css"] = (ROBO_STYLE, "text/css; charset=utf-8")
    ready = all(path.is_file() and path.resolve() == path for path, _ in assets.values())
    if args.check:
        print("[OK] aidiy_piecar 起動確認: " + ("リモコン同梱" if ready else "診断のみ"))
        return 0
    if args.diagnostics or not ready:
        if not args.diagnostics:
            print("[WARN] リモコンが同梱されていないため、環境診断を実行します。", flush=True)
        runpy.run_path(str(diag), run_name="__main__")
        return 0

    files = {route: (path.read_bytes(), media_type)
             for route, (path, media_type) in assets.items()}
    with make_server(files) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"[OK] PieCar リモコン: {url}", flush=True)
        print("[INFO] 終了するには Ctrl+C を押してください。", flush=True)
        if not args.no_browser:
            try:
                opened = webbrowser.open(url)
            except webbrowser.Error:
                opened = False
            if not opened:
                print("[WARN] ブラウザーで上記URLを開いてください。", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
