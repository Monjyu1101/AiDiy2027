# PieCarの作業方針

- 入口は [README.md](./README.md)。PieCarは実験的機能としてTiny:bit Plusから分離する。
- 機種、車体基板の版、カメラと端子は実物またはメーカー資料で確認し、Tiny:bitの端子番号や通信仕様を流用しない。
- 配布イメージは `~/.aidiy/bin/piecar/` に置き、生成物や個別のWi-Fi設定・認証情報をGitに入れない。
- FAT32の配布用イメージと、Raspberry Pi OSを含む起動用の全体イメージを混同しない。
- テスト時は模擬と実機を分け、起動時停止と通信断後の停止を確認する。実機未確認の項目はそのまま明記する。

PC画面はTiny:bitと同じElectronの共通実装を使用する。
共通モジュールは [../desktop](../desktop)、個別設定は `aidiy_piecar_bt/remote`、Raspberry Pi 側は `aidiy_piecar_bt/raspi`。
