# backend_tools aidiy_automations

`backend_tools` の MCP / HTTP API を組み合わせて実行する自動化スクリプトを置くフォルダです。

## 置くもの

- 動画生成、音声生成、画像生成などを連続実行する自動化
- `127.0.0.1:8095` の HTTP API を利用するジョブ
- AiDiy プロジェクト内の素材作成や確認作業を自動化するスクリプト

## 方針

- MCP サーバー本体の機能は `../tools_proc/` に実装します。
- ここには、複数の MCP 機能を組み合わせる「利用側」の処理を置きます。
- 長時間実行、外部サービス利用、ファイル大量生成を伴う場合は、冒頭に入力、出力、再実行条件を書きます。
- OS 環境変数は使用しません。設定はすべて専用の JSON ファイルで管理します。

## ビデオページ生成

[ビデオページ生成](./ビデオページ生成/) の各スクリプトは、題材とテンプレートを基に Xビデオの HTML、台本、画像、音声を作ります。通常は **1 回の起動で 1 工程**を実行します。現行実装では `00` から `10` までの 11 工程と完成案内 `99` があります。

| スクリプト | 台本の形式と用途 | [Xビデオ](../../frontend_web/public/Xビデオ/) の作例 |
|---|---|---|
| [ビデオページ生成_紹介.py](./ビデオページ生成/ビデオページ生成_紹介.py) | 一人形式 `mcp`。ショートとロングの紹介・ガイド | [AiDiy紹介__all_ja](../../frontend_web/public/Xビデオ/AiDiy紹介__all_ja/) |
| [ビデオページ生成_解説.py](./ビデオページ生成/ビデオページ生成_解説.py) | 二人形式 `duo-v2`。男女の発話を `dialogue` に並べる | [AiDiy解説__all_ja](../../frontend_web/public/Xビデオ/AiDiy解説__all_ja/) と2026年下期の [Anthropic](../../frontend_web/public/Xビデオ/ニュース_2026下期_anthropic_ja/)・[Google](../../frontend_web/public/Xビデオ/ニュース_2026下期_google_ja/)・[OpenAI](../../frontend_web/public/Xビデオ/ニュース_2026下期_openai_ja/) |
| [ビデオページ生成_小説小話.py](./ビデオページ生成/ビデオページ生成_小説小話.py) | 一人形式 `mcp`。物語や四コマを場面ごとに解説 | [小説解説_AiDiy誕生_ja](../../frontend_web/public/Xビデオ/小説解説_AiDiy誕生_ja/)・[小説解説_本好きの下剋上_ja](../../frontend_web/public/Xビデオ/小説解説_本好きの下剋上_ja/)・[四コマ漫画_伝説のプログラマ_ja](../../frontend_web/public/Xビデオ/四コマ漫画_伝説のプログラマ_ja/) |
| [ビデオページ生成_翻訳ja2xx.py](./ビデオページ生成/ビデオページ生成_翻訳ja2xx.py) | 日本語の既存作品を指定言語へ翻訳 | 台本の指示は `mcp` を想定。下の翻訳元の注意を参照 |

### 準備と実行

1. [運用手順](../../_AIDIY/knowledge/backend_tools,backend_server,運用手順.md) に沿って AiDiy Tools（`127.0.0.1:8095`）を起動し、Code Agents で利用できる AI を確認します。プレビューにはフロントエンドと Chrome も使います。
2. `ビデオページ生成/_ビデオページ生成_<種別>_設定.json` で `topic`（文章または文字列の配列）、`language`、`template_dir`、`shared.video_base_dir`、`folder_name` を確認します。`<種別>` は `紹介`、`解説`、`小説小話`、`翻訳ja2xx` のいずれかです。
3. `template_dir` と `shared.video_base_dir` の相対パスは設定 JSON の置き場所が基準です。コピー元が実在し、上表の台本形式に合うことを確かめてください。生成先は `shared.video_base_dir` 配下の `folder_name` です。新作では既存の作例と重ならない名前を使います。コピー元と生成先が同じ場合は修正モードになり、`01` を省略します。
4. `shared.*_api_url` は各サービスの接続先、`shared.tts_guide` は作業中の音声案内、`shared.browser_preview` はプレビューの設定です。AI への依頼、画像・音声の生成や照合では、選択したサービスに素材が渡る場合があります。

翻訳元の指定には注意してください。現行実装では音声生成が一人形式のナレーションと二人形式の `dialogue` の両方を読み取ります。一方、翻訳時の指示には `version=mcp` と記載されています。設定例の `AiDiy解説__all_ja` は `duo-v2` なので、翻訳時に台本形式と話者を保ち、字幕の `telop_text` と読み上げの `naration_text` を両方確認します。

Windows の PowerShell ではリポジトリ直下から次のように実行します。最初にヘルプで工程番号を確認します。

```powershell
Set-Location -LiteralPath .\backend_tools
.\.venv\Scripts\python.exe .\aidiy_automations\ビデオページ生成\ビデオページ生成_解説.py --help
```

設定を確認したら、次のいずれかを実行します。引数なしで次の工程へ進み、番号を渡すと指定工程を実行します。

```powershell
# 状況 JSON に従って 1 工程進める
.\.venv\Scripts\python.exe .\aidiy_automations\ビデオページ生成\ビデオページ生成_解説.py

# 台本作成後、HTML の修正を指定する場合
.\.venv\Scripts\python.exe .\aidiy_automations\ビデオページ生成\ビデオページ生成_解説.py 04
```

`_ビデオページ生成_<種別>_状況.json` の `complete_steps` は、その種別で最後に完了した工程です。題材を変更したら、設定と状況が同じ作品を指しているか確認します。新作では `complete_steps` を `""` にして `00` から始めます。`"10"` の次は `99` です。`"99"` で引数を省略すると完了済みとして終了します。`"08"` または `"09"` で `audio_review.json` がない場合は、引数なしで `08` に戻ります。

[無限解説ビデオ生成.py](./ビデオページ生成/無限解説ビデオ生成.py) は解説の継続運転用です。差分を監視し、完成後に次の題材と設定の更新を Code Agents へ依頼します。連続して外部サービスの利用とファイル生成が発生します。

### 生成と確認の順序

| 工程 | 作業 |
|---|---|
| `00` 初期確認 | 設定、テンプレート、生成先、API、利用可能な AI を確認 |
| `01` フォルダ作成 | テンプレートを基に新作のフォルダを準備 |
| `02` ルーティング追加 | `frontend_web/src/router/index.ts` と `frontend_web/src/components/Xビデオ.vue` に登録 |
| `03` シナリオ作成 | `scenario.js` に場面、字幕、読み上げ原稿を作成 |
| `04` HTML 修正 | `index.html` を題材と台本に合わせる |
| `05` 画像生成 | `images/scene_*.png` を用意 |
| `06` 中間確認 | 台本、HTML、画像の対応を確認 |
| `07` 音声生成 | `_gen_audio.py` または `_gen_dialogue_audio.py` で作業用 MP3 を生成 |
| `08` 音声照合 | 認識結果と原稿を比べ、必要に応じて読み指定を修正して再合成。`audio_review.json` の未確定箇所を確認 |
| `09` 再生時間更新 | 合成した音声の実測値で台本の再生時間を更新 |
| `10` 最終確認 | 台本、HTML、生成補助スクリプト、画像・音声の件数などを検証 |
| `99` 完成案内 | 最終確認が未記録なら補い、メニューとルートの登録を確かめて完了を通知 |

プレビューが有効な場合、`02`・`03` は無音で表示し、`04`～`09` は無音でループ再生します。`10` の成功後に音声付きループへ切り替え、`99` では再生状態を維持します。実行制御は [utils/infra.py](./ビデオページ生成/utils/infra.py)、[utils/runner.py](./ビデオページ生成/utils/runner.py)、[utils/steps.py](./ビデオページ生成/utils/steps.py) にあります。

### 配布用ページの再生時 TTS

上表の `07`～`10` は制作時に MP3 を使う工程です。現在の日本語作例の配布版は、`scenario.js` に `assets_policy.audio_mode = "tts"` を指定し、音声ファイルを同梱しません。生成工程で確認した再生時間は配布版では目安です。

- 一人形式では `short_narration` と `long_narration` を `tts_provider` で読みます。二人形式では各発話の `naration_text` と `speaker` に合わせて `tts_female` または `tts_male` を使います。
- 対応プレーヤーは再生時に `POST http://127.0.0.1:8095/aidiy_text_to_speech/synthesize` を `save_file: false` で呼びます。生成音声はブラウザーのメモリーで扱います。視聴端末から AiDiy Tools と指定した音声サービスに接続できることを確認してください。
- 配布版を点検するときは、作品に `_validate_video_assets.py` があればそのフォルダの検証を実行します。たとえば `backend_tools` から次のようにニュースの台本と素材を確認できます。

```powershell
.\.venv\Scripts\python.exe ..\frontend_web\public\Xビデオ\ニュース_2026下期_google_ja\_validate_video_assets.py
```

この検証では実際の音声合成や再生までは確認できません。最後に Xビデオのメニューから対象を開き、最初・途中・最後の場面で挿絵、字幕、実際に読まれる内容を確認します。一人形式では短編とロングの切り替え、二人形式では話者の交代も試します。音声が出ない場合は Tools の接続と合成応答の `error`、`base64_audio` を確認します。
