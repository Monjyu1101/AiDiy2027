# aidiy_piecar_direct（実験的機能）

Windowsの内蔵無線とPiを **Wi-Fi Direct (P2P)** で接続し、既存の `aidiy_piecar_bt`（Bluetooth版）と別で動かします。会場のWi-FiにPiを参加させず、PCのSSIDをPieCar用の普通のAPへ切り替えません。USBドングルは前提にしません。PC側のインターネットは既存の接続を使います。内蔵アダプターの同時接続対応、Windows/Piの初回ペアリング・再接続、フレームレートはいずれも実機未確認です。

[共通・メーカー資料](../piecar/README.md)／[Bluetooth版](../piecar_bt/README.md)

## 構成

- WindowsはOSで登録したWi-Fi Direct機器から、アプリで指定した名前の1台に接続します。WinRTが返したローカル/リモートIPを照合し、ローカルソケットをP2P側IPに限定します。通常のLAN IPへのフォールバックはしません。
- Piは画像を要求ごとに撮らず、640×400・15fps設定のMJPEGを連続撮影し、最新の1枚を送ります。15fpsは実測値ではありません。映像と操作はTLSを使う別々の接続で、操作できるPCは1台です。
- アプリは画像を表示できた番号を定期操作通信に添えます。古い番号を繰り返しても有効期限は延びません。方向ボタンや矢印キーを押している間だけ走行し、離すと停止します。新版のPi側は約1秒ごとに受け取る走行オンの更新が無ければ約2秒以内に停止します。通常の通信確認や遅れたオンの更新で再発進しません。旧Pi側は短い既存指令のみです。操作の定期通信が約0.75秒途絶えた、最新映像が約1秒以上届かない、停止指示、センサー条件、切断などでPi側が停止します。再接続で自動発進しません。ソフトウェア上の目安であり、非常停止の代替ではありません。
- 既定は模擬モーター。実車起動時の自動回転はこの版にありません。実機を使う場合はV4 Model X + HAT V1.0と配線を照合し、車輪を浮かせて電源をすぐ切れる状態にしてください。SD v4の標準起動処理はこの新コマンドに切り替えていません。

## 普段の使い方

初回設定後は、**車の電源を入れて、Windowsの「接続」を1回押す**運用です。Pi側で起動サービスを使うと、車の電源投入後に接続待機へ入り、P2Pグループ成立後に専用IP・DHCP・アプリの順に自動起動します。Windowsは登録済みの1台を再利用し、Pi側の起動が少し遅れても通信準備を待ちます。ペアリングのやり直し、トークンの手入力は通常不要です。切断時は停止し、再接続しても発進しません。

## Pi（初回設定と試験）

1. OSがP2Pをサポートする `wpa_supplicant` を使用し、Wi-Fiの国設定、`wpa_cli`、`iw`、`ip`、`dnsmasq`、Python、`rpicam-vid` を確認します。無線構成は変更前に確認し、既存OSの常駐サービスやWi-Fi設定を自動で変更しません。Pi上で既存のBluetooth版を同時起動しないでください。
2. PiのP2P機器名を、Windowsのプロファイルに記載するものと一致させます。対象PCの **P2P側** MACを確認して `sh raspi/pair-p2p.sh wlan0 <PCのP2P側MAC>` を実行。Windowsの機器追加で対象機器を選び、OSの確認に従います。このスクリプトは指定した1台のみをPBCで一時承認します。PBC非対応やMAC変化、PiがGOになれない場合は設定を見直します。接続後 `iw dev` で `type P2P-GO` のインターフェース名を確認します。通常の `type AP` は対象外です。
3. TLS鍵・証明書・専用トークンはリポジトリ外に保管します。Pi専用の自己署名証明書を使う場合、証明書には `DNS:aidiy-piecar` を設定し、公開証明書だけをWindowsへ安全にコピーします。トークンは `python3 -c "import secrets; print(secrets.token_urlsafe(32))"` などで生成してPi/PCの専用ファイルに保存します（ログや共有ファイル、引数、Gitに入れない）。TLS秘密鍵はPi外へコピーしません。
4. 配布用FAT32の PIECAR-DIRECT 内の全ファイルをPiの専用フォルダにコピーした場合は、以下のコマンドから `raspi/` を外します。ソース配置の場合は `frontend_robo/piecar` と `frontend_robo/piecar_direct` を兄弟フォルダとして配置し、`piecar_direct` で次を実行します。

   ```sh
   sudo python3 raspi/start-direct.py --radio wlan0 --cert /path/to/cert.pem --key /path/to/key.pem --token-file /path/to/token.txt
   ```

   これは従来の `direct-ip.sh` と `serve.py` を**まとめて起動する**コマンドです。これらを別途実行しないでください。P2P側だけにプライベートIPv4とDHCPを設定し、既定ゲートウェイ・DNS・インターネット共有は配布しません。通常のAPは使いません。既存サブネットと競合する場合は作業を中断します。PiではPieCar専用のP2Pグループを使い、同じ無線で他のP2P機器を併用しないでください。グループ名が `p2p-wlan0-*` でなければ `--group-interface 実際の名称` を指定します。切断でグループが消えた場合は、操作サーバーを終了してからIP・DHCPを片付け、待機に戻ります。既定は模擬で、`--no-camera` は模擬診断専用です。

### 車の電源投入と同時に待機する

上記コマンドの模擬起動を確認してから、Piのsystemdに登録できます。以下は専用フォルダが `/opt/aidiy/piecar-direct`、認証ファイルが `/etc/aidiy/piecar-direct` にある場合の例です（配布物を平置きした場合）。認証ファイルはローカル管理者だけが読めるようにします。実機のwpa_supplicantサービス名と無線インターフェース名に合わせ、既存サービスは変更しません。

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

`%USERPROFILE%\\.aidiy\\piecar_direct.json` の設定例（名前は実際にペアリングしたWi-Fi Direct機器名、相対ファイル名はJSONと同じフォルダ基準）：

    {
      "name": "AiDiy PieCar Wi-Fi",
      "address": "172.31.250.1",
      "port": 18473,
      "certificate": "piecar-direct-cert.pem",
      "tokenFile": "piecar-direct-token.txt"
    }

Windowsの元のインターネット接続を維持した状態で `aidiy_piecar_direct` の「接続」を押します。初回だけWindowsの機器追加で確認が必要です。登録やペアリングが見つからない、同名機器が複数、証明書が一致しない場合は接続を中断します。証明書やトークンの確認を省略するモードはありません。動かす前に映像、距離・ライン、停止を確認します。実機合格条件は、クラウドAIの応答と車載映像の同時利用、低速で押下・保持・解放、映像側だけ/操作側だけの切断、再接続時に車体が動かないことです。

## 確認コマンド

`piecar_direct` で `python -m unittest discover -s tests` と `node --test tests/transport.test.cjs`。一時証明書を使った模擬PiのTLSを、Node本体からも接続して検証します。これらはWi-Fi Directの無線交渉、Windowsドライバー、実カメラ、実車、顧客ネットワーク同時接続を検証しません。

参考：[Microsoft WiFiDirectDevice](https://learn.microsoft.com/en-us/uwp/api/windows.devices.wifidirect.wifidirectdevice)／[wpa_supplicant P2P](https://w1.fi/wpa_supplicant/devel/p2p.html)／[Raspberry Pi カメラ](https://www.raspberrypi.com/documentation/accessories/camera-software.html)。

### SD書き込み

右下の「SD書き込み」は、Tiny:bitの「プログラム転送」と同じ位置です。Direct専用の起動OSイメージはまだなく、BT用のSDイメージは選びません。Direct専用のFAT32配布用データは別に生成できます。標準の場所に導入済みのWindowsではImagerを起動できます。見つからなければ [公式 Raspberry Pi Imager](https://www.raspberrypi.com/software/) のページを開けます。Piに対応するRaspberry Pi OSをImagerで書き込み、この文書の「Pi（初回設定と試験）」を続けてください。アプリはSDの選択、自動書き込み、消去を行いません。

画面確認: 750×600 と 1190×790 でBT版と比較し、映像・センサーを左、車体操作を右、SD書き込みを右下に表示することを模擬確認しました。Direct版の外部カメラは未実装です。

## 独立した準備・生成・片付け

| 操作 | このフォルダから | frontend_robo から |
| --- | --- | --- |
| 準備 | `python _setup.py` | `python _setup.py --target piecar-direct` |
| build | `python _build.py` | `python _build.py --target piecar-direct` |
| cleanup | `python _cleanup.py` | `python _cleanup.py --target piecar-direct` |

生成先は `~/.aidiy/bin/piecar_direct/piecar-direct-fat32.img`。64MiB FAT32配布データであり、起動OSではありません。BTの配布物、専用環境、認証ファイルは変更しません。旧共通環境も消しません。配布データの更新は明示的な `--replace` または `--replace-piecar-direct` のみです。
