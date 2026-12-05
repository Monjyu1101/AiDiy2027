# frontend_avatar 実装概要

## 本書の目的

このファイルは `frontend_avatar` の構成、実装方針、主要な入口を示す概要ドキュメントです。
起動、変更チェック、IPC 追加、VRM / VRMA、音声処理などの HowTo は `_AIDIY/knowledge` に移動しています。
AI エージェントは、本書に個別手順や一時的な作業メモを追記しないでください。
業務システム機能追加は `../docs/` の開発ガイドを優先し、コアシステム機能調整は `../_AIDIY/knowledge/_index.md` を入口にします。

## HowTo 参照先

| 目的 | 参照先 |
|------|--------|
| Electron / Web 両対応の変更チェック | [`../_AIDIY/knowledge/frontend_avatar,変更チェック.md`](../_AIDIY/knowledge/frontend_avatar,変更チェック.md) |
| Electron IPC 追加 | [`../_AIDIY/knowledge/frontend_avatar,ElectronIPC追加手順.md`](../_AIDIY/knowledge/frontend_avatar,ElectronIPC追加手順.md) |
| VRM / VRMA 追加 | [`../_AIDIY/knowledge/frontend_avatar,VRM_VRMA追加手順.md`](../_AIDIY/knowledge/frontend_avatar,VRM_VRMA追加手順.md) |
| アバター表示、VRMA 再生、表示選択 UI | [`../_AIDIY/knowledge/frontend_avatar,frontend_web,アバター表示とVRMA.md`](../_AIDIY/knowledge/frontend_avatar,frontend_web,アバター表示とVRMA.md) |
| xneko / xeyes ウィジェット | [`../_AIDIY/knowledge/frontend_avatar,xneko_xeyesウィジェット追加手順.md`](../_AIDIY/knowledge/frontend_avatar,xneko_xeyesウィジェット追加手順.md) |
| 音声入力・音声再生 | [`../_AIDIY/knowledge/backend_server,frontend_avatar,AI音声処理.md`](../_AIDIY/knowledge/backend_server,frontend_avatar,AI音声処理.md) |
| AI WebSocket packet | [`../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIコアWebSocket仕様.md`](../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIコアWebSocket仕様.md) |
| AI モデル設定 | [`../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIモデル設定変更手順.md`](../_AIDIY/knowledge/backend_server,frontend_avatar,frontend_web,AIモデル設定変更手順.md) |

## 概要

`frontend_avatar` は AIコア専用の Avatar クライアントです。
Electron デスクトップアプリと通常 Web ブラウザの両方で動作します。
Avatar は選択プロジェクトを持たず、Electron のプロファイルは配置元 `_AIDIY/aidiy_avatar/electron/` に保存します。ユーザーホーム・旧保存先へのフォールバックは行いません。

| 項目 | Electron モード | Web モード |
|------|----------------|-----------|
| 判定 | `!!window.desktopApi` | `!window.desktopApi` |
| 認証 storage | `localStorage` | `sessionStorage` |
| UI | 複数 BrowserWindow | 左アバター + 右タブ |
| パネル | IPC で show / hide | `アクティブタブ` |
| API | `/core` proxy / config（本番は core 8091 直結） | `/core` proxy / 動的 URL |

Web 版 AI 画面は `/AiDiy` 系の route / query で role を表現します。
Electron 版は BrowserWindow の role を main process で管理します。

## 技術スタック

- Vue 3 + Vite + TypeScript。
- Electron。
- Three.js。
- `@pixiv/three-vrm`。
- `@pixiv/three-vrm-animation`。
- WebSocket。
- BroadcastChannel。
- Monaco Editor。

## ファイル構成

| パス | 役割 |
|------|------|
| `launch.mjs` | `aidiy_avatar` の独立起動。Vite renderer と Electron を管理 |
| `electron/dev-start.cjs` | `npm run dev` の Vite・TypeScript 監視・Electron 起動 |
| `electron/main.ts` | BrowserWindow、IPC、パネル制御 |
| `electron/preload.ts` | renderer へ `desktopApi` を公開 |
| `electron/AIDE窓配置.cjs` | 親プロセス専用の窓配置スナップショットの検証・復元（core / chat / file / image / code1〜code6） |
| `electron/alone-transport.ts` | 単独起動時の内部認証。`frontend_aide/host/src/internal-auth.ts` と同じ境界で、秘密を renderer に渡さず要求ごとに読み直す |
| `electron/dev-filter.cjs` | 開発時の electronmon 出力から WebRTC / WGC のノイズログを除き、Electron 終了時に electronmon も止める |
| `src/AiDiy.vue` | 認証、接続、role / panel 状態、Web layout の中心 |
| `src/main.ts` | renderer 初期化 |
| `src/api/client.ts` | REST API client（`apiClient` = core） |
| `src/api/websocket.ts` | AI コア WebSocket |
| `src/api/config.ts` | API URL（`CORE_BASE_URL`）、モデル設定、VRM / VRMA 定数 |
| `src/components/` | AIコア、Avatar、音声、チャット、コードなどの各パネル |
| `src/dialog/` | AI 設定などの dialog |
| `public/vrm/` | VRM モデル |
| `public/vrma/` | VRMA モーション |

## ウィンドウ設計

主な WindowRole:

- `login`
- `core`
- `chat`
- `file`
- `image`
- `code1`〜`code6`
- `settings`

Electron では role ごとに BrowserWindow を持ちます。
Web では単一ページ内でコアのパネルを表示します。Task / Team は独立アプリ `aidiy_task` / `aidiy_team` に分離しています。

## 状態同期

同じ公開元・ブラウザの保存領域を共有する画面間の状態同期には BroadcastChannel `avatar-desktop-sync` を使います。Electron と通常ブラウザの間を中継する仕組みではありません。
パネル表示状態、セッション、必要な snapshot は `src/AiDiy.vue` を中心に構築します。

`frontend_web` と異なり、Vue Router / Pinia 中心の構成ではありません。

## AI 接続

- REST API は認証、設定取得、初期化に使う。
- WebSocket はチャット、音声、画像、ファイル、コードパネルのリアルタイム通信に使う。
- WebSocket の packet 形式は `AIコアWebSocket仕様.md` を参照する。

## 実装時の入口

- IPC を触る場合は `electron/main.ts`、`electron/preload.ts`、`src/env.d.ts`、renderer 利用箇所をセットで見る。
- 接続まわりは `src/api/config.ts`、`src/api/client.ts`、`src/api/websocket.ts` をセットで見る。
- アバター表示は `AIコア_アバター.vue`、`AIコア_自立身体制御.ts`、`AIコア_自動カメラワーク.ts` を起点に見る。
- 音声は `AIコア_音声処理.ts` の `AudioController` を起点に見る。
- Web と Electron の差分は `_AIDIY/knowledge/frontend_avatar,変更チェック.md` を先に確認する。

## 動作モードと 3D アバター

frontend_avatar は Electron デスクトップアプリと通常 Web ブラウザの両方で動作します。

| 項目 | Electron モード | Web モード |
|------|----------------|-----------|
| 判定 | `window.desktopApi` あり | `window.desktopApi` なし |
| 認証 Storage | `localStorage` | `sessionStorage` |
| UI | 複数 Electron ウィンドウ | 左アバター + 右タブ |
| アクセス | `http://127.0.0.1:8092` | `http://127.0.0.1:8092` |

主な技術:

- Electron。
- Three.js。
- `@pixiv/three-vrm`。
- `@pixiv/three-vrm-animation`。
- WebSocket。
- BroadcastChannel `avatar-desktop-sync`。

### 3D アバター

- VRM モデルを Three.js で表示する。
- VRMA モーションを `public/vrma/` から再生する。
- 背景透過により Electron の透明フレームレスウィンドウと重ねられる。
- マイク入力 / AI 音声出力のレベルを口パクや演出へ反映する。
