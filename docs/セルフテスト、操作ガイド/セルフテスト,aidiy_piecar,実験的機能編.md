# セルフテスト　aidiy_piecar（実験的機能）

[使い方](../../frontend_robo/piecar/aidiy_piecar/_index.html) ／ [準備と更新](../../frontend_robo/piecar/準備と更新.html) ／ [通信仕様](../../frontend_robo/piecar/プロトコル.md) ／ [実機テストの再開](../../frontend_robo/piecar/aidiy_piecar/実機テスト再開.md)

## 実機を使わない確認

`frontend_robo` で `python _setup.py --target piecar` を済ませ、新しい Windows ターミナルから実行します。次の確認では実際の無線接続、走行、SD カードへの書き込みは行いません。

```powershell
.\aidiy_piecar.cmd --check
.\piecar\.piecar\venv\Scripts\python.exe -B -X utf8 -m unittest discover -s piecar/tests
.\piecar\.piecar\venv\Scripts\python.exe -B -X utf8 -m unittest discover -s tests
$files = Get-ChildItem -Path piecar/tests,desktop,protocol -Filter *.test.cjs -File | Select-Object -ExpandProperty FullName
node --test --test-concurrency=1 $files desktop/test.cjs
```

Python の試験には Git 付属の OpenSSL 等が必要です。Linux の D-Bus を使う試験は `dbus-next` とテスト用セッションバスを使います。`jsonschema` がある Python で `python -B -X utf8 protocol/検証/verify.py` を実行すると、ガイドの通信例と公開定義を照合できます。スキップした条件は実行した環境と分けて記録します。

| 対象 | 確認内容 |
| --- | --- |
| 共通の起動 | `aidiy_piecar` で AiDiy PieCar Control を起動。接続前は「Bluetooth」「Wi-Fi Direct」と「接続」を 1 行に表示。初期選択は Wi-Fi Direct。 |
| 接続 | 処理中の案内から「車体リセット」に変わっても速度ボタン、方向ボタンとセンサー表示の位置が変わらない。切断後は方式を選び直せる。 |
| 制御 | AI と同じ左右推力。押下終了、期限切れ、切断で停止し、古い継続要求で発進しない。リセット時に停止して機器別の結果を返す。 |
| 測距 | 直近 5 回の有効値だけを平均。全欠測またはラインに 1 がある場合は最大 0.2。角度の変更中と正面以外では走行不可。 |
| 更新 | Wi-Fi Direct の署名と変更分の照合、試用・復旧、Bluetooth で確定版を使う処理を確認。 |
| ログ | 停止中に両方式で起動・接続・機器の記録を取得。保存した JSONL は各行が独立した JSON。接続履歴の実績と次回の優先チャンネルを区別する。 |
| 再接続 | 一時切断後は同じ相手だけを回数制限つきで再試行し、手動中止・強制停止・認証失敗では再接続しない。復帰しても走行・自動操縦を再開しない。 |

## 配布イメージ

`frontend_robo` で `python _build.py --target piecar` を実行します。続いて `piecar` フォルダで `python _build.py --check` を実行し、`~/.aidiy/bin/piecar/piecar.img` 全体のハッシュを照合します。PC で生成したファイルの検証と実際のカードの読み戻しは区別します。

## 実機の確認欄

- [ ] 車両ブート時に少し車輪が動きます。停止後に待ち受けを確認します。
- [ ] Wi-Fi Direct で接続し、距離計が左・右・中央の順に動き、映像、角度、距離、ライン 5 点を確認できる。
- [ ] 停止中に「Pi ログを取得」と「車体リセット」を確認。切断後は両方式の待ち受けに戻る。
- [ ] Bluetooth でも同じ項目を確認。Wi-Fi Direct で確定したプログラムを使っている。
- [ ] PC を 2 台登録している場合、接続中の同時制御を拒否し、切断後に交代できる。

## 以前の確認記録

以下は各試験時点の構成による結果です。現在の統合版の実機確認は [実機テストの再開](../../frontend_robo/piecar/aidiy_piecar/実機テスト再開.md) を参照してください。

### Pi 3B 用の実機版（2026-12-21 JST）

- Raspberry Pi OS Lite 32-bit（2026-12-18）に組み込んだ `PieCar-for-OSOYOO-V4.0-Model-X+PWM-HAT-V1.0-Pi3B.img` を microSD に書き込みました。2,818,572,288 バイトを読み戻した SHA-256 は元イメージの `dfcc9c5f72c20fdb5fc8664f44cfc6cb6224a82948a442807e6f44105c9e1867` と一致しました。起動領域で `drive-v4` と `startup_motion = true` も確認しました。
- QEMU の Pi 3B と仮想 Bluetooth 機器で、センサーと GPIO・PWM の入出力を模擬しました。起動時の低速左右回転と停止、起動ごとの操作 PC の選択、別の PC の操作拒否、再接続、センサー通知、終了応答と OS の終了処理を確認しました。仮想環境では電源断機能を使えないため、OS が終了処理を終えた後の電源断は判定対象外です。
- PC リモコンは Windows で Electron 44.13.2 の起動診断と接続前の表示を確認しました。実車での起動、Bluetooth の実接続、センサー・モーター・車載カメラ、終了時の挙動は未確認です。

### 以前の配布版と模擬試験

2026-12-21（JST）：センサー追加時点はWindowsでPieCarの模擬18件と既存Tiny:bit 76件が通過し、FAT32データ領域の生成・照合も完了。これは旧停止条件での記録です。最新条件のWindowsでの適用・再生成・実車のBLE接続、センサーと走行は別途確認します。

クラウド再実装：境界判定、欠測の独立処理、操作期限、切断後の再開防止、模擬D-BusでのGATT登録・書き込み制限とブラウザー側の操作を確認しました。既存Tiny:bit側のソースは変更していません。WindowsのBluetooth実接続、実機GPIO・走行、SDカードへの書き込みは未確認です。

旧版の画像返却：640×400カラーJPEGの生成、1回の要求で1回だけ撮影すること、BLEの分割返却と受信側の再結合・CRC照合、撮影・受信中の走行抑止を模擬確認。共通Bluetooth接続と「車載カメラ」選択がそろうと画像を順次取得し、最後の画像が3.5秒で初期表示に戻ること、タブ切替・切断で受信を中止し、遅い応答で画像が復活しないことも模擬確認。この試験時点では Pi の実カメラと実回線での受信時間は未確認。現在の Bluetooth は [最大160×100の軽量プレビュー](../../frontend_robo/piecar/2_デモ_camera/README.md#bluetooth-接続の軽量プレビュー) で、走行操作中は取得を一時停止します。

車載カメラの左右操作：模擬BLEで車載画像の受信後にだけ左右操作を表示し、方向操作非対応のPiと映像停止時は非表示になることを確認。模擬D-Busで信頼済みペアの単発操作、撮影中・走行中の拒否、端での停止とPWMの模擬出力を確認。Pi用FAT32を生成し、開き直して配布内容を照合済み。実機のサーボ可動範囲と、固定した前方センサーとの併用は未確認。
