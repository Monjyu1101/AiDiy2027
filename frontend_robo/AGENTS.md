# frontend_robo 実装概要

## 本書の目的

`frontend_robo` の役割、構成、変更時の入口を示します。プロジェクト共通の方針は [ルート AGENTS.md](../AGENTS.md)、操作手順は [README](./README.md) と [ナレッジ](../_AIDIY/knowledge/frontend_robo,Tinybit運用手順.md) を参照してください。

## 概要

`frontend_robo` は、micro:bit V2 搭載の Yahboom Tiny:bit / Tiny:bit Plus を試す**実験的機能**です。`aidiy_tinybit` の PC リモコン、MakeCode 複合ファームウェアと日本語ガイドを同梱します。AiDiy の標準セットアップ・一括起動・業務用サービスとは独立していて、Core / Apps や業務 DB を必要としません。[PieCar](./piecar/README.md) も独立した実験的機能です。[ESP32 Dev](./esp32dev/AGENTS.md) はBLE表示専用の独立した実験的機能です。

主な構成は Electron（リモコン）、Node.js（起動・検証）、Python（準備・USB 転送・音声）、MakeCode TypeScript（車体側）です。手動操作は Bluetooth、車載映像は Wi-Fi、外部カメラ映像は PC で扱います。外部 AI への画像送信や、外部 AI からの自動運転は現行実装に含みません。

## ファイル構成

| パス | 役割 |
|---|---|
| `_setup.py` / `_build.py` / `_cleanup.py` | Tiny:bit・PieCar BT・PieCar Direct・ESP32 Devの共通入口。各版を個別選択、`--auto` は全対象 |
| `_robo_targets.py` / `piecar_bt/.piecar/` / `piecar_direct/.piecar/` | 対象振り分け・PieCar専用ビルド環境。配布ファイル、OSキャッシュと分離 |
| `_robo_launcher.py` / `aidiy_tinybit` / `aidiy_piecar_bt` | 共通のランチャー登録と各機種の起動入口。Windows のローカル起動は同名の `.cmd`。リモコンからの USB 自動転送は Windows の Tiny:bit のみ |
| `piecar/` / `piecar_bt/` / `piecar_direct/` | 共通・メーカー資料 / Bluetooth実装 / Wi-Fi Direct実装。両版の共通素材と車体モジュールは `piecar/` |
| `desktop/`, `_robo_electron.py` | 共通の Electron 起動・IPC・ウィンドウ操作・Bluetooth 選択・PieCar の SD 書き込み・Electron 配布 |
| `tinybit/aidiy_tinybit/remote/`, `piecar_bt/aidiy_piecar_bt/remote/` | 同じ名前の `launch.cjs`、`main.cjs`、`index.html`、`remote.js`、`title.js` を持つ。車体・センサー・映像の機種別処理 |
| `tinybit/aidiy_tinybit/firmware/` | 車体側 TypeScript と配布用 HEX、照合値。照合対象の HEX は Git の改行変換なしで保持する |
| `tinybit/aidiy_tinybit/tinybit_plus.py` / `音声合成.py` | PC 側のファームウェア転送・音声処理 |
| `tinybit/.tinybit/` | 専用の生成物。仮想環境、依存、Electron、ビルドの一時作業。ソース管理対象外 |
| `tinybit/0_hardware/`〜`3_プログラムガイド/` | ハードウェア、メーカー提供のデモと参考資料。第三者の著作権表示と利用条件を保持する |
| `esp32dev/0_hardware/`〜`3_プログラムガイド/` | ideaspark 2.8インチTouch版の販売元・付属資料、Bluetooth、表示デモ、AiDiyの導入と操作 |

## 変更時の確認

- リモコン・ファームウェアの通信を変える場合は、`remote/ble.js`、`firmware/main.ts`、`remote/test.cjs` と関連ガイドを一緒に確認します。メーカー提供のスマホ用デモと AiDiy 複合版は区別します。
- 原則は実機なしの自動テストです。ビルド、配布用 HEX の更新、USB 書き込み、Bluetooth 操作は別の作業として扱います。単体テストの成功は実機の走行・映像・音声の確認ではありません。
- 実機操作は明示依頼の範囲に限り、操作ガイドの注意事項を優先します。起動時に車輪が回る版があります。センサーの退避動作を安全装置として扱いません。
- [開発・運用手順](../_AIDIY/knowledge/frontend_robo,Tinybit運用手順.md)／[セルフテスト・操作ガイド](../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_tinybit,実験的機能編.md)

### リモコンの PC 起動

`_setup.py` は両機種とも `_robo_launcher.py` 経由で AiDiy 共通のランチャーを登録する。入口は各機種の `remote/launch.cjs`。クリーンアップは同じ配置元のコマンドだけを削除し、生成済みイメージは削除しない。PC リモコンは両機種とも Electron。共通の起動チェック、Bluetooth 診断、ウィンドウ、IPC、機器選択は `desktop/` を修正し、機種別に複製しない。Electron の宣言範囲は Diag 等と同じ `^44.7.0`、配布 lock の基準版も揃える。初回・ソース更新時・成果物不足時の setup では Electron npm パッケージを宣言範囲内の最新版へ更新してから、 `scripts/_setup_electron.py` の共通 ZIP キャッシュ（`~/.aidiy/cache/electron`）を参照し、同一 major の新しい正常な ZIP があれば npm パッケージもその版に揃えて再利用する。ソースに変更がなく成果物が揃う場合は起動リンクだけ再登録する。異なる OS・CPU・版のバイナリは混用せず、古い ZIP は削除しない。PieCar の作業領域は各版内の独立した `.piecar`、Tiny:bit は `.tinybit`。PC 診断と Pi 側の走行・配布処理を分離する。Pi 側は `piecar_bt/aidiy_piecar_bt/raspi/piecar_ble.py`、起動カード版は `piecar_bt/sd/piecar_boot.py` が入口。模擬駆動を既定とし、実機は確認したV4.0基板でのみ有効化する。実行期限と停止判定は Pi 側で保持する。

共通3コマンドは引数なしの場合に実行確認を行い、`a` で全対象、`y` で製品別選択に進む。Enter の既定値はセットアップ・ビルドでは `a`、クリーンアップでは `n`。セットアップ・ビルドは対象ごとの見出しを付ける。明示された `--target` または `--auto` は確認を省略する。書き換え用フラグは従来どおり明示指定が必要。

PieCar の各 `_build.py` は [共通処理](./piecar/sd_image.py) と各版の `_build_sd.py` で OS 入りイメージを作る。ビルドと物理カードへの書き込みを分離し、実媒体への書き込みは Windows リモコンでの選択・消去確認後だけ行う。[SD 作成手順](./piecar/README.md#起動用sdの作成) を参照。

3機種の押下入力は `desktop/drive-hold.js` を共用する。押下開始 `G`、続くオン更新 `R`、停止 `0`（Direct は `stop`）を分離し、通信確認だけで走行期限を延長しない。車体の約2秒の期限後に遅延した更新が届いても発進させない。旧車体は短い既存指令のみ。

通常のリモコン起動は AIDE / Code と同じく Electron の画面表示完了後にコマンドラインへ戻る。明示的に終了まで待つときだけ `--foreground` / `--wait` を指定する。
