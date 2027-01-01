# 0. ハードウェア

[車体と配線を写真で確認する](./_index.html) ／ [構成部品と端子一覧](./_index.html#pins) ／ [USB 音声の確認](./_index.html#usb-audio) ／ [液晶の配線と表示](./DIANN_ST7789.html)

- [対象のAmazon商品](https://www.amazon.co.jp/dp/B08M8TFPK8)。Raspberry Pi本体は別途必要です。
- [OSOYOO公式の日本語手順](https://osoyoo.com/ja/2023/03/30/osoyoo-v4-0-robotic-car-for-raspberry-pi-introduction-model2020005500/) はV4.0（モデル2020005500）向けです。現物の型番・基板の版が一致するかを先に確認します。

[公式製品写真・対応基板の見分け方](./写真と基板の見分け方.md)も参照してください。

## 構成部品

| 部品 | 機種・仕様 | 接続と使い方 |
| --- | --- | --- |
| 車体・制御基板 | OSOYOO Raspberry Pi Robot Car V4.0、Model X、PWM HAT | HAT の版は基板の印字で確認。Raspberry Pi 4B を推奨 |
| 距離センサー | 超音波センサーと首振りサーボ | サーボは PWM HAT の 15 番。旋回方向へ最大 30° 向き、停止から 2 秒後に正面へ戻り始める |
| ラインセンサー | 車体前端の下に 5 点 | 進行方向に向かって左から順に読み取る |
| 車載カメラ | 固定式 | Pi の CSI 端子。首振りするのは超音波センサーのみ |
| 液晶 | [DIANN 1.54 型 ST7789V](./DIANN_ST7789.md)、240 × 240 画素 | SPI0 CE0、RST は GPIO 17、DC は GPIO 25 |
| USB マイク・スピーカー | **Q5+**（一体型）、USB 識別子 `1233:1719`（VID:PID） | Pi の USB 端子 1 つで録音と再生。追加の GPIO は不要 |

## USB マイク・スピーカーの確認

Q5+ は Windows で「マイク (Q5+)」「スピーカー (Q5+)」として認識されました。製造元欄の「汎用 USB オーディオ」はドライバーの表示です。この機器では [Microsoft 標準の USB Audio ドライバー](https://learn.microsoft.com/ja-jp/windows-hardware/drivers/usbcon/supported-usb-classes)（`usbaudio.sys`、`wdma_usb.inf`）を確認しています。

車体の電源を入れると、男性の声で「起動しました」と案内します。操作接続が認証されると「接続しました」、切断して車体が停止すると「切断しました」と案内します。PC の「PC再生」、マイク、オウム返しの設定には依存しません。USB スピーカーがないときは音声を省略し、起動や接続を続けます。

起動ごとに Q5+ の再生音量だけを 30％に設定します。ほかの機器の音量、マイク音量とミュートは保持します。「Pi ログを取得」で `起動音量確認` と `基本音声完了` の音源を確認できます。Windows の機器 ID では `USB\VID_1233&PID_1719&REV_0100` を確認しました。[REV は USB 機器の申告値](https://learn.microsoft.com/en-us/windows-hardware/drivers/install/standard-usb-identifiers)です。ファームウェアを更新する際は、本体ラベルのメーカー・型番・ハードウェア版と一致する配布情報を確認します。

1. 初回の確認では Q5+ だけを USB 音声機器としてつなぎます。PieCar は Linux の ALSA で録音と再生を別々に選び、どちらも Q5+（`1233:1719`）を優先します。同じ優先順位ではカード番号、PCM 番号の小さい順です。入れ替え後はリモコンで再接続します。
2. Wi-Fi Direct では車載マイクの音を PC で再生し、PC から届いた WAV を車体で再生できます。Bluetooth では音声を PC へ転送せず、車体内でオウム返しできます。音声機器がなくても映像と操縦を使えます。
3. 音声だけを試すときはカメラをオフ、マイクをオン、PC再生をオフにします。自律操縦はオフのまま、マイクの右の「オウム返し」にチェックを入れます。最初の挨拶が終わってから話しかけ、約 2 秒待つと、車体のスピーカーで声を聞き返せます。マイクがオフのときはオウム返しの挨拶も流れません。車輪や首振りサーボが動いている間は入力を休止します。
4. 音が出ない場合は停止中に「Pi ログを取得」でマイクとスピーカーの `USB機器確認` または `USB未接続` をそれぞれ確認します。ミキサーを読めた場合は音量と全ミュート、録音は `入力集計` のピーク、再生は `再生要求` と完了・失敗の記録で切り分けます。再生完了はソフトウェアの処理結果です。実際の音は耳で確認します。
5. Q5+ の出力だけを試すときは、自律操縦とオウム返しをオフにして「Pi ログを取得」を開きます。スピーカーの `USB識別子` が `1233:1719` のときに限り「Q5+ 30％で試聴」が表示されます。押すと車体の Q5+ の再生音量を 30％に設定して「おはようございます」「こんにちは」を一度ずつ再生します。音量は試聴後もそのままです。マイク音量、ミュート、PC の音量は変えません。「再取得」で `試験音量確認` と `試験再生完了` を確認できます。

詳しい設定は [リモコンの音声操作](../README.md#usb-マイクとスピーカー) を参照してください。

## 液晶モニターの接続

**[V2.0 の配線を 1 本ずつ確認する](./DIANN_ST7789.html#v2)**　｜　[端子表と商品情報](./DIANN_ST7789.md)　｜　[V1.0 の配線図](./DIANN_ST7789.html#v1)

[![PWM HAT V2.0 の上辺 40 ピンと ST7789V の裏面。左端は BL、右端は GND。](DIANN_ST7789_PWM_HAT_V2.0配線図.svg)](./DIANN_ST7789_PWM_HAT_V2.0配線図.svg)

Pi を安全に終了し、車体の電源を切ってバッテリーと USB 給電を外します。HAT の青いねじ端子は左下、液晶は端子を上にして裏面を手前にします。上辺の 40 ピンにまとめ、上段に灰の CS と緑の DC、下段に白の BL を含む 6 本を挿します。下端のサーボ列は液晶に使いません。

**白の BL は点灯試験用に 1 kΩ の抵抗を直列に入れ、下段左から 9 本目（物理 17 番・3.3 V）へ。** 青の SDA のすぐ左です。赤の VCC は物理 1 番（3.3 V）です。BL の定格は未確認です。5 V にはつながず、抵抗がない場合は仕様が確認できるまで白線を外します。

待機中は灰色の「AiDiy PieCar／待機」を表示します。接続後は測定方向の距離、ライン 5 点、駆動方向と速度指令値を表示します。下段の背景にマイク入力を赤、車体の再生音をシアンで重ねて表示します。

## Raspberry Pi と PWM HAT の使用端子・増設候補

現行実装の[車輪制御](../raspi/piecar_motor.py)と[センサー入力](../raspi/piecar_sensors.py)で使う番号です。GPIOはBCM番号です。PWM HATのチャンネル番号とは区別してください。

| 用途 | 使用箇所 |
| --- | --- |
| 車輪の方向 | GPIO 23、24、27、22 |
| 車輪の出力 | I²CのGPIO 2、3とPCA9685のチャンネル0、1 |
| 左から5点のライン | GPIO 5、6、13、19、26 |
| 前方の超音波 | GPIO 20、21 |
| 超音波の首振り | PWM HAT のチャンネル 15 |
| 車載カメラ | CSI |
| 追加の DIANN 液晶 | SPI0 の GPIO 8、10、11 と RST の 17、DC の 25 |
| Q5+ マイク・スピーカー | USB |

### ほかの増設候補

[PWM HAT V2.0](https://osoyoo.com/2025/09/11/osoyoo-pwm-hat-v2-0/) は上辺の 40 ピンに SPI0 の信号が出ています。[PWM HAT V1.0](https://osoyoo.com/2023/03/14/osoyoo-pwm-hat-v1-0/) には専用の SPI 端子もあります。[SPI0](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html) の GPIO 8（CE0）、10（MOSI）、11（SCLK）は上記の車体機器と重なりません。表情を表示する場合は、[Waveshare 1.3型 240×240 SPI LCD Module](https://www.waveshare.com/product/displays/lcd-oled/1.3inch-lcd-module.htm)のような配線式が候補です。[メーカーの標準配線](https://www.waveshare.com/wiki/1.3inch_LCD_Module)のリセット用GPIO 27は車輪と競合します。DC・RST・バックライトも含めて実物の空き端子とドライバー設定を照合してください。HDMI接続の小型画面も選べます。

[Pi 3BのUSB端子](https://www.raspberrypi.com/news/raspberry-pi-product-series-explained/)を使う[小型マイク](https://www.adafruit.com/product/3367)と[USBスピーカー](https://www.adafruit.com/product/3369)なら、音声に追加GPIOを使いません。[標準I²Sの信号](https://pip-assets.raspberrypi.com/categories/1259-audio-camera-and-display/documents/RP-009699-WP-1-Using%20the%20I2S%20peripherals%20on%20Raspberry%20Pi%20SBCs.pdf#page=7)はGPIO 19・20・21がセンサーと重なります。

この節の候補は実機未検証です。取り付け寸法、電源の余裕、信号電圧、実際の配線、OS の設定を確認します。
