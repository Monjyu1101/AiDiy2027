# AiDiy ESP32 Display Control（実験的機能）

[ideaspark ESP32 2.8インチ Touch版（ASIN B0HHSHFZ8Q）](https://www.amazon.co.jp/dp/B0HHSHFZ8Q) に、PCからBluetoothで画像・メッセージを表示します。Wi-Fi・クラウド・業務DBは不要です。タッチ入力、動画、車体制御は対象外です。

## 資料とソース

ブラウザーで [総合ガイド](./_index.html) または [リモコンの使い方](./aidiy_esp32dsp/_index.html) を開いてください。初回は [PCの準備](./aidiy_esp32dsp/_index.html#pc) から始めます。

| フォルダ | 内容 |
| --- | --- |
| [`0_hardware/`](./0_hardware/README.md) | 付属microSDの[案内原文](./0_hardware/Document.txt)、[メーカー資料](https://github.com/GJKJ/ESP3228LCD)、配線表、初回に控える設定 |
| [`1_通信_bluetooth/`](./1_通信_bluetooth/README.md) | AiDiyのペアリング、診断と通信 |
| [`2_表示デモ/`](./2_表示デモ/README.md) | 初回の表示デモと実機・模擬の確認手順 |
| [`3_プログラムガイド/`](./3_プログラムガイド/導入と操作.md) | PCの準備、USB書き込み、画面操作、故障切り分け |
| [`aidiy_esp32dsp/`](./aidiy_esp32dsp/README.md) | AiDiy独自のElectron・ESP32コードの入口 |

## すぐ使う

PC画面のタイトルは **AiDiy ESP32 Display Control** です。本体の待受画面とBluetoothの機器一覧には **AiDiy ESP32 Display** と表示されます。

`frontend_robo` から `python _setup.py --target esp32dsp` を実行し、`aidiy_esp32dsp` でPC画面を開きます。Windowsの直接起動は [aidiy_esp32dsp.cmd](../aidiy_esp32dsp.cmd) です。初回と旧版からの更新時は本体をUSBでつなぎ、右下の [プログラム転送](./3_プログラムガイド/_index.html) から「転送する」を選びます。変更された領域だけを書き込み、4領域を照合します。自動バックアップは行いません。同梱のZIPを使う場合、Arduino IDEやmicroSDは不要です。

セットアップでBIZ UDゴシック・BIZ UD明朝・Zen 丸ゴシックを `~/.aidiy/chache/fonts/` に取得し、次回は照合して再利用します。背景画像なしの対応文字は本体で描画します。ペアリングは機器名を選ぶだけで番号の入力は不要です。初回の番号照合がないため、手元の本体を区別できる場所で接続します。

Windowsでプロキシ経由の証明書チェーンをPythonが信頼できない場合は、Windows標準のcurl（Schannel）で同じプロキシ設定を使って再試行します。TLSとフォントのSHA-256を引き続き検証します。Windowsでも検証できない場合は、組織から配布された信頼済みCAと端末の時刻を確認してください。

本体の同じ場所を素早く3回タップすると[タッチメニュー](./aidiy_esp32dsp/_index.html#touch)が開きます。5点のキャリブレーションとインベーダーが使えます。もう一度3回タップすると直前のメッセージに戻ります。

初回は横表示で「Hello World!」です。左に入力プレビュー、右に「表示中の内容」と接続ボタン、下に入力欄を配置。右は送信成功までは製品イラストを表示し、Bluetooth接続時に現在の入力内容を自動送信します。「本体に表示」で成功した内容を次回起動時に入力欄へ復元します。ウィンドウは正方形に近い標準サイズで、ピン止めは初期OFFです。

左右の表示枠は、縦・横それぞれの液晶範囲を示します。枠はPC画面にのみ表示され、本体には送信しません。

初期画面の「メーカー資料」から [www.github.com/GJKJ/ESP3228LCD](https://github.com/GJKJ/ESP3228LCD) を開けます。本体の待受画面にも同じURLを表示します。送信する文章や画像には入りません。

[setup](./_setup.py) / [build](./_build.py) / [cleanup](./_cleanup.py) は独立して実行できます。製品付属のサンプル・説明書はAiDiyのソースや成果物と区別してください。
