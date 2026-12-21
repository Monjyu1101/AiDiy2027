# 1. 通信：PieCar専用 Bluetooth LE（実験的機能）

Tiny:bitと共通なのはNordic UARTサービスと通知・書き込みの考え方です。既存 `aidiy_tinybit` は変更せず、PieCarは別の `aidiy_piecar` として起動します。[Pi側のBLE静止画](../2_映像_camera/README.md) は別サービスで、撮影1回に対して640×400のJPEGを複数ページで返します。Wi-Fi映像は含めません。

| 項目 | 仕様 |
| --- | --- |
| 発見 | 広告名は `AiDiy PieCar`。PC側はその名前で探し、接続後にNUSサービス `6e400001-b5a3-f393-e0a9-e50e24dcca9e` を使う |
| 信頼 | BlueZでペアリング・信頼設定済みの指定PCから、暗号化されたATT書き込みを受け付ける。ペアリング専用モードでは走行不可 |
| 識別と形式の選択 | 通知を購読後、`?#` → `PC1#`。左折・右折対応は直前に `C2#`、共通操作の対応は `C3#` を通知。新しいPC側は `V3#` を送り、Pi側の `V3#` 応答後だけ共通形式を使う。再接続時は選び直す。識別は認可の代わりではない |
| 共通操作 | Tiny:bitと同じ `P<方向A〜F><速度1〜3>#`。A前進、B後退、C左折、D右折、E左回転、F右回転。約200msでPi側も停止し `XT#` を通知。連続1〜5回はPC側が停止応答と休止を挟み、一回ずつ要求する。停止は `0#`（共通形式では `N#` も可） |
| 旧PieCarとの接続 | 共通形式を選ばない場合は `PF1# / PB1# / PL1# / PR1#`、対応版のみ左折 `PT1#`・右折 `PU1#`。低速・約250msの1ステップ。例：`PF1#` は旧形式の前進と共通形式の右回転で意味が異なるため、形式を混在させない。機器名・センサー・停止通知は従来のPieCar専用のまま |
| 監視 | `H#` は通信の死活確認とセンサー表示用。ステップは延長せず、切断・通知解除・通信期限で停止し、自動再発進しない |
| センサー | `S2.00,01000#` のように距離と左から右の5点を通知。欠測は距離 `--`、ラインの点 `-`。前方2cm以下（後退以外）か全点黒で停止 |

接続方法は[写真付き導入・操作ガイド](../3_プログラムガイド/導入と操作.md)。BlueZの[書き込み・通知仕様](https://github.com/bluez/bluez/blob/master/doc/org.bluez.GattCharacteristic.rst)を参照。クラウド試験はD-Busの疑似接続までで、実機の電波・ペアリングは未検証です。

## OSOYOO公式サンプルとの切り分け

[V2.1 Lesson 4](https://osoyoo.com/2022/07/22/osoyoo-raspberry-pi-v2-1-car-lesson-4-use-mobile-app-to-control-with-udppython/) と [V4.0 Lesson 4](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v2-0-car-lesson-4-use-mobile-app-to-control-with-udppython/) の純正リモコン例はWi-Fi上のUDPです。純正動作の確認はそのサンプルを使い、Tiny:bit互換BLEとしては扱いません。対象機種の公式BLE例が確認できた場合は優先し、既存リモコンと互換にならない部分だけをAiDiy側で補います。
