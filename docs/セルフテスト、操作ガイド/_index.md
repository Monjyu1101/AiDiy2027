# セルフテスト・操作ガイド

> 掲載画像と過去の試験証拠には、撮影時点の旧名称・旧画面が含まれます。現行の名称は AiDiy AIDE、起動コマンドは `aidiy_aide` です。

F文書・T日誌・AiDiy Git・CPU・Naviを含む操作・検証ガイド30冊と結果台帳1冊を掲載しています。実施結果、残件、日時とエビデンスは本フォルダで管理します。

**12月の再セットアップ後**　当初の1,035件と追加750件を照合しました。計1,785件のうちWindowsで1,771件合格、失敗0件、スキップ13件、一部実施1件です。条件がそろわなかった14件はWSLのUbuntuで合格しました。[確認結果](セルフテスト,共通,確認結果.md#再セットアップ後の確認) ／ [PDF版](セルフテスト,共通,確認結果.pdf) ／ [内訳と集計方法](evidence/12月残件の再検証.md#再セットアップ後の確認)

[12月の操作ガイド追加確認](evidence/12月操作ガイド追加確認.md)に、F-701の実出力、Diag経由のモデル切替・復元、Naviの通信断と再起動、付箋、マイク、CPU透過、Git・Discordのローカル試験、Geminiの入力確認をまとめました。

[12月の残件と再検証](evidence/12月残件の再検証.md)に、同期時の保全、4つのCLI、売上PDFとF文書、Naviの確認結果をまとめました。[Codex 0.180.0 の再移植試験](evidence/12月Codex再移植_0.180.0.json)には、Windows でのビルド、端末操作、模擬接続の結果を記録しました。前版の [Codex 0.177.3の再移植試験](evidence/12月Codex再移植_0.177.3.json)は、通常6,751件と個別実行1件がすべて成功しました。

[12月1日〜11日の変更とセルフテストの照合](evidence/12月変更のテスト照合.md) に、税率・売上PDF・4つのCLI・Diag・HUB・Browser・Windows同期の追加検証と再実行方法、Astra 6.3の実応答と未確認範囲をまとめました。

**2026年12月10日の週次再検証**：[48コミットの結果](evidence/週次再検証_20261210/結果.md)。主要4,964件成功、34件スキップ。売上・仕入の税額計算をChromiumで確認。当時のCodexのパス長超過は、上記の再試験で解消しました。

2026年12月6日の全再実施では、680ファイルを対象に **6,450件成功・不合格0件・条件付きスキップ63件**、画面・実機・実CLIシナリオ26本と型検査6本が成功しました。実Claude / Codexの並列連携、独立HUB、125%倍率、42状態の静止計測も確認しています。[12月6日の全再テスト報告書・エビデンス](evidence/全セルフテスト再実施_20261206/結果.md) に修正内容、初回失敗からの再試験、未検証条件を記載しています。

資料の名称修正後に予定していた再テストも **2026年12月6日に完了**しました。258件成功・不合格0件・条件付きスキップ4件。AIDE終了時の離脱待ちを修正し、通常・遅延通信の共有HUB、終了確認、HTTP / MCP、型検査、旧名称検索を再確認しています。[今回の再テスト報告書](evidence/エージェントハブ制御改名_20261206/再テスト/結果.md)

12月5日時点のUI変更と確認結果は [最終セルフテスト結果](evidence/残件最終セルフテスト_20261205.md) に集約しました。Code／Navi／HUBの実画面・位置復元、AIDE全件、ルート609メソッド、実行可能な追加試験を確認し、不合格は解消しています。環境上のスキップは未検証として記載しています。

| 文書 | PDF |
|---|---|
| [セルフテスト,aidiy_avatar,Electron実行編](./セルフテスト,aidiy_avatar,Electron実行編.md) | [PDF](./セルフテスト,aidiy_avatar,Electron実行編.pdf) |
| [セルフテスト,aidiy_avatar,Web実行編](./セルフテスト,aidiy_avatar,Web実行編.md) | [PDF](./セルフテスト,aidiy_avatar,Web実行編.pdf) |
| [セルフテスト,aidiy_browser,操作編](./セルフテスト,aidiy_browser,操作編.md) | [PDF](./セルフテスト,aidiy_browser,操作編.pdf) |
| [セルフテスト,aidiy_code,操作編](./セルフテスト,aidiy_code,操作編.md) | [PDF](./セルフテスト,aidiy_code,操作編.pdf) |
| [セルフテスト,aidiy_term,操作編](./セルフテスト,aidiy_term,操作編.md) | [PDF](./セルフテスト,aidiy_term,操作編.pdf) |
| [セルフテスト,aidiy_diag,AIモデル・Tools編](./セルフテスト,aidiy_diag,AIモデル・Tools編.md) | [PDF](./セルフテスト,aidiy_diag,AIモデル・Tools編.pdf) |
| [セルフテスト,aidiy_diag,システム起動編](./セルフテスト,aidiy_diag,システム起動編.md) | [PDF](./セルフテスト,aidiy_diag,システム起動編.pdf) |
| [セルフテスト,aidiy_diag,ランチャー編](./セルフテスト,aidiy_diag,ランチャー編.md) | [PDF](./セルフテスト,aidiy_diag,ランチャー編.pdf) |
| [セルフテスト,aidiy_diag,環境確認編](./セルフテスト,aidiy_diag,環境確認編.md) | [PDF](./セルフテスト,aidiy_diag,環境確認編.pdf) |
| [セルフテスト,aidiy_diag,設定再起動編](./セルフテスト,aidiy_diag,設定再起動編.md) | [PDF](./セルフテスト,aidiy_diag,設定再起動編.pdf) |
| [セルフテスト,aidiy_discord,操作編](./セルフテスト,aidiy_discord,操作編.md) | [PDF](./セルフテスト,aidiy_discord,操作編.pdf) |
| [セルフテスト,aidiy_hermes,操作編](./セルフテスト,aidiy_hermes,操作編.md) | [PDF](./セルフテスト,aidiy_hermes,操作編.pdf) |
| [セルフテスト,aidiy_pi,操作編](./セルフテスト,aidiy_pi,操作編.md) | [PDF](./セルフテスト,aidiy_pi,操作編.pdf) |
| [セルフテスト,aidiy_codex,操作編](./セルフテスト,aidiy_codex,操作編.md) | [PDF](./セルフテスト,aidiy_codex,操作編.pdf) |
| [セルフテスト,aidiy_gemini,操作編](./セルフテスト,aidiy_gemini,操作編.md) | [PDF](./セルフテスト,aidiy_gemini,操作編.pdf) |
| [セルフテスト,aidiy_aide,操作編](./セルフテスト,aidiy_aide,操作編.md) | [PDF](./セルフテスト,aidiy_aide,操作編.pdf) |
| [セルフテスト,aidiy_cpu,操作編](./セルフテスト,aidiy_cpu,操作編.md) | [PDF](./セルフテスト,aidiy_cpu,操作編.pdf) |
| [セルフテスト,aidiy_git,操作編](./セルフテスト,aidiy_git,操作編.md) | [PDF](./セルフテスト,aidiy_git,操作編.pdf) |
| [セルフテスト,aidiy_live,操作編](./セルフテスト,aidiy_live,操作編.md) | [PDF](./セルフテスト,aidiy_live,操作編.pdf) |
| [セルフテスト,aidiy_memo,操作編](./セルフテスト,aidiy_memo,操作編.md) | [PDF](./セルフテスト,aidiy_memo,操作編.pdf) |
| [セルフテスト,aidiy_navi,操作編](./セルフテスト,aidiy_navi,操作編.md) | [PDF](./セルフテスト,aidiy_navi,操作編.pdf) |
| [セルフテスト,aidiy_slack,操作編](./セルフテスト,aidiy_slack,操作編.md) | [PDF](./セルフテスト,aidiy_slack,操作編.pdf) |
| [セルフテスト,aidiy_task,操作編](./セルフテスト,aidiy_task,操作編.md) | [PDF](./セルフテスト,aidiy_task,操作編.pdf) |
| [セルフテスト,aidiy_team,操作編](./セルフテスト,aidiy_team,操作編.md) | [PDF](./セルフテスト,aidiy_team,操作編.pdf) |
| [セルフテスト,backend_tools,主要メソッド編](./セルフテスト,backend_tools,主要メソッド編.md) | [PDF](./セルフテスト,backend_tools,主要メソッド編.pdf) |
| [セルフテスト,frontend_web,AiDiy編](./セルフテスト,frontend_web,AiDiy編.md) | [PDF](./セルフテスト,frontend_web,AiDiy編.pdf) |
| [セルフテスト,frontend_web,F文書編](./セルフテスト,frontend_web,F文書編.md) | [PDF](./セルフテスト,frontend_web,F文書編.pdf) |
| [セルフテスト,frontend_web,T日誌編](./セルフテスト,frontend_web,T日誌編.md) | [PDF](./セルフテスト,frontend_web,T日誌編.pdf) |
| [セルフテスト,frontend_web,生産・在庫管理編](./セルフテスト,frontend_web,生産・在庫管理編.md) | [PDF](./セルフテスト,frontend_web,生産・在庫管理編.pdf) |
| [セルフテスト,frontend_web,配車管理編](./セルフテスト,frontend_web,配車管理編.md) | [PDF](./セルフテスト,frontend_web,配車管理編.pdf) |
| [セルフテスト,共通,確認結果](./セルフテスト,共通,確認結果.md) | [PDF](./セルフテスト,共通,確認結果.pdf) |

[音声解説の方法](../../_AIDIY/knowledge/共通,セルフテスト解説・ナレーション方法.md)

実施方法・記録様式は [_AIDIYのナレッジ](../../_AIDIY/knowledge/_index.md) を参照。現行ガイドと証拠は、この一覧と `evidence/` に集約します。

## 更新と閲覧

各Markdownと同名PDFをこのフォルダから開きます。操作手順・図解・実施結果は各編の本文、残件は末尾の証拠照合を参照します。画像は `images/<文書名>/`、必要な台帳・JSONは `evidence/` に保管します。証拠内の過去の実行パスは履歴であり、現在の保存先とは区別します。

PDF更新はプロジェクトルートで次を実行します。対象名は同フォルダ内のMarkdownファイル名です。文書用Node環境を別の場所に置く場合は、`playwright-core` と `pdf-lib` のある `node_modules` を `AIDIY_DOCUMENT_NODE_MODULES` に指定します。生成時に同梱資料へのリンクを相対化します。

```powershell
node "docs/セルフテスト、操作ガイド/_tools/総合テストPDF.mjs" "セルフテスト,aidiy_task,操作編.md"
```

現在の資料はこの索引の31冊です。旧版・比較用の退避コピーは残しません。 [説明資料の書き方](../../_AIDIY/knowledge/セルフテスト,_説明資料の書き方.md)

## 実験的機能のセルフテスト

[12月27日の Robo 3機種の確認記録](./evidence/20261227-robo-check.md)（クラウドのセットアップと模擬試験。実機は未使用）

- [aidiy_tinybit：実験的機能編](./セルフテスト,aidiy_tinybit,実験的機能編.md)（Markdown。実機を使わない確認と実機確認を区別）
- [aidiy_piecar：実験的機能編](./セルフテスト,aidiy_piecar,実験的機能編.md)（Bluetooth・Wi-Fi Direct 共通。模擬・配布物・実機を区別）。[Pi 4B の実機記録と未確認項目](../../frontend_robo/piecar/aidiy_piecar/実機テスト再開.md)
- [aidiy_esp32dsp：BLEの診断と通信仕様](../../frontend_robo/esp32dsp/1_デモ_bluetooth/README.md) ／ [液晶・タッチ操作のセルフテスト](../../frontend_robo/esp32dsp/2_デモ_display/README.md) ／ [USB書き込みの実機記録](../../frontend_robo/esp32dsp/0_hardware/初回設定メモ.md)

## AIDE・エージェントハブ・オーケストレーション

現行コマンドは `aidiy_aide`、単独HUBは `aidiy_hub`。エージェントハブは通常Code・Navi内蔵Code間の状況を共有し、オーケストレーションは親AIが仕事を分けて子へ委任し、結果を集約する機能です。[AIDE操作編](./セルフテスト,aidiy_aide,操作編.md#エージェントハブ)・[オーケストレーションのセルフテスト](./セルフテスト,aidiy_aide,操作編.md#オーケストレーションaiによる作業分担)・[確認結果](./セルフテスト,共通,確認結果.md)を参照してください。

## 11月の機能からセルフテストを探す（11月29日現在）

| 変更の記録 | 操作・確認する内容 | 操作ガイド・検証記録 |
|---|---|---|
| 11月1～4日 | Explorer の複数選択と一括操作、Task・Team のプロジェクト連携と PDCA、Windows の長押しドラッグ、Navi の評価と引き渡し | [AIDE](./セルフテスト,aidiy_aide,操作編.md)・[Task](./セルフテスト,aidiy_task,操作編.md)・[Team](./セルフテスト,aidiy_team,操作編.md)・[Tools](./セルフテスト,backend_tools,主要メソッド編.md)・[Navi](./セルフテスト,aidiy_navi,操作編.md) |
| 11月9～12日 | Browser の要素選択・下書き連携、CPU/GPU の表示、Avatar の AIDE 起動、Navi の待機画面 | [Browser](./セルフテスト,aidiy_browser,操作編.md)・[CPU](./セルフテスト,aidiy_cpu,操作編.md)・[Avatar](./セルフテスト,aidiy_avatar,Electron実行編.md)・[Navi](./セルフテスト,aidiy_navi,操作編.md) |
| 11月13～16日 | 付箋の独立起動・画像・保存、Pi と AiDiy Codex の追加、Console から Term への改名、Windows 自動更新ランチャー、Pi のオフライン用カタログ | [付箋](./セルフテスト,aidiy_memo,操作編.md)・[Pi](./セルフテスト,aidiy_pi,操作編.md)・[Codex](./セルフテスト,aidiy_codex,操作編.md)・[Term](./セルフテスト,aidiy_term,操作編.md)・[システム起動](./セルフテスト,aidiy_diag,システム起動編.md)・[Pi カタログ試験](../../scripts/checks/test_pi_bundled_catalog.py) |
| 11月17～20日 | Diag の標準・ミニランチャー、外部 CLI への委譲、混在応答の JSON 処理、予測モデルの単独試験、Term の日本語入力、音声モデル更新 | [ランチャー](./セルフテスト,aidiy_diag,ランチャー編.md)・[Hermes](./セルフテスト,aidiy_hermes,操作編.md)・[AIモデル・Tools](./セルフテスト,aidiy_diag,AIモデル・Tools編.md)・[Term](./セルフテスト,aidiy_term,操作編.md)・[日別の変更根拠](../../_AIDIY/histories/20261120.md) |
| 11月24～28日までに確認した変更 | 自動起動後のミニ表示、Code の入力予測、Antigravity IDE / CLI / agy.exe の選別、Git の差分、付箋の期限モーション、T日誌、Discord・Slack のエンジン選択 | [環境確認](./セルフテスト,aidiy_diag,環境確認編.md)・[Code](./セルフテスト,aidiy_code,操作編.md)・[Git](./セルフテスト,aidiy_git,操作編.md)・[期限の実演](./evidence/付箋期限の実演_20261128.mp4)・[T日誌](./セルフテスト,frontend_web,T日誌編.md)・[全28冊の照合と残件](./evidence/全操作ガイド再テスト_20261128.md) |
| 11月29日までに確認した変更 | Grok OAuth の名称、Muse の起動・モデル・会話継続、Hermes / Pi からの委譲、MCP の実接続、Navi の制約、X自己紹介のマーク | [環境確認](./セルフテスト,aidiy_diag,環境確認編.md)・[ランチャー](./セルフテスト,aidiy_diag,ランチャー編.md)・[Code](./セルフテスト,aidiy_code,操作編.md)・[Navi](./セルフテスト,aidiy_navi,操作編.md)・[Web](./セルフテスト,frontend_web,AiDiy編.md)・[実機結果](./セルフテスト,共通,確認結果.md) |

画面操作に出ない変更は試験ファイルも参照してください。バックアップの読取失敗、Pi の自己更新抑止と IME、Gemini 音声モデルの移行には個別の確認項目があります。[バックアップ](../../backend_tools/checks/test_backup_batch.py)・[Pi の自己更新](../../command_pi/scripts/aidiy-self-update.test.mjs)・[Pi の IME](../../command_pi/scripts/aidiy-ime-cursor.test.mjs)・[音声モデル](../../backend_tools/checks/test_tts_gemini_migration.py)

11月25日までの日別履歴18本、28日の全冊照合表、29日までの作業コピーと結果台帳を基準にしています。日別履歴のない変更は、確認した時点で分類しました。実機・隔離試験・未確認条件は各冊の「証拠照合と残る確認」と台帳で確認できます。

## 現行判定の入口

[共通の確認結果](./セルフテスト,共通,確認結果.md)で実施範囲と過去の記録を確認し、各操作ガイド末尾の判定・根拠・未確認範囲へ進みます。[文書別残件一覧](evidence/_work_records/selftest-20261102/remaining-actions.md)は2026-11-02時点の記録です。後続結果は各冊を優先してください。Code実機競合・Live故障前提試験は利用者指定で実施不要です。正常イベント警告のCore反映確認は実機返信成功と分けて残しています。

本文・PDF・図・参照先・登録情報の照合範囲は[11月7～8日の資料整合記録](evidence/document-alignment.json)、各冊のハッシュとページ数は[PDF台帳](evidence/pdf-manifest.json)を参照できます。資料更新は新しい実機試験の合格を意味しません。

本文の起動例にあるプロジェクト名・パスは現行フォルダ名に合わせています。既存の実画面には撮影時点の名前が残るため、現行名の実機再試験の証拠として読み替えません。共通確認結果にある過去の図数・ページ数は当時の記録です。

2026年12月6日以降のHUBは、[AIDE操作編のエージェントハブ](./セルフテスト,aidiy_aide,操作編.md#エージェントハブ)の手順を参照してください。[単独起動・共有HTTPの実画面と試験結果](evidence/HUB単独起動とHTTP連携_20261206/結果.md)では、単独／AIDE配下の参加と終了時の挙動を確認しています。操作編に残す旧画面は撮影当時の記録です。現行の説明と最新の実画面は上記を参照してください。

## ドキュメントとX自己紹介の整合確認

2026年12月6日、現行文書・X自己紹介・概要スライドを照合し、操作ガイドPDFを同期しました。[確認範囲・修正内容・表示証拠](evidence/ドキュメント整合確認_20261206/結果.md)を参照してください。アプリ機能の再試験とは別の記録です。

- [AiDiy Gemini の導入・解除とランチャー](./evidence/Gemini_CLIセットアップとランチャー.md)
