# PieCar for OSOYOO V4.0 の Model X ＋ PWM HAT V1.0 用（実験的機能）

[共通・メーカー資料](../piecar/README.md)／[Wi-Fi Direct版](../piecar_direct/README.md)

## SD v4 の実機構成

固定 CSI カメラと PWM HAT 15 番の超音波用サーボを使います。初回は車輪を浮かせます。車輪の左右回転後に超音波だけを小さく左右に振り、正面に戻す指令を送ります。正面に戻ったことを目視してください。`startup_sonar = false` で首振りだけを止められます。

車載映像は Bluetooth LE の通知で連続受信します。Wi-Fi や IP 設定は不要です。新しいPi側では車載映像を最大160×100のカラーJPEGに軽量化し、低い通信容量ではさらに縮小します。画像待ち・表示更新や映像の停止／再開で車体操作は無効になりません。映像が途切れたら車体と周囲を直接確認してください。走行オンが途絶えた場合の車体側停止、切断・センサーによる停止は従来どおりです。旧Piは互換の静止画方式で、走行指示を優先するときは撮影を譲ります。PCログの `camera live` に受信量、受信時間、更新間隔を記録します。

[OSOYOOのRaspberry Pi用ロボットカーキット](https://www.amazon.co.jp/dp/B08M8TFPK8)向けの開発資料です。Tiny:bit Plusとは別管理とし、AiDiyの標準セットアップには組み込みません。

| 資料 | 内容 |
| --- | --- |
| [0_hardware](../piecar/0_hardware/README.md) | 対象キット、基板と付属品の確認 |
| [1_通信_bluetooth](./1_通信_bluetooth/README.md) | Tiny:bit互換BLE、停止条件、検証順 |
| [Wi-Fi Direct版](../piecar_direct/README.md) | 別方式の実装と準備手順 |
| [2_映像_camera](./2_映像_camera/README.md) | Pi側のBLE静止画、受信仕様と実機確認 |
| [3_プログラムガイド](./3_プログラムガイド/README.md) | 実装・セルフテストの進め方 |
| [aidiy_piecar_bt](./aidiy_piecar_bt/README.md) | Raspberry Pi向けイメージの配置と配布 |

電源を入れるだけで Pi 側を起動する場合は **[Raspberry Pi 3B 用の OS 入り起動イメージ](./aidiy_piecar_bt/README.md#画面なしで起動する)** を使います。モニター・キーボード・Wi-Fi・SSH は不要です。PC から Bluetooth で接続し、Pi の起動後に最初につながった1台だけが次の起動まで操作できます。

- **実機版 `PieCar-for-OSOYOO-V4.0-Model-X+PWM-HAT-V1.0-Pi3B-v4.img`** は起動時に低速で左・停止・右・停止を1回行います。PC 接続前にタイヤが回るため、**初回は車輪を浮かせてください**。起動時の回転だけは、距離・ラインの値や欠測に関係なく行います。通常走行にはセンサー判定があります。起動結果は [「PC環境」またはカードの PIECAR.LOG](./aidiy_piecar_bt/README.md#接続と起動のログ) で確認できます。
- 模擬版 `piecar-sd.img` は車輪を動かさずにリモコンを確認できます。
- 配置先は `~/.aidiy/bin/piecar/` です。別の `piecar-fat32.img` は配布専用で起動できません。実車の電波・走行は未検証です。

## 写真付きガイドとセルフテスト

- [製品写真と基板の見分け方](../piecar/0_hardware/写真と基板の見分け方.md)
- [導入・操作ガイド](./3_プログラムガイド/導入と操作.md)
- [セルフテスト](../../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_piecar_bt,実験的機能編.md)

## PC の起動コマンド

`frontend_robo` で `python _setup.py --target piecar-bt` を実行し、新しいターミナルで `aidiy_piecar_bt` を起動します。`--check` は起動ファイル確認、`--diagnostics` は環境診断のみ。旧SDの案内が `aidiy_piecar` でも、Bluetooth版は `aidiy_piecar_bt` で起動してください。通常起動は Tiny:bit と同じ Electron 共通構成です。未セットアップ時は起動準備が必要な旨を表示し、自動で診断へ切り替えません。

### SD書き込みボタン

右下の「SD書き込み」から、BT版の起動用イメージの場所、[公式 Raspberry Pi Imager](https://www.raspberrypi.com/software/) のページ、版別の手順を確認できます。標準の場所に導入済みのWindowsではImagerを起動できます。データ配布用のFAT32イメージとは別です。書き込むmicroSDの選択と消去の承認はImagerで行い、アプリからは書き込みません。

## 独立した準備・生成・片付け

このフォルダで `python _setup.py`、`python _build.py`、`python _cleanup.py` を個別に実行できます。上位からは `--target piecar-bt`。専用作業環境はこのフォルダ内の `.piecar/` となり、旧共通環境は自動削除しません。既存FAT32配布データを更新する場合のみ `--replace`（上位では `--replace-piecar`）。既存の起動SDとは別です。
