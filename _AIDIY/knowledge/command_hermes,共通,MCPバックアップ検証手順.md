# MCP バックアップツールを使ったファイル検証手順

> 文書: `command_hermes,共通,MCPバックアップ検証手順.md` | 実装: `backend_tools/tools_proc/backup.py`, `backend_server/AIコア/AIバックアップ.py`, `frontend_aide/launch.mjs`, `backend_server/core_router/AIコア.py`

## このメモを使う場面

- バックアップを元に、変更後のファイルが正しいか検証する
- バックアップ日時を指定して before/after の差分を確認する
- 差分の有無だけを素早く確認したい

## 関連 MCP ツール

| MCP ツール | 用途 |
|-----------|------|
| `aidiy_backup_backup_get_before_after` | 指定ファイルのバックアップ版(before)と現行版(after)を同時取得 |
| `aidiy_backup_backup_diff_stats` | before/after の追加・削除行数を軽量サマリで返す |
| `aidiy_backup_backup_list_versions` | 指定ファイルがバックアップに出現する全日時一覧 |
| `aidiy_backup_backup_find_changed` | 指定期間の変更ファイル一覧 |

## 検証手順

### 保存先とプロジェクトルートの確認

- 保存先は対象プロジェクト直下の `.aidiy_backup/YYYYMMDD/HHMMSS[.all]/`。`_AIDIY/` はナレッジ・会話履歴などの保存先であり、プロジェクト直下から起動したAIDEのバックアップ先ではない。
- `aidiy_aide` の対象は起動時の作業フォルダ、または位置引数 / `--project` で指定したフォルダ。AIDEを開くだけではバックアップしない。Codeのオンライン接続で新規inputセッションを作ると、WebSocket初回メッセージの `CODE_BASE_PATH` を確定してから保存する。配置側の共通設定よりセッションの指定を優先する。
- MCP / HTTPの保存処理は `project_root` を対象とし、省略時はAiDiy配置先のルートを使う。ネイティブ実装は常にAiDiy配置先から読み込み、保存と差分確認の両方へ対象の絶対パスを明示する。対象側の `backend_server/` は不要。
- Codeの検証ループ（`self_check_loop >= 1`）は全CLI / SDK共通の `AIコード.py` を使う。バックアップ対象は実際のエージェント実行パスを優先し、実行パス未指定時はセッション・共通設定で解決する。セッション設定をコピーして対象を固定し、保存とAI検証に同じ絶対パスを渡す。元のセッション設定は変更しない。
- 検証指示へはプロジェクトルート・保存済みバックアップ・その親フォルダの絶対パスを渡す。時刻フォルダ名だけでリネームを依頼しない。コメント追記のリネームは同じ日付フォルダ内に限定し、`HHMMSS` と初回の `.all` を維持する。`_AIDIY/.aidiy_backup` や旧 `_AIDIY/backup` などへの移動・複製・再作成を依頼しない。ログの `バックアップ保存先:`（保存直後）と `検証後バックアップ保存先:` を照合する。検証後に同じ親内の元名・コメント付きの保存版がなければ警告を出す。共通ルーチンの保存と、その後のAIによるファイル操作を分けて切り分け、警告だけで移動先を断定しない。
- 別環境だけ保存先が違う場合は、AIDE画面のプロジェクトパス、実際に呼ばれたPATHランチャー（Windows: `where aidiy_aide`、Linux / macOS: `command -v aidiy_aide`）、バックエンドログの `バックアップ開始(対象パス)` を照合する。ランチャー・Code配布物・稼働中バックエンドが同じ更新済み配置先を使っているか確認し、配布物更新後はAIDEとバックエンドを再起動する。
- `python -m unittest discover -s backend_server/checks -p 'test_backup_local.py'` は新保存先 `.aidiy_backup/` と旧 `backup/` の扱いを一時プロジェクトで検証する。実プロジェクトのバックアップを読まず、新保存先で保存・差分確認できることと、旧保存先へフォールバックしないことを確認する。
- `python -m unittest discover -s backend_server/checks -p 'test_backup*.py'` は一時プロジェクトでの保存・参照・除外と、バックアップの非阻塞・二重起動・結果反映を検証する。AIDE起動経路の確認には一時プロジェクトを用意し、起動だけの状態とCodeオンライン接続後の状態を分けて保存先を調べる。
- 各CLI / SDKの共通検証ループ（初回・差分保存先、設定不一致時の実行先優先、同じ親内のコメント追記と再保存判定）には専用の自動テストがない。変更時は一時プロジェクトで Code 要求を実行し、保存先とフォルダ名のコメント追記を確認する。

### 旧保存先からの移行に関する注意

- 現行保存先は `.aidiy_backup/`。旧 `.backup_local/` は自動移動・削除・参照フォールバックをしない。旧保存版の再取り込みを防ぐため、バックアップ・検索・Git・一般cleanupの対象外として保持する。既存履歴を引き継ぐ場合は、利用者が必要な保存版だけを新保存先へ手動移行し、同名の保存版を上書きしない。
- `.aidiy_backup/` と旧 `.aidiy_cache/` は全階層で `.gitignore` により Git 管理対象外。Electron ZIP は現在は利用者のホーム（`~/.aidiy/cache/electron/`）に置き、バックアップに含めない。

- 旧ルート `backup/` は他用途のフォルダと衝突する可能性があるため、自動移動・互換フォールバック・AiDiy バックアップとしての自動削除は行わない。既存の保存版を引き継ぐ場合は、利用者が対象プロジェクトの AiDiy 保存版であることを確認してから、該当する `YYYYMMDD/HHMMSS[.all][.コメント]/` だけを `.aidiy_backup/` へ手動で移す。新旧に同じ日時の保存版がある場合は上書きしない。
- 旧 `backup/` は通常のプロジェクトフォルダとして扱われ、新規バックアップの入力・検索・Git 管理の対象になり得る。過去の AiDiy 保存版を残している場合は、利用者が内容と用途を判別し、実行前に手動移行・プロジェクト外への退避、または利用者側の除外設定を行う。他用途のファイルを一括移動・削除しない。
- 新規保存・差分確認・AIDE の履歴参照は `.aidiy_backup/` を使う。`aidiy_backup`、`files_backup`、`backup_*` 関数名、および API の `filter=backup` / `フィルター: "backup"` は機能識別子なので変更しない。

### 1. バックアップと現行ファイルの内容比較

```python
# aidiy_backup_backup_get_before_after を呼び出す
# path: プロジェクトルート相対パス
# base_ts: 省略時は直前のバックアップが自動選択される
```

戻り値の構造:

```json
{
  "before": { "content": "…", "timestamp": "YYYYMMDD_HHMMSS", "backup_folder": "YYYYMMDD/HHMMSS" },
  "after":  { "content": "…", "mtime": "YYYY-MM-DD HH:MM:SS", "source": "live" }
}
```

### 2. 差分行数の確認

```python
# aidiy_backup_backup_diff_stats を呼び出す
# path: プロジェクトルート相対パス
# base_ts: 省略可
```

戻り値:

```json
{
  "added_lines": 0,
  "removed_lines": 0,
  "before_lines_total": 485,
  "after_lines_total": 485
}
```

### 3. 判断基準

- `added_lines == 0` かつ `removed_lines == 0` → 読み取った範囲の行内容に差分なし。`backup_get_before_after` で双方の存在と各 `truncated: false` を確認し、全体一致やバイト単位の一致とは区別する。
- `added_lines > 0` または `removed_lines > 0` → 内容の精査が必要
- バックアップフォルダ名が `YYYYMMDD/HHMMSS[.all][.コメント]` 形式であることを確認する

## 注意点

- 一時領域は全階層で、フォルダ名が `temp`・`_temp`・`tmp`・`_tmp` と完全一致する場合、ファイル名が `temp_`・`_temp_`・`tmp_`・`_tmp_` で始まる場合に、大文字・小文字を区別せず新規バックアップとローカルGit記録から除外する。AIDEのバックアップ対象ONとリポジトリの `.gitignore` も同じ名前条件を使う。たとえば `temp_notes/` のような接頭辞付きフォルダと、`template.html` や `temp.txt` はこの条件では除外しない。`.gitignore` の既存の明示例外・追跡済みファイルは従来どおり。元ファイルや過去の保存版を消す操作ではない。

- Microsoft Officeが文書と同じフォルダに作る `~$` 始まりの一時ロックファイルは、全階層でバックアップの件数・最新時刻・全件保存・差分保存から除外する。AIDEのバックアップ対象フィルターと `.gitignore` も同じ条件にする。通常の `.docx` / `.xlsx` / `.pptx` と、`~` だけで始まる通常ファイルは対象に残す。Office使用中のロック自体は削除しない。

- `_AIDIY` 直下の `aidiy_` で始まるフォルダは、全階層でバックアップ・件数判定・ローカルGit記録から除外する。AIDEのバックアップ対象フィルターONと `.gitignore` の `**/_AIDIY/aidiy_*/` も同じ条件で、未知の `aidiy_custom/` や `aidiy_aide_extra/` を含む。`_AIDIY/knowledge/`、直下の `histories/`、`frontend_aide/aidiy_code/` などのソース、`_AIDIY/aidiy_note.md` のような通常ファイルはこの条件では除外しない。

- 保存処理は、除外後の全対象ファイル数が100,000件以上になると走査中にキャンセルする（差分コピー件数ではない）。`backend_server/AIコア/AIバックアップ.py` の `_バックアップキャンセル件数` が判定値で、対象パスと検出件数を ERROR ログへ出力する。コピーや保存先フォルダ作成は行わず、MCP / HTTP の保存結果は `ok: false` と `error` を返す。
- `backup_get_before_after` は各ファイルを最大512 KiBまで読み、超過時は `truncated: true` を返す（`BackupCheck.MAX_CONTENT_BYTES`）。`backup_diff_stats` も同じ読み取り範囲から集計し、切り詰めの情報を返さないため、大きいファイルの全体一致判定には使わない
- `backup_diff_stats` は行ベースの差分カウントであり、同一内容でも改行コードの違い（CRLF vs LF）は行数に影響しない
- バックアップがないファイルの場合は `before` が `null` になる
- この検証は MCP バックアップが正常稼働していることが前提。MCP が落ちている場合は `git diff` など代替手段を使う


## AIコア接続時のスレッド実行と重複要求

- AIコアの新規 REST / input WebSocket セッションは、バックアップ完了を待たずに初期化・通信を進める。走査・コピーはバックアップスレッドで実行し、Git 記録はさらに独立した専用スレッドへ渡す。
- 同一プロセス内で正規化した対象フォルダごとに実行中状態を保持する。同じ対象への後続要求は新しいスレッドや待ち行列を作らず、実行中の Future の結果を共有する。別プロジェクトは独立して起動できる。
- 再起動フラグ作成、files_save の完了処理、コード検証は結果が必要なため非同期に完了を待つ。重複時に共有するのは既に開始済みの保存結果であり、その走査開始後の編集まで必ず含むという保証はない。後続要求を予約・再実行しない。
- 結果によるセッションのファイル一覧更新は event loop 上で行い、セッションの同一性と受付時の対象パスが維持されている場合だけ反映する。待機のキャンセルでは実行中状態を解除せず、実際のスレッド終了時に成功・失敗を問わず解除する。
- この二重起動防止は Core プロセス内の範囲。別プロセスの Apps 起動時バックアップや MCP の直接実行との排他は保証しない。サーバー強制終了時はバックグラウンド処理の完了も保証しない。
- 旧 backup フォルダの扱い・除外条件は変更しない。旧保存版を残している場合の手動判別・移行は前節に従う。
- 回帰確認: `python -m unittest discover -s backend_server/checks -p 'test_backup*.py' -v`。一時フォルダと模擬処理で非阻塞、重複抑止、失敗後再実行、待機取消、パス変更・セッション破棄後の結果破棄を検証する。実 Windows 接続復旧は別途確認する。


## aidiy_backup の任意 batch 指定

- MCP `backup_run(batch=false)` と HTTP `POST /aidiy_backup/save/run` の `{ "batch": false }` は従来どおりコピー完了を待つ。省略値は `false` で、返却にも `batch:false` を追加する。文字列・数値など真偽値以外は受け付けない。
- `batch:true` は差分・予定保存先を確定した後、実コピーだけを別スレッドへ渡して返す。従来の返却項目を維持し、`batch:true` だけを追加する。この場合の `ok:true` は受付成功、`バックアップ件数` と `バックアップ先` は予定値で、保存完了を保証しない。job ID や状態取得 API は追加しない。
- 同一Toolsプロセス・同一対象のコピー中に来た batch 要求は待たずに既存の失敗形式と `batch:true` で再試行を案内する。通常要求は先行コピー終了を待つ。HTTP/MCP要求が終了しても non-daemon のコピースレッドは処理を続け、実完了・失敗は既存ログへ記録する。
- コピー中は `.pending-*` の一時フォルダを使い、全対象のコピー成功後だけ従来の日時名へ切り替える。途中・失敗したコピーを完成済みバックアップとして参照しない。
- 完了ログを確認するまでは元ファイルの変更・削除、サーバーの停止・プロセス強制終了を避ける。予定一覧の確定後に実ファイルを読むため、変更前の内容を保存できる保証はない。batch 指定は強制終了への耐性や保存成功を保証する機能ではない。
- `backend_tools/.venv/bin/python -m unittest discover -s backend_tools/checks -p 'test_backup_batch.py'` は一時プロジェクトだけで、同期互換、同形式の先行応答、実コピー後のbytes、失敗、重複・競合、REST/MCP契約を検証する。ローカルGit記録・実通信はstubする。

## `.git_local` の独立記録

- 通常保存と `batch:false` / `batch:true` のどちらでも、`.git_local` の初期化・変更記録はコピーとは別の non-daemon worker で実行する。保存結果は Git の完了を待たず、Git の失敗や worker 開始失敗でもコピー結果を失敗にしない。Git の完了・失敗は既存ログで確認する。
- 対象または親に `.git` がある場合は worker 自体を起動しない。ディレクトリだけでなく worktree のファイル、壊れたリンク、明示 Git 環境・bare 管理も保護する。受付後も実行前に再確認し、既存の `.git_local` を更新しない。通常の `.git` は一切操作しない。
- 同一プロセス・同一対象の Git 要求は専用 worker 一本が受付順に処理し、コピー側の排他とは分離する。別対象は独立して進める。別プロセスとの競合は既存の Git 保護ロックで安全に失敗させ、ログに残す。
- Git とコピーは実行時のファイルをそれぞれ読むため、同じ時点の内容を保証しない。I/O・CPU競合や通常プロセス終了時の待機まで無くす機能ではなく、強制終了時の記録完了も保証しない。
- `python -m unittest discover -s scripts/checks -p 'test_local_git_background.py'` は Git をmockし、一時フォルダの実コピーで待機分離・同一対象順序・失敗・`.git` 有無と受付後の出現を確認する。実リポジトリは変更しない。
