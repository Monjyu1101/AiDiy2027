# 設定管理 (conf/)

> 文書: `backend_server,設定管理(conf).md` | 実装: `backend_server/conf/conf_json.py`, `backend_server/conf/conf_model.py`, `backend_server/conf/conf_path.py`

## このメモを使う場面

- `AiDiy_key.json` のキー構成やデフォルト値を変更するとき
- AI モデル一覧の取得ロジック（provider 別）を変更するとき
- 設定ファイルの保存先パスや外部プロジェクト探索を変更するとき
- 新しい設定キーを追加するとき

コードモデル一覧の `auto` / `same` は実行方法の選択肢なので合成JSONには含めません。`conf_models.get_code_models()` が画面用一覧の先頭に追加します。モデル一覧取得時には設定ファイルを変更せず、実モデルの表示名は合成JSONの値を維持します。

## キー情報の取り扱い（全体共通）

目的は、環境変数の継承・診断表示・子プロセスへの拡散による認証情報の漏洩を防ぐこと。CLIだけでなく、Backend、Frontend、Diag、MCP、起動スクリプト、外部連携にも適用する。

- APIキー、認証トークン、クライアントシークレット、パスワードを環境変数から読まず、書き出さず、未設定時の代替にも使わない。AIのAPIキーは共通 `AiDiy_key.json`、その他は機能ごとの設定ファイル・認証ストアを使う。共有OAuthログインや動的な内部認証は所定の認証ファイル・要求単位の値を使う。
- SDKにはキーを明示して渡す。省略時にSDK自身が環境変数へフォールバックしないことも確認する。キー未設定は、設定箇所だけを示して停止する。
- 例外はAiDiy以外の呼び出し先が、引数としての直接受け渡し、標準入力、設定ファイル、認証ストアなどの方法に対応せず、環境変数を必須とする場合だけ。外部製品であることや、環境変数が使えるという理由だけでは例外にしない。
- 例外時は、呼び出し先・必須の変数名・他の方法を使えない理由を実装付近に記載する。所定の設定から読んだ必要最小限のキーを、その子プロセス専用の `env` にだけ追加する。`os.environ` / `process.env` の一時書換え、OS・シェル・`.env` への永続化、他の子プロセスへの流用は禁止する。子の終了後は保持しない。
- キーの実値をコマンドライン、URL、ログ、例外詳細、診断結果、テスト証跡に出さない。テストは架空のキーで、競合する環境変数を用意しても所定の設定だけが使われること、未設定時に接続しないことを確認する。
- パス・ポート・タイムアウト、認証に使わないプロセス識別子はキー情報ではない。既存の用途ごとの規則を適用する。設定ファイル自体もアクセス権・共有範囲を適切に保ち、環境変数禁止だけで漏洩対策が完了したとは扱わない。

## アーキテクチャ

`backend_server/conf/` は 3 つのクラスで構成されます。

```
conf_path      → パス解決（実行パス、外部プロジェクト探索）
conf_json      → JSON 設定ファイル管理（ロード/保存/補完）
conf_models    → aidiy_diag のモデル・音声合成JSON読込、初期値補正、MCP設定読込
```

## conf_path — パス解決

```python
from conf.conf_path import conf_path
paths = conf_path()
paths.init()  # 起動時に1度だけ呼ぶ

paths.exec_abs_path      # backend_server/ の絶対パス
paths.exec_abs_root      # プロジェクトルート（1階層上）
paths.external_root_path # 外部プロジェクト（2階層上、エイリアスリンク用）
paths.config_path        # プロジェクトルートの _config/
paths.data_path          # 実行ユーザーの ~/.aidiy/datas/
paths.core_database_path # ~/.aidiy/datas/core_v20261101.db
paths.apps_database_path # ~/.aidiy/datas/apps_v20261212.db
paths.diary_database_path # ~/.aidiy/datas/diary_v20261211.db
paths.files_database_path # ~/.aidiy/datas/files_v20261214.db
paths.icons_path         # プロジェクトルートの _icons/
```

`init()` は `__file__` から実行パスを解決し、フォワードスラッシュの絶対パスに正規化します。ディレクトリには末尾 `/` を付け、DB ファイルのパスには付けません。

共有ディレクトリの相対デフォルトは `backend_server/` 基準で、`../_config`、`../_icons` です。コードでは `DEFAULT_CONFIG_DIR`、`DEFAULT_DATA_DIR`、`DEFAULT_CORE_DATABASE_PATH`、`DEFAULT_APPS_DATABASE_PATH`、`DEFAULT_DIARY_DATABASE_PATH`、`DEFAULT_FILES_DATABASE_PATH`、`DEFAULT_ICONS_DIR` を参照し、DB ファイル名は `scripts/業務DB.json` を正本とします。

`_discover_agents_projects()` は `external_root_path` の直下と、その1階層下で `_AIDIY.md` を持つフォルダを探索し、`{フォルダ名: 絶対パス}` の辞書を構築します。

## conf_json — JSON 設定管理

```python
from conf.conf_json import conf_json

config = conf_json()      # 既定: ../_config/AiDiy_key.json（backend_server/ 基準）
value = config.SOME_KEY   # __getattr__ でアクセス
config.SOME_KEY = "value" # __setattr__ → 即座に _save()
```

### 主要動作

| メソッド | 動作 |
|---------|------|
| `__getattr__` | `_config_data[SOME_KEY]` を返す。Ollama の `:cloud` 値もそのまま維持 |
| `__setattr__` | `set()` 経由で検証し、保存成功後にメモリへ反映（即時保存） |
| `_apply_default_keys()` | 不足キーをデフォルト値で補完。キー順序も `DEFAULT_CONFIG` に合わせる |
| `_save()` | 同じフォルダの一時ファイルへ書き、`os.replace()` で原子的に置換 |
| `get(key, default)` | dict 形式フォールバック |
| `update(dict)` | 複数キーを一括検証し、保存成功後にまとめて反映 |

旧キーの自動移行・読み替えは行わない（旧キーは未知キーとして末尾に残る）。ポート値は `1`～`65535` の文字列へ正規化し、不正な JSON や不正なポート値は元ファイルを上書きせず初期化を失敗させる。

### DEFAULT_CONFIG のキー構成

| カテゴリ | 主なキー |
|---------|---------|
| サービス / WebUI | `PORT_WEB`, `PORT_CORE`, `PORT_AVATAR`, `PORT_TASKTEAM`, `PORT_TOOLS`, `PORT_LOCAL`, `PORT_APPS`, `WEBUI_FIRST_PAGE` |
| Discord | `discord_bot_token`, `discord_guild_id`, `discord_allowed_user_id`, `discord_text_channel_id`, `discord_voice_channel_id` の接続情報5項目。ID は単一文字列。初期値は `< your discord bot token >` などの `<` で始まる仮設定（未設定扱い）。Live / Code は共通設定を使用（詳細は `frontend_channels/discord/README.md`） |
| API Key | `google_key_id`, `freeai_key_id`, `claude_key_id`, `openai_key_id`, `copilot_key_id`, `openrt_key_id`, `ollama_key_id` |
| OpenAI/Azure | `openai_api_type`, `openai_organization`, `azure_endpoint`, `azure_version`, `azure_key_id` |
| Ollama | `ollama_host` |
| ChatAI | `CHAT_AI_NAME`, `CHAT_GOOGLE_AGY_MODEL`, `CHAT_GOOGLE_MODEL`, `CHAT_FREEAI_MODEL`, `CHAT_OPENRT_MODEL`, `CHAT_OPENRT_FREE_MODEL`, `CHAT_OPENAI_MODEL`, `CHAT_OLLAMA_MODEL`, `CHAT_LOCAL_MODEL` |
| LiveAI | `LIVE_AI_NAME`, `LIVE_GOOGLE_MODEL/VOICE`, `LIVE_FREEAI_MODEL/VOICE`, `LIVE_OPENAI_MODEL/VOICE` |
| PredictionAI | `PREDICTION_AI_NAME` と `PREDICTION_OPENAI_MODEL` / `PREDICTION_OPENAI_OAUTH_MODEL` は `auto`。`PREDICTION_GOOGLE_AGY_MODEL` / `PREDICTION_GOOGLE_MODEL` / `PREDICTION_FREEAI_MODEL` は `gemini-4-hydrogen`、`PREDICTION_CODEX_CLI_MODEL` / `PREDICTION_COPILOT_CLI_MODEL` は `gpt-6-luna`、`PREDICTION_AIDIY_HERMES_MODEL` / `PREDICTION_AIDIY_PI_MODEL` / `PREDICTION_AIDIY_CODEX_MODEL` は `openai_oauth/gpt-6-luna` が `DEFAULT_CONFIG` の初期値。Web / Avatar / Diag の設定画面では LIVE と DECISION の間に表示する |
| DecisionAI | `DECISION_AI_NAME`, `DECISION_OPENAI_MODEL`, `DECISION_OPENAI_OAUTH_MODEL`, `DECISION_GOOGLE_AGY_MODEL`, `DECISION_GOOGLE_MODEL`, `DECISION_FREEAI_MODEL`（初期値は方式とOpenAI 2モデルが `auto`、Gemini / FreeAI / AGY が `gemini-4-hydrogen`）（[AI判断](./backend_server,backend_tools,AI判断追加手順.md)） |
| CodeAI | `CODE_BASE_PATH`, `CODE_AI1~6_NAME/MODEL`, `CODE_CLAUDE_SDK_MODEL`, `CODE_MAX_TURNS`, `CODE_PLAN`, `CODE_VERIFY` |
| TaskAI / TeamAI | `TASK_AI_NAME`, `TEAM_AI_NAME`, `TASK_AI_MODEL_plan/do/check`, `TEAM_AI_MODEL_plan/do/check`（各フェーズを別キーで保持） |

予測キーがない既存JSONは通常の不足キー補完で上表の方式別初期値を追加して保存する。設定済みの値は上書きせず、保存時は上記の順序へ並べる。

予測実行は内部REST `POST /internal/prediction_llms`（`aidiy_prediction_llms`）へ `project_path` を渡します。Web / Avatar / Diag の設定画面は `available_models.prediction_models` の候補を表示し、方式の変更時はモデルを `auto` に戻します。保存済みの一覧外モデルは未確認の保持値として残します。方式の選択順や履歴の扱いは [Tools の予測仕様](./backend_tools,構成.md#次のユーザー入力予測) を参照してください。

`openrt_free` のモデル設定は `CHAT_OPENRT_FREE_MODEL`（初期値 `auto`）で独立して保持する。候補は `chat_models_info.json` の `openrt_free` 区分、API キーは通常の `openrt_key_id` を共用する。初期値補正・候補欠落時の選択は他のChat方式と共通とし、無料専用の実行制限は設けない。共通設定へ補正値を書き戻さない。

### Code の新規共通設定

新規 `AiDiy_key.json` の Code 既定選択は `CODE_AI1_NAME: aidiy_hermes` / `CODE_AI1_MODEL: auto`。Code の「共通設定」はこのペアを参照します。`CODE_AIDIY_HERMES_MODEL` も `auto` のままです。CODE_AI2〜6、Task / Team の初期値は変更しません。

既存JSONの保存済み方式・モデルは置換せず、不足キーだけを通常の補完で追加します。最後の手動選択を保存した `aidiy_code_model.json` も変更しません。セッション初期化の不足キー用フォールバックも同じペアに合わせますが、候補による実行時補正の仕様は変えず、共通設定への移行・書き戻しは追加しません。

回帰確認はリポジトリルートで `python -B -X utf8 -m unittest discover -s backend_server/checks -p test_code_common_defaults.py -v`。一時JSONで新規作成・既存値保持・不足キー補完・再読込時の非書換を確認し、セッション初期値生成も外部接続なしで検証します。

### `:cloud` サフィックスの扱い

`CHAT_OLLAMA_MODEL` または `OLLAMA_MODEL` の `:cloud` サフィックスは除去しない。ローカル Ollama daemon が cloud ルーティングを処理するため、設定ファイルと取得値を同じ値に保つ。

### 新しいキー追加手順

1. `conf_json.py` の `DEFAULT_CONFIG` にキーとデフォルト値を追加
2. `_normalize_ollama_cloud_model_value()` に特殊処理が必要なら追記
3. `_save()` で自動保存される

## conf_models — AI モデル一覧管理

```python
from conf.conf_model import conf_models
models = conf_models(conf=config)
models.fetch_all_models()  # 互換入口。合成ファイルの読込確認のみ
```

### モデル一覧の取得元

`_AIDIY/aidiy_diag/chat_models_info.json`、`live_models_info.json`、`prediction_models_info.json`、`decisions_models_info.json`、`code_models_info.json` を使います。各ファイルは `{区分名: {"models": {モデルID: 表示名}}}` 形式です。取得・絞り込み・重複統合・表示順は `aidiy_diag` が担当します。

### データフロー

1. ルート `_start.py` が必ず `aidiy_diag --headless` の完了を待ち、合成JSONを生成します。
2. `get_chat_models()`、`get_live_models()`、`get_prediction_models()`、`get_decisions_models()`、`get_code_models()` は呼出時に合成JSONを読み、モデル情報APIへ公開します。Coreから外部APIやモデル取得CLIは呼びません。
3. 新規セッションとモデル情報APIの共通初期値は `normalize_initial_settings()` で候補に合わせます。有効な既定値と `auto` / `same` は維持し、候補外の値は先頭の有効な候補に補正します。共通設定への書き戻しは行いません。
4. Code / Live はAPI経由、オフラインCodeとDiscordは同じ合成JSONを直接読みます。最後の手動選択は各クライアントの専用ファイルに保持します。

### ファイルがない・読み込めない場合

モデル候補は空になり、ログに `aidiy_diag --headless` の実行を案内します。旧 `_config` のモデル一覧・bat・固定モデルへのフォールバックはしません。修復後は次の一覧取得から反映します。この読込・初期値・書込なしの挙動に専用の自動テストはないため、一時的にファイルを退避した状態で Core を起動し、候補が空でログに案内が出ること、ファイルが新規作成されないことを確認します。

### 音声とMCP

声は `_AIDIY/aidiy_diag/live_voices_info.json` の `{区分: {voices: {音声ID: 表示名}}}` を読みます。区分は `google_live` / `freeai_live` / `openai_live` です。固定定義は `frontend_diag/diag/モデル情報/voices_info.mjs` で管理し、取得・認証状態にかかわらず3区分すべてを出力します。Python側に音声定義や旧設定への代替読込はありません。MCPは従来の設定を読みます。`conf_models` は設定ファイルを作成・更新しません。

## 設定ファイル一覧

| ファイル | 管理対象 |
|---------|---------|
| `_config/AiDiy_key.json` | 全設定キー（conf_json 管理） |
| `_config/AiDiy_chat__context.json` | チャットコンテキスト |
| `_config/AiDiy_live__context.json` | ライブ音声コンテキスト |
| `_config/AiDiy_code__context.json` | コード AI コンテキスト |
| `_config/AiDiy_mcp.json` | MCP 設定 |
| `_AIDIY/aidiy_diag/*_models_info.json` | モデル詳細・合成一覧（aidiy_diagが生成） |
| `_AIDIY/aidiy_diag/live_voices_info.json` | 3区分の固定音声候補（aidiy_diagが生成） |
| `_config/AiDiy_live_gemini.json` / `AiDiy_live_openai.json` | 廃止済み。作成・参照・更新しない |
| `_config/AiDiy_code_*.json` / `AiDiy_chat_local.json` | 廃止済み。作成・参照・更新しない |

## 注意点

- **conf_json の即時保存**: `obj.key = value` で即座に JSON ファイルへ書き込まれる。バッチ更新は `update()` を使うこと
- **conf_models の生成元**: 合成JSONを先に `aidiy_diag --headless` で生成する。Core側の読込ではAPIキーを参照しない
- **conf_path の init**: `conf_path.init()` は `__file__` 基準でパスを再計算する。繰り返し呼んでも階層はズレず、外部プロジェクト一覧も再探索する
- **外部プロジェクト探索**: `_AIDIY.md` の有無で判定。新しい外部エージェントを追加したらこのファイルを配置する

## Slack接続欄

`DEFAULT_CONFIG` はDiscord接続5項目の直後へ次のSlack接続5項目を置く。
共通保存先は `_config/AiDiy_key.json` のまま変更せず、Discordの値を流用しない。

| キー | 初期値 |
|---|---|
| `slack_bot_token` | `< your slack bot token >` |
| `slack_app_token` | `< your slack app-level token >` |
| `slack_team_id` | `< your slack workspace id >` |
| `slack_allowed_user_id` | `< your slack user id >` |
| `slack_text_channel_id` | `< your slack text channel id >` |

不足キーのみ初期値で補完し、既存値・空欄・未知キーを勝手に置換しない。IDは文字列で指定する。
設定保存クラスは型の接続検証を担わず、接続readerで拒否する設計とする。
readerのtoken未設定契約はDiscord同様、非文字列、trim後length<=1、`<`で始まる値、
内部空白を拒否し、エラーには値を出さない。

初期値と秘密値除去に加え、Diag外部連携はSlack Botトークンの認証確認に対応する。現行の接続reader・runtime・パネルは `frontend_channels/slack/` にある。
Diag既存診断ではSlackの2 tokenも秘密値として除去する。外部連携の `Slack Bot` はBot tokenの認証確認のみで、App token・ID設定・Socket Mode接続・投稿権限は確認しない。
`backend_server/checks/test_slack_config_defaults.py` は一時JSONだけを使う。
`frontend_channels/discord/checks/config.test.ts` は現Discordの未設定契約・Slack欄の非干渉を検証し、
Slackの実接続は `frontend_channels/slack/README.md` の手順で別途確認する。
