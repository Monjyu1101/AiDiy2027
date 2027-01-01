# Code CLI 追加手順

> 文書: `共通,CodeCLI追加手順.md` | 実装: `backend_server/AIコア/`, `frontend_avatar/src/components/AIコード.vue`, `frontend_web/src/components/AiDiy/dialog/AI設定再起動.vue`

## このメモを使う場面
- `codex_cli` や `aidiy_hermes` のような Code CLI を追加する
- backend には追加したが設定 UI に出ない問題を避ける
- CLI 名、モデルキー、Code AI 6枠の関係を確認する

## 基本方針
- 新しい CLI は backend 実行処理、モデル定義、設定 JSON、frontend 設定 UI を一式で揃える
- `CODE_AI1_NAME`〜`CODE_AI6_NAME` は「どのスロットでどの CLI 種別を使うか」を表す
- `CODE_AI1_MODEL`〜`CODE_AI6_MODEL` は「そのスロットで使うモデル」を表す
- `CODE_<CLI名>_MODEL` のようなキーは CLI 種別ごとのデフォルトや候補管理に使う。スロットキーと混同しない
- Code AI パネルは現行 `code1`〜`code6`。新CLI追加だけならパネル数は増やさない

## command シリーズの版番号

- `aidiy_hermes`、`aidiy_pi`、`aidiy_gemini`、`aidiy_codex` の `--version` は `n.n.n (YYYY.MM.DD) + AiDiy` を1行で表示する。例は `0.180.0 (2026.12.31) + AiDiy`。日付は AiDiy 版の更新日で固定し、起動日やビルド日で変えない。対話画面の版番号にも同じ値を使う。
- API で自分のクライアント版を通知するときは `n.n.n` だけを使う。User-Agent の製品名、OS、SDK 固有の版、プロトコルの版はそれぞれの規約に従う。依存管理には本家が配布する版を使う。
- [Code Agents](../../backend_tools/tools_proc/code_agents.py) の HTTP / MCP が返す `version_info` の `version` とツール説明には、同梱4本の数値版を使う。これは導入済みの版で、Codex の送信用に指定した `client_version` とは独立している。チャットの準備完了メッセージは利用者向けの版を表示する。
- 更新時は各 CLI の再移植手順に従い、表示関数、起動画面、送信用の版、修正サンプルの再現性を確認する。セットアップ後に AiDiy ルートで `python -B -X utf8 scripts/checks/check_command_versions.py --date 2026.12.31` を実行すると、4本のランチャーで `--version` と各パッケージの数値版・更新日を照合できる（Python 3.11 以降）。版ごとに更新日が異なる場合は `--date` を省く。

| CLI | 表示用の定義 | 通信の版 |
|---|---|---|
| Hermes | `hermes_cli/__init__.py` の `AIDIY_DISPLAY_VERSION` と `install-stamp.json` | `__version__`（`baseVersion`）。ACP の初期化も同じ |
| Pi | `packages/coding-agent/src/config.ts` の `DISPLAY_VERSION` | `VERSION`（パッケージの数値版） |
| Gemini | `packages/cli/src/utils/aidiyDisplayVersion.ts` | AiDiy 起動時は `packages/core/src/utils/version.ts` で nightly 等の付記を除く |
| Codex | `codex-rs/login/src/aidiy_settings.rs` の `AIDIY_DISPLAY_VERSION` | User-Agent とモデル一覧は `aidiy_codex_settings.json` の `client_version`。既存の有効な設定は保持する |

## Muse Code での確認

実装の詳細は [`backend_server,muse_cli追加と実行パターン.md`](./backend_server,muse_cli追加と実行パターン.md) を参照する。

1. ターミナルで `muse` を起動し、初回ログインを済ませる。`muse exec --list-models` でモデル候補を確認する。この結果は Diag の書込で `_AIDIY/aidiy_diag/muse_models_info.json` に保存される。
2. aidiy_diag の「導入状況」で Grok Build の次の「Muse Code」を確認する。「モデル一覧」の一括取得と書込を行い、AI 設定の Code AI で `muse_cli` とモデルを選ぶ。`same` は Muse 側の設定を使う。
3. Hermes / Pi / AiDiy Codex のモデルには `muse_cli/same` または `muse_cli/<モデルID>` を指定する。モデル ID は一覧から選び、短い依頼を送ってそのアカウントでの利用を確認する。直接起動は「アプリ起動」の Muse Code から行う。
4. Code AI に合言葉を伝え、同じ会話で聞き返して継続を確認する。別のプロジェクトでは新しい会話になる。Navi の読み取り専用モードではファイルの読み取りと検索に限定する。
5. Tools のセットアップで MCP のグローバル設定を書き込み、`muse mcp list --user --json` に `aidiy_*` が出ることを確認する。[Muse Code の登録と接続を確認する](./command_hermes,backend_tools,CodeCLI_MCP設定.md#muse-code-の登録と接続を確認する)

## 関連ファイル

### backend_server
- `backend_server/AIコア/AIコード_cli.py`
- `backend_server/AIコア/AIコード.py`
- `backend_server/conf/conf_model.py`
- `backend_server/conf/conf_json.py`
- `_config/AiDiy_key.json`
- `frontend_diag/diag/モデル情報/` と `_AIDIY/aidiy_diag/code_models_info.json`（モデル候補の生成元と合成結果）

### frontend
- `frontend_web/src/components/AiDiy/dialog/AI設定再起動.vue`
- `frontend_avatar/src/dialog/AI設定再起動.vue`
- `frontend_avatar/src/AiDiy.vue`
- `frontend_avatar/src/components/AIコード.vue`

## 追加手順

1. `AIコード_cli.py` の `_コマンドパス取得()` に CLI 名を追加する
2. `バージョン確認()` に確認コマンドと timeout を追加する
3. `_コマンド構築()` に初回会話と継続会話のコマンド生成を追加する
   - `auto` は対応方式では送信前の自動モデル判断へ渡す。判断後に残る `auto` / 空値は原則引数を省略し、OpenCodeの保存済みモデル、Hermesのsameなど方式別の例外は現行分岐を確認する。`--model auto` を実モデルとして渡さない
4. OS 依存の起動条件やパス変換が必要なら同ファイル内で分岐する
5. `AIコード.py` の welcome 文言、候補一覧、未インストール案内を更新する
6. `frontend_diag/diag/モデル情報/` に候補の取得・固定定義と合成ロジックを追加する。`conf_model.py` は合成JSONを読むだけにする
7. `code_models_info.json` へ候補が出ることを確認する。`auto` / `same` は `get_code_models()` が付加し、合成JSONへ入れない。例外として、CLI の取得一覧から毎回作り直す `agy_cli` / `muse_cli` は合成JSONに `same`（`agy_cli` は `auto` も）を含む。`conf_model.py` は重複させない
8. `conf_json.DEFAULT_CONFIG` と `AiDiy_key.json` に必要な `CODE_<CLI名>_MODEL` を追加する
9. frontend の `CODE_MODEL_KEYS` に CLI 名と保存キーの対応を追加する
10. 設定 UI で `availableModels.code_models` から新CLIが選べることを確認する
11. `AIセッション管理.py` のセッション設定と `core_router/AIコア.py` の設定保存キー一覧へ `CODE_<CLI名>_MODEL` を追加する
12. `core_router/AIコア.py` の `/モデル情報/TASK選択肢` フォールバック一覧に CLI 名を追加する
13. Task / Teamの現行画面は `frontend_aide`。そのモデル取得・候補フォールバックと設定画面を確認する（旧Web / Avatar内の画面は使わない）
14. 手動起動が要る場合は `scripts/cli_bat/_<CLI名>.bat` と `__install_cli.bat` / `__uninstall_cli.bat` を追加する

11〜13 は API 失敗時やセッション未確立時のフォールバック経路で、通常操作では気づけない。追加漏れの実績があるため、既存 CLI 名（`codex_cli` など）で全文検索して対応箇所を突き合わせる。

### 手動ランチャーのエフォート表示

`scripts/cli_bat/` の番号選択では、その CLI とモデルの組み合わせで明示指定できる場合だけ `(high)` を表示し、起動引数にも反映する。モデル ID は変更しない。既定モデルが不明な Enter や `same` にはエフォートを足さない。Codex の前回モデルは対応 ID の場合だけ同じ設定を使う。Hermes の Enter は既知の OpenAI OAuth モデルを選ぶため high を指定する。

| ランチャー | high の渡し方 |
|---|---|
| AiDiy Codex / Hermes / Pi | AiDiy 独自の `--model <ID>,high` |
| 標準 Codex | [`-c model_reasoning_effort=high`](https://developers.openai.com/cookbook/examples/codex/build_iterative_repair_loops_with_codex) |
| Claude Code | [`--effort high`](https://code.claude.com/docs/en/cli-reference)。標準のモデルエイリアスが対象 |
| GitHub Copilot CLI | [`--reasoning-effort=high`](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference)。起動メニュー `_copilot_cli.bat` は Gemini 4 Carbon / Gemini 4 Neon / Gemini Helium にも `high` を渡す。これらは公式の[エフォート選択対象](https://docs.github.com/en/copilot/reference/ai-models/supported-models#models-with-extended-capabilities)には載っていない（2026-12-19 時点）ため、Code・Navi・Diag の候補にはエフォートを出さない |
| Grok Build / Muse Code | [Grok Build](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-shell/README.md)、[Muse Code](https://dev.meta.ai/docs/muse-code/configuration) ともに `--reasoning-effort high`。Muse は取得した一覧のうち対応が確認できた ID のみ |
| Antigravity | `same`（Enter も同じ）は `--model` を付けない。3つの Gemini 4 は [公式 CLI の high 付き ID](https://antigravity.google/docs/cli/headless/) を渡し、別のエフォート引数は足さない |

Antigravity の固定 BAT メニューと、Diag が `agy models` で取得する一覧は別扱い。Gemini API／FreeAI、Copilot CLI など別経路のモデル可否は各提供元で確認する。

Ollama 経由で起動する Claude / OpenCode は、モデルに思考機能があってもランチャーから high を指定できるとは限らないため、現行の起動を維持する。テストは `node --test scripts/checks/cli-bat-effort.test.mjs scripts/checks/muse-launch.test.mjs`。

## Hermes 統合時の判断基準

- 公開名は frontend / backend / 設定 JSON で完全一致させる。現行値は `aidiy_hermes`
- 旧 `AiDiy_code_*.json` は作成せず、Diagの合成モデル一覧を使う
- `_setup.py` / `_cleanup.py` に統合しても、常駐起動が不要な CLI は `_start.py` に追加しない
- `aidiy_hermes --version` は cold start や `code1`〜`code6` 同時接続で遅くなることがある。未インストール誤判定を避けるため、長めの timeout と結果キャッシュを検討する
- `command_hermes` を新実装へ差し替えた後も公開コマンド名は `aidiy_hermes` のままにする。旧実装を残す場合は `command_hermes_old` のように別名へ退避し、AiDiy 本体からは参照しない
- `command_hermes/pyproject.toml` の dependencies で CLI 依存を管理する
- `_setup.py` では `uv sync --upgrade` 後に `~/.local/bin/aidiy_hermes.cmd` を生成し、既存登録済みでもランチャを再生成する

## A保護を維持する

新しい CLI の呼び出しを追加するときは、組み立てたシステム指示・履歴・依頼文を [A保護](./共通,A保護.md) の設定で送信直前に伏せる。標準入力・引数・プロンプトファイルのどれを使う場合も、生の依頼文を渡さない。登録値を模擬 CLI で確認し、原本や認証用のキーには変更を加えない。

## 注意点

- 自動モデル判定が失敗した場合、GPT系は自身の利用可能候補の `sol` → `terra` → `luna`、候補がなければ `same` へ戻す。Claude CLI / SDKは `sonnet`。設定の `auto` は維持する。
- `claude_sdk` の `auto` は `claude_cli` と同じ `AIコードモデル選択.select_model` を使い、毎回の送信文と会話履歴からモデルを選ぶ。選択結果は `ClaudeAgentOptions.model` と選択モデル通知に反映し、設定値の `auto` は維持する。明示モデルはそのままSDKへ渡し、判断不可時はストリーム先頭へ「モデル選択失敗」と表示して `sonnet` を指定する。`resume=False` ではSDKセッションと判断用の旧履歴をリセットする。専用の既存自動テストはないため、SDK呼び出しをmockにした検証を追加する場合はモデル・継続・新規・停止を確認する。
- backend の `available_models.code_models` に出ない限り、frontend に項目を足しても選択できない
- frontend の設定 option は backend 返却値から生成し、CLI 名を固定直書きしない
- `code1`〜`code6` は WebSocket チャンネル/パネル名。CLI 名をチャンネル名として増やさない
- Windows で WSL 経由実行が必要な CLI は、作業ディレクトリとパス形式の差異を吸収する
- 設定変更は起動中サーバーへ自動反映されない。必要に応じて core server を再起動する
- `aidiy_hermes` の Code AI 呼び出しでは `-Q --oneshot-stdin` を使い、完全プロンプトを UTF-8 標準入力で渡す。本文の長短で argv / stdin を切り替えない。手動実行の `-Q -z "本文"` は互換性のため維持する
- Hermesの `auto` は自身の一覧の `openai_oauth/` 付き候補から選ぶ。Codexの候補を転用しない。判断失敗時は同じ一覧の `sol` → `terra` → `luna`、候補がなければ `same`。`same` は `--provider same --model same` を明示する。確認はauto・same・明示値・判断サービス停止を分ける。
- `aidiy_hermes` のワンショットでは、stdout は正式回答専用、stderr は thinking / step / tool 進捗 / 警告 / `session_id` 用に分ける
- `opencode_cli` / `antigravity_cli` は stdout を正式回答専用、stderr を `output_stream` 専用とする。stdout を途中表示にも送ると最終回答と二重表示になるため、追加時は `AIコード_cli.py` の `_STDERR_STREAM_STDOUT_FINAL_AI` を確認する
- `copilot_cli` は初回・継続とも `--output-format json --stream on` を付け、stdout の JSONL を `_CopilotJSON出力` で解析する。通常テキストではツール進捗も stdout に流れ、stderr は終了時の利用量などに限られるため、stderr だけの監視では途中経過を表示できない
- Copilot の通常会話はプロジェクトと会話ごとに UUID を割り当て、初回から `--session-id` で指定する。継続時に別の Code 窓や手動CLIの履歴を取り込まないよう、直近の会話を探す `--continue` は使わない。新規会話・プロジェクト変更で採番し直し、読み取り専用の予測では通常会話を継続しない。
- Copilot の `assistant.reasoning_delta` / `assistant.reasoning` とツール開始・進捗・完了は `output_stream` に振り分ける。思考断片は改行または160文字ごとにまとめ、完成版との重複を避ける。思考イベントの有無はモデルによって異なる
- Copilot の回答断片は `messageId` ごとに保持し、最後の親エージェントの回答本文だけを正式回答にする。ツール要求つきメッセージ、commentary / thinking、子エージェントの回答、入力や利用量、暗号化された思考を正式回答へ混ぜない。未知のJSONイベントは無視し、stdoutの生JSONは画面へ送らない
- Code CLI の実行待機は既定で900秒。stdout / stderr のどちらかで1チャンクでも受信したら、その時点から900秒を数え直す。画面へのストリーム表示は引き続き行単位にする
- Windows の監視ラッパー `backend_tools/tools_proc/process_lifetime.py` では、子の `subprocess.Popen` に `stdin=sys.stdin`、`stdout=sys.stdout`、`stderr=sys.stderr` を明示する。`CREATE_NO_WINDOW` と標準ハンドルの省略を組み合わせると、CLIが動いても出力が届かず「応答なし」になる。この出力経路の専用テストは現行にないため、mockした子プロセスとWindows実機で標準入出力の受け渡しを別途確認する。
- `antigravity_cli` は CLI 固有の `--print-timeout` に固定の時間を渡すと、受信が続いていても先に終了する。`0` を渡して固定上限を無効にし、バックエンド側の無受信監視に任せる
- Hermesの明示モデルは通常 `--model` へ渡す。外部CLIの `provider/model` は対応する `--provider` とモデルへ分離し、`local_chat` は `lmstudio` とローカルAPI URLを使う。Ollama固定ではない。
- TUI の `/model` では `AiDiy_key.json` を使い、`ollama` / `openai` / `openrt_chat` / `openrt_free` / `gemini` / `freeai` / `anthropic` を選べるようにする。Code AI 経由のモデル指定とは役割を分ける
- OpenAI / Claude / Google 系 provider を有効にする場合、`command_hermes/pyproject.toml` に `openai` / `anthropic` / `google-genai` を明示する

## 確認方法

- `AiDiy_key.json` に新CLI用の設定キーがある
- Diagの `code_models_info.json` に新CLI候補がある（旧 `_config/AiDiy_code_*.json` は作成しない）
- `/core/AIコア/モデル情報/取得` の `available_models.code_models` に新CLIが出る
- Web / Avatar の設定ダイアログで新CLIを選択できる
- バージョン確認、新規会話、継続会話のコマンドが組める
- `code1`〜`code6` のどのスロットに割り当てても WebSocket チャンネルは `code1`〜`code6` のまま動く
- `aidiy_hermes -Q -z "おはよう"` がバナーなしで応答する
- `aidiy_hermes -Q --provider ollama --model "<Ollamaモデル>" -z "おはよう"` が応答する
- `uv tool run --from aidiy-hermes python -c "import openai; import anthropic; import google.genai"` が通る

```powershell
backend_server\.venv\Scripts\python.exe -m py_compile backend_server\AIコア\AIコード_cli.py
backend_server\.venv\Scripts\python.exe -m py_compile backend_server\conf\conf_model.py
cd command_hermes
uv sync --upgrade
python ..\_setup.py
aidiy_hermes --version
aidiy_hermes -Q -z "おはよう"
cd frontend_avatar
npm run type-check
cd ..\frontend_web
npm run type-check
```


### エフォート指定

Code・Navi・Diag のエフォート候補と Core の CLI 引数は、`scripts/cli-effort-catalog.json` の CLI 区分と正確なモデル ID で照合します。同名の API モデルの候補は流用しません。エフォート非対応でもモデル自体は選択でき、古い設定に非対応エフォートが残っていても実行時はモデル ID だけを渡します。例: Copilot の `gemini-helium` はエフォートなし、Gemini API の同名モデルは従来の候補を維持します。
