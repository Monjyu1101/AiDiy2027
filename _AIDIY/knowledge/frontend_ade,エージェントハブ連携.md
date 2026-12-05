# ADEのCodeエージェントハブ連携

## 開始と依頼

Electron版ADEをAiDiy接続利用で開始し、NaviとCodeを開き、ADEの「HUB」を押す。AiDiy ADE / Naviの内蔵CodeはNaviを開くと準備され、通常Codeと同じ参加者になる。通常Code・Navi内蔵Codeを合わせて2つ以上で開始できる。HUBは開いている参加者の連携をオンにする。連携設定は保存しない。単独aidiy_navi・単独Code・Web版は今回の対象外。

標準フローは「Navi起動 → Code起動 → HUB開始 → Navi診断 → Code実行」。診断後にNaviの「実行先」を選び「Code実行」を押すと、検証済みの最新おすすめプロンプトを仲間へ委任する。診断完了だけでは実行しない。指定した実行先が離脱した場合は「Code実行」を無効にし、別の実行先を選び直す。自動割当に切り替えない。同じ診断を連打しても依頼は1件だけで、もう一度実装するには再評価する。結果はNaviのHUB実行結果と内蔵Codeの会話に表示する。通常CodeからNavi内蔵Codeへも委任できる。Navi自身の自動航行はHUB参加中には開始しない。

Codeの入力欄に依頼を書き、「エージェントハブ」で宛先と範囲を選んで登録する。宛先「自動」は、連携オン・AIコア接続済み・空いている会話を対象にする。窓で選択したCLI・モデルを使用し、別のモデルへ勝手に変更しない。範囲の既定 `.` はプロジェクト全体の書込み。重なる範囲は待ち、異なる範囲は並行実行できる。

子は専用の新しい会話で開始する。人が出した依頼の結果は、依頼元の会話とエージェントハブに表示する。「AIへ渡す」は入力欄へ入れる操作で、送信は人が行う。元の会話から切り替えていた場合もエージェントハブで結果を確認できる。

ADE本体の「HUB」ボタンは、通常表示・VR／ALL表示とも起動ボタン列のTASKの直前に置く。連打や複数画面のボタンから開いても、ADE本体の同じパネルを表示する。未開始・待機中に押すと、現在開いている参加者で開始・再開する。Codeの「エージェントハブ」からも状態、依頼内容、結果、質問、待ち理由を確認できる。同一プロジェクトのハブ本体は1つだけで、別ADEから同時開始しても追加作成せず、所有していないADEは閲覧だけになる。パスの表記違いは実体パスへ正規化して判定する。参加者が1つ以下へ減ると新しい番を止めて待機し、再び2つ以上になると同じエージェントハブを再開する。実行中の番は人数減少だけでは強制停止しない。

## MCPでの自動分担

`aidiy_hub_control` は9ツールを公開する。`hub_members` / `hub_capabilities` / `hub_plan` / `hub_request` / `hub_status` / `hub_cancel` / `hub_claim` / `hub_post` / `hub_read`。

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

各Codeの状態照会はADEごとに共有し、短時間の重複照会は同じ状態を返す。停止操作はHTTPの待ち行列より先にローカルCodeへ届き、停止より前にキューへ入った依頼では再始動しない。ADE終了時はエージェントハブを閉じる処理も待つ。別のpingの一時失敗だけでは既存エージェントハブを停止せず、専用APIの成否で通信状態を確認する。

操作に失敗したときは接続状態の横に「連携エラー」を表示し、エージェントハブで詳細を確認できる。状態更新だけでは操作エラーを消さない。途中出力があっても実行失敗の理由を結果に残す。

「取消」「全停止」は停止を要求し、実終了まで範囲を保持する。接続断や再起動では「不明」とし、勝手に再実行・確保解放をしない。終了したことを確認してから「実行の終了を確認したので解放」を使う。前回のADEの記録が残る場合は、残ったCLIの終了をすべて確認してから復旧操作で閉じる。変更済みファイルの巻戻しは行わない。

## 適用と確認

- Toolsのセットアップ定義と `_config/AiDiy_mcp.json` にエージェントハブを登録済み。既存CLIのグローバルMCP設定はToolsのセットアップで更新する。ADE・Toolsは更新後のコードで起動し直す。
- Python: `backend_tools` で `.venv/Scripts/python.exe -m unittest discover -s checks -p test_project_hub.py -v`。
- 負荷試験: `backend_tools` で `.venv/Scripts/python.exe -m unittest discover -s checks -p test_project_hub_stress.py`。一時SQLite、16ワーカー、128依頼で範囲排他・再送・一度だけの実行・確保解放を確認する。通常のエージェントハブ試験には24時間の時刻進行試験も含む（実時間24時間の連続運転とは区別する）。
- ADE連携: `frontend_ade` で `node --test checks/project-hub.test.cjs checks/project-hub-faults.test.cjs checks/project-hub-navigation.test.cjs checks/child-process-monitor.test.cjs`。Windowsの同梱venvを使用し、一時SQLiteと模擬Codeを接続する。
- Code実行: `frontend_ade/host` で `node aidiy_code/build.mjs` を実行して `dist/aidiy_code/server.cjs` を作成し、`node --test checks/project-hub.test.cjs checks/aidiy_code.test.cjs checks/prediction-scope.test.cjs`。
- Navi起動元: 上のCodeサーバーを作成し、`frontend_ade` で `node --test checks/navigation-code-host.test.mjs`。セッション分離・中継・Navi終了後の拒否を確認する。
- 実CLI: `frontend_ade` で `node scripts/check-project-hub-live.mjs --execute --soak-ms 180000`。先に `aidiy_diag --auto` でCore/Toolsを起動する。Claude/CodexのMCP設定と認証が必要で、利用料金が発生する。4窓を開き、親による2件の並列委任・集約・元会話への配達、100件の同時照会、完了後3分間の継続監視を実測する。結果はリポジトリの `temp/project-hub-live/` に保存する。
- 画面: `frontend_ade` で `node scripts/check-project-hub.mjs`。実Vue部品と模擬状態を使い、360px・1000pxのCode表示、ADEとNaviの手動実行・結果を確認し撮影する。成果物は `temp/project-hub-check/`。

初版は共有フォルダの範囲調整まで。worktree、成果の自動マージ、独立した品質審査、変更ファイルの範囲外照合、窓番号の配置復元は後続。任意のCLIの範囲外書込みやTask / Team・Term・手作業は強制的には防げない。各CLIとの実MCP呼出しと性能比較は、自動試験・模擬AIコア試験と分けて確認する。

Navi内蔵CodeはADEの起動元Nodeが所有し、通常CodeはElectronが所有する。専用IPC `ナビハブ通信.cjs` がstate / hold / run / stop / deliverを中継する。札をrendererやHTTPへ公開しない。参加登録はADEが所有するNavi窓・利用セッション・instanceを照合する。診断依頼も起動元で最新の結果を読み直し、結果IDと診断時刻を確認する。Naviを閉じると参加を外し、ADE終了時は双方のCodeへ停止を送る。
