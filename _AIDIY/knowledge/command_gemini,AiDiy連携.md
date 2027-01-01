# AiDiy Gemini の導入・モデル・MCP

- 本体は `command_gemini`、起動名は `aidiy_gemini`。表示版は `0.76.0 (2026.12.31) + AiDiy`（上流 [`0.76.0-nightly.20261230.g4b0312ccb`](https://github.com/google-gemini/gemini-cli/releases/tag/v0.76.0-nightly.20261230.g4b0312ccb) ベース）。通常セットアップと単独セットアップの両方に対応し、Diag の Pi の次に表示します。Windows の選択メニューは `scripts/cli_bat/_gemini_cli.bat`。
- AiDiy 起動時に API に伝える CLI 版は `0.76.0` です。[Google API の User-Agent](../../command_gemini/packages/core/src/core/contentGenerator.ts) の例は `GeminiCLI-tui/0.76.0/モデル名` です。[ACP の初期化応答](../../command_gemini/packages/cli/src/acp/acpRpcDispatcher.ts) の `agentInfo.version` も [getVersion()](../../command_gemini/packages/core/src/utils/version.ts) の数値版を使います。`--version`、起動画面、`/about` には AiDiy の更新日を含む版を表示し、npm の依存管理には上流の nightly 版を使います。
- `google_chat/...` は AiDiy の `google_key_id`、`freeai_chat/...` は `freeai_key_id` を使います。通常の Gemini API と FreeAI のキーを混ぜません。上流 Gemini CLI の Google ログインは [Google が一般利用者・Google AI Pro/Ultra について終了を告知](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals?hl=ja) しています。OAuth は許可済みアプリの `_config/AiDiy_key.json` の `google_oauth_client_id` と `google_oauth_client_secret` に設定し、ログイン先の利用資格を確認します。Diag のモデル一覧には `google_oauth` を載せません。Agy・別の API キーには切り替えません。
- 現行実装では、通常起動と `--list-oauth-models` の両方で `GEMINI_CLI_HOME` を引き継がず、ホーム配下の `~/.gemini/` を共有します。ファイル保存時の Google ログインは `oauth_creds.json`、アカウント情報は `google_accounts.json` です。暗号化保存が有効な場合は Gemini の認証ストアを使います。アクセストークンや更新トークンはプロジェクトや `_config/AiDiy_key.json` に転記しません。
- Diag は Pi と同じ候補・表示名・能力を経路付きにして実行用 `aidiy_gemini_models_info.json` を生成します。Google OAuth の一覧取得・出力は行わず、旧 `google_oauth_models_info.json` は書き込み成功時に削除します。対応が確認できた場合にだけモデル別の `max_tokens` / `effort_list` を書き出します。Code・Navi・入力予測・VS Code 拡張の Gemini 選択では、同じ配置先の `aidiy_gemini` を起動します。他のエンジンへ OAuth 候補や認証は渡しません。
- Web・Avatar・Diag の「AI設定再起動」では、入力予測の方式として `aidiy_gemini` を手動選択できます。モデル候補は Diag の一覧を参照します。`auto` の優先順は変わりません。
- 通常実行の MCP は `_config/AiDiy_mcp.json` から AiDiy のループバック HTTP だけを取り込み、`/sse` は同じ endpoint の `/mcp` に変換します。既存の Gemini ユーザー設定・組織設定・ツールの許可／拒否を尊重します。入力予測はツールなし。Navi は作業フォルダ内の一覧・検索・読取だけを使い、MCP・拡張・フックを起動しません。
- Windows の日本語 IME は Gemini CLI の標準動作を利用し、Pi 専用の補正は流用しません。外部 CLI 委譲は Pi と同じ実行基盤を使用します。Discord / Slack 用のエンジン選択は今回のモデル通信とは別です。

実装箇所と試験は [AGENTS.md](../../command_gemini/AGENTS.md)、[再移植の進め方](../../command_gemini/再移植の進め方.md) を参照。

通常起動では YOLO を使いますが、組織の禁止設定・フォルダの信頼制限は解除しません。個別確認は `--approval-mode=default`。Navi・入力予測は上記の制限を維持します。本家の更新通知・自動更新は使わず、AiDiy 同期後の Gemini セットアップで更新します。

認証済みの `agy.exe` を使う場合は、チャットの `google_agy` またはコードの `agy_cli` を指定します。これは `agy.exe` を直接起動する方式で、Antigravity の認証を `aidiy_gemini` へ移す方式ではありません。API キー経路を明示したときは AiDiy の設定を読み、上流 CLI のキー入力画面には切り替えません。

## Pi と同じモデルを使う

Diag の書込で `aidiy_pi_models_info.json` と同じ候補・表示名・能力から Gemini 専用一覧を生成します。Gemini側のJSONは従来の `models` / `model_info` と経路付きIDを維持します。Google OAuth一覧は生成しません。

OpenAI OAuth の例: `aidiy_gemini --model openai_oauth/gpt-6.2-sol`。必要ならDiagに掲載されたエフォートを `,high` のように付けます。認証はPiと同じ `${CODEX_HOME:-~/.codex}/auth.json` を使い、APIキーへ代用しません。Google以外の経路にはNode.js 22.18以降と `command_pi` のセットアップ済み依存が必要です。

`--list-models --output-format json` で全候補を確認できます。同じプロバイダ内は `/model`、認証経路の変更は `--model` で起動し直します。初回起動は一覧のOpenAI OAuthを優先し、保存済み選択があれば維持します。

API/OAuthではGemini自身がツール実行と承認を担当し、モデル通信だけをPiの既存実装で処理します。外部CLIは通常YOLO時だけ委譲し、Navi・入力予測・読み取り専用では使いません。応答は完成単位で返し、トークン数はローカル概算です。埋め込みはこの経路では使えません。

変更後はGeminiバンドルを再生成し、`pi-runtime.test.mjs` / `pi-cli.test.mjs` とDiagの `google-oauth-info.check.mjs` を実行します。後者は旧Google OAuth出力の非復活と、Piとの候補・能力の一致も検証します。実認証・有料生成はテストに使用しません。

## WSL で再移植パッチを確認する場合

[再移植の照合](../../command_gemini/再移植パッチ例/README.md) で、内容を変えていない多数のファイルまで差分になる場合は、`git ls-files --stage -- command_gemini/LICENSE` と `test -x command_gemini/LICENSE && echo executable` を比較します。WSL の `/mnt/c/` では Git で `100644` の通常ファイルにも実行権限が見えることがあります。Windows 側の作業ツリーには Windows の Python を使います。Linux 側で検証するときは Linux のファイルシステム上に Git の実行属性を保った作業コピーを用意し、未コミットの変更と新規ファイルも反映してから正逆の照合と再生成を行います。元のツリーの全ファイルに一括で `chmod` をかけないでください。
