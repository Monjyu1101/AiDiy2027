# Codex 操作編 — 操作ガイドとセルフテスト

> 図は旧版での Windows 実機試験です。現行版の [0.180.0 再移植試験](evidence/12月Codex再移植_0.180.0.json)では、テスト用の接続先で操作と送信内容を確認しました。実サービスを使った試験の範囲は[確認結果](セルフテスト,共通,確認結果.md)を参照してください。

## 総合評価

**現行版は Windows で起動し、模擬接続と端末操作の23項目を確認しました。** 旧版では Diag から Term 内で起動し、警告・コマンド一覧・状態表示・モデル選択を確認しました。挨拶を1回送って返信を受け、`/quit` で終了しました。単体の `aidiy_codex` でも終了コード0を確認しました。

[PDF版](セルフテスト,aidiy_codex,操作編.pdf)を参照できます。

## 始める前に

`aidiy_codex` はApache-2.0のOpenAI CodexをAiDiyに同梱し、ビルドしたCode CLIです。実行ファイルは `~/.aidiy/bin/codex/aidiy_codex.exe` に置かれます。未ビルドの場合、Diagの「CODEX」は「未導入」と薄く表示されます。セットアップの「aidiy_codex のビルド」か `python command_codex/_build.py` で準備します（release版は時間がかかります）。

Diagで作業フォルダを選びます。起動ボタンの場所は[ランチャー編](セルフテスト,aidiy_diag,ランチャー編.md)、端末共通の操作は[Term操作編](セルフテスト,aidiy_term,操作編.md)を参照してください。Diagからの起動は確認なしで変更を許可する「YOLO mode」です。信頼できるプロジェクトだけで使います。

## 1. 起動

1. Diagの「アプリ起動」で「CODEX」を押します。
2. 「AiDiy Term / Codex」が開いたら、上部のプロジェクト名と接続済み、右下のToolsオンラインを確認します。
3. Codexの見出し、選択した作業フォルダ、権限の表示を確認します。入力欄にカーソルが出て文字を入力できれば起動成功です。

`aidiy_codex --version` を実行すると、次の1行が表示されます。

```text
0.180.0 (2026.12.31) + AiDiy
```

API に送る版は `n.n.n` です。新規設定では `0.180.0` を使い、`~/.aidiy/bin/codex/aidiy_codex_settings.json` に有効な `client_version` があれば引き継ぎます。MCP の `clientInfo.version` は本体の版 `0.180.0` です。

図101は旧版（v0.169.0）の画面です。現行版の見出しは `AiDiy CODEX` です。入力欄の下にモデルと作業フォルダが表示され、`/model` で候補を確認できます。

DiagからCodexが起動し、入力待ちになりました。

**図101：Diag起動画面**

![図101 Diag起動画面](images/セルフテスト,aidiy_codex,操作編/Codex_101_Diag起動画面.png)

右下に「1 warning · f2 to view」などと出た場合は、F2で内容を確認できます。複数あるときは→／←で前後の警告を見て、Escで閉じます。

図102の旧版で表示されたのは、利用者設定 `~/.codex/config.toml` の未対応の項目（`computer_use.windows.always_allowed_app_ids`）を無視したという通知です。警告があっても入力はできます。プロジェクトの `AGENTS.md` などの指示ファイルがCodexの読込上限（32,768バイト）を超えた場合も、ここに通知が出ます。

**図102：起動時の警告**

![図102 起動時の警告](images/セルフテスト,aidiy_codex,操作編/Codex_102_起動時の警告.png)

## 2. コマンド・会話・モデル

使える操作を調べるには、入力欄で `/` を入力します。コマンド候補が一覧で表示され、続けて文字を入力すると絞り込まれます。矢印キーで選び、Enterで実行します。

`/` の入力で、`/model` などのコマンド候補が表示されました。

**図201：コマンド一覧**

![図201 コマンド一覧](images/セルフテスト,aidiy_codex,操作編/Codex_201_コマンド一覧.png)

現在の状態を確認するには、`/status` が入力欄に表示されたことを確認してから Enter を押します。貼り付け直後に押してコマンドが入力欄に残ったときは、表示が落ち着いてから Enter を押します。`Model` はモデルと推論の強さ、`Model provider` は接続先、`Permissions` は許可範囲、`Agents.md` は読み込んだ指示ファイルです。設定変更やAIへの依頼は行わない読み取りコマンドです。

この画面の下には、利用アカウントのメールアドレス・ワークスペース・利用残量も表示されます。画面共有や撮影ではその部分を写さないようにします。掲載画像は `Agents.md` の行までです。

**図202：状態表示**

![図202 状態表示](images/セルフテスト,aidiy_codex,操作編/Codex_202_状態表示.png)

モデルを確認・変更するには `/model` を入力してEnterを押します。モデルの一覧が開き、現在のモデルに「(current)」が付きます。Enterで選択、Escで変更せずに戻ります。

選択画面で候補8件と現在の `GPT-6-Astra` を確認し、Escで閉じました。モデルは変更していません。

AiDiyのモデルは接続区分とモデル名の組で選びます。OpenAIではAPIキーとOAuthが別区分です。推論の強さを選ぶ画面が出る場合は、そのモデルが提示する候補から選びます。通常の Antigravity CLI は `antigravity_cli`、保存済みの Google ログインを使う Agy は `agy_cli` です。 [AGYの導入とモデル一覧の更新](../../_AIDIY/knowledge/backend_server,AGY-Googleログイン運用.md)

**図203：モデル選択**

![図203 モデル選択](images/セルフテスト,aidiy_codex,操作編/Codex_203_モデル選択.png)

### OpenAI OAuth の処理速度を選ぶ

1. `aidiy_codex` の対話画面で `/model` を開き、`openai_oauth/gpt-6.3-astra` など、Fast 対応のモデルを選びます。
2. 推論の強さを選ぶと「処理速度の選択」が開きます。**標準** または **Fast** を選び、Enterで確定します。Escで取り消すと前回の設定が残ります。Fast は[利用枠の消費が増えます](https://developers.openai.com/codex/speed/)。
3. 次回も、対応する `openai_oauth/` モデルでは最後に確定した速度を使います。対話画面で標準に戻すと、その後の直接実行にも反映します。速度の選択が表示されない場合は、モデルやアカウントの対応状況を確認してください。

**セルフテスト**　Fast を選び、再起動後に同じモデルの速度選択を開くと Fast が選択されています。標準に戻して再確認します。別区分を選んでも、OpenAI OAuth 用の保存値は変わりません。Hermes・Pi・Gemini はこの設定を使いません。

直接実行では、たとえば `aidiy_codex exec -m openai_oauth/gpt-6.3-astra --effort high "こんにちは"` で推論の強さを指定します。`-p` はプロファイル名の指定です。実際に送信すると利用枠を消費します。

今回だけ速度を指定するには、`exec` の新規実行、`exec fork`、`exec review` で `--service-tier fast` を使います。この指定が保存した速度より優先されます。`exec resume` では `--service-tier` を指定できません。

`exec resume` や `exec fork` でモデル名を省略すると、最後に使った区分付きモデルを引き継ぎます。たとえば `local_chat` で始めた会話は、`--effort` だけを変えて再開してもローカルの接続先を使います。

### 貼り付けを確認する

設定の `Right-click paste` は、未設定時に `Off (default)` を表示します。AiDiy Term 内の Codex では、短いテキストを右クリック・Ctrl+V で別々に貼り付け、それぞれ一度だけ入力欄に入ることを確認します。起動直後と入力待ちの両方で、複数行の改行と字下げが保たれ、Enter を押すまで送信されないことも確認します。既存の `tui.right_click_paste` の明示値は変更しません。

### 会話を試す

会話するには、入力欄に文章を入れてEnterを押します。返信は入力欄の上に表示され、処理時間が「Worked for …」で示されます。

旧版の実機試験では「おはようございます」を1回送信し、「おはようございます！今日は何を進めましょうか？」の返信を受け取りました（Worked for 2s）。モデル変更やファイル操作の依頼は行っていません。

**図204：会話**

![図204 会話](images/セルフテスト,aidiy_codex,操作編/Codex_204_会話.png)

AiDiy Codex の候補は、Diag のモデル一覧を書き込んでから確認します。`aidiy_codex_models_info.json` の `muse_cli` に `same` と Muse のモデル ID が並べば、カタログへの反映は成功です。11月29日のセルフテストはこの候補と自動試験までで、再ビルドと実行ファイル経由の Muse 応答は未確認です。 [Muse CLI の実機結果（台帳冒頭）](./セルフテスト,共通,確認結果.md)

## 3. 終了

入力待ちで `/quit` を入力してEnterを押します。Term内で起動した場合は、トークン使用量のあとに「[AiDiy Codexが終了しました: 0]」と表示され、上部に「再接続」が出ます。右上の「×」で窓を閉じます。

`/quit` で終了コード0を確認し、「×」で窓を閉じたあと、`aidiy_codex.exe` のプロセスが残っていないことを確認しました。

**図301：Term内の終了**

![図301 Term内の終了](images/セルフテスト,aidiy_codex,操作編/Codex_301_Term内終了.png)

単体CLIでは、PowerShellなどで作業フォルダへ移動して `aidiy_codex` を実行します。終了は同じく `/quit` で、起動元のプロンプトへ戻ります。

通常のTermで `aidiy_codex` を起動し、`/quit` 後にPowerShellへ戻って `$LASTEXITCODE` が0であること、`aidiy_codex.exe` のプロセスが残っていないことを確認しました。

**図302：単体CLIの終了**

![図302 単体CLIの終了](images/セルフテスト,aidiy_codex,操作編/Codex_302_単体CLI終了.png)

## 証拠照合と残る確認

- **旧版の実機試験**では Diag からの起動、F2、`/`、`/status`、`/model` の表示と Esc、会話1回、Term 内と単体 CLI の `/quit`（終了コード0）を確認しました。
- [Codex_201 起動・会話・終了](evidence/.aidiy_cache/selftest/セルフテスト,aidiy_codex,操作編/Codex_201_起動会話終了.json)には、アカウント情報と会話記録の本文を複製していません。
- **現行版の模擬試験**では、Windows で複数行の日本語入力、速度選択、接続先の切り替えと復帰、履歴の圧縮を確認しました。会話の再開には `aidiy_codex resume` を使います。
- 今回の試験では、実サービスでの応答、日本語 IME の実機での変換確定、macOS・Linux 実機での動作は確認していません。
