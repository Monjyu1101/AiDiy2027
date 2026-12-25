# frontend_robo：Tiny:bit / PieCar-BT / PieCar-WiFi / esp32dsp（実験的機能）

**図入りの日本語ガイド**　[Tiny:bit](./tinybit/_index.html) ／ [PieCar](./piecar/_index.html) ／ [ESP32 Display](./esp32dsp/_index.html)　各フォルダの `_index.html` をブラウザーで開けます。

`frontend_robo` には、Tiny:bit / Tiny:bit Plus、PieCar、ESP32 Display の PC リモコンと機器側のプログラム、使い方をまとめています。実験的機能のため、AiDiy の標準セットアップ・一括起動には含まれません。実装の入口は [AGENTS.md](./AGENTS.md) を参照してください。

| 章 | Tiny:bit | PieCar | ESP32 Display |
| --- | --- | --- | --- |
| 0　本体 | [車体と USB](./tinybit/0_hardware/_index.html) | [車体と配線](./piecar/0_hardware/_index.html) | [本体・USB・microSD](./esp32dsp/0_hardware/_index.html) |
| 1　接続デモ | [スマホの Bluetooth 操作](./tinybit/1_デモ_bluetooth/_index.html) | [1A Bluetooth](./piecar/1_デモ_bluetooth/_index.html) ／ [1B Wi-Fi](./piecar/1_デモ_wifi/_index.html) | [Bluetooth で文字を送る](./esp32dsp/1_デモ_bluetooth/_index.html) |
| 2　映像・表示デモ | [Plus のカメラ](./tinybit/2_デモ_camera/_index.html) | [車載・外部カメラ](./piecar/2_デモ_camera/_index.html) | [液晶表示とタッチ操作](./esp32dsp/2_デモ_display/_index.html) |
| 3　プログラムガイド | [MakeCode 入門](./tinybit/3_プログラムガイド/_index.html) | [Python で停止判定](./piecar/3_プログラムガイド/_index.html) | [USB 転送と画像のデータ量](./esp32dsp/3_プログラムガイド/_index.html) |
| AiDiy リモコン | [設定と運転](./tinybit/aidiy_tinybit/_index.html) | [Bluetooth 版](./piecar_bt/aidiy_piecar_bt/_index.html) ／ [Wi-Fi Direct 版](./piecar_wifi/aidiy_piecar_wifi/_index.html) | [文字と写真の表示](./esp32dsp/aidiy_esp32dsp/_index.html) |

[ESP32 Display（実験的機能）](./esp32dsp/_index.html) は、ideaspark 2.8インチへBLEで画像とメッセージを表示します。[リモコンの使い方](./esp32dsp/aidiy_esp32dsp/_index.html) を参照してください。PC起動は `aidiy_esp32dsp`。セットアップ・ビルド・クリーンアップの対象は `--target esp32dsp` です。

## 共通プロトコルの設計

[AiDiy Robo 0.10.0](./protocol/README.md) に、機器の発見、命令・引数の定義、動作の確認と停止をまとめています。人型ロボットなどの通信例と [PieCar Wi-Fi への適用](./piecar_wifi/プロトコル.md) を含みます。各製品の現行の操作手順は以下を参照してください。

## 共通の準備・ビルド・片付け

`frontend_robo` で `python _setup.py`、`python _build.py`、`python _cleanup.py` を引数なしで実行すると、最初に実行するかを確認します。

- `y`：Tiny:bit、PieCar-BT、PieCar-WiFi、esp32dsp の順で選択。各機種で Enter は `Y`。
- `n`：何も実行しません。
- `a`：機種選択を省いて全対象を実行。ビルド済みの配布物を強制上書きする指定ではありません。
- 最初の確認で Enter：セットアップ・ビルドは `a`、クリーンアップは `n`。入力が閉じているときは実行しません。

親メニューでは、同じ車体を使う PieCar-BT と PieCar-WiFi を独立した2プロジェクトとして表示します。セットアップとビルドでは、各機種の処理前に「Tiny:bit ビルド」のような見出しを表示します。

自動実行では `--auto` または `--target all` で全対象、`--target tinybit` / `--target piecar-bt` / `--target piecar-wifi` / `--target esp32dsp` で個別を確認なしで実行します。AiDiy本体の標準setupとは独立しています。本体ルートの `_cleanup.py` は専用作業環境がある場合に限り Robo の削除選択を表示し、`--auto` では既存の Robo クリーンアップを実行します。共有の `~/.aidiy` や配布用イメージは残します。

| 対象 | 準備・生成 | ビルド操作 |
| --- | --- | --- |
| Tiny:bit | Python・Electron・MakeCode、複合HEXのビルド | `python _build.py --target tinybit`（転送用への反映は `--apply`） |
| [PieCar BT](./piecar_bt/README.md) | 独立Electron、Python、起動用 `piecar_bt.img` | `python _build.py --target piecar-bt` |
| [PieCar Wi-Fi](./piecar_wifi/README.md) | 独立Electron、Python、起動用 `piecar_wifi.img` | `python _build.py --target piecar-wifi` |
| [esp32dsp](./esp32dsp/_index.html) | 独立Electron、Arduinoファームウェア | `python _build.py --target esp32dsp`（USB書き込みは別） |

PieCar は `python _build.py --target piecar` で BT と Direct の両版を確認し、ソースの変更や生成物の不足がある版だけを作り直します。各機種のフォルダでは `python _build.py` で同じ処理を行います。変更がなくても作り直す場合は、上位から BT は `python _build.py --replace-piecar`、Direct は `python _build.py --replace-piecar-wifi` を実行します。

Tiny:bit と esp32dsp はビルドの成功記録と成果物の日付を確認し、未変更なら再利用します。setupとbuildのソース監視は共通で、`package-lock.json` と一時フォルダは対象外です。強制作成は `AIDIY_FORCE_BUILD=1`、Tiny:bit の配布用更新は `--apply` です。

セットアップ・ビルド・クリーンアップでは SD カードに書き込みません。クリーンアップは生成済みイメージと公式 OS キャッシュを残します。

Windows の両リモコンで、車体から切断して右下の「SD書き込み」を開きます。起動イメージは機種ごとに固定です。対象ドライブを選んで書き込むと **カード全体のデータが消えます**。[生成先、書き込みと照合の手順](./piecar/README.md#起動用sdの作成) を参照してください。

## PC リモコンの共通操作と機種別の違い

両方使うときは `frontend_robo` で `python _setup.py --target all` を実行し、新しいターミナルを開きます。初回の準備後はどのフォルダーからでも次のコマンドを使えます。起動だけで車体に接続することはありません。

| 操作 | Tiny:bit / Tiny:bit Plus | PieCar |
| --- | --- | --- |
| 片方だけ準備 | `python _setup.py --target tinybit` | `python _setup.py --target piecar-bt` |
| 起動 | `aidiy_tinybit` | `aidiy_piecar_bt` |
| Windows で直接起動 | [aidiy_tinybit.cmd](./aidiy_tinybit.cmd) | [aidiy_piecar_bt.cmd](./aidiy_piecar_bt.cmd) |
| 起動ファイルの確認 | `aidiy_tinybit --check` | `aidiy_piecar_bt --check` |
| 車体に接続せず診断 | `aidiy_tinybit --diagnostics` | `aidiy_piecar_bt --diagnostics` |
| 車体側 | micro:bit V2 に TB9 の HEX を USB 転送 | Raspberry Pi 3B に OS 入りの microSD |
| 初回の接続 | リモコンで micro:bit を選択 | Windows で AiDiy PieCar BT を追加し、リモコンで選択 |
| 起動モーション | 同梱の TB9 は光と音の後、距離・黒線に関係なく左右へ短く回転 | [Bluetooth 版 SD v4](./piecar_bt/_index.html#start) の実車初期設定では距離・ラインに関係なく左右へ短く回転し、超音波センサーが首振り |
| 車載映像 | Wi-Fi、対応版は顔追跡あり | Bluetooth で自動更新。走行操作中は一時停止し、停止指令の送信後に再開 |
| 距離とライン | 条件により停止後に短く後退 | 全点黒や前方接近で停止。自動後退なし |
| 終了 | 車体停止と切断を確認 | 車体と映像を止めて「Pi を終了」。OS の終了を待つ |

どちらも「PC環境」で Bluetooth を確認できます。3機種の走行は速度3段階。方向ボタン・矢印キー等を押している間だけ走行し、離すと停止します。W/A/S/Dも使え、Q/Eは左右回転、Space/Escは停止です。新しい車体プログラムは約1秒ごとの走行オン更新が途絶えると車体側で約2秒以内に停止します。診断の `bluetooth_le` が `ready` でも、ペアリングや実機からの応答は別に確認します。[PieCar のログの読み方](./piecar_bt/aidiy_piecar_bt/README.md#接続と起動のログ)も参照してください。

## PieCar の構成と起動

初めての方は [PieCar 総合ガイド](./piecar/_index.html) で車体と起動用 SD を確認してください。準備済みなら [Bluetooth 版の操作](./piecar_bt/aidiy_piecar_bt/_index.html) ／ [Wi-Fi Direct 版の操作](./piecar_wifi/aidiy_piecar_wifi/_index.html) を開きます。

- [`piecar/`](./piecar/README.md)：両版の日本語ガイド（0〜3章）・メーカー情報・共通素材・共通車体モジュール
- [`piecar_bt/`](./piecar_bt/README.md)：Bluetooth版・SDビルド
- [`piecar_wifi/`](./piecar_wifi/README.md)：Windows Wi-Fi Direct版

以下はBluetooth版の手順です。Direct版は独立した [setup／build／cleanup](./piecar_wifi/README.md#Windows) を使用します。

Bluetooth版の起動名は `aidiy_piecar_bt`、機器名は「AiDiy PieCar BT」です。[Bluetooth版の手順](./piecar_bt/aidiy_piecar_bt/README.md)を確認してください。Wi-Fi Direct版の起動名は `aidiy_piecar_wifi`、機器名は「AiDiy PieCar Wi-Fi」です。

Pi の電源投入だけで使う場合は [OS 入り起動用イメージ](./piecar_bt/aidiy_piecar_bt/README.md#画面なしで起動する) を使います。OSOYOO V4.0 の Model X ＋ PWM HAT V1.0 用の `piecar_bt.img`  を使います。車両ブート時に少し車輪が動きます。微動が止まってから接続してください。PC から Bluetooth で接続し、起動ごとに最初に接続したペアリング済みの1台が操作できます。`piecar-fat32.img` は配布専用です。

BT 版も Wi-Fi 版も、接続時に前方距離計を左、右、中央に動かしてから同じ部品を読み込みます。起動用 SD の `ROBO.LOG` には接続した PC の現地日時でイベントを記録します。[接続前のログの検索例と機器間の状態共有](./protocol/機器間の状態共有とログ.md) も参照してください。

`python _setup.py --target piecar-bt` で Electron と FAT32 ビルド環境を準備し、`aidiy_piecar_bt` を登録します。Windows は新しいターミナルで起動してください。POSIX は `~/.local/bin` を PATH に含めます。起動確認は `aidiy_piecar_bt --check`、診断のみは `aidiy_piecar_bt --diagnostics` です。通常起動で Tiny:bit と同じ構成の Electron ウィンドウを開きます。外部ブラウザーや HTTP サーバーは起動せず、実車には自動接続しません。[Pi側の準備と対応範囲](./piecar_bt/README.md)を参照してください。

`python _cleanup.py --target piecar-bt` は、このチェックアウトが登録したコマンドと専用環境を削除し、配布イメージと公式OSキャッシュを残します。

## Tiny:bitリモコンの起動

[PC の準備と使い方](./tinybit/aidiy_tinybit/_index.html#pc)を参照してください。次の操作はすべて `frontend_robo` で行います。AiDiy 全体のセットアップやサービス起動は不要です。

| 目的 | Windows の操作 |
| --- | --- |
| 初回の準備 | Node.js 24（npm 付き）と Python 3.10 以上（Tkinter 付き）を用意し、`python _setup.py --target tinybit` |
| リモコン起動 | 新しいターミナルで `aidiy_tinybit`、または [aidiy_tinybit.cmd](./aidiy_tinybit.cmd) をダブルクリック |
| テスト一覧を出さず、複合版を作成 | `python _build.py --target tinybit` |
| 自己テスト成功後に転送用の複合版も更新 | `python _build.py --apply` |
| 専用環境と一時ビルドの削除 | リモコンを閉じて `python _cleanup.py --target tinybit` |

MakeCode のネイティブ HEX をまだ取得していない環境では、ビルド時に外部接続が必要です。接続がタイムアウトする場合は、Node.js 24.5 以上を使い、必要な環境ではシェルに組織指定の `HTTPS_PROXY` と `NO_PROXY` を設定してください。ビルドは既存のプロキシ設定を子プロセスに渡します。同梱済みの転送用 HEX をそのまま使う場合は再ビルド不要です。

起動時に PC 環境を自動確認します。リモコンからの USB 自動転送は Windows 専用です。起動後 30 秒以内に右下の赤い「プログラム転送」を押し、USB の接続先と上書きを確認してから書き込みます。Bluetooth 接続や映像表示を始めるとボタンは消えます。ほかの OS では [メーカーの USB 転送手順](https://microbit.org/get-started/user-guide/transfer-code-to-the-microbit/) を参照してください。POSIX シェルの起動入口は `./aidiy_tinybit` です（実機での利用可否は OS・機器によります）。

**初めての方へ**　[写真付きの日本語ガイド](./tinybit/_index.html)を開いてください。Windows では [かんたん起動.cmd](./tinybit/aidiy_tinybit/かんたん起動.cmd) をダブルクリックすると、接続確認と書き込みができます。カメラ付きの Tiny:bit Plus にも対応しています。

**パソコンで運転するとき**は「リモコン複合版」を書き込み、[aidiy_tinybit.cmd](./aidiy_tinybit.cmd) を開きます。[操作方法](./tinybit/aidiy_tinybit/_index.html#remote)と[プログラムの構成](./tinybit/aidiy_tinybit/remote/README.md)を参照してください。[男性音声での読み上げと短い音声ファイルの再生](./tinybit/aidiy_tinybit/_index.html#voice)にも対応しています。手動操作には Bluetooth を使います。[車載カメラ（Wi-Fi）と外部カメラの映像を切り替えられます](./tinybit/aidiy_tinybit/_index.html#camera)。[TB9 は起動時に車輪が回ります](./tinybit/aidiy_tinybit/_index.html#start)。最初は両輪を浮かせてください。車載カメラの映像を受信中は Bluetooth 未接続なら通常起動後に、Bluetooth 接続中なら操作が 5 秒途切れたときに自動で[顔追跡](./tinybit/aidiy_tinybit/_index.html#face)を行います。起動演出後の前進・左右の動作中は[黒い境界線](./tinybit/aidiy_tinybit/_index.html#edge)や[前方 2 cm 以内の物](./tinybit/aidiy_tinybit/_index.html#near)を検出して低速で短く後退します。2 cm は超音波センサーの公称測定範囲外です。転落や接触を防げる保証はありません。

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
3. **Car light** で色を変えて、車体が反応するか確認します。公式ガイドの写真では緑ですが、同梱した V2 版の現行実装では接続時に赤、切断時に青を指定しています。走行テストは車輪を浮かせた状態で始めてください。

[初回ガイド（英語）](./tinybit/1_デモ_bluetooth/First%20Trial.pdf)の 2～3 ページに接続時の表示、4～5 ページに操作画面があります。

## 3. PC・AiDiy からの制御を調べる

- [Bluetooth コマンドと端子の早見表](./tinybit/1_デモ_bluetooth/通信と端子.md)に、停止指令、センサーの受信例、実機で確認する項目をまとめています。
- [アプリ通信仕様書（PDF）](./tinybit/1_デモ_bluetooth/APP%20communication%20protocol.pdf)と[ハードウェア端子表（Excel）](./tinybit/0_hardware/Tinybit%20hardware%20interface%20manual.xls)はメーカーの原本です。

この章のコマンドはスマホ用の公式版が対象です。[AiDiy の複合版](./tinybit/aidiy_tinybit/remote/README.md)は独自の命令で通信します。

## 配布元と照合

`tinybit/` には [YahboomTechnology/Tiny-bit の配布版](https://github.com/YahboomTechnology/Tiny-bit/tree/f9555f37892237654233fb59cd7d75913d0b3871)から、元のファイル名を保ち、用途別に整理して必要な資料を抜粋しました。第三者の著作権表示と利用条件は配布元に従ってください。[Yahboom 公式教材（英語）](https://www.yahboom.net/study/Tiny_bit)と[本家ページ（中国語）](https://www.yahboom.com/study/Tiny:bit)にも各機能の解説があります。

V2 用ファイルの SHA-256 は `BAE5CA0DFCE3364835A6B96F5FA4357D6B24270C43858CA2ED7E5A3D5F9399DD` です。

Windows内蔵無線の [Wi-Fi Direct版 aidiy_piecar_wifi](./piecar_wifi/README.md) は別の実験機能です。Bluetooth版の `aidiy_piecar_bt` とは別に準備します。[aidiy_piecar_wifi.cmd](./aidiy_piecar_wifi.cmd) で Direct 版を起動します。
