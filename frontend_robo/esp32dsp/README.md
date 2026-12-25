# AiDiy ESP32 Display Control（実験的機能）

[ideaspark ESP32 2.8インチ Touch版（ASIN B0HHSHFZ8Q）](https://www.amazon.co.jp/dp/B0HHSHFZ8Q) に、PCからBluetoothで画像・メッセージを表示します。現行実装では本体のタッチ操作で補正とゲームを利用できます。Wi-Fi・クラウド・業務DBは不要です。動画と車体制御は対象外です。

## 資料とソース

ブラウザーで [総合ガイド](./_index.html) を開きます。初回は 0 で本体を確認し、[PCの準備](./aidiy_esp32dsp/_index.html#pc)と 3 の USB 転送を済ませます。AiDiy 版が入っていれば、1 から接続と表示を試せます。

| フォルダ | ブラウザーで開く | 関連資料 |
| --- | --- | --- |
| `0_hardware/` | [本体・USB・付属のmicroSD](./0_hardware/_index.html) | [配線表とメーカー資料](./0_hardware/README.md)、[付属カードの原文](./0_hardware/Document.txt)、[初回設定メモ](./0_hardware/初回設定メモ.md) |
| `1_デモ_bluetooth/` | [接続して「こんにちは」を送る](./1_デモ_bluetooth/_index.html) | [BLEの診断と通信仕様](./1_デモ_bluetooth/README.md) |
| `2_デモ_display/` | [縦横の表示とタッチ操作](./2_デモ_display/_index.html) | [メーカーサンプル](./2_デモ_display/_index.html#samples)、[セルフテスト](./2_デモ_display/README.md) |
| `3_プログラムガイド/` | [USB転送と再ビルド](./3_プログラムガイド/_index.html) | [PCだけで画像のデータ量を調べる](./3_プログラムガイド/_index.html#practice)、[導入と操作](./3_プログラムガイド/導入と操作.md) |
| `aidiy_esp32dsp/` | [リモコンの使い方](./aidiy_esp32dsp/_index.html) | [Electron と ESP32 の実装](./aidiy_esp32dsp/README.md) |

## すぐ使う

PC画面のタイトルは **AiDiy ESP32 Display Control** です。本体の待受画面とBluetoothの機器一覧には **AiDiy ESP32 Display** と表示されます。

`frontend_robo` から `python _setup.py --target esp32dsp` を実行し、`aidiy_esp32dsp` でPC画面を開きます。Windowsの直接起動は [aidiy_esp32dsp.cmd](../aidiy_esp32dsp.cmd) です。初回と旧版からの更新時は本体をUSBでつなぎ、右下の [プログラム転送](./3_プログラムガイド/_index.html) から「転送する」を選びます。変更された領域だけを書き込み、4領域を照合します。自動バックアップは行いません。同梱のZIPを使う場合、Arduino IDEやmicroSDは不要です。

BIZ UDゴシック・BIZ UD明朝・Zen 丸ゴシックは[公式TTFとライセンスを同梱](../fonts/)しています。アプリは `frontend_robo/fonts/` 内のTTFと字形表をSHA-256で照合して直接読みます。セットアップにフォントの取得・コピー処理はありません。背景画像なしの対応文字は本体で描画します。ペアリングは機器名を選ぶだけで番号の入力は不要です。初回の番号照合がないため、手元の本体を区別できる場所で接続します。

本体の同じ場所を素早く3回タップすると[タッチメニュー](./aidiy_esp32dsp/_index.html#touch)が開きます。5点のキャリブレーションとインベーダーが使えます。もう一度3回タップすると直前のメッセージに戻ります。

初回は横表示で「Hello World!」です。左に入力プレビュー、右に「表示中の内容」と接続ボタン、下に入力欄を配置。右は送信成功までは製品イラストを表示し、Bluetooth接続時に現在の入力内容を自動送信します。「本体に表示」で成功した内容を次回起動時に入力欄へ復元します。ウィンドウは正方形に近い標準サイズで、ピン止めは初期OFFです。

左右の表示枠は、縦・横それぞれの液晶範囲を示します。枠はPC画面にのみ表示され、本体には送信しません。

初期画面の「メーカー資料」から [www.github.com/GJKJ/ESP3228LCD](https://github.com/GJKJ/ESP3228LCD) を開けます。本体の待受画面にも同じURLを表示します。送信する文章や画像には入りません。

[setup](./_setup.py) / [build](./_build.py) / [cleanup](./_cleanup.py) は独立して実行できます。製品付属のサンプル・説明書はAiDiyのソースや成果物と区別してください。
