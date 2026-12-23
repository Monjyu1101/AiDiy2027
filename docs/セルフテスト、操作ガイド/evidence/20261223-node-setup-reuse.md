# Node.js セットアップの再利用確認

- Linuxクラウドで関連自動テスト338件中334件成功、Roboの実環境依存4件はスキップ。Windows実機は未確認。
- Web のセットアップ入口を実 npm とローカルテスト用パッケージで実行した。初回は導入、作業フォルダだけを変更した2回目は再導入なし。ソースを1件削除した場合は古い成果物と成功記録が残っていても通常処理となり、依存パッケージの欠損時は再導入で復旧した。
- Discord / Slack の模擬試験は未変更時にランチャーだけを再登録し、パネル成果物の欠損時に通常処理へ戻ることを確認した。Geminiは明示的な再ビルドで省略しない。VS Code拡張は版が同じでも、別の作業コピーから導入された場合は接続し直す。
- Windows確認は同じセットアップを2回実行し、省略表示と起動先を確認する。テスト用コピーで起動リンクだけ外して、再セットアップで復元されることを確認する。

## Avatar・Gemini・Diag の再確認

- Gemini は従来実装で `npm ci`、バンドル、`--version` が成功した後も、未ビルドの optional な旧 `node-pty` を検査して成功記録が残らなかった。修正後は実 npm と実バンドルを使い、変更なしの2回目に npm・バンドルを実行せずランチャーだけ再登録した。
- Avatar と Diag Electron / UI は Linux クラウドで通常セットアップを2回通し、2回目に依存の再導入なし。模擬試験では Avatar の `Thumbs.db` などや生成先の更新を無視し、Diag は UI の lock 更新で Electron を再導入しなかった。
- Pi も実 npm で通常セットアップを2回実行し、変更がなければランチャーの再登録だけになることを確認した。
- setup 系の自動試験160件が成功。Windows実機では未再確認のため、再実行したときの省略表示、または新しく出る通常処理の理由を確認する。

```sh
python -m unittest discover -s scripts/checks -p 'test_setup_node_reuse.py'
python -m unittest discover -s scripts/checks -p 'test_node_refresh.py'
python -m unittest discover -s scripts/checks -p 'test_setup*.py'
```
