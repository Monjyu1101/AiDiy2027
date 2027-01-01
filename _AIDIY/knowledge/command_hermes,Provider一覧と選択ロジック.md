# Provider 一覧と選択ロジック

> 文書: `command_hermes,Provider一覧と選択ロジック.md` | 実装: `command_hermes/cli_main.py`, `command_hermes/hermes_cli/providers.py`

## このメモを使う場面

- 新しい AI provider を追加するとき
- provider 選択の優先順位や自動検出ロジックを変更するとき
- `/model` コマンドの interactive picker を調整するとき
- 認証情報（API Key/OAuth）の解決方法を確認するとき

## Provider 解決優先順位

`aidiy_hermes --model openai_oauth/gpt-6.2-sol,high` のように、カンマ後でエフォートを指定できます。`-m`・`--model=...` も同じです。明示した `--reasoning low` があれば、引数順に関係なくそちらを優先します。省略指定は起動した実行だけに適用し、モデルIDや保存するモデル名にカンマ部分を残しません。対応値は `none`（`off` も可）・`minimal`・`low`・`medium`・`high`・`xhigh`・`max`・`ultra` で、実際に使える値は選んだモデル・接続方式に従います。

Diag の `models` は表示名の正本、同じ区分・モデルIDの `model_info.max_tokens` / `effort_list` はコンテキスト枠・対応エフォートの情報として読みます。ここでの `max_tokens` は1応答の出力上限ではありません。従来のモデル行内の能力情報も読み込めます。

現行実装では `cli_main.py` と `hermes_main.py chat` が `_resolve_aidiy_selection()` を共有します。

1. `--provider` と `--model` の明示値を使う。`--model 区分/モデルID` の区分も解決し、OpenRouter のモデル ID 内の `/` は残す。
2. 再開時に明示指定がなければ、`hermes_cli/aidiy_session_store.py` が履歴に記録した AiDiy 区分とモデル名を参照する。キーや接続先は履歴から復元しない。
3. 引数なしの対話起動と `same/same` は保存した選択を参照する。`--ignore-user-config` と `--safe-mode` ではこの選択を読まない。
4. 未指定時は `hermes_cli/runtime_provider.py` の `resolve_requested_provider()` が `config.yaml` の `model.provider`、`HERMES_INFERENCE_PROVIDER`（区分名のみ）、`auto` の順に調べる。

`auto` の場合、共有CodexログインがあればOAuthを使い、なければ共通 JSON の `freeai_chat`、`google_chat`、`openai_chat`、`claude_chat`、`openrt_chat` の順でキーが設定された区分を選びます。現行実装では `hermes_cli/aidiy_credentials.py` がAPIキーを `_config/AiDiy_key.json` だけから要求ごとに読み直します。環境変数・`.env`・HermesのAPIキーストア・`--api-key` は使用しません。明示区分のキーが未設定なら停止します。

`aidiy_hermes --provider same --model same`（または `--model same/same`）は、前回手動で選んだ provider とモデルを復元します。対話起動の明示選択と `/model` の AiDiy picker 選択は `HERMES_HOME/aidiy_model.json`（既定 `~/.hermes/aidiy_model.json`）に保存します。API キーは保存せず、起動時の共通設定と認証ストアから読み直します。保存値がない・壊れている場合は Hermes の通常設定へ戻り、`same` を API provider / モデル名として送信しません。`--ignore-user-config` はこの保存値も無視します。旧版の保存値に `openrt` / `ollama` がある場合は、復元時だけ `openrt_chat` / `ollama_chat` として現在の接続先とキーを解決します。モデルIDと保存ファイルは変更せず、picker や明示指定に旧名を追加しません。

引数なしの対話起動（`aidiy_hermes`）は `same/same` として前回選択を復元します。`--compact` などの表示設定を付けても同じです。セッション再開（`--resume`）や接続先の明示指定時は、その指定を優先して通常の解決を使います。`--provider auto --model auto`（または `--model auto/auto`）を明示した場合と、非対話実行のモデル未指定も従来の自動解決を使います。AI検索や Code の非対話実行（`-Q` / ワンショット）は手動選択を上書きしません。外部 CLI の `<provider>/same` は従来どおり、その CLI へのモデル指定を省略する意味です。

確認: `test_aidiy_model_catalog.py` で候補・キー分離・起動provider識別をオフライン検証し、`aidiy_hermes` の実起動で起動選択・picker保存・次回復元・非対話実行・初期描画を確認します。

`CODE_AIDIY_HERMES_MODEL` で Code AI に渡すモデルは `openai_oauth/gpt-6.2-sol`、`grok_oauth/grok-4.6` のように区分を付けます。区分を明示したときは該当する共有ログインを使います。自動選択と区別して検証してください。

Hermes の `/model` は `_AIDIY/aidiy_diag/aidiy_hermes_models_info.json` を使用します。`aidiy_diag` のモデル一覧取得・保存時に、既存の Chat / Code 合成一覧と一緒に生成されます。AIチャットパネルの `chat_models_info.json` や Code ダイアログの `code_models_info.json` の構成・絞り込みは変更しません。

- `gemini` / `freeai` / `openrt_chat` / `openai_chat` は Chat 一覧（OpenRouter の `openrt_chat` / `openrt_free` は Hermes 内部では同じ `openrouter` インターフェース）のモデルID・表示名・順序を元にします。Hermes独自の50件上限・240日制限・最新主版限定・他社一覧との交差による絞り込みは追加しません。
- `aidiy_hermes_models_info.json` のキーは Chat / Code 一覧と同じ区分名（`google_chat` / `freeai_chat` / `openrt_chat` / `openrt_free` / `openai_chat` / `openai_oauth` / `grok_oauth` / `claude_chat` / `ollama_chat` / `local_chat` / `claude_cli` / `antigravity_cli` / `agy_cli` / `codex_cli` / `copilot_cli` / `opencode_cli` / `grok_cli` / `muse_cli`）で、`openai_oauth` は `openai_chat` の直後です。
- `/model` では原則として専用ファイルの候補を読み、一覧取得のために API を呼びません。旧環境での CLI と OpenAI OAuth の候補は後述の互換処理を確認してください。
- Ollama のスラッグは本体と同じ `ollama_chat` です（旧名 `ollama` は受け付けません）。`ollama_chat` は Ollama から取得できた（候補が1件以上ある）ときだけ、`local_chat` は backend_local の固定候補なので常に入ります。
- `openai_oauth` は OpenAI OAuth が設定済みのとき、`grok_oauth` は Grok の OAuth 取得が OK / PASS で設定済みのときだけ入ります。`grok_oauth` は Grok の固定候補（CLI 導入有無に左右されず、`same` なし）です。
- CLI 系（`*_cli`）の一覧は先頭に `same`（モデル指定なし）を持ちます。`same` のときは `--model` を付けず、各 CLI が最後に使ったモデルで動きます。
- `claude_chat` は Diag が Anthropic から取得した完全なAPIモデルIDを使います。外部Claude CLIの `sonnet` / `opus` 等の短縮名を混ぜず、既存の Anthropic Messages API と `claude_key_id` を使います。AIチャット本体のプロバイダを増やす変更ではありません。
- 画像生成、音声出力、Live、埋め込み、バッチ等の非対応モデルは専用一覧から除きます。画像を入力してテキストを返すモデルは対象です。Hermes内の画像生成ツールは、この会話モデル選択とは別です。
- APIキーが未設定のプロバイダは選択肢に出しません。候補ファイル未作成・破損・該当区分なし・空の場合は取得・保存を案内し、未確認の既定モデル1件を候補に捏造しません。直接モデルIDを指定する操作は従来どおりです。
- `/model` ごとにキー設定を、候補を開くたびに一覧ファイルを読み直します。FreeAIとGeminiは同じGoogleエンドポイントでも、`freeai_key_id` / `google_key_id` を独立して使います。起動時に内部providerが `custom` へ変換されてもFreeAIの識別を保持し、provider省略のモデル変更でGeminiキーへ切り替わらないようにします。明示キー付きの `custom` 接続では、同じURLの保存済み資格情報でキーを上書きしません。キーを明示しない従来の資格情報プール利用は維持します。
- 表示・保存するAPIプロバイダ名は `openai_chat` / `claude_chat`。以前の `openai` / `anthropic` と `anthropic_chat` は別名として受け付け、一覧には二重表示しません。OpenAIは直接のOpenAI互換経路、ClaudeはAnthropicネイティブ経路です。

`openrt_free` は `openrt_key_id` と同じOpenRouter接続先を使う無料会話専用区分です。`chat_models_info.json` と `aidiy_hermes_models_info.json` の両方に生成し、設定は通常の `CHAT_OPENRT_MODEL` と分離した `CHAT_OPENRT_FREE_MODEL` を使います。直近の期間は既存OpenRouter一覧と同じ（Google/OpenAI/Anthropic/Grok 240日、Perplexity 365日、その他90日）。`:free` 接尾辞だけで判定せず、取得した全料金項目が明示的にゼロでテキスト出力のみのモデルを採用します。モデルIDを加工しません。

`openrt_free` の無料判定は一覧生成時だけです。選択後は通常のOpenRouterと同じAPI・キー・モデルID・実行処理を使い、価格上限、料金証拠の再検査、プラグイン/検索/フォールバックの無料専用制限は追加しません。料金や提供状態は変わることがあるため、一覧を更新するときはDiagでOpenRouterのモデル取得・保存を行います。

Ollama / Local / Grok OAuth の候補・接続処理は今回変更しません。`_fetch_aidiy_provider_model_labels()` などの旧API取得ヘルパーはこれらの既存経路や互換コードとして残りますが、上記5種類のAPIプロバイダの `/model` 候補には使いません。

`frontend_aide/host/scripts/model-catalog.py` は Hermes の picker メソッドを抽出・実行せず、`_AIDIY/aidiy_diag/chat_models_info.json` / `code_models_info.json` と同スクリプトの `PROVIDERS` 対応表から候補を読みます。CLI 自身の picker と画面側の一覧は取得経路を区別します。画面側の確認は Python で `frontend_aide/host/scripts/model-catalog.py command_hermes/cli_main.py <provider>` を実行します。

## OpenAI Chat の API キー

`openai_chat` は `_config/AiDiy_key.json` の `openai_key_id` と `https://api.openai.com/v1` を使う直接 API 経路です。`--provider openai_chat`、`--model openai_chat/<model>`、保存した選択の復元、`/model` の選択で同じキーを使います。`--api-key` は受け付けません。明示した `--base-url` の互換endpointでも共通JSONのキーだけを使用します。共通キーが未設定なら設定を案内して停止し、Ollama・OpenRouter・ChatGPT OAuth へ切り替えません。`openai_oauth` は別経路のままです。

オフライン確認は `python command_hermes/checks/test_aidiy_model_catalog.py`。偽キーのみで prefix 起動・picker・キー欠落・OAuth 分離と custom credential pool による上書き防止を検証します。

## Anthropic の API キー専用運用

AiDiy の Anthropic 接続は `_config/AiDiy_key.json` の `claude_key_id` だけを使います。
環境変数・引数・Hermesの保存APIキーへフォールバックしません。
API キーが無い場合は設定を案内して停止し、`ANTHROPIC_TOKEN`、`CLAUDE_CODE_OAUTH_TOKEN`、Claude Code の保存済み OAuth を借用しません。
既存の OAuth ファイルやセッション履歴は削除・移行しません。設定は共通 JSON で行います。`hermes_main.py auth add` は共有 OAuth 専用です。外部 `claude-code` CLI のログインはその CLI が管理します。

実装入口は `core/anthropic_credentials.py`、`core/credential_pool/`、`hermes_cli/runtime_provider.py`、`base/run_agent.py`。
`checks/test_aidiy_credentials.py` で偽キーによる初期化、環境変数と引数の無視、未設定時の停止を確認します。実認証の更新や有料API呼び出しはこの検証では行いません。

## Provider Overlay 一覧

`hermes_cli/providers.py` の `HERMES_OVERLAYS` が transport・認証方式・環境変数の補足を定義し、models.dev のカタログとユーザー定義 provider を合流します。AiDiy の picker は `cli_main.py` の別レイヤです。全 provider 一覧を手書きで複製すると追加・廃止がずれるため、変更時は現行辞書を直接確認します。

外部接続せず登録名を読む例（リポジトリ直下）:

```python
import ast
from pathlib import Path

tree = ast.parse(Path("command_hermes/hermes_cli/providers.py").read_text(encoding="utf-8"))
providers = next(node.value for node in tree.body
                 if isinstance(node, ast.AnnAssign)
                 and isinstance(node.target, ast.Name)
                 and node.target.id == "HERMES_OVERLAYS")
print([ast.literal_eval(key) for key in providers.keys])
```

## Alias 解決

AiDiy の区分は `hermes_cli/aidiy_model_catalog.py` の `normalize_chat_provider()` と `hermes_cli/aidiy_credentials.py` の `ALIASES` で解決します。たとえば `google_chat` と `freeai_chat` は、ピッカーでは `gemini` と `freeai` です。`openai_oauth` は本家の `openai-codex`、`grok_oauth` は `xai-oauth` に対応します。上流の `hermes_cli/providers.py` の `_ALIAS_GROUPS` にある名前でも、AiDiy 側で接続を許可していないものは選択できません。

## Interactive Picker（/model コマンド）

`/model` を引数なしで実行すると、AiDiy の `_handle_aidiy_model_command()` → `_open_aidiy_model_picker()` で provider → model の2段階選択を開きます。非TUIでは `_show_aidiy_model_picker_fallback()` が案内します。候補は AiDiy の設定・OAuth・外部 CLI 定義に基づき、upstream の `list_authenticated_providers()` と混同しません。

AiDiy 独自の `/model` picker には `grok_oauth` を常時表示し、`grok-4.6` を既定・先頭モデルとします。未認証で選択した場合は Grok の OAuth device-code ログインを開始します。

`openai_oauth` は Codex CLI と同じ `${CODEX_HOME:-~/.codex}/auth.json` を使います。Hermes のログイン、認証確認、トークン更新もこのファイルを参照します。

`grok_oauth` は Grok Build CLI と同じ `${GROK_HOME:-~/.grok}/auth.json` を使います。旧 Hermes の `auth.json` に `xai_oauth` または `grok_oauth` として保存したトークンは、初回読込時に Grok のストアへ移します。すでに Grok でログイン済みなら既存のログインを優先します。共有ストアにログインがあることを確認してから、Hermes 側のトークンのコピーを削除します。`hermes_main.py auth logout grok_oauth` で Grok 側の共有ログインも解除されます。

## 外部 CLI Bridge

AiDiy の `/model` picker と `--provider` では、API provider に加えて次の外部 CLI を直接起動できます。

| Provider slug | 実行コマンド |
|---------------|--------------|
| `claude-code` | `claude` |
| `antigravity-cli` | `agy`（通常の `antigravity_cli` 区分） |
| `agy_cli` | `agy`（保存済みの Google ログインを使う `agy_cli` 区分） |
| `codex-cli` | `codex` |
| `copilot-cli` | `copilot` |
| `opencode` | `opencode` |
| `grok-cli` | `grok` |
| `muse-cli` | `muse`（Meta の Muse Code。`muse exec` を使う） |

Hermesの `/model` は `aidiy_hermes_models_info.json` の各CLI区分から候補・表示名・順序を読みます。Diagは従来の `code_models_info.json` と同じ導入済みCLIの候補・絞り込み結果を専用一覧へ写します。CLIを選んだ後もモデル選択へ進み、先頭は `same (変更なし)`、`auto` は候補に出しません。`same` は外部CLIへの `--model` を省略し、明示モデルだけ `--model <ID>` を渡します。OpenCodeの `openai/` は維持します。旧保存値 `auto` も受け付け、手動選択時は `same` へ正規化します。一覧未作成・破損時のCLI候補はsameだけです。

OpenAI OAuthは専用一覧の `openai_oauth.models` を読みます。生成時にCode一覧の `aidiy_hermes.models` から `openai_oauth/` の候補だけを取り、実行IDから接頭辞を外して従来の表示名を保持します。専用一覧がまだ存在しない旧環境では、CLIとOpenAI OAuthだけ従来のCode一覧へ互換退避します。専用一覧が存在して破損している場合や区分がない場合は、旧候補を復活させません。ファイルは候補を開くたびに読み、実行中に更新された一覧も再表示時に反映します。Diagが生成するHermesのCLI経路も `xx/same` に統一し、バックエンドからHermesを呼ぶ際はモデル引数を省略します。

モデル候補・表示・保存・API送信は標準名に統一し、`-900k` 別名は生成しません。HermesのOpenAI OAuth経路では、`core/model_metadata.py` の `use_900k_context` 内部フラグを対象モデルでオンにし、既存のコンテキスト補正経路へ進めます。対象は既存の限定リスト（Sol / Terra / Lunaと対象の日付版、gpt-5.4、gpt-daybreak-blue-latest）で、取得・フォールバック値が272,000の場合だけ900,000へ補正します。明示したコンテキスト設定と、272,000以外の取得値は従来どおり優先します。最大出力トークン数の変更ではなく、Piや通常のAPIモデルへ900Kを一律適用するものでもありません。

旧別名の保存値・明示入力は対象モデルだけ標準名へ解決します。Diagの再合成とHermesの候補読込でも旧別名を除外し、再表示されないようにします。

保存済み一覧に混入している場合は、ルートから `node frontend_diag/checks/repair-cli-context-aliases.mjs` を実行すると、Hermes / Pi / OAuth / 外部CLIの候補区分から旧別名を除去できます。API取得、認証・設定・保存済みモデル選択の変更、Core／Apps再起動は行いません。候補画面を開き直して標準名を選びます。Diagのモデル生成処理を変更したときは配布ランタイムを再生成し、起動中のDiagを再起動します。

検証は `models-info.check.mjs` / `hermes-info.check.mjs`（frontend_diag/checks）と `test_aidiy_model_catalog.py`（command_hermes/checks）で行います。実キーによる接続、TUI操作、設定保存・次回起動の全体確認は実環境で別途行います。

`antigravity-cli` は本体の `antigravity_cli` と同じ引数規則を使います。初回は `-p <prompt>`、継続時はその後ろに `-c` を付け、`--add-dir <cwd>` と `--print-timeout 20m` を指定します。`CODE_PERMISSIONS` が `none` 以外なら `--dangerously-skip-permissions` も指定します。Windowsでは `%USERPROFILE%\AppData\Local\agy\bin\agy.exe` を優先し、`DETACHED_PROCESS` で親コンソールから切り離します。

## 新しい Provider 追加手順

1. `hermes_cli/providers.py` の `HERMES_OVERLAYS` にエントリ追加
2. `hermes_cli/aidiy_credentials.py` で共通 JSON の項目名と接続先を確認し、必要に応じて区分の別名を追加
3. AiDiy picker に出す場合は `cli_main.py` の `_aidiy_provider_slugs()`、provider 定義と認証・モデル候補取得の経路も追加
4. AiDiy 画面にも出す場合は診断のモデル合成処理と `frontend_aide/host/scripts/model-catalog.py` の対応表を確認する。`backend_server/conf/conf_model.py` は合成 JSON の読込専用とし、外部 API 取得を追加しない

## 注意点

- 環境変数・`.env`・`config.yaml` の API キーや別のプロバイダーの保存値を使用しない。
- `auto` の優先順は `hermes_cli/aidiy_credentials.py` の `api_runtime()` と共有ログインの判定を併せて確認する。
- 明示指定の不足は `_resolve_aidiy_selection()`、SDK に渡すキーと URL は `_ensure_runtime_credentials()` と `wire_api_key()` で確認する。補助モデルの経路も試す。

### 外部CLIへの委譲

外部CLIモデルを選択したターンは、依頼を子CLIへ渡し、子側で処理・ツール実行を行います。通常のAPI / OAuthモデルはHermesが直接利用します。起動例、権限と進捗表示は [メタハーネス運用](./command_hermes,command_pi,command_codex,メタハーネス.md) を参照してください。
