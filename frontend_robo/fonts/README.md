# AiDiy Robo 同梱フォント

esp32dsp のPC側プレビューと画像合成に使用する、改変していない公式TTFです。各書体の著作権表示と SIL Open Font License 1.1 は対応する `-OFL.txt` にあります。AiDiy独自のライセンスで置き換えません。

| 書体 | 原本と固定コミット | ライセンス |
|---|---|---|
| BIZ UDゴシック Bold | [Morisawa BIZ UD Gothic](https://github.com/googlefonts/morisawa-biz-ud-gothic/blob/38953aa0afd6937b9caa899e18f4550db7298d69/fonts/ttf/BIZUDGothic-Bold.ttf) | [OFL](BIZUDGothic-Bold-OFL.txt) |
| BIZ UD明朝 Regular | [Morisawa BIZ UD Mincho](https://github.com/googlefonts/morisawa-biz-ud-mincho/blob/c30a6221b1f3d09afae9137ffe73c7cbec649947/fonts/ttf/BIZUDMincho-Regular.ttf) | [OFL](BIZUDMincho-Regular-OFL.txt) |
| Zen 丸ゴシック Bold | [Zen Maru Gothic](https://github.com/googlefonts/zen-marugothic/blob/553c872b216d1290e2902a466edcdc9682f0df6a/fonts/ttf/ZenMaruGothic-Bold.ttf) | [OFL](ZenMaruGothic-Bold-OFL.txt) |

各TTFのSHA-256の正本は [fonts.json](../esp32dsp/aidiy_esp32dsp/firmware/fonts.json) です。セットアップは合致する同梱ファイルを `~/.aidiy/chache/fonts/` に配置し、検証済みのキャッシュは再利用します。フォントを外部から取得したり、OSへ登録したりしません。
