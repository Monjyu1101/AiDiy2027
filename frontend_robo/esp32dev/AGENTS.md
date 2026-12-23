# aidiy_esp32dev

実験的なBLE表示ガジェット。上位の [frontend_robo/AGENTS.md](../AGENTS.md) と [操作・検証手順](./README.md) を参照する。PC側のBluetooth選択・ウィンドウ操作・Electron導入は共通実装を使い、車両制御は持たない。

`aidiy_esp32dev/remote/` がPC側、`aidiy_esp32dev/firmware/esp32dev/` がArduino側。プロトコル変更は双方とテストを同期する。メーカーのTFT設定は実機と照合し、他機種のピンを推測で指定しない。

資料の構成はRobo共通の作法に合わせ、`0_hardware/` をメーカー・販売元の出典、`1_通信_bluetooth/` を接続、`2_表示デモ/` を試運転、`3_プログラムガイド/` を導入と操作にする。メーカー付属データをAiDiyソースに混ぜない。
