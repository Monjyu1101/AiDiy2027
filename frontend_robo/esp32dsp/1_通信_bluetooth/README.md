# BLE接続と通信（AiDiy実験的機能）

本機能はPCからESP32に画面を送るものです。Tiny:bit/PieCar-BTとは機器名もサービスも異なり、車両制御とは互換ではありません。会場Wi-Fiには参加しません。

## 接続を確認する

1. 電源を入れ、基板の液晶で AiDiy の起動画面を確認します。メーカーのデモを入れたままでは AiDiy の機器名は表示されません。
2. PCのBluetoothをオンにして `aidiy_esp32dsp` の「Bluetoothで接続」を押し、一覧から `aidiy esp32dsp` を選びます。初回だけ、手元の液晶に出た6桁を入力します。macOSではOSの案内に従います。コードをログやスクリーンショットに残さないでください。
3. `aidiy_esp32dsp --diagnostics` はPCのBLEを調べるだけです。本体の発見・認証・受信までは確認しません。
4. 接続しても転送は自動開始しません。「本体に表示」で明示的に送ります。転送に失敗した場合は、接続状態、PC／本体の版の一致、他のPCが先に接続していないかを確認します。

## プロトコル概要

独立したBLEサービス。通信形式は版2。文字色と、単色または画像の背景、および液晶全解像度の文字マスクを1フレームで送ります。暗号化・認証済みのリンクだけが利用できます。受信側は順序・長さ・CRC32（転送破損の検出用）を確認し、描画後に状態を返します。ペアリングの方式は [Electron Device Access](https://www.electronjs.org/docs/latest/tutorial/devices#bluetooth) と [NimBLE-Arduino](https://github.com/h2zero/NimBLE-Arduino/tree/2.3.7) に沿います。

旧スケッチの機器名は `AiDiy ESP32 Dev` のままでも選択できます。本体に新しいスケッチを書き込むと `aidiy esp32dsp` になります。BLEのサービスIDと通信形式は変わりません。
