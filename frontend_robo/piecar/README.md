# PieCar 共通・メーカー資料（実験的機能）

OSOYOO Raspberry Pi Robot Car V4.0（Model X ＋ PWM HAT V1.0）向けです。使う通信方式に応じて、隣のフォルダの手順に進んでください。

| フォルダ | 内容・起動コマンド |
| --- | --- |
| `piecar/`（ここ） | メーカー情報、製品写真・基板の確認、両版共通の画面素材と車体制御。単独の起動コマンドはありません |
| [`piecar_bt/`](../piecar_bt/README.md) | Bluetooth版。起動は `aidiy_piecar_bt`。起動用SDイメージとFAT32配布データの生成もこちら |
| [`piecar_direct/`](../piecar_direct/README.md) | Windows Wi-Fi Direct（P2P）版。起動は `aidiy_piecar_direct` または `aidiy_piecar.cmd`。BT版のSDイメージは使いません |

- [製品・組み立て・配線の確認](./0_hardware/README.md)
- [DIANN 液晶モニターの仕様と表示内容](./0_hardware/DIANN_ST7789.md) ／ [PWM HAT V1.0 配線図](./0_hardware/DIANN_ST7789_PWM_HAT配線図.svg)
- [製品写真と基板の見分け方](./0_hardware/写真と基板の見分け方.md)
- [メーカー純正の Wi-Fi / UDP 参考資料](./1_通信_wifi/README.md)。AiDiyのWi-Fi Directとは別方式です。

共通素材は `assets/`、Piの共通車体モジュールは `raspi/` にあります。Electron環境と製品写真は各版の `.piecar/` に置きます。起動イメージの共通処理は `sd_image.py`、機種別の処理とコマンドは次の各フォルダにあります。

各プロジェクトのスクリプト（直接実行可）:

| 版 | setup | build | cleanup |
| --- | --- | --- | --- |
| BT | [_setup.py](../piecar_bt/_setup.py) | [_build.py](../piecar_bt/_build.py) | [_cleanup.py](../piecar_bt/_cleanup.py) |
| Direct | [_setup.py](../piecar_direct/_setup.py) | [_build.py](../piecar_direct/_build.py) | [_cleanup.py](../piecar_direct/_cleanup.py) |

## 起動用SDの作成

| リモコン | 実行フォルダ | 自動で使用する起動イメージ |
| --- | --- | --- |
| `aidiy_piecar_bt` | `frontend_robo/piecar_bt` | `~/.aidiy/bin/piecar_bt/piecar_bt.img` |
| `aidiy_piecar_direct` | `frontend_robo/piecar_direct` | `~/.aidiy/bin/piecar_direct/piecar_direct.img` |

### イメージの生成

各フォルダで `python _setup.py` を済ませ、`python _build.py` を実行します。既に生成済みなら照合のみです。更新は `python _build.py --replace`、照合だけの場合は `python _build.py --check` です。生成物は同じ名前を使い、世代別に増やしません。照合用の `.img.sha256` と `.manifest.json` はイメージと一緒に保管します。

OS の組み込みには Linux の Python 3.11 以上、dpkg、e2fsprogs、mtools、dosfstools を使います。Windows からの生成時は既定の WSL ディストリビューションに処理を引き継ぎます。Ubuntu x86-64 で FAT 用のツールが不足している場合は、ハッシュを照合したパッケージを一時展開します。公式 OS は `~/.aidiy/chache/`、依存ファイルはその下の `piecar-sd/` にキャッシュします。ビルドでは FAT と ext4 の内容を検査し、結合したファイルを読み戻します。生成済みイメージの書き込みには WSL は不要です。 PieCar の PC セットアップは WSL を導入しません。Windows で新規作成に失敗したら、先に `wsl --list --verbose` と `wsl --exec python3 --version` で既定の Linux 環境を確認し、各機種の見出し直後に出るエラーを確認してください。

従来の64 MiBの配布用FAT32は `python _build.py --fat32` で別途生成できます。`--output ファイル.img` も従来どおり配布用です。これらはOSを含まず、リモコンからの書き込み対象にはなりません。

### Windows での書き込み

1. 残したいデータを退避し、車体と切断した状態で右下の「SD書き込み」を開きます。イメージやバージョンを選ぶ操作はありません。
2. カードを挿して「一覧を更新」し、ドライブ文字・機器名・カード全体の容量を照合して1台を選びます。USBメモリも候補になり得ます。判別できないときは書き込まず、取り外して一覧の変化を確認します。
3. 「書き込む」を押し、対象を再確認します。BT版は「消去して書き込む」、Direct版は日本・11chで使う場合「消去して初回設定まで行う」を選び、続いて「模擬・走行なし」か「実車・センサーと手動走行」を選びます。Direct版で初回設定を手動で行う場合は「消去してイメージのみ書き込む」を選びます。**選んだディスク上の全パーティションのデータが失われます。** Windows の管理者確認を承認します。
4. イメージの SHA-256、選択した媒体、容量と排他状態を確認してから書き込み、書き込んだ範囲をすべて読み戻して照合します。完了表示を待って安全に取り外します。Windows のフォーマット要求はキャンセルしてください。
5. [BT](../piecar_bt/README.md) は起動時に車輪が回るため、初回は浮かせてください。[Direct](../piecar_direct/README.md#専用sdの初回設定) は「初回設定済み」を確認するか、起動前に接続設定を手動で用意します。登録済みDirectカードのプログラムだけを更新する場合は、[設定を維持する手順](../piecar_direct/README.md#設定済みカードの更新)を使います。

候補は Windows から認識できる SD やリムーバブル USB・MMC のうち、書き込み可能で論理セクターが512バイトの媒体です。起動用、システム用、オフラインのディスクは対象外です。排他に失敗した場合はカードを参照しているアプリを閉じ、再度一覧を更新します。書き込みや照合に失敗したカードはそのまま起動に使わず、原因を解消してから再作成してください。

## 速度設定

BT版とDirect版は、接続時に `~/.aidiy/frontend_robo/piecar_speed.json` を読みます。ファイルがなければ初回に次の値を作成します。操作画面は従来の「低速」「中速」「高速」のままです。

```json
{
  "低速": 25,
  "中速": 28,
  "高速": 31
}
```

- 値はモーターのPWM出力率（%）です。車速は電池や路面によって変わります。初期値は実走行で未調整です。
- 低速から順に、1～31の整数を小さい順に重複なく指定します。形式や範囲に誤りがあれば接続を中止し、設定は上書きしません。変更後は停止状態で切断し、再接続します。
- 数値指定に対応する車体はPCから2桁の値を受け取ります。旧版の車体は従来の速度段階を使用します。BT版の起動時の回転はPC接続前なので、この設定の対象外です。
