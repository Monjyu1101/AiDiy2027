# AiDiy

## 本書の役割

このファイルは、AI エージェントが AiDiy の入口だけを短く把握するための最小メモです。
ここに手順、詳細仕様、個別の実装メモを追記しないでください。

詳しい情報は [AGENTS.md](./AGENTS.md) を参照してください。

## システム概要

AiDiy は、日本語を第一言語とするフルスタック業務システム開発テンプレートです。

- Backend: FastAPI + SQLAlchemy + SQLite（core 8091 / apps 8098）。
- Command Hermes: `aidiy_hermes` コード支援 CLI（常駐なし）。
- Command Pi: `aidiy_pi` コード支援 CLI（MIT の Pi を同梱、常駐なし）。Hermes と同じ区分名でモデル一覧・キー・OAuth・MCP を使う。
- Command Gemini: `aidiy_gemini`（`0.76.0 (2026.12.31) + AiDiy`、常駐なし）。同梱 Gemini CLI と Pi の共通モデル情報を使い、Google API／FreeAI、OpenAI OAuth などを接続先ごとに選ぶ。[導入・対応範囲](./_AIDIY/knowledge/command_gemini,AiDiy連携.md)
- Command Codex: `aidiy_codex` コード支援 CLI（Apache-2.0 の OpenAI Codex を同梱しビルドして `~/.aidiy/bin/codex` に配置、常駐なし）。Hermes / Pi と同じ区分名で `--model <区分>/<モデル名>` を使う。
- Backend Tools: MCP サーバーは Windows で22、Linux / macOS で21（日誌・エージェントハブ MCP を含み、Windows Control は Windows のみ）。OpenAI / Ollama 互換の Chat Completions も提供（8095）。
- Backend Local: OpenAI 互換の Gemma ローカル推論サーバー（ポート 8096）。
- Backend TaskTeam: AIタスク実行 + 定期タスクと複数AIエージェントのチーム活動を統合したサーバー（ポート 8093）。
- Frontend Diag: `aidiy_diag` の環境診断・設定・起動管理（ポート自動割り当て）。付箋メモ `aidiy_memo` も同梱。
- Frontend Web: Vue 3 + Vite + TypeScript の業務 UI。T日誌の一覧・編集は Apps の日誌 API と専用 SQLite DB を利用（8090）。
- Fファイリング（Core / Web）: F文書分類、F文書内容、F文書発行、F文書印刷。原本・改訂の保管、カメラとAI入力候補、売上伝票のPDF化、分類別の逐次印刷と共通の印刷確認に対応。[仕様・運用](./_AIDIY/knowledge/共通,文書ファイリング.md)。
- Frontend Avatar: Electron / Web デュアルモードの AI Avatar UI（ポート 8092）。
- Frontend Robo: Tiny:bit / Tiny:bit Plus・PieCar（Bluetooth / Wi-Fi Direct）・esp32dsp のPCリモコンと開発資料（実験的機能、標準セットアップ・一括起動の対象外）。[詳細](./frontend_robo/AGENTS.md)
- Frontend VS Code: VS Code 拡張 2 種（AIコアの各 Code CLI を選択し、未接続時は Hermes / Pi / Gemini を選択して直接実行する AiDiy (Code)、AIコアへ接続する音声会話の AiDiy (Live)）と単独起動版（常駐なし）。どちらも開発スペース（`aidiy_aide`）の部品としても動作。
- Frontend Discord: Hermes / Pi チャットと AIコア Live 音声会話をつなぐ任意起動の Discord Bot（接続パネル付き）。
- Frontend Slack: HTTPS の定期取得で Hermes / Pi チャットへ接続する任意起動の Slack Bot（音声なし）。Discord 版と双子の接続パネルで、両方をそろえて保守する。
- Frontend Navi: `aidiy_navi` の開発案内。ナビ・再評価は読み取り専用。「自動航行」を明示的にオンにすると、専用 Code がファイルを変更し、再評価を繰り返す。AIDE の「＋ Navi」からも開ける。
- Frontend AIDE: 開発スペース（宇宙をテーマにした AIDE 開発環境）。宇宙表示・左側エクスプローラー・読み取り専用ビューアの AiDiy AIDE。Code / Live や Git パネルを開ける。Git パネルは `aidiy_git` で単独起動もできる（ポート自動割り当て）。
- Frontend HUB: `aidiy_hub` でプロジェクトのハブを単独起動。AIDE配下・単独・Diag起動のCode／Naviがローカル直接HTTPで参加し、依頼・範囲・進捗・結果を共有。司令・担当は依頼ごとに決まる（Electron専用）。
- AI コア: チャット、音声、画像、ファイル、code1〜code6 のコード支援パネル。
- AIタスク: 要求を AI が明細へ分解し Code CLI で自動実行する画面と実行基盤。
- AIチーム: 複数の AI エージェントが目標を共有し、依頼と作業ループで協働する画面と実行基盤。

業務システム機能追加の手順は `docs/` を参照してください。
コアシステム機能調整の手順は [`_AIDIY/knowledge/_index.md`](./_AIDIY/knowledge/_index.md) を参照してください。
起動、依存関係、自動テスト、型チェックの手順は [`_AIDIY/knowledge/共通,開発環境運用手順.md`](./_AIDIY/knowledge/共通,開発環境運用手順.md) を参照してください。
`npm run build` は日常的な確認に使わず、配布物作成や明示依頼など理由が明確な場合だけ実行してください。

詳細な概要、サブシステム構成、文書インデックスは [AGENTS.md](./AGENTS.md) を参照してください。

著作権・利用条件は [LICENSE](./LICENSE) を参照し、既存表示と第三者資材の LICENSE / NOTICE を保持してください。
