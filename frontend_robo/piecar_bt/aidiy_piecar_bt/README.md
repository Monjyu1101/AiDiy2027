# PieCar for OSOYOO V4.0 の Model X ＋ PWM HAT V1.0 用

[リモコンの使い方をブラウザーで開く](./_index.html) ／ [パソコンと SD の準備](../_index.html)

## SD v4 の実機構成

車両ブート時に少し車輪が動きます。微動が止まってから接続してください。制御接続ごとに PWM HAT 15 番の超音波センサーが左、右、中央の順に動き、その後に SD 同梱の部品を読み込みます。カメラは固定です。首振りを止めるには `connect_sonar = false` にします。

**方向ボタンや走行キーを押すと、最後の車載画像を残して「操作中」と表示します。** 押している間は Bluetooth での画像取得を休みます。離すと車体に停止指令を送り、書き込み完了から約0.3秒後に取得を再開します。「映像を停止」を選んだ場合は「映像を再開」を押すまで停止したままです。走行中は車体と周囲を直接確認してください。

Wi-Fi や IP 設定は不要です。新しい Pi は最大160×100のカラーJPEGを Bluetooth LE で送ります。PCログの `camera live` に受信量、受信時間、更新間隔を記録します。PCの外部カメラは走行中も表示できます。通信断やセンサーによる停止は引き続き有効です。

## 組み立てと配線

車体の組み立てと Model X・PWM HAT の配線は、**[OSOYOO 公式の写真付き手順（V4.0 Lesson 1）](https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/)** で確認できます。`aidiy_piecar_bt` の接続前の写真下にある「組み立て・配線図（公式）」からも、同じページをブラウザーで開けます。

- ページ上部の **III. Hardware Installation** に車体の組み立て順、**IV. Circuit Connection** に配線図があります。特に、下段の Model X の取り付け向きは III の手順 4、PWM HAT との接続は IV の手順 3 で確認します。
- 通常走行の停止判定には、[5点ラインセンサー（Lesson 2）](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v4-0-car-lesson-2-line-tracking-python/) と [正面を向いた超音波センサー（Lesson 3）](https://osoyoo.com/2023/03/30/osoyoo-raspberry-pi-v4-0-car-lesson-3-obstacle-avoidance/) も必要です。[基板と電圧の確認事項](../../piecar/0_hardware/写真と基板の見分け方.md)を確認してから電源を入れてください。
- 起動用イメージには OS と制御プログラムが入っています。メーカーのサンプルを追加でインストールする必要はありません。

## 起動用イメージ

`~/.aidiy/bin/piecar_bt/piecar_bt.img` が Bluetooth 版の起動用です。Pi 3B/4B と V4.0 の車体・配線を照合してから使います。既定は起動時に車輪が回る実機設定です。模擬で使う場合は、書き込み後、電源投入前に `bootfs` の `piecar.toml` で `mode = "mock"` に変更します。

ボタンを押している間は車載画像の取得を休み、直前の画像に「操作中」と表示します。離すと取得を再開します。押下中の静止画では車体の移動を確認できないため、必要に応じて外部カメラを使います。走行時の出力は[PC側の速度設定](../../piecar/README.md#速度設定)から読み込みます。

## 画面なしで起動する

1. [Raspberry Pi 3 Model B](https://www.raspberrypi.com/products/raspberry-pi-3-model-b/) と [V4.0 の車体・配線・電圧](../../piecar/0_hardware/写真と基板の見分け方.md)を照合します。手や配線を離し、周囲を確認します。 Pi は内蔵 Bluetooth LE を使います。操作する PC にも Bluetooth LE が必要です。
2. 車体の広告名とWindowsの検索名は **AiDiy PieCar BT** です。[通信仕様](../../piecar/1_デモ_bluetooth/README.md) の必須機能が揃った車体を使います。起動イメージの作成・更新は `frontend_robo/piecar_bt` で `python _build.py` を実行します。カードの作成は次のいずれかで行います。**選択したカードのデータは消えます。** Windows が Linux 領域のフォーマットを求めた場合はキャンセルします。
   - Windows の `aidiy_piecar_bt` では右下の「SD書き込み」から[対象ドライブを選び、書き込みと照合](../../piecar/README.md#windows-での書き込み)を行います。
   - [Raspberry Pi Imager](https://www.raspberrypi.com/software/) でカスタムイメージと書き込み先の microSD を選び、OS カスタマイズをスキップして書き込み・検証します。
   - [Win32 Disk Imager 1.0](https://sourceforge.net/projects/win32diskimager/) では「Image File」に上記の起動用 `.img` を指定します。「Device」が対象の microSD であることを確認して「Write」を押し、完了後に「Verify Only」で照合します。「Read」はカードからファイルに読み出す操作です。
3. カードを Pi に入れて電源を入れます。初回は領域拡張があるため待ちます。実機版 v4 は **左回転 約80 ms → 停止 約150 ms → 右回転 約80 ms → 停止**を1回行います。**起動時の回転だけは、前方接近、全点黒、測定値なしでも行います。** 走行時のセンサー判定は有効です。初期化失敗や処理の遅れで中止した場合は再試行しません。待受開始時に対応する Pi の ACT ランプが短く3回点滅します。モニター・キーボード・Wi-Fi・SSH は不要です。
4. PC で `aidiy_piecar_bt` を起動します。未導入なら先に `frontend_robo` で `python _setup.py --target piecar-bt` を実行します。初回はほかの機器が先に接続しない場所で操作します。
5. **「Bluetooth で接続」→「AiDiy PieCar BT」** を選びます。初回は Windows の確認が出たら承認します。登録済みの PC でも同じ手順です。
6. 実機は「V4.0 実機」とセンサー値を確認し、画像が更新されている状態で低速で短く押して方向、解放で停止、切断を試します。「車体初期化失敗・模擬」と出たら、終了後に基板と配線を確認します。
7. 車輪と映像を停止し、モーター電源を個別に切れる場合は切ります。接続中に画面下の「Pi を終了」→「シャットダウン」を選択します。切断時点では終了処理中です。Pi の終了処理が完了し、ACT ランプの点滅が止まってから本体電源を切ります。

### 操作する PC を替える

Pi は待受専用で、接続を開始するのは PC です。**起動後に最初にペアリング済みの状態で接続した1台**が次の起動まで操作できます。待受に時間制限はありません。機器検索や過去のペアリング履歴だけでは選ばれません。切断すると停止し、同じ PC から再接続できます。

PC を替えるときは Pi を終了し、前の PC が自動接続しないようにしてから Pi の電源を入れ、使いたい PC から接続します。SD の書き直しは不要です。

### SDを書き直した後に接続できないとき

Windows に以前の登録が残ると、機器を選べても接続に失敗することがあります。車体の電源と距離を確認します。

1. リモコンの「PC環境」→「Bluetooth 設定」を開き、対象の **AiDiy PieCar BT** に古い登録が残っていれば、その1台だけを削除します。
2. 「デバイスの追加」→「Bluetooth」で **AiDiy PieCar BT** を選びます。候補に出なければ「すべてのデバイスを表示」を押します。リモコンからの初回認証が失敗した場合も、この方法で登録できます。
3. Windowsで追加が完了したら、リモコンの「PC環境」→「再確認」で登録を確認します。診断画面を閉じ、「Bluetooth で接続」から同じ車体を選びます。通信準備が時間切れになった場合は、登録を残してもう一度接続します。
4. 「接続済み · V4.0 実機」と距離・ラインの更新を確認します。「映像を停止中」はカメラの状態です。車載映像が必要なら「映像を再開」を押します。

### 「AiDiy PieCar BT」が選べないとき

Windows では `aidiy_piecar_bt --diagnostics` の `bluetooth_le` で PC 側だけを確認できます。車体に接続せずに実行できます。リモコンの起動時にも同じ確認を行います。

| 結果 | 対処 |
| --- | --- |
| `classic` / `no-central` | 今のアダプターは BLE 機器を検索できません。BLE のセントラル機能に対応する USB アダプターか PC を使います。 |
| `absent` / `off` | アダプターの接続または Windows の Bluetooth 設定を確認します。 |
| `ready` | PC が BLE 機器を検索できる状態です。初回は Windows で「AiDiy PieCar BT」を追加し、リモコンの「Bluetooth で接続」から選びます。 |
| `unknown` | 自動診断で判定できませんでした。Windows の設定と機器一覧で確認してください。 |

アダプターを交換したら「Bluetooth を再確認」を押します。検索中に `Starting Advertisement Watcher failed` が続くときは、いったんリモコンを閉じてから開き直します。

### 接続と起動のログ

1. リモコンの **「PC環境」** を開きます。Windows で未登録なら **「Bluetooth 設定」→「デバイスの追加」→「Bluetooth」** で **AiDiy PieCar BT** を選び、アプリに戻って「再確認」を押します。カードを書き直した後で古い登録が残っている場合は、その登録を削除して追加し直します。`--diagnostics` の `piecar_pairing` は Windows に同名の登録があるかを示します。機器一覧に名前が出るだけでは登録は完了していません。
2. リモコンで接続したら **「PC環境」→「Pi ログを取得」→「ログを保存」** を押します。操作中の PC だけが起動結果を読み取れます。Pi ログには SD v2 以降が必要です。
3. 接続できない場合も **「ログを保存」** で PC の記録を保存できます。自動保存先は `~/.aidiy/logs/piecar/PieCar-PC-*.log` です。時刻は UTC です。最後に成功した処理と最初のエラーを確認します。
4. **Pi の終了後**、カードの Windows から見える領域（bootfs）にある **`PIECAR.LOG`** をコピーします。Pi の再起動で更新されます。時刻は起動後の秒数です。最初の案内文だけなら、ログの出力まで進まなかったか、カードに書き込めていません。

| 見る場所 | 記録 | 確認できること |
| --- | --- | --- |
| PC | `device_selected` → `gatt_connected` → `notifications_enabled` | 機器選択、BLE 接続、通知の準備までの進み具合 |
| PC | `write_hello authentication` / `hello_rejected` | 初回の送信で認証エラー、または書き込み失敗。Windows の登録と、先に接続した PC を確認 |
| PC | `hello_accepted` → `hello_no_reply` | 書き込み成功後、Pi の接続応答を確認できなかった |
| Pi | `error sensor_init` / `error motor_init` | センサー初期化、またはモーター基板の初期化に失敗。例外名と電源・配線を確認 |
| Pi | `startup rotation_only` → `startup complete` | 起動確認の開始と停止。接続時の首振りは `sonar center_command_complete` を確認します |
| Pi | `bluetooth advertising` / `pairing waiting` | 機器名の送信開始、ペアリング待ち |
| Pi | `paired=0` / `first_pc_trusted` | まだ未登録、または操作する PC を決定済み |
| Pi | `rx hello_received` / `protocol V3` | 最初の通信を受信、または標準操作の接続確認完了 |

共通ログは bootfs の `ROBO.LOG` に 1 行 1 件の JSON で残ります。接続時に PC のローカル日時と時差を受け取り、接続前の起動秒にも日時を補います。[書式と読み方](../../protocol/機器間の状態共有とログ.md)を参照してください。

ログは端末内に保存します。Bluetooth アドレス、認証情報、画像は記録しません。`startup complete` は左右の駆動指示が完了したことを示します。車輪の回転を計測する機能はありません。

### 電源を入れてもタイヤが回らないとき

起動動作は Bluetooth 待受の前に1回だけです。まず「PC環境」→「Pi ログを取得」か、カードの `PIECAR.LOG` で確認します。リモコンの「前方距離」「ライン」は現在の値です。

- 「車体初期化失敗・模擬」なら、Pi を終了してから PWM HAT の取り付けと電源・配線を確認します。
- `startup disabled` なら `piecar.toml` の実機設定を確認します。`timing` は処理遅延、`interrupted` は中断です。`startup complete` で動かない場合は、電源を切ってモーター用電源や Model X の端子、PWM HAT の配線を確認します。
- 起動時の動作では距離やラインを判定しません。通常走行ではラインが `11111` なら全方向、距離が 2 cm 以下なら後退以外を停止します。
- 同じ起動中には繰り返しません。再度起動動作を確認するときは「Pi を終了」で OS の終了を待ってから電源を入れ直します。

### 実機への切り替え

Pi を終了してからカードを PC に戻し、`bootfs` の `piecar.toml` を UTF-8 で編集します。次の起動から有効です。書式が不正な場合は動作を開始しません。

| 設定 | 動作 |
| --- | --- |
| `mode = "mock"` | モーターとセンサーを模擬で試す場合に指定 |
| `mode = "sensors-v4"` | 正面固定の超音波と5点ラインセンサーのみ。モーターは模擬 |
| `mode = "drive-v4"` | 確認済みの Model X ＋ PWM HAT V1.0、実センサーとモーターを使用。実機版の初期設定 |
| `startup_motion = true` | `drive-v4` の場合のみ起動時に左右に短く回転。実機版で有効。**回転だけを止めるには `false`** |
| `connect_sonar = true` | 実機版の制御接続時に超音波センサーを左、右、中央へ動かします。起動時の微動とは独立して設定できます |
| `camera = true` | 実機版の初期設定。対応する CSI カメラを使わない場合は `false`。静止画は操作 PC の要求時だけ取得 |

### OS 入りイメージを作り直す場合

`frontend_robo/piecar_bt` で `python _build.py` を実行します。ソースと生成物に変更がなければ再利用します。Windows からは作成時だけ WSL を使用します。強制再作成は `python _build.py --replace`、全体照合だけなら `python _build.py --check` です。[ビルド要件・キャッシュ・出力ファイル](../../piecar/README.md#イメージの生成) を参照してください。

自動起動は `aidiy-piecar.service`、実行ファイルは `/opt/aidiy-piecar/` です。操作 PC と起動動作の実行済み情報は `/run/aidiy-piecar/` に置き、サービスの再起動では保持、Pi の再起動で解除します。ペアリング履歴は BlueZ が管理します。専用イメージでは対話式ユーザー作成と cloud-init を無効にし、OS のアカウントはロック状態を維持します。手動でログインして開発する場合は公式 OS と配布用ファイルを使います。

## 配布用FAT32イメージの作成

PC側の `frontend_robo/piecar_bt` で `python _build.py --fat32` を実行します。更新時は `--replace` を付けます。

成果物は `~/.aidiy/bin/piecar_bt/piecar-fat32.img`（64 MiB）のFAT32データ領域です。`PIECAR/` に診断、BLE手動操作、V4.0モーター・センサー処理、実行依存一覧、照合用マニフェストを収録します。生成後に内容を開き直して照合し、SHA-256を表示します。PCリモコンはリポジトリ内で `aidiy_piecar_bt` から起動します。

PC側のセットアップは公式写真を `.piecar/assets` に保存します。インストール後の待機画面ではローカル画像だけを読み、未配置時はイラストを表示します。外部カメラ待機画面は Tiny:bit と同じPC内蔵／USBカメラ画像を使用します。

## Pi側の依存と起動

以下は配布用 FAT32 を使って手動導入する場合の手順です。起動用 SD では実行不要です。

公式 Raspberry Pi OS 上で `PIECAR/` の中身を作業フォルダにコピーします。BLEを使う環境ではOS側のBlueZを稼働させ、対象HATの実機確認を行う場合は公式手順でI²Cを準備します。Pi側では次を実行します。

```sh
python3 -m venv --system-site-packages .venv
.venv/bin/python -m pip install -r requirements-runtime.txt
.venv/bin/python piecar_check.py
.venv/bin/python piecar_ble.py --pairing
```

続きは[写真付き導入・操作ガイド](./導入と操作.md)へ。走行は既定で模擬、GPIOは明示指定のときだけ使用します。イメージは起動用ではなく、公式OSも既存SDも書き換えません。

### 車載カメラの左右操作（任意）

[OSOYOO V4.0 Lesson 6](https://osoyoo.com/ja/2024/12/23/osoyoo-robot-car-v4-0-for-raspberry-pi-lesson-6-web-camera-controlled-iot-raspberry-pi-robot-car-python/) のカメラ用単軸サーボ（PWM HATの15番）専用です。Piを `--camera --camera-pan-us LEFT CENTER RIGHT --camera-pan-mount camera-only` 付きで起動します。大文字3項目は実機で可動範囲を確認したパルス幅（μs、1000〜2000の範囲内）に置き換えます。角度はソフトウェアで実測せず、初回は正面を基準とします。起動時に自動で首振りはしません。実機の初回確認は走行を無効にして行います。

公式カメラ構成では、同じサーボ台を使う超音波センサーを取り外します。この場合は `camera-only` のまま **走行を有効にしません**。超音波センサーを別の台に正面固定している場合に限り、`fixed-distance` と `--sensors osoyoo-v4` を組み合わせられます。カメラと超音波センサーの共回りは禁止です。サーボがない・構成が不明な場合は、方向操作のオプションを付けず `--camera` だけで使用します。

PiとPCを更新し、車載画像が表示されると左右の半透明ボタンが出ます。1押しで左・正面・右の隣の位置へ進み、その後の画像を表示します。外部カメラ、映像停止、切断、画像失効時には出ません。固定カメラでは左右操作のボタンを表示しません。上下・斜めには対応しません。

## Raspberry Pi OSの元イメージ

加工前の公式イメージ（`.img.xz`）は `~/.aidiy/chache/` に保存します。配布用の `~/.aidiy/bin/piecar_bt/` とは分け、展開や加工にはコピーを使います。

起動用 SD には [Raspberry Pi OS Lite 32-bit](https://www.raspberrypi.com/software/operating-systems/)（デスクトップなし）を採用しています。元のZero Wも視野に入れた選択です。使用機種とカメラ・制御ライブラリの組み合わせは、実機で別に確認します。ファイル名で版を区別し、公式ページのSHA-256と一致することを確認してから使用します。

### 公式ベースの扱い

[OSOYOO V4.0の初期導入手順](https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/) も Raspberry Pi 公式OSを案内しています。キャッシュ済みの `2026-12-18-raspios-trixie-armhf-lite.img.xz` は Raspberry Pi 公式配布物で、公開SHA-256に一致した未加工のベースです。キットの基板・サンプルとの動作は未確認です。現物の版を確認したうえで、メーカーがその版向けに指定するイメージがあれば、出所・OS版・対応機種を照合して採用を判断します。
