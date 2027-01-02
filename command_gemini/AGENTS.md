# command_gemini

APIキーは `_config/AiDiy_key.json` のみから取得し、環境変数・`.env`・別の保存APIキーへのフォールバックや、キーの環境変数への書き出しを行わない。AiDiy 起動時は IDE の信頼変更後も `.env` を読まず、組織の制約を再確認して選択中の認証経路を維持する。OAuthは各CLIの共有ログインを使用する。 外部機能へ委譲する際の例外は、[全体方針](../AGENTS.md)の条件を満たす呼び出しに限る。同梱ライブラリの既定動作を理由にAiDiy内部で環境変数を使わない。

AiDiy の表示版は `0.76.0 (2026.12.31) + AiDiy`。上流の nightly 版・コミットは [再移植ガイド](再移植の進め方.md#基準と対象) を参照。AiDiy から Google API に送るクライアント版は `0.76.0`。npm の依存と配布元の識別には上流の nightly 版を維持します。

AiDiy 版は起動時に本家の更新を問い合わせず、通知も自動更新も行いません。更新するときは AiDiy の同期後に Gemini セットアップでバンドルを作り直します。

本家 [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) の
`00d49bae856eb7a2d3b722ec0830fce3f00dac5c` を基にした AiDiy 版です。
[LICENSE](./LICENSE) と上流の著作権表示は維持します。独立の `.git` は置きません。
上流更新時は [再移植の進め方](./再移植の進め方.md) と [修正サンプルの照合・再生成](./再移植パッチ例/README.md) を参照してください。
AiDiy ルートで `python -X utf8 command_gemini/再移植パッチ例/verify.py` を実行すると、版番号と現行ソースへの逆適用を確認できます。`--upstream` に基準タグのあるローカル Git リポジトリを渡すと、OAuth の固定値と検査用キー形式の固定文字列を除いた基準で、全ソースの内容と実行属性も照合します。再生成した差分の削除行にも元の値を残しません。

## 起動

Pi と同様、AiDiy ルートの `python _setup.py` で Gemini を選択、または
`python command_gemini/_setup.py --auto` で単独導入できます。
依存を固定版で同期してバンドルを作り、`aidiy_gemini` の起動確認後に登録します。
ルートの `--build` でも再ビルド、`--launchers-only` は依存を変えずランチャーだけを修復します。
Diag のランチャーでは Pi の次に表示し、選んだプロジェクトで確認後、Term を起動します。通常は YOLO ですが、組織ポリシーの禁止やフォルダの信頼設定を優先します。個別確認は `--approval-mode=default`、対話の読み取り専用は `--approval-mode=plan`。入力予測と Navi の専用モードは別で、YOLO を適用しません。

解除はルートの `python _cleanup.py` で Gemini を選択するか、
`python command_gemini/_cleanup.py` で実行します。依存物の削除を選ぶと、ビルド成果物に加えて
Vitest の `packages/{cli,core}/coverage/` と `packages/{cli,core,test-utils}/junit.xml`、
生成コメントのある `packages/devtools/src/_client-assets.ts` も削除します。依存物を残すとこれらも残ります。
単独 cleanup はこの配置先のランチャーと生成物だけが対象で、Google の認証・設定、
会話履歴、Diag の一覧、ソース、他の CLI は変更しません。
検証用: `python command_gemini/aidiy/setup_cleanup_test.py`。バンドル後、`node --test command_gemini/aidiy/mcp_integration_test.mjs` でローカル MCP と予測の分離を確認できます。

| モデル指定 | 接続先 |
|---|---|
| `google_oauth/<モデルID>` | 現在も上流 Gemini CLI の Google ログインを利用できるアカウントに限る。[一般利用者・AI Pro/Ultra では終了](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals?hl=ja)。 |
| `openai_oauth/<モデルID>` | Codex CLI の共有ログイン。Pi と同じ OAuth 通信を使用。 |
| `openai_chat/...` / `claude_chat/...` / `openrt_chat/...` など | Pi と同じ共通設定・通信処理を使用。 |
| `<外部CLI区分>/<モデルID>` | Pi と同じ CodeAI 実行基盤へ委譲。通常の YOLO モード専用。 |
| `google_chat/<モデルID>` | `_config/AiDiy_key.json` の `google_key_id` で Google API に接続。 |
| `freeai_chat/<モデルID>` | 同ファイルの `freeai_key_id` で Google API に接続。 |

`--list-models` と画面のモデル名には経路を付け、Google へはモデルIDだけ渡します。
モデル一覧として読むのは、Diag が生成する `_AIDIY/aidiy_diag/aidiy_gemini_models_info.json` のみです。
`models` のキーは `google_chat/gemini-4-neon` などの経路付きIDです。
Diag は `piModelsInfo()` と同じ入力から、Pi と同じ候補・表示名・能力を専用の経路付き形式に合成します。Google OAuth の取得・出力は行わず、旧 `google_oauth_models_info.json` は書き込み成功時に削除します。
Code・Navi・入力予測の `aidiy_gemini` 欄からも同じ CLI を起動します。これらの候補にも Google OAuth は含めません。
`model_info` はモデルIDごとの `max_tokens` と `effort_list` です。確認できない能力は記録しません。
Google 系は候補がなくてもモデルIDを明示できます。他社API・OAuth・外部CLIは専用一覧にある候補だけを実行します。初期選択の保存がなければ一覧の OpenAI OAuth を優先します。

`/model` には Diag の Gemini 専用一覧にある経路付き候補を表示します。Pi と同じ入力から生成され、外部 CLI の候補は通常の YOLO 時のみ選択できます。
同じ接続先ならその場でモデルを変更します。別の接続先を選ぶと、確認後に同じ端末で新しい会話を起動し、元の会話や起動時の依頼文は引き継ぎません。Tab で次回の初期値への保存を切り替えます。サンドボックスなどで再起動できない場合は `--model` を使います。
AiDiy 版の入力欄と送信済みメッセージには半行の背景塗りを使わず、端末そのものの地色で表示します。
AiDiy の設定からキーを読み、他の系統のキーにフォールバックしません。
MCP は `AiDiy_mcp.json` のローカル HTTP のみを取り込み、Gemini CLI の許可設定を維持します。
入力予測はツールなし、Navi の調査はプロジェクト内の一覧・検索・ファイル読取のみです。両方とも MCP・拡張・フックは起動しません。通常の起動では既存の承認設定が有効です。
A保護は同じプロジェクトのルールを読み、直接入力のチェックと AI 送信用コピーの伏字を行います。

A2A サーバー、SDK、VS Code 拡張、上流 CI、評価・性能・メモリ専用の試験は同梱しません。
CLI と Core のテスト・実行時資材は残します。

## 共通プロバイダ通信

`packages/core/src/aidiy/providerGenerator.ts` が Gemini の ContentGenerator と `aidiy/pi-runtime.mjs` を接続します。Google以外は同梱Piのモデル通信・共有OAuthを利用し、API/OAuthでは会話・ツール実行・承認はGeminiが担当します。PiのエージェントCLIへ会話全体を渡す方式ではありません。Google API・FreeAIは既存のGoogle SDK経路を維持します。

共通通信には Node.js 22.18以降と `command_pi` のセットアップ済み依存が必要です。モデル一覧はGemini専用ファイルだけを読み、キーは共通設定、OpenAI/Grok OAuthは既存の共有ログインを要求ごとに使用します。認証できない経路を別のキーやプロバイダで代用しません。

`Authenticated with gateway /auth` は Gemini UI 内部の認証方式名で、外部サービスへの到達や応答を確認した表示ではありません。接続タイムアウト時はモデル区分・モデルIDと接続先ホストを表示します。`/model` で選択経路を確認し、同じ端末のネットワークや設定済みプロキシを確認してください。タイムアウトを理由に再認証や別経路への自動切替は行いません。

外部CLI候補は通常のYOLO時だけ委譲し、Navi・読み取り専用・入力予測の候補と実行から除外します。モデル応答は完成したメッセージ単位でGeminiに返します。トークン数はローカルの保守的概算、埋め込みは非対応です。

認証・会話・ツール・中止の検証は `node --test command_gemini/aidiy/pi-runtime.test.mjs command_gemini/aidiy/pi-cli.test.mjs`。合成OAuthと合成SSEを使い、実アカウントの生成・認証更新は行いません。

黒地の入力欄・対話の接続先変更は、バンドル後に `python command_gemini/aidiy/model_switch_pty_test.py` で検証できます（POSIX PTY と pexpect が必要、外部API通信なし）。
