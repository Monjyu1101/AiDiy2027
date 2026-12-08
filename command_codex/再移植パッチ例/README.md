# Codex の再移植パッチ例

[001-multiline-paste.patch](001-multiline-paste.patch)：日本語などの複数行を通常の入力欄へ貼り付けても、途中の改行で送信しない。起動時入力は別経路なので別途検証する。

| 項目 | 内容 |
| --- | --- |
| 元の AiDiy コミット | `fe14e5a9d1bddff46e0b2298fd9cc6c7e7ce9130` |
| 適用前の AiDiy コミット | `777aee6ff4e247706676b0725ea642a29a88aef2` |
| 検証 | 元の親コミットへの正方向と、元のコミットへの逆方向で適用。対象ファイルがそれぞれ対応するコミットと一致。 |

対象ファイル：

- `codex-rs/tui/src/bottom_pane/chat_composer.rs`
- `codex-rs/tui/src/bottom_pane/chat_composer/paste_input.rs`
- `codex-rs/tui/src/bottom_pane/chat_composer/paste_tests.rs`
- `codex-rs/tui/src/bottom_pane/chat_composer/reconnect.rs`
- `codex-rs/tui/src/bottom_pane/chat_composer_enter_tests.rs`
- `codex-rs/tui/src/bottom_pane/paste_burst.rs`

パッチは **AiDiy2027 リポジトリのルート基準**です。ルートから確認します。

```sh
git apply --stat "command_codex/再移植パッチ例/001-multiline-paste.patch"
git apply --check "command_codex/再移植パッチ例/001-multiline-paste.patch"
```

現行版に含まれる変更なので、正方向の確認が通らなくても異常ではありません。`git apply --reverse --check` は完全に一致する場合の補助です。将来の本家タグや構成が異なる本家チェックアウトには盲目的に適用せず、変更の意図を読み、同等修正の有無を確認してから必要な箇所だけ移します。セットアップやビルドから自動実行しません。

例を追加するときは、1パッチ1機能を原則とし、元コミット、対象、検証方法を記録します。個人設定や認証情報は含めません。

パッチ例に含まれない認証・モデル選択・MCP・A保護・追加API・CLIパススルーの入口と検証は、[再移植する AiDiy 独自機能](../再移植の進め方.md#再移植する-aidiy-独自機能) を参照してください。
