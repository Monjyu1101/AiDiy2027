# aidiy_esp32dsp

実験的なBLE表示ガジェット。上位の [frontend_robo/AGENTS.md](../AGENTS.md) と [操作・検証手順](./README.md) を参照する。PC側のBluetooth選択・ウィンドウ操作・Electron導入は共通実装を使い、車両制御は持たない。

`aidiy_esp32dsp/remote/` がPC側、`aidiy_esp32dsp/firmware/esp32dsp/` がArduino側。プロトコル変更は双方とテストを同期する。メーカーのTFT設定は実機と照合し、他機種のピンを推測で指定しない。

Arduino CLI のビルド作業は `.esp32dsp/arduino/build/` に閉じ、検証した成果物を `~/.aidiy/bin/esp32dsp/` に保存する。スケッチ直下に出力する ESP32 の savehex フックを呼ばない。配布用ZIPの更新時にソース・成果物を照合する。[再ビルド手順](./3_プログラムガイド/導入と操作.md) を参照。

Bluetooth のサービスや特性を変更したら `esp32dsp.ino` の `notifyGattChange()` の構成版を更新する。画面転送の版とは独立。旧版とペアリング済みの PC でもログ特性が見えるか確認する。[ログ取得と再接続](./1_デモ_bluetooth/README.md#本体のログ) を参照。

[日本語ガイド](./_index.html) の資料は `0_hardware/` に本体と出典、`1_デモ_bluetooth/` に接続と文字送信、`2_デモ_display/` に表示とタッチ操作、`3_プログラムガイド/` にUSB転送とプログラムの練習を置く。各章は `_index.html` から開く。メーカー付属データをAiDiyソースに混ぜない。
