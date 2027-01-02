# Hermes の再移植パッチ例

[再移植の進め方](../再移植の進め方.md) で確認する、**本家の既存ファイルに対する差分**です。現行の AiDiy には反映済みです。セットアップや実行中のソースには適用しません。

| 番号 | 適用前 → 適用後 | パスの起点 |
| --- | --- | --- |
| 002〜011 | [本家 v1.1.2](https://github.com/NousResearch/hermes-agent/tree/d8778557d325ba4ad5c7da02ec9717c7e7b72e66) → `1.1.2 (2026.12.31) + AiDiy` | 本家リポジトリ直下。`cli.py` → `cli_main.py`、`agent/` → `core/`、その他の直下 Python → `base/` と読み替える |
| 001 | 過去の AiDiy の親コミット → 修正コミット | AiDiy2027 直下。現行の Hermes には適用しない |

## ソースを照合する

AiDiy2027 直下で Python 3.13 以上と Git を使います。Python 標準ライブラリだけで検証でき、通信・認証・セットアップは不要です。

```powershell
python -B -X utf8 command_hermes/再移植パッチ例/verify.py
```

[verify.py](verify.py) は版、既定人格、必須ファイルとパッチの書式を確認します。002〜011 の対象を一時フォルダへ複製し、逆適用 → 正適用します。各段階で `index` 行の完全な Git blob ID とファイル全体を照合します。作業中のソースや Git のステージは変更しません。

本家のタグがあるローカルリポジトリと、001 の旧履歴も手元にあれば次の検証を追加できます。PowerShell の例で、`$hermesRef` は本家の Git リポジトリです。

```powershell
$hermesRef = (Resolve-Path -LiteralPath '../hermes-agent').Path
python -B -X utf8 command_hermes/再移植パッチ例/verify.py --upstream "$hermesRef" --history
```

- `--upstream` は本家の `v1.1.2` をコミットまで照合し、Git 原本から正適用 → 逆適用します。変更した176件と変更のない8,173件を合わせ、同梱対象8,349件の内容を確認します。対象ファイルと配置の定義は [検証スクリプト](../_verify.py) と共有します。本家の作業ファイルや現在ブランチに依存しません。
- AiDiy の Git 作業ツリーで `--upstream` を使うと、独自実装・カタログ・文書・試験など125件を加えたファイル一覧も照合します。Git 管理ファイルに加え、除外されていない未追跡ファイルも対象です。未分類のファイルは旧版の残存か新たに必要な資材かを判断します。自動削除はしません。
- `--history` は001を親コミットから再現します。履歴の浅いクローンでは省略できます。省略時の001は書式だけの確認です。
- 終了コードは成功時に `0`、内容が異なる場合に `1` です。不一致のファイルを調べ、本家・AiDiy・サンプルのどれが変わったかを確認します。機能試験は[手引きの検証手順](../再移植の進め方.md#移植結果を検証する)で別に行います。

## 現行版の修正サンプル

各ファイルを1本のパッチにまとめています。番号は参照用です。各パッチには別のパッチや AiDiy 独自ファイルに依存するコードがあります。

| パッチ | 件数 | 確認する変更と回帰試験 |
| --- | ---: | --- |
| [002 CLI・モデル選択](002-cli-and-models.patch) | 13 | `cli.py` の起動、`/model`、モデル名・推論強度、Terra の日付付き候補とネイティブ圧縮、API と外部 CLI の分岐、音声モデル。`test_aidiy_model_catalog.py`、`test_model_effort_wire.py`、`test_cli_passthrough.py` |
| [003 共有認証](003-shared-auth.patch) | 10 | Codex・Grok の共有ログイン、API の接続先と認証、資格情報の読み込み元。`test_shared_oauth.py`、`test_grok_oauth_rename.py` |
| [004 設定・A保護](004-secrets-and-redaction.patch) | 12 | 共通 JSON の利用、環境変数へのフォールバック防止、主応答・補助モデルの送信前の伏せ字。`test_aidiy_credentials.py` |
| [005 会話・TUI](005-session-and-tui.patch) | 12 | ローカルの会話保存、復元失敗時の元履歴保持、進捗・JSONL、端末入力、コンパクト版の見出し。`test_cli_offline.py`、`test_prompt_enter.py` |
| [006 MCP](006-mcp.patch) | 7 | 共通設定と利用者設定の優先順、ツール許可、同じローカル接続先での接続拒否、stdio の起点。`test_mcp_roundtrip.py` |
| [007 製品名・版・既定人格](007-identity-and-version.patch) | 10 | `SOUL.md`、プロンプト、バナー、管理 CLI、ACP。`test_upstream_selective.py` と本検証の既定人格照合 |
| [008 CLI の配布範囲](008-cli-distribution.patch) | 12 | 資産の基点、`cmd_chat()`、管理コマンドの版表示、Web・デスクトップ・自己更新の除外。`test_cli_distribution.py` |
| [009 端末・承認](009-terminal-and-approval.patch) | 6 | Windows の UTF-16 長、シェルの承認、Codex 呼び出し時の権限。`test_upstream_selective.py`、`test_yolo_deletion.py` |
| [010 通信サイズ](010-transport-limits.patch) | 23 | HTTP・WebSocket・制御ソケットの対象箇所を20 MiBに統一。`test_transport_body_limits.py`、`node-body-limits.test.mjs` |
| [011 配布テキスト](011-text-normalization.patch) | 71 | 行末空白・末尾改行の整理と、Markdown の改行・YAML の値を保つ表記。次版で同じ整形が必要かは原文を見て判断する |

たとえば006では、本家の `tools/mcp/manager.py` が [refused_local_servers()](../hermes_cli/aidiy_mcp.py) を呼ぶようになります。設定の取り込みは [transport.py](../tools/mcp/transport.py)、停止と再接続の試験は [test_mcp_roundtrip.py](../checks/test_mcp_roundtrip.py) です。新規の AiDiy ファイルはパッチから復元できないため、[引き継ぐファイル](../再移植の進め方.md#引き継ぐファイル)も確認します。

## 001 旧版の再試行処理

[001 再試行の待ち時間](001-shared-retry-delay.patch) は AiDiy の `b2818da31ca14ec80ec321356f26cd709d7b44f6` → `7110a05368a40b1a785a2be213384aea2b8da0f8` の3ファイル分です。旧版の `core/credential_pool.py` は分割済みです。

現行実装では、[会話側の extract_api_error_context()](../core/agent_runtime_helpers.py) と[認証側の _normalize_error_context()](../core/credential_pool_errors.py) が同じ [reset_delay_from_message()](../core/retry_utils.py) を使います。[credential_pool/__init__.py](../core/credential_pool/__init__.py) は再公開の入口です。本家にある処理を重ねず、`test_upstream_selective.py` の `test_reset_hints_and_precedence` で秒・ミリ秒・時間と分・複数の指示の優先順を照合します。

## パッチを更新するとき

1. 比較元をタグとコミットで固定します。次版で移動したファイルは、呼び出し元と実装先を確認して対応付けます。
2. リポジトリ外の空の作業フォルダで、`a/` に本家原本、`b/` に移植後の対応ファイルを**どちらも本家の相対パスで**用意します。1ファイルは1組にだけ含め、テキストの改行を LF にそろえます。利用者設定・認証情報・実行履歴は含めません。
3. その作業フォルダで次のコマンドを実行します。`--output` で Git の出力を直接保存します。差分ありの終了コードは `1`、差分なしは `0` です。

```powershell
git -c core.autocrlf=false diff --no-index --no-ext-diff --no-textconv --no-color --no-prefix --full-index --no-renames --output=sample.patch -- a b
git apply --stat sample.patch
```

4. 新しい差分を確認し、該当パッチ、`verify.py` の基準と件数、この表をそろえます。`.gitattributes` でパッチだけ LF に固定しています。差分の文脈を示す空白や削除行の末尾空白をエディタで一括削除しないでください。
5. 本家原本と現行ソースの両方向で照合し、関連する動作試験を行います。001は元の AiDiy 履歴を使うため、次版の差分で上書きしません。
