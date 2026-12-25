# PieCar 共通・メーカー資料（実験的機能）

**[日本語スタートガイドを開く](./_index.html)**　OSOYOO Raspberry Pi Robot Car V4.0（Model X ＋ PWM HAT V1.0）向けです。セットアップ前でもブラウザーで [停止条件の練習](./3_プログラムガイド/運転と停止.html#sensors) ができます。

## 資料の読み方

0 で車体と配線を確認します。1 は接続方法に応じて **1A（Bluetooth）か 1B（Wi-Fi）** を選びます。2 と 3 は両版共通です。

| フォルダ | ブラウザーで開く | 関連資料 |
| --- | --- | --- |
| `0_hardware/` | [車体と配線](./0_hardware/_index.html) | [製品・組み立て](./0_hardware/README.md)、[写真と基板の見分け方](./0_hardware/写真と基板の見分け方.md)、[液晶の配線と表示](./0_hardware/DIANN_ST7789.html) |
| `1_デモ_bluetooth/` | [1A　模擬モードで接続と停止を試す](./1_デモ_bluetooth/_index.html) | [BLE の通信仕様](./1_デモ_bluetooth/README.md)、[起動ログの読み方](./1_デモ_bluetooth/_index.html#log) |
| `1_デモ_wifi/` | [1B　Wi-Fi Direct で映像を確認する](./1_デモ_wifi/_index.html) | [メーカー純正のスマホ操作](./1_デモ_wifi/_index.html#osoyoo)、[接続方式の違い](./1_デモ_wifi/README.md) |
| `2_デモ_camera/` | [車載カメラと外部カメラ](./2_デモ_camera/_index.html) | [映像の受信仕様と確認方法](./2_デモ_camera/README.md) |
| `3_プログラムガイド/` | [Python で停止条件を調べる](./3_プログラムガイド/_index.html) | [運転と停止](./3_プログラムガイド/運転と停止.html)、[実装とセルフテスト](./3_プログラムガイド/README.md) |

## リモコンと起動用 SD

**実車用 SD では、車両ブート時に少し車輪が動きます。** 起動確認の動きが止まったら接続します。準備とリモコンの操作は、使う版のガイドを開きます。

| フォルダ | 内容・起動コマンド |
| --- | --- |
| [`piecar_bt/`](../piecar_bt/README.md) | [Bluetooth 版の準備](../piecar_bt/_index.html) ／ [リモコンの操作](../piecar_bt/aidiy_piecar_bt/_index.html)　起動は `aidiy_piecar_bt` |
| [`piecar_wifi/`](../piecar_wifi/README.md) | [Wi-Fi Direct 版の準備](../piecar_wifi/_index.html) ／ [リモコンの操作](../piecar_wifi/aidiy_piecar_wifi/_index.html)　Windows で `aidiy_piecar_wifi` または `aidiy_piecar` |

共通素材は `assets/`、Piの共通車体モジュールは `raspi/` にあります。Electron環境と製品写真は各版の `.piecar/` に置きます。起動イメージの共通処理は `sd_image.py`、機種別の処理とコマンドは次の各フォルダにあります。

各版のフォルダから次のスクリプトを直接実行できます。

| 版 | setup | build | cleanup |
| --- | --- | --- | --- |
| BT | [_setup.py](../piecar_bt/_setup.py) | [_build.py](../piecar_bt/_build.py) | [_cleanup.py](../piecar_bt/_cleanup.py) |
| Direct | [_setup.py](../piecar_wifi/_setup.py) | [_build.py](../piecar_wifi/_build.py) | [_cleanup.py](../piecar_wifi/_cleanup.py) |

## 起動と接続の記録

車両ブート時に少し車輪が動きます。微動が止まってから接続してください。BT 版と Wi-Fi 版のどちらも、制御接続で PC の日時を受け取り、前方距離計を左、右、中央に動かしてから [共通の部品](./raspi/機器/) を読み込みます。起動用 SD の `ROBO.LOG` の検索例と液晶の仕組みは [機器間の状態共有とログ](../protocol/機器間の状態共有とログ.md) にあります。

## 起動用SDの作成

| リモコン | 実行フォルダ | 自動で使用する起動イメージ |
| --- | --- | --- |
| `aidiy_piecar_bt` | `frontend_robo/piecar_bt` | `~/.aidiy/bin/piecar_bt/piecar_bt.img` |
| `aidiy_piecar_wifi` | `frontend_robo/piecar_wifi` | `~/.aidiy/bin/piecar_wifi/piecar_wifi.img` |

### イメージの生成

各フォルダで `python _setup.py` を済ませ、初回も更新時も `python _build.py` を実行します。`frontend_robo` から両版をまとめて処理する場合は `python _build.py --target piecar` です。

| 機種別フォルダでの操作 | 動作 |
| --- | --- |
| `python _build.py` | ソースの内容、ビルドの成功記録、生成物を確認。変更・不足時だけ作成し、検証後に置換 |
| `python _build.py --check` | 現在のソースと照合し、イメージ全体の SHA-256 を計算。生成物は変更しない |
| `python _build.py --replace` | 変更がない場合も作り直す |

BT と Direct は別々に判定します。例えば「走行部.py」や共通プロトコルの変更は Direct に、BLE の変更は BT に、共通の車体制御の変更は両版に反映されます。PC のリモコン画面やテストだけの変更では起動イメージを作り直しません。

作成時には全体を読み戻し、入力ファイルの内容から求めた SHA-256 とイメージの更新日時を PC 側の `.manifest.json` に記録します。記録がない場合は一度作り直します。変更がない場合はイメージのサイズ・更新日時・先頭のパーティション情報と、`.manifest.json`、`.img.sha256`、`.txt` を照合し、WSL の起動とイメージ全体の読み込みを省きます。SD 書き込み前には必ず全体を照合します。生成物は同じ名前で一組だけ保存します。

OS の組み込みには Linux の Python 3.11 以上、dpkg、e2fsprogs、mtools、dosfstools を使います。Windows からの生成時は既定の WSL ディストリビューションに処理を引き継ぎます。Ubuntu x86-64 で FAT 用のツールが不足している場合は、ハッシュを照合したパッケージを一時展開します。公式 OS は `~/.aidiy/chache/`、依存ファイルはその下の `piecar-sd/` にキャッシュします。ビルドでは FAT と ext4 の内容を検査し、結合したファイルを読み戻します。生成済みイメージの書き込みには WSL は不要です。 PieCar の PC セットアップは WSL を導入しません。Windows で新規作成に失敗したら、先に `wsl --list --verbose` と `wsl --exec python3 --version` で既定の Linux 環境を確認し、各機種の見出し直後に出るエラーを確認してください。

64 MiB の配布用 FAT32 は `python _build.py --fat32` で別途生成できます。既定の出力先では、収録ファイルの内容が一致すれば再利用し、異なれば作り直します。`--output ファイル.img` で個別に指定した既存ファイルの置換には `--replace` が必要です。配布用のイメージは OS を含まず、リモコンからの書き込み対象にはなりません。

### Windows での書き込み

1. 残したいデータを退避し、車体と切断した状態で右下の「SD書き込み」を開きます。イメージやバージョンを選ぶ操作はありません。
2. カードを挿して「一覧を更新」し、ドライブ文字・機器名・カード全体の容量を照合して1台を選びます。USBメモリも候補になり得ます。判別できないときは書き込まず、取り外して一覧の変化を確認します。
3. 「書き込む」を押し、対象を再確認します。**「消去して書き込む」を選ぶと、選んだディスク上の全パーティションのデータが失われます。** Direct 版は接続する PC で作成します。現行実装ではペアリングの準備と実車用の初回設定（日本・チャンネル自動）も行います。Windows の管理者確認に応じます。
4. イメージの SHA-256、選択した媒体、容量と排他状態を確認してから書き込み、書き込んだ範囲をすべて読み戻して照合します。完了表示を待って安全に取り外します。Windows のフォーマット要求はキャンセルしてください。
5. 電源を入れる前に [BT 版の動作モード](../piecar_bt/_index.html#mode) または [Direct 版の初回設定](../piecar_wifi/_index.html#initial) を確認します。Direct 版で「初回設定済み」を確認できない場合は、再消去や起動をせず初回設定を確認してください。登録済み Direct カードのプログラムだけを更新する場合は、[設定を維持する手順](../piecar_wifi/README.md#設定済みカードの更新)を使います。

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
- [Wi-Fi 版](../piecar_wifi/プロトコル.md) では設定値を 31 で割り、各ボタンに応じて左右の符号と片輪停止を決めます。リモコンも AI も「走行」に左右の推力と秒数を渡します。BT版では数値指定の出力率を2桁で送ります。両版の起動確認の微動は PC 接続前なので、この設定の対象外です。
