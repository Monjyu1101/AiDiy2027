# 1A. PieCar の Bluetooth LE

[接続デモ](./_index.html) ／ [PC と専用 SD の準備](../準備と更新.html) ／ [リモコンの操作](../aidiy_piecar/_index.html#bluetooth)

`aidiy_piecar` で「Bluetooth」を選び「接続」を押します。機器名は `AiDiy PieCar BT`、BLE の広告で通知する Appearance は Car（`0x08C1`）です。OS の分類やアイコンは表示環境により異なります。車体は Wi-Fi Direct と Bluetooth を待ち受け、認証済みの PC 1 台が切断するまで他からの制御を受け付けません。Bluetooth では最後に確定した車体アプリと機器別の更新を使います。Wi-Fi 接続限定の自動操縦は引き継ぎません。

| 処理 | 通信の内容 |
| --- | --- |
| 接続 | [GATT サービス](../raspi/piecar_gatt.py) の NUS `6e400001-b5a3-f393-e0a9-e50e24dcca9e` を使います。Windows のペアリングに加え、登録 PC の認証を確認します。 |
| 時刻 | 識別要求 `?1798190100000+540#` が PC 日時と時差を伝えます。時差は分単位です。 |
| 操作 | [変換処理](../raspi/direct_bluetooth.py) が推力と時間を共通の [走行命令](../プロトコル.md) に変換します。長押し中は `R#`、停止は `0#`。通常の通信確認 `H#` は走行を延長しません。 |
| 距離計 | `J+15#` は右 15 度、`J-15#` は左 15 度。停止中に調整し、走行前に 0 度に戻します。 |
| 初期化 | `I#` を `init` に渡し、成功なら `I1#`、失敗なら `I0#` を返します。 |
| ログ | 認証後の `CR#` がログ取得対応を示します。暗号化した特性を使い、停止中にページ単位で [共通ログ](../../protocol/機器間の状態共有とログ.md) を取得します。 |

[車載映像](../2_デモ_camera/README.md) は別の BLE サービスを使います。画像の受信確認で走行期限を延長しません。切断時は停止して接続待機に戻ります。BlueZ の [書き込み・通知仕様](https://github.com/bluez/bluez/blob/master/doc/org.bluez.GattCharacteristic.rst) も参照してください。

## OSOYOO公式サンプルとの切り分け

[V2.1 Lesson 4](https://osoyoo.com/2022/07/22/osoyoo-raspberry-pi-v2-1-car-lesson-4-use-mobile-app-to-control-with-udppython/) と [V4.0 Lesson 4](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v2-0-car-lesson-4-use-mobile-app-to-control-with-udppython/) の純正リモコン例はWi-Fi上のUDPです。純正動作の確認はそのサンプルを使い、Tiny:bit互換BLEとしては扱いません。対象機種の公式BLE例が確認できた場合は優先し、既存リモコンと互換にならない部分だけをAiDiy側で補います。
