# PieCar（実験的機能）

[OSOYOOのRaspberry Pi用ロボットカーキット](https://www.amazon.co.jp/dp/B08M8TFPK8)向けの開発資料です。Tiny:bit Plusとは別管理とし、AiDiyの標準セットアップには組み込みません。

| 資料 | 内容 |
| --- | --- |
| [0_hardware](./0_hardware/README.md) | 対象キット、基板と付属品の確認 |
| [1_通信_bluetooth](./1_通信_bluetooth/README.md) | Tiny:bit互換BLE、停止条件、検証順 |
| [1_通信_wifi](./1_通信_wifi/README.md) | 映像用ネットワークの候補 |
| [2_映像_camera](./2_映像_camera/README.md) | Pi側のBLE静止画、受信仕様と実機確認 |
| [3_プログラムガイド](./3_プログラムガイド/README.md) | 実装・セルフテストの進め方 |
| [aidiy_piecar](./aidiy_piecar/README.md) | Raspberry Pi向けイメージの配置と配布 |

配布物の配置先はPC側の `~/.aidiy/bin/piecar/`。FAT32配布物に環境診断・BLE手動操作・センサー処理を収録します。対象は OSOYOO V4.0 の Model X ＋ PWM HAT V1.0。実車接続は未検証で、SDへの自動書き込みや自動走行は行いません。

## 写真付きガイドとセルフテスト

- [製品写真と基板の見分け方](./0_hardware/写真と基板の見分け方.md)
- [導入・操作ガイド](./3_プログラムガイド/導入と操作.md)
- [セルフテスト](../../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_piecar,実験的機能編.md)

## PC の起動コマンド

`frontend_robo` で `python _setup.py --target piecar` を実行し、新しいターミナルで `aidiy_piecar` を起動します。`--check` は起動ファイル確認、`--diagnostics` は環境診断のみ。通常起動は Tiny:bit と同じ Electron 共通構成です。未セットアップ時は起動準備が必要な旨を表示し、自動で診断へ切り替えません。
