# 0. ハードウェア

[車体と配線を写真で確認する](./_index.html) ／ [端子一覧](./_index.html#pins) ／ [液晶の配線と表示](./DIANN_ST7789.html)

- [対象のAmazon商品](https://www.amazon.co.jp/dp/B08M8TFPK8)。Raspberry Pi本体は別途必要です。
- [OSOYOO公式の日本語手順](https://osoyoo.com/ja/2023/03/30/osoyoo-v4-0-robotic-car-for-raspberry-pi-introduction-model2020005500/) はV4.0（モデル2020005500）向けです。現物の型番・基板の版が一致するかを先に確認します。
- 記録欄：使用するPiの型番、車体基板の版、電源、CSIカメラとケーブルの型番、センサー構成。未確認の端子割り当ては記載しません。

[公式製品写真・対応基板の見分け方](./写真と基板の見分け方.md)も参照してください。

## 購入予定の液晶モニター

**[DIANN 1.54型 ST7789V の商品情報と取り付け手順](./DIANN_ST7789.md)**　｜　[HAT の配線図（SVG）](./DIANN_ST7789_PWM_HAT配線図.svg)　｜　[商品画像](./DIANN_ST7789_購入候補.png)

前方距離、ライン 5 点、駆動方向と PWM 指令値を表示します。両版とも待機中から表示し、接続後は共通の液晶部品が担当します。Wi-Fi 版は部品を無線で更新できます。VCC は 3.3 V、BL は仕様確認まで未接続です。

## Pi 3BとPWM HAT V1.0の増設候補

現行実装の[車輪制御](../raspi/piecar_motor.py)と[センサー入力](../raspi/piecar_sensors.py)で使う番号です。GPIOはBCM番号です。PWM HATのチャンネル番号とは区別してください。

| 用途 | 使用箇所 |
| --- | --- |
| 車輪の方向 | GPIO 23、24、27、22 |
| 車輪の出力 | I²CのGPIO 2、3とPCA9685のチャンネル0、1 |
| 左から5点のライン | GPIO 5、6、13、19、26 |
| 前方の超音波 | GPIO 20、21 |
| 車載カメラ | CSI |
| 増設予定の DIANN 液晶 | SPI0 の GPIO 8、10、11 と RST の 17、DC の 25 |

[PWM HAT V1.0](https://osoyoo.com/2023/03/14/osoyoo-pwm-hat-v1-0/)にはSPI端子があります。[SPI0の信号](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html)のうちGPIO 8（CE0）、10（MOSI）、11（SCLK）は上記と重なりません。表情を表示する場合は、[Waveshare 1.3型 240×240 SPI LCD Module](https://www.waveshare.com/product/displays/lcd-oled/1.3inch-lcd-module.htm)のような配線式が候補です。[メーカーの標準配線](https://www.waveshare.com/wiki/1.3inch_LCD_Module)のリセット用GPIO 27は車輪と競合します。DC・RST・バックライトも含めて実物の空き端子とドライバー設定を照合してください。HDMI接続の小型画面も選べます。

[Pi 3BのUSB端子](https://www.raspberrypi.com/news/raspberry-pi-product-series-explained/)を使う[小型マイク](https://www.adafruit.com/product/3367)と[USBスピーカー](https://www.adafruit.com/product/3369)なら、音声に追加GPIOを使いません。[標準I²Sの信号](https://pip-assets.raspberrypi.com/categories/1259-audio-camera-and-display/documents/RP-009699-WP-1-Using%20the%20I2S%20peripherals%20on%20Raspberry%20Pi%20SBCs.pdf#page=7)はGPIO 19・20・21がセンサーと重なります。

増設品は実機未検証です。取り付け寸法、電源の余裕、信号電圧、実際の配線、OSの設定を確認します。現行のリモコンに音声の送受信は含みません。
