# frontend_robo：Tiny:bit / PieCar / esp32dsp（実験的機能）

**図入りの日本語ガイド**　[Tiny:bit](./tinybit/_index.html) ／ [PieCar](./piecar/_index.html) ／ [ESP32 Display](./esp32dsp/_index.html)　各フォルダの `_index.html` をブラウザーで開けます。

`frontend_robo` には、Tiny:bit / Tiny:bit Plus、PieCar、ESP32 Display の PC リモコンと機器側のプログラム、使い方をまとめています。実験的機能のため、AiDiy の標準セットアップ・一括起動には含まれません。実装の入口は [AGENTS.md](./AGENTS.md) を参照してください。

| 章 | Tiny:bit | PieCar | ESP32 Display |
| --- | --- | --- | --- |
| 0　本体 | [車体と USB](./tinybit/0_hardware/_index.html) | [車体と配線](./piecar/0_hardware/_index.html) | [本体・USB・microSD](./esp32dsp/0_hardware/_index.html) |
| 1　接続デモ | [スマホの Bluetooth 操作](./tinybit/1_デモ_bluetooth/_index.html) | [1A Bluetooth](./piecar/1_デモ_bluetooth/_index.html) ／ [1B Wi-Fi](./piecar/1_デモ_wifi/_index.html) | [Bluetooth で文字を送る](./esp32dsp/1_デモ_bluetooth/_index.html) |
| 2　映像・表示デモ | [Plus のカメラ](./tinybit/2_デモ_camera/_index.html) | [車載・外部カメラ](./piecar/2_デモ_camera/_index.html) | [液晶表示とタッチ操作](./esp32dsp/2_デモ_display/_index.html) |
| 3　プログラムガイド | [MakeCode 入門](./tinybit/3_プログラムガイド/_index.html) | [Python で停止判定](./piecar/3_プログラムガイド/_index.html) | [USB 転送と画像のデータ量](./esp32dsp/3_プログラムガイド/_index.html) |
| AiDiy リモコン | [設定と操縦](./tinybit/aidiy_tinybit/_index.html) | [準備と更新](./piecar/準備と更新.html) ／ [リモコンの操作](./piecar/aidiy_piecar/_index.html) | [文字と写真の表示](./esp32dsp/aidiy_esp32dsp/_index.html) |

[ESP32 Display（実験的機能）](./esp32dsp/_index.html) は、ideaspark 2.8インチへBLEで画像とメッセージを表示します。[リモコンの使い方](./esp32dsp/aidiy_esp32dsp/_index.html) を参照してください。PC起動は `aidiy_esp32dsp`。セットアップ・ビルド・クリーンアップの対象は `--target esp32dsp` です。

## 共通プロトコルの設計

[AiDiy Robo 0.10.0](./protocol/README.md) に、機器の発見、命令・引数の定義、動作の確認と停止をまとめています。人型ロボットなどの通信例と [PieCar への適用](./piecar/プロトコル.md) を含みます。各製品の現行の操作手順は以下を参照してください。

## 共通の準備・ビルド・片付け

`frontend_robo` で `python _setup.py`、`python _build.py`、`python _cleanup.py` を引数なしで実行すると、最初に実行するかを確認します。

- `y`：Tiny:bit、PieCar、esp32dsp の順で選択。各機種で Enter は `Y`。
- `n`：何も実行しません。
- `a`：機種選択を省いて全対象を実行。ビルド済みの配布物を強制上書きする指定ではありません。
- 最初の確認で Enter：セットアップ・ビルドは `a`、クリーンアップは `n`。入力が閉じているときは実行しません。

`python _setup.py` では、機種を選んだ直後に「ビルドしますか？ y/n/[a]auto ?」と確認します。作業を始める前に両方を選べます。

| ビルドの回答 | セットアップ成功後の動作 |
| --- | --- |
| Enter または `a` | セットアップ対象の全機種を通常ビルド |
| `y` | 対象の中からビルドする機種を選択。対象が1機種ならそのままビルド |
| `n` | セットアップだけで終了 |

各機種のフォルダにある `_setup.py` でも最初にビルドを選べます。共通の `_setup.py --target …` と `_setup.py --auto` は確認を省き、セットアップだけを行います。

PieCar はセットアップとビルドのたびに、Bluetooth と Wi-Fi Direct 共通の接続設定と PC 用認証キーを確認します。モジュールや起動イメージを再利用するときも、未登録の PC でキーがなければ作成します。車体への登録は [新しい SD の初回設定](./piecar/準備と更新.html#sd) または [設定済み SD への 2 台目の PC 登録](./piecar/準備と更新.html#second-pc) で行います。

自動実行では `--auto` または `--target all` で全対象、`--target tinybit` / `--target piecar` / `--target esp32dsp` で個別を確認なしで実行します。AiDiy本体の標準setupとは独立しています。本体ルートの `_cleanup.py` は専用作業環境か機種別ランチャーの `bin/` があるときに Robo の削除選択を表示し、`--auto` ではそのまま実行します。登録先の `_AIDIY/aidiy_機種名/bin/` と親フォルダは、空になった場合だけ削除します。各機種に同梱した `bin/`、接続設定、`~/.aidiy/bin/` の成果物は残します。

| 対象 | 準備・生成 | ビルド操作 |
| --- | --- | --- |
| Tiny:bit | Python・Electron・MakeCode、複合HEXのビルド | `python _build.py --target tinybit`（転送用への反映は `--apply`） |
| [PieCar](./piecar/README.md) | Electron、Python、両方式に対応した起動用 `piecar.img` | `python _build.py --target piecar` |
| [esp32dsp](./esp32dsp/_index.html) | 独立Electron、`~/.aidiy/bin/esp32dsp/` のArduinoファームウェア | `python _build.py --target esp32dsp`（USB書き込みは別） |

PieCar は `python _build.py --target piecar` で入力と生成物を確認し、変更や不足があれば作り直します。`piecar` フォルダでの `python _build.py` も同じ処理です。強制再作成は `frontend_robo` で `python _build.py --target piecar --replace-piecar` を実行します。

Tiny:bit と esp32dsp はビルドの成功記録と成果物の日付を確認し、未変更なら再利用します。setupとbuildのソース監視は共通で、`package-lock.json` と一時フォルダは対象外です。強制作成は `AIDIY_FORCE_BUILD=1`、Tiny:bit の配布用更新は `--apply` です。

セットアップ・ビルド・クリーンアップでは SD カードに書き込みません。クリーンアップは生成済みイメージと公式 OS キャッシュを残します。

クリーンアップでは、この配置元で選択した機種のリモコンと子プロセスを強制終了します。実機を使っているときは先に操縦を停止し、切断してください。SD・USB への書き込みを検出した場合は、書き込み完了後に再実行してください。異常終了で起動記録だけが残った場合は、そのままクリーンアップを再実行できます。セットアップとビルドではリモコンを強制終了しません。

Windows の PieCar リモコンで、車体から切断して「SD書き込み」を開きます。対象ドライブを選んで書き込むと **カード全体のデータが消えます**。[生成先、書き込みと照合の手順](./piecar/README.md#起動用sdの作成) を参照してください。

Tiny:bit の MakeCode 環境は AiDiy Diag の「導入状況」→「開発環境等」→「MakeCode（micro:bit）」で確認できます。専用環境の CLI と micro:bit ターゲット、コンパイラー、設定が対象です。同梱の `.hex` を転送するだけなら MakeCode は不要です。

## リモコンの画面を変更する場合

通常の起動には各機種に同梱した `view.js` と `view.css` を使います。Vue の開発環境は画面を変更する機種だけに用意します。

| 機種 | 画面の入口 | パネル |
|---|---|---|
| Tiny:bit / Tiny:bit Plus | [App.vue](./tinybit/aidiy_tinybit/remote/App.vue) | [車体状況、車体操作、顔追跡、光と音、PC 環境など](./tinybit/aidiy_tinybit/remote/components/) |
| PieCar | [App.vue](./piecar/aidiy_piecar/remote/App.vue) | [車体状況、車体操作、自律操縦、テキスト入力、機器更新、SD 書き込みなど](./piecar/aidiy_piecar/remote/components/) |
| ESP32 Display | [App.vue](./esp32dsp/aidiy_esp32dsp/remote/App.vue) | [入力編集、本体表示、USB 転送など](./esp32dsp/aidiy_esp32dsp/remote/components/) |

各 `remote/` の `components/` にパネル単位で Vue 3 の部品を置いています。タイトルバー、機器選択、ログ画面も機種別です。他機種の画面・依存パッケージ・生成物は使いません。

該当する `remote/` で次のコマンドを実行します。`npm ci` は初回と依存変更時に必要です。

```sh
npm ci
npm run build:panel
npm run check:panel
```

変更したソースと一緒に `view.js`、`view.css`、`build-manifest.json` を更新します。照合だけなら Node.js で `node scripts/verify-panel.mjs` を実行できます。ファームウェアや SD イメージの再作成は不要です。

## PC リモコンの共通操作と機種別の違い

`frontend_robo` で対象の機種をセットアップします。初回の準備後は新しいターミナルでコマンド名を入力するか、各機種の `bin/` から直接起動できます。起動だけで機器に接続することはありません。

| 機種 | 準備 | 登録コマンド | Windows で直接起動 | POSIX シェルで直接起動 |
| --- | --- | --- | --- | --- |
| Tiny:bit / Tiny:bit Plus | `python _setup.py --target tinybit` | `aidiy_tinybit` | [tinybit/bin/aidiy_tinybit.cmd](./tinybit/bin/aidiy_tinybit.cmd) | `./tinybit/bin/aidiy_tinybit` |
| PieCar | `python _setup.py --target piecar` | `aidiy_piecar` | [piecar/bin/aidiy_piecar.cmd](./piecar/bin/aidiy_piecar.cmd) | `./piecar/bin/aidiy_piecar` |
| ESP32 Display | `python _setup.py --target esp32dsp` | `aidiy_esp32dsp` | [esp32dsp/bin/aidiy_esp32dsp.cmd](./esp32dsp/bin/aidiy_esp32dsp.cmd) | `./esp32dsp/bin/aidiy_esp32dsp` |

`--check` を付けると起動ファイルを確認し、`--diagnostics` を付けると機器に接続せず PC を診断します。たとえば `aidiy_piecar --check` と `aidiy_tinybit --diagnostics` です。

| 操作 | Tiny:bit / Tiny:bit Plus | PieCar |
| --- | --- | --- |
| 車体側 | micro:bit V2 に TB9 の HEX を USB 転送 | Raspberry Pi 4B と [専用 microSD](./piecar/準備と更新.html#sd) |
| 初回の接続 | リモコンで「AiDiy Tiny Bit」を選択。Windows では選んだ機体を初回に自動登録 | Bluetooth か Wi-Fi Direct を選び「接続」。Windows の承認画面が出たら機器名を確認 |
| 起動モーション | 同梱の TB9 は光と音の後、距離・黒線に関係なく左右へ短く回転 | 車両ブート時に少し車輪が動きます。接続時に距離計が左・右・中央に動きます |
| 車載映像 | Wi-Fi、対応版は顔追跡あり | 両方式とも操縦中も更新。[Bluetooth](./piecar/2_デモ_camera/README.md) は白黒（初期値）とカラーを選択 |
| 音声 | PC からの読み上げ・音声再生 | Wi-Fi Direct で [車載 USB マイクとスピーカー](./piecar/README.md#usb-マイクとスピーカー) を利用できます |
| 距離とライン | 前方 20 cm 以内・距離未取得・黒 1 点以上で指令上限 5％。2 cm 以内も同じ | Tiny:bit と同じ。可動距離計を正面に戻して操作 |
| 終了 | 車体停止と切断を確認 | 停止して「切断」。車体は両方式の接続待機に戻る |

方向ボタンや矢印キーを押している間だけ操縦し、離すと停止します。操縦継続の通信が途絶えると、車体側でも約2秒以内に停止します。診断の `bluetooth_le` が `ready` でも、ペアリングや実機からの応答は別に確認します。

## PieCar の構成と起動

[車体と配線](./piecar/0_hardware/_index.html) → [準備と更新](./piecar/準備と更新.html) → [リモコンの操作](./piecar/aidiy_piecar/_index.html) の順で確認します。

`aidiy_piecar` で **AiDiy PieCar Control** を開きます。Windows での機器名は「AiDiy PieCar BT」と「AiDiy PieCar Wi-Fi」です。どちらからも同じ車体を操作でき、接続中の制御は 1 台に限ります。

更新元の PC から Wi-Fi Direct で接続するとプログラムを照合します。Bluetooth 接続では車体に確定済みのプログラムを使います。[起動と接続の記録](./piecar/README.md#起動と接続の記録) は両方式で取得できます。

`python _cleanup.py --target piecar` は、このチェックアウトが登録したコマンドと専用環境を削除し、配布イメージと公式 OS キャッシュを残します。

## Tiny:bitリモコンの起動

[PC の準備と使い方](./tinybit/aidiy_tinybit/_index.html#pc)を参照してください。次の操作はすべて `frontend_robo` で行います。AiDiy 全体のセットアップやサービス起動は不要です。

| 目的 | Windows の操作 |
| --- | --- |
| 初回の準備 | Node.js 24（npm 付き）と Python 3.10 以上（Tkinter 付き）を用意し、`python _setup.py --target tinybit` |
| リモコン起動 | 新しいターミナルで `aidiy_tinybit`、または [tinybit/bin/aidiy_tinybit.cmd](./tinybit/bin/aidiy_tinybit.cmd) をダブルクリック |
| テスト一覧を出さず、複合版を作成 | `python _build.py --target tinybit` |
| 自己テスト成功後に転送用の複合版も更新 | `python _build.py --apply` |
| 専用環境と一時ビルドの削除 | `python _cleanup.py --target tinybit` |

MakeCode のネイティブ HEX をまだ取得していない環境では、ビルド時に外部接続が必要です。接続がタイムアウトする場合は、Node.js 24.5 以上を使い、必要な環境ではシェルに組織指定の `HTTPS_PROXY` と `NO_PROXY` を設定してください。ビルドは既存のプロキシ設定を子プロセスに渡します。同梱済みの転送用 HEX をそのまま使う場合は再ビルド不要です。

起動時に PC 環境を自動確認します。リモコンからの USB 自動転送は Windows 専用です。起動後 30 秒以内に右下の赤い「プログラム転送」を押し、USB の接続先と上書きを確認してから書き込みます。Bluetooth 接続や映像表示を始めるとボタンは消えます。ほかの OS では [メーカーの USB 転送手順](https://microbit.org/get-started/user-guide/transfer-code-to-the-microbit/) を参照してください。POSIX シェルの起動入口は `./tinybit/bin/aidiy_tinybit` です（実機での利用可否は OS・機器によります）。

**初めての方へ**　[写真付きの日本語ガイド](./tinybit/_index.html)を開いてください。Windows では [かんたん起動.cmd](./tinybit/aidiy_tinybit/かんたん起動.cmd) をダブルクリックすると、接続確認と書き込みができます。カメラ付きの Tiny:bit Plus にも対応しています。

**パソコンで操縦するとき**は「リモコン複合版」を書き込み、[tinybit/bin/aidiy_tinybit.cmd](./tinybit/bin/aidiy_tinybit.cmd) を開きます。[操作方法](./tinybit/aidiy_tinybit/_index.html#remote)と[プログラムの構成](./tinybit/aidiy_tinybit/remote/README.md)を参照してください。[男性音声での読み上げと短い音声ファイルの再生](./tinybit/aidiy_tinybit/_index.html#voice)にも対応しています。手動操作には Bluetooth を使います。[車載カメラ（Wi-Fi）と外部カメラの映像を切り替えられます](./tinybit/aidiy_tinybit/_index.html#camera)。[TB9 は起動時に車輪が回ります](./tinybit/aidiy_tinybit/_index.html#start)。最初は両輪を浮かせてください。車載カメラの映像を受信中は Bluetooth 未接続なら通常起動後に、Bluetooth 接続中なら操作が 5 秒途切れたときに自動で[顔追跡](./tinybit/aidiy_tinybit/_index.html#face)を行います。[両車共通の BT 操縦コマンド](./protocol/Bluetooth操縦コマンド.md) を使います。手動操縦は[黒線](./tinybit/aidiy_tinybit/_index.html#edge)・[前方 20 cm 以内](./tinybit/aidiy_tinybit/_index.html#near)・距離未取得で減速し、2 cm 以内でも指定した向きで微速を保ちます。自動退避は顔追跡中に働きます。2 cm は超音波センサーの公称測定範囲外です。転落や接触を防げる保証はありません。

Electron は AiDiy 共通のセットアップ処理で、同じバージョンと OS・CPU に対応した `~/.aidiy/cache/electron` の ZIP を再利用します。展開先は `tinybit/.tinybit` です。`_cleanup.py` は共有 ZIP を残します。`frontend_robo` のみを別の PC にコピーし、共通スクリプトがない場合は Electron 標準のインストーラーを使います。

## tinybit の構成

| 保存先 | 内容 |
| --- | --- |
| [日本語ガイド](./tinybit/_index.html) | 初回設定と使い方 |
| [セルフテスト](../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_tinybit,実験的機能編.md) | 実機なしの確認と実機試験 |
| [0_hardware](./tinybit/0_hardware/_index.html) | 車体写真、USB 接続、基板の端子表 |
| [1_デモ_bluetooth](./tinybit/1_デモ_bluetooth/_index.html) | スマホ用 Bluetooth 版、Mbit の資料と通信仕様 |
| [2_デモ_camera](./tinybit/2_デモ_camera/_index.html) | スマホ用カメラ版、取り付け写真と接続手順 |
| [3_プログラムガイド](./tinybit/3_プログラムガイド/_index.html) | MakeCode と MicroPython の表示、前照灯、距離測定 |
| [aidiy_tinybit](./tinybit/aidiy_tinybit/_index.html) | Python 書き込みツール、Electron リモコン、複合版のソースと HEX |

## スマホ用の公式 Bluetooth 版

Yahboom のロボットカー Tiny:bit を Bluetooth で操作するための資料です。初回は **[microbit-Bluetooth-Control_with_UltrasonicV2.hex](./tinybit/1_デモ_bluetooth/microbit-Bluetooth-Control_with_UltrasonicV2.hex)** を使います。超音波センサーの距離表示にも対応します。

## 1. PC から書き込む

**書き込むと、micro:bit 上のプログラムが置き換わります。** 元に戻す予定がある場合は、手元に元のプロジェクトや `.hex` があることを確認してください。

1. データ通信対応の USB ケーブルで、PC と **micro:bit 本体の USB 端子** をつなぎます。車体の拡張基板の端子からは書き込めません。[接続写真を見る](./tinybit/0_hardware/3.How%20to%20download%20program.pdf)
2. エクスプローラーで `MICROBIT` ドライブを確認します。表示されない場合は、USB 端子とケーブルがデータ通信対応かを確認します。
3. `tinybit/1_デモ_bluetooth/` にある上記の `.hex` を、そのまま `MICROBIT` ドライブにコピーします。[メーカーの注意書き](./tinybit/1_デモ_bluetooth/Readme.txt)に従い、MakeCode で開いたり再保存したりせずに使います。
4. 書き込み中の LED の点滅が終わり、ドライブが再接続されるまで待ちます。コピーした `.hex` がドライブから消えるのは正常です。[micro:bit 公式の転送手順](https://microbit.org/get-started/user-guide/transfer-code-to-the-microbit/)

公式の初回ガイドには別のファイル名も載っています。V2 では、このフォルダにある末尾が `UltrasonicV2.hex` のファイルを選んでください。後から別のプログラムを書き込んだ場合は、同じ手順で Bluetooth 制御に戻せます。

## 2. スマートフォンで接続を確認する

1. micro:bit を車体に取り付けた状態で Tiny:bit の電源を入れます。
2. スマートフォンの Bluetooth を有効にして、Yahboom の **Mbit** アプリを開きます。自動接続しない場合はアプリの **CONNECT** を押します。
3. **Car light** で色を変えて、車体が反応するか確認します。公式ガイドの写真では緑ですが、同梱した V2 版の現行実装では接続時に赤、切断時に青を指定しています。操縦テストは車輪を浮かせた状態で始めてください。

[初回ガイド（英語）](./tinybit/1_デモ_bluetooth/First%20Trial.pdf)の 2～3 ページに接続時の表示、4～5 ページに操作画面があります。

## 3. PC・AiDiy からの制御を調べる

- [Bluetooth コマンドと端子の早見表](./tinybit/1_デモ_bluetooth/通信と端子.md)に、停止指令、センサーの受信例、実機で確認する項目をまとめています。
- [アプリ通信仕様書（PDF）](./tinybit/1_デモ_bluetooth/APP%20communication%20protocol.pdf)と[ハードウェア端子表（Excel）](./tinybit/0_hardware/Tinybit%20hardware%20interface%20manual.xls)はメーカーの原本です。

この章のコマンドはスマホ用の公式版が対象です。[AiDiy の複合版](./tinybit/aidiy_tinybit/remote/README.md)は独自の命令で通信します。

## 配布元と照合

`tinybit/` には [YahboomTechnology/Tiny-bit の配布版](https://github.com/YahboomTechnology/Tiny-bit/tree/f9555f37892237654233fb59cd7d75913d0b3871)から、元のファイル名を保ち、用途別に整理して必要な資料を抜粋しました。第三者の著作権表示と利用条件は配布元に従ってください。[Yahboom 公式教材（英語）](https://www.yahboom.net/study/Tiny_bit)と[本家ページ（中国語）](https://www.yahboom.com/study/Tiny:bit)にも各機能の解説があります。

V2 用ファイルの SHA-256 は `BAE5CA0DFCE3364835A6B96F5FA4357D6B24270C43858CA2ED7E5A3D5F9399DD` です。
