# aidiy_piecar：イメージ配布（設計）

| 種別 | ファイル名（予定） | 役割 |
| --- | --- | --- |
| 配布用FAT32イメージ | `~/.aidiy/bin/piecar/piecar-fat32.img` | Raspberry Pi向けのPieCar配布ファイル。OS起動用ではありません。 |
| OS入り起動イメージ（必要な場合） | `~/.aidiy/bin/piecar/piecar-sd.img` | microSD全体のイメージ。FAT32のブート領域とLinux側のルート領域を含みます。 |

`~/.aidiy/bin/piecar/` は、イメージを作成・保管するPCのユーザーフォルダ配下です。Gitに登録するのは資料・生成手順・設定例まで。イメージに実ユーザーの資格情報を埋め込みません。成果物には対象機種、作成元の版、SHA-256を添えます。SDへの自動書き込みは行いません。

- [Raspberry Pi OSの導入手順](https://www.raspberrypi.com/documentation/computers/getting-started.html)
- [ブート領域とルート領域の説明](https://www.raspberrypi.com/documentation/computers/linux_kernel.html)

## 配布用FAT32イメージの作成

`frontend_robo/piecar` で、ビルド専用のPython環境を使います。AiDiy用プログラムは `aidiy_piecar/raspi/` に置き、`_build.py` の明示的な収録一覧に追加します。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-build.txt
.\.venv\Scripts\python.exe _build.py
.\.venv\Scripts\python.exe _build.py --check
```

成果物は `~/.aidiy/bin/piecar/piecar-fat32.img`（64 MiB）のFAT32データ領域です。現在は `PIECAR/` 内に読み取り専用の環境診断プログラム、案内、マニフェストを収録します。開き直してFAT形式と中身を照合し、SHA-256を表示します。既存ファイルは通常ビルドでは上書きせず、内容を更新する場合だけ `--replace` を指定します。別の出力先で確認する場合は `--output` に通常の `.img` ファイルを指定します。

公式OSの元イメージは読み書きしません。配布用FATイメージはmicroSD全体へ書き込む起動用イメージではありません。Bluetooth接続・走行制御は未実装です。

## Raspberry Pi OSの元イメージ

加工前の公式イメージ（`.img.xz`）は `~/.aidiy/chache/` に保存します。配布用の `~/.aidiy/bin/piecar/` とは分け、展開や加工にはコピーを使います。

初期の候補は [Raspberry Pi OS Lite 32-bit](https://www.raspberrypi.com/software/operating-systems/)（デスクトップなし）。元のZero Wも視野に入れた選択です。使用機種とカメラ・制御ライブラリの組み合わせは、実機で別に確認します。ファイル名で版を区別し、公式ページのSHA-256と一致することを確認してから使用します。

### 公式ベースの扱い

[OSOYOO V4.0の初期導入手順](https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/) も Raspberry Pi 公式OSを案内しています。キャッシュ済みの `2026-12-18-raspios-trixie-armhf-lite.img.xz` は Raspberry Pi 公式配布物で、公開SHA-256に一致した未加工のベースです。キットの基板・サンプルとの動作は未確認です。現物の版を確認したうえで、メーカーがその版向けに指定するイメージがあれば、出所・OS版・対応機種を照合して採用を判断します。
