# Gemini CLI 再移植パッチ例

基準は、本家 `google-gemini/gemini-cli` の `3b93d2adadb078e516eb71c51b97d5150ff05c15`。
パッチは **上流 Gemini CLI のルート基準**です。AiDiy2027 全体のルート基準ではありません。

| 適用順 | パッチ | 含む変更 |
| --- | --- | --- |
| 1 | [001-cli-only-build.patch](001-cli-only-build.patch) | CLIに必要なワークスペース、npmロック、Docker、バンドル、クリーンアップ。DevTools の型定義を先に生成するビルド順も含む。大容量の除外対象は [軽量化除外一覧](軽量化除外一覧.txt) に記録。 |
| 2 | [002-aidiy-routing-security-modules.patch](002-aidiy-routing-security-modules.patch) | 認証経路、Diag候補と保存、ローカルMCP、A保護の実装とユニットテスト。 |
| 3 | [003-cli-integration.patch](003-cli-integration.patch) | 起動や `/model`、画面、OAuthモデル一覧、認証・MCP・送信保護を上流側につなぐ差分。2のモジュールとセットで使用。 |
| 4 | [004-aidiy-gemini-launcher.patch](004-aidiy-gemini-launcher.patch) | `aidiy_gemini`、Windows/POSIX のランチャー、単独 setup・cleanup、AiDiy Gemini のアイコン。 |
| 5 | [005-aidiy-engine-integration.patch](005-aidiy-engine-integration.patch) | エフォート・トークン上限、Core 呼び出し、Navi 読取専用、通常 MCP と A保護の回帰テスト。 |
| 6 | [006-windows-sync-and-display-version.patch](006-windows-sync-and-display-version.patch) | 貢献ガイドを通常ファイル化して Windows 同期を止めない。AiDiy の表示だけ `+aidiy` を付ける。 |
| 7 | [007-launch-approval-and-updates.patch](007-launch-approval-and-updates.patch) | AiDiy の既定の承認モード・読み取り専用、本家自動更新の停止、Google ログイン案内。 |

## 使い方

1. AiDiy の現行版や使用中の認証を触らず、別フォルダに上流の指定コミットを用意。
2. 各パッチの意図と上流に同等実装がないかを確認。指定コミットで再現する場合だけ7本を番号順に適用。OAuth クライアントの固定値は差分に含めず、[認証情報の移植手順](../再移植の進め方.md#google-oauth-のクライアント設定) を別途確認。
3. CLI専用構成を再現する場合、同じ指定コミットの別作業コピーから、除外一覧にある **完全一致の相対ファイル名** だけを外す。新しい上流タグで一覧を無条件に適用しない。特に複数箇所に存在する `tools` をフォルダ名で一括除外しない。
4. `_config`、`_AIDIY` と共有の `scripts` を持つ AiDiy の検証ルート内に配置し、[再移植手順のチェックリスト](../再移植の進め方.md#判定チェックリスト) を実施。

上流の別チェックアウトでの確認例:

```sh
git apply --stat "/path/to/AiDiy2027/command_gemini/再移植パッチ例/001-cli-only-build.patch"
git apply --check "/path/to/AiDiy2027/command_gemini/再移植パッチ例/001-cli-only-build.patch"
```

すでに適用してある AiDiy 側は、AiDiy2027 ルートから
`git apply --directory=command_gemini --reverse --check "command_gemini/再移植パッチ例/001-cli-only-build.patch"`
で一致を確認できます。差分を逆適用して戻す操作ではありません。

基準への正方向適用と、現行への逆方向の一致を確認してから切り替えてください。基準以外では自動適用せず、機能単位で移植してください。セットアップからパッチは実行しません。記録には実キー、OAuthトークン、個人設定を含めません。

Diag 側の専用ファイル生成は AiDiy2027 の `frontend_diag/diag/モデル情報/` の `google_oauth_info.mjs`、`aidiy_gemini_info.mjs`、`models_info.mjs` が担当します。上流ルートへ当てる上記パッチの対象外なので、AiDiy 側の変更と回帰テストを合わせて確認してください。

AiDiy ルートの `_setup.py` / `_cleanup.py`、プロセス所属、`frontend_aide/aidiy_term/cli-launch.mjs` と Diag ランチャー・配布 PNG は AiDiy 側で管理します。上流ベースを更新しても、Pi の直後の配置、Diag の起動確認、同じ配置先のバンドルだけを使う条件を維持します。
