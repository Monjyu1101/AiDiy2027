# ideaspark ESP32 2.8インチ Touch：メーカー資料と基板の確認

対象は **ideaspark ESP32 2.8インチ IPS、抵抗膜タッチ付き**です。Amazon Japanで確認した商品識別子は `B0HHSHFZ8Q`。同名の **Non-Touch** や、ideasparkの1.14／1.9インチ、他社の2.8インチ基板の設定は転用しません。

[初回設定の控え](./初回設定メモ.md)　／　[図と対処表を開く](./_index.html)　／　[日本語ピン参照](./メーカー資料/ピン参照.pdf)　／　[日本語チュートリアル R1.0](<../3_プログラムガイド/メーカー資料/チュートリアル - はじめに.pdf>)

## 出荷時バックアップ

付属microSDの `ESP32_出荷時バックアップ/` と、このPCの `0_hardware/出荷時バックアップ/` に出荷時の `flash.bin` と `flash.sha256` を保管しています。PC側の原本の場所と照合値は[初回設定メモ](./初回設定メモ.md#出荷時ファームのバックアップ)に記録しています。バックアップはGitの対象外なので、リポジトリを取得した別のPCには含まれません。

## 付属microSDの控え

**メーカー資料：[www.github.com/GJKJ/ESP3228LCD](https://github.com/GJKJ/ESP3228LCD)**

入手時のカードの製品ファイルは、配布URLを記した [Document.txt](./Document.txt)（81バイト）1件です。説明書とサンプルはリンク先から入手します。PCのリモコンでは未接続時に右側の製品イラストの下にある「メーカー資料」から同じページを開けます。AiDiy版の本体も起動時の待受画面にURLを表示します。

- [日本語のチュートリアルとピン参照](https://github.com/GJKJ/ESP3228LCD/tree/main/Pin%20Reference%20%2B%20Tutorial%20%28English%2C%20Spanish%2C%20Arabic%2C%20Portuguese%2C%20Russian%2C%20Japanese%2C%20French%2C%20German%2C%20Korean%29/%E6%97%A5%E6%9C%AC%E8%AA%9E) は Touch 版と Non-Touch 版の両方を扱います。カードのURLだけでは実機の版を判別できません。
- メーカーの [Sample Code](https://github.com/GJKJ/ESP3228LCD/tree/main/Sample%20Code) から、液晶単独の `testScreen`、タッチの `testTouch`、SDの `testSDCard`、総合デモの `ESP32_28LCD_TOUCH_SDCard` と設定図を[表示デモのメーカーサンプル](../2_デモ_display/_index.html#samples)に保管しました。PDFとサンプルの出典は [GJKJ/ESP3228LCD の確認版](https://github.com/GJKJ/ESP3228LCD/tree/fc04ad3903b69aacda309ecbbac3ef459c51a22f) です。作者の表示を維持し、第三者資料を再配布する際には配布元の利用条件を確認してください。
- 説明書の1・10ページは資料をカードに収録した構成を説明しています。今回のカードで確認したファイルはURLの案内です。保存した原文のSHA-256は `8422E23BA93CD6A833FAE81BAC0D78081A3DB169B1C1D891169A58CED84F6757` です。
- 総合デモとSDテストは起動時にカードの `/Document.txt` を書き直します。原本を保管し、SDのテストには別のカードを使います。AiDiy版でカードを使うのは[フォトスタンド](../2_デモ_display/_index.html#photo)です。写真を読み取るだけで、カードの初期化やファイルの書き込みは行いません。
- 出荷時のデモに戻したい場合は、最初のUSB書き込み前に本体のフラッシュ全体をPCに保存します。カードのコピーには本体のプログラムやタッチ補正値は含まれません。[Espressifの読み出し手順](https://docs.espressif.com/projects/esptool/en/latest/esp32/esptool/basic-commands.html#read-flash-contents-read-flash)

## メーカー・販売元資料

| 種類 | 入手元・扱い |
| --- | --- |
| 製品写真、仕様、Touch版／Non-Touch版の違い | [ideaSparkの販売ページと写真](https://www.ebay.com/itm/178481199123)。Touch版を参照。 |
| 液晶・タッチ・SDの端子対応と導入概要 | [販売元の製品説明・配線表](https://wxalbum-10001658-file.dianxiaomi.com/wxalbum/252986/20260907151738/96f7de8ca6bb90a6ca53cec2a17b8abc.png)。画像上段がTouch版。 |
| ESP32のArduino導入 | [Espressif公式](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html) |
| Arduino IDEでの書き込み | [Arduino公式](https://support.arduino.cc/hc/en-us/articles/4733681441116-Upload-a-sketch-in-Arduino-IDE) |

未接続時のアプリにはTouch版を識別するためのAiDiy製品イラストを同梱しています。メーカーの画像・説明書・サンプルはAiDiyのソースと分けて保管してください。本体を買い替えた場合は、同梱資料で版と配線を照合します。

## 販売元掲載の配線表

下表はTouch版の**基板内部のGPIO**です。販売元の配線表と[総合デモの設定](https://github.com/GJKJ/ESP3228LCD/blob/main/Sample%20Code/ESP32_28LCD_TOUCH_SDCard/config.h) を照合しました。実機では未計測です。液晶への追加配線は不要です。

| 接続先 | 信号とGPIO |
| --- | --- |
| ST7789 240×320 IPS液晶 | DC＝2、RST＝4、CS＝15、BLK＝32（HIGHで点灯） |
| XPT2046 抵抗膜タッチ | CS＝14、IRQ＝27 |
| microSD | CS＝13 |
| 液晶・タッチ・microSDの共有SPI | SCLK＝18、MISO＝19、MOSI＝23 |

## 初回に控える設定

今回の本体はUSBで `ESP32-D0WD revision v1.1`、フラッシュは **16 MB** と読み取れました。下表の4 MBはArduinoの設定です。本体全体のバックアップは16,777,216バイト必要です。カードの内容は含まれません。

### 16 MBの使い分け

実機と配布ZIPで照合したパーティション構成です。1 MiB は1,048,576バイトです。

| 開始アドレス | 容量 | 用途 |
| --- | ---: | --- |
| `0x000000` | 64 KiB | ブートローダー、パーティション表、NVS（タッチ補正・ペアリング情報）、起動情報など |
| `0x010000` | 3 MiB | アプリ。圧縮した3書体、待受・メニュー用字形、アイコン、顔検出データもここに含む |
| `0x310000` | 896 KiB | データ用（SPIFFS） |
| `0x3F0000` | 64 KiB | 障害時の記録用（コアダンプ） |
| `0x400000` | 12 MiB | 未割り当て。現行のアプリ領域には含まれない |

アプリに追加できる容量は、3,145,728バイトから転送用の `esp32dsp.ino.bin` のバイト数を引いて確認します。USBで送る圧縮後のサイズとは異なります。追加のフォントや画像に末尾の12 MiBを使う場合は、ビルドのフラッシュ容量設定、パーティション表、転送時の書き込み範囲と照合処理を合わせて見直します。

本体では同じ場所を3回タップし、一覧を下まで送って[⑧ 機器状況](../2_デモ_display/ui-info.png)を開きます。「うちフォント」は「使用中」に含まれます。フォトスタンドを含む版の内訳です。PC側の字形表は2,388,829バイトで、本体には16字ずつ可逆圧縮して格納します。写真の表示と先読みに使う作業用RAMは、下表のフラッシュとは別です。

| 内容 | バイト |
| --- | ---: |
| 通常メッセージ用の3書体（圧縮後） | 1,576,637 |
| 待受・タッチ画面用の16階調字形 | 69,914 |
| フォント合計 | 1,646,551 |
| 左の64×64アイコン | 8,192 |
| 顔検出用の判定データ | 239,632 |
| アプリ全体（フォント、アイコン、コード等を含む） | 2,644,080 |
| アプリ領域の空き | 501,648 |
| 変更されたアプリのUSB転送量（圧縮後） | 2,318,591 |

### ボードと液晶の設定

| 確認項目 | メーカーの液晶サンプル | AiDiy版 |
| --- | --- | --- |
| ボードとパーティション | ESP32 Dev Module、Default 4MB with spiffs | ESP32 Dev Module、Huge APP |
| 表示ライブラリ | Adafruit GFX、Adafruit ST7735 and ST7789 Library | TFT_eSPI。上表の配線に合わせ、フォント2と4を有効にする |
| 向き・色 | [testScreen.ino](https://github.com/GJKJ/ESP3228LCD/blob/main/Sample%20Code/testScreen/testScreen.ino) は回転2、反転設定の初期値は `true`。白黒が逆なら `false` を試す | 待受・メニュー・横表示は回転1（320×240）、縦表示は回転0（240×320）。実機の上下・背景・文字色を確認する |

AiDiy版は [build_opt.h](../aidiy_esp32dsp/firmware/esp32dsp/build_opt.h) にTouch版の配線、フォント、色順の初期値（BGR）、反転有効をまとめました。共用ライブラリの設定変更は不要です。

#### 赤と青が逆に見える場合

待受のアイコンが茶色で「Bluetooth ready」が黄色に見えたら、[比較例の右側](../2_デモ_display/ui-color-order.png)の青いアイコンと青緑の文字が目印です。本体の⑧「機器状況」で、下の見本が左から赤・緑・青になる方を選びます。BGRが初期値で、RGBにも切り替えられます。変更はすぐに反映し、NVSの `aidiy-display/colorBgr` に保存します。「未保存」が出たときは再起動すると以前の設定に戻ります。

色順は液晶コントローラーで切り替えます。ロゴのRGB565、Bluetoothの送受信データ、PCのプレビューは共通のままです。白と黒まで逆になる場合は別の症状です。メーカーの説明書9ページを参照し、パネルに合わせて反転設定を変更して再ビルドします。

## USBとドライバー

資料の確認だけなら本体の電源は不要です。起動画面を見るときは、PCと本体をUSB-Cケーブルでつなぎます。カードを本体に挿していないと、[メーカーの総合デモ](https://github.com/GJKJ/ESP3228LCD/blob/main/Sample%20Code/ESP32_28LCD_TOUCH_SDCard/ESP32_28LCD_TOUCH_SDCard.ino) は液晶の確認後に `(SD Card)...Failed!` を表示し、タッチの初期化に進みません。

### メーカー説明書で確認する順序

1. **1・3ページ**　USBは給電とデータ通信を兼ねます。変換チップはCH340です。Windowsのデバイス マネージャーで「ポート (COM と LPT)」を確認します。エクスプローラーにドライブは出ません。
2. **3・10ページ**　COMが出なければデータ通信できるケーブルを確認し、次に [WCH公式のCH341SER](https://www.wch-ic.com/downloads/CH341SER_EXE.html) を確認します。Windows 11 x64の `USB\VID_1A86&PID_7523` 用には [Microsoft Update カタログのCH340ドライバー](https://www.catalog.update.microsoft.com/ScopedViewInline.aspx?updateid=dbfa2e87-c6a7-438b-9882-1b61b780c6b6) もあります。ドライバーの登録には管理者承認が必要です。
3. **7・10ページ**　COMが出てもArduinoの書き込みに失敗したときは、Upload Speedを921600から512000または115200に下げます。それでも失敗するときだけ書き込み開始時にBOOTを押します。通常起動で押し続ける指定はありません。
4. **7・9ページ**　総合デモでは液晶・SD・タッチを確認します。タッチ補正はスタイラスで開始後、四隅と中央の5点を押します。メーカーの[現行サンプル](../2_デモ_display/メーカーサンプル/ESP32_28LCD_TOUCH_SDCard/ESP32_28LCD_TOUCH_SDCard.ino)には毎回再補正する設定 `FORCE_CAL_ON_BOOT 1` があります。実機の出荷版と同一かは別に確認します。AiDiy版では3回タップでメニューを開き、必要なときだけ[5点のタッチ補正](../2_デモ_display/_index.html#touch)を行います。

Windowsの「デバイス記述子要求の失敗」とコード43が同時に出るときは、USB機器の識別自体が完了していません。ドライバーを登録しても、機器IDが読めない間は適用できません。[MicrosoftのUSB認識の解説](https://learn.microsoft.com/en-us/windows-hardware/drivers/usbcon/case-study--troubleshooting-an-unknown-usb-device-by-using-etw-and-netmon) と [Espressifの書き込みモードの解説](https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html) も参照できます。
