# Pi の再移植パッチ例

[再移植の進め方](../再移植の進め方.md) のうち、**本家の既存ファイルに加えた変更**を確認するための見本です。セットアップでは適用しません。

| 番号 | 適用前 | 適用後 | パスの起点 |
| --- | --- | --- | --- |
| 002〜008 | [Pi v1.12.0](https://github.com/earendil-works/pi/tree/145f6b3a1f9239e82e587ad60a17290227ae1b55) | 同梱 `1.12.0 (2026.12.31) + AiDiy` の該当ファイル | 本家 Pi のルート（AiDiy 内では `command_pi/` 相当） |
| 001 | 旧 AiDiy の親コミット | ツール中止修正を入れた旧 AiDiy | AiDiy2027 のルート |

**002〜008 の変更は現行版に反映済みです。001 の中止処理は本家に含まれています。** 作業中のソースに一括適用・逆適用しないでください。

## 最初に検証する

AiDiy2027 ルートから Python と Git で実行します。Node.js、認証、ネットワークは不要です。

```powershell
python -B -X utf8 command_pi/再移植パッチ例/verify.py
```

[verify.py](verify.py) は `coding-agent` の版と、パッチから参照する追加・改名ファイルの有無を確認します。次に現行の対象ファイルを一時フォルダに複製し、逆適用 → 正適用の順に往復します。各段階で `index` 行の完全な Git blob ID とファイル全体を照合します。テキストの CRLF は LF にそろえます。004 の 2 ファイルだけは本家専用の Google クライアント ID とシークレットを空文字に置き換えてから基準の blob を計算します。手元の作業ツリーと Git のステージは変更しません。

本家の実ファイルから検証する場合は、[手引き](../再移植の進め方.md) で用意した `$piRef`（タグを保持するローカル Git リポジトリ）を指定します。`--history` は AiDiy の旧コミットがある場合だけ追加します。

```powershell
python -B -X utf8 command_pi/再移植パッチ例/verify.py --upstream "$piRef" --history
```

- `--upstream` はタグのコミットを照合し、本家の Git オブジェクトから正適用 → 逆適用します。チェックアウト中のブランチや未コミット変更は本家の入力に使いません。本家と同一のファイル、空白調整だけの文書、移動した fixture も照合します。
- `--history` は 001 のみ元の AiDiy 履歴から追加検証します。履歴が浅い場合はこのオプションを外せます。
- `NG` が出た場合は対象のパス・元の版・変更の意図を確認します。前後の行だけが一致しても、ファイルの別の場所に差分があれば検出します。パッチを作り直す前に意図しない変更を調べてください。

## 現行版の差分

本家と共通のファイルのうち、5,009 件は内容が同じです。差がある 71 件を「以下の 63 件」「AiDiy の入口文書 3 件」「空白調整 5 件」に分けています。各ファイルは 1 本だけに含め、複数機能が集まる `interactive-mode.ts` は 006 にまとめています。

| 差分 | 件数 | 着目点 | 一緒に確認するソース・試験 |
| --- | ---: | --- | --- |
| [002-workspace](002-workspace.patch) | 8 | MIT 表示、Git hooks の除外、`ignore` 依存、両ロック、型検査、fixture 参照 | [セットアップ](../_setup.py)・[構成の試験](../scripts/aidiy-layout.test.mjs) |
| [003-grok-and-api](003-grok-and-api.patch) | 15 | `xai` と `grok` の対応、カタログ展開、OAuth の読込、Responses、リクエスト容量超過判定 | [Grok 接続](../aidiy/aidiy-grok.test.ts)・[容量超過](../scripts/aidiy-upstream-1.8.test.mjs) |
| [004-auth-and-payload](004-auth-and-payload.patch) | 8 | Google 固定値の除去と[共通設定の遅延読込](../packages/ai/src/utils/aidiy-google-client.ts)、Roam の `xai` と同梱 Grok の対応、認証元の限定、保存認証の移行抑止、拡張の変換後に送信コピーを保護 | [認証方針](../packages/coding-agent/src/core/aidiy-auth-policy.ts)・[A保護](../packages/coding-agent/src/core/aidiy-security.ts) |
| [005-cli-and-update](005-cli-and-update.patch) | 7 | `--agent-dir`、ヘルプ、表示版、本体の自己更新と通知の抑止 | [起動入口](../aidiy/aidiy_pi.ts)・[自己更新の試験](../scripts/aidiy-self-update.test.mjs) |
| [006-model-and-interactive](006-model-and-interactive.patch) | 10 | 一覧と選択順、思考レベル、端末幅に合わせたロゴと版表示、フッター、ログイン抑止、再開時の権限 | [モデル順](../packages/coding-agent/src/core/aidiy-model-order.ts)・[思考レベルの経路](../packages/coding-agent/src/core/aidiy-effort-routes.ts)・[再開の試験](../scripts/aidiy-upstream-1.12.test.mjs) |
| [007-node-search](007-node-search.patch) | 4 | `find`、`grep`、ファイル名補完、TUI の検索関数の公開 | [ファイル走査](../packages/tui/src/file-search.ts)・[本文検索](../packages/coding-agent/src/utils/node-grep.ts)・[検索の試験](../scripts/aidiy-node-search.test.mjs) |
| [008-terminal-and-input](008-terminal-and-input.patch) | 11 | 改行・追加入力、端末応答の分割受信、同期描画と Windows IME | [入力](../aidiy/aidiy-prompt-keys.test.ts)・[端末応答](../scripts/aidiy-stdin-replies.test.mjs)・[カーソル](../scripts/aidiy-ime-cursor.test.mjs) |

**パッチだけでは起動環境は揃いません。** [同梱範囲](../再移植の進め方.md#同梱範囲を決める) に従って `aidiy/`、追加ファイル、改名・除外、AiDiy 共通処理を扱います。たとえば 007 は 002 の `ignore` 依存と、上表の走査・検索実装を使います。独自実装の動作は [機能別の確認](../再移植の進め方.md#再移植する-aidiy-独自機能) と回帰試験で確かめます。

## 004 を元ソースから再作成する例

AiDiy2027 ルートで実行します。`$piRef` は本家タグを取得したローカルリポジトリです。通常の `git diff` では削除行にも本家の固定値が残るため、004 には [verify.py](verify.py) の専用手順を使います。

```powershell
$sample = "command_pi/再移植パッチ例/004-auth-and-payload.patch"
$out = Join-Path ([IO.Path]::GetTempPath()) ("pi-auth-" + [guid]::NewGuid() + ".patch")
python -B -X utf8 command_pi/再移植パッチ例/verify.py --upstream "$piRef" --write-auth-sample "$out"
if ($LASTEXITCODE) { throw "認証の差分を確認してください" }
(Get-FileHash -LiteralPath $sample).Hash -eq (Get-FileHash -LiteralPath $out).Hash
```

同じ基準とソースでは `True` になります。`baseline()` はタグのコミットを基に、`client-identity.ts` と Roam の `shared/providers.ts` にある `clientId`・`clientSecret` の宣言を確認して空文字にします。処理済みの基準で一時 Git の差分を作り、正逆の検証を終えたものだけを新規ファイルに書きます。未処理の本家には 004 を直接適用できません。上流の宣言が変わったら固定値を出力せず、対象と置換方法を見直します。

新しい基準を採用したら、[verify.py](verify.py) の `TAG`・`COMMIT` とファイルの区分、`SAMPLES`・`SUPPORT`、上表と手引きの対応をそろえます。Git の完全な blob ID と LF を維持し、個人設定・認証情報・実行時データを含めません。登録していないパッチや重複した対象は通常の検証で検出できます。パッチに含まれない本家ファイルの変更は `--upstream` で確認してください。

## 履歴用の 001

[001-tool-call-abort.patch](001-tool-call-abort.patch) は旧 AiDiy の `command_pi/packages/agent/src/agent-loop.ts` に対する修正です。親 `14ab6219c426daf45eb8d7ffb329e2cb5f0bfeb4` から `b2818da31ca14ec80ec321356f26cd709d7b44f6` への変更をそのまま残しています。

現行の [agent-loop.ts](../packages/agent/src/agent-loop.ts) は [本家 v1.12.0 の同ファイル](https://github.com/earendil-works/pi/blob/145f6b3a1f9239e82e587ad60a17290227ae1b55/packages/agent/src/agent-loop.ts) と同一です。逆適用の事前確認が通る場合でも、逆適用すれば本家の中止処理を取り除いてしまいます。今後は [中止処理の回帰試験](../scripts/aidiy-upstream-november.test.mjs) で、逐次・並列とも、中止後に残りの準備や実行をせず、要求した各ツールの結果が記録されることを確認します。
