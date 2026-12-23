# AiDiy ESP32 Dev（実験的機能）

[ideaspark ESP32 2.8インチ Touch版（ASIN B0HHSHFZ8Q）](https://www.amazon.co.jp/dp/B0HHSHFZ8Q) に、PCからBluetoothで画像・メッセージを表示します。Wi-Fi・クラウド・業務DBは不要です。タッチ入力、動画、車体制御は対象外です。

## 資料とソース

| フォルダ | 内容 |
| --- | --- |
| [`0_hardware/`](./0_hardware/README.md) | メーカーの製品説明・写真、配線表、付属microSD資料の入手元 |
| [`1_通信_bluetooth/`](./1_通信_bluetooth/README.md) | AiDiyのペアリング、診断と通信 |
| [`2_表示デモ/`](./2_表示デモ/README.md) | 初回の表示デモと実機・模擬の確認手順 |
| [`3_プログラムガイド/`](./3_プログラムガイド/導入と操作.md) | PCの準備、USB書き込み、画面操作、故障切り分け |
| [`aidiy_esp32dev/`](./aidiy_esp32dev/README.md) | AiDiy独自のElectron・ESP32コードの入口 |

## すぐ使う

`frontend_robo` から `python _setup.py --target esp32dev` を実行し、`aidiy_esp32dev` でPC画面を開きます。Windowsの直接起動は [aidiy_esp32dev.cmd](../aidiy_esp32dev.cmd) です。本体は [Arduino IDEでUSB書き込み](./3_プログラムガイド/導入と操作.md#本体側の導入usb書き込み) します。microSDにプログラムを焼く方式ではありません。

初回は横表示で「Hello World!」です。左に入力プレビュー、右に「表示中の内容」と接続ボタン、下に入力欄を配置。右は送信成功までは製品イラストを表示し、Bluetooth接続時に現在の入力内容を自動送信します。「本体に表示」で成功した内容を次回起動時に入力欄へ復元します。ウィンドウは正方形に近い標準サイズで、ピン止めは初期OFFです。

左右の表示枠は、縦・横それぞれの液晶範囲を示します。枠はPC画面にのみ表示され、本体には送信しません。

[setup](./_setup.py) / [build](./_build.py) / [cleanup](./_cleanup.py) は独立して実行できます。製品付属のサンプル・説明書はAiDiyのソースや成果物と区別してください。
