# PieCar 共通・メーカー資料（実験的機能）

OSOYOO Raspberry Pi Robot Car V4.0（Model X ＋ PWM HAT V1.0）向けです。使う通信方式に応じて、隣のフォルダの手順に進んでください。

| フォルダ | 内容・起動コマンド |
| --- | --- |
| `piecar/`（ここ） | メーカー情報、製品写真・基板の確認、両版共通の画面素材と車体制御。単独の起動コマンドはありません |
| [`piecar_bt/`](../piecar_bt/README.md) | Bluetooth版。起動は `aidiy_piecar_bt`。起動用SDイメージとFAT32配布データの生成もこちら |
| [`piecar_direct/`](../piecar_direct/README.md) | Windows Wi-Fi Direct（P2P）版。起動は `aidiy_piecar_direct` または `aidiy_piecar.cmd`。BT版のSDイメージは使いません |

- [製品・組み立て・配線の確認](./0_hardware/README.md)
- [製品写真と基板の見分け方](./0_hardware/写真と基板の見分け方.md)
- [メーカー純正の Wi-Fi / UDP 参考資料](./1_通信_wifi/README.md)。AiDiyのWi-Fi Directとは別方式です。

共通素材は `assets/`、Piの共通車体モジュールは `raspi/`。生成するElectron環境と製品写真はBT版・Direct版それぞれの `.piecar/` に置きます。この共通フォルダにsetup・build・cleanupはありません。旧共通環境は移行時に自動削除しません。BTの配布イメージ保存先 `~/.aidiy/bin/piecar/` も変わりません。

各プロジェクトのスクリプト（直接実行可）:

| 版 | setup | build | cleanup |
| --- | --- | --- | --- |
| BT | [_setup.py](../piecar_bt/_setup.py) | [_build.py](../piecar_bt/_build.py) | [_cleanup.py](../piecar_bt/_cleanup.py) |
| Direct | [_setup.py](../piecar_direct/_setup.py) | [_build.py](../piecar_direct/_build.py) | [_cleanup.py](../piecar_direct/_cleanup.py) |
