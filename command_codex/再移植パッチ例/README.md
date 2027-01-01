# Codex の再移植パッチ例

## 現行版で使う4本

基準は本家 [rust-v0.180.0](https://github.com/openai/codex/releases/tag/rust-v0.180.0) のコミット `cc8ab2ea5654c15673ca3095fee461c88429a0c3`。未変更の本家ソースに対する機能別の差分です。AiDiy 側には反映済みで、セットアップやビルドからは適用しません。

| パッチ | 移す範囲 | 動作の確認 |
| --- | --- | --- |
| [003 起動中の日本語とコマンドの貼り付け](003-startup-japanese-paste-0.180.0.patch) | `tui/src/startup_draft_input.rs`、`startup_draft_tests.rs`、`bottom_pane/` の入力引継ぎと `chat_composer/slash_input.rs` など6ファイル。再描画や Windows のキー解放を挟んでも改行・タブを保持する。貼り付け中の `/` は引数の一部として残す。 | `startup_draft_preserves_raw_paste_across_slow_windows_redraws`、`startup_draft_lone_ime_enter_still_confirms_after_a_slow_draw`、`startup_draft_keeps_pasted_newlines_across_key_releases`、`startup_draft_preserves_deferred_paste_newlines_across_handoff`、`aidiy_slash_` の2件と `slash_key_completes_selected_slash_command_as_text` |
| [004 Ctrl + Enter の改行](004-ctrl-enter-0.180.0.patch) | `tui/src/keymap.rs`、入力試験、キー設定画面の見本。明示した送信や連続キーの先頭と競合する場合は既定の Ctrl + Enter だけを外す。明示した重複はエラー。 | `modified_enter_inserts_newline_and_plain_enter_submits` と `aidiy_ctrl_enter_` の2件。通常の Enter は送信する。 |
| [005 右クリック貼り付け](005-right-click-paste-0.180.0.patch) | `config/src/types.rs` と試験、`core/config.schema.json`、`tui/src/config_panel/` の表示・操作試験と見本2件。AiDiy Term での二重貼り付けを避けるため既定を `off` に統一する。 | `codex-config` の `right_click_paste_defaults_to_off_and_keeps_explicit_settings` と端末の `right_click_paste`。`unavailable_right_click_paste_remains_editable` で既定の `Off` から ↑、Enter で `On` を保存する。明示した `auto` も確認する。 |
| [006 環境変数からのトークン取得を停止](006-remote-auth-token-env-0.180.0.patch) | `app-server-client/src/remote_addr.rs` と試験、`cli/src/main.rs`、`exec/src/cli.rs`、`cli/tests/queue.rs`。取得前に `--remote-auth-token-env` を拒否し、ヘルプ、エラー判定、キューの試験を合わせる。 | `codex-app-server-client` の `remote_addr::tests::aidiy_` の2件。明示した `--remote` が引き続き使えることも確認する。 |

## 手元のソースを変えずに検査する

AiDiy のルートで Python 3.11 以降と Git を使います。[check_patches.py](check_patches.py) は一時コピーだけを変更します。対象ファイルを Git から取得済みなら通信は不要です。

```powershell
$check = "command_codex/再移植パッチ例/check_patches.py"
python -B -X utf8 $check
# 以下は本家のローカル Git リポジトリを指定する場合。パスは環境に合わせて変更する。
$upstream = "D:/src/codex"
python -B -X utf8 $check --upstream $upstream
python -B -X utf8 $check --upstream $upstream --history
```

- 引数なしでは現行 AiDiy から各差分を外し、再適用して元に戻ることを確認します。4組が対象です。短縮済みの見本は [短名対応表](../../scripts/checks/codex_snapshot_renames.json) で読み替えます。
- `--upstream` は本家の元のコミットへの適用と復元を追加します。適用前後の Git オブジェクト ID も照合します。合計8組です。展開したアーカイブだけでは過去の Git オブジェクトを参照できません。
- `--history` は下表の3組も検査し、合計11組になります。該当する旧コミットを本家と AiDiy の各リポジトリから参照できる場合に使います。浅い取得で履歴が足りない場合は、現行版の検査を先に行います。

### 次の版へ移せるかを調べる

[本家のタグを取得](../再移植の進め方.md#1-安定版のタグとコミットを確定する)したら、検査対象の版を `$next` に設定して実行します。`--no-checkout` で取得した場合も使えます。

```powershell
python -B -X utf8 $check --upstream $upstream --next-version $next
```

まず現行の8組を確認し、次に候補タグの一時コピーに4本をそれぞれ適用して元に戻します。候補で失敗した例があっても残りを確認し、見直しが必要な例をまとめて表示して終了コードを非ゼロにします。候補のファイルは本家の基準版と異なるため、候補では基準版のオブジェクト ID との一致を求めません。適用できても、実装・設定の意味と動作の確認が必要です。

**1本だけ手動で調べる場合**は、対象版を展開した専用の作業フォルダを `$checkout` に指定します。本家直下には `codex-rs/` があるため、差分の `a/command_codex/` または `b/command_codex/` を `-p2` で取り除きます。次の例は検査のみです。

```powershell
$checkout = "D:/src/codex-next"
$patch = (Resolve-Path -LiteralPath "command_codex/再移植パッチ例/003-startup-japanese-paste-0.180.0.patch").Path
git -C $checkout apply --stat -p2 $patch
git -C $checkout apply --check -p2 $patch
```

- `command_codex/codex-rs/` を配置した検証用ルートなら `-p2` は不要です。004・005 の見本は本家の元の長いファイル名で収録しています。短縮前に比較します。このフォルダの `.gitattributes` で、Windows でもパッチの改行を LF にそろえます。
- 一致しない場合は変更前後の処理を読み、上流で解消した部分を除きます。起動中と通常の入力、設定の未指定と明示指定を分けて試します。試験は [再移植の進め方](../再移植の進め方.md#対象テストの入口) を参照してください。
- 更新例は未変更の本家を基準に、機能ごとに実装・テスト・必要な見本だけを集めます。独立の作業ツリーで `git diff --full-index` を使い、対象のタグとコミット、`check_source.py` の `CURRENT` と `check_patches.py` の `SAMPLES`、この表を合わせて更新します。認証情報や個人設定は含めません。

### 本家に4本だけを適用して試験する

本家の同じタグを2か所に展開し、一方は比較用に保ちます。`$checkout` にはパッチ適用用の未変更のコピーを指定します。AiDiy ルートで次のコマンドを実行します。4本の対象は重複しない合計21ファイルです。

```powershell
$samples = @(Get-ChildItem -LiteralPath "command_codex/再移植パッチ例" -File -Filter "*-0.180.0.patch" |
    Sort-Object Name | ForEach-Object FullName)
if ($samples.Count -ne 4) { throw "パッチの版と本数を確認してください" }
git -C $checkout apply --check --whitespace=error-all -p2 @samples
if ($LASTEXITCODE) { throw "本家の版と適用先を確認してください" }
git -C $checkout apply --whitespace=error-all -p2 @samples
if ($LASTEXITCODE) { throw "適用に失敗しました" }
git -C $checkout apply --reverse --check --whitespace=error-all -p2 @samples
```

- 両方の `codex-rs/Cargo.lock` で取得元のない182件の版を `0.180.0` にそろえます。Windows でシンボリックリンクを使えないときは `vendor/bubblewrap/LICENSE` に `COPYING` の内容を使います。[統合手順](../再移植の進め方.md#3-ソースと独自差分を統合する)に従い、コンパイルの出力先はツリー別にします。
- [対象テスト](../再移植の進め方.md#対象テストの入口)のうち、各例の表にある試験を選びます。006 は `cargo test @cargoArgs -p codex-cli --test queue` でも検査します。ディレクトリを移動する際は、`command_codex/codex-rs` を `$checkout/codex-rs` に読み替えます。
- **本家の起動画面見本**も比較します。`startup_draft::layout::tests::owned_startup_keeps_the_live_bottom_geometry` は48列の画面を描いてから、版番号を `<VERSION>` に置換します。本家 `0.180.0` の `tui/src/snapshots/codex_tui__startup_draft__layout__tests__owned_startup_layout.snap` では、見出し行が置換後に52文字、実測は50文字です。パッチなしでも同じ行の末尾に空白が2文字余ります。
- この差だけなら、試験用コピーで当該行の末尾の空白だけを2文字減らして再実行し、検査後に戻します。文字・字下げ・カーソル位置・他の行が異なる場合は別の原因を調べます。見本の一括更新は行いません。現行の AiDiy は `startup_draft_layout_tests.rs` で各行の末尾の余白を除き、専用の見本と比較します。

### 005 の設定画面とキー操作を照合する

`tui/src/config_panel/render.rs` の順序は `Auto`・`On`・`Off` です。初期選択を `Auto` から `Off` に変えると、`On` を選ぶキーは ↓ から ↑ に変わります。`config_panel_tests.rs` では `RightClickPaste::On` の保存を検査する行まで含めます。見本の短縮名を指定するために AiDiy 側だけで使用している `insta::with_settings!` は、パッチの文脈から除きます。初期表示の見本が一致しても、Enter の後の保存値まで検査してください。

### 003 の修正サンプルを作り直す

本家を専用のフォルダにチェックアウトし、起動時とコマンド入力時の貼り付け処理、対応する試験だけを移します。現行の 003 を再現する場合は、`rust-v0.180.0` の未変更の作業ツリーで上記の検査後に `git -C $checkout apply -p2 $patch` を実行します。次の版では移植先のタグに切り替えてから、以下のファイル名と差分を見直します。`HEAD` は各回の修正前の本家コミットです。

```powershell
$paths = @(
    "codex-rs/tui/src/bottom_pane/chat_composer.rs",
    "codex-rs/tui/src/bottom_pane/chat_composer/paste_input.rs",
    "codex-rs/tui/src/bottom_pane/chat_composer/slash_input.rs",
    "codex-rs/tui/src/bottom_pane/startup.rs",
    "codex-rs/tui/src/startup_draft_input.rs",
    "codex-rs/tui/src/startup_draft_tests.rs"
)
$out = Join-Path ([IO.Path]::GetTempPath()) ("003-" + [guid]::NewGuid().ToString() + ".patch")
git -C $checkout diff --check HEAD -- @paths
if ($LASTEXITCODE) { throw "差分の空白や競合を確認してください" }
git -C $checkout -c diff.suppressBlankEmpty=true diff --full-index --no-ext-diff --no-textconv --no-color -U3 `
    --src-prefix=a/command_codex/ --dst-prefix=b/command_codex/ --output=$out HEAD -- @paths
if ($LASTEXITCODE -or !(Get-Item -LiteralPath $out).Length) { throw "差分を出力できませんでした" }
git -C $checkout apply --reverse --check --whitespace=error-all -p2 $out
if ($LASTEXITCODE) { throw "生成した差分を取り外せません" }
Write-Output $out
```

`--output` を使うと、シェルの文字コードや改行変換を通さずに保存できます。同じファイル内の版表示や見本の短縮名など、別の修正が混ざっていないことをレビューします。未変更の本家への正方向の検査、対象テスト、AiDiy 側からの逆方向の検査まで済ませてから採用します。

## 旧版の修正を調べるとき

| 例 | 検査に使う版 | 0.180.0 での扱い |
| --- | --- | --- |
| [001 通常入力の複数行貼り付け](001-multiline-paste.patch) | AiDiy `777aee6ff4e247706676b0725ea642a29a88aef2` → `fe14e5a9d1bddff46e0b2298fd9cc6c7e7ce9130` の6ファイル。適用結果と復元結果を元の履歴と照合する。 | 本家に同等の処理がある。`paste_burst.rs` と `tui/src/bottom_pane/chat_composer/reconnect.rs` は本家と同じ。通常入力は `paste_burst_tabs_preserve_multiline_draft` などで確認する。 |
| [002 起動時の日本語入力](002-startup-japanese-paste-0.177.3.patch) | [本家 rust-v0.177.3](https://github.com/openai/codex/releases/tag/rust-v0.177.3) `58a34cdec07973026e933ce8ee6d436df11d22b9` への適用と AiDiy `2d04c77dd5076e78506508f6b0845d3601ccf33d` からの取り外し。各5ファイル。 | 入力欄の実装が変わり、そのまま適用できない。Windows のキー解放も扱う 003 を参照する。 |

006 で扱うリモート接続以外の認証、モデル切替、履歴の再開・分岐、MCP、A保護、追加 API、外部 CLI は [独自機能と検証手順](../再移植の進め方.md#再移植する-aidiy-独自機能) と [変更箇所の一覧](../変更点と最新版再移行要点.md#変更点の一覧) で確認します。
