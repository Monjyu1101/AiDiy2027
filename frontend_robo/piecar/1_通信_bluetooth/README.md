# 1. 通信（Tiny:bit互換Bluetooth LE、設計）

PieCarは実験的機能です。操作はBluetooth LEを先に検証し、Wi-Fiはカメラ映像用の候補として分離します。現段階は資料のみです。

## 互換にする範囲

PCは既存のaidiy_tinybitリモコンを入口にし、Raspberry PiをBLE周辺機器にします。Pi側はBlueZで広告とGATTを提供し、既存のNordic UARTサービスと書き込み・通知の組を使う設計です。車体のモーター・センサー処理は、Piカー用の実装に分けます。

| 項目 | 設計 |
| --- | --- |
| 発見と接続 | 機器名は `AiDiy PieCar` とし、Tiny:bitを名乗らない。現行PC側はUARTサービスでも機器を探すので、Pi側の広告に同サービスを含め、Windowsで表示されるか確認する。 |
| GATT | UARTサービスUUIDは `6e400001-b5a3-f393-e0a9-e50e24dcca9e`。PC側は書き込み・通知の属性で特性を識別する。通知を購読してから識別を開始する流れを踏襲する。 |
| 識別 | 現行は `?#` への `TB3#`〜`TB9#` 応答を認識。PieCarは専用応答（案：`PC1#`）とし、PC側に判定を追加する。`TB9#` を名乗ると未実装の機能まで有効になるため使わない。識別文字列は認証ではない。 |
| 最初の操作 | 死活確認 `H#`、明示停止 `0#`、ステップ終了 `N#`、短い手動走行 `P<方向><速度>#` の順。既存の `#` 区切りと、分割受信・連結受信の両方を確認する。旧走行命令や未対応コマンドは受理しない。 |
| 停止条件 | 起動・切断・異常時は停止。通信監視と走行ごとの上限はPi側で独立させる。連打や死活確認で個々の走行期限を延長せず、再接続時は停止から始める。 |
| 対象外 | カメラ映像、音声・LED演出、自動追跡は初期互換の対象外。接続できても対応済みとは扱わない。 |

## 確認順

1. ダミーの車体ドライバーで、機器発見、接続、通知、識別、停止、切断・再接続を確認。
2. Windowsの既存リモコンでTiny:bitにも接続できることを確認し、PieCarの未対応操作が表示または実行されないことを確認。
3. 実機の型番・基板の版を確認後、初回は車輪を浮かせて手動の発進・停止を確認。車体を接地させる前に、通信断と電源再投入で意図せず動かないことを記録。

## 参照

- 現行コード： [PC側のBLE処理](../../tinybit_plus/aidiy_tinybit/remote/ble.js)、[接続画面](../../tinybit_plus/aidiy_tinybit/remote/remote.js)、[Tiny:bit側の受信処理](../../tinybit_plus/aidiy_tinybit/firmware/main.ts)
- BlueZ： [GATT Manager](https://github.com/bluez/bluez/blob/master/doc/org.bluez.GattManager.rst)、[LE Advertising Manager](https://github.com/bluez/bluez/blob/master/doc/org.bluez.LEAdvertisingManager.rst)

## OSOYOO公式サンプルとの切り分け

[V2.1 Lesson 4](https://osoyoo.com/2022/07/22/osoyoo-raspberry-pi-v2-1-car-lesson-4-use-mobile-app-to-control-with-udppython/) と [V4.0 Lesson 4](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v2-0-car-lesson-4-use-mobile-app-to-control-with-udppython/) の純正リモコン例はWi-Fi上のUDPです。純正動作の確認はそのサンプルを使い、Tiny:bit互換BLEとしては扱いません。対象機種の公式BLE例が確認できた場合は優先し、既存リモコンと互換にならない部分だけをAiDiy側で補います。
