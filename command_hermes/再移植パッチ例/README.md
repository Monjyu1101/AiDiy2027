# Hermes の再移植パッチ例

[001-shared-retry-delay.patch](001-shared-retry-delay.patch)：会話側と認証のクールダウン側で、再試行までの時間の解析を共通化する。

| 項目 | 内容 |
| --- | --- |
| 元の AiDiy コミット | `7110a05368a40b1a785a2be213384aea2b8da0f8` |
| 適用前の AiDiy コミット | `b2818da31ca14ec80ec321356f26cd709d7b44f6` |
| 検証 | 元の親コミットへの正方向と、元のコミットへの逆方向で適用。対象ファイルがそれぞれ対応するコミットと一致。 |

対象ファイル：

- `core/agent_runtime_helpers.py`
- `core/credential_pool.py`
- `core/retry_utils.py`

パッチは **AiDiy2027 リポジトリのルート基準**です。ルートから確認します。

```sh
git apply --stat "command_hermes/再移植パッチ例/001-shared-retry-delay.patch"
git apply --check "command_hermes/再移植パッチ例/001-shared-retry-delay.patch"
```

現行版に含まれる変更なので、正方向の確認が通らなくても異常ではありません。`git apply --reverse --check` は完全に一致する場合の補助です。将来の本家タグや構成が異なる本家チェックアウトには盲目的に適用せず、変更の意図を読み、同等修正の有無を確認してから必要な箇所だけ移します。セットアップやビルドから自動実行しません。

例を追加するときは、1パッチ1機能を原則とし、元コミット、対象、検証方法を記録します。個人設定や認証情報は含めません。

パッチ例に含まれない認証・モデル選択・MCP・A保護・追加API・CLIパススルーの入口と検証は、[再移植する AiDiy 独自機能](../再移植の進め方.md#再移植する-aidiy-独自機能) を参照してください。
