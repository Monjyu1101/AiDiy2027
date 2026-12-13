# MCP 利用による自動ビデオ生成手順

> 文書: `共通,mcp利用による自動ビデオ生成手順.md` | 実装: `backend_tools/aidiy_automations/ビデオページ生成/ビデオページ生成_紹介.py`, `backend_tools/aidiy_automations/ビデオページ生成/ビデオページ生成_解説.py`, `backend_tools/aidiy_automations/ビデオページ生成/_ビデオページ生成_紹介_設定.json`, `backend_tools/aidiy_automations/ビデオページ生成/_ビデオページ生成_紹介_状況.json`, `backend_tools/aidiy_automations/ビデオページ生成/utils/steps.py`, `backend_tools/tools_proc/tools_media.py`, `backend_tools/tools_proc/image_generation.py`, `backend_tools/tools_proc/text_to_speech.py`, `backend_tools/tools_proc/ffmpeg_control.py`, `backend_tools/tools_proc/obs_studio_control.py`, `backend_tools/tools_proc/chrome_devtools.py`, `backend_tools/tools_proc/tools_chrome.py`, `_config/mcp_text_to_speech.json`（実行時に生成される設定）

## このメモを使う場面

- AiDiy 自身に紹介・解説動画を自動生成させたい
- 「シナリオ JSON → 音声付き HTML → 画面録画 → MP4 トリム」までを既存 MCP だけで通したい
- 既存の自動化スクリプト `backend_tools/aidiy_automations/ビデオページ生成/ビデオページ生成_紹介.py` または `backend_tools/aidiy_automations/ビデオページ生成/ビデオページ生成_解説.py` を入口にして再利用したい
- ブラウザの autoplay ポリシーで `Audio.play()` が拒否される、OBS の `StartRecord` が反映されないなど、本手順で踏んだ落とし穴を再発させたくない

## Xビデオの配布と再生

現行実装では、`frontend_web/public/Xビデオ/` の8作品は再生時に音声を合成します。作品の入口は `frontend_web/src/components/Xビデオ.vue`、別名ルートは `frontend_web/src/router/index.ts` です。作品数や場面数を変えるときは、この表とメニュー、各作品の `scenario.js` を照合してください。

| 作品フォルダ | 場面 | 台本の構成 | 再生時の音声 |
|---|---:|---|---|
| `AiDiy紹介__all_ja` | 9 | ショートとロング | `freeai:female` |
| `AiDiy解説__all_ja` | 21 | 売上伝票の実践編、84発話 | `edge:female` と `edge:male` |
| `ニュース_2026下期_anthropic_ja` | 18 | 72発話 | `edge:female` と `edge:male` |
| `ニュース_2026下期_google_ja` | 18 | 72発話 | `edge:female` と `edge:male` |
| `ニュース_2026下期_openai_ja` | 18 | 72発話 | `edge:female` と `edge:male` |
| `小説解説_AiDiy誕生_ja` | 35 | ショートとロング | `edge:female` |
| `小説解説_本好きの下剋上_ja` | 22 | ショートとロング | `edge:female` |
| `四コマ漫画_伝説のプログラマ_ja` | 6 | 導入・本編4場面・結び、ショートとロング | `edge:female` |

### 再生の確認

リポジトリ直下で `python -X utf8 frontend_web/checks/Xビデオ資料.py` を実行すると、配布版全作品のメニュー・ルート、目次と台本の時刻、話者別の原稿、画像、再生時TTS設定、MP3の残存をまとめて確認できます。外部接続や音声合成は行いません。図の中に描かれた数値と実際の読み方は画面と音声で照合してください。

1. ブラウザーと同じ端末で Tools（8095）を起動し、使用する音声サービスへの接続と、必要な場合は所定の設定ファイルの認証情報を確認します。合成時には原稿が音声サービスへ送られます。ネットワークを使えない環境では、台本と設定の検査、実際に音が出るかの試験を区別します。
2. `scenario.js` の `assets_policy.audio_mode` が `"tts"` であることを確認します。1人版は `short_narration` と `long_narration`、掛け合いは `dialogue[].naration_text` が読み上げ原稿です。`short_audio`、`long_audio`、`dialogue[].audio` は制作時の保存先として残します。配布にMP3は不要です。
3. Xビデオのカードから開き、再生ボタンを押します。プレイヤーは `http://127.0.0.1:8095/aidiy_text_to_speech/synthesize` に `save_file: false` を指定して原稿を送り、戻った音声をブラウザー内で再生します。設定変更を試すときはページを再読み込みし、以前の音声キャッシュを避けます。
4. 冒頭・中盤・最終場面で、見出しと音声、字幕の切替、停止と再開、次の場面への移動を確認します。1人版は短長を切り替え、掛け合いは話者と字幕の対応を確認します。台本の秒数は再生時間の目安です。実際の長さは再生時の合成結果で変わります。
5. MP3を配布しない状態で、台本と画像、HTML、`../_common/` と `../_vrm/` の参照を確認します。`scenario.json` がある作品は `scenario.js` と同期し、`assets.json` がある作品は原稿と場面ごとの参照・尺・合成方式を突き合わせます。作品ごとに `_validate_video_assets.py` があれば、作品フォルダで静的検査も実施します。

### 制作時に音声を書き出す場合

以下は、発音・尺の実測やOBS録画のために、制作中に音声ファイルを作る手順です。`_gen_audio.py` または `_gen_dialogue_audio.py` で `save_path` を指定するとMP3を書き出せます。`audio_mode: "tts"` のプレイヤーは、書き出したMP3があっても原稿から合成します。録音そのものを検査する場合は、出力したファイルを直接確認します。

元 OBS 録画の保存先は OBS の出力設定と停止時の返却パスで確認する。トリム済み MP4 は用途に応じた保存先へ出力する。

## 実装済みの自動化スクリプト

この手順を毎回手作業でなぞらなくても、**`backend_tools/aidiy_automations/ビデオページ生成/ビデオページ生成_紹介.py` / `backend_tools/aidiy_automations/ビデオページ生成/ビデオページ生成_解説.py` が実装済み**です。

- 紹介型 / 解説型の Xビデオ向けに、フォルダ作成、ルーティング追加、シナリオ作成、HTML修正、画像生成、中間確認、音声生成、音声照合、再生時間更新、最終確認、完成案内までを段階実行できます
- `_ビデオページ生成_<種別>_設定.json` / `_ビデオページ生成_<種別>_状況.json` と実行ステップ番号指定で途中再開・部分実行ができます
- 手順を更新したときは、まずこのスクリプトへ反映されているか確認します

### 生成中プレビューと完成後再生

- Step 02〜03 はページを表示するだけで、自動再生しない
- Step 04〜09 は `auto=loop&speaker=false` で無音ループ再生する
- Step 10 は最終確認が完了した後に `auto=loop&speaker=true` で音声つきループ再生を開始する
- Step 99 は最終確認済みであることを保証して終了通知を読み上げるだけとし、ブラウザの再生状態は変更しない

## 全体フロー

```
[scenario.json] ─┐
                 ├─► [audio/scene_NNN.mp3] (TTS MCP)
[index.html]  ─┐ │
               ▼ ▼
   [Chrome 表示 + MP3 再生]  ──► [画面録画 MP4] (OBS MCP)
                                              │
                                              ▼
                                    [トリム済み MP4] (ffmpeg MCP)
```

| 段階 | 使う MCP（登録一覧は `backend_tools/tools_main.py`） | 役割 |
|------|--------------------------|------|
| 1. 台本生成 | （AI コア） | `scenario.json` / `script.md` を作る |
| 2. 音声合成 | `aidiy_text_to_speech` | `audio/scene_*.mp3` を出力。発音辞書経由 |
| 3. 尺確定 | `aidiy_ffmpeg_control` (`ffprobe_run`) | 各 MP3 の `duration` を取得し HTML/JSON へ反映 |
| 4. ブラウザ自動再生 | `aidiy_chrome_devtools` の `cdp_command` | HTML を開き、ユーザー操作扱いで `play()` 起動 |
| 5. 録画 | `aidiy_obs_studio_control` | OBS で画面 + システム音声を一括録画 |
| 6. 撮影中の人間ガイド | `aidiy_text_to_speech` (`local_play:true`) | 最前面化・手動録画開始など GUI 操作を音声で依頼、合図ワードで同期 |
| 7. トリム / 整形 | `aidiy_ffmpeg_control` (`ffmpeg_analyze_audio_timerange` / `video_trimming`) | 音声起点・終点の検出、前後余白つきカット、再エンコード |

## 1. シナリオと HTML の構造

以下の `scenario.json` と HTML は 1 シーン = 1 MP3 の最小構成例であり、現行サンプル全体の仕様ではない。紹介型の `scenario.js` は `short_audio` / `long_audio`、解説型は `dialogue` 内の発話別音声を持つため、既存ページではその構造に合わせる。`start_sec` / `duration_sec` は **生成後に MP3 実尺で再計算する**。HTML には `<audio>` を DOM に配置せず `new Audio()` をスクリプト保持し、シーン進行は次の二重トリガで保証する。

- `audioPlayer.addEventListener("ended", …)` — 主タイマー
- `setTimeout(advanceFromScene, (duration_sec + 0.8) * 1000)` — 保険タイマー（`ended` を取りこぼした場合）

`?scene=N` クエリで任意シーンから検証起動できるようにしておく（狭いビューポート時の表示崩れを 1 シーンずつ確認できる）。

### アバター表情の既定値

アバターを重ねる動画では、**シーン側に明示指定がない限り表情はナチュラル（`neutral`）で統一する**。`happy`、`relaxed` などは見た目に意図しない感情が乗りやすいため、演出理由が明確なシーンだけで使う。

- 既定値: `expression: "neutral"`
- `scenario.json` に `expression` を持たせる場合も、特に指定がなければ `neutral` を入れる
- 非 `neutral` を使うときは「驚き」「緊張」「喜び」など、シーンの演出意図を先に文章で確定してから入れる

### 画像生成の前提: ソースが明確な情報から作る

画像は **シーンタイトルやふんわりした雰囲気だけで作らず、出典が明確な情報を元に生成する**。AiDiy 紹介動画なら、`AGENTS.md`、各サブプロジェクトの `AGENTS.md`、`_AIDIY/knowledge`、既存 UI / 実装ファイル、実際のスクリーンショットなど、**どの情報を根拠にしたか追跡できる状態**で進める。

- NG: 「AIっぽい開発画面」「MCP っぽいハブ図」のような抽象語だけで投げる
- OK: `backend_tools/AGENTS.md` の 現行 MCP 一覧、`frontend_avatar/AGENTS.md` の Electron/Web 差分、`AGENTS.md` のポート一覧や命名規則、既存 UI の画面構成などを抜粋して渡す

### 画像生成のためにシーンへ持たせる情報

`image_prompt` だけでは足りない。少なくとも次の情報を **画像生成前にシーンデータへ持たせ、その要点をプロンプトへ渡す**。

| 項目 | 用途 |
|------|------|
| `source_documents` | どの文書 / 実装を根拠にしたか。例: `AGENTS.md`, `backend_tools/AGENTS.md` |
| `source_summary` | そのシーンで表現すべき事実の短い要約 |
| `factual_bullets` | 画像に反映すべき具体要素。例: `Windows 22 / Linux・macOS 21 MCP`, `port 8095`, `Web/Electron 両対応` |
| `forbidden_elements` | 入れてはいけない誤情報。例: `未実装の製品ロゴ`, `実態にない画面構成` |

例:

```json
{
  "title": "MCP Hub",
  "source_documents": [
    "AGENTS.md",
    "backend_tools/AGENTS.md"
  ],
  "source_summary": "backend_tools は port 8095 上で MCP SDK 2.x の Windows 22 / Linux・macOS 21 個の MCPServer を同居させるアプリケーション。",
  "factual_bullets": [
    "Chrome DevTools",
    "desktop_capture",
    "sqlite / postgres / logs",
    "code_check / backup",
    "image_generation / speech_to_text / text_to_speech / obs / ffmpeg"
  ],
  "forbidden_elements": [
    "対象OS・現行登録数と異なるMCP数",
    "実装にない外部サービス構成"
  ],
  "image_prompt": "上記の factual_bullets を反映した 2:3 構図の技術ポスター ..."
}
```

`image_prompt` は自由記述でもよいが、**元情報の抜粋 (`source_summary`, `factual_bullets`) をプロンプト生成時に必ず一緒に渡す**。これを省くと、見た目は派手でも実態に合わない画像になりやすい。

### HTML の分割構成（新規制作向けの最小例）

以下は `scene_001` から連番のHTMLを作る最小例です。既存の[紹介型](./frontend_web,X系紹介ビデオとアバター作成手順.md)は `scene_000` と `scene_999` を含むため、`scene.id` から参照します。[ニュース・解説型](./frontend_web,X系ニュース型掛け合いビデオ.md)は個別確認ページがプレイヤー本体を読み込みます。[小説・四コマ](./frontend_web,X系小説解説ビデオ作成手順.md)は各作品の台本と場面数を優先します。

```
takex/
├── index.html          # プレイヤー本体。シーン切替で iframe の src を差し替える
├── scenario.js         # scenario.json をJSとして export（index.html から参照）
├── scene.css           # 全シーン共通スタイル
├── scene_001.html      # 各シーン個別 HTML（シンプルに保つ）
├── scene_002.html
├── ...
├── audio/scene_001.mp3 〜
└── images/scene_001.png 〜
```

`index.html` 側のシーン切替:

```js
sceneFrame.src = `scene_${String(sceneIndex + 1).padStart(3, "0")}.html`;
```

各 `scene_NNN.html` のひな型（共通 CSS を link するだけ）:

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>シーンタイトル</title>
  <link rel="stylesheet" href="scene.css">
</head>
<body>
  <div class="stage fade-in">
    <section class="visual">
      <img class="bg-img" src="images/scene_NNN.png" alt=""
           onload="this.classList.add('loaded')">
    </section>
    <div class="overlay">
      <p class="overlay-title">シーンタイトル</p>
      <p class="overlay-narration">ナレーション本文</p>
    </div>
  </div>
</body>
</html>
```

Python で一括生成するのが効率的:

```python
import os, json

base = r"D:/.../takex"
with open(f"{base}/scenario.json", encoding="utf-8") as f:
    sc = json.load(f)

TMPL = """<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>{title}</title>
  <link rel="stylesheet" href="scene.css">
</head>
<body>
  <div class="stage fade-in">
    <section class="visual">
      <img class="bg-img" src="{image}" alt="" onload="this.classList.add('loaded')">
    </section>
    <div class="overlay">
      <p class="overlay-title">{title}</p>
      <p class="overlay-narration">{narration}</p>
    </div>
  </div>
</body>
</html>
"""

for scene in sc["scenes"]:
    html = TMPL.format(
        title=scene["title"],
        image=scene.get("image", f'images/{scene["id"]}.png'),
        narration=scene.get("narration", ""),
    )
    with open(f"{base}/{scene['id']}.html", "w", encoding="utf-8") as f:
        f.write(html)
```

### scene.css レイアウトパターン

**フルスクリーン画像 + フローティングテキストパネル** が基本レイアウト。

```css
.stage  { position: relative; width: 100%; height: 100%; }
.visual { width: 100%; height: 100%; overflow: hidden; background: #060c16; }
.bg-img {
  width: 100%; height: 100%;
  object-fit: contain;          /* ← contain で見切れ防止。左右に黒余白が入る */
  object-position: center center;
  opacity: 0; transition: opacity 400ms ease; display: block;
}
.bg-img.loaded { opacity: 1; }
.overlay {
  position: absolute; left: 32px; bottom: 32px; max-width: 60%;
  padding: 16px 22px; border-radius: 10px;
  background: rgba(4,10,20,0.72); backdrop-filter: blur(10px);
  border: 1px solid rgba(160,220,255,0.2);
}
.overlay-title   { font-size: 18px; font-weight: 900; color: #9fe8ff; margin: 0 0 6px; }
.overlay-narration { font-size: 15px; line-height: 1.75; color: #dbe9f4; margin: 0; }
```

**`object-fit` の選び方:**

| 設定 | 効果 | 推奨ケース |
|------|------|------------|
| `contain` | 縦横比を保ち全体を表示。余白は背景色で埋まる | 生成画像（余白が出ても画像全体を見せたい） |
| `cover` | 枠全体を埋める。端が切れる | 写真・風景など切れてもよいもの |

生成画像 (1792×1024) を動画プレイヤー枠 (≒ 16:9) に表示するときは **`contain` 推奨**（`cover` では枠との比率差に応じて上下または左右が切れる）。

## 2. ナレーション生成（aidiy_text_to_speech）

```
mcp__aidiy_text_to_speech__synthesize_speech
  speech_text  : シーンのナレーション原文
  provider     : "edge"        ← 例。紹介総合版は freeai、掛け合い・小説・四コマは edge
  voice        : "female"
  save_path    : 絶対パス（例: D:/.../audio/scene_001.mp3）
```

> **HTTP POST でも同等の処理を呼び出せる。** MCP クライアントを使わず、スクリプトから直接叩く場合に便利。
> ```
> POST http://127.0.0.1:8095/aidiy_text_to_speech/synthesize
> Content-Type: application/json
> Body: { "speech_text": "ナレーション本文", "provider": "edge", "voice": "female",
>         "save_path": "D:/.../audio/scene_001.mp3", "local_play": false }
> Response: JSON（save_path、used_provider、base64_audio 等。save_path 明示時の base64_audio は空文字）
> ```

- 尺の実測用に保存する音声はMP3にそろえ、ffprobe 等で計測する。拡張子やファイルサイズから尺を推定しない。
- `freeai` プロバイダは Google Gemini TTS を使い、既定モデルは `gemini-3.8-flash-tts`。本文をそのまま REST に渡し、既定の WAV を MP3 へ変換する。旧モデルの生 PCM は一度だけ WAV に包む。MP3 変換には ffmpeg（優先）または `lameenc`（フォールバック）を使う。
- `lameenc` は `backend_tools` の依存に含まれている（`uv add lameenc` で追加済み）。ffmpeg がない環境でも MP3 出力できる。
- **プロバイダの自動切替はしない。** `provider=auto` は設定の `auto_provider`（初期値 edge）を 1 つ選ぶ。キー未設定・合成失敗はエラーとして返す。同じ接続先への一時障害再試行・ローカル変換は別。
- `_wav_to_mp3` バグ修正済み: ffmpeg 導入後に `None` を返す問題（else ブランチ欠落）を修正。ffmpeg 優先、失敗時は lameenc にフォールバック。
- 発音辞書は **`_config/mcp_text_to_speech.json`** が単一の正本（未起動のチェックアウトにはない場合がある）。`AiDiy → アイディー`, `MCP → エムシーピー`, `横展開 → よこてんかい` など。辞書を更新したら **必ず全シーンを取り直す**（シーン尺も変わる可能性あり）。
- `save_path` 明示時は `base64_audio` が空文字になる。省略時は base64 を含む。HTTP の `error`、MCP のエラー内容、実際の `used_provider` と返却 `save_path` を確認してから、ファイルの存在・サイズ・尺を確認する。保存要求だけで成功とは判断しない。
- `ratio` の `None` / `0` / `"auto"` は実際の provider ごとの既定値（edge/openai: 1.2、gemini/freeai: 1.1）。`1` は速度調整なし。`local_rate` では指定しない。
- `local_play: true` を使えば、合成後に **MCP ホスト側でローカル再生を試行**できる。人間オペレーター向け案内（「Chrome を最前面にしてください」等）に使う。

## 3. 尺の確定（ffprobe または Python）

`save_path` で固まった MP3 の実尺を取得し、`scenario.json` / `assets.json` / `index.html` 内のシナリオに反映する。

### ffprobe が使える環境

```
mcp__aidiy_ffmpeg_control__ffprobe_run
  args_str: -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 D:/path/to/scene_001.mp3
```

落とし穴:

- **`args_str` の引用符**: `ffmpeg_control.py` の `_split_args` は引用符付きの空白入りパスを1引数として扱い、外側の引用符だけを除く。Windows のバックスラッシュも維持する。例: `-v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "C:\Users\user\Videos\take 1.mp3"`。スペースなし名へのコピーは不要。

### ffprobe がない環境（Linux codespace 等）

`mutagen` ライブラリなどで保存済み MP3 を実測する:

```python
# mutagen がある場合
from mutagen.mp3 import MP3
duration = MP3("audio/scene_001.mp3").info.length

```

現行 TTS 応答に一般の音声全体の `duration_sec` はない。`silence_duration_sec` は無音処理の情報で、全体尺には使わない。ffprobe / mutagen が使えなければ計測環境を準備し、推定値で確定扱いにしない。

`start_sec` は short / long の系列ごとに 0 秒から累積で再計算し、ルートの合計尺も更新する。`assets.json` はコピー元のシーン情報を残さず、確定した `scenario.js` と実ファイルから再構築する。更新後は `project_name`、画像件数、音声件数、`bytes`、`duration_sec`、`status` が出力先と一致することを確認する。


## 目標尺の設定と尺調整ループ

### 目標尺の決め方

動画全体の目標秒数を最初に決め、シーンごとの配分も大まかに決めておく。

| 動画用途 | 推奨目標尺 |
|----------|------------|
| SNS / X 動画 | 60 秒以下（**余裕をもって 55 秒以下を目安**） |
| YouTube ショート | 60 秒以下 |
| 一般紹介動画 | 90〜120 秒 |

**余裕を 5 秒程度持たせる**（映像余白・録画前後のトリム誤差を吸収するため）。
例: 目標 60 秒 → ナレーション合計 55 秒以下を目指す。

### 尺調整ループ

音声合成後に合計尺が目標を超えた場合、以下の手順で調整する。

1. ffprobe で全シーンの実尺を取得し合計する
2. 目標秒数との差分を確認する
3. 長いシーン（差分が大きいもの）のナレーションを短縮して再合成する
4. 再び ffprobe で合計を確認する
5. 目標内に収まるまで繰り返す

**短縮のコツ:**

- 「でも中身は本格設計です」→「本格設計です」のように末尾の言い換えを削る
- 「〜に〜、〜に〜、〜に〜」の列挙を 2〜3 項目に絞る
- 「〜することができます」→「〜できます」などの短縮形を使う
- 1 シーンで 2〜3 秒削れば複数シーン不要になることが多い

**scenario.json の narration も同時に更新する**（音声ファイルとの乖離防止）。

### 尺確定後の一括更新

全シーンの尺が確定したら Python でまとめて反映する。

```python
durations = [6.12, 8.28, 9.14, ...]  # ffprobe の実測値
starts = []
s = 0.0
for d in durations:
    starts.append(round(s, 3))
    s += d
total = round(s, 3)  # 合計が目標以下か確認

# scenario.json の start_sec / duration_sec / narration を更新
# assets.json の audio[].duration_sec / bytes を更新
```


## 画像生成（aidiy_image_generation）

各シーンの `image_prompt` をもとに PNG を生成する。ただし、`image_prompt` は **根拠文書から抜いた `source_summary` / `factual_bullets` を踏まえて作る**。先にソースを確認し、画像生成ツールには「何を描くか」だけでなく「何を根拠に描くか」も渡す。

### 推奨設定

| 設定 | 推奨値 | 備考 |
|------|--------|------|
| provider | openai | 品質・安定性のバランスが良い |
| model | gpt-image-2.6-sunburst | 現行実装の OpenAI 既定モデル。利用可能性は provider の応答で確認 |
| size | 1792x1024 | 横長だが厳密な16:9ではない。モデル対応サイズを確認 |
| quality | medium | コスト削減しつつ十分な品質 |
| save_path | images/scene_001.png〜 | PNG 拡張子で自動保存 |

### ツール呼び出し例

```
mcp__aidiy_image_generation__generate_image
  prompt: <image_prompt の内容。source_summary と factual_bullets の要点を含める>
  provider: openai
  model: gpt-image-2.6-sunburst
  size: 1792x1024
  quality: medium
  save_path: D:/path/to/images/scene_001.png
```

> **HTTP POST でも同等の処理を呼び出せる。**
> ```
> POST http://127.0.0.1:8095/aidiy_image_generation/generate
> Content-Type: application/json
> Body: { "prompt": "...", "provider": "openai", "model": "gpt-image-2.6-sunburst",
>         "size": "1792x1024", "quality": "medium",
>         "save_path": "D:/path/to/images/scene_001.png" }
> Response: JSON（save_path 指定時はファイル情報、未指定時は data に base64 と保存先情報。失敗時は error）
> ```

### 注意点

- `title` や `subtitle` だけで画像生成しない。**必ず根拠文書の要点 (`source_summary`, `factual_bullets`) を先に整理し、それを prompt へ埋め込む**
- `source_documents` を `scenario.json` や `assets.json` に残し、あとで「この画像はどの情報を元にしたか」を追跡できるようにする
- AGENTS.md や既存 UI と食い違う要素（未実装の製品ロゴ、存在しない画面構成、MCP 数違いなど）は `forbidden_elements` として先に明記する
- `save_path` の親ディレクトリは保存処理が作成する。書込み権限と返却パス、実ファイルを確認する
- 1 枚あたり 10〜30 秒かかるため、シーン数が多い場合も **逐次実行**（並列不可）。Codex 画像プロバイダーを同時実行すると一時出力パスが競合し、別シーンへ同一画像が保存される場合がある
- `save_path` に既存ファイルがあると上書きされる
- 生成完了後に `assets.json` の `images[].status` を `"generated"` に更新する
- 生成完了の判定は件数とファイルサイズだけで済ませず、期待する `scene_NNN.png` の完全一致、SHA-256 の重複なし、画像寸法、目視での人物・場面・文字焼き込みの有無まで確認する

## 動画素材生成（aidiy_movie_generation）

シーン画像の代わりに、あるいはシーン画像を重ねる下地として、**AI 生成動画クリップ**を素材として使える。
MCP ツール `mcp__aidiy_movie_generation__generate_movie` または HTTP POST `/aidiy_movie_generation/generate` から Gemini Veo を呼び出す。

> **動画生成は数分かかる**（ポーリング最大 10 分）。複数シーンを並列で投げず、1 本ずつ順番に生成する。

### 推奨設定

| 設定 | 推奨値 | 備考 |
|------|--------|------|
| provider | freeai / gemini | freeai_key_id または google_key_id が必要 |
| model | auto（= veo-3.1-generate-preview） | 実装の既定値。利用可能性は provider の応答で確認 |
| duration_seconds | 6〜8 | シーンの尺に合わせる |
| aspect_ratio | 16:9 | 横型動画標準。縦型は 9:16 |
| resolution | auto | 指定しなければモデルのデフォルト |

### MCP ツール呼び出し例

```
mcp__aidiy_movie_generation__generate_movie
  prompt: A soft cherry blossom garden with petals drifting in the breeze, cinematic 4K
  provider: freeai
  duration_seconds: 8
  aspect_ratio: 16:9
  save_path: D:/path/to/images/scene_001_bg.mp4
```

### HTTP POST

```
POST http://127.0.0.1:8095/aidiy_movie_generation/generate
Content-Type: application/json
Body: {
  "prompt": "A soft cherry blossom garden with petals drifting in the breeze, cinematic 4K",
  "provider": "freeai",
  "model": "auto",
  "duration_seconds": 8,
  "aspect_ratio": "16:9",
  "resolution": "auto",
  "negative_prompt": null,
  "enhance_prompt": false,
  "save_path": "D:/path/to/images/scene_001_bg.mp4"
}
Response: { "type":"video", "mimeType":"video/mp4", "save_path":"<絶対パス>", "info":{...} }
```

### 注意点

- プロンプトは**英語推奨**（日本語でも動くが品質が落ちる場合がある）
- レスポンスに base64 データは含まれない。`save_path` に保存された MP4 をそのまま利用する
- `negative_prompt` で「人物」「テキスト」「ロゴ」などを除外すると背景素材として使いやすい
- 生成した MP4 は ffmpeg でシーン画像の代わりに背景動画として合成できる（`-stream_loop -1` でループ）

## 4. ブラウザ自動再生（autoplay 回避）

`aidiy_chrome_devtools` の `click` / `eval_js` から `play()` を呼ぶと、Chrome の autoplay ポリシーで `audioPlayer.play()` が拒否され、`.catch` 経由で `pause()` が走り、ボタンが「再生」のまま止まる（`audioSrc` はセットされるが `audioPaused: true`）。

**対処**: `aidiy_chrome_devtools` の `cdp_command` で `Runtime.evaluate` に `userGesture: true` を指定します。現行の `backend_tools/tools_proc/tools_chrome.py` は `params` のJSON文字列を辞書へ変換します。削除済みの一時補助スクリプトや個人の絶対パスに依存しません。

```json
{
  "method": "Runtime.evaluate",
  "params": "{\"expression\":\"play()\",\"userGesture\":true,\"awaitPromise\":false,\"returnByValue\":true}",
  "tab_id": "<対象タブID>"
}
```

`play()` は対象ページが公開する関数の例です。ページに合わせた式を指定し、返却された例外と実際の再生状態を確認します。HTTP版は `cdp_method` でCDPメソッド名を渡します。

確認は `eval_js` で次の状態が取れていれば成功:

```js
JSON.stringify({sceneIndex, playing, audioPaused: audioPlayer.paused, playBtnText: document.getElementById('playBtn').textContent})
// → {"sceneIndex":0,"playing":true,"audioPaused":false,"playBtnText":"再生中"}
```

## 5. OBS 録画（aidiy_obs_studio_control）

| 操作 | 呼び出し |
|------|----------|
| 状態確認 | `obs_status` / `obs_request request_type=GetRecordStatus` |
| 録画開始 | `obs_record action=start` |
| 録画停止 | `obs_record action=stop` |

落とし穴:

- **`StartRecord` の応答 `{}` ≠ 録画中**: 直後の `GetRecordStatus.outputActive` を必ず確認する。`outputActive: false` のまま固まる場合は OBS 側設定（プロファイル、出力先、ソース）が原因。シーン「シーン」に `画面キャプチャ` 等のソースが入っていること、`adv_file_output`（ffmpeg_muxer / 1920×1080）が選択されていることを OBS GUI で確認する。
- **`obs_request` の `request_data`**: 公開 MCP / HTTP 引数は文字列なので、JSON オブジェクト文字列（例: `"{\"sceneName\":\"シーン\"}"`）で渡す。内部の `parse_request_data` は辞書も受け付けるが、公開引数へ辞書を直接渡せるとは限らない。配列・不正 JSON はエラーになる。
- 録画先は OBS のプロファイル・出力設定に依存し、固定の admin パスではない。停止時の返却パスと実ファイルを確認する。空白を含むパスも引用符で囲めば ffmpeg / ffprobe に渡せる。

## 6. 音声ナレーションで人間とコラボ実行（local_play:true）

**撮影手順の一部**。ブラウザ再生 → 録画 → 録画停止 までの間、自動化できない GUI 操作（OBS の手動録画開始ボタン、Chrome ウィンドウの最前面化、視聴採否）を、TTS の音声指示でオペレーターに依頼するパターン。録画後のトリムや後処理ではなく、**録画タイミングを揃えるための撮影中ガイド**として使う。

`mcp__aidiy_text_to_speech__synthesize_speech` に **`local_play: true`** を渡すと、合成後に **MCP ホスト側で再生を試行する**。人間オペレーターへの案内に使えるが、実際に音が聞こえたかは別途確認する。

### 何をしゃべらせるか

| タイミング | しゃべる内容（例） |
|------|------|
| 自動化開始時 | 「これから AiDiy 自己紹介の録画を開始します。Chrome ウィンドウを最前面にしてください。音声が終わると、自動で録画と再生が始まります。」 |
| MCP 自動化が詰まった時 | 「録画の自動開始ができませんでした。OBS の画面で、録画開始ボタンを手動で押してください。準備ができたら、こちらのチャットで開始と入力してください。」 |
| 完了時 | 「録画が完了しました。ファイルは ユーザーフォルダのビデオに、aidiy_intro_take1.mp4 として保存されています。確認してください。」 |

### 進め方の型

1. **アシスタント側**: 自動化を試行 → 失敗を検知 → `local_play:true` で「何をしてほしいか」「どう合図するか」を 1 メッセージで読み上げ
2. **人間側**: 指示通りに OBS 録画開始 / Chrome 最前面 / その他手作業
3. **人間側**: チャットに合図ワード（「開始」「OK」など）を 1 語入力
4. **アシスタント側**: 合図を受けて残りの自動化（再生クリック、待機、停止）を実行
5. **アシスタント側**: 録画停止後に再び `local_play:true` で完了通知

### 注意点

- `save_path` を明示して base64 の返却を抑え、エラーと `local_play_executed` を確認する。再生要求や成功フラグだけで人間に聞こえたとは断定しない。
- MCP / HTTP は `await asyncio.to_thread(tts.play_mp3, ...)` で再生処理を待つ。Windows は MCI の `play ... wait`、macOS は `afplay`、Linux は `gst-launch-1.0` を使う。機器・音量・再生コマンドの失敗確認は別に必要で、呼出し後の固定 sleep を音声完了保証にしない。
- 話速は `ratio` で指定する（第2章参照）。長い指示は分割し、重要な操作開始はチャットの合図で同期する。
- 合図ワードは **アシスタント側がチャット文字列として受信できるもの**にする。「開始」「OK」「準備完了」など 1〜数文字。アシスタント側は音声では聞けないので、必ずチャット入力で同期する。
- 重要操作（録画停止、削除、コミット）の前後は **音声 + 画面状態確認の二重チェック**にする。音声だけだと聞き逃す。

### 自動化と手動の切り替え判断

| 状況 | 自動化 | 手動（音声ガイド） |
|------|--------|------------------|
| ブラウザ再生（autoplay） | `cdp_command` の `Runtime.evaluate` + `userGesture:true` で自動 | 自動が効かない場合のみ手動クリック |
| OBS 録画開始 | `obs_record action=start` で自動 | `outputActive=false` 固定の時は手動 |
| Chrome ウィンドウ最前面 | `chrome_devtools.activate_tab` を試行 | エラー時は音声ガイドで手動最前面 |
| 録画後の確認・採否判断 | 不可 | 必ず人間が視聴して判断 |
| トリム秒数決定 | `aidiy_ffmpeg_control` で無音抽出し開始・終了候補を出せる | 最終判断は人間が視聴して微調整 |

「人間が必要な操作」は **採否判断・微調整・GUI 必須操作** に絞り、その他は MCP 自動化に寄せる。判断が要らない単純作業をいちいち音声で頼まない。

## 7. ffmpeg トリム（aidiy_ffmpeg_control）

OBS 録画は前後に「録画開始 → 再生クリックまでの数秒」「ナレーション後 → 停止までの数秒」が含まれる。再エンコードして CRF で品質固定する。

先頭・末尾の余白秒数が分からないときは、**ローカル shell に落とさず `aidiy_ffmpeg_control` MCP のまま範囲検出からトリムまで進める**。基本は `ffmpeg_analyze_audio_timerange` で「最初の発話開始秒」と「最後の発話終了秒」を検出し、前後 `padding_sec: 2.0` 秒の余白を付けた `trim_start_sec` / `trim_end_sec` を `video_trimming` に渡す。

```
mcp__aidiy_ffmpeg_control__ffmpeg_analyze_audio_timerange
  input_path   : C:\Users\admin\Videos\2026-05-14 22-01-31.mp4
  padding_sec  : 2.0
  threshold_db : -40
  window_ms    : 100
  sample_rate  : 8000
```

- `audio_start_sec` / `audio_end_sec` は音声起点・終点の検出結果。
- `trim_start_sec` / `trim_end_sec` は前後 2 秒の余白込みの推奨トリム範囲。
- 通常はこの戻り値を人間が秒数に直さず、そのまま `video_trimming` に渡す。

```
mcp__aidiy_ffmpeg_control__video_trimming
  input_path  : C:\Users\admin\Videos\2026-05-14 22-01-31.mp4
  start_sec   : <trim_start_sec>
  end_sec     : <trim_end_sec>
  output_path : C:\Users\admin\Videos\aidiy_recording_trim.mp4
```

`video_trimming` は H.264 (libx264 CRF 20) + AAC 192kbps + `+faststart` の既定値で再エンコードする。録画ファイル名にスペースが含まれていても、`input_path` 引数で渡す場合はコピー不要。`args_str` を使う `ffmpeg_run` / `ffprobe_run` でも、スペース入りパスを引用符で囲めばコピー不要。

`ffmpeg_analyze_audio_timerange` が使えない場合だけ、`ffmpeg_run` + `silencedetect` で候補を拾う。

```
mcp__aidiy_ffmpeg_control__ffmpeg_run
  args_str: -hide_banner -nostats -i C:/Users/admin/Videos/aidiy_intro_take4.mp4 \
            -af silencedetect=noise=-35dB:d=0.5 -f null NUL
```

- stderr に `silence_start` / `silence_end` が出る。**先頭側は最初の `silence_end` を開始候補、末尾側は最後の `silence_start` を終了候補**として読むと分かりやすい。
- 録画ファイルが `C:\Users\admin\Videos\2026-... .mp4` のようにスペースを含む場合は、**パス全体を引用符で囲んで** `args_str` に渡す。
- ナレーション中の短い間まで拾いすぎる場合は `d=0.8` へ伸ばす、環境ノイズを拾う場合は `noise=-30dB` 付近へ上げる、の順で調整する。
- 無音抽出は **トリム秒数の初期候補を出すための補助**。最終的な採否は必ず人間が視聴して決める。

```
mcp__aidiy_ffmpeg_control__ffmpeg_run
  args_str: -y -ss 18 -i C:/Users/admin/Videos/aidiy_intro_take1.mp4 -t 171.3 \
            -c:v libx264 -crf 20 -preset medium \
            -c:a aac -b:a 192k \
            -movflags +faststart \
            C:/Users/admin/Videos/aidiy_intro_take1_trim.mp4
```

- `-ss` を `-i` の **前** に置くと高速シーク。冒頭のキーフレームずれが気になる場合は `-i` の後ろに移し、再エンコードで吸収する。
- `+faststart` を必ず付けて `moov` を先頭に移動（Web 配信時の即時再生用）。
- 失敗したらまず `returncode` を見る。`returncode == 0` なら長い stderr ログは encoder の進捗情報なので無視してよい。

## 自動化シーケンス（人間 1 操作だけ残す現実解）

1. `aidiy_text_to_speech` で全シーン MP3 を生成・尺反映
2. `chrome_devtools.navigate` で HTML を Chrome タブにロード
3. `aidiy_text_to_speech.synthesize_speech` を `local_play:true` で **「Chrome を最前面にしてください。準備ができたらチャットに合図を」を肉声案内**
4. 人間から合図（「準備完了」など）を受け取る
5. `aidiy_text_to_speech.synthesize_speech` を `local_play:true` で **「10秒後に録画と再生を開始します」を読み上げ**
6. **10秒待機**（`Start-Sleep -Seconds 10` 等）— 人間が Chrome を最前面・OBS を確認する猶予
7. `obs_record action=start` → `GetRecordStatus.outputActive=true` を確認
8. `cdp_command` の `Runtime.evaluate` に `expression: "sceneIndex=0; renderBaseForScene(); play()"` と `userGesture:true` を渡して先頭から再生開始
9. `eval_js` で `playing=true` / `audioPaused=false` を確認
10. 合計尺 + 余白（例: 合計54秒なら60秒）待機
11. `obs_record action=stop` → `outputActive=false` を確認、最新 mp4 を取得
12. `ffmpeg_run` で前後トリム、必要なら別フォルダへコピーして納品

> **ステップ 5〜6 は省略禁止。** 合図を受けてすぐ録画・再生を始めると、  
> 人間が画面を切り替えている最中に録画が走り「操作中の画面」が映り込む。  
> 「10秒後に開始します」のアナウンスを必ず挟み、人間に構える時間を与えること。
>
> **実際の失敗例（take3 一回目）:** 「開始」の合図を受けた直後に OBS 録画と CDP 再生を  
> 実行したため、ブラウザが scene 2 に進んでいる状態から録画が始まり撮り直しになった。  
> 必ず「10秒後」アナウンス → `Start-Sleep -Seconds 10` → 録画開始 → CDP 再生 の順を守る。

## 注意点

- TTS の発音辞書を変えたら **シーン全体を再生成**し、`scenario.json` / `assets.json` / HTML 内シナリオの `start_sec` / `duration_sec` / `pronunciation_dictionary` 参照を一度に更新する。シーン 1 つだけ取り直すと尺がずれて最終シーンが切れる。
- 画像を作り直すときは `image_prompt` だけで再生成せず、**元にした `source_documents` / `source_summary` / `factual_bullets` も見直してから**再生成する。誤った根拠のまま prompt だけ調整すると、見た目だけ直って内容がずれたまま残る。
- ブラウザでの再生は **常に CDP `userGesture:true`** で起動する。`mcp__aidiy_chrome_devtools__click` は user activation 扱いにならない（Chrome のバージョン依存）。再生コマンドは `play()` 単体ではなく **`sceneIndex=0; renderBaseForScene(); play()`** にして先頭リセットを確実に行う。
- OBS の手動操作（録画開始ボタンを GUI で押す）に切り替える場合は、`local_play:true` の音声案内で **「OBS の録画開始ボタンを押し、Chrome を最前面に」→ 完了したらチャットに合図** という対話パターンに揃える。手動と自動の混在を想定して MP3 を全シーン揃えておけば、いつ録画開始しても損失は前後トリムで吸収できる。
- `ffprobe_run` / `ffmpeg_run` の `args_str` では空白入りパスを引用符で囲む。OBS 出力をスペースなし名にコピーする必要はない。
- TTS は返却エラー・provider・保存先を、ffmpeg は `returncode` を確認し、実ファイルの尺・音声・映像まで検証する。応答が欠落した場合は成功と決めつけず保存先を確認し、上書き再実行の前に結果を確定する。
