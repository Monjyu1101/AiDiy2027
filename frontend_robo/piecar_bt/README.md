# PieCar for OSOYOO V4.0 の Model X ＋ PWM HAT V1.0 用（実験的機能）

**[Bluetooth 版の準備と SD 書き込み](./_index.html)** ／ **[リモコンの使い方](./aidiy_piecar_bt/_index.html)** ／ [PieCar 総合ガイド](../piecar/_index.html)

[共通・メーカー資料](../piecar/README.md)／[Wi-Fi Direct版](../piecar_wifi/README.md)

## SD v4 の実機構成

[DIANN 1.54型 ST7789V の配線図と表示内容](../piecar/0_hardware/DIANN_ST7789.md)を用意しています。起動イメージは SPI0 を有効にし、待受開始後に同梱の [表示プログラム](../piecar/raspi/piecar_monitor.py) を使います。液晶の更新中も Bluetooth の停止監視は独立して動作します。手動起動の `piecar_ble.py` では、SPI0 とデバイス権限を確認した上で `--lcd` を指定します。

車両ブート時に少し車輪が動きます。微動が止まってから接続してください。制御接続ごとに PWM HAT 15 番の超音波センサーが左、右、中央の順に動き、その後に SD 同梱の部品を読み込みます。カメラは固定です。首振りを止めるには `connect_sonar = false` にします。

**方向ボタンや走行キーを押すと、最後の車載画像を残して「操作中」と表示します。** 押している間は Bluetooth での画像取得を休みます。離すと車体に停止指令を送り、書き込み完了から約0.3秒後に取得を再開します。「映像を停止」を選んだ場合は「映像を再開」を押すまで停止したままです。走行中は車体と周囲を直接確認してください。

Wi-Fi や IP 設定は不要です。Pi は最大160×100のカラーJPEGを Bluetooth LE で送り、帯域に合わせてさらに縮小します。画像方式は接続時に確認し、連続映像の取得失敗で静止画に切り替えません。[映像の仕様と確認方法](../piecar/2_デモ_camera/README.md)を参照してください。

[OSOYOOのRaspberry Pi用ロボットカーキット](https://www.amazon.co.jp/dp/B08M8TFPK8)向けの開発資料です。Tiny:bit Plusとは別管理とし、AiDiyの標準セットアップには組み込みません。

| 資料 | 内容 |
| --- | --- |
| [0_hardware](../piecar/0_hardware/README.md) | 対象キット、基板と付属品の確認 |
| [1_デモ_bluetooth](../piecar/1_デモ_bluetooth/README.md) | PieCar 専用 BLE、停止条件、検証順 |
| [1_デモ_wifi](../piecar/1_デモ_wifi/README.md) | Wi-Fi Direct 版とメーカー純正のスマホ操作 |
| [2_デモ_camera](../piecar/2_デモ_camera/README.md) | 車載・外部カメラの切り替えと BLE の受信仕様 |
| [3_プログラムガイド](../piecar/3_プログラムガイド/README.md) | 実装・セルフテストの進め方 |
| [aidiy_piecar_bt](./aidiy_piecar_bt/README.md) | Raspberry Pi向けイメージの配置と配布 |

電源を入れるだけで Pi 側を起動する場合は **[Raspberry Pi 3B/4B 用の OS 入り起動イメージ](./aidiy_piecar_bt/README.md#画面なしで起動する)** を使います。モニター・キーボード・Wi-Fi・SSH は不要です。PC から Bluetooth で接続し、Pi の起動後に最初につながった1台だけが次の起動まで操作できます。

- **実機版 `piecar_bt.img`** は起動時に低速で左・停止・右・停止を1回行います。微動が止まると接続待機に入ります。起動時の回転だけは、距離・ラインの値や欠測に関係なく行います。通常走行にはセンサー判定があります。起動結果は [「PC環境」またはカードの PIECAR.LOG](./aidiy_piecar_bt/README.md#接続と起動のログ) で確認できます。
- 模擬で確認する場合は、起動前にカードの `bootfs` の `piecar.toml` を `mode = "mock"` にします。
- 配置先は `~/.aidiy/bin/piecar_bt/` です。別の `piecar-fat32.img` は配布専用で起動できません。
- 運転時の低速・中速・高速は[PC側の共通設定](../piecar/README.md#速度設定)で変更します。長押しと出力率の指定に対応したPiでだけ走行できます。必須機能を確認できない場合は接続を終了します。

接続時に PC の日時を受け取ります。起動用 SD の `ROBO.LOG` から、接続前の起動記録や部品の読み込みを時刻で確認できます。Wi-Fi 版と共通の [機器間の状態共有とログ](../protocol/機器間の状態共有とログ.md) を参照してください。

## 写真付きガイドとセルフテスト

- ブラウザーで読む [接続診断](../piecar/1_デモ_bluetooth/_index.html) ／ [映像](../piecar/2_デモ_camera/_index.html) ／ [プログラム入門](../piecar/3_プログラムガイド/_index.html)
- [製品写真と基板の見分け方](../piecar/0_hardware/写真と基板の見分け方.md)
- [導入・操作ガイド](./aidiy_piecar_bt/導入と操作.md)
- [セルフテスト](../../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_piecar_bt,実験的機能編.md)

## PC の起動コマンド

`frontend_robo` で `python _setup.py --target piecar-bt` を実行し、新しいターミナルで `aidiy_piecar_bt` を起動します。`--check` は起動ファイル確認、`--diagnostics` は環境診断のみ。通常起動は Tiny:bit と同じ Electron 共通構成です。未セットアップ時は起動準備が必要な旨を表示し、自動で診断へ切り替えません。

### SD書き込みボタン

Windows では車体と切断し、右下の「SD書き込み」で対象のドライブを選びます。書き込むファイルは `piecar_bt.img` 固定です。ドライブ文字と容量を確認し、「書き込む」→「消去して書き込む」を選び、管理者確認を承認します。**カード全体のデータが消えます。** 読み戻し照合が完了してから取り外します。[共通手順と注意事項](../piecar/README.md#起動用sdの作成) を参照してください。

## 独立した準備・生成・片付け

このフォルダで `python _setup.py`、`python _build.py`、`python _cleanup.py` を個別に実行できます。上位からは `--target piecar-bt` です。通常のビルドで `piecar_bt.img` を作成し、ソースと生成物に変更がなければ再利用します。強制再作成は `--replace`（上位では `--replace-piecar`）、全体照合だけなら `python _build.py --check` です。配布専用の FAT32 が必要な場合だけ `--fat32` を使います。[再利用の条件](../piecar/README.md#イメージの生成)を参照してください。
