# 3. プログラムガイド

[車体をつながずに Python で停止条件を試す（HTML）](./_index.html)

1. Piの型番・車体基板の版・OSを記録する。
2. イメージの作成と内容確認を、実機やSDカードへの書き込みと分ける。
3. 画面・通信を模擬データで確認し、実機では車輪を浮かせて停止と通信断時の動作を先に確認する。
4. 動作、確認環境、未確認項目を記録する。

配布形式と保存先は [aidiy_piecar_bt](../aidiy_piecar_bt/README.md) を参照。

## メーカー公式プログラムを優先

- 基本走行は、現物の版に合う公式サンプルを使用します。[V2.1 Lesson 1（GPIO/PCA9685）](https://osoyoo.com/2022/07/21/osoyoo-raspberry-pi-car-v2-1-lesson-1-basic-install-and-coding-gpio-pca9685-python/) または [V4.0 Lesson 1（基本走行）](https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/) から確認します。V4.0の配布プログラムは `picar-basic4.py` です。
- V2.1とV4.0の資料はどちらもモデル番号2020005500を掲げているため、番号だけでは判断せず、車体基板の型番・版・部品構成を現物と照合します。
- 上流サンプルは書き換えずに使い、資料から公式配布元へ案内します。Gitへの同梱はライセンスと再配布条件を確認してから判断します。

[写真付き導入・操作ガイド](./導入と操作.md)／[セルフテスト](../../../docs/セルフテスト、操作ガイド/セルフテスト,aidiy_piecar_bt,実験的機能編.md)
