# Codex の再移植パッチ例

## 0.177.3 の起動時入力

[002-startup-japanese-paste-0.177.3.patch](002-startup-japanese-paste-0.177.3.patch) は本家 [rust-v0.177.3](https://github.com/openai/codex/releases/tag/rust-v0.177.3)（`58a34cdec07973026e933ce8ee6d436df11d22b9`）からの差分。起動時の保留改行とタブを後続の文字へつなぎ、再描画を挟んでも入力途中で送信しない。

対象は `tui/src/` の `startup_draft_input.rs`、`startup_draft_tests.rs`、`bottom_pane/startup.rs`、`bottom_pane/chat_composer.rs` と `bottom_pane/chat_composer/paste_input.rs`。見本の短縮は独立して扱う。

本家の未変更の `codex-rs/` を一時フォルダの `command_codex/` に置き、パッチの絶対パスを使って一時フォルダ直下で検査する。

```powershell
$patch = (Resolve-Path -LiteralPath "command_codex/再移植パッチ例/002-startup-japanese-paste-0.177.3.patch").Path
# 以下は本家ソースを配置した一時フォルダへ移動した後に実行する。
git apply --check $patch
git apply $patch
git apply --reverse --check $patch
```

この版の5ファイルで正方向の適用後に意図した差分と一致し、逆方向の適用後に元の内容に戻ることを確認した。適用先の動作は `startup_draft_preserves_japanese_raw_paste_after_redraw` と `startup_draft_preserves_deferred_paste_newlines_across_handoff` で確認する。既に移植したAiDiy版には重ねて適用しない。

## 過去の通常入力の例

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
