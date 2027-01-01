# 1A. PieCar の Bluetooth LE

[接続デモ](./_index.html) ／ [PC と専用 SD の準備](../準備と更新.html) ／ [リモコンの操作](../aidiy_piecar/_index.html#bluetooth)

`aidiy_piecar` で「Bluetooth」を選び「接続」を押します。機器名は `AiDiy PieCar BT`、BLE の広告で通知する Appearance は Car（`0x08C1`）です。OS の分類やアイコンは表示環境により異なります。車体は Wi-Fi Direct と Bluetooth を待ち受け、認証済みの PC 1 台が切断するまで他からの制御を受け付けません。Bluetooth では最後に確定した車体アプリと機器別の更新を使います。Wi-Fi 接続限定の自律操縦は引き継ぎません。

Windows の「デバイスの追加」で事前登録する必要はありません。リモコンで手元の `AiDiy PieCar BT` を選びます。未登録なら Windows の [登録処理](../../desktop/bluetooth.cjs) を開始し、登録済みなら照合だけを行います。確認画面が出たら機器名を確認してください。登録に失敗した場合は、接続記録の `BT登録失敗` と理由を確認します。同じ本体の登録が進行中なら、ほかの登録操作を重ねないでください。

Windows の登録後も、接続のたびに SD で設定した PC を車体が認証します。通信が途切れたときは [同じ車体に再接続](../../protocol/接続シーケンス.md#3機種の-bluetooth-接続と復帰) して認証し直し、停止状態でセンサー受信を再開します。

| 処理 | 通信の内容 |
| --- | --- |
| 接続 | [GATT サービス](../raspi/piecar_gatt.py) の NUS `6e400001-b5a3-f393-e0a9-e50e24dcca9e` を使います。Windows のペアリングに加え、登録 PC の認証を確認します。 |
| 時刻 | 識別要求 `?1798190100000+540#` が PC 日時と時差を伝えます。時差は分単位です。 |
| 操作 | [両車共通の BT 操縦コマンド](../../protocol/Bluetooth操縦コマンド.md) を [BT アダプター](../raspi/direct_bluetooth.py) で [共通の操縦命令](../プロトコル.md) に変換します。`F,30,60#` は右輪 30％・左輪 60％。長押し中は `KEEP#`、停止は `STOP#`。通信確認 `PING#` は操縦を延長しません。 |
| 距離計 | `J+10#` は右 10 度、`J-10#` は左 10 度。指定範囲は −30～＋30 度。PC の矢印は 10 度刻みです。停止中に調整し、操縦前に 0 度に戻します。 |
| 初期化 | `INIT#` を `init` に渡して `INIT,OK#` または `INIT,NG#` を返します。 |
| ログ | 認証後に `LOG#` を通知します。暗号化した特性に `LOG,01,01#` を書き、停止中にページ単位で [共通ログ](../../protocol/機器間の状態共有とログ.md) を取得します。 |

[車載映像](../2_デモ_camera/README.md) は V4 接続で白黒（初期値）またはカラーの JPEG を分割通知します。長押し中も映像は更新されます。画像の受信確認だけで操縦期限を延長しません。切断時は停止して接続待機に戻ります。BlueZ の [書き込み・通知仕様](https://github.com/bluez/bluez/blob/master/doc/org.bluez.GattCharacteristic.rst) も参照してください。

## OSOYOO公式サンプルとの切り分け

[V2.1 Lesson 4](https://osoyoo.com/2022/07/22/osoyoo-raspberry-pi-v2-1-car-lesson-4-use-mobile-app-to-control-with-udppython/) と [V4.0 Lesson 4](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v2-0-car-lesson-4-use-mobile-app-to-control-with-udppython/) の純正リモコン例はWi-Fi上のUDPです。純正動作の確認はそのサンプルを使い、Tiny:bit互換BLEとしては扱いません。対象機種の公式BLE例が確認できた場合は優先し、既存リモコンと互換にならない部分だけをAiDiy側で補います。
