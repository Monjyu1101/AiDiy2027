# PieCar 共通の作業方針

- 構成の入口は [README.md](./README.md)。ここにはメーカー資料、画面素材、Piの共通車体モジュールを置きます。
- [日本語ガイド](./_index.html) の教材は `0_hardware/`、接続方式別の `1_デモ_bluetooth/`・`1_デモ_wifi/`、`2_デモ_camera/`、`3_プログラムガイド/` にまとめます。各章は `_index.html` から開き、版ごとの SD 準備・リモコン操作は各版のガイドへリンクします。
- 機種、基板の版、カメラ、端子は実物またはメーカー資料で照合します。Tiny:bitの端子番号やメーカー純正のUDP仕様をAiDiyの接続方式に流用しません。
- Bluetoothの実装・SDビルドは [piecar_bt](../piecar_bt/AGENTS.md)、Wi-Fi Directは [piecar_wifi](../piecar_wifi/AGENTS.md) に置きます。一方の実装を他方から直接参照しません。
- 共通車体モジュールの変更時は両版で検証し、模擬と実機を区別します。機器固有の設定や認証情報、生成物はGitに入れません。
