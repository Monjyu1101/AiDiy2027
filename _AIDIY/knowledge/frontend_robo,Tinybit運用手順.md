# frontend_robo：Tiny:bit の開発・運用（実験的機能）

構成と実装時の入口は [frontend_robo/AGENTS.md](../../frontend_robo/AGENTS.md)、使用者向けの手順は [README](../../frontend_robo/README.md) と [日本語ガイド](../../frontend_robo/tinybit/_index.html) を参照してください。AiDiy の標準セットアップ・一括起動の対象ではありません。

## 作業の切り分け

| 目的 | 実行するもの | 変わるもの・確認できること |
|---|---|---|
| リモコン・車体ロジックの確認 | `frontend_robo/tinybit/aidiy_tinybit/remote` で Node.js 24 の `node --test test.cjs` | テスト用の入出力で確認。USB・Bluetooth の実機は使わない |
| 専用環境を用意 | `frontend_robo` で `python _setup.py --target tinybit` | Node.js / Python の前提を確認し、`tinybit/.tinybit/` に Python・Electron・MakeCode の依存を準備。USB には書き込まない |
| ファームウェアをビルド | `frontend_robo` で `python _build.py --target tinybit` | 自己テストは別実行。専用領域で HEX を生成・検査し、配布用ファイルと実機は変更しない |
| ビルド結果を配布用に採用 | `python _build.py --apply` | 自己テストとビルドが成功したときだけ配布用 HEX と SHA-256 の照合値を更新。自己テストの詳細は失敗時のみ表示。実機への転送は行わない |
| 専用環境の削除 | 実機を停止・切断し、USB 転送画面を閉じてから `python _cleanup.py --target tinybit` | この配置元のリモコンを終了し、専用環境・一時ビルド・ランチャーを削除する。転送用 HEX と共用の Electron ZIP は残す |

## 確認記録

[セルフテスト・操作ガイド](../../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_tinybit,実験的機能編.md) に沿い、OS・Node.js 版と、模擬試験／ビルド／実機のうち実際に確認した範囲を区別します。OS 用ランチャーがあることだけを実機対応の根拠にしません。セットアップが必要か迷ったら、まず接続不要の自動テストから始めます。

実機が必要な場面では [機能固有の操作・安全上の注意](../../frontend_robo/tinybit/aidiy_tinybit/_index.html) を確認します。起動時の車輪の回転に備えて両輪を浮かせ、実機の転送と操縦は明示依頼なく行いません。センサーでの検出は補助であり、接触・転落を防ぐ保証はありません。
