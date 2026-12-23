# AiDiy ESP32 Dev（実験的機能）

[ideaspark ESP32 2.8インチ IPSタッチ液晶付き（ASIN B0HHSHFZ8Q）](https://www.amazon.co.jp/dp/B0HHSHFZ8Q) を、PCから画像・メッセージを表示するガジェットとして使う実装です。Wi-Fi・クラウド・業務DBは不要です。タッチ入力、動画、車体制御は本版の対象外です。

## PC側

1. `frontend_robo` で `python _setup.py --target esp32dev` を実行。
2. `aidiy_esp32dev` で起動。Windowsでは `frontend_robo\aidiy_esp32dev.cmd` も利用できます。
3. USB給電したESP32を起動させてから「Bluetoothで接続」で `AiDiy ESP32 Dev` を選択。初回は、ESP32の液晶が示す6桁をPCに入力します。macOSはOS側の案内に従います。番号は設定ファイルやログへ保存しません。
4. 右の「表示設定」で縦・横を選び、背景画像（PNG、JPEG、WebP、10MBまで）を選択します。「解除」すると指定の背景色に戻ります。背景画像は中央を基準にトリミングします。表示テキスト・文字色・フォントサイズを設定すると、文字を自動で画面中央に配置します。文字が収まらない場合は、送信プレビューに末尾の「…」を表示します。文字なしの背景だけも送れます。
5. 右の「送信プレビュー」に、ESP32に送る色と向きを随時表示します。文字はPCで描画するため、ESP32に日本語フォントは不要です。文字と単色背景は液晶の全解像度、画像背景は120×160（横は160×120）の256色を拡大します。
6. 「本体に表示」を押し、ESP32が描画完了を応答したときだけ、左の「最終送信結果」が送信時の縦横と内容に更新されます。転送中に編集した内容は次回の送信分です。失敗や切断では直近の成功結果を維持します。左の表示は送ったデータの記録で、実機画面を撮影しているわけではありません。アプリを起動し直すと未送信に戻ります。

## 本体側の導入

- メーカー付属microSDにある**対象製品のディスプレイサンプル**から、TFT_eSPI用の設定（液晶のドライバーとピン配置）を使用します。別製品のピン表は使いません。まずメーカーの液晶サンプルで表示を確認してください。AiDiyでは未確認のピン番号を同梱しません。
- ArduinoのESP32ボードパッケージ（3.3.x）、[NimBLE-Arduino 2.3.7](https://github.com/h2zero/NimBLE-Arduino/tree/2.3.7)、[TFT_eSPI](https://github.com/Bodmer/TFT_eSPI) とメーカー設定が必要です。
- Arduino IDEなら `aidiy_esp32dev/firmware/esp32dev/esp32dev.ino` を開き、ESP32 Dev Module と Huge APP を選択します。CLIなら `frontend_robo` で `python _build.py --target esp32dev`。成果物は `esp32dev/.esp32dev/firmware/`。CLIビルドではUSB書き込みを行いません。実機書き込み時はUSBの対象ポートを確認して、Arduino IDEから実行します。
- PCと本体は同じ版を使います。背景・文字の合成と横表示以前のスケッチを書き込んでいる場合は、USBから最新版に書き換えてください。メーカー設定が違うと、コンパイルできても表示できません。ST7789系・240×320縦の設定が必要です。付属サンプルの電源・バックライト設定も照合します。
- `python _cleanup.py --target esp32dev` はESP32 Devの専用環境と同じ配置元のランチャーだけを削除します。Arduinoの共通環境・元のスケッチには触れません。

## 確認方法

`node --test esp32dev/aidiy_esp32dev/remote/test.cjs` と、`g++ -std=c++11 esp32dev/checks/receiver.cpp -o /tmp/aidiy-esp32dev-test && /tmp/aidiy-esp32dev-test`（`frontend_robo` から）。実機確認では初回の誤コード拒否／正しいコード／再接続、漢字と改行、画像の四隅と赤緑青、転送途中の切断からの回復を確認します。クラウドではPCセットアップ・起動ファイルの検査、Chromium上の模擬送受信、本体受信ロジックのC++試験を確認。付属の液晶設定を適用したファームウェアのビルド、実機への書き込み・表示、Windowsの実Bluetoothペアリングは未確認です。

## 通信

独立したBLEサービス。通信形式は版2。文字色と、単色または画像の背景、および液晶全解像度の文字マスクを1フレームで送ります。暗号化・認証済みのリンクだけが利用できます。受信側は順序・長さ・CRC32（転送破損の検出用）を確認し、描画後に状態を返します。ペアリングの方式は [Electron Device Access](https://www.electronjs.org/docs/latest/tutorial/devices#bluetooth) と [NimBLE-Arduino](https://github.com/h2zero/NimBLE-Arduino/tree/2.3.7) に沿います。
