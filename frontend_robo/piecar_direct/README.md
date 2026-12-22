# aidiy_piecar_direct（実験的機能）

WindowsとRaspberry Pi 3B/4Bを **Wi-Fi Direct (P2P)** で接続します。PCの通常Wi-Fiの設定を変更せず、Piも会場のLANには接続しません。同時利用にはPC側の無線アダプターとドライバーが対応している必要があります。Windowsでの実機ペアリングとIP取得は確認済みです。車載映像・センサーの受信と実車の走行は引き続き検証が必要です。

[実機テストの再開と接続の切り分け](./aidiy_piecar_direct/実機テスト再開.md)／[共通・メーカー資料](../piecar/README.md)／[Bluetooth版](../piecar_bt/README.md)

## 構成

- Windowsは、アプリで指定した名前のWi-Fi Direct機器が1台だけ見つかった場合に接続します。WinRTが返したローカル/リモートIPを照合し、ローカルソケットをP2P側IPに限定します。通常のLAN IPへのフォールバックはしません。
- Piは画像を要求ごとに撮らず、640×400・15fps設定のMJPEGを連続撮影し、最新の1枚を送ります。15fpsは実測値ではありません。映像と操作はTLSを使う別々の接続で、操作できるPCは1台です。
- アプリは画像を表示できた番号を定期操作通信に添えます。古い番号を繰り返しても有効期限は延びません。方向ボタンや矢印キーを押している間だけ走行し、離すと停止します。新版のPi側は約1秒ごとに受け取る走行オンの更新が無ければ約2秒以内に停止します。通常の通信確認や遅れたオンの更新で再発進しません。旧Pi側は短い既存指令のみです。操作の定期通信が約0.75秒途絶えた、最新映像が約1秒以上届かない、停止指示、センサー条件、切断などでPi側が停止します。再接続で自動発進しません。ソフトウェア上の目安であり、非常停止の代替ではありません。
- 既定は模擬モーター。実車起動時の自動回転はこの版にありません。実機を使う場合はV4 Model X + HAT V1.0と配線を照合し、車輪を浮かせて電源をすぐ切れる状態にしてください。

## 普段の使い方

初回設定後は、**車の電源を入れて、Windowsの「接続」を1回押す**運用です。Pi側で起動サービスを使うと、車の電源投入後に接続待機へ入り、P2Pグループ成立後に専用IP・DHCP・アプリの順に自動起動します。Windowsは登録済みの1台を再利用し、Pi側の起動が少し遅れても通信準備を待ちます。ペアリングのやり直し、トークンの手入力は通常不要です。切断時は停止し、再接続しても発進しません。

「外部カメラ」タブではPCのカメラで第三者視点を表示し、車載映像を小窓に残します。マイクは使いません。機器を選び直すといったん停止し、外部カメラと車載カメラの両方から新しい映像が届くまで走行できません。「車載カメラ」へ戻すと外部カメラを解放します。外部カメラがなくても車載カメラだけで操作できます。

低速・中速・高速は[PCの共通設定](../piecar/README.md#速度設定)から接続時に読み直します。車体が数値指定に対応する場合は2桁のPWM出力率を送ります。

## 専用SDの初回設定

Windowsで作成した専用カードを画面なしで起動する手順です。**既に設定済みのカードは下の更新手順へ進みます。** 通常のRaspberry Pi OSとして使うカードには適用しないでください。

1. Windowsで `aidiy_piecar_direct` を一度開き、接続設定のJSONを自動作成します。新しいカードへ[SD書き込み](#sd書き込み)を行い、`bootfs` が表示されるまで待ちます。Windowsのフォーマット要求はキャンセルします。
2. `frontend_robo/piecar_direct` から、下記の例の `E` を確認したドライブ文字、`JP` を使用地の国コードに合わせて実行します。OpenSSL が必要です。WindowsではGit付属のものも利用できます。

   ```powershell
   python sd/prepare_card.py --drive-letter E --country JP
   ```

   既定は模擬モーターです。V4 Model X + HAT V1.0の配線と停止動作を確認済みで、初回から実車制御を有効にする場合だけ末尾に `--drive` を付けます。設定後の更新ではモードを変更しません。
3. このPCの無線識別子を登録し、車体固有の証明書・専用トークンを作成します。PCには公開証明書とトークンだけを置きます。既存の認証情報は上書きしません。初回起動まではカードの起動領域にも秘密鍵とトークンがあるため、カードを共有しないでください。
4. 安全に取り外し、電源を切った車体に挿して起動します。初回の処理でPiの専用領域へ設定を移し、起動領域から秘密鍵とトークンのファイルを削除して1回再起動します。専用の無線待ち受けと自動起動を有効にします。SSHやログイン用パスワードの設定は行いません。
5. アプリで「接続」を押し、Windowsの初回確認が表示されたら承認します。初回の確認が出ない場合は、Windowsの「デバイスの追加」で対象の「AiDiy PieCar Wi-Fi」を登録してから、[接続テスト](./aidiy_piecar_direct/実機テスト再開.md)へ進みます。

## 設定済みカードの更新

Piを安全に終了し、電源を切ってからSDをこのPCに戻します。ドライブ文字を確認し、このフォルダで実行します。

```powershell
python sd/prepare_card.py --drive-letter E --update-connection
```

初回設定の記録、公開証明書、カードの種類、起動設定が一致した場合だけ、新しいプログラムと案内を配置します。起動中のPiには適用しません。カードを安全に取り外して車体に戻すと、次回の起動時に内容を検証・反映し、1回再起動します。無線の登録、車体の秘密鍵、専用トークン、実車・模擬の設定は維持します。更新の結果は `bootfs/PIECAR.LOG` で確認できます。

## Pi（初回設定と試験）

以下はモニターとキーボードを使って手動で準備する場合の手順です。上記の専用SD設定を済ませた車体では省略します。

`piecar_direct.img` を使う場合は、初回はモニターとキーボードをつないで Raspberry Pi OS の初期設定を済ませます。プログラムは `/opt/aidiy/piecar-direct/` にあり、再コピーは不要です。下記の `raspi/` はこのディレクトリに読み替えます。認証ファイルは `/etc/aidiy/piecar-direct/` に置きます。

1. OSがP2Pをサポートする `wpa_supplicant` を使用し、Wi-Fiの国設定、`wpa_cli`、`iw`、`ip`、`dnsmasq`、Python、`rpicam-vid` を確認します。無線構成は変更前に確認し、既存OSの常駐サービスやWi-Fi設定を自動で変更しません。Pi上で既存のBluetooth版を同時起動しないでください。
2. PiのP2P機器名を、Windowsのプロファイルに記載するものと一致させます。対象PCの **P2P側** MACを確認して `sh raspi/pair-p2p.sh wlan0 <PCのP2P側MAC>` を実行。Windowsの機器追加で対象機器を選び、OSの確認に従います。このスクリプトは指定した1台のみをPBCで一時承認します。PBC非対応やMAC変化、PiがGOになれない場合は設定を見直します。接続後 `iw dev` で `type P2P-GO` のインターフェース名を確認します。通常の `type AP` は対象外です。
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

Windows では車体と切断し、右下の「SD書き込み」で対象ドライブを選びます。イメージは `piecar_direct.img` 固定です。ドライブ文字・機器名・容量を照合し、「書き込む」→「消去して書き込む」を選んで管理者確認を承認します。**カード全体のデータが消えます。車体の秘密鍵と無線登録も失われます。** 読み戻し照合が完了したら[専用SDの初回設定](#専用sdの初回設定)へ進みます。[共通手順と注意事項](../piecar/README.md#起動用sdの作成) も参照してください。

## 独立した準備・生成・片付け

| 操作 | このフォルダから | frontend_robo から |
| --- | --- | --- |
| 準備 | `python _setup.py` | `python _setup.py --target piecar-direct` |
| build | `python _build.py` | `python _build.py --target piecar-direct` |
| cleanup | `python _cleanup.py` | `python _cleanup.py --target piecar-direct` |

起動用の生成先は `~/.aidiy/bin/piecar_direct/piecar_direct.img` です。既存ファイルは照合し、更新するときは `--replace`（上位では `--replace-piecar-direct`）を指定します。配布用の64 MiB FAT32 `piecar-direct-fat32.img` は `python _build.py --fat32` で別途作成します。BTの配布物、専用環境、認証ファイルは変更しません。
