# backend_server 実装概要

## 本書の目的

このファイルは `backend_server` の構成、設計方針、実装入口を示す概要ドキュメントです。
具体的な追加手順、スキーマ変更、起動、デバッグ、落とし穴は `_AIDIY/knowledge` に移動しています。
AI エージェントは、本書に個別手順や一時的な作業メモを追記しないでください。
業務システム機能追加は `../docs/` の開発ガイドを優先し、コアシステム機能調整は `../_AIDIY/knowledge/_index.md` を入口にします。

## HowTo 参照先

| 目的 | 参照先 |
|------|--------|
| backend の層構造、Model / Schema / CRUD / Router パターン | [`../_AIDIY/knowledge/backend_server,実装パターン.md`](../_AIDIY/knowledge/backend_server,実装パターン.md) |
| 開発環境起動、依存関係、DB、Swagger、よくある問題 | [`../_AIDIY/knowledge/共通,開発環境運用手順.md`](../_AIDIY/knowledge/共通,開発環境運用手順.md) |
| スキーマ変更と手動 DB 再作成の前提 | [`../_AIDIY/knowledge/backend_server,スキーマ変更手順.md`](../_AIDIY/knowledge/backend_server,スキーマ変更手順.md) |
| F文書の保存先・権限・バックアップ・PDF発行・印刷 | [`../_AIDIY/knowledge/共通,文書ファイリング.md`](../_AIDIY/knowledge/共通,文書ファイリング.md) |
| C採番と監査フィールド | [`../_AIDIY/knowledge/backend_server,C採番と監査フィールド.md`](../_AIDIY/knowledge/backend_server,C採番と監査フィールド.md) |
| C利用者パスワード運用 | [`../_AIDIY/knowledge/backend_server,C利用者パスワード運用.md`](../_AIDIY/knowledge/backend_server,C利用者パスワード運用.md) |
| JWT 認証 | [`../_AIDIY/knowledge/backend_server,frontend_web,frontend_avatar,JWT認証フロー.md`](../_AIDIY/knowledge/backend_server,frontend_web,frontend_avatar,JWT認証フロー.md) |
| M系マスタ追加 | [`../_AIDIY/knowledge/backend_server,M系マスタ追加手順.md`](../_AIDIY/knowledge/backend_server,M系マスタ追加手順.md) |
| T系トランザクション追加 | [`../_AIDIY/knowledge/backend_server,T系トランザクション追加手順.md`](../_AIDIY/knowledge/backend_server,T系トランザクション追加手順.md) |
| V系エンドポイント追加 | [`../_AIDIY/knowledge/backend_server,V系エンドポイント追加手順.md`](../_AIDIY/knowledge/backend_server,V系エンドポイント追加手順.md) |
| S系スケジューラ追加 | [`../_AIDIY/knowledge/backend_server,S系スケジューラ追加手順.md`](../_AIDIY/knowledge/backend_server,S系スケジューラ追加手順.md) |
| AIコア WebSocket | [`../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIコアWebSocket仕様.md`](../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIコアWebSocket仕様.md) |
| AIモデル設定 | [`../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIモデル設定変更手順.md`](../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIモデル設定変更手順.md) |
| AI判断 / Decisions | [`../_AIDIY/knowledge/backend_server,backend_tools,AI判断追加手順.md`](../_AIDIY/knowledge/backend_server,backend_tools,AI判断追加手順.md) |
| 設定管理（conf_json / conf_model / conf_path） | [`../_AIDIY/knowledge/backend_server,設定管理(conf).md`](<../_AIDIY/knowledge/backend_server,設定管理(conf).md>) |
| Code CLI 追加 | [`../_AIDIY/knowledge/共通,CodeCLI追加手順.md`](../_AIDIY/knowledge/共通,CodeCLI追加手順.md) |
| Pi の Code 実行・モデル・読み取り専用・予測連携 | [`../_AIDIY/knowledge/command_pi,AiDiy連携.md`](../_AIDIY/knowledge/command_pi,AiDiy連携.md) |
| MCP 構成・活用 | [`../_AIDIY/knowledge/backend_tools,構成.md`](../_AIDIY/knowledge/backend_tools,構成.md)、[`../_AIDIY/knowledge/backend_server,backend_tools,MCP活用手順.md`](../_AIDIY/knowledge/backend_server,backend_tools,MCP活用手順.md) |

## 概要

`backend_server` は AiDiy の FastAPI backend です。
`core_main.py` と `apps_main.py` の 2 サーバーを持ち、それぞれ `~/.aidiy/datas/core_v20261101.db` と `~/.aidiy/datas/apps_v20261212.db` を使います。Apps の JWT 利用者照合と C採番だけは Core 側を参照します。T日誌の作業・明細は Apps 専用の `~/.aidiy/datas/diary_v20261211.db` に保存します。Fファイリングは Core 側で管理し、索引は `~/.aidiy/datas/files_v20261215.db`、原本は `~/.aidiy/files/` に保存します。

| エントリ | 役割 | ポート |
|----------|------|--------|
| `core_main.py` | C系、A系、F系、認証、files、AIコア | 8091 |
| `apps_main.py` | M系、T系、V系、S系 | 8098 |

## 技術スタック

- Python 3.13 以上。
- FastAPI。
- SQLAlchemy。
- SQLite。
- uv。
- Pydantic。
- JWT (`python-jose`)。
- AI SDKs: Anthropic / OpenAI / Google Gemini / Claude Agent SDK など。
- WebSocket。

## 基本方針

- 日本語テーブル名、日本語カラム名、日本語 endpoint を使う。
- CRUD endpoint は POST 中心。
- レスポンスは `status`、`message`、`data` を持つ統一形式にする。
- DB VIEW オブジェクトは作らず、V系 Router の生 SQL で JOIN / 集計する。
- Alembic は使わない。
- 現行スキーマの新規 DB を前提とし、既存 DB の旧テーブル・旧カラムを起動時に自動移行しない。
- 採番は `C採番` で管理する。
- 監査フィールドは共通 helper を使う。
- フロントエンドのポートを変える場合は、`core_main.py` / `apps_main.py` の CORS 許可リストも合わせて確認する。

## ディレクトリ構成

| パス | 役割 |
|------|------|
| `core_main.py` | Core / Common / AI サーバー |
| `apps_main.py` | 業務アプリサーバー |
| `database.py` | SQLite 接続、Session、Base |
| `database_paths.py` | `scripts/業務DB.json` から Core / Apps / 日誌 / ファイリング DB の保存先を解決 |
| `apps_crud/日誌DB.py` | Apps 専用の日誌 DB を初期化（`apps_models/T日誌.py` の独立した metadata を使用） |
| `deps.py` | 認証 dependency |
| `auth.py` / `auth_keyring.py` | 通常 JWT の生成・検証、Core の通常 / 内部認証鍵の永続化・更新 |
| `internal_auth.py` | AIDE などの内部連携用トークンの発行・検証 |
| `internal_api_auth.py` / `internal_file_access.py` | Code / Live 連携 API だけの認証境界と、単独 Avatar のファイル操作を所有セッションのプロジェクトへ限定する処理 |
| `list_controls.py` | 一覧 API 共通の件数上限（1000 件）・無効データ表示の判定 |
| `会話履歴パス.py` / `会話履歴参照.py` / `会話履歴記録.py` | 会話履歴のプロジェクト識別パス、次入力予測用の読み取り専用参照、MCP からの共通会話履歴記録（DB・テーブルは作成しない） |
| `log_config.py` | ログ設定 |
| `conf/` | 設定管理、モデル一覧、JSON 設定 |
| `core_models/` | C系 / A系 / F文書分類・内容・印刷確認の SQLAlchemy model |
| `core_filing/` | F文書の原本・索引復元・AI解析、発行と印刷のキュー定義・処理 |
| `apps_models/` | M系 / T系 SQLAlchemy model |
| `core_schema/` | C系 / A系 Pydantic schema |
| `apps_schema/` | M系 / T系 Pydantic schema（S系の要求 schema は各 Router 内で定義） |
| `core_crud/` | C系 / A系 CRUD |
| `apps_crud/` | M系 / T系 CRUD、初期データ、共通 helper（S系の DB 操作は各 Router 内で行い、監査 helper を共用） |
| `core_router/` | Core API / V系 / Fファイリング / AIコア |
| `apps_router/` | Apps API / V系 / S系 |
| `AIコア/` | AI provider、WebSocket、Code CLI 連携 |
| `../_config/` | `AiDiy_key.json` などのプロジェクト共通設定 |
| `~/.aidiy/datas/` | 実行ユーザー共通の Core / Apps / 日誌 / ファイリングの SQLite DB |
| `~/.aidiy/files/` | F文書の原本（発行した PDF を含む） |
| `../_icons/` | プロジェクト共通アイコン |
| `temp/` | logs、reboot file、一時ファイル |

## core/apps の分担

Core:

- `C権限`
- `C利用者`
- `C採番`
- `V権限`、`V利用者`、`V採番`
- `A会話履歴`
- `F文書分類`、`F文書内容`、`F文書発行`、`F文書印刷`
- `auth`
- `files`
- `AIコア`

Apps:

- `M配車区分`、`M車両`、`M商品`、`M商品分類`、`M取引先分類`、`M取引先`、`M税率区分`、`M税率設定`、`M生産区分`、`M生産工程`、`M商品構成`
- `T配車`、`T生産`、`T商品仕入`、`T商品売上`、`T商品棚卸`、`T日誌`
- 上記業務データに対応する `V*`（C系の `V権限` / `V利用者` / `V採番` は Core）
- `S配車_*`、`S生産_*`

## DB と初期化

現行 DB ファイル名の正本は `scripts/業務DB.json` です。
Code間連携の `Aハブ_管理`・`Aハブ_窓`・`Aハブ_依頼`・`Aハブ_確保`・`Aハブ_掲示` もCore DBに保存する。共通DDLは `scripts/エージェントハブ.sql`、処理の所有元は `backend_tools/tools_proc/project_hub.py`。
`create_all()` は新規テーブル作成には効きますが、既存テーブルのカラム追加・削除・型変更には効きません。

破壊的なスキーマ変更では該当 DB のファイル名を日付版に更新します。起動時は新規テーブル作成と初期データ投入に留め、既存 DB の削除・構造変換は行いません。判断と確認方法は `_AIDIY/knowledge` の手順を参照してください。

## 設定管理

`backend_server/conf/` が設定管理の中心です。3 クラスで構成されます。

| クラス | 役割 |
|----------|------|
| `conf_path` | 実行パス解決、外部エージェントプロジェクト探索 |
| `conf_json` | `AiDiy_key.json` の読み書き、不足キー補完、即時保存 |
| `conf_models` | `_AIDIY/aidiy_diag/` の合成モデル・音声一覧 JSON と MCP 設定の読み取り。外部 API / CLI での候補取得や設定ファイルへの書き戻しは行わない |

詳細は `_AIDIY/knowledge/backend_server,設定管理(conf).md` を参照してください。

## 認証

通常のログインは JWT を使い、`deps.get_現在利用者` が DB の利用者を取得します。
`auth_keyring.CoreKeyring` が通常用と内部連携用の別々の署名鍵を永続管理し、Core 起動時に有効な鍵を再利用して定期更新します。Apps は鍵の生成・更新をせず、検証側として利用します。
AIDE 内部連携のトークンは通常利用者とは別のサービス主体として扱い、DB の `admin` へ置き換えません。

## A保護

`core_router/A保護.py` の管理者専用 API で設定を管理し、`aidiy_security.py` が送信前のテキスト保護を担当します。データベースは使いません。ファイル形式と保護範囲は [A保護](../_AIDIY/knowledge/共通,A保護.md) を参照してください。

## AI コア

AIコアは、テキスト、音声、画像、ファイル、コード支援を統合する WebSocket 中心の機能です。

主な領域:

- `AIセッション管理`
- `AIストリーミング処理`
- `AI音声処理`
- `AIチャット*`（`google_chat` / `freeai_chat` / `local_chat` / `ollama_chat` / `openrt_chat` / `openrt_free` / `openai_chat` / `openai_oauth` / `google_agy`。`google_chat` と `freeai_chat` は `AIチャット_google.py` が扱う）
- `AI判断*`（自動選択は `openai_oauth` → `google_agy`〔テキストのみ〕→ `freeai_decisions` → `google_decisions` → `openai_decisions`。`freeai_chat` / `google_chat` は明示指定のみ。共通の真偽確率・選択・段階評価。[方式と設定](../_AIDIY/knowledge/backend_server,backend_tools,AI判断追加手順.md)）
- `AIライブ*`（`google_live` / `freeai_live` / `openai_live`。`google_live` と `freeai_live` は `AIライブ_google.py` が扱う）
- `AIコード*`（`AIコード_cli.py`、`AIコード_claude.py`）
- `AI内部ツール`
- `AIバックアップ`
- `AI音声認識`

Code AI は `code1`〜`code6` / `CODE_AI1_NAME`〜`CODE_AI6_NAME` を前提にします。

AI 名の規約:

| 設定キー | 規約 |
|----------|------|
| `CHAT_AI_NAME` | 原則 `_chat` で終わる。例外は `openrt_free` / `openai_oauth` / `google_agy` |
| `LIVE_AI_NAME` | `_live` で終わる |
| `CODE_AI1_NAME`〜`CODE_AI6_NAME` | 原則 `_sdk` または `_cli` で終わる。例外は `aidiy_hermes` / `aidiy_pi` / `aidiy_gemini` / `aidiy_codex` |
| `TASK_AI_NAME` | Code AI と同じ規約。`backend_taskteam` の AIタスク自動実行で使用 |
| `TEAM_AI_NAME` | Code AI と同じ規約。`backend_taskteam` の AIチーム依頼実行で使用 |

比較は完全一致を前提にし、前方一致へ寄せない。

TASK / TEAM のモデルは `TASK_AI_MODEL_plan` / `_do` / `_check` の3種指定です（TEAM も同様）。
現行実装では、旧版の単一キー `TASK_AI_MODEL` / `TEAM_AI_MODEL` から3キーへの自動移行は行いません。フェーズ別キーが不足している場合は既定値で補完されるため、旧設定を引き継ぐ場合は各キーへ明示的に設定します。

## MCP 連携

MCP サーバー本体は `backend_tools` にあります。
`backend_server` ではプロジェクトルートの `_config/AiDiy_mcp.json` を読み、Claude Agent SDK などへ MCP 設定を渡します。

MCP の構成と使い分けは `_AIDIY/knowledge/backend_tools,構成.md` と `_AIDIY/knowledge/backend_server,backend_tools,MCP活用手順.md` を参照してください。

## 実装時の入口

- 新規 M/T/S は `apps_*` と `apps_main.py` を見る。
- 新規 C/A/F は `core_*` と `core_main.py` を見る。F系の発行・印刷処理は `core_filing/`、文書索引の定義は `core_models/F文書内容.py` にある。
- 一覧画面用の JOIN は V系 Router を見る。
- 認証付き API は `deps.get_現在利用者` を使う。
- AIコア変更は `core_router/AIコア.py` と `AIコア/` を起点に見る。
- 具体手順は必ず `_AIDIY/knowledge/_index.md` から該当 HowTo を開く。

## 業務データの設計規則

### テーブル命名規則

| 接頭辞 | 種別 | 例 |
|--------|------|----|
| `C` | Core / Common | `C権限`、`C利用者`、`C採番` |
| `F` | ファイリング | `F文書分類`、`F文書内容`、`F文書発行`、`F文書印刷`、`F文書印刷確認` |
| `M` | Master | `M商品`、`M取引先`、`M商品構成` |
| `T` | Transaction | `T配車`、`T生産`、`T商品仕入` |
| `V` | View endpoint | `V商品`、`V生産`、`V商品推移表` |
| `S` | Scheduler / Special | `S配車_週表示`、`S生産_日表示` |
| `A` | AI / Advanced | `A会話履歴`、`Aタスク要求`、`Aタスク明細` |
| `X` | Experimental | `Xテトリス`、`X世界の絶景` |

`V` 系は DB VIEW オブジェクトではなく、生SQLによる JOIN / 集計エンドポイントとして実装します。

### 提供機能

#### C系 Core / Common

- `C権限`: 権限マスタ。
- `C利用者`: JWT 認証つき利用者マスタ。
- `C採番`: カスタムID生成。

#### F系 ファイリング

現行実装では、Core が専用 DB で文書分類、原本の索引、発行・印刷キュー、印刷確認を管理します。`core_router/F文書処理.py` が保存済みの売上伝票から PDF の発行依頼を受け付け、`core_filing/jobs.py` が発行と印刷を別々に処理します。印刷確認は利用者が別途記録します。

#### M系 Master

- 配車区分、生産区分、生産工程、商品分類、取引先分類、取引先、車両、商品。
- `M税率区分`・`M税率設定` は `apps_router/M税率.py` で管理。売上・仕入の伝票税額は `apps_crud/伝票税額.py` で税率区分ごとに計算する。
- `M商品構成`: `明細SEQ=0` をヘッダー、`明細SEQ>=1` を材料明細とする明細型マスタ。

#### T系 Transaction

- `T配車`: 配車トランザクション。
- `T生産`: `明細SEQ=0` をヘッダー、`明細SEQ>=1` を払出明細とする明細型トランザクション。
- `T商品仕入`、`T商品売上`、`T商品棚卸`: 在庫管理トランザクション。
- `T日誌`: 利用者・日付ごとの作業記録。現行実装では専用 DB の `T日誌作業` と `T日誌明細` に分け、固定の `作業ID` と作業内の `行番号` で管理する。作業にはプロジェクト、タイトル、作業時間、新規更新ファイル数、監査情報を持ち、明細には本文と添付を保存する。

日誌の入口は `apps_router/T日誌.py`（`/apps/T日誌/*`）、`apps_schema/T日誌.py`、`apps_crud/T日誌.py`。Web からの通常 JWT 認証と Tools からの直接 loopback 内部連携を区別し、日誌の対象利用者と操作主体を別に記録します。MCP の7操作と認証条件は [T日誌の操作](../_AIDIY/knowledge/backend_tools,構成.md#t日誌の操作) を参照してください。

| 区分 | エンドポイント（`/apps/T日誌/`） | 内容 |
|------|------------------------------|------|
| Web 一覧 | `一覧` / `一覧検索` / `一覧候補` / `利用者候補` | 自分の日別一覧、全利用者を対象にした日付範囲・利用者・プロジェクト・キーワードでの検索（件数制限は共通の1000件）、検索候補（利用者・プロジェクト）、登録先に選べる有効な利用者 |
| Web 添付 | `添付取得` | 日誌・作業・明細・添付番号・ファイル名で添付1件を取得。写真は縮小を指定可。通常ログイン専用で、一覧検索には添付名などのメタデータだけを含める |
| Web 1日単位 | `取得` / `登録` / `変更` / `削除` | 1日分の作業・明細をまとめて扱う。`取得` は内容の SHA-256 を `更新版` として返し、`変更` で一致しなければ `CONFLICT` を返す。同じ日付の二重登録は `DUPLICATE` |
| Tools 連携 | `検索` / `作業登録` / `作業変更` / `作業削除` / `内容登録` / `内容変更` / `内容削除` | `aidiy_dialy_control` 用の作業・明細単位の操作。内部認証はこの7操作で、直接 loopback 接続かつ `X-AiDiy-Diary: tools` の場合だけ受け付ける |

- 作業ID は C採番の `T日誌作業`（初期値 10000）で払い出す。Apps の起動時に日誌 DB の最大作業ID を C採番へ引き継ぐため、Core DB を作り直しても重複しない。
- 現行実装では、有効な利用者であれば `利用者ID` を指定して他の利用者の日誌も操作でき、監査項目には操作主体を記録する。無効な利用者を新規の登録先にすると `USER_INACTIVE` を返す。
- 現行実装では、同じ利用者の1日分につき作業30件、全作業の明細合計100行、全添付の合計15 MiBまで。各明細には最大20ファイルを添付でき、1ファイルは1バイト～5 MiB。要求本文全体の上限は36 MiBで、これを超えると `PAYLOAD_TOO_LARGE` を返す。入力エラーの応答には本文や添付の値を含めない。
- 回帰テストは `checks/test_diary.py`。

#### V系 View Endpoint

- コア、マスタ、トランザクション、在庫推移の JOIN / 集計表示。
- DB VIEW は作らず、Router 内の SELECT + JOIN で実装する。

#### S系 Scheduler / Special

- `S配車_週表示`、`S配車_日表示`。
- `S生産_週表示`、`S生産_日表示`。

#### A系 AI / Advanced

- `AIコア`: WebSocket + マルチベンダー AI + Code CLI パネル。
- `A会話履歴`: 会話履歴保存。
- `Aタスク要求` / `Aタスク明細`: AIタスク自動実行（backend_taskteam が管理、単独アプリ aidiy_task から操作）。明細は `先行SEQ` による DAG で、直列だけでなく水平の並行分岐を含む自由なタスクフローを定義でき、フロー図はクリティカルパス基準で表示する。
- `Aチーム要員`: backend_taskteam のエージェント要員マスタ。初期要員 `admin` は削除不可。

#### X系 Experimental

- `Xテトリス`、`Xインベーダー`、`Xリバーシ`、`X立体リバーシ`、`Xドッグファイター`、`X鈴鹿ライダー`、`X鈴鹿ラリー`。
- `X世界の絶景`、`X太陽系`、`X動画再生BGM`、`Xビデオ`。
- `X自己紹介`。

### 業務サンプル概要

| サンプル | 主な構成 |
|----------|----------|
| 配車管理 | `M配車区分`、`M車両`、`T配車`、`V配車`、`S配車_*` |
| 生産管理 | `M生産区分`、`M生産工程`、`M商品`、`M商品構成`、`T生産`、`V生産`、`S生産_*` |
| 資材在庫管理 | `M商品`、`T商品仕入`、`T商品売上`、`T商品棚卸`、`V商品推移表` |
| 売上伝票の発行・印刷 | `M税率区分`、`M税率設定`、`T商品売上`、`F文書発行`、`F文書内容`、`F文書印刷` |
| 日誌 | `T日誌` API、専用 DB の `T日誌作業` / `T日誌明細`、Web の一覧・編集、`aidiy_dialy_control` |

### 明細型パターン

`M商品構成`・`T生産` ではヘッダー行と明細行を単一テーブルで管理します。T日誌の作業・明細は別テーブルのため、このパターンには含めません。

```text
ID    | 明細SEQ | 意味
------+---------+----------------
P001  | 0       | ヘッダー行
P001  | 1       | 明細行
P001  | 2       | 明細行
```

代表例:

- `M商品構成`: 商品構成ヘッダー + 材料明細。
- `T生産`: 生産指示ヘッダー + 材料払出明細。

## AI コアの設定キー一覧

AIコアは、テキスト、音声、画像、ファイル、コード支援を統合する多パネル UI です。

| 種別 | 役割 |
|------|------|
| `CHAT_AI_NAME` | テキストチャット。`google_agy` は公式 agy の Google ログインを利用し、モデルは `CHAT_GOOGLE_AGY_MODEL`（既定 `gemini-helium`） |
| `LIVE_AI_NAME` | 音声リアルタイム対話 |
| `PREDICTION_AI_NAME` / `PREDICTION_*_MODEL` | 内部RESTでプロジェクト履歴から次のユーザー入力を予測。AGY、Pi、AiDiy Gemini、AiDiy Codex を含む設定は [設定管理](<../_AIDIY/knowledge/backend_server,設定管理(conf).md#default_config-のキー構成>) を参照 |
| `DECISION_AI_NAME` / `DECISION_*_MODEL` | AI判断の方式とモデル。AGY は保存済み Google ログインを使うテキスト専用方式 |
| `CODE_AI1_NAME`〜`CODE_AI6_NAME` | code1〜code6 のコード支援 |
| `TASK_AI_NAME` / `TASK_AI_MODEL_plan` / `_do` / `_check` | backend_taskteam の AIタスク自動実行 |
| `TEAM_AI_NAME` / `TEAM_AI_MODEL_plan` / `_do` / `_check` | backend_taskteam の AIチーム依頼実行 |

TASK / TEAM のモデルは plan（計画）/ do（実施）/ check（検証）の3種指定です。

Code AI の有効値は `claude_sdk`、`claude_cli`、`copilot_cli`、`codex_cli`、`antigravity_cli`、`agy_cli`、`grok_cli`、`muse_cli`、`opencode_cli`、`aidiy_hermes`、`aidiy_pi`、`aidiy_gemini`、`aidiy_codex` などを想定します。`aidiy_gemini` は Diag の `aidiy_gemini_models_info.json` を参照し、`agy_cli` とは別の実行経路です。`aidiy_codex` は `~/.aidiy/bin/codex/aidiy_codex` にビルド済みの環境だけで候補に出ます。候補は `aidiy_codex_models_info.json` の `<区分>/<モデル名>` で。区分ごとの接続（Responses / Chat Completions / Anthropic Messages）は Hermes / Pi に合わせてある（`command_codex/AGENTS.md`）。

`agy_cli` は既存の `antigravity_cli` と別の Code AI です。モデル既定値は `CODE_AGY_CLI_MODEL`。Google OAuth で取得した `google_agy_models_info.json` を会話用 `google_agy` と共有しますが、接続・会話継続と設定値は共有しません。
