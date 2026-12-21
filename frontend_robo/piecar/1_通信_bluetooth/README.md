# 1. 通信：PieCar専用 Bluetooth LE（実験的機能）

Tiny:bitと共通なのはNordic UARTサービスと通知・書き込みの考え方です。既存 `aidiy_tinybit` は変更せず、PieCarは別の `aidiy_piecar` として起動します。[Pi側のBLE静止画](../2_映像_camera/README.md) は別サービスで、撮影1回に対して640×400のJPEGを複数ページで返します。Wi-Fi映像は含めません。

| 項目 | 仕様 |
| --- | --- |
| 発見 | 広告名は `AiDiy PieCar`。PC側はその名前で探し、接続後にNUSサービス `6e400001-b5a3-f393-e0a9-e50e24dcca9e` を使う |
| 信頼 | BlueZでペアリング・信頼設定済みの指定PCから、暗号化されたATT書き込みを受け付ける。ペアリング専用モードでは走行不可 |
| 識別 | 通知を購読後、`?#` → `PC1#`。新しいPi側は直前に左折・右折対応の `C2#` を通知。旧版ではこの2操作だけ無効。識別は認可の代わりではない |
| 操作 | 前進 `PF1#`・後退 `PB1#`、左折 `PT1#`・右折 `PU1#`、左回転 `PL1#`・右回転 `PR1#`。どれも低速の250msステップ。`0#` は停止。1回の応答付き書き込みにつき1フレーム |
| 監視 | `H#` は通信の死活確認とセンサー表示用。ステップは延長せず、切断・通知解除・通信期限で停止し、自動再発進しない |
| センサー | `S2.00,01000#` のように距離と左から右の5点を通知。欠測は距離 `--`、ラインの点 `-`。前方2cm以下（後退以外）か全点黒で停止 |

接続方法は[写真付き導入・操作ガイド](../3_プログラムガイド/導入と操作.md)。BlueZの[書き込み・通知仕様](https://github.com/bluez/bluez/blob/master/doc/org.bluez.GattCharacteristic.rst)を参照。クラウド試験はD-Busの疑似接続までで、実機の電波・ペアリングは未検証です。

## OSOYOO公式サンプルとの切り分け

[V2.1 Lesson 4](https://osoyoo.com/2022/07/22/osoyoo-raspberry-pi-v2-1-car-lesson-4-use-mobile-app-to-control-with-udppython/) と [V4.0 Lesson 4](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v2-0-car-lesson-4-use-mobile-app-to-control-with-udppython/) の純正リモコン例はWi-Fi上のUDPです。純正動作の確認はそのサンプルを使い、Tiny:bit互換BLEとしては扱いません。対象機種の公式BLE例が確認できた場合は優先し、既存リモコンと互換にならない部分だけをAiDiy側で補います。
