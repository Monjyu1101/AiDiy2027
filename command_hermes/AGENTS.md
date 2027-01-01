# command_hermes 実装概要

APIキーは `_config/AiDiy_key.json` のみから取得し、環境変数・`.env`・別の保存APIキーへのフォールバックや、キーの環境変数への書き出しを行わない。OAuthは各CLIの共有ログインを使用する。 外部機能へ委譲する際の例外は、[全体方針](../AGENTS.md)の条件を満たす呼び出しに限る。同梱ライブラリの既定動作を理由にAiDiy内部で環境変数を使わない。

本家更新時は [再移植の進め方](再移植の進め方.md) と [修正サンプル・ソース照合](再移植パッチ例/README.md) を参照してください。

## 本書の目的

このファイルは `command_hermes` の位置づけ、構成、実装入口を示す概要ドキュメントです。
起動方法、CLI オプション、確認コマンドなどの HowTo は `_AIDIY/knowledge` に移動しています。
AI エージェントは、本書に個別手順や一時的な作業メモを追記しないでください。
業務システム機能追加は `../docs/` の開発ガイドを優先し、コアシステム機能調整は `../_AIDIY/knowledge/_index.md` を入口にします。

## HowTo 参照先

| 目的 | 参照先 |
|------|--------|
| `aidiy_hermes` の起動、provider、CLI 確認 | [`../_AIDIY/knowledge/command_hermes,backend_server,運用手順.md`](../_AIDIY/knowledge/command_hermes,backend_server,運用手順.md) |
| TUI、slash command、補完、spinner の調整 | [`../_AIDIY/knowledge/command_hermes,TUI調整手順.md`](../_AIDIY/knowledge/command_hermes,TUI調整手順.md) |
| Code CLI として AiDiy に追加・調整する | [`../_AIDIY/knowledge/共通,CodeCLI追加手順.md`](../_AIDIY/knowledge/共通,CodeCLI追加手順.md) |
| Code CLI のプロンプト整形 | [`../_AIDIY/knowledge/backend_server,CodeCLIプロンプト整形.md`](../_AIDIY/knowledge/backend_server,CodeCLIプロンプト整形.md) |
| CLI 出力の ANSI 制御コード対処 | [`../_AIDIY/knowledge/backend_server,command_hermes,frontend_avatar,CodeCLI表示ANSI制御コード対処.md`](../_AIDIY/knowledge/backend_server,command_hermes,frontend_avatar,CodeCLI表示ANSI制御コード対処.md) |
| Provider 一覧と選択ロジック | [`../_AIDIY/knowledge/command_hermes,Provider一覧と選択ロジック.md`](../_AIDIY/knowledge/command_hermes,Provider一覧と選択ロジック.md) |
| Slash Command 一覧と追加手順 | [`../_AIDIY/knowledge/command_hermes,Slash Command一覧.md`](../_AIDIY/knowledge/command_hermes,Slash Command一覧.md) |
| 本家の新版へ移植する | [手引き](再移植の進め方.md)・[修正サンプル](再移植パッチ例/README.md)・[版ごとの採否](../_AIDIY/knowledge/command_hermes,upstream移植手順.md) |

## 概要

`command_hermes` は AiDiy に統合された on-demand のコードエージェント CLI **AiDiy Hermes（AiDiy_hermes）** です。
自己紹介・利用者向け表示にはこの製品名、実行コマンドには `aidiy_hermes` を使います。上流由来のモジュール名・スキルID・環境変数と製品名を区別します。
本家 [hermes-agent v1.1.2](https://github.com/NousResearch/hermes-agent/releases/tag/v1.1.2) の CLI を土台とし、`install-stamp.json` と `hermes_cli/__init__.py` の `AIDIY_DISPLAY_VERSION` で配布版を `1.1.2 (2026.12.31) + AiDiy` と表示します。更新は AiDiy 側で管理します。
upstream の Web ダッシュボード／Electron デスクトップ起動（`dashboard`、`serve`、`desktop`、`gui`）と専用 API は同梱しません。
`hermes_main.py mcp serve` は別機能の stdio MCP なので引き続き使えます。

- 常駐 HTTP サーバーではない。
- 実行名は `aidiy_hermes`。
- `_start.py` の常駐起動対象ではない。
- `_setup.py` / `_cleanup.py` の対象。
- `backend_server` の AI コードパネルでは `CODE_AI*_NAME = "aidiy_hermes"` として呼び出される。

## 技術スタック

| 項目 | 内容 |
|------|------|
| 言語 | Python 3.13 以上 |
| 依存管理 | `pyproject.toml` / `uv sync --upgrade` |
| TUI | `prompt_toolkit` |
| 通信 | `requests`、`httpx`、OpenAI 互換 client、Claude API 連携 |
| MCP サーバー | MCP SDK 2.x の `MCPServer`（`hermes_main.py mcp serve`） |
| upstream | hermes-agent v1.1.2（`d8778557`） |
| 実行方式 | 単体 CLI / subprocess 呼び出し |

## Windows ホストでの動作

現行実装では `terminal_backends/local.py` と `pm/shell.py` が Git Bash を探索し、MSYS 形式パスと Windows パスを相互変換します。Windows の長いコマンドは UTF-16 で長さを計り、一時ファイル経由で実行します。`tools/process_registry.py` は Windows で `winpty`、非 Windows では `ptyprocess` を使います。

ファイル操作は `tools/builtin/files/`、端末は `tools/terminal_tool.py` と `terminal_backends/` で扱います。旧版の OS 別ファイル分割は復活させません。

Windows では Git for Windows（Git Bash）が必須です。見つからない場合、`terminal` ツールは
インストールを促すエラーを返します。

## Provider 概要

`cli_main.py` と `hermes_main.py chat` は `_resolve_aidiy_selection()` でモデル指定、会話の再開、前回の選択、既定値を解決します。API キーは `hermes_cli/aidiy_credentials.py` が共通 JSON から取得します。`openai_oauth` と `grok_oauth` はそれぞれ Codex と Grok の共有ログインを参照します。上流の provider 定義は接続方式や別名の解決に使います。

`cli_main.py` は AiDiy の provider 一覧（`/model` ピッカー）
と外部 CLI ディスパッチを持ちます。ピッカーのモデル候補は
`_AIDIY/aidiy_diag/aidiy_hermes_models_info.json` を `hermes_cli/aidiy_model_catalog.py` 経由で読み込みます。

詳細な一覧と選択ロジックは `_AIDIY/knowledge/command_hermes,Provider一覧と選択ロジック.md` を参照してください。

## ディレクトリ構成

upstream のレイアウトを次の 3 点だけ読み替えています。

- upstream のリポジトリ直下モジュール → `base/`
- upstream の `agent/` パッケージ → `core/`
- upstream の `cli.py` → `cli_main.py`

読み替えは `cli_main.py` 冒頭の layout shim が行います。`sys.path` に `base/` と本ディレクトリを追加し、
`sys.modules["agent"] = core`、`sys.modules["cli"] = cli_main` を登録するので、upstream 由来のコードは
`from agent...` / `from cli import ...` のまま動きます。**upstream 由来コードの import 文は書き換えないでください。**

| パス | 役割 |
|------|------|
| `cli_main.py` | CLI エントリ、TUI、slash command、AiDiy provider/model ピッカー |
| `hermes_main.py` | `hermes auth` / `hermes model` などの管理サブコマンド入口 |
| `prediction_main.py` | 予測・Navi の読み取り専用入口。通常の `cli_main.py --read-only` も権限制御を共有 |
| `core/` | upstream `agent/`。agent loop、prompt、display、retry、adapter |
| `base/` | upstream ルートモジュール。`run_agent`、`hermes_constants`、`persistence_assembly` と互換モジュール |
| `hermes_cli/` | slash command、CLI mixin、設定、認証、TUI 補助 |
| `persistence/`、`hermes_cli/aidiy_session_store.py` | 単独起動の CLI とエージェントで共有する会話の保存・再開 |
| `approval/`、`session_rules/`、`terminal_backends/`、`speech/` | 承認、セッション規則、端末、音声処理 |
| `hermes_agent/`、`hermes_platform/`、`hermes_sdk/`、`hermes_secret_port/`、`utils/`、`pm/` | 上流の共通モジュール、互換層、実行環境の検出 |
| `tools/` | file / terminal / web / media / planning / process / MCP |
| `gateway/`、`tui_gateway/`、`cron/`、`acp_adapter/` | CLI／ツールが参照する共有コードと任意の管理機能。AiDiy では常駐させない |
| `plugins/`、`plugin-catalog/`、`providers/` | plugin 拡張、カタログ、provider 基底 |
| `skills/`、`optional-skills/` | skill 資産 |
| `optional-mcps/` | MCP サーバーカタログ（65 件の manifest、既定は無効）。`hermes_cli/mcp_catalog.py` が実行時に読む |
| `locales/`、`assets/`、`scripts/` | i18n カタログ、静的資産、bootstrap スクリプト |
| `checks/` | AiDiy 固有の CLI・認証・会話・モデル候補・MCP・通信サイズ上限・削除制御の回帰検証 |
| `temp/` | 一時状態 |

## AiDiy 連携

`aidiy_hermes` は `backend_server/AIコア/AIコード_cli.py` から subprocess で起動されます。
モデル設定は `CODE_AIDIY_HERMES_MODEL` を使います。AI コードパネルのモデル一覧は
`backend_server/conf/conf_model.py` が `_AIDIY/aidiy_diag/code_models_info.json` を読み、
画面操作用の `auto` / `same` を追加して返します。ここでは外部 API / CLI から候補を取得しません。
Hermes 自身の `/model` ピッカーは、前述の Hermes 専用一覧を読みます。

主な連携箇所:

- `backend_server/AIコア/AIコード_cli.py`
- `backend_server/AIコア/AIチャット_openai.py`（共有認証とモデル一覧を直接 import）
- `backend_server/aidiy_security.py`（A保護）と `backend_tools/tools_proc/`（外部 CLI の委譲とプロセス管理）
- `backend_server/conf/conf_json.py`
- `backend_server/conf/conf_model.py`
- `frontend_web` / `frontend_avatar` の AI 設定画面

## 変更時の入口

- TUI と slash command は `cli_main.py` と `hermes_cli/commands.py` を起点に確認する。
- tool 追加や toolset 変更は `tools/builtin/` と `tools/toolsets.py` を確認する。
- AiDiy 本体連携は `backend_server/AIコア/AIコード_cli.py`、`conf_json.py`、`conf_model.py` を確認する。

## upstream 追従時の注意

同梱範囲と AiDiy の変更箇所は [再移植の進め方](再移植の進め方.md) を参照してください。上流のレイアウトと同名の転送モジュールが残るため、変更前に実装先を確認します。

| 検証の入口 | 役割 |
| --- | --- |
| [再移植パッチ例/verify.py](再移植パッチ例/verify.py) | 上流由来の変更を一時フォルダで往復照合。本家の Git タグを指定した場合は同梱した原本も含めて照合 |
| [_verify.py](_verify.py) | 同梱対象、独自処理の目印、import、スキル・MCP カタログ、CLI 起動を検証 |
| [checks/](checks/) | モデル選択・共有認証・会話・読取専用・MCP・通信サイズ上限などの回帰試験 |

起動時のスキル同期は `cli_main.py` の `main()` と `tools/skills_sync.py`、MCP の設定合流は `hermes_cli/aidiy_mcp.py` が入口です。通常時は同梱スキルを `HERMES_HOME/skills` へ同期します。安全モード・読み取り専用では同期と MCP の起動時探索を省略します。任意の MCP カタログは `optional-mcps/` から直接読みます。
