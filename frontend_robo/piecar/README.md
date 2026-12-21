# PieCar（実験的機能・準備中）

[OSOYOOのRaspberry Pi用ロボットカーキット](https://www.amazon.co.jp/dp/B08M8TFPK8)向けの開発資料です。Tiny:bit Plusとは別管理とし、AiDiyの標準セットアップには組み込みません。

| 資料 | 内容 |
| --- | --- |
| [0_hardware](./0_hardware/README.md) | 対象キット、基板と付属品の確認 |
| [1_通信_bluetooth](./1_通信_bluetooth/README.md) | Tiny:bit互換BLE、停止条件、検証順 |
| [1_通信_wifi](./1_通信_wifi/README.md) | 映像用ネットワークの候補 |
| [2_映像_camera](./2_映像_camera/README.md) | CSIカメラと車載映像の確認 |
| [3_プログラムガイド](./3_プログラムガイド/README.md) | 実装・セルフテストの進め方 |
| [aidiy_piecar](./aidiy_piecar/README.md) | Raspberry Pi向けイメージの配置と配布 |

配布物の配置先はPC側の `~/.aidiy/bin/piecar/`。診断用プログラムとFAT32配布イメージの生成に対応しています。車体制御、Bluetooth接続、SDへの書き込みは未実装です。

## 写真付きガイドとセルフテスト

- [製品写真と基板の見分け方](./0_hardware/写真と基板の見分け方.md)
- [導入・操作ガイド](./3_プログラムガイド/導入と操作.md)
- [セルフテスト](../../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_piecar,実験的機能編.md)

## PC の起動コマンド

`frontend_robo` で `python _setup.py --target piecar` を実行し、新しいターミナルで `aidiy_piecar` を起動します。`--check` は起動ファイル確認、`--diagnostics` は環境診断のみ。リモコンを含まない版で通常起動すると、リモコンが未同梱であることを表示して診断を実行します。
