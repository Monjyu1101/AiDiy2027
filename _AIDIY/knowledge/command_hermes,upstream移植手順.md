# Hermes の上流移植記録

今後の手順・独自機能の確認箇所は [再移植の進め方.md](../../command_hermes/再移植の進め方.md) と [再移植パッチ例](../../command_hermes/再移植パッチ例/README.md) を参照してください。ここでは版ごとの採否と、再移植時に見落としやすい相違点を整理します。

## 現行の基準 v1.1.2

[本家の安定版 v1.1.2](https://github.com/NousResearch/hermes-agent/releases/tag/v1.1.2)（[`d8778557`](https://github.com/NousResearch/hermes-agent/tree/d8778557d325ba4ad5c7da02ec9717c7e7b72e66)）を CLI の土台とする。本家の当該タグでは `pyproject.toml` が `1.0.6` のため、比較元はタグとコミットで確定する。AiDiy のパッケージ版は `1.1.2`。配布情報は `install-stamp.json`、起動時の表示は `hermes_cli/__init__.py` の `AIDIY_DISPLAY_VERSION` で、両方を `1.1.2 (2026.12.31) + AiDiy` にそろえる。

[002〜011 の修正サンプル](../../command_hermes/再移植パッチ例/README.md#現行版の修正サンプル) は本家の既存ファイルに対する差分。[AiDiy 独自のファイル](../../command_hermes/再移植の進め方.md#引き継ぐファイル) は別に引き継ぐ。

| 対象 | 現行実装での扱い |
|---|---|
| Python CLI | 会話・ツール・再試行・推論強度・ターミナル・プラグインを新版の構成へ更新。`core/`、`base/` と既存の起動コマンドを維持する。 |
| 履歴 | `hermes_cli/aidiy_session_store.py` から本家の `persistence/` を利用。会話を再開する場合は前回の区分とモデル名を読み、認証は再取得する。 |
| 再試行 | 旧001の共通化は本家に含まれる。会話側は `core/agent_runtime_helpers.py`、認証側の実装は `core/credential_pool_errors.py`。どちらも `core/retry_utils.py` を参照する。 |
| MCP | `hermes_cli/aidiy_mcp.py` で共通設定と利用者設定を統合。ツール単位の許可、同一ローカル接続先の停止時と再接続を確認する。stdio サーバーと任意カタログは別経路。 |
| 認証・権限 | AiDiy の共通 JSON、Codex・Grok の共有ログイン、A保護、読取専用、CLI 委譲を維持する。上流の Google OAuth クライアントは使用しない。 |
| 配布範囲 | CLI は単独起動とする。常駐ゲートウェイを要求する起動経路、Web・デスクトップ・Node TUI、本家からの自己更新は対象外。 |

## 旧版 v0.23.6 までの選択取り込み（2026-12-08）

本家の安定版 [v0.23.6](https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.6)
（`a6d60eda`）までの差分を選択反映し、起動時と `--version` は `0.23.6+aidiy` と表示する。
ソースの土台・パッケージ版・通信上の版は v0.21.0（本家タグ `v2026.8.31`、`29112be`）のまま。
本家の版刻印・自己更新機構は取り込まない。

| 対象 | 採否 |
|---|---|
| 再試行の待ち時間 | 上流 `agent/retry_utils.py` の考え方を移植。会話側と認証プール側で同じパーサーを使い、構造化されたリセット時刻を優先する。 |
| Windows Git Bash | 上流 `terminal_backends/local.py` の長文対策を移植。長文だけ一時ファイルを使い、標準入力と終了コードを維持する。起動失敗・待機終了時にもファイルを片付ける。既存の Windows 終了処理は上流と同等のため変更しない。 |
| セッション復元 | 作業フォルダ復元と会話保存は既存実装を維持。対象の履歴読込に失敗したとき、元のセッション ID と会話を保持するよう AiDiy 側で修正した。 |
| Web・デスクトップ・MCP の全面再編 | 見送り。AiDiy の CLI 専用構成、モデル選択、共有認証、外部 CLI 委譲、A保護、既存 MCP と stdio を維持する。 |

この版で取り込んだ修正の回帰試験は [test_upstream_selective.py](../../command_hermes/checks/test_upstream_selective.py)。次回は [現行版の検証手順](../../command_hermes/再移植の進め方.md#移植結果を検証する) を使う。
