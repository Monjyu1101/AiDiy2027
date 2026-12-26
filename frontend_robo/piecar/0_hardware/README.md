# 0. ハードウェア

[車体と配線を写真で確認する](./_index.html) ／ [端子一覧](./_index.html#pins) ／ [液晶の配線と表示](./DIANN_ST7789.html)

- [対象のAmazon商品](https://www.amazon.co.jp/dp/B08M8TFPK8)。Raspberry Pi本体は別途必要です。
- [OSOYOO公式の日本語手順](https://osoyoo.com/ja/2023/03/30/osoyoo-v4-0-robotic-car-for-raspberry-pi-introduction-model2020005500/) はV4.0（モデル2020005500）向けです。現物の型番・基板の版が一致するかを先に確認します。
- 記録欄：使用するPiの型番、車体基板の版、電源、CSIカメラとケーブルの型番、センサー構成。未確認の端子割り当ては記載しません。

[公式製品写真・対応基板の見分け方](./写真と基板の見分け方.md)も参照してください。

## 液晶モニターの接続

**[V2.0 の配線を 1 本ずつ確認する](./DIANN_ST7789.html#v2)**　｜　[端子表と商品情報](./DIANN_ST7789.md)　｜　[V1.0 の配線図](./DIANN_ST7789.html#v1)

[![PWM HAT V2.0 の上辺 40 ピンと ST7789V の裏面。左端は BL、右端は GND。](DIANN_ST7789_PWM_HAT_V2.0配線図.svg)](./DIANN_ST7789_PWM_HAT_V2.0配線図.svg)

Pi を安全に終了し、車体の電源を切ってバッテリーと USB 給電を外します。HAT の青いねじ端子は左下、液晶は端子を上にして裏面を手前にします。上辺の 40 ピンにまとめ、上段に灰の CS と緑の DC、下段に白の BL を含む 6 本を挿します。下端のサーボ列は液晶に使いません。

**白の BL は点灯試験用に 1 kΩ の抵抗を直列に入れ、下段左から 9 本目（物理 17 番・3.3 V）へ。** 青の SDA のすぐ左です。赤の VCC は物理 1 番（3.3 V）です。BL の定格は未確認です。5 V にはつながず、抵抗がない場合は仕様が確認できるまで白線を外します。

待機中は灰色の「AiDiy PieCar／待機」を表示します。接続後は共通の液晶部品が前方距離、ライン 5 点、駆動方向と PWM 指令値を表示します。Wi-Fi Direct 接続中は部品を更新できます。

## Raspberry Pi と PWM HAT の使用端子・増設候補

現行実装の[車輪制御](../raspi/piecar_motor.py)と[センサー入力](../raspi/piecar_sensors.py)で使う番号です。GPIOはBCM番号です。PWM HATのチャンネル番号とは区別してください。

| 用途 | 使用箇所 |
| --- | --- |
| 車輪の方向 | GPIO 23、24、27、22 |
| 車輪の出力 | I²CのGPIO 2、3とPCA9685のチャンネル0、1 |
| 左から5点のライン | GPIO 5、6、13、19、26 |
| 前方の超音波 | GPIO 20、21 |
| 車載カメラ | CSI |
| 追加の DIANN 液晶 | SPI0 の GPIO 8、10、11 と RST の 17、DC の 25 |

[PWM HAT V2.0](https://osoyoo.com/2025/09/11/osoyoo-pwm-hat-v2-0/) は上辺の 40 ピンに SPI0 の信号が出ています。[PWM HAT V1.0](https://osoyoo.com/2023/03/14/osoyoo-pwm-hat-v1-0/) には専用の SPI 端子もあります。[SPI0](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html) の GPIO 8（CE0）、10（MOSI）、11（SCLK）は上記の車体機器と重なりません。表情を表示する場合は、[Waveshare 1.3型 240×240 SPI LCD Module](https://www.waveshare.com/product/displays/lcd-oled/1.3inch-lcd-module.htm)のような配線式が候補です。[メーカーの標準配線](https://www.waveshare.com/wiki/1.3inch_LCD_Module)のリセット用GPIO 27は車輪と競合します。DC・RST・バックライトも含めて実物の空き端子とドライバー設定を照合してください。HDMI接続の小型画面も選べます。

[Pi 3BのUSB端子](https://www.raspberrypi.com/news/raspberry-pi-product-series-explained/)を使う[小型マイク](https://www.adafruit.com/product/3367)と[USBスピーカー](https://www.adafruit.com/product/3369)なら、音声に追加GPIOを使いません。[標準I²Sの信号](https://pip-assets.raspberrypi.com/categories/1259-audio-camera-and-display/documents/RP-009699-WP-1-Using%20the%20I2S%20peripherals%20on%20Raspberry%20Pi%20SBCs.pdf#page=7)はGPIO 19・20・21がセンサーと重なります。

増設品は実機未検証です。取り付け寸法、電源の余裕、信号電圧、実際の配線、OSの設定を確認します。現行のリモコンに音声の送受信は含みません。
