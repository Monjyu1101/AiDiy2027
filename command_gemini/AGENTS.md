# command_gemini

AiDiy の表示版は `0.75.0+aidiy`。上流の nightly 版・コミットは [再移植ガイド](再移植の進め方.md#基準と対象) を参照。Google API に送る上流の版情報や npm の依存バージョンは表示変更の対象外。

AiDiy 版は起動時に本家の更新を問い合わせず、通知も自動更新も行いません。更新するときは AiDiy の同期後に Gemini セットアップでバンドルを作り直します。

本家 [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) の
`3b93d2adadb078e516eb71c51b97d5150ff05c15` を基にした AiDiy 版です。
[LICENSE](./LICENSE) と上流の著作権表示は維持します。独立の `.git` は置きません。
上流更新時は [再移植の進め方.md](./再移植の進め方.md) を参照してください。

## 起動

Pi と同様、AiDiy ルートの `python _setup.py` で Gemini を選択、または
`python command_gemini/_setup.py --auto` で単独導入できます。
依存を固定版で同期してバンドルを作り、`aidiy_gemini` の起動確認後に登録します。
ルートの `--build` でも再ビルド、`--launchers-only` は依存を変えずランチャーだけを修復します。
Diag のランチャーでは Pi の次に表示し、選んだプロジェクトで確認後、Term を起動します。通常は YOLO ですが、組織ポリシーの禁止やフォルダの信頼設定を優先します。個別確認は `--approval-mode=default`、対話の読み取り専用は `--approval-mode=plan`。入力予測と Navi の専用モードは別で、YOLO を適用しません。

解除はルートの `python _cleanup.py` で Gemini を選択するか、
`python command_gemini/_cleanup.py` で実行します。依存物・ビルド成果物は残すこともできます。
単独 cleanup はこの配置先のランチャーと生成物だけが対象で、Google の認証・設定、
会話履歴、Diag の一覧、ソース、他の CLI は変更しません。
検証用: `python command_gemini/aidiy/setup_cleanup_test.py`。バンドル後、`node --test command_gemini/aidiy/mcp_integration_test.mjs` でローカル MCP と予測の分離を確認できます。

| モデル指定 | 接続先 |
|---|---|
| `google_oauth/<モデルID>` | 現在も上流 Gemini CLI の Google ログインを利用できるアカウントに限る。[一般利用者・AI Pro/Ultra では終了](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals?hl=ja)。 |
| `google_chat/<モデルID>` | `_config/AiDiy_key.json` の `google_key_id` で Google API に接続。 |
| `freeai_chat/<モデルID>` | 同ファイルの `freeai_key_id` で Google API に接続。 |

`--list-models` と画面のモデル名には経路を付け、Google へはモデルIDだけ渡します。
モデル一覧として読むのは、Diag が生成する `_AIDIY/aidiy_diag/aidiy_gemini_models_info.json` のみです。
`models` のキーは `google_oauth/gemini-4-neon` などの経路付きIDです。
Diag は OAuth の取得元 `google_oauth_models_info.json` と Google API・FreeAI の候補を専用一覧に合成します。
OAuth 候補は `aidiy_gemini` だけが実行します。Code・Navi・入力予測の `aidiy_gemini` 欄からも同じ CLI を起動し、他のエンジンには展開しません。
`model_info` はモデルIDごとの `max_tokens` と `effort_list` です。確認できない能力は記録しません。
候補がなくても `--model` にモデルIDを明示できますが、利用可能かは認証先の判断に従います。

同じ認証経路なら `/model` で変更し、保存指定で次回も使用します。
別経路へは `--model` で起動し直します。実行中にキーや認証経路を切り替えません。
AiDiy の設定からキーを読み、他の系統のキーにフォールバックしません。
MCP は `AiDiy_mcp.json` のローカル HTTP のみを取り込み、Gemini CLI の許可設定を維持します。
入力予測はツールなし、Navi の調査はプロジェクト内の一覧・検索・ファイル読取のみです。両方とも MCP・拡張・フックは起動しません。通常の起動では既存の承認設定が有効です。
A保護は同じプロジェクトのルールを読み、直接入力のチェックと AI 送信用コピーの伏字を行います。

A2A サーバー、SDK、VS Code 拡張、上流 CI、評価・性能・メモリ専用の試験は同梱しません。
CLI と Core のテスト・実行時資材は残します。
