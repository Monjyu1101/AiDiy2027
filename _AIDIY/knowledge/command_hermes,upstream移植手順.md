# Hermes の上流移植記録

今後の手順・独自機能の確認箇所は [再移植の進め方.md](../../command_hermes/再移植の進め方.md) と [再移植パッチ例](../../command_hermes/再移植パッチ例/README.md) を参照してください。このナレッジには過去の採否・検証記録のみを残します。

## v0.23.6 までの選択取り込み（2026-12-08）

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

回帰テストは `command_hermes/checks/test_upstream_selective.py`。
Windows の長文分岐はモックと Linux 上の Bash で検証する。Windows 実機と有料 API は未検証。
