# ideaspark ESP32 2.8インチ Touch：メーカー資料と基板の確認

対象は **ideaspark ESP32 2.8インチ IPS、抵抗膜タッチ付き**です。Amazon Japanで確認した商品識別子は `B0HHSHFZ8Q`。同名の **Non-Touch** や、ideasparkの1.14／1.9インチ、他社の2.8インチ基板の設定は転用しません。

## メーカー・販売元資料

| 種類 | 入手元・扱い |
| --- | --- |
| 製品写真、仕様、Touch版／Non-Touch版の違い | [ideaSparkの販売ページと写真](https://www.ebay.com/itm/178481199123)。Touch版を参照。 |
| 液晶・タッチ・SDの端子対応と導入概要 | [販売元の製品説明・配線表](https://wxalbum-10001658-file.dianxiaomi.com/wxalbum/252986/20260907151738/96f7de8ca6bb90a6ca53cec2a17b8abc.png)。画像上段がTouch版。 |
| 説明書、ピン配置、メーカー純正サンプル | 販売元の説明では、付属の128MB microSDに日本語を含む導入説明・ピン資料・4本のサンプル（総合／液晶／タッチ／SD）が同梱。説明書本体やスケッチの公式な公開ダウンロードは確認できていません。非公式の別機種資料で代用しません。 |
| ESP32のArduino導入 | [Espressif公式](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html) |
| Arduino IDEでの書き込み | [Arduino公式](https://support.arduino.cc/hc/en-us/articles/4733681441116-Upload-a-sketch-in-Arduino-IDE) |

未接続時のアプリにはTouch版を識別するためのAiDiy製品イラストを同梱しています。販売元の画像・説明書・サンプルをAiDiy制作物として転載しません。手元のカードはそのまま保管し、閲覧・検証はカードリーダーでPCにコピーしたものを使ってください。本体を買い替えた場合は、同梱資料で版と配線を照合します。

## 販売元掲載の配線表

下表は上記のTouch版説明に記載された**基板内部のGPIO**です。利用者が液晶に線をつなぐための表ではありません。実機での計測値でもありません。

| 接続先 | 信号とGPIO |
| --- | --- |
| ST7789 240×320 IPS液晶 | DC＝2、RST＝4、CS＝15、BLK＝32 |
| XPT2046 抵抗膜タッチ | CS＝14、IRQ＝27 |
| microSD | CS＝13 |
| 液晶・タッチ・microSDの共有SPI | SCLK＝18、MISO＝19、MOSI＝23 |

AiDiy版の液晶設定は、購入した基板に付属する液晶単独サンプルを優先します。上のピン表だけでは、バックライト極性・色順・画面のオフセット等は確定しません。

## USBとドライバー

販売元のTouch版説明では、USB-C接続のUSBシリアル変換はCH340Gです。データ通信対応USB-Cケーブルを使い、OSがポートを認識しない場合に限り、基板を確認して[WCHの公式ドライバー案内](https://www.wch-ic.com/downloads/CH341SER_EXE.html)を参照してください。ファームウェアは基板にUSBで書き込み、microSDは起動ディスクとして使いません。
