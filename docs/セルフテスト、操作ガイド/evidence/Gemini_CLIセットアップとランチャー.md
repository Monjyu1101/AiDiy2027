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
