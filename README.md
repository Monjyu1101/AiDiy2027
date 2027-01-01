# AiDiy - README

開発スペースは **AiDiy AIDE（Agent Integrated Development Equipment）**。`aidiy_aide` で起動します。

## 本書の目的

この README は、**AiDiy の初回セットアップ、起動、停止、クリーンアップ** を素早く確認するための入口です。

詳細設計や実装ルールは次を参照してください。

- [A保護：AI 送信前の文字列保護](./_AIDIY/knowledge/共通,A保護.md)（設定・一時解除・適用範囲）
- [AGENTS.md](./AGENTS.md)
- [backend_server/AGENTS.md](./backend_server/AGENTS.md)
- [command_hermes/AGENTS.md](./command_hermes/AGENTS.md)
- [command_gemini の AiDiy 連携](./command_gemini/AGENTS.md)（[再移植の進め方](./command_gemini/再移植の進め方.md)）
- [command_pi の AiDiy 連携](./_AIDIY/knowledge/command_pi,AiDiy連携.md)（Pi 本体の開発規則は [command_pi/AGENTS.md](./command_pi/AGENTS.md)）
- [command_codex/AGENTS.md](./command_codex/AGENTS.md)（同梱 Codex への変更点は [変更点と最新版再移行要点](./command_codex/変更点と最新版再移行要点.md)）
- [backend_tools/AGENTS.md](./backend_tools/AGENTS.md)
- [backend_local/AGENTS.md](./backend_local/AGENTS.md)
- [backend_taskteam/AGENTS.md](./backend_taskteam/AGENTS.md)
- [frontend_web/AGENTS.md](./frontend_web/AGENTS.md)
- [frontend_avatar/AGENTS.md](./frontend_avatar/AGENTS.md)
- [frontend_robo/AGENTS.md](./frontend_robo/AGENTS.md)（実験的機能）
- [frontend_diag/AGENTS.md](./frontend_diag/AGENTS.md)
- [frontend_aide/AGENTS.md](./frontend_aide/AGENTS.md)
- [frontend_channels/slack/AGENTS.md](./frontend_channels/slack/AGENTS.md)
- [frontend_aide/host/AGENTS.md](./frontend_aide/host/AGENTS.md)
- [frontend_channels/AGENTS.md](./frontend_channels/AGENTS.md)
- [frontend_channels/discord/AGENTS.md](./frontend_channels/discord/AGENTS.md)
- [frontend_aide/viewer/AGENTS.md](./frontend_aide/viewer/AGENTS.md)
- [docs/](./docs/)

---

## プロジェクト概要

**AiDiy** は、日本語識別子を前提にしたフルスタック業務システムのテンプレートです。

- バックエンド: FastAPI + SQLAlchemy + SQLite
- Command Hermes: `command_hermes` / `aidiy_hermes`（`1.1.2 (2026.12.31) + AiDiy`。Hermes Agent の CLI に AiDiy のモデル選択・認証を連携）
- Command Gemini: `command_gemini` / `aidiy_gemini`（`0.76.0 (2026.12.31) + AiDiy`）。本家 Gemini CLI の nightly が土台。Diag が Pi と同じ候補から生成する専用のモデル一覧で、Google API／FreeAI、OpenAI OAuth などを切り替えます。Google OAuth は一覧に含めず、認証済み agy.exe を使う場合は別経路です。[導入・認証・MCP](./_AIDIY/knowledge/command_gemini,AiDiy連携.md)
- Command Pi: `command_pi` / `aidiy_pi`（`1.12.0 (2026.12.31) + AiDiy`。MIT の Pi に AiDiy のモデル一覧・キー・OAuth・MCP を連携）
- Command Codex: `command_codex` / `aidiy_codex`（OpenAI Codex 0.180.0 が土台の `0.180.0 (2026.12.31) + AiDiy`。Rust でビルドし `~/.aidiy/bin/codex` に配置）
- Diagの「モデル一覧」を再取得・書込すると、対応モデルのコンテキスト上限と選択可能なエフォートを各CLIで利用できます。Hermes／Piは対応するAPI／OAuthモデルでも `/model` から選択できます。
- フロントエンド Diag / Memo: `aidiy_diag` の環境診断・設定・起動管理と、`aidiy_memo` の付箋メモ（Node.js + Vue 3 + Electron / Web）
- バックエンド Tools: FastAPI + Python MCP SDK。MCP サーバーは Windows で22、Linux / macOS で21。SSE / Streamable HTTP と stdio bridge に対応し、OpenAI / Ollama 互換の Chat Completions も提供します。全サーバーの一覧は [backend_tools/AGENTS.md](./backend_tools/AGENTS.md) を参照してください。
- バックエンド Local: `backend_local`（ポート 8096、OpenAI 互換の Gemma ローカル推論サーバー）
- バックエンド TaskTeam: `backend_taskteam`（ポート 8093、AIタスク実行 + 定期タスクと複数AIエージェントのチーム活動を統合した FastAPI）
- フロントエンド Web: Node.js + Vue 3 + Vite + TypeScript + Pinia
- フロントエンド Avatar: Node.js + Vue 3 + Vite + TypeScript + Electron
- フロントエンド Robo（実験的機能）: `frontend_robo` に Tiny:bit / Tiny:bit Plus・PieCar（Bluetooth / Wi-Fi Direct）・esp32dsp のPCリモコン、機器側プログラム、日本語ガイドを収録。標準構成とは独立。[使い方](./frontend_robo/README.md)
- フロントエンド VS Code: Node.js + Vue 3 共通画面 + TypeScript + VS Code Extension API + Electron（AiDiy (Code) / AiDiy (Live) の 2 拡張と単独起動版。さらに開発スペース `aidiy_aide` の部品としても動作、常駐なし）
- フロントエンド Slack: Node.js + Vue 3 接続パネル + Electron / Web + TypeScript（HTTPS定期取得によるHermes / Piチャット、音声なし）
- フロントエンド Discord: Node.js + Vue 3 接続パネル + Electron / Web + TypeScript + discord.js（Hermes / Pi チャットと AIコア Live 音声接続、任意起動の Bot）
- フロントエンド Navi: `aidiy_navi` で開く開発案内画面。ナビ・再評価は読み取り専用で、目標・作業項目・推定達成率・次のプロンプトを表示します。「自動航行」を明示的にオンにすると、専用 Code がファイルを変更し、完了後に再評価します
- フロントエンド AIDE（開発スペース）: Node.js + Vue 3 + Canvas 2D + Monaco Editor + Electron（宇宙をテーマにした AIDE 開発環境。Code / Live を部品として組み込んだ `aidiy_aide`、ポート自動割り当て）
- 常駐バックエンドは **5 サーバー構成**
  - `core_main.py` : `8091`
  - `apps_main.py` : `8098`
  - `tools_main.py` : `8095`
  - `local_main.py` : `8096`（`_start.py` のデフォルトは起動しない）
  - `taskteam_main.py` : `8093`（`/task/*` と `/team/*`）
- 補助 CLI として `command_hermes` / `command_pi` / `command_codex` を統合
  - `aidiy_hermes` / `aidiy_pi` / `aidiy_codex` : on-demand 実行のコードエージェント CLI（`aidiy_codex` はビルド後に利用可能）
- Web フロントは `8090`
- Avatar フロントは `8092`

### 主な特徴

- **開発スペース（宇宙をテーマにした AIDE 開発環境）** — プロジェクトを宇宙に見立て、フォルダは銀河、ファイルは星・惑星として浮かびます。目指すのは「ソースをほぼ触らない AIDE」。宇宙で全体を眺め、エクスプローラーで辿り、読み取り専用のビューアで中身を読み、変更は Code（コード支援）と Live（音声会話）に頼んで AI に任せます。起点日時より後に AI が更新したファイルは明滅し、どこが変わったかをひと目で見つけられます。Code / Live は単独起動・VS Code 拡張のまま使え、さらに開発スペースの部品として AIDE の中から同じプロジェクトで呼び出せるため、AIDE 開発への応用が広がります。`aidiy_aide` で起動します
- **エージェントハブとオーケストレーション** — AIDEの「HUB」、Diag、または単独の `aidiy_hub` から、同じプロジェクトの作業窓をつなぎます。Code／Navi右側の内蔵Codeで「HUB連携」をオンにし、普段の入力欄から送信すると、その会話が依頼を取りまとめます。連携は既定オフ、依頼の実行は2参加者以上です。HUBの「AI状況」「依頼」「履歴」で参加窓、進捗、結果を確認できます。重なる書込みは待機し、自動マージはしません。[使い方](./_AIDIY/knowledge/frontend_aide,エージェントハブ連携.md)。
- **Browser の撮影と貼り付け** — カメラボタンで表示中のページをPNGとして保存し、同じ画像をクリップボードへコピーします。資料への貼り付けや、Code／Liveへの下書き連携に使えます。
- **ファイリング管理（上部メニュー → F文書）** — F文書分類で分類を管理し、F文書内容で開発資料・領収書などの原本と改訂を保管・検索します。カメラ画像や取引先PDFから分類・日付・取引先・伝票番号・金額の入力候補を作り、確認して登録できます。新規DB作成時は原本から索引を復元し、発行・印刷履歴は復元しません。[F文書 操作編](./docs/セルフテスト、操作ガイド/セルフテスト,frontend_web,F文書編.md)
- **印刷スプーリング制御** — 保存済みの売上伝票をF文書発行でPDF化。F文書印刷は停止状態から始まり、開始後に分類別（未指定なら既定）のプリンターへ、待機依頼を1件ずつ送ります。ブラウザー手動印刷はサーバーのキューやSumatra PDFを使いません。受付と印刷完了を分け、F文書内容・印刷で文書ごとの確認を共用します。 [運用手順](./_AIDIY/knowledge/共通,文書ファイリング.md)
- **商品売上・仕入の税額** — 商品と取引先の設定から、標準・軽減・非課税を区分して伝票単位で集計。編集画面の「内容」タブで、見出しの右側（狭い画面では下）に入力中の試算を表示します。
- **マルチ Code CLI 対応** — `claude_sdk` / `claude_cli` / `copilot_cli` / `codex_cli` / `antigravity_cli` / `agy_cli` / `grok_cli` / `muse_cli` / `opencode_cli` / `aidiy_hermes` / `aidiy_pi` / `aidiy_gemini` / `aidiy_codex`（ビルド済みの場合）を切り替えて、`code1`〜`code6` の6コードパネルで同時並走
- **Antigravity / Agy** — Windows の実行ファイルは `agy.exe`。従来の Code AI は `antigravity_cli`、保存済み Google ログインを使う場合はコードで `agy_cli`、テキストチャットで `google_agy` を選びます。Diag の「導入状況」では「Antigravity CLI」が標準配置を管理し、「agy.exe」が PATH・標準配置・VS Code 拡張の検出結果を表示します。[Agy の運用手順](./_AIDIY/knowledge/backend_server,AGY-Googleログイン運用.md)
- **AIタスク自動実行** — 要求を登録すると AI が明細タスクへ分解し、`backend_taskteam` が Code CLI で実行。カンバン方式でも垂直の流れ作業だけでもなく、先行SEQ（複数指定可）で水平の並行分岐を含む**自由なタスクフロー**を定義でき、**クリティカルパス**基準のフロー図で可視化・実行（単独アプリ aidiy_task から操作）
- **自己改善機構** — コードエージェントが修正後に変更を検出した場合、`_AIDIY/knowledge/` への知見整理を続け、次の作業で参照できるようにする
- **T日誌** — Web の「Tトラン」から、利用者・日付ごとの作業や作業時間、明細本文、画像・ファイルを記録します。一覧では日付範囲・利用者・プロジェクト・文字検索で全利用者の日誌を探せます。AI は `aidiy_dialy_control` から同じ日誌を検索し、作業・明細を登録・変更・削除できます。[日誌 MCP の仕様](./_AIDIY/knowledge/backend_tools,構成.md#t日誌の操作)
- **日本語ネイティブ** — テーブル名・API・コンポーネント名まで日本語で統一
- **AI 音声対話コーディング** — Avatar に話しかけながらコードを書き進められる
- **VS Code 拡張** — AiDiy (Code) はセカンダリサイドバーから AIコアへ接続して各 Code CLI を選び、未接続時は `aidiy_hermes` / `aidiy_pi` / `aidiy_gemini` を選択して直接実行します。選択コード添付、モデル選択、会話継続、停止、実行ログを利用できます。AiDiy (Live) は AIコアへ接続し、作業フォルダを共有した音声・文字のライブ会話を利用。どちらも `aidiy_code` / `aidiy_live` で単独ウィンドウ起動が可能。さらに開発スペース（`aidiy_aide`）の部品としても動作し、AIDE の「＋ Code」「＋ Live」から同じプロジェクトの Code / Live を開けます

---

## 0. 事前準備

### 必要なソフトウェア

| ソフトウェア | 目安 |
|---|---|
| Python | バックエンド・Hermes の宣言条件は 3.13 以上。uv が対象仮想環境を選択 |
| Node.js / npm | Pi を含む全体構成では Node.js 22.19 以降を推奨（`command_pi/package.json` は `>=22.19.0`）。モジュール別条件は下記参照 |
| Git | 最新版推奨 |
| uv | Python パッケージ管理に使用 |
| Electron / Vue 3 | 各モジュールの npm 依存として導入。グローバル導入は不要 |
| VS Code | Code / Live **拡張**を使う場合のみ。宣言条件 `^1.106.0`、単独 Electron / Web では不要 |

実際の条件は各 `pyproject.toml` / `package.json` と依存 metadata を参照します。新しい版数確認は警告して続行し、コマンド未導入・実行失敗はエラーとして扱います。Diag の従来からの Node.js 18 未満停止は維持します。詳しくは[モジュール別の実行環境](./_AIDIY/knowledge/共通,開発環境運用手順.md#モジュール別の実行環境)を参照してください。

### リポジトリ取得

```bash
git clone https://github.com/Monjyu1101/AiDiy2027
cd AiDiy2027
```

---

## 1. セットアップ

初回は次を実行します。

```bash
python _setup.py
```

`_setup.py` は対話形式で以下を実施します。開始前に Git / Node.js の前提を確認し、不足する場合は続行指定でも停止します。

1. 共通の Python / npm ツール確認と、選択したグローバルツールの導入・更新
2. Diag / Memo の UI・Electron・`aidiy_diag` / `aidiy_memo` ランチャーの準備（通常セットアップでは必須）
3. `backend_local` の `uv sync --upgrade`、選択した場合だけモデルの事前ダウンロード
4. `backend_tools` の依存導入。「MCP 設定を各クライアントのグローバル設定へ書き込みますか？」で `y` を選ぶと、Muse Code を含む各クライアントに `aidiy_*` を登録します。[Code CLI の MCP 設定](./_AIDIY/knowledge/command_hermes,backend_tools,CodeCLI_MCP設定.md#muse-code-の登録と接続を確認する)
5. `backend_server` の `uv sync --upgrade`
6. `backend_taskteam` の `uv sync --upgrade`
7. `frontend_web` の `npm install` と `npm update`
8. `frontend_avatar` の依存・Electron・ランチャーの準備
9. `command_hermes` の `.venv` 作成 / `uv sync --upgrade` / `aidiy_hermes` 登録試行
10. `command_pi` の `npm ci --ignore-scripts`、モデルデータ準備、`aidiy_pi` ランチャー登録（ソースから起動）
11. `command_codex` の `aidiy_codex` ビルド（既定 No。Rust・llvm-mingw が前提で、独立プロセスで実行し完了を待たない。release は 1 時間以上）
12. `frontend_aide` の共通 Vue 依存、AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU のセットアップ、ランチャー登録、VS Code CLI がある場合の Code / Live 拡張配置
13. Channels (Discord / Slack) を一括選択し、`frontend_channels/discord` と `frontend_channels/slack` の依存・パネル・ランチャーを準備

**Robo（実験的機能）は別セットアップです。** 必要な場合だけ `frontend_robo` で `python _setup.py` を実行します。AiDiy の標準セットアップ・一括起動には含まれません。[専用の準備と起動](./frontend_robo/README.md#共通の準備ビルド片付け)

通常セットアップでは、Git 未管理の配置先に `.git_local` を準備します。変更履歴の用途と扱いは [ローカル Git 管理](./_AIDIY/knowledge/共通,ローカルGit管理.md) を参照してください。

**Meta の Muse Code を使う場合**は、`aidiy_diag` の「アプリ起動」から「Muse Code」を開き、初回ログインを済ませます。「モデル一覧」で Muse Code をテストして「書込」を押すと、AI 設定で Code AI に `muse_cli` を選べます。モデルの `same` は Muse 側の選択を使います。[Muse Code の導入とモデル選択](./_AIDIY/knowledge/backend_server,muse_cli追加と実行パターン.md)

最後に Diag の headless 診断で導入状況とモデル情報を書き込みます。外部連携の認証試験は headless 対象外ですが、モデル一覧の取得など外部通信を行う処理はあります。Diag UI の開発用依存は `frontend_diag/ui` で `npm ci` により導入します。

依存導入はモジュールごとに異なり、Web・Code / Live などの `npm update` は宣言範囲内で依存を更新します。`package-lock.json` が変わる場合があるため、セットアップ前後の差分も確認してください。ランチャーだけの修復は `python _setup.py --launchers-only` です。確認なしで各項目を既定値のまま実行する場合は `python _setup.py --auto`（開始確認の `a=auto` と同じ）を使います。Node.js 系（Diag / Web / Avatar / Pi / Gemini / AIDE 群 / Channels）の依存同期・ビルド・ランチャー再配置だけを行う場合は `python _setup.py --build`（開始確認の `b=build` と同じ。Python 環境・モデル・共通設定・グローバル CLI は変更しない）を使います。ソースに変更がなく成果物が揃っていれば再利用します。`package-lock.json` 単独の変更は再実行の条件にしません。詳しくは [セットアップとビルドの再利用](./_AIDIY/knowledge/共通,開発環境運用手順.md#通常セットアップでの-nodejs-系の再利用) を参照してください。

補足:

- DB は SQLite です。
- Alembic は使いません。
- PostgreSQL 関連処理は現在の通常運用では使いません。
- API キー設定ファイル `_config/AiDiy_key.json` は初回起動時にひな形が生成されます。

---

## 2. 起動

### 推奨

```bash
python _start.py
```

`_start.py` は**対話形式**です。最初に「Diagを開始しますか？」を確認します（既定 Yes）。Yes では `aidiy_diag --auto` の画面へ起動管理を渡し、保存済みの起動設定を使って起動します。元の `_start.py` は終了するため、その後の操作は Diag のシステム起動画面で行います。

Diag を No にした場合は、以下を個別に選びます。

- バックエンド local（既定 No）、tools、core / apps、task / team
- Web（既定 Yes）、Avatar（既定 No）
- AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / Git / CPU の各単独画面（既定 No、ポート自動割り当て）
- Discord / Slack（既定 No）

Diag の選択にかかわらず、この配置先の既存プロセスを照合して停止対象を整理します。Diag を使う場合はその後に画面を開き、使わない場合は選択したサービスを順に起動します。Code / AIDE / Discord / Slack は通常の全体停止対象から除外されます。既定値は `scripts/起動対象.json` と `_start.py` の `collect_startup_choices()` を参照してください。

`aidiy_hermes` / `aidiy_pi` / `aidiy_gemini` / `aidiy_codex` は、AIコードパネルまたは端末から必要に応じて起動する CLI です。`aidiy_codex` はビルド後に利用できます。
Code / Live は全体起動の個別選択のほか、VS Code のコマンドパレットの **AiDiy Code: チャットを開く** / **AiDiy Live: ライブ会話を開く**、または `aidiy_code` / `aidiy_live` で起動できます。Code のオンライン利用と Live は `backend_server`（8091）が必要です。Code は AIコア未接続時に Hermes / Pi / Gemini を選択して直接実行でき、選んだ AI サービスの認証・通信は別途必要です。

`frontend_channels/` は外部接続チャンネル群の親ディレクトリです。`discord/` と `slack/` は同じ階層の独立モジュールで、将来のチャンネルもここへ追加します。構成と共通方針は [Channels README](./frontend_channels/README.md) を参照してください。

`frontend_channels/discord` は `_config/AiDiy_key.json` の `discord_*` を設定後、全体 `_start.py` で選択して起動します（デフォルト No）。`aidiy_discord` または `cd frontend_channels/discord && npm start` での個別起動も可能です。保存済みの設定（`_AIDIY/aidiy_discord/aidiy_discord.json`）があれば起動時に自動接続し、初回はモデル設定画面から始まります。専用テキストチャンネルへの普通の投稿に選択した Hermes / Pi が返信し、専用ボイスチャンネルへの入退室に合わせて AIコアとの音声会話を自動開始・終了します。導入と権限設定は [frontend_channels/discord/README.md](./frontend_channels/discord/README.md) を参照してください。

`frontend_channels/slack` は `_config/AiDiy_key.json` の `slack_*` を設定後、同じく全体 `_start.py` で選択するか `aidiy_slack` で起動します（デフォルト No）。Discord 版と双子の接続パネルで、専用チャンネルへの投稿にスレッドで返信します（HTTPS の定期取得、音声なし）。保存は `_AIDIY/aidiy_slack/aidiy_slack.json` です。導入は [frontend_channels/slack/README.md](./frontend_channels/slack/README.md) を参照してください。

Navi はセットアップ後に `aidiy_navi` で単独起動するか、AIDE の「＋ Navi」から開きます。全体 `_start.py` の自動起動対象ではありません。使い方は [frontend_aide/README.md](./frontend_aide/README.md) を参照してください。

Git パネルは AIDE の「＋」、Diag のアプリ起動、または `aidiy_git` から開きます。差分・履歴の確認、ステージ、コミット、リモートとの同期に使います。単独起動は Core / Tools への接続が不要です。[Git パネルの使い方](./frontend_aide/README.md#git-パネルaidiy_git)

Memo は通常の Diag 起動で保存済み付箋を復元し、`aidiy_memo` で付箋だけを起動することもできます。単体起動の保存先は配置元 AiDiy の `_AIDIY/aidiy_memo/` です。`aidiy_memo --new` は新規付箋を追加します。タイトル横の時計から期限を設定でき、15分前から期限欄が光り、到達すると付箋全体も明滅します。OSの動き軽減設定が有効でも表示します。[付箋の期限の使い方](./frontend_diag/README.md#付箋の期限)

CPU は `aidiy_cpu` でホストの CPU / GPU / RAM 使用率を表示します。Core / Tools への接続は不要で、Diag の CPU アイコンや全体起動の個別選択（既定 No）からも起動できます。 [CPU操作編](./docs/セルフテスト、操作ガイド/セルフテスト,aidiy_cpu,操作編.md)

### 個別起動

各例はリポジトリ直下から別々に実行します。以下は Windows の PowerShell 用です。Linux / macOS では `.venv/Scripts/python.exe` を `.venv/bin/python` に置き換え、bash で実行してください。

```powershell
# バックエンド Local（OpenAI 互換 Gemma、必要時のみ）
cd backend_local
.venv/Scripts/python.exe -m uvicorn local_main:app --reload --host 127.0.0.1 --port 8096 --ws-max-size 20971520

# バックエンド MCP
cd backend_tools
.venv/Scripts/python.exe -m uvicorn tools_main:app --reload --host 127.0.0.1 --port 8095 --ws-max-size 20971520

# バックエンド Core
cd backend_server
.venv/Scripts/python.exe -m uvicorn core_main:app --reload --host 0.0.0.0 --port 8091 --ws-max-size 20971520

# バックエンド Apps
cd backend_server
.venv/Scripts/python.exe -m uvicorn apps_main:app --reload --host 0.0.0.0 --port 8098 --ws-max-size 20971520

# バックエンド TaskTeam
cd backend_taskteam
.venv/Scripts/python.exe -m uvicorn taskteam_main:app --reload --host 0.0.0.0 --port 8093 --ws-max-size 20971520

# Command Hermes（対話 CLI）
cd command_hermes
.venv/Scripts/python.exe cli_main.py

# またはグローバル登録済みなら
aidiy_hermes

# Command Pi（登録済みランチャー。実行時のフォルダが作業場所）
aidiy_pi

# Command Codex（ビルド後。~/.aidiy/bin/codex に配置。進み具合は python command_codex/_build.py --status）
aidiy_codex --model openai_oauth/gpt-6-luna

# 付箋メモ（配置元のシステム付箋を表示）
aidiy_memo

# フロントエンド Web
cd frontend_web
npm run dev

# フロントエンド Avatar
cd frontend_avatar
npm run dev
```

### 起動後の URL

| サービス | URL |
|---|---|
| Web フロント | http://127.0.0.1:8090 |
| Core API Docs | http://127.0.0.1:8091/docs |
| Apps API Docs | http://127.0.0.1:8098/docs |
| Backend Local Docs | http://127.0.0.1:8096/docs |
| Backend TaskTeam Docs | http://127.0.0.1:8093/docs |
| Backend MCP 一覧 | http://127.0.0.1:8095/ |
| Backend MCP ツール一覧 | http://127.0.0.1:8095/{mcp_name}/list |
| Backend MCP SSE 接続 | http://127.0.0.1:8095/{mcp_name}/sse （例: `aidiy_chrome_devtools`） |
| Backend MCP Streamable HTTP 接続（Muse Code など） | http://127.0.0.1:8095/{mcp_name}/mcp |
| Avatar Web モード | http://127.0.0.1:8092 |
| Avatar Electron モード | `npm run dev` で Electron アプリ起動 |

現行実装では、`aidiy_dialy_control` と `aidiy_agents_hub_control` を含めて Windows で22、Linux / macOS で21の MCP サーバーを提供します。`aidiy_windows_control` は Windows のみです。[MCP の構成と接続先](./_AIDIY/knowledge/backend_tools,構成.md#提供-mcp)
`aidiy_chrome_devtools` は `session` パラメータ（省略時 `default`）で複数の Chrome を並行セッション管理でき、システムテストの自動実行など並行実行が可能です（使用後は `close_session` で破棄）。

### 初期ログイン

- `admin / ********`
- `leader / secret`
- `user / user`
- `guest / guest`
- `other / other`

注意:

- 初期データ投入は **admin が未存在のときだけ** 実行されます。
- 既存 DB がある場合、初期ユーザー情報は自動更新されません。

---

## 3. 停止

全体起動の通常停止では Code / AIDE / Discord / Slack は継続します。AIDE は自動再起動せず、cleanup 時に停止します。

### `_start.py` で起動した場合

Diag を No にしてターミナルで起動管理している場合は `Ctrl+C` を押してください。Diag を選んだ場合は、Diag のシステム起動画面から停止します。

### 手動で止めたい場合

`_stop.py` は現在ありません。必要ならポート使用プロセスを手動停止してください。

```powershell
netstat -ano | findstr :8090
netstat -ano | findstr :8091
netstat -ano | findstr :8098
netstat -ano | findstr :8093
netstat -ano | findstr :8096
netstat -ano | findstr :8095
netstat -ano | findstr :8092
taskkill /PID <pid> /F
```

補足:

- `_start.py` を再実行すると、対象ポートの既存プロセスは起動前に自動整理されます。
- バックエンドのみ再読込したい場合は `backend_server/temp/reboot_core.txt` または `backend_server/temp/reboot_apps.txt` を作成します。
- TaskTeam のみ再読込したい場合は `backend_taskteam/temp/reboot_taskteam.txt` を作成します。
- `command_hermes` / `command_pi` はポート待受しない CLI のため、必要なら `Ctrl+C` でその場のプロセスだけ停止します。

---

## 4. クリーンアップ

環境を渡し直す、または開発環境を整理したい場合は次を実行します。

```bash
python _cleanup.py
```

主に次を対話的に削除します。

- `.venv`
- `node_modules`
- `dist`
- `__pycache__`
- `temp`
- `logs`

現行のクリーンアップは、同じ OS ユーザーの別クローンも使う `~/.aidiy/datas/` の Core / Apps / 日誌 DB を保持します。DB の再作成は利用者が手動で行います。[DB 管理](./_AIDIY/knowledge/共通,開発環境運用手順.md#db-管理)

`_cleanup.py` は `command_hermes` の `.venv` / `venv` と Python キャッシュに加え、`frontend_aide/host` の配置済み拡張機能（Code / Live）、単独起動ランチャー（`aidiy_code` / `aidiy_live`）、`node_modules`、`dist`、`out` も削除対象として確認します。
`command_gemini` はランチャー・PATH と、選択した場合のみ依存・バンドルを削除します。Google の認証・設定とソースは保持します。

`command_pi` はランチャー / PATH、依存物と生成モデルデータを解除・削除し、利用者の `~/.pi/agent` の設定・認証・セッションは保持します。Diag の cleanup は `aidiy_memo` のランチャーも解除しますが、保存済み付箋は保持します。
`command_codex` は実行中のビルドを最初に中止し、選択に応じてビルド中間ファイル `~/.aidiy/cache/codex/target` を削除します（配置済みの `aidiy_codex`・設定・状態・ログは保持）。Electron の共有キャッシュ `~/.aidiy/cache/electron` も選択に応じて削除します。
Channels (Discord / Slack) は1項目として一括選択します（既定 Yes）。`frontend_channels/discord` と `frontend_channels/slack` の依存物・生成物・キャッシュが対象です。削除前に両方の実行パスを照合して Bot を停止し、全体監視の自動再起動も止めます。共通 `AiDiy_key.json` の Discord / Slack 設定は保持します。各フォルダの `_setup.py` / `_cleanup.py` を直接実行する場合は、その機能だけが対象です。

AIDE 群は全体クリーンアップで一括選択します（既定 Yes）。この配置先の各アプリの停止・ランチャー解除、Code / Live 拡張の解除、共有依存物の削除を行います。対象には `aidiy_git` も含みます。[クリーンアップ手順](./_AIDIY/knowledge/共通,クリーンアップ手順.md)
クリーンアップを実行すると、ファイル削除の前に、選択した対象に限らず全常駐サービスの待受プロセス（Avatar は残留 Electron も含む）を停止します。この作業コピーの Code / Live 単独実行と、tools の MCP 接続プロセスも終了します。ルート `_start.py` の監視中でも全常駐サービスが自動再起動の対象から外れ、クリーンアップ中や直後に再起動しません。

cleanup のために新しい Python / Node.js や対象仮想環境は要求しません（管理スクリプト自体を実行できる Python は必要）。選択したグローバル npm ツール・VS Code 拡張の解除には対応 CLI を使いますが、OS の Python / Node.js / VS Code 本体は削除しません。削除・解除に失敗した場合は場所を表示して終了コード 1 を返し、成功扱いにしません。

クリーンアップ後の残骸・資料確認は [cleanup後の確認](./_AIDIY/knowledge/共通,クリーンアップ手順.md) に従います。再起動には再度 `python _setup.py` が必要です。

---

## 5. よくある注意点

- `_start.py` は **CLI 引数で backend/web/avatar を切り替える方式ではありません**。起動時の対話で選びます。
- Claude 系のブラウザ自動操作を使う場合は `backend_tools` も起動してください。
- `_start.py` 起動時のバックエンドは `uvicorn --reload` なしです。コード変更を即反映したい場合は個別起動か reboot 機構を使います。
- `command_gemini` は常駐しません。全体 setup または `python command_gemini/_setup.py` で導入し、Diag の Pi の隣または `aidiy_gemini` から起動します。Windows の選択メニューは `scripts/cli_bat/_gemini_cli.bat` です。[Gemini 操作編](./docs/セルフテスト、操作ガイド/セルフテスト,aidiy_gemini,操作編.md)
- `command_hermes` / `command_pi` / `command_codex` は `_start.py` では起動しません。`python _setup.py` で導入（Codex はビルド）し、`aidiy_hermes` / `aidiy_pi` / `aidiy_codex` を必要時に実行します。
- Code / Live の単独画面は `_start.py` の個別起動対象です。VS Code 拡張自体は VS Code から開きます。拡張の設定や対応範囲は Code が `frontend_aide/host/README.md`、Live が `frontend_aide/host/aidiy_live/README.md` を参照してください。
- Web フロントの AI 画面ルートは **`/AiDiy`** です。
- Avatar は Electron と Web の両モードがあります。Web モードでは認証情報を `sessionStorage` に保持します。
- DB ファイルは `~/.aidiy/datas/core_v20261101.db`（Core・Task / Team）、`~/.aidiy/datas/apps_v20261212.db`（Apps）、`~/.aidiy/datas/diary_v20261211.db`（日誌）、`~/.aidiy/datas/files_v20261215.db`（ファイリング）です。

---

## 6. 次に読むもの

1. [AGENTS.md](./AGENTS.md)
2. [backend_server/AGENTS.md](./backend_server/AGENTS.md)
3. [command_hermes/AGENTS.md](./command_hermes/AGENTS.md)（Codex は [command_codex/AGENTS.md](./command_codex/AGENTS.md)）
4. [backend_tools/AGENTS.md](./backend_tools/AGENTS.md)
5. [backend_local/AGENTS.md](./backend_local/AGENTS.md)
6. [backend_taskteam/AGENTS.md](./backend_taskteam/AGENTS.md)
7. [frontend_web/AGENTS.md](./frontend_web/AGENTS.md)
8. [frontend_avatar/AGENTS.md](./frontend_avatar/AGENTS.md)
9. [frontend_diag/AGENTS.md](./frontend_diag/AGENTS.md) — Diag の診断・Vue 画面と Memo の付箋
10. [frontend_aide/AGENTS.md](./frontend_aide/AGENTS.md) — AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / CPU の共通 Vue 画面と Git パネル
11. [frontend_aide/host/AGENTS.md](./frontend_aide/host/AGENTS.md) — Code / Live の拡張ホスト・通信
12. [frontend_channels/discord/AGENTS.md](./frontend_channels/discord/AGENTS.md) — Discord の接続・Vue パネル
13. [frontend_channels/slack/AGENTS.md](./frontend_channels/slack/AGENTS.md) — Slack の接続・Vue パネル（Discord の双子）
14. [frontend_aide/viewer/AGENTS.md](./frontend_aide/viewer/AGENTS.md) — ファイルAPI・Office表示
15. [docs/開発ガイド/README.md](./docs/開発ガイド/README.md)
16. [セルフテスト・操作ガイド](./docs/セルフテスト、操作ガイド/_index.md) — 各アプリの操作手順、画面例、実施結果


## 著作権・ライセンス

Copyright (c) 2014-2027 Mitsuo KONDOU and contributors

AiDiy 独自部分の利用条件は [AiDiy 公開利用ライセンス v1.1](./LICENSE) を参照してください。非商用利用に限る公開ライセンスで、OSI が定義するオープンソースライセンスではありません。商用利用には事前に全著作権者の書面承諾が必要です。再配布時はライセンス全文と著作権表示を含めてください。

第三者のコード・ライブラリ・画像等は、それぞれのライセンスと表示を確認・保持してください。主な確認先は [Hermes の出典](./command_hermes/NOTICE.md)、[Pi 本体の MIT ライセンス](./command_pi/LICENSE)、[AIDE ビューアの第三者表記](./frontend_aide/viewer/web/THIRD_PARTY_NOTICES.txt)、[Discord パネル](./frontend_channels/discord/panel/THIRD_PARTY_NOTICES.txt)、[Slack パネル](./frontend_channels/slack/panel/THIRD_PARTY_NOTICES.txt)、[Diag UI](./frontend_diag/ui/THIRD_PARTY_NOTICES.txt) および各資材に付属する LICENSE / NOTICE です。この一覧は第三者資材の全件一覧ではありません。
