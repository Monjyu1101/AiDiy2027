# AiDiy ESP32 Display Control（実験的機能）

[ideaspark ESP32 2.8インチ Touch版（ASIN B0HHSHFZ8Q）](https://www.amazon.co.jp/dp/B0HHSHFZ8Q) に、PCからBluetoothで画像・メッセージを表示します。本体だけで電卓、在席離席、手書きメモ、計時、ゲーム、フォトスタンドも使えます。Wi-Fi・クラウド・業務DBは不要です。動画と車体制御は対象外です。

**本体のフラッシュ容量は16 MB（16,777,216バイト）** です。[手元のESP32-D0WDでの確認記録](./0_hardware/初回設定メモ.md)に基づく値で、microSDは含みません。AiDiy版は[先頭4 MiBにアプリとデータを配置](./0_hardware/README.md#16-mbの使い分け)し、残り12 MiBは未割り当てです。アプリの上限はフォント込みで3 MiB（Huge APP）。全体バックアップには16 MBすべてを保存します。

写真入りのmicroSDを挿して起動し、Bluetooth未接続のまま30秒待つと[フォトスタンド](./2_デモ_display/_index.html#photo)が始まります。待受中にカード直下の `images` フォルダー以下を検索し、`images` がなければカード全体から写真を探します。写真をタップすると待受に戻ります。PCから受信したメッセージは自動で写真に切り替わりません。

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

PC画面のタイトルは **AiDiy ESP32 Display Control** です。本体の待受画面とBluetoothの機器名は **AiDiy ESP32 Display** です。Windowsの一覧に見当たらないときは[Bluetoothの確認手順](./1_デモ_bluetooth/_index.html#check)を参照してください。

`frontend_robo` から `python _setup.py --target esp32dsp` を実行し、`aidiy_esp32dsp` でPC画面を開きます。Windowsの直接起動は [esp32dsp/bin/aidiy_esp32dsp.cmd](./bin/aidiy_esp32dsp.cmd) です。初回と旧版からの更新時は本体をUSBでつなぎ、右下の [プログラム転送](./3_プログラムガイド/_index.html) から「転送する」を選びます。変更された領域だけを書き込み、4領域を照合します。自動バックアップは行いません。同梱のZIPを使う場合、Arduino IDEやmicroSDは不要です。

BIZ UDゴシック・BIZ UD明朝・Zen 丸ゴシックは[公式TTFとライセンスを同梱](../fonts/)しています。アプリは `frontend_robo/fonts/` 内のTTFと字形表をSHA-256で照合して直接読みます。セットアップにフォントの取得・コピー処理はありません。背景画像なしの対応文字は本体で描画します。Windows ではリモコンで機器名を選ぶと、初回は登録を行い、2回目からは登録を確認します。番号の入力は不要です。OS の承認画面が出たときだけ機器名を確認してください。初回の番号照合がないため、手元の本体を区別できる場所で接続します。

本体の同じ場所を素早く3回タップすると[タッチメニュー](./2_デモ_display/_index.html#touch)が開きます。Bluetooth未接続の待受画面では、下端の「3回タップでメニュー」の帯を1回タップしても開けます。上下のスワイプか右の矢印でスクロールします。「メニュー」→「表示へ」で直前のメッセージまたは待受に戻ります。⑧「機器状況」でフラッシュ容量とフォント込みのアプリ使用量、アプリ領域の空きを確認できます。

PCのリモコンは毎回「横表示」（320×240）で開きます。初回の文章は「Hello World!」です。左に入力プレビュー、右に「表示中の内容」と接続ボタン、下に入力欄を配置。未接続時は右に製品イラストと「メーカー資料」リンクを表示し、自分でBluetooth機器を選んで接続すると現在の入力内容を一度だけ送信します。[通信断からの自動復帰](./1_デモ_bluetooth/README.md#一時的な通信断からの復帰) では転送を再開しません。背景画像を送ると、[本体と右の枠に上から順に画像が現れます](./2_デモ_display/_index.html#progress)。送信欄の右端にある「本体に表示」で送信に成功すると、次回起動時に文章、書体、文字サイズ、配色、背景画像を復元します。ウィンドウは正方形に近い標準サイズで、ピン止めは初期OFFです。

左右の表示枠は、縦・横それぞれの液晶範囲を示します。枠はPC画面にのみ表示され、本体には送信しません。

Bluetooth で接続し、送信後に「ログを取得」を押すと、PieCar と共通の画面で起動・接続初期化・表示完了などを確認し、JSONL で保存できます。[本体のログと再取得](./aidiy_esp32dsp/_index.html#logs) を参照してください。

本体は横向きの[待受画面](./1_デモ_bluetooth/待受画面.png)で起動します。左にAiDiyのアイコン、右に[プロジェクト](https://github.com/Monjyu1101/AiDiy2027)のQRコード、下に同じURLを表示します。アイコンと待受・メニュー用の16階調の字形はファームウェアに含まれ、電源を入れるたびに本体が描画します。PCやmicroSDは不要です。

PCの「メーカー資料」からは引き続き[付属カードの案内先](https://github.com/GJKJ/ESP3228LCD)を開けます。待受のロゴ・URL・QRコードは送信する文章や画像には入りません。

[setup](./_setup.py) / [build](./_build.py) / [cleanup](./_cleanup.py) は独立して実行できます。製品付属のサンプル・説明書はAiDiyのソースや成果物と区別してください。
