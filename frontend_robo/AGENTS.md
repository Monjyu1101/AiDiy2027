# frontend_robo 実装概要

## 本書の目的

`frontend_robo` の役割、構成、変更時の入口を示します。プロジェクト共通の方針は [ルート AGENTS.md](../AGENTS.md)、操作手順は [README](./README.md) と [ナレッジ](../_AIDIY/knowledge/frontend_robo,Tinybit運用手順.md) を参照してください。

## 概要

`frontend_robo` は、micro:bit V2 搭載の Yahboom Tiny:bit / Tiny:bit Plus を試す**実験的機能**です。`aidiy_tinybit` の PC リモコン、MakeCode 複合ファームウェアと日本語ガイドを同梱します。AiDiy の標準セットアップ・一括起動・業務用サービスとは独立していて、Core / Apps や業務 DB を必要としません。[PieCar](./piecar/README.md) も独立した実験的機能です。[esp32dsp](./esp32dsp/AGENTS.md) はBLE表示専用の独立した実験的機能です。

主な構成は Electron（リモコン）、Node.js（起動・検証）、Python（準備・USB 転送・音声・PieCar 車体側）、MakeCode TypeScript（Tiny:bit 車体側）です。Tiny:bit では手動操作は Bluetooth、車載映像は Wi-Fi、外部カメラ映像は PC で扱い、外部 AI には画像を送りません。PieCar は共有 OAuth で発話またはテキストと利用可能な車載画像 1 枚、センサー値を OpenAI に渡します。「AI自律(OpenAI)」で自律操縦中は単発の車体操作、調査・変更には必要時だけ PC で `aidiy_codex` を使います。送信条件と操作内容は [PieCar の説明](./piecar/README.md) を参照してください。

## 機器に通じる言葉を選ぶ

利用者が AI に「右腕を上げて」と言うとき、機器名も「右腕」なら、翻訳や別名への置き換えによる取り違えを減らせます。AiDiy ではこの理由から機器名・命令・引数・戻り値に日本語を推奨します。言語は自由です。左右の基準や可動範囲は機器の定義で確かめます。[共通プロトコル](./protocol/README.md) は共通メソッドと応答形式を英語で統一します。AiDiy の個別機器の命令は、停止も含め日本語で定義します。たとえば `executeCommand` で「操縦部」に「停止」を渡します。機器の命令に略号や専用の英語メソッドを足しません。言語の規則は [共通仕様](./protocol/共通仕様.md)、車体への適用は [PieCar](./piecar/プロトコル.md) にまとめています。

## ファイル構成

| パス | 役割 |
|---|---|
| `_setup.py` / `_build.py` / `_cleanup.py` | Tiny:bit・PieCar・esp32dspの共通入口。各機種を個別選択、`--auto` は全対象 |
| `_robo_targets.py` / `piecar/.piecar/` | 対象振り分け・PieCar専用ビルド環境。配布ファイル、OSキャッシュと分離 |
| `_robo_launcher.py` / `aidiy_tinybit` / `aidiy_piecar` / `aidiy_esp32dsp` | 共通のランチャー登録と各機種の起動入口。Windows のローカル起動は同名の `.cmd`。Windows のリモコンから Tiny:bit と esp32dsp に USB 転送可能。esp32dsp は変更された領域だけを書き込み、4領域を照合する。全体バックアップは独立した操作 |
| [`piecar/`](./piecar/AGENTS.md) | Bluetooth と Wi-Fi Direct の共通リモコン、車体モジュール、SD ビルド、メーカー資料 |
| `desktop/`, `_robo_electron.py` | 共通の Electron 起動・IPC・ウィンドウ操作・Bluetooth 選択・PieCar の SD 書き込み・Electron 配布 |
| `tinybit/aidiy_tinybit/remote/`, `piecar/aidiy_piecar/remote/` | 機種別の起動入口は `launch.cjs`。車体・センサー・映像の処理は各リモコンに置く |
| `tinybit/aidiy_tinybit/firmware/` | 車体側 TypeScript と配布用 HEX、照合値。照合対象の HEX は Git の改行変換なしで保持する |
| `tinybit/aidiy_tinybit/tinybit_plus.py` / `音声合成.py` | PC 側のファームウェア転送・音声処理 |
| `tinybit/.tinybit/` | 専用の生成物。仮想環境、依存、Electron、ビルドの一時作業。ソース管理対象外 |
| `tinybit/0_hardware/`〜`3_プログラムガイド/` | ハードウェア、メーカー提供のデモと参考資料。第三者の著作権表示と利用条件を保持する |
| [`piecar/0_hardware/`〜`3_プログラムガイド/`](./piecar/_index.html) | 車体、接続デモ（1A Bluetooth・1B Wi-Fi）、カメラ、操縦と停止・Python。準備と操作は [PieCar](./piecar/README.md) |
| [`esp32dsp/0_hardware/`〜`3_プログラムガイド/`](./esp32dsp/_index.html) | ideaspark 2.8インチTouch版の販売元・付属資料、Bluetooth、表示とタッチのデモ、USB転送とプログラムの練習 |

## 変更時の確認

- リモコン・ファームウェアの通信を変える場合は、`remote/ble.js`、`firmware/main.ts`、`remote/test.cjs` と関連ガイドを一緒に確認します。メーカー提供のスマホ用デモと AiDiy 複合版は区別します。
- 原則は実機なしの自動テストです。ビルド、配布用 HEX の更新、USB 書き込み、Bluetooth 操作は別の作業として扱います。単体テストの成功は実機の操縦・映像・音声の確認ではありません。
- 実機操作は明示依頼の範囲に限り、操作ガイドの注意事項を優先します。起動時に車輪が回る版があります。センサーの退避動作を安全装置として扱いません。
- [開発・運用手順](../_AIDIY/knowledge/frontend_robo,Tinybit運用手順.md)／[セルフテスト・操作ガイド](../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_tinybit,実験的機能編.md)

### リモコンの PC 起動

`_setup.py` は `_robo_launcher.py` 経由で各機種の `remote/launch.cjs` を登録する。機器名・起動コマンド・設定の保存先は現行のものだけを使い、改名前のランチャーや設定を自動で参照・移行・削除しない。クリーンアップは同じ配置元の現行コマンドと専用環境だけを削除し、生成済みイメージは残す。

PC リモコンは各機種とも Electron。共通の起動チェック、Bluetooth 診断、ウィンドウ、IPC、機器選択は `desktop/` を修正し、機種別に複製しない。Electron の宣言範囲は Diag 等と同じ `^44.7.0`、配布 lock の基準版も揃える。初回・ソース更新時・成果物不足時の setup では Electron npm パッケージを宣言範囲内の最新版へ更新してから、 `scripts/_setup_electron.py` の共通 ZIP キャッシュ（`~/.aidiy/cache/electron`）を参照し、同一 major の新しい正常な ZIP があれば npm パッケージもその版に揃えて再利用する。ソースに変更がなく成果物が揃う場合は起動リンクだけ再登録する。異なる OS・CPU・版のバイナリは混用せず、古い ZIP は削除しない。PieCar の作業領域は `piecar/.piecar`、Tiny:bit は `.tinybit`、esp32dsp は `.esp32dsp`。PC 診断と Pi 側の操縦・配布処理を分離する。Pi 側は `piecar/raspi/start-direct.py` が入口。実行期限と停止判定は Pi 側で保持する。

共通3コマンドは引数なしの場合に実行確認を行い、`a` で全対象、`y` で製品別選択に進む。Enter の既定値はセットアップ・ビルドでは `a`、クリーンアップでは `n`。対話式セットアップは作業開始前にビルドの対象も選び、セットアップ成功後に通常ビルドを実行する。ビルド候補はセットアップ対象に限る。`--target` または `--auto` は確認を省略し、指定したコマンドだけを実行する。

セットアップ・ビルドは対象ごとの見出しを付ける。ビルドで失敗した場合、末尾には製品名と原因を1製品ずつ表示する。一括ビルド時の Arduino CLI 未導入による esp32dsp のスキップは失敗に含めない。Tiny:bit の転送用 HEX への反映には `--apply` が必要。

PieCar の通常ビルドは [共通処理](./piecar/sd_image.py) で入力と生成物を機種別に確認し、変更・不足時だけ起動イメージを作り直す。組み込みファイルを追加する場合は`piecar/_build_sd.py` の `image_sources()` にも含める。`--replace` は強制再作成、`--check` は全体照合のみ。実媒体への書き込みは Windows リモコンでの選択・消去確認後だけ行う。[SD 作成手順](./piecar/README.md#起動用sdの作成) を参照。

車体2機種（Tiny:bit と PieCar）の押下入力は `desktop/drive-hold.js` を共用する。PieCar のリモコンと AI は同じ「操縦部／操縦」に左輪推力・右輪推力・操縦秒数を渡す。ボタンは引数の組を選ぶだけとし、リモコン専用の命令は設けない。継続には共通の `renewAction`、停止には「操縦部／停止」を使う。Bluetooth の短い指令は通信アダプター内で共通の命令に変換する。通信確認だけで操縦期限を延長せず、約2秒の期限後に届いた更新で発進させない。

通常のリモコン起動は AIDE / Code と同じく Electron の画面表示完了後にコマンドラインへ戻る。明示的に終了まで待つときだけ `--foreground` / `--wait` を指定する。
