# command_pi（aidiy_pi）AiDiy 連携

APIキーは `_config/AiDiy_key.json` のみから取得し、環境変数・`.env`・別の保存APIキーへのフォールバックや、キーの環境変数への書き出しを行わない。OAuthは各CLIの共有ログインを使用する。 AiDiy起動時は組込みプロバイダの環境認証と `models.json` の認証上書きを無効にし、Diagから登録する区分を使う。`--api-key` は受け付けない。

> 文書: `command_pi,AiDiy連携.md` | 実装: `command_pi/aidiy/`、`command_pi/_setup.py`、`command_pi/_cleanup.py`

## このメモを使う場面

- `aidiy_pi` のモデル一覧・キー・OAuth・MCP・初期モデルの動きを確認、変更するとき
- `command_pi` の setup / cleanup、起動コマンド、アイコンを変更するとき
- AIコア / Tools の Code 実行、Diag の CLI 起動・テストで `aidiy_pi` を扱うとき
- upstream の Pi（earendil-works/pi、MIT）を新しい版へ差し替えるとき

## 位置づけ

`command_pi` は MIT ライセンスの AI エージェントハーネス Pi を同梱したものです。`aidiy_hermes` と同じく常駐しない Code CLI で、AiDiy では「Hermes と同じように使える」ことを基準にします。

- Pi 本体（`packages/`・`apps/` など upstream 由来）はできるだけ変更しない。AiDiy 独自の処理は `command_pi/aidiy/` に置く。
- upstream 由来ランタイムの主な AiDiy 差分は、起動画面のロゴ（`packages/coding-agent/src/modes/interactive/components/pi-logo.ts` に AiDiy-Pi ロゴを追加、`interactive-mode.ts` と `first-time-setup.ts` から使用）、検索・補完の Node.js 化と本体自己更新の無効化（後述）、test フォルダの削除に伴う `package.json` / `package-lock.json` のワークスペース登録の削除。
- 起動ロゴは2行のまま、AiDiy部分をHermesと同じ黄金色 `#FFD700` に揃える。yはCodexと同じく裾を左へ曲げた小文字風にし、高さは増やさない。文字版の代替表示もAiDiy部分を黄金色にする。ハイフンはグレー、Piマークは元の配色を維持する。
- Discord / Slack、オフラインCode（Navi用Codeを含む）、Navi自身の案内／再評価、次入力予測で Hermes / Pi を選択できる。外部 Code CLI のモデル区分も共通化し、Piからは既存CodeAIの実行基盤へ委譲する。Navi・予測では外部CLIへの委譲を除外する。

## 同梱版と更新範囲

現行実装では [本家 Pi v1.12.0](https://github.com/earendil-works/pi/releases/tag/v1.12.0)（2026-12-25、`145f6b3a1f9239e82e587ad60a17290227ae1b55`）のソースと依存を使用する。
`aidiy_pi --version` と対話画面の表示は `1.12.0 (2026.12.31) + AiDiy`。`packages/coding-agent/package.json` の版から生成する。
旧版 `1.8.0+aidiy` は 1.5.2 系への選択移植だった。今後は v1.12.0 を本家との差分の起点にする。

- 本家の[変更履歴](../../command_pi/packages/coding-agent/CHANGELOG.md)にある長い会話・入力の描画改善、Bash の実行時間表示の修正、`semver` 7.8.6、MCP の新旧プロトコル対応を含む。
- 対話画面の `@` 補完では入力のきっかけに使った `@` を外す。実ファイル名の先頭にある `@` や全角スペースは保持し、`grep` / `find` でも指定した綴りを優先する。
- `--agent-dir <フォルダ>` で設定とセッションの保存先を選ぶ。前回モデルもこのフォルダの `aidiy_model.json` から復元する。対応端末への再開コマンドは `aidiy_pi` を使い、読み取り専用のセッションには `--read-only` を引き継ぐ。
- AiDiy のモデル区分、共有ログイン、A保護、日本語入力、外部 CLI 委譲、Node.js による検索、本体の自己更新無効を維持する。上流本体の `auth login`、`auth logout`、資格情報の表示は使わない。

## 構成

| ファイル | 役割 |
|---|---|
| `command_pi/aidiy/aidiy_pi.ts` | 起動入口。Pi の `main()` に AiDiy 拡張を渡し、初期モデルを決める |
| `command_pi/aidiy/aidiy-mode.ts` | YOLO / read-only の引数処理、読み取り専用プロンプトとツール実行制限 |
| `command_pi/aidiy/aidiy-cli.ts` / `aidiy-cli.py` | 外部CLIのPiプロバイダと共通CodeAIへのJSONLアダプター |
| `command_pi/aidiy/aidiy-providers.ts` | AiDiy 拡張。プロバイダ登録・MCP 登録・最終選択モデルの保存 |
| `command_pi/aidiy/aidiy-auth.ts` | 通信や資格情報の出力を伴わない `auth check` |
| `command_pi/aidiy/aidiy-oauth.ts` | Codex CLI / Grok CLI の共有ログインの読込・更新 |
| `command_pi/aidiy/assets/` | アイコン正本 `AiDiy_pi.svg` / `.png`、Pi ロゴ原本 `upstream/pi-logo.svg` |
| `command_pi/_setup.py` / `_cleanup.py` | 個別の setup / cleanup。全体の `_setup.py` / `_cleanup.py` では Hermes の次（9番）に実行 |

起動は `node --import <source-resolver.ts> command_pi/aidiy/aidiy_pi.ts`（ソース実行、ビルドなし）。ランチャーは `_AIDIY/aidiy_pi/bin/aidiy_pi(.cmd)` と共有の `~/.local/bin/aidiy_pi(.cmd)` に毎回配置します。共有版がまだ無い初回setupでも新規作成します。Windows は共有binとプロジェクト内binをユーザー PATH に登録します。既に開いているCMDには反映されないため、setup後はターミナルを開き直してください。実行したフォルダがそのまま作業フォルダ（プロジェクト）です。

## setup / cleanup

CLI は Node.js 22.19.0 以上で動作する。`apps/roam` は別アプリで、26.15.1 未満の Node.js では npm が `EBADENGINE` を警告することがある。対象パッケージ名を確認し、CLI の導入結果は `npm ci` の終了コード、カタログ検証、`aidiy_pi --version` で判断する。

- setup は `npm ci --ignore-scripts`（Pi の方針どおり lifecycle script を実行しない）→ 同梱固定カタログから `packages/ai/src/providers/data/` を生成・検証（外部カタログ通信なし）→ ランチャー作成 → `--version` で起動確認。
- 依存の再利用時も `check-model-data.ts` で内部データの構造と内容を照合する。不足・不整合の場合だけ同梱カタログから再生成し、再度照合する。正常な `node_modules` は維持し、ランチャーの登録と `--version` による起動確認を行う。
- cleanup はこの配置先が登録したランチャーと PATH 登録を解除し、確認のうえ全階層の `node_modules` と生成モデルデータを削除する。利用者の設定・認証・セッション（`~/.pi/agent`）は削除しない。
- `command_pi` 配下の test フォルダはセルフテストのため削除済み。ルート cleanup の test フォルダ削除はそのまま適用する（保護しない）。

## 検索・補完（外部検索実行ファイル不要）

- 組込み `grep`・`find` と対話画面の `@` ファイル名補完は Node.js 内で処理する。`rg.exe` / `fd.exe` の探索・起動・自動ダウンロードは行わない。起動時の検索ツール導入処理と `utils/tools-manager.ts` も削除している。
- ディレクトリ走査は `packages/tui/src/file-search.ts` を共有する。既存の JavaScript 依存 `ignore` と `minimatch` を使い、隠しファイル、階層別 `.gitignore`、否定規則、`.ignore`、`.git/info/exclude`、標準のグローバル ignore を扱う。`find` / 補完は `.fdignore`、`grep` は `.rgignore` も読む。`.git` 内部は走査しない。Git設定の `core.excludesFile` / `includeIf` による独自のグローバル除外指定は解釈しないため、必要な除外は `.gitignore` / `.ignore` に置く。
- `find` は basename glob、検索起点からの相対パスglob、絶対パスglob、小文字だけのパターンの大文字小文字無視、件数・出力サイズ上限を扱う。検索結果の順序はファイルシステムの列挙順であり、旧fdと一致することは保証しない。
- `grep` は正規表現／固定文字列、大文字小文字無視、glob、行番号、前後文脈、件数・出力サイズ・長い行の制限を扱う。明示的な正のglobはignore規則より優先する。文字列は行単位で検索し、UTF-8・BOM付きUTF-16を読み、NULを含む通常のバイナリデータを除外する。
- 正規表現は **JavaScript RegExp（Unicodeモード）**。ripgrepのRust正規表現との完全互換ではない。例えば先頭の `(?i)` ではなく `ignoreCase: true` を使い、文字そのものを探す場合は `literal: true` を使う。`\w` などのUnicode文字クラスの意味にも差がある。
- grepは `packages/coding-agent/src/utils/node-grep.ts` のNodeワーカースレッドで実行する。外部プロセスは作らず、重い正規表現もキャンセルできる。60秒で打ち切りエラーになる場合は検索パスやパターンを絞る。検索ツールはディレクトリのシンボリックリンクを辿らず、補完だけは循環を検出しつつ辿る。
- この変更は組込み検索・補完が対象。`bash` / `powershell` に直接入力した `rg` / `fd` を代替するものではない。以前ダウンロードされた `~/.pi/agent/bin/rg(.exe)` / `fd(.exe)` は自動削除しない。
- 検証は `command_pi` で `node --import ./packages/coding-agent/src/experimental/source-resolver.ts --test scripts/aidiy-node-search.test.mjs`。外部プロセス起動とfetchを禁止して検索・補完・キャンセルを検査する。通常の依存導入は従来のsetupで実施する。
- upstream更新時は検索ツール2個、共有走査、TUI補完・起動処理、`pi-tui` の `ignore` 依存とlockfileを維持し、検索バイナリの自動ダウンロードを復活させない。

## Pi本体の自己更新は無効

- AiDiy同梱Piは独自修正を含むため、本体の更新はAiDiyのソース更新として管理する。Pi自身による本体更新・最新版確認・更新通知は無効。
- `aidiy_pi update`、`update --self`、`update self`、`update pi`、`update --all`、本体と拡張の同時指定は、管理コマンドの設定読込・通信・更新処理より前に終了コード1で拒否する。`--all` で拡張だけを先に更新することもない。
- `--force`、環境変数 `PI_SELF_UPDATE_COMMAND`、グローバル設定 `selfUpdateCommand` では解除できない。設定ファイル自体は削除・書換えしない。
- `update --extensions`、`update --extension <source>`、`update <拡張source>`、`update --models` は従来どおり使用できる。拡張の自動導入やモデル一覧取得を一括禁止する変更ではない。
- 実装の入口は `packages/coding-agent/src/config.ts` の固定方針 `SELF_UPDATE_ENABLED = false`。`package-manager-cli.ts` の更新対象検査と `utils/version-check.ts` の通信前ガードで適用する。更新用コマンドの解決関数も無効化する。
- upstream更新時はこの固定方針・早期拒否・ヘルプ表示を維持する。更新された上流コードの導入は、AiDiy独自修正を確認してから開発側で行う。
- 検証: `command_pi` で `node --test scripts/aidiy-self-update.test.mjs`。実際の更新は実行せず、実装の引数解析・ハンドラを依存処理から隔離して拒否位置と許可経路を確認し、更新確認関数の通信が0件であることを検査する。モデル定義JSONが未生成でも実行できる。

## モデル一覧・キー・OAuth

- モデル候補は aidiy_diag が生成する `_AIDIY/aidiy_diag/aidiy_pi_models_info.json`。Hermesと同じ区分・順序・標準モデル名を使う（`frontend_diag/diag/モデル情報/pi_info.mjs`）。両者とも `-900k` 別名は表示せず、旧一覧に残っていても除外する。Hermesの900K補正はHermes内部だけの処理で、Piのコンテキスト設定は変更しない。
- 区分名がそのまま Pi のプロバイダ名になる（`openai_oauth` / `google_chat` / `freeai_chat` / `openrt_chat` / `openrt_free` / `openai_chat` / `grok_oauth` / `claude_chat` / `ollama_chat` / `local_chat`）。コンテキスト長などは Pi 組込みのモデル情報を流用し、無いものは控えめな既定値を使う。
- `aidiy_pi auth check --provider openai_oauth --json` または `aidiy_pi auth check --model openai_oauth/gpt-6.2-sol --json` で設定の有無を確認する。終了コードは設定あり 0、未設定 1、指定や設定の異常 2。`ready` は通信の成功やトークンの有効期限を保証しない。外部 CLI の認証は各 CLI で確認する。`--credentials` は使用できない。対話画面で `/login` や `/logout` を入力した場合も、共通設定と共有ログインの案内を表示する。
- API キーは `_config/AiDiy_key.json`（`google_key_id` / `freeai_key_id` / `openai_key_id` / `claude_key_id` / `openrt_key_id` / `ollama_key_id`）を要求ごとに読み直す。Pi の `auth.json` には保存しない。
- 同梱 Pi と Roam の Google AI Ultra 認証は、対象アプリで利用を許可された `google_oauth_client_id` と `google_oauth_client_secret` を `_config/AiDiy_key.json` から認証時だけ読む。本家専用の設定、個人のアクセストークンや更新トークンを転記しない。AiDiy の `google_chat` / `freeai_chat` にはこの設定は不要。現行実装では `aidiy_pi` のモデル区分に `google_oauth` を追加しない。
- `openai_oauth` は Codex CLI の `${CODEX_HOME:-~/.codex}/auth.json`、`grok_oauth` は Grok CLI の `${GROK_HOME:-~/.grok}/auth.json` を Hermes と同じく共有する。期限5分前を過ぎたらリフレッシュし、同じファイルへ書き戻す（他の項目は保持）。トークンは表示・ログ出力しない。
- Pi では Grok Build の実行ファイルを PATH と標準配置（`~/.grok/bin`・`${GROK_HOME}/bin`）で確認する。未導入なら、旧モデル一覧や認証ファイルが残っていても `grok_cli` / `grok_oauth` を候補に出さない。`grok_oauth` は共有ログインがある場合だけ表示し、一覧の確認ではトークンを更新しない。期限の確認と更新は実際に `grok_oauth` を使う時に行う。検証は `command_pi` で `node --test aidiy/aidiy-grok.test.ts`（実認証・通信なし）。
- 一覧ファイルが無い場合は、aidiy_diag でモデル一覧を取得・保存するよう案内する。

## 初期モデルと最終選択

- `--model` / `--models` / `--provider` を指定したら、その指定を使う。`--model same` は前回選択の復元、`--model auto` は初期モデルからの自動決定（Hermes と同じ指定）。
- `--model=<値>` も空白区切りと同じ指定として解釈する。プロンプト本文や `--` 以降は引数として書き換えない。外部CLIを `--provider codex_cli --model same` のように明示した場合のsame/autoは、指定したCLIへ渡す。
- `--model openai_oauth/gpt-6.2-sol,high` のカンマ後はエフォート指定。`--model=...`、`auto,high`、`same,high` も同じ。Pi の `--thinking` に渡し、明示した `--thinking low` は引数順に関係なく優先する。`none` は Pi の `off` に変換する。対応値は `off/none/minimal/low/medium/high/xhigh/max`、モデル別の許容値は既存の能力情報に従う。既存の `モデル名:high` と `--models` のカンマ区切り一覧はそのまま。
- Diag の `model_info.max_tokens` はコンテキスト枠として使い、1応答の出力上限 `maxTokens` は組込みモデル情報を維持する。`effort_list` は対応する接続方式の推論レベルへ変換する。外部CLI委譲は子CLI側の能力・設定に従う。
- セッション再開（`-c` / `-r` / `--session` など）はそのセッションのモデルを使う。
- それ以外は前回選んだモデル（`~/.pi/agent/aidiy_model.json`）、無ければ `openai_oauth/gpt-6.2-sol`。OpenAI OAuth に未ログインなら FreeAI（Gemini）の先頭モデルへ退避する。
- `/model` の選択一覧は `provider/model`（例: `openai_oauth/gpt-6.2-sol`）を先頭に表示し、現行実装では Diag の区分・モデルの登録順を優先する。登録順のない候補はプロバイダ名・モデル ID 順に並べる。現在・既定モデルは先頭へ移動せず、マーカーだけで示す。検索中は従来の関連度順を維持する。確認: `node --test scripts/aidiy-model-selector.test.mjs`（command_pi内）。
- `/model` や Ctrl+P で選んだモデルは `model_select` イベントで `aidiy_model.json` に保存する。起動時の `--model` 指定や非対話実行では保存しない。

## MCP

- 起動のたびに `_config/AiDiy_mcp.json`（`backend_tools/_setup.py` が書く Hermes と同じ一覧）を読み、`pi.registerMcpServer()` で登録する。Pi の `mcp.json` には書かない。
- Pi は旧 SSE 方式に未対応のため、URL の `/sse` を Tools が併せて公開する Streamable HTTP の `/mcp` へ読み替える。
- 公開方式は Pi 既定の `codemode`（必要時にスクリプトからツールを探して呼ぶ）。20 サーバーでも文脈を圧迫しない。

## YOLO / read-only

- 通常起動は YOLO（Pi 標準の確認なし実行）。`--yolo` を明示しても同じ動作。
- `aidiy_pi --read-only -p "ソースを確認して"` は調査・説明専用。毎回のシステムプロンプトに読み取り専用の指示を一文追加し、`read` / `grep` / `find` / `ls` だけをモデルへ公開する。
- `write` / `edit` だけではシェル経由の変更が残るため、許可した4ツール以外は `tool_call` でも拒否する。bash / PowerShell / codemode / MCP、対話画面の `!` / `!!` とRPCのbashは使用できない。
- read-only では拡張の自動読込とMCP接続を無効にする。明示的な追加拡張（`-e` / `--extension`）、管理サブコマンド、`--export` はエラーにする。`--tools` で変更ツールを指定しても制約は解除されず、`--yolo` と併記した場合も read-only を優先する。
- read-only はモデルのツール操作の制限であり、OSのファイルシステムsandboxではない。OAuth更新やPi自身の状態管理は通常どおり。会話を保存しない場合は `--no-session` も指定する。AiDiyの最終選択モデルはread-only中に保存しない。
- AIコアの `読取専用=True` / `CLI読取専用=True` でも同じ `--read-only` を使用する。この場合は同梱Pi入口を使い、`AIDIY_PI_CLI_PATH` やPATH上の別CLIへ退避しない。外部 CLI にも `read-only` を継承する。6 CLI の具体的な制約は [メタハーネス運用](./command_hermes,command_pi,command_codex,メタハーネス.md) を参照。

## 外部CLIへの委譲

- `claude_cli` / `antigravity_cli` / `agy_cli` / `codex_cli` / `copilot_cli` / `opencode_cli` / `grok_cli` / `muse_cli` をPiのモデル一覧に登録する。例: `aidiy_pi --model codex_cli/same -p "修正して"`。TUIの `/model` でも選択でき、最終選択を保存する。
- 外部CLIモデルを選ぶと追加フラグなしで子CLIに処理全体を委譲する。 `codex_cli` は PATH 上の通常の `codex` を使い、`aidiy_codex` は起動しない。詳細は [メタハーネス運用](./command_hermes,command_pi,command_codex,メタハーネス.md) を参照。
- `backend_tools` または `backend_server` のPython環境と、委譲先CLIの導入・認証が必要。常駐Core/ToolsやHermesの起動は不要。
- Piの会話履歴をテキストで渡し、委譲先は毎回新規会話として開始する。Piの再開会話へ、別のCLIセッションを混ぜない。モデルがsameなら委譲先のモデル指定を省略し、autoならCodeAIのモデル選択を使う。
- Windowsの `.cmd` 解決、タイムアウト、子孫の終了は既存 `AIコード_cli.py` / `process_lifetime.py` を再利用する。進捗はPiのthinkingイベント、結果はtext、異常終了はerrorへ変換する。外部CLIの利用量は取得できないためPiのトークン・費用表示は0となる。

- 検証は `node --test scripts/aidiy-cli-stream.test.mjs scripts/aidiy-mode.test.mjs`（command_pi内）。実プロバイダの認証と応答は別途確認する。
- CLIストリーム試験はWindowsでも実行できる。既存の `backend_tools/.venv` または `backend_server/.venv` を一時fixtureから参照し、模擬Python応答で委譲回数・read-only・不正応答・中止を検査する。実CLIや認証には接続せず、Python環境がないWindowsだけ理由付きでスキップする。中止直後のフォルダロック解放は上限付きで待つ。

## Navi・次入力予測

- Naviの方式一覧と実行環境確認に `aidiy_pi` を含め、既存 `navigation_readonly.py` から読み取り専用CodeAIを使用する。
- 予測設定キーは `PREDICTION_AIDIY_PI_MODEL`（初期値 `openai_oauth/gpt-6-luna`）。Coreの設定読込・保存、Web / Avatar / Diag設定画面、Tools内部RESTで扱う。autoの順序は Codex → Copilot → Hermes → Pi → OAuth → FreeAI → OpenAI API → Gemini。
- Navi・予測候補から `codex_cli/same` などの外部CLIモデルを除く。実行側でも同じ制約を検査し、通常実行への退避は行わない。
- 更新後はDiagでモデル一覧を書き込み直し、起動中のCore / Tools / Naviを再起動して候補・実行コードを反映する。

## A保護

`aidiy_pi` はセッションの作業フォルダの設定を読み、LLM へ送る直前の本文・ツール入出力や、外部 CLI に渡すテキストを伏せる。使用するプロバイダー拡張では送信前に `onPayload` を呼び、その戻り値を使うこと。設定と対象外は [A保護](./共通,A保護.md) を参照。

## AIコア / Tools / Diag

- Code 実行は `backend_server/AIコア/AIコード_cli.py` の `aidiy_pi` 経路。cmd.exe を経由せず node で入口を直接起動し、`--no-session --mode json -p --model <provider/model | same>` で実行する。完全プロンプトは Hermes と同じく UTF-8 標準入力で渡し、会話履歴は AiDiy 側が毎回送る。
- `AIコードPi出力.py` がJSONLのthinking・ツール開始／進捗／完了を `output_stream` へ送り、最後のassistantのtextだけを正式回答にする。受信ごとに待機時間を更新し、生JSON・思考・ツール結果は正式回答へ混ぜない。JSON内のerror/aborted/lengthと完了イベント欠落は、プロセス終了コードが0でも失敗扱いにする。
- 設定キーは `CODE_AIDIY_PI_MODEL`。モデル設定更新APIの許可キーとセッション初期読込の両方で扱う。AIコアの `auto` は Hermes と同じ Decisions 選択を使い、Piの一覧にある `openai_oauth/` の最新GPT系列から選ぶ。判断失敗時は一覧内の既定候補、候補なしなら `same` を使う。`code_models_info.json` の `aidiy_pi` 区分（OAuthモデルと導入済み外部CLIのsame経路）は command_pi が setup 済みのときだけ生成される。
- Tools の利用可否確認（`code_agents.py`）とバージョン確認も node の直接起動を使う。
- Diag の CLI 起動は Term と共用の `frontend_aide/aidiy_term/cli-launch.mjs`。`aidiy_pi` は PATH を探さず、この配置先の `command_pi` を node で起動する。通常は追加フラグ不要で、モードは「YOLO（Pi標準）」。
- Diag のアイコンは Hermes と同じく PNG（`CLI_aidiy_pi.png`）。並び順は Hermes の次。

## Discord / Slack・オフラインCode

- Discord / Slack のコード欄で `aidiy_hermes` / `aidiy_pi` を選び、エンジン別のモデル候補を使う。選択は既存のプロジェクト設定の `code_name` / `code_model` に保存する。接続中の変更は「適用して再接続」で反映する。
- Codeのオフライン用モデル選択は、VS Code拡張・単独画面・AIDE・Navi用Codeで共通。オンライン用とは別の `aidiy_code_model_offline.json` にエンジンとモデルを保存する。
- 共通実行は `frontend_aide/host/src/runner.ts`。Piはこの配置のNodeソースを直接起動し、`--mode json -p --session-id <UUID>` へUTF-8標準入力を送る。JSONのセッションID・進捗・最終回答・エラーを分離し、受信中は待機時間を更新する。
- HermesとPiの再開IDは別々に保持する。Piの `same` で既存会話を再開するときは、そのセッションのモデルを使う。
- PiのOAuthは上記の共有ログインを使う。オフラインはAIコアを経由しない意味であり、クラウドモデルの通信は必要。

## アイコン

- 正本は `command_pi/aidiy/assets/AiDiy_pi.svg` / `.png`。AiDiy 人物原画（`_icons/AiDiy.png`）を全面に置き、下部 120×30px を金地の帯にして、黒タイル上の Pi ロゴと文字 `PI` を載せる。
- Pi ロゴは移植元の [PiLogo.tsx](https://github.com/earendil-works/pi/blob/47e9d74f9186de37e700693fac0f6e56a499657a/apps/p2/src/web/PiLogo.tsx)（MIT）の形と [style.css](https://github.com/earendil-works/pi/blob/47e9d74f9186de37e700693fac0f6e56a499657a/apps/p2/src/web/style.css) の色を使用する。元の `apps/p2` は本家で再編されたため、取り込み時のコミットを参照する。
- PNG はヘッドレス Edge で 120×120px に書き出し、RGBA にそろえる。Diag へは `frontend_diag/diag/ui/components/アプリ起動/CLIアイコン/aidiy_pi.png` に配布コピーを置き、`frontend_diag/ui` の `npm run build` で `static/CLI_aidiy_pi.png` へ反映する。
- 出典・ハッシュ・利用条件は Diag の `CLIアイコン/LICENSE_ICONS.md` の `AiDiy / aidiy_pi` 節に記録する。

## upstream 更新時の注意

今後の再移植は [再移植の進め方.md](../../command_pi/再移植の進め方.md) と [再移植パッチ例](../../command_pi/再移植パッチ例/README.md) を参照してください。同梱版と AiDiy の連携方法はこのページで確認できます。

## フッターと切替通知のモデル表示

- `/model` の直接指定・選択画面からの切替通知も `Model: プロバイダ/モデル` で表示する。既にモデルIDに同じプロバイダ接頭辞がある場合は二重付加しない。
- 右下のモデルは、プロバイダ数に関係なく `プロバイダ/モデル` で表示する。例: `openai_oauth/gpt-6.2-sol`。推論レベルとルーティング先の表示は維持する。
- 端末幅が狭い場合もプロバイダだけを消さず、結合した表示を利用可能な幅に切り詰める。
- 回帰確認: `node --test command_pi/scripts/aidiy-footer.test.mjs command_pi/scripts/aidiy-model-selector.test.mjs`（依存導入後、リポジトリルートで実行）。

## 確認方法

- `aidiy_pi --version` が `1.12.0 (2026.12.31) + AiDiy` を返し、`aidiy_pi --offline --no-mcp --no-extensions --list-models` に AiDiy の区分が並ぶことを確認する。
- `command_pi` 内で `node scripts/generate-coding-agent-install-lock.mjs --check` と `node --import ./packages/coding-agent/src/experimental/source-resolver.ts --test "scripts/aidiy-*.test.mjs" "aidiy/aidiy-*.test.ts" "aidiy/aidiy-*.test.mjs"` を実行する。実 AI 接続の試験は別に行う。
- プロバイダ確認: `aidiy_pi --no-session --model <区分>/<モデル> -p "おはよう"`。
- MCP 確認: Tools 起動中に `aidiy_pi --no-session -p "通知音を鳴らして"` で `play_notification_sound` が呼ばれる。
- Diag のチェック: `node --test frontend_diag/checks/pi-info.check.mjs`（一覧生成・導入判定・Code テスト）、`cli-launch.check.mjs` / `aidiy-icon-ownership.check.mjs`（起動一覧・アイコン）。
- Term / CLI 起動: `node --test frontend_aide/checks/cli-launch.test.mjs`。
- setup 系: `python -B -X utf8 -m unittest discover -s scripts/checks`（`test_setup_messages` / `test_setup_processes` / `test_setup_posix` / `test_node_refresh` に Pi を含む）。

## 同梱ルートの整理方針

- 利用者・実装者の入口は `command_pi/README.md` と `AGENTS.md`。AiDiy の構成・設定・運用を案内する。
- upstream 開発用の `.pi/`（プロンプト・拡張・技能）、`.husky/`、`CONTRIBUTING.md`、`pi-test.*` は同梱しない。起動は setup が生成する `aidiy_pi` に統一する。これは利用者の `~/.pi/agent` や作業プロジェクトの `.pi/` を削除するという意味ではない。
- 現行実装では、本家の `prepare` と `build` から `node scripts/git-hooks.mjs` の呼び出しを外し、AiDiy の Git hooks を変更しない。
- `packages/`・`apps/` の実装／原資料、MIT LICENSE、第三者表示は保持する。これらの資料にある upstream 向け手順は AiDiy の setup 手順と区別する。
- `scripts/`、`test.sh`、TypeScript/Biome/Vitest 設定、Nix のカタログpinと配布設定はモデルデータ生成・検証・upstream保守の相互参照があるため保持する。AiDiy の通常起動は Nix や配布ビルドを必要としない。
- 整理の検証は `node --test scripts/aidiy-layout.test.mjs`（command_pi 内）と、setup後の `aidiy_pi --version` / `--help` で行う。モデルを呼ぶ必要はない。


## setup の内部モデルデータ（外部カタログ通信なし）

`_setup.py` は初回・ソース変更時や内部モデルデータの復旧時に、 `aidiy/assets/model-catalog.json.gz` の公式Pi固定カタログで内部モデルデータを生成する。models.dev / pi.dev へのアクセス、外部カタログ取得の再試行、既存データへのフォールバックは行わない。新規cloneでも外部カタログ通信なしで準備できる。

AiDiyのモデル候補は従来どおり `_AIDIY/aidiy_diag/aidiy_pi_models_info.json`。この同梱データはPi本体が静的importする内部情報とコンテキスト長などの補完用で、AiDiy候補一覧を置き換えない。

同梱元は `https://pi.dev/api/models/revisions/sha256-de187325a7394a89bff69c34d682687ecd9ecdf1d10719aabaf873b92c43a7ca?types=chat,image,classifier`（v1.12.0 固定版）。展開後のSHA256はrevisionと一致する。`nix/model-catalog.json` の固定revisionおよび `_setup.py` の `BUNDLED_MODEL_REVISION` と一致しないデータは使用しない。生成は同梱Piの `hydrate-model-catalog.ts`、検証は `check-model-data.ts` を使用し、不一致・破損・検証失敗を成功扱いしない。

これは最新取得ではなく、検証済みの固定カタログを利用する通常のsetup経路である。モデルデータだけを生成し、認証・会話履歴は触らない。初回 `npm ci` の依存取得と実AI接続までオフラインになるわけではない。

Piの更新で固定revisionやprovider構造が変わった場合は、公式revisionのカタログを取得しハッシュ検証して同梱資材と定数を同時更新する。勝手なモデルの追加や空リストによる検証回避は行わない。回帰確認: `python -m unittest scripts/checks/test_pi_bundled_catalog.py scripts/checks/test_setup_recovery.py`。

### openai_chat のキー解決確認

`openai_chat` は `_config/AiDiy_key.json` の `openai_key_id` をリクエストごとに読み、公式 OpenAI Responses API (`https://api.openai.com/v1`) を使います。キー未設定時に環境変数・保存済み認証・ChatGPT OAuthへ切り替えません。`openai_oauth` は別の共有Codexログイン経路です。鍵を使わない回帰確認は `node --test command_pi/scripts/aidiy-openai-auth.test.mjs` で行えます。


## 日本語IMEと同期描画のカーソル

通常画面の `packages/tui/src/tui-main-screen.ts` は、全描画・差分描画・末尾行削除のいずれも、入力欄の `CURSOR_MARKER` へ実端末カーソルを戻して可視性を適用した後に同期描画（DEC 2026）を終了する。描画の右端で同期を終了してからカーソルを移すと、同期確定時の端末状態と入力位置が別になる。fullscreen側も同じ順序を維持する。

標準端末（`ProcessTerminal`）のメイン画面は描画末尾・入力カーソル移動・可視性・同期終了を同じ `BoundedTerminalWriter` に積み、最後にまとめてflushする。xtermは同期描画中でもparseされた出力ごとにIME用textareaの位置を更新するため、描画とカーソル復帰を別々のstdout.writeにしない。カーソル復帰・可視性・同期終了の短い制御列は1 MiB境界でもまとめて送る。巨大描画の1 MiB分割とPTY側の分割自体は残るため、単一writeがOS全体での原子性を保証するわけではない。独自端末が `cursorVisibilitySequence` に対応しない場合は、本家と同じく同期終了後に端末の `showCursor` / `hideCursor` を呼び出す。

Windows版 `aidiy_pi` は、入力欄にフォーカスがあるときに実端末カーソルを既定で表示する。実端末カーソルが非表示だと、変換中の文字が画面右端に出る端末があるため。macOS/Linux の既定は非表示のまま。`showHardwareCursor` の明示設定（`true` / `false`）を優先し、未設定なら `PI_HARDWARE_CURSOR=1` / `0` で指定できる。入力カーソルのmarkerがない場面では従来どおり非表示で、強制focusは行わない。Windowsで明示的に無効にしている場合は、`/settings` のハードウェアカーソル設定を有効にする。

回帰確認は `command_pi` 内で `node --test scripts/aidiy-ime-cursor.test.mjs`。実Pi renderer・CustomEditorとheadless端末に、handleInputによる日本語入力→Enter送信→模擬応答→1往復完了、working表示解除、入力/非入力overlayのfocus移行と終了、行削除、focus復帰を流す。Windows既定と明示設定の優先順位、小さいframeの描画とカーソル復帰が同一writeであること、同期終了時のカーソル位置と可視/非表示を確認する。InteractiveModeの全セッションや本物のAI応答を起動する試験ではない。実AIを呼ばない。この試験はWindows IMEの変換中表示や候補窓自体の再現確認ではないため、aidiy_term／Windows Terminalなど利用端末での確認は別途必要。
