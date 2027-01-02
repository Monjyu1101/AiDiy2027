# Gemini CLI 再移植パッチ例

[上流 v0.76.0-nightly.20261230.g4b0312ccb](https://github.com/google-gemini/gemini-cli/releases/tag/v0.76.0-nightly.20261230.g4b0312ccb) の実コミット `00d49bae856eb7a2d3b722ec0830fce3f00dac5c` から、AiDiy 表示版 `0.76.0 (2026.12.31) + AiDiy` のソースを再現する差分です。次の版に移すときは [再移植の進め方](../再移植の進め方.md#次の上流版に移す) を先に確認してください。

## 何を変更するか

パッチ内のパスは上流 Gemini CLI のルート基準です。番号は適用順です。各段階のビルドには後続パッチの実装も必要です。

| 修正サンプル | ソースで確認する内容 |
| --- | --- |
| [001 CLI 用ビルド](001-cli-only-build.patch) | `package.json`、lockfile、Docker、バンドル、クリーンアップ。`scripts/build.js` で Core → DevTools → テスト補助 → CLI の順にビルドする。 |
| [002 経路・保護](002-aidiy-routing-security-modules.patch) | Core の `aidiy/routes.ts`・`security.ts` とテスト。専用モデル一覧、認証、保存、ローカル MCP、A保護を実装する。 |
| [003 CLI への組み込み](003-cli-integration.patch) | `index.ts`、`gemini.tsx`、`modelSelection.ts`、対話画面と Core を接続。起動直後のコマンド、別経路への再起動、入力拒否、送信前の伏字を確認する。 |
| [004 起動・導入](004-aidiy-gemini-launcher.patch) | `aidiy_gemini`、Windows・POSIX のランチャー、単独 setup / cleanup、テスト、アイコン。`_setup.py` の `PIN` もここに含む。 |
| [005 Pi・ツール連携](005-aidiy-engine-integration.patch) | `providerGenerator.ts` と `aidiy/pi-runtime.mjs`、トークン上限、モデル切替・MCP・A保護のテスト。Pi の `tools` と `additional_tools`、Google API と MCP に送る数値版を模擬通信で確認する。 |
| [006 Windows 同期・表示](006-windows-sync-and-display-version.patch) | 貢献ガイドの通常ファイル化、長い SVG 名の短縮、ロゴ、入力表示、`aidiyDisplayVersion.ts` と `/about`。Core の `version.ts` と Clearcut の版番号には数値部分を使う。 |
| [007 認証・権限・更新](007-launch-approval-and-updates.patch) | `config.ts`、`settings.ts`、`auth.ts`、`oauth2.ts`。組織の制約、IDE の信頼変更、YOLO、読み取り専用、MCP、更新停止とログイン案内。`--version` の呼び出しも確認する。 |

## 現行ソースとの照合

AiDiy の Git 作業ツリーで Python 3.10 以降と Git を使います。[verify.py](verify.py) はネットワーク取得、セットアップ、ランチャー登録を行いません。

```sh
python -X utf8 command_gemini/再移植パッチ例/verify.py
```

引数なしでは版番号・`PIN`・説明書を確認し、現行ソースに対して 007 → 001 の順に `git apply --reverse --check` を実行します。パッチに含まれない部分の変更やファイルの追加も検出するには、次の全件照合を使います。

### 全件照合とソースの書き出し

次は AiDiy ルートで実行する PowerShell 7 の例です。初回の `git clone` だけが上流から取得します。タグのあるローカルリポジトリを持っている場合は `$up` にそのパスを設定して取得を省けます。

```powershell
$work = Join-Path ([IO.Path]::GetTempPath()) ("gemini-port-" + [guid]::NewGuid().ToString("N"))
$up = Join-Path $work "base.git"
$testRoot = Join-Path $work "検証"
$source = Join-Path $testRoot "command_gemini"
$verify = "command_gemini/再移植パッチ例/verify.py"
$tag = "v0.76.0-nightly.20261230.g4b0312ccb"
git clone --bare --depth 1 --branch $tag https://github.com/google-gemini/gemini-cli.git $up
if ($LASTEXITCODE) { throw "上流の取得に失敗しました" }
python -X utf8 $verify --upstream $up --export $source
if ($LASTEXITCODE) { throw "再移植の照合に失敗しました" }
```

`--upstream` だけでも全件照合できます。`--export` は照合後に両リポジトリの外にある新規フォルダへ展開します。出力に `.git`、個人設定、依存物、AiDiy の保守文書・パッチ例は含みません。続いて [クリーンビルドと起動確認](../再移植の進め方.md#クリーンビルドと起動確認) を実施します。

1. タグが指すコミットと `_setup.py` の `PIN` を比較し、上流のオブジェクトを読み取り専用で参照します。Git の書き込み先は一時リポジトリです。
2. [Google OAuth の固定値](../再移植の進め方.md#google-oauth-のクライアント設定) 2 件を一時インデックスでコメントに置き換えます。さらに、環境変数保護と Sandbox の試験に含まれるキー形式の固定文字列を、同じ形式の合成文字列を組み立てる式に置き換えます。**007 は OAuth 処理済みの基準に対する差分です。** 試験用固定文字列の置換自体は 005 に記録せず、基準の正規化として行います。削除行にも元の文字列を載せず、再生成時にも元の値の残存を検査します。上流の宣言や試験データの構成が変わった場合は照合を停止し、置換方法を見直します。
3. 001 → 007 を適用し、[軽量化除外一覧](軽量化除外一覧.txt) の完全一致パスだけを外します。Windows でも旧 SVG 名やリンクを展開せずに処理できます。
4. 現行の対象ファイルの一覧、内容、実行属性を照合します。追跡ファイルの未ステージの変更と、Git が無視していない新規ファイルも対象です。`AGENTS.md`、`再移植の進め方.md`、このパッチ例フォルダは AiDiy 側で維持します。
5. 除外前の状態から逆適用し、OAuth と試験用キーを処理した基準ファイルの元のオブジェクト参照を一時インデックス内に戻した上で、上流の Git ツリーと一致するか確認します。現基準では上流 3,089 ファイル、除外 449 件、再現後 2,663 ファイルです。件数は追加・改名も反映した結果です。

## 修正後のサンプル再生成

移植済みのソース、各版番号、基準タグと `PIN`、除外一覧を更新してから実行します。`$up` には更新後のタグが必要です。既存のパッチはファイルの所属を決めるために使います。

```powershell
$next = Join-Path $work "新しいパッチ"
python -X utf8 $verify --upstream $up --write-patches $next
if ($LASTEXITCODE) { throw "パッチを更新できませんでした" }
git -c core.autocrlf=false diff --no-index --stat -- "command_gemini/再移植パッチ例/007-launch-approval-and-updates.patch" "$next/007-launch-approval-and-updates.patch"
```

- 新規の移植対象には、同じ生成コマンドに `--assign 003 packages/cli/src/aidiy/example.ts` のように番号と実在する相対パスを追加します。複数指定できます。上流と同じ内容のファイルには指定不要です。
- 生成した 7 本も正方向・逆方向の照合を通してから出力します。出力先が既にある場合は停止します。Windows の改行変換設定による警告を避けるため、上の比較例ではコマンド単位で `core.autocrlf=false` を使います。差分の確認には `git diff --no-index` を使えます。差分ありの終了コードは 1 です。
- 新旧の各差分と秘密情報の非混入を確認し、変更したパッチだけを同名のファイルに反映します。最後に `python -X utf8 $verify --upstream $up` を再実行してください。上流の変更でファイルの分割・廃止や認証方式の変更があった場合は、先にソースと所属を見直します。

AiDiy ルートの `scripts/`、`command_pi/`、Diag、Term、配布用の各ランチャーは上流パッチの範囲外です。接続箇所と別途必要なテストは [ソースの対応表](../再移植の進め方.md#ソースの対応表) を参照してください。
