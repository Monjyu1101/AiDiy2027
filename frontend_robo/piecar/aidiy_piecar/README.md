# aidiy_piecar：イメージ配布（実験的機能）

| 種別 | ファイル名（予定） | 役割 |
| --- | --- | --- |
| 配布用FAT32イメージ | `~/.aidiy/bin/piecar/piecar-fat32.img` | Raspberry Pi向けのPieCar配布ファイル。OS起動用ではありません。 |
| OS入り起動イメージ（必要な場合） | `~/.aidiy/bin/piecar/piecar-sd.img` | microSD全体のイメージ。FAT32のブート領域とLinux側のルート領域を含みます。 |

`~/.aidiy/bin/piecar/` は、イメージを作成・保管するPCのユーザーフォルダ配下です。Gitに登録するのは資料・生成手順・設定例まで。イメージに実ユーザーの資格情報を埋め込みません。成果物には対象機種、作成元の版、SHA-256を添えます。SDへの自動書き込みは行いません。

- [Raspberry Pi OSの導入手順](https://www.raspberrypi.com/documentation/computers/getting-started.html)
- [ブート領域とルート領域の説明](https://www.raspberrypi.com/documentation/computers/linux_kernel.html)

## 配布用FAT32イメージの作成

PC側の `frontend_robo` で実行します。以前の診断版イメージを更新する場合だけ、最後のコマンドを使います。

```powershell
python _setup.py --target piecar
python _build.py --target piecar
python _build.py --replace-piecar
```

成果物は `~/.aidiy/bin/piecar/piecar-fat32.img`（64 MiB）のFAT32データ領域です。`PIECAR/` に診断、BLE手動操作、V4.0モーター・センサー処理、実行依存一覧、照合用マニフェストを収録します。生成後に内容を開き直して照合し、SHA-256を表示します。PCリモコンはリポジトリ内で `aidiy_piecar` から起動します。

PC側のセットアップは公式写真を `.piecar/assets` に保存します。インストール後の待機画面ではローカル画像だけを読み、未配置時はイラストを表示します。外部カメラ待機画面は Tiny:bit と同じPC内蔵／USBカメラ画像を使用します。

## Pi側の依存と起動

公式 Raspberry Pi OS 上で `PIECAR/` の中身を作業フォルダにコピーします。BLEを使う環境ではOS側のBlueZを稼働させ、対象HATの実機確認を行う場合は公式手順でI²Cを準備します。Pi側では次を実行します。

```sh
python3 -m venv --system-site-packages .venv
.venv/bin/python -m pip install -r requirements-runtime.txt
.venv/bin/python piecar_check.py
.venv/bin/python piecar_ble.py --pairing
```

続きは[写真付き導入・操作ガイド](../3_プログラムガイド/導入と操作.md)へ。走行は既定で模擬、GPIOは明示指定のときだけ使用します。イメージは起動用ではなく、公式OSも既存SDも書き換えません。

## Raspberry Pi OSの元イメージ

加工前の公式イメージ（`.img.xz`）は `~/.aidiy/chache/` に保存します。配布用の `~/.aidiy/bin/piecar/` とは分け、展開や加工にはコピーを使います。

初期の候補は [Raspberry Pi OS Lite 32-bit](https://www.raspberrypi.com/software/operating-systems/)（デスクトップなし）。元のZero Wも視野に入れた選択です。使用機種とカメラ・制御ライブラリの組み合わせは、実機で別に確認します。ファイル名で版を区別し、公式ページのSHA-256と一致することを確認してから使用します。

### 公式ベースの扱い

[OSOYOO V4.0の初期導入手順](https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/) も Raspberry Pi 公式OSを案内しています。キャッシュ済みの `2026-12-18-raspios-trixie-armhf-lite.img.xz` は Raspberry Pi 公式配布物で、公開SHA-256に一致した未加工のベースです。キットの基板・サンプルとの動作は未確認です。現物の版を確認したうえで、メーカーがその版向けに指定するイメージがあれば、出所・OS版・対応機種を照合して採用を判断します。
