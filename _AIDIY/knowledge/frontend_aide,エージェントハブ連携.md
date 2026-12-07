# AIDE・単独Code／Naviのエージェントハブ連携

## AIオーケストレーションとTASK／TEAMの使い分け

AiDiyのAIオーケストレーションは **`aidiy_agents_hub_control`** が制御する。同じプロジェクトのHUBに参加しているCode／Naviの間で、仕事を分けて委任し、作業範囲と依存順を調整して結果を集約する。

| 目的 | 使う機能 |
|---|---|
| 開いている同一プロジェクトのCode／Naviに仕事を分担させ、現在の依頼へ結果を戻す | **HUB**（`aidiy_agents_hub_control`）。親は委任後に番を終え、子の結果が揃うと結果を受け取って再開する |
| 要求を登録して、明細分解・実行・最終確認をバックエンドに任せる | **TASK**（`aidiy_task_agents`）。HUBの窓や札は使わない。定期・条件付き実行はTASK側で設定する |
| 登録済みのチーム要員に依頼し、チームの相談・計画、実施、評価・改善の流れで進める | **TEAM**（`aidiy_team_agents`）。チームの作業ループから必要に応じてTASKへ投入する。HUBの窓間委任とは別 |

たとえば、今開いている2つのCodeに別々のファイルの調査を依頼して結果をまとめるならHUB。画面の参加者とは独立して実行する仕事の登録はTASK／TEAMを使う。HUBが使えないときにTASK／TEAMへ自動で振り替えない。

## 開始と依頼

Electron版AIDEの「HUB」、または `aidiy_hub --project 作業フォルダ` で開始する。DiagのHUBも同じ単独起動入口を使う。Core / Toolsが必要。HUBは参加者0でも開け、同じプロジェクトのAIDE配下Code / Navi、単独・Diag起動のCode / NaviがHTTP経由で自動参加する。後からHUBを開いた場合も参加する。Naviの内蔵Codeは自動で準備するが、AIへの依頼は送信しない。連携設定は保存しない。Web版・VS Code拡張は対象外。実行は通常Code・Navi内蔵Codeを合わせて2参加者以上で行う。

標準フローは「Navi起動 → Code起動 → HUB開始 → Navi診断 → Code実行」。診断後にNaviの「実行先」を選び「Code実行」を押すと、検証済みの最新おすすめプロンプトを仲間へ委任する。診断完了だけでは実行しない。指定した実行先が離脱した場合は「Code実行」を無効にし、別の実行先を選び直す。自動割当に切り替えない。同じ診断を連打しても依頼は1件だけで、もう一度実装するには再評価する。結果はNaviのHUB実行結果と内蔵Codeの会話に表示する。通常CodeからNavi内蔵Codeへも委任できる。Navi自身の自動航行はHUB参加中には開始しない。

Codeの入力欄に依頼を書き、「エージェントハブ」で宛先と範囲を選んで登録する。宛先「自動」は、連携オン・AIコア接続済み・空いている会話を対象にする。窓で選択したCLI・モデルを使用し、別のモデルへ勝手に変更しない。範囲の既定 `.` はプロジェクト全体の書込み。重なる範囲は待ち、異なる範囲は並行実行できる。

子は専用の新しい会話で開始する。人が出した依頼の結果は、依頼元の会話とエージェントハブに表示する。「AIへ渡す」は入力欄へ入れる操作で、送信は人が行う。元の会話から切り替えていた場合もエージェントハブで結果を確認できる。

AIDE本体の「HUB」ボタンは、通常表示・VR／ALL表示とも起動ボタン列のTASKの直前に置く。連打や複数画面のボタンから開いても、同じ独立HUBウィンドウを前面に表示する。新しく開いたときに未開始・待機中なら、現在開いている参加者で開始・再開する。参加者が足りない場合は同じプロジェクトのCode / Naviを開く。Codeの「エージェントハブ」からも状態、依頼内容、結果、質問、待ち理由を確認できる。同一プロジェクトのハブ本体は1つ。同じプロジェクトの別AIDE・単独HUBも共有状態を操作できる。単独HUBの重複起動は既存の窓を再利用する。パスの表記違いは実体パスへ正規化して判定する。参加者が1つ以下へ減ると新しい番を止めて待機し、再び2つ以上になると同じエージェントハブを再開する。実行中の番は人数減少だけでは強制停止しない。

## 独立パネルと表示位置

本文上部はCodeと同じコンパクトな「プロジェクト: 名前」の行にし、名前にマウスを重ねるとフォルダのパスを表示する。独立HUBはAIDEの起動プロジェクト、Codeから開くHUBはCodeの作業フォルダ、Naviから開くHUBはNaviのプロジェクトを表示する。大きな重複タイトルや固定文言の「プロジェクト連携」は置かない。

AIDEから開いた参加者は「AIDE / Code 1」「AIDE / Navi 1」、単独・Diag起動は「Code 1」「Navi 1」の形で表示する。Naviは元の画面と同じ番号を使う。Navi 1つと通常Code 2つなら計3明細で、Navi内蔵Codeを別明細として重複させない。各依頼の `元` と `宛先` を「司令 → 担当」として表示する。司令は固定役ではなく依頼ごとの関係で、CodeからNaviへの依頼も可能。参加者の「司令」表示は未終了の依頼を出した側だけに付け、完了後は外す。完了カードの司令元は履歴として残す。

参加者カードには左端の装飾番号（01・02など）を置かず、Navi / Codeの名前から表示する。「司令」は紫地（#7c3aed）、「担当」は緑地（#15803d）の白文字バッジで区別する。参加者カードと依頼カードで配色を揃える。参加者は未終了の依頼に応じて両方のバッジを持てる。全依頼が終了したら参加者の役割バッジは外し、依頼カードのバッジは結果とともに残す。

HUB本文は左に参加エージェント、右に依頼・担当・結果を表示する。配色はCode / Liveと同じ共通CSS変数（黒い本文、共通文字・補助文字、入力面、シアン・緑の状態色）を使い、HUB独自のミント色や茶色の面を追加しない。枠線はタイトルバー由来の `--aidiy-panel-border` に揃える。初期の600×600では左170pxの左右配置を保ち、本文幅520px以下では縦配置へ切り替える。「進行中」は未終了の依頼（返答待ちを含む）、「要確認」は返答待ち・不明・失敗なので件数は重複する。依頼は「すべて・進行中・要確認」で絞り込み、結果は「実行結果」を開いて読む。入力欄からの依頼登録、返答、取消、解放、全停止は従来のAPIを使用する。

表示開始と依頼・参加者の追加削除には短いアニメーションを使い、同じ状態の定期取得で再生し直さない。実行中の参加者だけ状態点が明滅する。`prefers-reduced-motion: reduce` ではこれらの動きを止める。Code / Naviから開くHUBも同じ部品を使う。`scripts/check-project-hub.mjs` で左右・狭幅配置、絞り込み、結果表示、動きの抑制と既存連携を確認する。

AIDEのHUBは `#hub` を表示する独立したElectron子窓。左上の▽でタイトルバーだけへ折りたたみ、本文の余白を0.5秒長押ししてドラッグできる。タイトルバー・三角ボタンの移動と最小化・最大化・ピン留め・閉じるは他のパネルの共通部品を使う。同じプロジェクトの最後のHUB窓を閉じると連携を停止する。別のHUB窓が開いている場合は継続する。AIDE終了はそのAIDE配下の参加者だけを離脱させ、単独HUB・他プロセスの参加者を終了しない。

保存位置のない初回は600×600（作業領域が小さい場合はその範囲内）で、AIDEのあるディスプレイの中央に表示する。移動・サイズ変更・終了時に、プロジェクトの `_AIDIY/aidiy_aide/hub-window.json` へ通常寸法と位置を保存する。折りたたみ中も通常寸法を保存し、次回は展開して復元する。保存位置が画面外、保存データが壊れている場合は中央へ戻す。別プロジェクトの位置は流用しない。

AIDEのSV／LDにもHUBを含め、こちらは折りたたみ状態も保存・復元する。SVは従来どおりAIDE以外のパネル3つ以上、LDは子パネルをすべて閉じた状態が条件。

検証は `checks/hub-window-position.test.cjs`、`checks/panel-collapse.test.cjs`、`checks/native-window-move.test.mjs`、`checks/layout-save.test.cjs`。配布画面更新後の `node frontend_aide/scripts/check-hub-window-desktop.mjs` は、専用の一時プロジェクトで本番AIDE／HUBを表示し、中央表示・二重起動防止・native入力の長押し移動・折りたたみ・3回再表示の位置と寸法を確認する。証跡は `temp/hub-window-check/`。

## HTTPでのプロジェクト共有

各画面のElectronメインプロセスが `/aidiy_agents_hub_control/control` に接続する。`project` は実体パスで正規化し、`owner` はプロセス単位の接続ID。画面にBearerトークンを渡さない。各プロセスは自分の窓だけを `参加同期` し、Toolsが一覧を合成する。依頼・取得・終了報告は `参加操作` の `ハブID`・`操作`・`内容` で世代と窓の所有関係を検証する。

HUB窓は `ハブ起動`・`ハブ生存`・`ハブ離脱` で管理する。生存期限は30秒で、Code / Naviの同期だけではHUBの期限を延長しない。最後のHUB終了・期限切れでは新しい割当を止め、実行中は停止を要求し、終了確認まで範囲を保持する。HTTP切断中の実行停止を即時には保証しない。「全停止」後は自動参加通知だけで再開せず、HUBから開始し直す。Tools再起動後の不明な実行は従来どおり終了確認と復旧が必要。

共有状態は下記の既存Core DBのHUB用テーブルに保存する。窓の位置・寸法は別途プロジェクト内のJSONに保存する。既存DBの作り直しは行わない。

## MCPでの自動分担

`aidiy_agents_hub_control` は9ツールを公開する。`hub_members` / `hub_capabilities` / `hub_plan` / `hub_request` / `hub_status` / `hub_cancel` / `hub_claim` / `hub_post` / `hub_read`。

エージェントハブから開始された番には、プロジェクトと短期間の札を付ける。親は `hub_request` または `hub_plan` で仕事を委任して番を終える。子の結果が揃うと、範囲を確保し直して親を再開する。質問は `hub_post` の `質問`、答えは `返答` を使う。札は番の終了で失効し、表示履歴へは保存しない。

`hub_plan` の各仕事は `key`・`text`・`target`（省略時は自動）・`scopes`・`providers`・`after`（先行仕事のkey一覧）を持つ。先行関係が循環する計画は一括で拒否する。CLIの指定は登録されたprovider識別子を使う。モデルの得意分野の自動推定や、実績からの最適化は未実装。

自動分担を試す場合、親のCodeと委任先に空きが必要。2参加者は単純な受け渡しの開始条件であり、依頼元・実行する親・その子を別窓で動かすなら3窓以上を用意する。子待ちの会話を退避して別の仕事へ使う実行枠分離は未実装。

依存する先行仕事が終わっていない依頼は、先行仕事の子が必要な範囲を確保する妨げにならない。親が失敗・取消になった場合、未開始の子は取り消し、実行中の子には停止を要求して実終了まで範囲を保持する。

親の再開本文には元の依頼・提出形式と子の担当内容を含める。長大な本文・結果は再開用に上限を設け、省略がある場合は依頼IDと `hub_read` / `hub_status` で全文確認できることを明記する。

## 保存と復旧

保存先は `scripts/業務DB.json` の `core` が指す `~/.aidiy/datas/` のSQLite。DDLは `scripts/エージェントハブ.sql`。テーブルは `Aハブ_管理`、`Aハブ_窓`、`Aハブ_依頼`、`Aハブ_確保`、`Aハブ_掲示`。CoreとToolsの初期化は未作成テーブルだけを追加し、既存業務テーブルを作り直さない。

ToolsのHTTP制御は `~/.aidiy/security/project_hub.token` の専用Bearer認証を使う。トークンはElectronメインプロセスで読み、画面へ渡さない。MCPは番ごとの札で権限を識別する。

割当後の接続変化など、Codeへ入力を送る前と確認できた失敗だけは2秒待って最大3回再試行する。初回の自動割当は別の空き窓を選べる。親の再開時は子の結果と同じ会話を保持する。送信済みか不明な失敗は再試行しない。

割当取得には要求IDとその取得専用の札を使う。応答だけが失われた場合は同じ組で再送し、同じ実行IDを確認する。終了済みの取得を再送しても次の仕事は取得しない。DBには札のハッシュだけを保存する。取得の応答が不明な間は手動送信を保留し、停止時には未送信を確認できた取得だけを終了させる。

Tools内の更新はFIFOで処理し、別プロセスとの排他はSQLiteのトランザクションで保つ。初回のサービス生成は共有ロックで一度だけ行う。

各Codeの状態照会はAIDEごとに共有し、短時間の重複照会は同じ状態を返す。停止操作はHTTPの待ち行列より先にローカルCodeへ届き、停止より前にキューへ入った依頼では再始動しない。AIDE終了時は自分の参加者を離脱させる処理も待つ。窓破棄中の `window-all-closed` や重複した終了要求で `before-quit` が再入しても、離脱と子サーバー終了が完了するまで終了を許可しない。`checks/desktop-session.test.mjs` で再入を確認し、`AIDIY_HUB_EXIT_DELAY_MS=500` を指定した `scripts/check-hub-shared-desktop.mjs` で離脱通信を遅らせた実Electron終了を確認できる。別のpingの一時失敗だけでは既存エージェントハブを停止せず、専用APIの成否で通信状態を確認する。

操作に失敗したときは通常Code・Navi右側の内蔵Codeのプロジェクト表示直下の連携行に「連携エラー」を表示し、エージェントハブで詳細を確認できる。状態更新だけでは操作エラーを消さない。途中出力があっても実行失敗の理由を結果に残す。

「取消」「全停止」は停止を要求し、実終了まで範囲を保持する。接続断や再起動では「不明」とし、勝手に再実行・確保解放をしない。終了したことを確認してから「実行の終了を確認したので解放」を使う。前回のAIDEの記録が残る場合は、残ったCLIの終了をすべて確認してから復旧操作で閉じる。変更済みファイルの巻戻しは行わない。

## 適用と確認

- Toolsのセットアップ定義と `_config/AiDiy_mcp.json` にエージェントハブを登録済み。既存CLIのグローバルMCP設定はToolsのセットアップで更新する。AIDE・Toolsは更新後のコードで起動し直す。
- Python: `backend_tools` で `.venv/Scripts/python.exe -m unittest discover -s checks -p test_project_hub.py -v`。
- 負荷試験: `backend_tools` で `.venv/Scripts/python.exe -m unittest discover -s checks -p test_project_hub_stress.py`。一時SQLite、16ワーカー、128依頼で範囲排他・再送・一度だけの実行・確保解放を確認する。通常のエージェントハブ試験には24時間の時刻進行試験も含む（実時間24時間の連続運転とは区別する）。
- AIDE連携: `frontend_aide` で `node --test checks/project-hub.test.cjs checks/project-hub-faults.test.cjs checks/project-hub-navigation.test.cjs checks/child-process-monitor.test.cjs`。セットアップ済みのTools用venv（Windowsは `.venv/Scripts/python.exe`、Linux / macOSは `.venv/bin/python`）を使用し、一時SQLiteと模擬Codeを接続する。
- Code実行: `frontend_aide/host` で `node scripts/test.mjs`。現行のテストは `out/` のモジュールを読むため、このスクリプトで試験用モジュールを作成してから実行する。`aidiy_code/build.mjs` が作る配布用 `dist/` だけではテストの前提を満たさない。
- Navi起動元: 実サーバー用の `dist/aidiy_code/server.cjs` が必要な場合は `frontend_aide/host` で `node aidiy_code/build.mjs` を実行し、`frontend_aide` で `node --test checks/navigation-code-host.test.mjs`。セッション分離・中継・Navi終了後の拒否を確認する。
- 実CLI: `frontend_aide` で `node scripts/check-project-hub-live.mjs --execute --soak-ms 180000`。先に `aidiy_diag --auto` でCore/Toolsを起動する。Claude/CodexのMCP設定と認証が必要で、利用料金が発生する。4窓を開き、親による2件の並列委任・集約・元会話への配達、100件の同時照会、完了後3分間の継続監視を実測する。結果はリポジトリの `temp/project-hub-live/` に保存する。
- 画面: `frontend_aide` で `node scripts/check-project-hub.mjs`。実Vue部品と模擬状態を使い、360px・1000pxのCode表示、AIDEとNaviの手動実行・結果を確認し撮影する。成果物は `temp/project-hub-check/`。

初版は共有フォルダの範囲調整まで。worktree、成果の自動マージ、独立した品質審査、変更ファイルの範囲外照合、窓番号の配置復元は後続。任意のCLIの範囲外書込みやTask / Team・Term・手作業は強制的には防げない。各CLIとの実MCP呼出しと性能比較は、自動試験・模擬AIコア試験と分けて確認する。

Navi内蔵Codeは各Naviの起動元Nodeが所有する。AIDE配下・単独のどちらも、専用IPC `ナビハブ通信.cjs` がstate / hold / run / stop / deliverを中継する。HTTP認証情報はNode側で保持し、rendererへ公開しない。参加登録は所有するNavi窓・利用セッション・instanceを照合する。診断依頼も起動元で最新の結果を読み直し、結果IDと診断時刻を確認する。Naviを閉じるとその参加を外す。AIDE終了時は自分が所有するCode・Naviを停止・離脱させ、別のAIDEや単独起動の参加者は残す。

- 共有HTTP: `node --test checks/project-hub-shared.test.cjs`（隔離HTTP / SQLiteと模擬Code）。
- 共有実画面: `node scripts/check-hub-shared-desktop.mjs`（隔離HTTP / SQLite、本番ElectronとCode / Navi。AI送信なし）。4明細とAIDE退出・最後のHUB終了を確認する。
