# X系紹介ビデオとアバター作成手順

> 文書: `frontend_web,X系紹介ビデオとアバター作成手順.md` | 実装: `frontend_web/public/Xビデオ/AiDiy紹介__all_ja/`, `frontend_web/public/Xビデオ/_vrm/`

## このメモを使う場面

- 新しい紹介ビデオ（`AiDiy紹介_<テーマ>_ja`）を作成するとき
- アバター版プレゼンターを新しく作成・改版するとき
- シーンの追加・修正をするとき
- index.html の `sceneFrame.src` 参照方式を確認したとき

---

## シーン構成の基本ルール

現行実装では `AiDiy紹介__all_ja` が一人で語る総合版です。`AiDiy解説__all_ja` は売上伝票を扱う二人の掛け合いで、[ニュース型の手順](./frontend_web,X系ニュース型掛け合いビデオ.md)を使います。

| シーン | 役割 | 総合版の内容 |
|---|---|---|
| `scene_000` | 導入 | 「AiDiyで何ができる？」と問いかけ、七つのテーマを予告 |
| `scene_001` 〜 `scene_007` | 本編 | 業務のひな型、日本語で開発、システム構成、売上と文書、AIとの対話、ツール連携、作業の分担 |
| `scene_999` | まとめ | 「あなたなら何を作りますか？」と問い、商品一覧や解説編へ案内 |

全9場面で、先頭と末尾のみ `hero_image_focus: true` にします。専門テーマ版を作る場合は、導入とまとめを残し、本編の数を題材に合わせて決めます。

---

## ナレーション音声

総合版は `scenario.js` の `assets_policy` に `audio_mode: "tts"` と `tts_provider: "freeai:female"` を設定します。プレイヤーは再生時に選択中の原稿を `save_file: false` で合成します。配布物にMP3は不要です。ブラウザーと同じ端末のTools（8095）、FreeAIの設定と接続を確認します。

- 制作時に発音や尺を計測する場合は `_gen_audio.py` または `aidiy_text_to_speech` を使い、保存先を指定します。HTTPで一場面を書き出す例です。
  ```
  POST http://127.0.0.1:8095/aidiy_text_to_speech/synthesize
  Body: { "speech_text": "ナレーション本文", "language": "ja", "provider": "freeai", "voice": "female",
          "save_path": "D:/.../audio/short_scene_001.mp3" }
  Response: JSON（save_path、使用provider、音声情報など。明示save_path時のbase64_audioは空文字）
  ```
- 紹介ビデオの再生スピードは `ratio` 指定なし、または `ratio=None` で収録する。`freeai` の既定速度は 1.1 倍
- `ratio=None`（未指定）/ `0` / `"auto"` は使用providerの既定速度（freeai/geminiは1.1倍、edge/openaiは1.2倍）。`ratio=1` だけが速度調整なし。同期元は `backend_tools/tools_proc/text_to_speech.py` の `_resolve_ratio_for_provider`
- **出力形式は必ず MP3**（WAV は禁止）。Gemini / FreeAI の WAV は内部で MP3 へ変換する（ffmpeg 優先、lameenc は変換の代替）
- 選択したプロバイダで合成できない場合はエラーになる。別プロバイダへ自動切替しない。
- 発音辞書は `_config/mcp_text_to_speech.json` が単一の正本
- `short_narration` または `long_narration` を直したら、ページを再読み込みして該当モードの読みを確認する。制作時の `_gen_audio.py` は500バイトを超える既存のMP3をスキップするため、実測時は対象だけを退避してから再生成する。
- 詳細手順は [`共通,mcp利用による自動ビデオ生成手順.md`](./共通,mcp利用による自動ビデオ生成手順.md) を参照

---

## short / long モード（プレイヤー機能）

`index.html` のプレイヤーは **ショート／ロング 2 段階の再生モード**に対応している。

### ナレーション文章の作り方

| モード | 目安 | 注意 |
|--------|------|------|
| `short_narration` | 全シーン合計 **1 分以内**（60 秒以下） | まず普通に書いて音声生成・計測した後、長ければ 1 割程度削る。削りすぎず内容は残す |
| `long_narration` | 総合版は全体で10分以上を目安にする | 各章の基本図と補足図に合わせ、操作例や判断の理由を説明する |

**ショート作成の流れ**: ① 全シーン分を書く → ② 音声生成・実尺計測 → ③ 合計が 60 秒超えなら各シーンを 1 割程度削る（削りすぎない）

| フィールド | 説明 |
|-----------|------|
| `short_narration` | ショートモード用ナレーションテキスト（1〜3 文程度） |
| `long_narration` | ロングモード用ナレーションテキスト（詳しい説明） |
| `short_audio` | ショート音声ファイルパス（例: `"audio/short_scene_001.mp3"`） |
| `long_audio` | ロング音声ファイルパス（例: `"audio/long_scene_001.mp3"`） |
| `short_duration_sec`、`long_duration_sec` | 各モードの場面ごとの基準尺（秒） |
| `short_start_sec`、`long_start_sec` | 各モードの先頭から数えた開始秒 |

ルートの合計尺は `total_short_duration_sec` と `total_long_duration_sec` です。再生時の合成結果によって実際の再生時間が変わるため、メニューには目安を表示します。

### 制作時の音声ファイル命名規則

```
audio/
  short_scene_000.mp3   ← ショートモード用
  long_scene_000.mp3    ← ロングモード用
```

### プレイヤー（index.html）の動作

- コントロールバー: `◁ 前頁` | `[ショート/ロング]ボタン` | `▶ 再生` | `次頁 ▷` | `最初から`
- モードボタンクリックで `audioMode`（`"short"` / `"long"`）をトグル
- グローバルタイムライン（プログレスバー）はモードに合わせた合計尺を使う
- `short_start_sec` / `long_start_sec` がシーンの全体タイムライン上の位置を決める
- モード切替時はプレイヤーが現在シーンを再レンダリングして切替後の音声・尺に合わせる

### 音声生成後の尺更新手順

制作時に短長のMP3を計測した場合は、両方のモードの開始秒と尺を更新します。以下は各ファイルの実測値を返す `get_mp3_duration` を用意した場合の例です。

```python
for mode in ("short", "long"):
    cumulative = 0.0
    for scene in scenario["scenes"]:
        duration = get_mp3_duration(scene[f"{mode}_audio"])
        scene[f"{mode}_start_sec"] = round(cumulative, 3)
        scene[f"{mode}_duration_sec"] = duration
        cumulative += duration
    scenario[f"total_{mode}_duration_sec"] = round(cumulative, 3)
```

---

## ディレクトリ構造

各ビデオは `frontend_web/public/Xビデオ/AiDiy紹介_<テーマ>_ja/` 直下に配置する。
`__all_ja` は総合版（手本）、`_<テーマ>_ja` はテーマ特化版。

各作品の原稿、HTML、図を作品フォルダで管理します。配布時は兄弟の `_common/` と `_vrm/`、importmap、Toolsの接続先を確認します。

### 総合版（`__all_ja`）

```
Xビデオ/AiDiy紹介__all_ja/
  index.html        プレイヤー（iframe + VRM アバター + 音声制御）
  scenario.js       window.SCENARIO 定義（scenes 配列）
  scene.css         全シーン共通スタイル
  scene_core.js     紹介用の見出し・図・要点を描画
  scenario.json     scenario.js と同じ内容の JSON
  assets.json       画像・音声の一覧と尺
  scene_000.html    冒頭説明（ヒーロー）
  scene_001.html 〜 scene_NNN.html  本編
  scene_999.html    謝辞・まとめ・次につながる言葉（ヒーロー）
  ../_vrm/          共有VRMモデル（配布時も必要）
  images/           イラスト・図解の scene_NNN.png
  _gen_audio.py     制作時に短長のMP3を書き出す
  audio/            制作時の出力先。都度合成の配布物には不要
```

### テーマ特化版を新設する場合

現行の紹介テンプレートは `frontend_web/public/Xビデオ/AiDiy紹介__all_ja/` です。旧テーマ別フォルダは現存しないため参照元にせず、新しい題材に合わせてsceneと素材を作ります。共有VRMの参照規則は次節を使います。

### VRM 参照パス（共通フォルダ集約のルール）

- VRM は `frontend_web/public/Xビデオ/_vrm/` の 1 箇所だけに置く（`VRM_AiDiy.vrm` / `VRM_female.vrm` / `VRM_male.vrm`）
- `index.html`、`scenario.js` 内の VRM パスは **`../_vrm/VRM_AiDiy.vrm`**（共通フォルダ相対）にする
- ビデオフォルダ内へ VRM を複製しない。差し替えが 1 箇所で済むことを優先する
- 新しいビデオフォルダを作成するときは、既存ビデオと同じ `../_vrm/` 参照をそのまま引き継ぐ

---

## 重要ルール：シーンはページ単位（個別 HTML）

`index.html` の `sceneFrame.src` は **`scene.id + ".html"`** で読み込む。
クエリパラメータ方式（`scene.html?n=N`）は使用しない。

```javascript
// ✅ 正しい
sceneFrame.src = scene.id + ".html";   // → "scene_001.html"

// ❌ 古い方式（使ってはいけない）
sceneFrame.src = `scene.html?n=${sceneIndex + 1}`;
```

現行実装では各 `scene_NNN.html` が `window._SCENE_INDEX` を指定し、`scenario.js` と `../_common/aidiy_scene.js` を読み込む。共通スクリプトは動画フォルダ内の `scene.css` と `scene_core.js` を読み込むため、テンプレートを複製するときに両方を含める。

総合版のロングは各章の `detail.start_sec` から `detail.end_sec` まで、本文に対応する補足図と見出しを表示する。`detail.image` は `images/detail_NNN.png`。ショートは同じ章の基本図だけを使う。原稿を変更したら、字幕、補足図の切替時刻、`scenario.json`、`assets.json`、メニューの再生時間を合わせて更新する。

`long_captions` は各場面の音声先頭からの秒数 `start_sec` と要約字幕 `text` の配列。文の切れ目を基準に字幕と補足図を調整する。未指定の場合は場面の `subtitle` を使う。ショートとロングを切り替え、右上の場面選択、音声と字幕、合計時間を確認する。

---

## 台本とシーンHTMLの対応

- `scenario.js` は `window.SCENARIO = …;` の形式で、`scenario.json` と同じ内容を持たせます。`version` は `mcp`、`assets_policy.avatar` は `../_vrm/VRM_AiDiy.vrm` です。
- `scene_NNN.html` は表示に必要な部品を共通スクリプトから読み込みます。`window._SCENE_INDEX` は配列内の位置で、総合版の `scene_999.html` は `8` です。
- `scene_core.js` は `headline`、`kicker`、`lead`、`chips`、`image` を表示します。ロング版では親画面の `aidiy-intro-detail` 通知に応じて `detail` の内容に切り替えます。基本図と補足図の両方で文字や図がアバターと重ならないことを確認します。

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AiDiy 紹介｜AiDiyで何ができる？</title>
  <script>window._SCENE_INDEX = 0;</script>
  <script src="scenario.js"></script>
</head>
<body><script src="../_common/aidiy_scene.js"></script></body>
</html>
```

## アバター版固有のルール

### VRM アバター統合

- `index.html` は画面右側に Three.js と `@pixiv/three-vrm` でアバターを描画する。狭い画面では非表示になる。
- VRM ファイル: `../_vrm/VRM_AiDiy.vrm`（動画フォルダの兄弟にある共有資産）
- リップシンク: `window.audioPlayer`（`<audio>` タグ）の AudioContext + AnalyserNode で `aa` 表情を駆動
- `window.__avatarSetExpression?.(scene.expression || "neutral")` でシーン切替時に表情を設定

### 素材と根拠の確認

- 画像は `images/scene_NNN.png` と `images/detail_NNN.png` を使い、他の作品や以前の版への参照が残らないようにする。
- 業務例の説明は `source_documents` と各場面の `evidence` にあるファイルを開いて確認する。特に売上伝票の扱いは `frontend_web/src/components/Tトラン/T商品売上/T商品売上編集.vue` と [文書ファイリング](./共通,文書ファイリング.md) を照合する。

## 新しい紹介ビデオを作る手順

1. `AiDiy紹介__all_ja/` を手本に `AiDiy紹介_<テーマ>_ja/` を作り、`index.html`、`scene.css`、`scene_core.js` と必要な作成スクリプトをそろえる。
2. `frontend_web/src/components/Xビデオ.vue` にカードとURL、`frontend_web/src/router/index.ts` に静的ページの別名ルートを追加する。メニューから作品を開けることを確認する。
3. `scenario.js` と `scenario.json` の台本、根拠、短長の原稿、図と字幕をそろえる。各 `scene_NNN.html` の配列位置を更新する。
4. 図を用意し、必要に応じて短長の音声を生成・計測する。`assets.json` の画像・音声の一覧と尺を更新する。都度合成では音声の状態を `tts` にし、配布しないMP3のバイト数は記載しない。
5. [Xビデオの配布と再生](./共通,mcp利用による自動ビデオ生成手順.md#xビデオの配布と再生) に従い、MP3を同梱しない状態で短長の再生と場面選択を確かめる。

## よくある間違い

| 間違い | 正しい対処 |
|--------|-----------|
| `scene.html?n=N` で切り替えようとする | `scene.id + ".html"` で個別ファイルを参照する |
| 末尾のシーン番号を配列位置に使う | `scene_999` の配列位置は全場面数から1を引く |
| 制作時のMP3を差し替えても読みが変わらない | 都度合成では原稿を修正してからページを再読み込みする |
| `vrm/VRM_AiDiy.vrm`（フォルダ内相対）で参照する | 共通フォルダの `../_vrm/VRM_AiDiy.vrm` を参照する |
| ビデオフォルダごとに VRM を複製する | `frontend_web/public/Xビデオ/_vrm/` の 1 箇所だけを共有する |
