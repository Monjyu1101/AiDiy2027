# frontend_aide 実装概要

製品名は **AiDiy AIDE（Agent Integrated Development Equipment）**、起動コマンドは `aidiy_aide`。アプリ識別子は `aide`、プロジェクト内の専用保存先は `_AIDIY/aidiy_aide/` を使用する。

AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / CPU は AiDiy の正式なサブシステムであり、本フォルダが10種類のVue 3画面を所有し、別途ローカル専用のGitパネル（aidiy_git）を持つ。VS Code拡張はCode / Liveだけ、単独起動はGitを含め11種類。Task / Team はAvatarから移設した独立版で、専用bundleと独立した認証・ウィンドウを使う。Web／Avatar内の旧Task／Team画面・入口は撤去済み。

全体のコンセプトは **開発スペース（宇宙をテーマにした AIDE 開発環境）**。プロジェクトを宇宙（フォルダ＝銀河、ファイル＝星・惑星）として見せ、人はソースをほぼ触らずに「眺める・辿る・読む・頼む」で開発する。本文の編集は Code / Live を通じて AI に任せ、ビューアは読み取り専用を保つ。エクスプローラーでは明示操作によるコピー・名前変更・新規作成・確認付きのゴミ箱移動を提供する。Code / Live は単独起動・VS Code 拡張を維持したまま、開発スペースの部品としても動作させる（3つの使い方を壊さない）。説明文では見た目を宇宙、画面の文字は「フォルダ」「ファイル」など一般名で書く。

- ルート直下は起動入口（`launch.mjs` / `server.mjs` / `desktop.cjs`）、セットアップ・解除、設定・説明に限定する。Electronの内部処理は `デスクトップ/`、検索・解析・履歴・エクスプローラー操作のAPIは `ファイル機能/`、PTYは `aidiy_term/`、Markdown表示は `viewer/`、VS Code用HTMLは `host/src/` に置く。
- 画面・通信・描画・補助処理は `src/components/` の日本語機能フォルダにまとめ、独立ダイアログは `src/dialog/` に分ける。Task / Team は専用 bundle の機能内構成を維持する。共通表示と下書き連携は各画面から共有し、同じ概念の別名部品やアプリ別コピーを増やさない。
- Code / Liveの通信・VS Code拡張ホストは `host/`、ファイルAPI・Office表示は `viewer/` に統合する。Discord・Slack（`frontend_channels`）は `host/` の共通処理を利用する。AIコアと共通の Hermes / Pi 実行基盤を使用し、UIに秘密情報を渡さない。Codeのオフライン利用はHermes / Piを選択して直接実行する。
- ポートは自動割り当て。ElectronとWebで同じVue画面を使う。Browser / HUBはElectron専用で、通常Webへの切り替えは行わない。
- AIDEのElectron版は「＋ Term」「＋ Code」「＋ Live」で同じプロジェクトの別ウィンドウを開く。Web版は画面内タブ。別窓はAIDEの利用モード・セッションとの連携を必須とする。「終了」は子窓を閉じて起動画面へ戻す。タイトルバーの×は確認後にAIDE全体を閉じる。オンライン判定はTermと同じtoolsポートのpingを使う。toolsの接続喪失では作業セッションと子窓を維持し、tools復帰時に再接続する。起動・権限・終了連携はElectronメインプロセスで管理する。
- AIDEの利用開始は手動。利用開始後は Term / Browser / Code / CPU と、Git 管理を確認できたプロジェクトの Git パネルを開ける。オンラインでは Navi / Live / Avatar / Task / Team も使う。Browserはオフラインでも起動・操作でき、AI解析だけtools接続中に有効とする。宇宙表示と文書ビューアは読み取り専用。
- コンポーネント破棄時は購読、タイマー、描画、マイク、接続を片付ける。
- HUBはAIDEのHUBボタンまたは単独 `aidiy_hub` で開始する。同じプロジェクトのAIDE配下・単独Code / Naviをローカル直接HTTPで検出する。連携は新規窓でオフ、オンにした窓だけ実行に参加する。HUBは参加者0でも開始でき、実行は2参加者以上で行う。HUBボタンは共通の折りたたみ・長押し移動を持つ独立子窓を開き、通常起動はプロジェクト別の前回位置を使用する。LDでは標準位置から他のパネルと同時に20ステップで移動し、Code / Naviの連携オン・オフもSV時の値に戻す。開いているCodeを参加させ、Naviの診断後は「Code実行」を押して仲間へ委任する。診断完了だけでは実行しない。デスクトップの `エージェントハブ.cjs` が窓と実行を管理し、Toolsの `aidiy_agents_hub_control` がcoredbに保存する。操作とHTTP共有の範囲は [エージェントハブ連携](../_AIDIY/knowledge/frontend_aide,エージェントハブ連携.md) を参照。
- 自作ソースには既存の著作権・利用条件の定型文を維持する。第三者ライセンスは配布物へ含める。
- 実装変更は画面を撮影して確認する。手順はREADMEと `_AIDIY/knowledge/` に記載する。

- Termは `ターミナルパネル.vue`（xterm.js）と `aidiy_term/term.mjs`（WebSocket）を使い、`aidiy_term/term-process.mjs` / `aidiy_term/term-worker.mjs` が端末ごとのPTYとプロセス終了を管理する。端末は通常のシェル権限を持ち、ファイルビューアだけが読み取り専用。TermにはVS Code拡張を作らない。
- setup の表示順は AIDE → Term → Browser → Navi → Code → Live → HUB → TASK → TEAM → Git → CPU。通常・縮小メニューとVR起動欄では Live の後に HUB / TASK / TEAM を続けて表示する。全体startの自動起動対象は従来どおりで、HUB / Navi / Browser / Git は独立コマンドや Diag から手動起動し、Task / Team / CPU は全体 start の個別選択（既定OFF）でも起動できる。共有依存物は各アプリの停止・解除後に片付ける。

- Navi は独立した開発案内画面。目標・作業項目・推定達成率・次のプロンプトの作成と再評価は読み取り専用。HUB参加中は自動航行を使わず、診断後の「Code実行」で連携先へ明示的に委任する。HUBに参加していない場合は、自動航行を明示的にオンにすると右側に埋め込んだ専用Codeへ提案を送り、成功後に再評価する。Codeはファイル変更を伴う通常実行で、総合評価100%・3回連続の改善なし・失敗・対象変更などで停止する。停止要求は変更済みファイルの取り消しではない。単独起動は `aidiy_navi`、AIDEでは「＋ Navi」から複数窓を開く。

- Git はリポジトリのルートで `aidiy_git` を実行すると単独起動します。Git が利用できない、または現在地に有効な `.git` がない場合は、画面を開かず端末に理由を表示します。未管理フォルダでは手動の `git init`／`git clone` を案内し、既存リポジトリの配下ではルートへの移動だけを案内します。Diag などから作業フォルダを明示して起動する場合は、従来どおり指定フォルダかその直下のリポジトリを開けます。
- CPUは `aidiy_cpu` で単独起動できる小型のホスト使用率画面。AIDE子窓と同じVue部品・計測APIを使い、Core / Toolsへの接続を必要としない。単独サーバーは計測と状態読込だけを公開し、ファイル操作・AI・Term起動は許可しない。DiagのCPUアイコンと全体startの個別選択（既定OFF）からも起動する。

## 開発スペースの考え方

AiDiy AIDE の中心となる画面は `frontend_aide/src/components/開発スペース/` が所有し、`frontend_aide/viewer` はファイルAPI・Office表示を担当します。AiDiy の**開発スペース**（宇宙をテーマにした AIDE 開発環境）は、作業フォルダを眺め、探し、中身を読むための開発用 UI です。目指すのは「ソースをほぼ触らない AIDE」で、人は宇宙で全体を眺め、エクスプローラーで辿り、ビューアで読み、変更は部品として呼び出す Code / Live を通じて AI に任せます。

- フォルダを銀河、ファイルを星・惑星として1階層ずつ表示する。
- 左上のバーガーボタンで左側のエクスプローラーを開閉し、右側でコード・画像・フォルダ内容を表示する。
- ビューアは読み取り専用。起点日時以降の更新を明滅・金色表示で可視化する。
- Node.js、Vue 3、Canvas 描画、Monaco Editor で構成する。AIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / CPU の画面と依存物は `frontend_aide` で共有する。
- 全体のセットアップ・起動・クリーンアップに組み込み済み。単独起動コマンドは `aidiy_aide`、ポートは固定せず自動割り当て。

ファイルAPI・Office表示は [viewer/AGENTS.md](./viewer/AGENTS.md) を参照してください。

## Navi 概要

Navi は `frontend_aide` が所有する開発案内画面です。`aidiy_navi` で単独起動するか、AIDE の「＋ Navi」から開きます。ナビ・再評価は読み取り専用で、目標・作業項目・推定達成率・次のプロンプトを表示します。「自動航行」を明示的にオンにすると、専用 Code が提案を実行してファイルを変更し、完了後に再評価します。自動航行の許可は保存せず、再表示時はオフです。全体 start の個別自動起動対象ではありません。

## Vue共通画面と配置規則

現行のAIDE / Term / Browser / Navi / Code / Live / HUB / TASK / TEAM / CPUの画面は `frontend_aide` のVue部品を使用します。VS Code拡張はCode / Liveのみ、単独実行はGitを含め11種類です。エクスプローラーは `frontend_aide/src/components/ファイル閲覧/ファイル一覧.vue` に集約し、選択と検索マークを宇宙表示へ通知します。既存の `frontend_aide/host` は拡張ホスト・Code の Hermes / Pi 実行・Live音声基盤、`frontend_aide/viewer` はファイルAPI・Office表示資産を提供します。旧起動入口からもVue版へ進みます。詳細は `_AIDIY/knowledge/frontend_aide,Vue共通画面変更手順.md` を参照してください。

Diag / Navi / Code / Live / Term / AIDE / Discord / Slack の独自実装は、日本語の機能名で配置し、共通処理は所有元から再利用します。`src`・`checks`・`scripts`・`dist` などの規約名、公開起動入口、配布URL、IPC/API・保存キーは互換性のため維持します。画面の所有元は Diag が `frontend_diag/diag/ui`、Memo が `frontend_diag/memo/ui/src`、Navi / Code / Live / Term / AIDE / Task / Team / Browser / CPU が `frontend_aide/src`、Discord が `frontend_channels/discord/panel`、Slack が `frontend_channels/slack/panel` です。
