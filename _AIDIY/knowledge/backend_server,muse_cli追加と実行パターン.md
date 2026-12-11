# muse_cli 追加と実行パターン

> 主な実装は `backend_server/AIコア/muse_cli.py`、`backend_server/AIコア/AIコード_cli.py`、`scripts/muse-installation.mjs`、`scripts/muse-models.mjs`、`scripts/cli_bat/muse-launch.mjs`。

## このメモを使う場面

- `muse_cli` のパス解決・コマンド引数・会話継続を変更する
- Code AI 設定で `muse_cli` を選んだときの挙動を確認する
- Muse のモデル候補・MCP 設定・読み取り専用の制約を確認する

## 対象 CLI

Meta の公式 Muse Code（コマンド名 `muse`）。

- Windows 導入: `irm https://dev.meta.ai/install.ps1 | iex`
- 導入先: `%LOCALAPPDATA%\Programs\muse`。`muse.cmd` と `.muse-launcher.ps1` が `.muse-version` の版の `muse-bin-<版>.exe` を起動する
- ログイン: 初回に `muse` を起動して端末ログイン（device code）を済ませる。資格情報は `~/.config/muse/auth.json`
- `_setup.py` の「グローバル環境の AI CLI ツール」または Windows の `scripts/cli_bat/__install_cli.bat` で導入できる。Diag の「導入・更新」は公式手順を、「削除」は検出した導入先と取り除くファイルを表示する。どちらも利用者が手動で実行する。

## 利用条件

Muse Code サブスクリプションの資格情報は Muse Code クライアント専用（[Muse Code subscriptions](https://dev.meta.ai/docs/muse-code/subscriptions)）。AiDiy は `muse exec` を起動して使う。`auth.json` のトークンや発行済みキーで `api.meta.ai` を直接呼ぶ `muse_oauth` のような区分は作らない（Chat Completions は `403 client_attestation_denied`）。API を直接使う場合は従量課金の API キーが必要。

## パス解決

`muse_cli.py` の `museコマンド()` が PATH・`MUSE_INSTALL_DIR`・`%LOCALAPPDATA%\Programs\muse`（Windows 以外は `~/.local/bin`）の順にランチャーを探し、`.muse-version` の版から本体 `muse-bin-<版>` を直接返す。ランチャー（PowerShell）を経由しないのは、自動更新・ログインの対話を Code AI の実行に混ぜないため。見つからなければ空文字で、バージョン確認は未導入として扱う。

## コマンド構築パターン

`muse実行引数()`（`muse_cli.py`）:

- 共通: `muse-bin exec --disable-request-user-input [--workspace <repo>] [--model <model>]`
- `auto` / `same` / 空値は `--model` を省略し、Muse 側の設定（`~/.config/muse/settings.json`）を使う
- `CODE_PERMISSIONS` が `none` 以外なら `--yolo`
- 本文は `exec` が標準入力を受け付けないため、一時フォルダ（`aidiy-muse-`）の `prompt.txt` を `--prompt-file` で渡し、終了・取消時に削除する
- stdout は正式回答専用、stderr は進捗表示（`_STDERR_STREAM_STDOUT_FINAL_AI`）

## 会話継続

`codex_cli` の stderr 解析や `grok_cli` の `-c`（cwd の直近会話）ではなく、AiDiy が UUID を発行して `--session-id` で渡す。

- 初回、またはプロジェクトが変わったときは新しい UUID。継続時は `(repo_path, session_id)` に保持した ID を再利用する
- 実行が失敗（`!` で始まる結果）したら保持を破棄し、次回は新しい会話
- 会話継続を使わない実行と読み取り専用では `--no-session-log`
- `実行()` の `完全プロンプト` フロー（履歴送信不要、初回のみ system_prompt 付与）に入る

## 読み取り専用（Navi・予測）

`readonly=True` では次を付け、`--yolo` は付けない。

- `--permission-profile :read-only --disable-shell --disable-write --disable-web-tools --disable-reminders --no-foreign-personal-context --no-session-log`
- `-c run.toolset=["read_file","search"]`、`-c hooks={}`、`-c managed_hooks_path=null`
- 実行前に `muse mcp list` の有効なサーバーを `-c mcp_servers.<名前>.enabled=false` で個別に止める。名前が想定外なら実行しない
- 現行実装では、Muse 1.4.25 が登録済み MCP の一時停止を `the server name is reserved` で拒否した場合、Navi などの呼び出し元に読み取り専用が利用できない旨を返す。通常の Code パネルでは登録済み MCP を利用できる。入力予測の標準モデル一覧は Muse / Grok への CLI 委譲を除外する。
- 環境変数 `MUSE_ENABLE_SESSION_MCP=0` / `MUSE_PERMISSION_PROFILE_FAIL_OPEN=0`（`AIコードCLI権限.py`）
- プロジェクトに `.muse/hooks.json` がある場合はフックがツール権限と独立して動くため、読み取り専用では実行しない

## モデル候補

- Code AI の方式は `muse_cli`、方式別の既定モデルは `CODE_MUSE_CLI_MODEL`（未登録時は `auto`。保存済みの `same` は保持）。Diag の「アプリ起動」や AiDiy Term の `--cli muse` で開くときは、Muse の現在のモデルを使う。
- Diag が `muse exec --list-models` の結果を `_AIDIY/aidiy_diag/muse_models_info.json` に保存し、`code_models_info.json` の `muse_cli` を毎回その一覧から作り直す（旧候補を復活させない）。固定候補は持たない
- `muse_cli` の合成結果は先頭に `same (変更なし)` を含む。Core の `get_code_models()` は他の Code CLI と同じく `auto` / `same` を先頭に1件ずつ表示する。Muse の直接実行では両方ともモデル引数を省略する
- Hermes / Pi / AiDiy Codex では `muse_cli/same` または `muse_cli/<モデルID>` を指定する。モデル ID は一覧に表示され、アカウントで利用できるものを選ぶ。Hermes の provider slug は `muse-cli`。
- Windows の手動起動 `_muse_cli.bat` も Diag と同じ本体の `exec --list-models` を読み、番号選択に表示する。Enter は CLI 既定、0 は終了。一覧を取得できない場合も Enter で既定モデルを起動できる。引数で `--model` を指定した場合は番号選択を省略する。

## MCP 設定

`backend_tools/_setup.py` が `~/.config/muse/settings.json`（`XDG_CONFIG_HOME` を優先）に `aidiy_*` を登録する。新規設定は `muse mcp add --user` と同じ `mcpServers` を使用し、既存の `mcp_servers` も読み書きできる。両方が併存するファイルは Muse が読み込めない。セットアップは登録を一つにまとめるが、同名で内容が異なる場合はエラーを表示し、元ファイルを保持する。

接続は `transport = "streamable_http"`、URL は `/mcp`。ローカル MCP 停止中も CLI を使えるよう `mode = "optional"` を指定する。登録は `muse mcp list --user --json` で確認する。ルートの `_cleanup.py` でバックエンド(tools) のクリーンアップを選ぶと、各クライアントの `aidiy_*` 登録も解除される。[セットアップの選択項目と実接続の確認手順](./command_hermes,backend_tools,CodeCLI_MCP設定.md#muse-code-の登録と接続を確認する)

## 配線箇所

| ファイル | 内容 |
|----------|------|
| `AIコア/muse_cli.py` | 本体の特定・`exec` 引数 |
| `AIコア/AIコード_cli.py` | パス・バージョン確認・コマンド構築・会話継続・プロンプトファイル・読み取り専用 MCP 停止 |
| `AIコア/AIコードCLI権限.py` | 読み取り専用の環境変数 |
| `AIコア/AI実行オプション.py` | 読取専用CLI対応方式 |
| `AIコア/AIコード.py` | 未インストール案内の表示名 `Muse Code` |
| `AIコア/AIセッション管理.py` / `core_router/AIコア.py` / `conf/conf_json.py` | `CODE_MUSE_CLI_MODEL`（既定 `auto`）・`TASK選択肢` フォールバック |
| `frontend_diag/diag/モデル情報/` | `muse_models.mjs`・`models_info.mjs`・Hermes / Navi / 予測の候補 |
| `command_hermes` / `command_pi` / `command_codex` | `muse-cli` / `muse_cli` 区分の CLI 委譲 |
| 各フロントの `AI設定再起動.vue` ・ AIDE の Code / Navi / AIタスク | `CODE_MODEL_KEYS` と候補 |
| `scripts/cli_bat/_muse_cli.bat` | 手動起動用ランチャ |

## 確認方法

```powershell
muse --version
muse exec --list-models
muse mcp list --user --json
```

会話 ID とプロンプトファイルの受け渡しを確認するときは、依頼文を書いた `prompt.txt` のある作業フォルダで実行する。

```powershell
$sessionId = [guid]::NewGuid().ToString()
muse exec --workspace "$PWD" --session-id $sessionId --prompt-file prompt.txt
```

```powershell
cd backend_server
.venv\Scripts\python.exe -m unittest checks.test_code_aidiy_codex checks.test_prediction_cli_readonly
```
