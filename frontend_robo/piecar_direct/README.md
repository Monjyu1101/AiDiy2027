# aidiy_piecar_direct（実験的機能）

WindowsとRaspberry Pi 3B/4Bを **Wi-Fi Direct (P2P)** で接続します。アプリはPCの通常Wi-Fi設定を変更しません。Piも会場のLANには接続しません。同時利用にはPC側の無線アダプターとドライバーが対応している必要があります。Pi 3Bでペアリング、IP取得、制御・映像の認証、車載映像の受信、再接続を確認しました。実センサーと走行は未確認です。

[実機テストの再開と接続の切り分け](./aidiy_piecar_direct/実機テスト再開.md)／[共通・メーカー資料](../piecar/README.md)／[Bluetooth版](../piecar_bt/README.md)

## 構成

- Windowsは、アプリで指定した名前のWi-Fi Direct機器が1台だけ見つかった場合に接続します。WinRTが返したローカル/リモートIPを照合し、ローカルソケットをP2P側IPに限定します。通常のLAN IPへのフォールバックはしません。
- Piは画像を要求ごとに撮らず、640×400・15fps設定のMJPEGを連続撮影し、最新の1枚を送ります。15fpsは実測値ではありません。映像と操作はTLSを使う別々の接続で、操作できるPCは1台です。
- アプリは画像を表示できた番号を定期操作通信に添えます。古い番号を繰り返しても有効期限は延びません。方向ボタンや矢印キーを押している間だけ走行し、離すと停止します。新版のPi側は約1秒ごとに受け取る走行オンの更新が無ければ約2秒以内に停止します。通常の通信確認や遅れたオンの更新で再発進しません。旧Pi側は短い既存指令のみです。操作の定期通信が約0.75秒途絶えた、最新映像が約1秒以上届かない、停止指示、センサー条件、切断などでPi側が停止します。再接続で自動発進しません。ソフトウェア上の目安であり、非常停止の代替ではありません。
- 既定は模擬モーター。実車起動時の自動回転はこの版にありません。実機を使う場合はV4 Model X + HAT V1.0と配線を照合し、車輪を浮かせて電源をすぐ切れる状態にしてください。

## 普段の使い方

車の電源を入れ、Windowsの「デバイスの追加」は閉じた状態で、**リモコンの「Wi‑Fi Direct で接続」を1回押します**。Windowsの確認が出た場合は「AiDiy PieCar Wi-Fi」を確認して承認します。Bluetooth版の「AiDiy PieCar BT」は別の機器です。登録済みの車体は登録を再利用します。再接続で自動発進しません。模擬モードは車載カメラを使えますが、実モーターを回さず、前方距離は「未取得」、ラインは「-----」です。

### 接続の流れ

1. PCが同名の機器を1台だけ検出します。初回はリモコンがWindowsに親機の交渉とプッシュボタン方式のペアリングを依頼します。Piは登録したPCだけを受け付けます。設定画面で先に追加しようとすると、PCが親機としてPiを招待し、応答待ちで時間切れになることがあります。
2. Piがグループオーナー、PCが参加側になります。PiはP2P専用のIPとDHCPを準備します。PCはWindowsから返った両端のIPを照合し、P2P側から車体の `172.31.250.1:18473` に接続します。
3. 制御用TLSで車体証明書を検証し、専用トークンで認証します。車体アプリの更新予約がある場合はこの段階で照合し、車体が受信を要求したときだけ送ります。更新の準備中は停止を維持します。
4. 車体からセッションID、走行モード、対応機能が返ります。映像は別のTLS接続を使い、同じトークンとセッションIDで制御側に関連付けます。新しい車体アプリは、起動とセンサー応答を検査し、PCが新しい車載映像を表示して応答すると確定します。
5. PCは表示済みの画像番号を約150ミリ秒ごとに返し、車体はセンサー値、走行状態、停止理由を返します。通信が途絶えると停止します。待ち受け準備中のエラーだけを再試行し、証明書やトークンの不一致では中止します。

### センサーと手動走行

実車のセンサー・車輪の配線と操作は[BT版のV4.0構成](../piecar_bt/aidiy_piecar_bt/README.md#組み立てと配線)と共通です。実車を選んだ場合も初回起動、接続、更新、再接続で車輪を回しません。センサーやモーターの初期化が失敗した場合は走行を開始しません。

| リモコンの表示 | 見方 |
| --- | --- |
| 前方距離 | 超音波による距離をcmで表示します。未取得の場合は障害物の有無を判定できません。 |
| ライン | 進行方向に向かって左から5点です。1は黒、0は白、ハイフンは未取得です。 |
| 走行応答 | 車体が受理した方向または停止を表示します。車輪の実回転は測定していません。 |
| Mbps・fps | 車載映像のJPEG本体の受信量と受信枚数を約1秒ごとに集計します。通信の最大速度や画面の描画枚数は測定していません。 |

前進・後退・左折・右折は矢印キーまたは W・S・A・D、左回転・右回転は Q・E です。押したときに方向と速度を送り、長押し中は約1秒ごとにオンを更新し、離したら直ちに停止指令を送ります。停止ボタンと Esc も使えます。

例として前進を押し続けた場合は `GA25# → R# → R# → stop` です。Pi側のBT版と共通の制御では、最後の走行オンから1.95秒で期限が切れ、約20ミリ秒周期で停止判定します。センサーや映像の通信では走行期限を延長しません。操作通信の途絶、映像の停止、全点黒、前方2cm以内（後退を除く）では早く止まることがあります。停止後の遅延したオン更新で再発進しません。周囲を確認し、一度指を離してから押し直してください。

「外部カメラ」タブではPCのカメラで第三者視点を表示し、車載映像を小窓に残します。マイクは使いません。機器を選び直すといったん停止し、外部カメラと車載カメラの両方から新しい映像が届くまで走行できません。「車載カメラ」へ戻すと外部カメラを解放します。外部カメラがなくても車載カメラだけで操作できます。

低速・中速・高速は[PCの共通設定](../piecar/README.md#速度設定)から接続時に読み直します。車体が数値指定に対応する場合は2桁のPWM出力率を送ります。

## 専用SDの初回設定

**「消去して初回設定まで行う」で完了した場合は手順4へ進みます。** イメージだけを転送した場合は手順1～3も必要です。設定済みカードは[更新手順](#設定済みカードの更新)へ進みます。通常のRaspberry Pi OSとして使うカードには適用しないでください。

1. Windowsで `aidiy_piecar_direct` を一度開き、接続設定のJSONを自動作成します。新しいカードへ[SD書き込み](#sd書き込み)を行い、`bootfs` が表示されるまで待ちます。Windowsのフォーマット要求はキャンセルします。
2. `frontend_robo/piecar_direct` から、下記の例の `E` を確認したドライブ文字、`JP` を使用地の国コードに合わせて実行します。OpenSSL が必要です。WindowsではGit付属のものも利用できます。

   ```powershell
   python sd/prepare_card.py --drive-letter E --country JP --channel 11
   ```

   既定は模擬モーターです。V4 Model X + HAT V1.0の配線と停止動作を確認済みで、初回から実車制御を有効にする場合だけ末尾に `--drive` を付けます。
3. このPCの無線識別子を登録し、車体固有の証明書・専用トークンを作成します。PCには車体の公開証明書とトークンを置きます。更新署名用の秘密鍵はPC内で管理し、車体には検証用の公開鍵を渡します。既にPCに認証情報があり、新しいカードへ切り替える場合だけ `--archive-existing` を付けます。リモコンの初回設定と同様、旧設定は `~/.aidiy/frontend_robo/piecar_direct_history/` 以下の日時フォルダに退避します。初回起動までは起動領域にも車体の秘密鍵とトークンがあるため、カードを共有しないでください。
4. 安全に取り外し、電源を切った車体に挿して起動します。初回の処理でPiの専用領域へ設定を移し、起動領域から秘密鍵とトークンのファイルを削除して1回再起動します。専用の無線待ち受けと自動起動を有効にします。SSHやログイン用パスワードの設定は行いません。
5. 「デバイスの追加」は閉じたまま、リモコンの「Wi‑Fi Direct で接続」を押し、[接続テスト](./aidiy_piecar_direct/実機テスト再開.md)へ進みます。

## 設定済みカードの更新

Piを安全に終了し、電源を切ってからSDをこのPCに戻します。ドライブ文字を確認し、このフォルダで実行します。

```powershell
python sd/prepare_card.py --drive-letter E --update-connection
```

Pi 3Bと同時に1チャンネルしか使えないPCでは、通常Wi-Fiの2.4GHz側に合わせると安定することがあります。例として11chに合わせる場合は末尾に `--channel 11` を付けます。選べるのは1、6、11です。初回設定で省略するとチャンネルは自動、更新時の省略では既存値を維持します。PCの無線プロファイルは変更しません。

初回設定の記録、公開証明書、カードの種類、起動設定が一致した場合だけ、新しいプログラムと案内を配置します。起動中のPiには適用しません。カードを安全に取り外して車体に戻すと、次回の起動時に内容を検証・反映し、1回再起動します。無線の登録、車体の秘密鍵、専用トークンを維持します。走行モードは省略時に維持し、実車への変更時だけ `--drive`、模擬に戻す場合だけ `--mock` を付けます。更新の結果は `bootfs/PIECAR.LOG` で確認できます。

## 接続時の車体アプリ更新

受信機能とPCの更新用公開鍵がない旧カードには、上の「設定済みカードの更新」が最初に1回必要です。カード全体の再作成は不要です。この版で初回設定したカードには受信機能が入ります。

### 標準の液晶モニター

[DIANN 1.54型 ST7789V の配線図と表示内容](../piecar/0_hardware/DIANN_ST7789.md)は BT 版と共通です。専用イメージに入れるのは固定の液晶ドライバーと受信機能です。**表示プログラムは PC から接続時に送ります。**

1. 初回設定・カード更新時に PC で [BT 版と共通の表示プログラム](../piecar/raspi/piecar_monitor.py) と [車載アプリ](./raspi/direct_app.py) を 1 ファイルにまとめ、対象車体用に署名します。標準版を PC の `~/.aidiy/frontend_robo/piecar-direct-monitor.json` に保存します。
2. 認証後、Pi が転送を要求すると PC が送信します。初回は停止中に試用し、PC が車載映像の表示を確認すると確定します。同じ内容の再接続では転送を省略します。PC には「車体アプリ更新済み」または「車体アプリ一致」と表示します。液晶自体には応答線がないため点灯の確認はできません。
3. Pi 上の表示プログラムが距離、ライン 5 点、駆動方向、PWM 指令値から描画内容を作ります。固定側が座標・文字・命令数を検査し、専用スレッドで液晶に書き込みます。液晶用の映像や数値の連続送信はありません。切断時は古い表示を消します。

旧カードでは固定ドライバーも必要です。この版でカード更新すると、変更のない旧版の `config.txt` では SPI0 も有効にします。独自設定がある場合はそのまま残すので、`dtparam=spi=on` と CE0 の空きを確認してください。以前の手動更新版がある場合は自動で上書きしません。下の手順で表示を含む新しい版を用意します。

### 表示や車載アプリを変更する場合

1. PC の表示プログラムまたは [raspi/direct_app.py](./raspi/direct_app.py) を調整し、テストで動作を確認します。ソースを編集しただけでは送信されません。
2. `frontend_robo/piecar_direct` で `node aidiy_piecar_direct/remote/program.cjs --stage` を実行します。登録中の車体に対する署名済みのファイルをPCに準備します。接続前に取り消す場合は `--cancel` を使います。
3. リモコンで接続します。同じ内容の場合は転送を省略します。新しい版は停止中に試用し、画面下に「車体アプリ更新済み」と版の識別子が出てから手動操作できます。起動失敗や表示確認前の切断では以前の確定版が残ります。実行中にアプリが異常終了した場合は停止・切断し、次の接続で以前の版を使います。
4. 「更新保留」になった版を修正・再送する場合は改めて `--stage` を実行します。以前の動作に戻したい場合も、正常なソースを確認して新しい版として準備します。PCで送信予約を取り消しても車体の確定版は変わりません。

手動の送信予約を標準版より優先します。`--cancel` は両方の送信予約を取り消します。車体アプリはセンサー値と現在の方向を受け取り、追加で禁止する方向、PWM出力上限、短い表示メッセージを返します。液晶を使うときは PWM 指令値と動作モードも受け取り、描画する矩形と文字を返します。起動時にカメラのfpsとJPEG品質を指定できます。発進、方向指令、オンの更新、停止判定、GPIO・無線・認証の設定、実車への切り替えは対象外です。更新ファイルは表示プログラムを含めてUTF-8で32 KiBまでです。Pi側で車体証明書・版番号・ファイルのSHA-256に対する署名を検証します。

PCの `~/.aidiy/frontend_robo/piecar-direct-signing.pem` は更新専用の秘密鍵です。SDにコピーしたり、配布・共有したりしないでください。車体に登録済みの更新用公開鍵と異なる場合、設定済みカードの更新も中止します。

## Pi（初回設定と試験）

以下はモニターとキーボードを使って手動で準備する場合の手順です。上記の専用SD設定を済ませた車体では省略します。

`piecar_direct.img` を使う場合は、初回はモニターとキーボードをつないで Raspberry Pi OS の初期設定を済ませます。プログラムは `/opt/aidiy/piecar-direct/` にあり、再コピーは不要です。下記の `raspi/` はこのディレクトリに読み替えます。認証ファイルは `/etc/aidiy/piecar-direct/` に置きます。

1. OSがP2Pをサポートする `wpa_supplicant` を使用し、Wi-Fiの国設定、`wpa_cli`、`iw`、`ip`、`dnsmasq`、Python、`rpicam-vid` を確認します。無線構成は変更前に確認し、既存OSの常駐サービスやWi-Fi設定を自動で変更しません。Pi上で既存のBluetooth版を同時起動しないでください。
2. PiのP2P機器名を、Windowsのプロファイルに記載するものと一致させます。対象PCの **P2P側** MACを確認して `sh raspi/pair-p2p.sh wlan0 <PCのP2P側MAC>` を実行。Windowsのリモコンから接続し、OSの確認に従います。このスクリプトは指定した1台のみをPBCで一時承認します。PBC非対応やMAC変化、PiがGOになれない場合は設定を見直します。接続後 `iw dev` で `type P2P-GO` のインターフェース名を確認します。通常の `type AP` は対象外です。
3. TLS鍵・証明書・専用トークンはリポジトリ外に保管します。Pi専用の自己署名証明書を使う場合、証明書には `DNS:aidiy-piecar` を設定します。トークンは `secrets.token_urlsafe(32)` などで生成し、画面に表示せず専用ファイルに保存します。Piの公開証明書と同じトークンを[Windowsの設定フォルダ](#windows)へ安全にコピーします。TLS秘密鍵はPiから持ち出しません。
4. 配布用FAT32の PIECAR-DIRECT 内の全ファイルをPiの専用フォルダにコピーした場合は、以下のコマンドから `raspi/` を外します。ソース配置の場合は `frontend_robo/piecar` と `frontend_robo/piecar_direct` を兄弟フォルダとして配置し、`piecar_direct` で次を実行します。

   ```sh
   sudo python3 raspi/start-direct.py --radio wlan0 --cert /path/to/cert.pem --key /path/to/key.pem --token-file /path/to/token.txt
   ```

   これは従来の `direct-ip.sh` と `serve.py` を**まとめて起動する**コマンドです。これらを別途実行しないでください。P2P側だけにプライベートIPv4とDHCPを設定し、既定ゲートウェイ・DNS・インターネット共有は配布しません。通常のAPは使いません。既存サブネットと競合する場合は作業を中断します。PiではPieCar専用のP2Pグループを使い、同じ無線で他のP2P機器を併用しないでください。グループ名が `p2p-wlan0-*` でなければ `--group-interface 実際の名称` を指定します。切断でグループが消えた場合は、操作サーバーを終了してからIP・DHCPを片付け、待機に戻ります。既定は模擬で、`--no-camera` は模擬診断専用です。

### 車の電源投入と同時に待機する

`piecar_direct.img` には、模擬モードの `aidiy-piecar-direct.service` が無効状態で入っています。初回ペアリング、認証情報の配置、手動での模擬起動を確認してから、手動起動を止めて `sudo systemctl enable --now aidiy-piecar-direct.service` で有効にします。ドライブ用のライブラリもサービスから参照できます。

既存のOSへ手動で導入する場合は、上記コマンドの模擬起動を確認してから、Piのsystemdに登録できます。以下は専用フォルダが `/opt/aidiy/piecar-direct`、認証ファイルが `/etc/aidiy/piecar-direct` にある場合の例です（配布物を平置きした場合）。認証ファイルはローカル管理者だけが読めるようにします。実機のwpa_supplicantサービス名と無線インターフェース名に合わせ、既存サービスは変更しません。

```ini
# /etc/systemd/system/aidiy-piecar-direct.service
[Unit]
Description=AiDiy PieCar Wi-Fi Direct
After=wpa_supplicant.service

[Service]
ExecStart=/usr/bin/python3 /opt/aidiy/piecar-direct/start-direct.py --radio wlan0 --cert /etc/aidiy/piecar-direct/cert.pem --key /etc/aidiy/piecar-direct/key.pem --token-file /etc/aidiy/piecar-direct/token.txt
KillMode=mixed
TimeoutStopSec=12

[Install]
WantedBy=multi-user.target
```

保存後、Piで `sudo systemctl daemon-reload`、`sudo systemctl enable --now aidiy-piecar-direct`。確認は `systemctl status aidiy-piecar-direct`。既存の手動起動を止めてから行います。例は無人で車輪を動かさない模擬設定です。実車モードは映像と停止を車輪を浮かせて確認した後、必要な運用時だけ `--drive` を明示してください。Windows・Piの登録済みペア情報をOSが再利用できることが前提です。

## Windows

`frontend_robo` で `python _setup.py --target piecar-direct`、またはこのフォルダで `python _setup.py` を実行します。BTのセットアップなしで専用Electron・Python・ランチャーを準備します。セットアップ後は `aidiy_piecar_direct` と `aidiy_piecar.cmd` のどちらでも Direct 版が起動します。リポジトリから直接起動する場合も、`frontend_robo` の [aidiy_piecar_direct.cmd](../aidiy_piecar_direct.cmd) と [aidiy_piecar.cmd](../aidiy_piecar.cmd) のどちらでも同じです。Bluetooth 版を起動する場合は `aidiy_piecar_bt` を使います。

初回起動時に `%USERPROFILE%\.aidiy\frontend_robo\piecar_direct.json` を自動作成します。既存の設定は上書きしません。接続時にも設定を読み直し、ファイルがなければ作成します。旧配置の `%USERPROFILE%\.aidiy\piecar_direct.json` だけがある場合は、機器名・接続先・認証ファイルの参照先を引き継ぎます。

初期設定では次の2ファイルをJSONと同じフォルダに置きます。Piの機器名が下記の `name` と異なる場合は、Windowsで登録した名前に合わせてください。

| Pi 側のファイル | Windows 側のファイル名 |
| --- | --- |
| `/etc/aidiy/piecar-direct/cert.pem` | `piecar-direct-cert.pem` |
| `/etc/aidiy/piecar-direct/token.txt` | `piecar-direct-token.txt` |

JSONには接続先とファイル名だけを記録します。相対パスはJSONのあるフォルダが基準です。

    {
      "name": "AiDiy PieCar Wi-Fi",
      "address": "172.31.250.1",
      "port": 18473,
      "certificate": "piecar-direct-cert.pem",
      "tokenFile": "piecar-direct-token.txt"
    }

Windowsの元のインターネット接続を維持した状態で `aidiy_piecar_direct` の「接続」を押します。初回だけWindows標準のペアリング確認が必要です。登録済みなら再ペアリングしません。登録やペアリングが見つからない、同名機器が複数、証明書が一致しない場合は接続を中断します。証明書やトークンの確認を省略するモードはありません。動かす前に映像、距離・ライン、停止を確認します。実機合格条件は、クラウドAIの応答と車載映像の同時利用、低速で押下・保持・解放、映像側だけ/操作側だけの切断、再接続時に車体が動かないことです。

## 確認コマンド

`piecar_direct` で `python -m unittest discover -s tests` と `node --test tests/transport.test.cjs`。一時証明書を使った模擬PiのTLSを、Node本体からも接続して検証します。これらはWi-Fi Directの無線交渉、Windowsドライバー、実カメラ、実車、顧客ネットワーク同時接続を検証しません。

参考：[Microsoft WiFiDirectDevice](https://learn.microsoft.com/en-us/uwp/api/windows.devices.wifidirect.wifidirectdevice)／[wpa_supplicant P2P](https://w1.fi/wpa_supplicant/devel/p2p.html)／[Raspberry Pi カメラ](https://www.raspberrypi.com/documentation/accessories/camera-software.html)。

### SD書き込み

Windows では車体と切断し、右下の「SD書き込み」でドライブ文字・機器名・容量を照合します。イメージは `piecar_direct.img` 固定です。「書き込む」の後に方法を選び、管理者確認を承認します。**どちらもカード全体を消去し、車体の秘密鍵と無線登録も失われます。** [共通の注意事項](../piecar/README.md#起動用sdの作成)も確認してください。

- **消去して初回設定まで行う** は日本（JP）・11ch用です。「模擬・走行なし」か「実車・センサーと手動走行」を選びます。OpenSSL が必要です。読み戻し後、同じカードの `bootfs` を再確認し、以前のPC認証情報を退避して新しいカードに切り替えます。「初回設定済み」と選んだモードを確認してください。
- **消去してイメージのみ書き込む** は国・チャンネル・走行モードを手動指定する場合に使います。この状態では車体のDirect待ち受けは始まりません。起動前に[専用SDの初回設定](#専用sdの初回設定)を実行します。

「イメージ照合済み。初回設定は未確認」と出たら再消去せず、対象カードの `bootfs` を確認します。`AIDIYDIR` が無ければ手順2から手動設定できます。すでに存在する場合は起動や上書きをせず、`cmdline.txt` の初回設定指定、`FILES.SHA` とPC側の証明書・トークンの一致を確認します。認証情報の中身を画面やログに出さないでください。

## 独立した準備・生成・片付け

| 操作 | このフォルダから | frontend_robo から |
| --- | --- | --- |
| 準備 | `python _setup.py` | `python _setup.py --target piecar-direct` |
| build | `python _build.py` | `python _build.py --target piecar-direct` |
| cleanup | `python _cleanup.py` | `python _cleanup.py --target piecar-direct` |

起動用の生成先は `~/.aidiy/bin/piecar_direct/piecar_direct.img` です。既存ファイルは照合し、更新するときは `--replace`（上位では `--replace-piecar-direct`）を指定します。配布用の64 MiB FAT32 `piecar-direct-fat32.img` は `python _build.py --fat32` で別途作成します。BTの配布物、専用環境、認証ファイルは変更しません。
