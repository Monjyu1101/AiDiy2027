# AiDiy Gemini セットアップ・ランチャーのセルフテスト

| 項目 | 確認内容 |
|---|---|
| 単独 setup | 隔離した Linux 環境で `python command_gemini/_setup.py --auto`。npm 固定依存同期とバンドル生成、共有・個別ランチャーの登録後に、`aidiy_gemini --version` と `--list-models --output-format json` が成功。 |
| 単独 cleanup | 同じ隔離環境で `python command_gemini/_cleanup.py --auto`。登録とビルド生成物が消え、ソースと lockfile は保持。自動テストでも依存物の保持選択・他の CLI や認証設定の保持・リンク先を辿らないことを確認。 |
| Diag | 標準・ミニ・アイコンメニューで Pi の次。Pi と同じ黄色の帯に GEMINI と表示。標準で未導入のカードは操作不可、コンパクト表示は導入済みのみ。起動要求は選択したフォルダと固定 ID だけを渡し、承認省略フラグを付けない。 |
| 確認していない範囲 | Windows / macOS 実機での起動と対話入力、実 Google OAuth / API リクエスト。 |

回帰テスト: `python command_gemini/aidiy/setup_cleanup_test.py`、`node --test frontend_diag/checks/cli-launch.check.mjs frontend_diag/checks/standard-launch-rows.check.cjs frontend_diag/checks/mini-cli-ui.check.cjs frontend_diag/checks/icon-menu.check.cjs`、`node frontend_diag/ui/verify.mjs`。

追加確認: `aidiy_logs/sse` の設定を `/mcp` へ正規化。ローカルの合成 MCP で `tools/list` と許可済み `tools/call` を実行し、拒否対象がサーバーへ届かないことを確認しました。合成保護文字列を含むツール応答は次の AI 送信時に伏字になります。入力予測はツール登録なし、Navi は作業域の一覧・検索・読取だけで、いずれも MCP 呼び出しなし。実 Google OAuth と Windows 実機は未確認です。

## 2026-12-11 再検証

基準: AiDiy2027 `e0c6389`。Linux のクリーンな作業コピーで npm 固定依存・lockfile 検証、ビルド、バンドルが成功。AiDiy ランチャーでは `0.75.0+aidiy`、上流のバンドル直起動では `0.75.0-nightly.20261208.g47337ee16` と表示。

- 120件合格: 認証・ルート・環境変数の保護107、バージョン表示4、Diag の OAuth／実行用モデル一覧5、セットアップ／解除3、バンドルを使ったローカル MCP・A保護・Navi・入力予測の組合せ1。
- 再移植パッチ第6版を、文書がリンクだったツリーに正方向で適用して変更後と一致。現行ソースに対する逆方向チェックも成功。
- 同期ツリー検査: リンクがあった `837a6c8` は `120000 command_gemini/docs/CONTRIBUTING.md` を報告して停止。修正後の `4263d35` と基準 `e0c6389` は合格。`_auto.bat` の安全条件は変更なし。
- X自己紹介の静的 HTML に表示版・OAuth の対象範囲・起動方法があることを確認。Windows/macOS の実機、IME、実 Google アカウントの OAuth/API は未検証。

### 承認・更新・認証案内の追加検証

Linux の再ビルド済みバンドルで通常起動の YOLO を確認しました。上流の更新通知・自動更新を両方オンにした隔離設定でも、対話起動中に npm の版確認と更新バナーは発生しません。AiDiy の API 経路を明示した場合に上流のキー入力画面が出ないこと、OAuth 設定が未登録の場合に案内を出して停止することも検証しました。Diag からの起動には引き続き確認が必要です。

関連テストは計404件合格・1件スキップ。読み取り専用と Navi・入力予測、MCP の明示拒否は維持しています。Windows 実機と実アカウントの認証は未確認です。

## 2026-12-31 再検証

[本家の 12 月 30 日版](https://github.com/google-gemini/gemini-cli/releases/tag/v0.76.0-nightly.20261230.g4b0312ccb)（`00d49ba`）を基準に、AiDiy の表示を `0.76.0+aidiy` に更新。Windows と Linux（WSL の Ubuntu）で、ランチャーの `--version` と対話中の `/about` がこの版を表示し、バンドルを直接起動すると `0.76.0-nightly.20261230.g4b0312ccb` を表示することを確認した。

- Windows で単独セットアップ後、日本語と空白を含む作業フォルダから登録済みランチャーを起動。モデル一覧の JSON と不正なモデル指定時の終了コード 2 を確認した。
- Windows の ConPTY と Linux の PTY に模擬応答を接続し、起動直後の `/about`、`/model` の接続先変更、選択と推論レベルの保存、会話の分離、終了を確認した。Windows では日本語の文字列が欠けずに渡った。コマンドの初回読み込みと再読み込みを遅らせる試験で、`/about` がチャットに送られないことも確認した。
- Linux の変更関連テストは Core と CLI の計 79 ファイルで 4,186 件合格、11 件スキップ。Windows でシンボリックリンクの作成権限が必要な試験は Linux で検証した。セットアップと解除、Pi の模擬認証、ローカル MCP、A保護、Diag の候補と起動処理も検証した。
- Pi の旧版（1.5.2）と更新版（1.12.0）で連携試験を各 4 件実行し、すべて合格した。ツール定義が `tools` と `input` 内の `additional_tools` のどちらにある場合も、模擬サーバー経由でファイルの読み取りと結果の返却を確認した。
- [再移植パッチ](../../../command_gemini/再移植パッチ例/README.md) 7 本を手順に沿って適用し、ファイルの内容と Git のモードを照合した。適用後は AiDiy の対象 2,663 ファイル、逆適用後は上流の 3,089 ファイルと一致した。
- [検証スクリプト](../../../command_gemini/再移植パッチ例/verify.py) で Google OAuth の固定値を除いた差分も含めて再生成し、Windows と Linux の両方で 7 本が収録内容とバイト単位で一致した。バージョン・実行属性・未追跡の追加ファイルの扱いも確認した。
- [再移植の手引き](../../../command_gemini/再移植の進め方.md#クリーンビルドと起動確認) に従って Windows で書き出したソースをクリーンビルドした。Core 137 件、CLI 266 件、ローカル MCP 1 件が合格し、セットアップ・解除は 8 件合格、1 件スキップ。AiDiy ルートで実施した Pi・Diag・ランチャーの連携試験は 71 件合格した。

実アカウントでの認証、外部 AI へのリクエスト、Windows の IME による手入力、macOS 実機は未検証。

## 2027-01-01 表示版と通信版の確認

- ランチャーの `--version` と対話画面の `/about` は `0.76.0 (2026.12.31) + AiDiy`。括弧内は AiDiy 版の更新日。バンドルを直接起動した場合は配布元の `0.76.0-nightly.20261230.g4b0312ccb` を維持する。
- Windows の配布用バンドルで `google_chat` と `freeai_chat` の生成要求を捕捉した。どちらも `User-Agent` の CLI 版は `0.76.0`。ACP の初期化応答の `agentInfo.version` も同じ値だった。実サービスへの送信は行っていない。
- [MCP 結合試験](../../../command_gemini/aidiy/mcp_integration_test.mjs)で模擬 Google API の `User-Agent` とローカル MCP の `clientInfo.version` を `package.json` の数値版と照合した。Windows で Pi 連携を含む6件が成功した。
- [ランチャーの試験](../../../command_gemini/aidiy/pi-cli.test.mjs)では隔離したホームを使い、通常起動と `--list-oauth-models` の両方で、作業ツリー内を指す `GEMINI_CLI_HOME` が引き継がれないことを確認した。個人の OAuth トークンは使っていない。
- [再移植パッチ](../../../command_gemini/再移植パッチ例/README.md) 7 本を照合し、正方向で同梱版 2,663 ファイル、逆方向で本家 3,089 ファイルが一致した。 Git の実行属性を保った Linux 側の作業コピーでも再生成し、Windows で作った 7 本とバイト単位で一致した。
