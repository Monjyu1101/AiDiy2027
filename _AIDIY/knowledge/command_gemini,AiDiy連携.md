# AiDiy Gemini の導入・モデル・MCP

- 本体は `command_gemini`、起動名は `aidiy_gemini`。表示版は `0.75.0+aidiy`（上流 `0.75.0-nightly.20261208.g47337ee16` ベース。正式版への入れ替えではありません）。通常セットアップと単独セットアップの両方に対応し、Diag の Pi の次に表示します。Windows の選択メニューは `scripts/cli_bat/_gemini_cli.bat`。
- `google_chat/...` は AiDiy の `google_key_id`、`freeai_chat/...` は `freeai_key_id` を使います。通常の Gemini API と FreeAI のキーを混ぜません。上流 Gemini CLI の Google ログインは [Google が一般利用者・Google AI Pro/Ultra について終了を告知](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals?hl=ja) しています。OAuth は許可済みアプリの `AIDIY_GOOGLE_OAUTH_CLIENT_ID` と `AIDIY_GOOGLE_OAUTH_CLIENT_SECRET` を環境変数で用意し、ログイン先が候補を返した場合にのみ `google_oauth` を一覧に載せます。Agy・別の API キーには切り替えません。
- Diag は取得元 `google_oauth_models_info.json` と、実行用 `aidiy_gemini_models_info.json` を分けます。対応が確認できた場合にだけモデル別の `max_tokens` / `effort_list` を書き出します。Code・Navi・入力予測・VS Code 拡張の Gemini 選択では、同じ配置先の `aidiy_gemini` を起動します。他のエンジンへ OAuth 候補や認証は渡しません。
- 通常実行の MCP は `_config/AiDiy_mcp.json` から AiDiy のループバック HTTP だけを取り込み、`/sse` は同じ endpoint の `/mcp` に変換します。既存の Gemini ユーザー設定・組織設定・ツールの許可／拒否を尊重します。入力予測はツールなし。Navi は作業フォルダ内の一覧・検索・読取だけを使い、MCP・拡張・フックを起動しません。
- Windows の日本語 IME は Gemini CLI の標準動作を利用し、Pi 専用の補正は流用しません。Pi の外部 CLI パススルーや Discord / Slack 用の選択肢を Gemini が備えているとは扱いません。

実装箇所と試験は [AGENTS.md](../../command_gemini/AGENTS.md)、[再移植の進め方](../../command_gemini/再移植の進め方.md) を参照。

通常起動では YOLO を使いますが、組織の禁止設定・フォルダの信頼制限は解除しません。個別確認は `--approval-mode=default`。Navi・入力予測は上記の制限を維持します。本家の更新通知・自動更新は使わず、AiDiy 同期後の Gemini セットアップで更新します。

認証済みの `agy.exe` を使う場合は、チャットの `google_agy` またはコードの `agy_cli` を指定します。これは `agy.exe` を直接起動する方式で、Antigravity の認証を `aidiy_gemini` へ移す方式ではありません。API キー経路を明示したときは AiDiy の設定を読み、上流 CLI のキー入力画面には切り替えません。
