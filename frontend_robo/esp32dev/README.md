# AiDiy ESP32 Dev（実験的機能）

[ideaspark ESP32 2.8インチ IPSタッチ液晶付き（ASIN B0HHSHFZ8Q）](https://www.amazon.co.jp/dp/B0HHSHFZ8Q) を、PCから画像・メッセージを表示するガジェットとして使う実装です。Wi-Fi・クラウド・業務DBは不要です。タッチ入力、動画、車体制御は本版の対象外です。

## PC側

1. `frontend_robo` で `python _setup.py --target esp32dev` を実行。
2. `aidiy_esp32dev` で起動。Windowsでは `frontend_robo\aidiy_esp32dev.cmd` も利用できます。
3. USB給電したESP32を起動させてから「Bluetoothで接続」で `AiDiy ESP32 Dev` を選択。初回は、ESP32の液晶が示す6桁をPCに入力します。macOSはOS側の案内に従います。番号は設定ファイルやログへ保存しません。
4. 画像ファイル（PNG、JPEG、WebP。10MBまで）またはメッセージを選び、プレビューを確認して「本体に表示」を押します。文字はPC側で画像にするため、ESP32に日本語フォントを置く必要はありません。白黒の文字は240×320、画像は120×160・256色を液晶全体へ拡大します。メッセージは96文字までで、改行を含め表示に9行を超える場合は末尾を省略します。転送時間はアダプターと電波環境によって変わります。
5. 「接続を切る」で終了。ESP32は受信完了・照合後にだけ描画し、切断や不完全なフレームでは直前の画像を維持します。電源オフで表示内容は消えます。

## 本体側の導入

- メーカー付属microSDにある**対象製品のディスプレイサンプル**から、TFT_eSPI用の設定（液晶のドライバーとピン配置）を使用します。別製品のピン表は使いません。まずメーカーの液晶サンプルで表示を確認してください。AiDiyでは未確認のピン番号を同梱しません。
- ArduinoのESP32ボードパッケージ（3.3.x）、[NimBLE-Arduino 2.3.7](https://github.com/h2zero/NimBLE-Arduino/tree/2.3.7)、[TFT_eSPI](https://github.com/Bodmer/TFT_eSPI) とメーカー設定が必要です。
- Arduino IDEなら `aidiy_esp32dev/firmware/esp32dev/esp32dev.ino` を開き、ESP32 Dev Module と Huge APP を選択します。CLIなら `frontend_robo` で `python _build.py --target esp32dev`。成果物は `esp32dev/.esp32dev/firmware/`。CLIビルドではUSB書き込みを行いません。実機書き込み時はUSBの対象ポートを確認して、Arduino IDEから実行します。
- メーカー設定が違うと、コンパイルできても表示できません。ST7789系・240×320縦の設定が必要です。付属サンプルの電源・バックライト設定も照合します。
- `python _cleanup.py --target esp32dev` はESP32 Devの専用環境と同じ配置元のランチャーだけを削除します。Arduinoの共通環境・元のスケッチには触れません。

## 確認方法

`node --test esp32dev/aidiy_esp32dev/remote/test.cjs` と、`g++ -std=c++11 esp32dev/checks/receiver.cpp -o /tmp/aidiy-esp32dev-test && /tmp/aidiy-esp32dev-test`（`frontend_robo` から）。実機確認では初回の誤コード拒否／正しいコード／再接続、漢字と改行、画像の四隅と赤緑青、転送途中の切断からの回復を確認します。クラウドではPCセットアップ・起動ファイルの検査、Chromium上の模擬送受信、本体受信ロジックのC++試験を確認。付属の液晶設定を適用したファームウェアのビルド、実機への書き込み・表示、Windowsの実Bluetoothペアリングは未確認です。

## 通信

独立したBLEサービス。暗号化・認証済みのリンクだけが利用できます。受信側は順序・長さ・CRC32（転送破損の検出用）を確認し、描画後に状態を返します。ペアリングの方式は [Electron Device Access](https://www.electronjs.org/docs/latest/tutorial/devices#bluetooth) と [NimBLE-Arduino](https://github.com/h2zero/NimBLE-Arduino/tree/2.3.7) に沿います。
